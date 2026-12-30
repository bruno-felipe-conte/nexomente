/**
 * syncEngine.js — Motor de sincronização multi-dispositivo opt-in E2EE & user-owned (E27 / BUR-30).
 *
 * - Criptografia obrigatória AES-256-GCM + PBKDF2-SHA256 (reutiliza backupCrypto.js).
 * - Integridade verificada via checksum SHA-256 antes do merge transacional (backupMerge.js).
 * - 3 transportes user-owned:
 *   1. Arquivo cifrado (nexomente-sync.json) — Google Drive / OneDrive / iCloud / Syncthing
 *   2. Pasta sincronizada (Electron IPC confinado / File System Access API Web)
 *   3. WebDAV HTTPS (http:// apenas loopback)
 * - Nunca persiste a senha E2EE em localStorage nem logs.
 */

import { encryptBackupPayload, decryptBackupPayload } from './backupCrypto.js';
import { mergeSqliteDatabases } from './backupMerge.js';
import { mergeImportedThreads as mergeCopilotThreads } from '../ai/copilotThreads.js';

export const SYNC_FORMAT = 'nexomente-sync-v1';
export const SYNC_META_KEY = 'nexomente_sync_meta_v1';
export const SYNC_DEVICE_ID_KEY = 'nexomente_sync_device_id';
export const SYNC_FILENAME = 'nexomente-sync.json';
export const WEBDAV_SECRET_KEY = 'nexomente_webdav_password';

function bytesToBase64(bytes) {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(String(base64 || '').trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function getOrCreateDeviceId(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (storage) {
    const existing = storage.getItem(SYNC_DEVICE_ID_KEY);
    if (existing && /^dev_[a-zA-Z0-9_-]+$/.test(existing)) return existing;
  }
  const suffix =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  const id = `dev_${suffix}`;
  if (storage) {
    try {
      storage.setItem(SYNC_DEVICE_ID_KEY, id);
    } catch {
      // ignora cota
    }
  }
  return id;
}

export async function computeSha256Hex(bytes) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto API indisponível para calcular checksum SHA-256.');
  }
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const digest = await subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function validateWebDavUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new Error('Informe a URL do servidor WebDAV.');
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('URL WebDAV inválida.');
  }
  const host = parsed.hostname.toLowerCase();
  const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLoopback)) {
    throw new Error('WebDAV remoto exige HTTPS (HTTP permitido apenas para localhost/127.0.0.1).');
  }
  return parsed.toString().replace(/\/+$/, '');
}

export function getSyncMeta(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const fallback = {
    mode: 'file',
    syncFolder: '',
    webdavUrl: '',
    webdavUser: '',
    lastSyncAt: null,
    lastDirection: null,
  };
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(SYNC_META_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const validMode = ['file', 'folder', 'webdav'].includes(parsed?.mode) ? parsed.mode : 'file';
    return {
      mode: validMode,
      syncFolder: typeof parsed?.syncFolder === 'string' ? parsed.syncFolder : '',
      webdavUrl: typeof parsed?.webdavUrl === 'string' ? parsed.webdavUrl : '',
      webdavUser: typeof parsed?.webdavUser === 'string' ? parsed.webdavUser : '',
      lastSyncAt: typeof parsed?.lastSyncAt === 'string' ? parsed.lastSyncAt : null,
      lastDirection: parsed?.lastDirection === 'push' || parsed?.lastDirection === 'pull' ? parsed.lastDirection : null,
    };
  } catch {
    return fallback;
  }
}

export function saveSyncMeta(
  updates,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) {
  const next = { ...getSyncMeta(storage), ...updates };
  // Garante que nenhuma senha seja gravada nos metadados
  delete next.password;
  delete next.e2eePassword;
  delete next.webdavPassword;
  if (storage) {
    try {
      storage.setItem(SYNC_META_KEY, JSON.stringify(next));
    } catch {
      // ignora cota
    }
  }
  return next;
}

export async function buildEncryptedSyncEnvelope({
  sqliteBytes,
  copilotThreads = [],
  password,
  deviceId = getOrCreateDeviceId(),
  now = new Date(),
}) {
  if (!(sqliteBytes instanceof Uint8Array) || sqliteBytes.byteLength === 0) {
    throw new Error('Banco SQLite vazio ou indisponível para sincronização.');
  }
  const checksumSha256 = await computeSha256Hex(sqliteBytes);
  const payload = {
    app: 'NexoMente',
    format: SYNC_FORMAT,
    deviceId,
    exportedAt: now.toISOString(),
    checksumSha256,
    sqliteBase64: bytesToBase64(sqliteBytes),
    copilotThreads: Array.isArray(copilotThreads) ? copilotThreads : [],
  };
  return encryptBackupPayload(payload, password);
}

async function resolveInitSqlJs(providedFn) {
  if (typeof providedFn === 'function') return providedFn;
  if (typeof window !== 'undefined' && typeof window.initSqlJs === 'function') {
    return () => window.initSqlJs({ locateFile: (file) => `./${file}` });
  }
  const mod = await import('sql.js');
  const fn = mod.default || mod;
  return () => fn();
}

