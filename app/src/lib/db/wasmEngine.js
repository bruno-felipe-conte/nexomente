import { log } from '../../core/log.js';
import { reportError } from '../../core/errorCenter.js';
// ============================================================================
// NexoMente SQL.js WASM Database Engine + DatabaseAdapter (IndexedDB + IPC)
// ============================================================================
import {
  isDesktopVaultAvailable,
  loadSnapshotFromIndexedDB,
  loadSnapshotFromVault,
  loadSnapshotMetaFromIndexedDB,
  saveSnapshotToVault,
  scheduleBackgroundPersist,
} from '@infra/db/DatabaseAdapter';

let dbInstance = null;
let initResolve = null;
let initReject = null;
let onSaveCallback = null;

export function setOnSaveCallback(callback) {
  onSaveCallback = callback;
}

export const dbPromise = new Promise((resolve, reject) => {
  initResolve = resolve;
  initReject = reject;
});
// Evita ERR_UNHANDLED_REJECTION duplicado quando consumidores usam apenas initDB()
dbPromise.catch(() => {});

/**
 * Resolve URL relativa segura para arquivos WASM (compativel com http://, https:// e file:// no Electron).
 */
export function resolveSqlWasmUrl(file) {
  if (typeof window === 'undefined' || !window.location?.href) {
    return `./${file}`;
  }
  try {
    return new URL(`./${file}`, window.location.href).href;
  } catch {
    return `./${file}`;
  }
}

