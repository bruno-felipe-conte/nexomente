import { log } from '../../core/log.js';
/**
 * DatabaseAdapter — Camada de Infraestrutura de Persistência Unificada (Hexagonal Adapter)
 *
 * Responsabilidades:
 * 1. Detectar ambiente de execução (Electron Desktop via vault IPC vs. Browser/Testes via SQL.js WASM).
 * 2. Gerenciar persistência não-bloqueante:
 *    - Desktop: snapshot binário em arquivo real `nexomente-vault.sqlite` (via IPC atômico).
 *    - Web/Testes: IndexedDB assíncrono para snapshots binários do banco WASM (sem limite de 5MB do localStorage).
 *    - Aplica Debounce de escrita (300ms) na thread principal para eliminar engasgos no autosave do TipTap.
 *    - Mantém leitura de compatibilidade retroativa com `localStorage('nexomente_db')` apenas para migração.
 */

const IDB_NAME = 'nexomente_idb';
const IDB_STORE = 'sqlite_snapshots';
const IDB_KEY = 'primary_db';
const IDB_META_KEY = 'primary_db_meta';

let idbPromise = null;

function openIndexedDB() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (idbPromise) return idbPromise;

  idbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return idbPromise;
}

/**
 * Salva o snapshot Uint8Array no IndexedDB de forma 100% assíncrona (sem travar a UI e sem btoa),
 * mantendo metadados de carimbo temporal para prevenção de ressurreição stale.
 */
export async function saveSnapshotToIndexedDB(uint8Array, metadata = {}) {
  const idb = await openIndexedDB();
  if (!idb) return false;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(uint8Array, IDB_KEY);
      const meta = {
        updatedAt: metadata.updatedAt || Date.now(),
        size: uint8Array?.byteLength || 0,
        ...metadata
      };
      store.put(meta, IDB_META_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

/**
 * Carrega o snapshot Uint8Array do IndexedDB (se disponível).
 */
export async function loadSnapshotFromIndexedDB() {
  const idb = await openIndexedDB();
  if (!idb) return null;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/**
 * Carrega os metadados do snapshot gravado no IndexedDB.
 */
export async function loadSnapshotMetaFromIndexedDB() {
  const idb = await openIndexedDB();
  if (!idb) return null;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_META_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function getVaultAPI() {
  if (typeof window === 'undefined') return null;
  return window.electronAPI?.vaultLoad ? window.electronAPI : null;
}

/**
 * Converte o payload vindo do IPC (Uint8Array/Buffer/Array) em Uint8Array.
 */
function coerceSnapshotBytes(value) {
  if (!value) return null;
  if (value instanceof Uint8Array) return value;
  if (Array.isArray(value)) return Uint8Array.from(value);
  if (value?.type === 'Buffer' && Array.isArray(value.data)) {
    return Uint8Array.from(value.data);
  }
  if (value?.buffer instanceof ArrayBuffer) {
    return new Uint8Array(value.buffer, value.byteOffset || 0, value.byteLength);
  }
  return null;
}

/**
 * Verifica se a persistência real em arquivo (vault) do desktop está disponível.
 */
export function isDesktopVaultAvailable() {
  return Boolean(getVaultAPI());
}

/**
 * @deprecated Use isDesktopVaultAvailable(). Mantido por compatibilidade de contrato.
 */
export function isElectronNativeDBAvailable() {
  return isDesktopVaultAvailable();
}

/**
 * Lê o snapshot binário do vault (`nexomente-vault.sqlite`) no desktop.
 * Retorna null no navegador ou quando não há arquivo/backup válido.
 */
export async function loadSnapshotFromVault() {
  const api = getVaultAPI();
  if (!api) return null;
  try {
    const res = await api.vaultLoad();
    if (!res?.success) return null;
    const bytes = coerceSnapshotBytes(res.bytes);
    return bytes && bytes.byteLength > 0 ? bytes : null;
  } catch {
    return null;
  }
}

/**
 * Grava o snapshot binário de forma atômica no vault do desktop.
 */
export async function saveSnapshotToVault(bytes) {
  const api = getVaultAPI();
  const snapshot = coerceSnapshotBytes(bytes);
  if (!api || !snapshot || snapshot.byteLength === 0) return false;
  try {
    const res = await api.vaultSave(snapshot);
    return Boolean(res?.success);
  } catch {
    return false;
  }
}

/**
 * Move o vault (e backups) para uma pasta de quarentena no desktop.
 * Não apaga dados de forma irreversível; apenas os remove do caminho ativo.
 */
export async function purgeVault() {
  const api = getVaultAPI();
  if (!api) return false;
  try {
    const res = await api.vaultPurge();
    return Boolean(res?.success);
  } catch {
    return false;
  }
}

/**
 * Purga atomicamente todo o armazenamento do aplicativo (LocalStorage + IndexedDB + vault).
 * Previne o ressurgimento de dados fantasma após o reset de fábrica (E8).
 */
export async function purgeAllStorage() {
  if (idbPromise) {
    try {
      const db = await idbPromise;
      if (db && typeof db.close === 'function') {
        db.close();
      }
    } catch { /* ignore */ }
    idbPromise = null;
  }

  if (typeof indexedDB !== 'undefined') {
    await new Promise((resolve) => {
      try {
        const req = indexedDB.deleteDatabase(IDB_NAME);
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
        req.onblocked = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.clear();
    } catch (err) {
      log.error('[DatabaseAdapter] Erro ao limpar localStorage:', err);
    }
  }

  if (typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.clear();
    } catch { /* ignore */ }
  }

  await purgeVault();
}

/**
 * Agenda a serialização em background (debounce) para evitar bloqueio de UI.
 * No desktop grava o arquivo real (vault); em todos os ambientes espelha no IndexedDB.
 */
let flushTimeout = null;
export function scheduleBackgroundPersist(exportFn) {
  if (flushTimeout) clearTimeout(flushTimeout);
  flushTimeout = setTimeout(async () => {
    flushTimeout = null;
    try {
      const bytes = exportFn();
      if (!bytes) return;
      const snapshot = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      const meta = { updatedAt: Date.now(), size: snapshot.byteLength };

      await saveSnapshotToIndexedDB(snapshot, meta);

      if (isDesktopVaultAvailable()) {
        await saveSnapshotToVault(snapshot);
      }
    } catch (err) {
      log.error('[DatabaseAdapter] Erro ao persistir snapshot:', err);
    }
  }, 300);
}
