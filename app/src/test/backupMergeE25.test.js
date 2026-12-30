import { describe, it, expect, vi } from 'vitest';
import initSqlJs from 'sql.js';
import {
  mergeSqliteDatabases,
  createPreRestoreSafetySnapshot,
  PRE_RESTORE_BAK_KEY,
} from '../lib/storage/backupMerge';

function setupSchema(db) {
  db.run(`
    CREATE TABLE pastas (id TEXT PRIMARY KEY, nome TEXT NOT NULL, parent_id TEXT, cor TEXT, icone TEXT, created_at TEXT);
    CREATE TABLE notas (id TEXT PRIMARY KEY, pasta_id TEXT, tipo TEXT NOT NULL, titulo TEXT NOT NULL, conteudo TEXT, tags TEXT, criado_em TEXT, atualizado_em TEXT, status TEXT);
    CREATE TABLE flashcards (id TEXT PRIMARY KEY, nota_id TEXT, materia_id TEXT, frente TEXT NOT NULL, verso TEXT NOT NULL, intervalo INTEGER, repeticoes INTEGER, ease_factor REAL, next_review TEXT, created_at TEXT, updated_at TEXT);
  `);
}

describe('E25 — backupMerge (RF-E25-04 / RNF-E25-02)', () => {
  it('mescla ausentes e resolve conflitos mantendo o registro mais recente por timestamp', async () => {
    const SQL = await initSqlJs();
    const target = new SQL.Database();
    const incoming = new SQL.Database();
    setupSchema(target);
    setupSchema(incoming);

    target.run("INSERT INTO pastas (id, nome) VALUES ('p1', 'Local')");
    target.run("INSERT INTO notas (id, tipo, titulo, conteudo, atualizado_em) VALUES ('n1', 'nota', 'Local Antiga', 'old', '2026-12-01T10:00:00Z')");
    target.run("INSERT INTO notas (id, tipo, titulo, conteudo, atualizado_em) VALUES ('n2', 'nota', 'Local Mais Nova', 'new-local', '2026-12-10T10:00:00Z')");

    incoming.run("INSERT INTO pastas (id, nome) VALUES ('p1', 'Remota')");
    incoming.run("INSERT INTO pastas (id, nome) VALUES ('p2', 'Nova Pasta')");
    incoming.run("INSERT INTO notas (id, tipo, titulo, conteudo, atualizado_em) VALUES ('n1', 'nota', 'Remota Mais Nova', 'new-remote', '2026-12-05T10:00:00Z')");
    incoming.run("INSERT INTO notas (id, tipo, titulo, conteudo, atualizado_em) VALUES ('n2', 'nota', 'Remota Antiga', 'old-remote', '2026-12-02T10:00:00Z')");
    incoming.run("INSERT INTO notas (id, tipo, titulo, conteudo, atualizado_em) VALUES ('n3', 'nota', 'Apenas Remota', 'from-backup', '2026-12-03T10:00:00Z')");
    incoming.run("INSERT INTO flashcards (id, frente, verso, updated_at) VALUES ('c1', 'Q1', 'A1', '2026-12-03T10:00:00Z')");

    const summary = mergeSqliteDatabases(target, incoming);
    expect(summary.inserted).toBe(3); // p2, n3, c1
    expect(summary.updated).toBe(1); // n1
    expect(summary.skipped).toBe(2); // p1, n2

    const n1 = target.exec("SELECT titulo FROM notas WHERE id = 'n1'")[0].values[0][0];
    const n2 = target.exec("SELECT titulo FROM notas WHERE id = 'n2'")[0].values[0][0];
    const n3 = target.exec("SELECT titulo FROM notas WHERE id = 'n3'")[0].values[0][0];
    expect(n1).toBe('Remota Mais Nova');
    expect(n2).toBe('Local Mais Nova');
    expect(n3).toBe('Apenas Remota');

    target.close();
    incoming.close();
  });

  it('grava snapshot de segurança prévio antes de substituir tudo', async () => {
    const saveIndexedDB = vi.fn().mockResolvedValue(undefined);
    const saveVault = vi.fn().mockResolvedValue(undefined);
    const store = new Map();
    const storage = { setItem: (k, v) => store.set(k, v) };
    const bytes = new Uint8Array([1, 2, 3, 4]);

    const meta = await createPreRestoreSafetySnapshot(bytes, { saveIndexedDB, saveVault, storage });
    expect(meta.sizeBytes).toBe(4);
    expect(saveIndexedDB).toHaveBeenCalledTimes(1);
    expect(saveVault).toHaveBeenCalledTimes(1);
    expect(JSON.parse(store.get(PRE_RESTORE_BAK_KEY)).sizeBytes).toBe(4);
  });
});