export async function initDB() {
  if (dbInstance) return dbInstance;

  // No ambiente Node/teste ou navegador com dynamic import
  let initSql = typeof window !== 'undefined' ? window.initSqlJs : null;

  if (!initSql) {
    try {
      const sqlModule = await import('sql.js');
      initSql = sqlModule.default || sqlModule;
    } catch {
      // Ignora falha de import dinamico se indisponivel no bundle
    }
  }

  // Aguarda o script global SQL.js ser carregado se ainda não estiver disponível
  let attempts = 0;
  while (!initSql && attempts < 20) {
    await new Promise(r => setTimeout(r, 100));
    attempts++;
    if (typeof window !== 'undefined' && window.initSqlJs) {
      initSql = window.initSqlJs;
    }
  }

  try {
    if (!initSql) throw new Error("Falha ao carregar motor SQL. Verifique o index.html.");

    const isNode = typeof process !== 'undefined' && Boolean(process.versions?.node);
    let sqlConfig = {};
    if (!isNode) {
      let wasmBinary = null;
      if (typeof window !== 'undefined' && typeof window.electronAPI?.vaultLoadWasm === 'function') {
        try {
          const wasmRes = await window.electronAPI.vaultLoadWasm();
          if (wasmRes?.success && wasmRes.bytes) {
            wasmBinary = wasmRes.bytes instanceof Uint8Array
              ? wasmRes.bytes
              : new Uint8Array(wasmRes.bytes);
          }
        } catch (wasmErr) {
          log.warn('[wasmEngine] Falha ao carregar sql-wasm via IPC, tentando fallback URL:', wasmErr);
        }
      }
      sqlConfig = wasmBinary
        ? { wasmBinary }
        : { locateFile: (file) => resolveSqlWasmUrl(file) };
    }
    const SQL = await initSql(sqlConfig);

    // [E11] Precedência Desktop: vault (arquivo real) → IndexedDB → localStorage
    const desktopVaultAvailable = isDesktopVaultAvailable();
    const vaultData = desktopVaultAvailable ? await loadSnapshotFromVault() : null;

    // [E1] Precedência Web: snapshot do IndexedDB antes do localStorage legado
    const idbData = await loadSnapshotFromIndexedDB();
    const idbMeta = idbData ? await loadSnapshotMetaFromIndexedDB() : null;
    const savedData = typeof localStorage !== 'undefined' ? localStorage.getItem('nexomente_db') : null;
    const lsUpdatedAtStr = typeof localStorage !== 'undefined' ? localStorage.getItem('nexomente_db_updated_at') : null;
    const lsUpdatedAt = lsUpdatedAtStr ? parseInt(lsUpdatedAtStr, 10) : 0;
    const idbUpdatedAt = idbMeta?.updatedAt || 0;
    const storageMode = typeof localStorage !== 'undefined' ? localStorage.getItem('nexomente_storage_mode') : null;

    const preferIDB = storageMode === 'indexeddb' || (idbData instanceof Uint8Array && (!savedData || idbUpdatedAt >= lsUpdatedAt));

    let loaded = false;

    // Tentativa 0: Vault nativo do desktop (arquivo .sqlite canônico)
    if (vaultData instanceof Uint8Array) {
      try {
        dbInstance = new SQL.Database(vaultData);
        dbInstance.exec("SELECT 1;");
        loaded = true;
      } catch (vaultErr) {
        log.warn("[wasmEngine] Vault corrompido, tentando IndexedDB/localStorage...", vaultErr);
        reportError({
          error: vaultErr,
          severity: 'warn',
          module: 'storage',
          code: 'WARN_VAULT_CORRUPT',
          title: 'Arquivo vault desktop corrompido na leitura',
          cause: vaultErr?.message || 'Falha ao abrir nexomente-vault.sqlite.',
          consequence: 'Fallback automático ativado para recuperar a base via IndexedDB/localStorage.',
          silent: true,
        });
      }
    }

    // Tentativa 1: IndexedDB (quando mais recente ou quando localStorage excedeu cota)
    if (!loaded && preferIDB && idbData instanceof Uint8Array) {
      try {
        dbInstance = new SQL.Database(idbData);
        loaded = true;
      } catch (idbErr) {
        log.warn("[wasmEngine] Falha ao instanciar DB a partir do IndexedDB, tentando localStorage...", idbErr);
      }
    }

    // Tentativa 2: LocalStorage (quando presente e mais recente)
    if (!loaded && savedData) {
      try {
        const data = Uint8Array.from(atob(savedData), c => c.charCodeAt(0));
        dbInstance = new SQL.Database(data);
        dbInstance.exec("SELECT 1;");
        loaded = true;
      } catch (dbErr) {
        log.error("Banco de dados localStorage corrompido, tentando recuperação de emergência no IndexedDB...", dbErr);
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('nexomente_db');
          localStorage.removeItem('nexomente_db_updated_at');
        }
        // Recuperação de emergência no IndexedDB antes de instanciar banco vazio
        if (idbData instanceof Uint8Array) {
          try {
            dbInstance = new SQL.Database(idbData);
            loaded = true;
          } catch { /* ignore */ }
        }
      }
    }

    // Tentativa 3: Fallback final para IndexedDB
    if (!loaded && idbData instanceof Uint8Array) {
      try {
        dbInstance = new SQL.Database(idbData);
        loaded = true;
      } catch { /* ignore */ }
    }

    // Tentativa 4: Instanciação de banco novo caso não haja snapshots
    if (!loaded) {
      dbInstance = new SQL.Database();
    }

    createTables(dbInstance);

    // Migração aditiva: primeira execução desktop sem vault materializa IDB/localStorage no arquivo.
    if (desktopVaultAvailable && !vaultData && loaded) {
      try {
        await saveSnapshotToVault(new Uint8Array(dbInstance.export()));
      } catch (migrateErr) {
        log.warn('[wasmEngine] Falha ao migrar snapshot inicial para o vault:', migrateErr);
      }
    }

    if (initResolve) initResolve(dbInstance);
    return dbInstance;
  } catch (error) {
    if (initReject) initReject(error);
    throw error;
  }
}