export async function parseAndApplySyncEnvelope({
  envelope,
  password,
  targetDb,
  initSqlJsFn = null,
  currentThreads = [],
}) {
  const payload = await decryptBackupPayload(envelope, password);
  if (payload?.format !== SYNC_FORMAT || !payload?.sqliteBase64) {
    throw new Error('Envelope de sincronização inválido ou incompatível.');
  }
  const sqliteBytes = base64ToBytes(payload.sqliteBase64);
  const actualHash = await computeSha256Hex(sqliteBytes);
  if (!payload.checksumSha256 || actualHash !== payload.checksumSha256) {
    throw new Error('Falha de integridade: checksum SHA-256 divergente.');
  }

  const initFn = await resolveInitSqlJs(initSqlJsFn);
  const SQL = await initFn();
  const incomingDb = new SQL.Database(sqliteBytes);
  let mergeSummary;
  try {
    mergeSummary = mergeSqliteDatabases(targetDb, incomingDb);
  } finally {
    incomingDb.close?.();
  }

  const mergedThreads = Array.isArray(payload.copilotThreads)
    ? mergeCopilotThreads(currentThreads, payload.copilotThreads)
    : currentThreads;

  return {
    mergeSummary,
    mergedThreads,
    remoteDeviceId: payload.deviceId || 'unknown',
    exportedAt: payload.exportedAt || null,
  };
}

export function downloadSyncFile(envelope) {
  const serialized = JSON.stringify(envelope, null, 2);
  if (typeof document !== 'undefined' && typeof URL !== 'undefined' && typeof Blob !== 'undefined') {
    const blob = new Blob([serialized], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = SYNC_FILENAME;
    a.click();
    URL.revokeObjectURL(url);
  }
  return serialized;
}

export async function pushToSyncFolder({ envelope, dirHandle = null }) {
  const serialized = JSON.stringify(envelope);
  if (typeof window !== 'undefined' && typeof window.electronAPI?.syncWriteFile === 'function') {
    const res = await window.electronAPI.syncWriteFile(serialized);
    if (!res?.success) {
      throw new Error(res?.error || 'Falha ao gravar arquivo na pasta de sincronização.');
    }
    return res.data || res;
  }
  if (!dirHandle || typeof dirHandle.getFileHandle !== 'function') {
    throw new Error('Selecione uma pasta de sincronização primeiro.');
  }
  const fileHandle = await dirHandle.getFileHandle(SYNC_FILENAME, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(serialized);
  await writable.close();
  return { sizeBytes: serialized.length };
}

export async function pullFromSyncFolder({ dirHandle = null }) {
  if (typeof window !== 'undefined' && typeof window.electronAPI?.syncReadFile === 'function') {
    const res = await window.electronAPI.syncReadFile();
    if (!res?.success) {
      throw new Error(res?.error || 'Falha ao ler arquivo da pasta de sincronização.');
    }
    const content = res?.data?.content ?? res?.content ?? null;
    if (!content) {
      throw new Error('Nenhum arquivo nexomente-sync.json encontrado na pasta.');
    }
    return JSON.parse(content);
  }
  if (!dirHandle || typeof dirHandle.getFileHandle !== 'function') {
    throw new Error('Selecione uma pasta de sincronização primeiro.');
  }
  const fileHandle = await dirHandle.getFileHandle(SYNC_FILENAME);
  const file = await fileHandle.getFile();
  return JSON.parse(await file.text());
}

function buildBasicAuthHeader(username, password) {
  if (!username && !password) return null;
  const raw = `${username || ''}:${password || ''}`;
  const encoded = btoa(unescape(encodeURIComponent(raw)));
  return `Basic ${encoded}`;
}

export async function pushToWebDav({
  url,
  username = '',
  password = '',
  envelope,
  fetchFn = globalThis.fetch,
}) {
  const baseUrl = validateWebDavUrl(url);
  const targetUrl = `${baseUrl}/${SYNC_FILENAME}`;
  const headers = { 'Content-Type': 'application/json' };
  const auth = buildBasicAuthHeader(username, password);
  if (auth) headers.Authorization = auth;

  const res = await fetchFn(targetUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify(envelope),
  });
  if (!res.ok) {
    throw new Error(`WebDAV PUT falhou (HTTP ${res.status}).`);
  }
  return { ok: true, status: res.status };
}

export async function pullFromWebDav({
  url,
  username = '',
  password = '',
  fetchFn = globalThis.fetch,
}) {
  const baseUrl = validateWebDavUrl(url);
  const targetUrl = `${baseUrl}/${SYNC_FILENAME}`;
  const headers = { Accept: 'application/json' };
  const auth = buildBasicAuthHeader(username, password);
  if (auth) headers.Authorization = auth;

  const res = await fetchFn(targetUrl, { method: 'GET', headers });
  if (!res.ok) {
    throw new Error(`WebDAV GET falhou (HTTP ${res.status}).`);
  }
  return res.json();
}