export function createTables(db) {
  db.run(`
    CREATE TABLE IF NOT EXISTS pastas (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      parent_id TEXT,
      cor TEXT DEFAULT '#6C63FF',
      icone TEXT DEFAULT 'folder',
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS notas (
      id TEXT PRIMARY KEY,
      pasta_id TEXT,
      tipo TEXT NOT NULL CHECK(tipo IN ('livro', 'projeto', 'ideia', 'lembrete', 'diario', 'biblia', 'estudo', 'nota', 'referencia')),
      titulo TEXT NOT NULL,
      conteudo TEXT,
      tags TEXT DEFAULT '[]',
      criado_em TEXT DEFAULT (datetime('now')),
      atualizado_em TEXT DEFAULT (datetime('now')),
      status TEXT DEFAULT 'ativo',
      autor TEXT,
      pagina_atual INTEGER,
      total_paginas INTEGER,
      avaliacao INTEGER,
      prioridade TEXT,
      data_lembrete TEXT,
      materia TEXT,
      resumo_ia TEXT
    )
  `);

  try {
    db.run("ALTER TABLE notas ADD COLUMN resumo_ia TEXT");
  } catch {
    // Coluna resumo_ia já existe
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS materias (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      cor TEXT NOT NULL,
      icone TEXT DEFAULT 'book',
      meta_horas REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS sessoes_estudo (
      id TEXT PRIMARY KEY,
      materia_id TEXT,
      tipo TEXT NOT NULL CHECK(tipo IN ('pomodoro', 'livre', 'foco', 'descanso')),
      duracao_minutos INTEGER NOT NULL,
      concluida INTEGER DEFAULT 0,
      started_at TEXT,
      ended_at TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS flashcards (
      id TEXT PRIMARY KEY,
      nota_id TEXT,
      materia_id TEXT,
      frente TEXT NOT NULL,
      verso TEXT NOT NULL,
      intervalo INTEGER DEFAULT 0,
      repeticoes INTEGER DEFAULT 0,
      ease_factor REAL DEFAULT 2.5,
      next_review TEXT,
      lapses INTEGER DEFAULT 0,
      state TEXT DEFAULT 'new',
      step_index INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);

  // Migrações seguras de colunas para flashcards existentes
  try { db.run("ALTER TABLE flashcards ADD COLUMN lapses INTEGER DEFAULT 0"); } catch { /* ignore */ }
  try { db.run("ALTER TABLE flashcards ADD COLUMN state TEXT DEFAULT 'new'"); } catch { /* ignore */ }
  try { db.run("ALTER TABLE flashcards ADD COLUMN step_index INTEGER DEFAULT 0"); } catch { /* ignore */ }
  try { db.run("ALTER TABLE flashcards ADD COLUMN updated_at TEXT"); } catch { /* ignore */ }

  db.run(`
    CREATE TABLE IF NOT EXISTS transacoes_xp (
      id TEXT PRIMARY KEY,
      xp INTEGER NOT NULL,
      motivo TEXT,
      source_type TEXT,
      source_id TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS poemas (
      id TEXT PRIMARY KEY,
      titulo TEXT NOT NULL,
      autor TEXT,
      corpo TEXT NOT NULL,
      epoca TEXT,
      tema TEXT DEFAULT '[]',
      forma TEXT,
      tags TEXT DEFAULT '[]',
      notas_usuario TEXT,
      ano TEXT,
      streak_recitacao INTEGER DEFAULT 0,
      ultima_recitacao TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS tags_queue (
      id TEXT PRIMARY KEY,
      nota_id TEXT NOT NULL,
      attempts INTEGER DEFAULT 0,
      created_at INTEGER,
      last_attempt INTEGER,
      status TEXT DEFAULT 'pending'
    )
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_tags_queue_status_created 
    ON tags_queue (status, created_at)
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_tags_queue_nota_id 
    ON tags_queue (nota_id)
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_notas_status_atualizado 
    ON notas (status, atualizado_em DESC)
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_notas_pasta_id 
    ON notas (pasta_id)
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_flashcards_next_review 
    ON flashcards (next_review)
  `);

  const pastas = db.exec("SELECT COUNT(*) as count FROM pastas")[0]?.values[0][0] || 0;
  if (pastas === 0) {
    db.run("INSERT INTO pastas (id, nome, cor, icone) VALUES (?, ?, ?, ?)",
      ['pasta_raiz', 'Minha Biblioteca', '#6C63FF', 'library']);
  }

  const poemasCount = db.exec("SELECT COUNT(*) as count FROM poemas")[0]?.values[0][0] || 0;
  if (poemasCount === 0) {
    const seedPoemas = [
      {
        id: 'p1',
        titulo: 'Ode Triunfal (Excerto)',
        autor: 'Álvaro de Campos',
        corpo: 'À dolorosa luz das grandes lâmpadas eléctricas da fábrica\nTenho febre e escrevo.\nEscrevo rangendo os dentes, fera para a beleza disto,\nPara a beleza disto totalmente desconhecida dos antigos.',
        epoca: 'Modernismo'
      },
      {
        id: 'p2',
        titulo: 'Amor é um fogo que arde sem se ver',
        autor: 'Luís de Camões',
        corpo: 'Amor é um fogo que arde sem se ver;\nÉ ferida que dói, e não se sente;\nÉ um contentamento descontente;\nÉ dor que desatina sem doer.',
        epoca: 'Renascimento'
      }
    ];
    seedPoemas.forEach(p => {
      db.run("INSERT INTO poemas (id, titulo, autor, corpo, epoca) VALUES (?, ?, ?, ?, ?)",
        [p.id, p.titulo, p.autor, p.corpo, p.epoca]);
    });
  }

  saveDB();
}

function mirrorSnapshotToLocalStorage(bytes, now) {
  if (typeof localStorage === 'undefined') return;
  // Desktop usa o vault em arquivo real; o localStorage deixa de ser necessário.
  if (isDesktopVaultAvailable()) return;

  const storageMode = localStorage.getItem('nexomente_storage_mode');
  if (storageMode === 'indexeddb') return;

  try {
    const chunkSize = 0x8000; // 32KB chunks para evitar estouro da pilha de chamadas
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    const base64 = btoa(binary);
    localStorage.setItem('nexomente_db', base64);
    localStorage.setItem('nexomente_db_updated_at', String(now));
  } catch (err) {
    // [E1/E11] Cota excedida: remove o base64 legado e delega ao IndexedDB/vault.
    try {
      localStorage.removeItem('nexomente_db');
      localStorage.removeItem('nexomente_db_updated_at');
      localStorage.setItem('nexomente_storage_mode', 'indexeddb');
    } catch { /* ignore */ }
    log.warn('[wasmEngine] localStorage indisponível/quota excedida; usando IndexedDB/vault:', err?.name || err?.message);
    reportError({
      error: err,
      severity: 'warn',
      module: 'storage',
      code: 'WARN_STORAGE_QUOTA',
      title: 'Espaço do localStorage excedido para espelho SQLite',
      cause: err?.message || 'Cota máxima do localStorage atingida.',
      consequence: 'Sistema migrou a persistência principal para IndexedDB/Vault sem perda de dados.',
      silent: true,
    });
  }
}

export function saveDB() {
  if (!dbInstance) return;
  try {
    const data = dbInstance.export();
    const bytes = new Uint8Array(data);
    const now = Date.now();

    // Persistência não-bloqueante: IndexedDB (todos) + vault (desktop) via DatabaseAdapter.
    scheduleBackgroundPersist(() => bytes);
    mirrorSnapshotToLocalStorage(bytes, now);

    setTimeout(() => {
      if (typeof onSaveCallback === 'function') {
        onSaveCallback();
      }
    }, 0);
  } catch (err) {
    log.error('Erro crítico ao salvar banco de dados:', err);
    reportError({
      error: err,
      severity: 'critical',
      module: 'db',
      code: 'ERR_DB_SAVE',
      title: 'Falha ao persistir banco de dados local',
      cause: err?.message || 'Erro ao exportar snapshot do SQLite.',
      consequence: 'Alterações mais recentes podem não ter sido salvas no dispositivo.',
      action: 'saveDB()',
    });
  }
}

export function getDB() {
  return dbInstance;
}
