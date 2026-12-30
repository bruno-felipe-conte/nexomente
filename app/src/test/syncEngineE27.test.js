import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import initSqlJs from 'sql.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

vi.mock('electron', () => ({
  default: {
    ipcMain: { handle: vi.fn() },
    app: { getPath: () => os.tmpdir() },
  },
}));

import {
  SYNC_FORMAT,
  SYNC_FILENAME,
  getOrCreateDeviceId,
  computeSha256Hex,
  validateWebDavUrl,
  getSyncMeta,
  saveSyncMeta,
  buildEncryptedSyncEnvelope,
  parseAndApplySyncEnvelope,
  pushToWebDav,
  pullFromWebDav,
  pushToSyncFolder,
  pullFromSyncFolder,
} from '../lib/storage/syncEngine';
import {
  ALLOWED_SYNC_FILENAME,
  resolveAllowedSyncFilePath,
  readSyncFile,
  writeSyncFile,
} from '../../../electron/ipc/syncHandlers';

function setupSchema(db) {
  db.run(`
    CREATE TABLE pastas (id TEXT PRIMARY KEY, nome TEXT NOT NULL, parent_id TEXT, cor TEXT, icone TEXT, created_at TEXT);
    CREATE TABLE notas (id TEXT PRIMARY KEY, pasta_id TEXT, tipo TEXT NOT NULL, titulo TEXT NOT NULL, conteudo TEXT, tags TEXT, criado_em TEXT, atualizado_em TEXT, status TEXT);
    CREATE TABLE flashcards (id TEXT PRIMARY KEY, nota_id TEXT, materia_id TEXT, frente TEXT NOT NULL, verso TEXT NOT NULL, intervalo INTEGER, repeticoes INTEGER, ease_factor REAL, next_review TEXT, created_at TEXT, updated_at TEXT);
  `);
}

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

describe('E27 — syncEngine (RF-E27-01..03)', () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexomente-sync-e27-'));
  });

  afterEach(() => {
    if (tmpDir && fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('gera deviceId estável e nunca persiste senhas em saveSyncMeta', () => {
    const storage = createMemoryStorage();
    const id1 = getOrCreateDeviceId(storage);
    const id2 = getOrCreateDeviceId(storage);
    expect(id1).toMatch(/^dev_[a-zA-Z0-9_-]+$/);
    expect(id2).toBe(id1);

    const saved = saveSyncMeta(
      {
        mode: 'webdav',
        webdavUrl: 'https://cloud.example.com/dav',
        webdavUser: 'bruno',
        password: 'secret-password',
        e2eePassword: 'secret-e2ee-password',
        webdavPassword: 'secret-dav-password',
      },
      storage
    );
    expect(saved.mode).toBe('webdav');
    expect(saved.password).toBeUndefined();
    expect(saved.e2eePassword).toBeUndefined();
    expect(saved.webdavPassword).toBeUndefined();
    const raw = JSON.stringify(getSyncMeta(storage));
    expect(raw).not.toContain('secret-password');
    expect(raw).not.toContain('secret-e2ee-password');
    expect(raw).not.toContain('secret-dav-password');
  });

  it('faz round-trip E2EE completo mesclando SQLite e copilotThreads sem sobrescrever nota mais recente', async () => {
    const SQL = await initSqlJs();
    const remoteDb = new SQL.Database();
    const localDb = new SQL.Database();
    setupSchema(remoteDb);
    setupSchema(localDb);

    remoteDb.run(
      "INSERT INTO notas (id, tipo, titulo, conteudo, atualizado_em) VALUES ('n1', 'nota', 'Remota Mais Nova', 'novo', '2026-12-20T10:00:00Z')"
    );
    remoteDb.run(
      "INSERT INTO notas (id, tipo, titulo, conteudo, atualizado_em) VALUES ('n2', 'nota', 'Remota Antiga', 'velho', '2026-12-01T10:00:00Z')"
    );
    remoteDb.run(
      "INSERT INTO flashcards (id, frente, verso, updated_at) VALUES ('c-remote', 'Q?', 'A!', '2026-12-15T10:00:00Z')"
    );

    localDb.run(
      "INSERT INTO notas (id, tipo, titulo, conteudo, atualizado_em) VALUES ('n1', 'nota', 'Local Antiga', 'antigo', '2026-12-05T10:00:00Z')"
    );
    localDb.run(
      "INSERT INTO notas (id, tipo, titulo, conteudo, atualizado_em) VALUES ('n2', 'nota', 'Local Mais Nova', 'atual', '2026-12-25T10:00:00Z')"
    );

    const remoteThreads = [
      { id: 't-remote', title: 'Thread Remota', updatedAt: '2026-12-20T10:00:00Z', messages: [{ id: 'm1', role: 'user', content: 'oi' }] },
    ];
    const currentThreads = [
      { id: 't-local', title: 'Thread Local', updatedAt: '2026-12-21T10:00:00Z', messages: [{ id: 'm2', role: 'user', content: 'olá' }] },
    ];

    const sqliteBytes = new Uint8Array(remoteDb.export());
    const envelope = await buildEncryptedSyncEnvelope({
      sqliteBytes,
      copilotThreads: remoteThreads,
      password: 'senha-super-segura',
      deviceId: 'dev_remote01',
    });

    expect(envelope.encrypted).toBe(true);
    expect(JSON.stringify(envelope)).not.toContain('Remota Mais Nova');

    const result = await parseAndApplySyncEnvelope({
      envelope,
      password: 'senha-super-segura',
      targetDb: localDb,
      initSqlJsFn: () => Promise.resolve(SQL),
      currentThreads,
    });

    expect(result.remoteDeviceId).toBe('dev_remote01');
    expect(result.mergeSummary.inserted).toBe(1);
    expect(result.mergeSummary.updated).toBe(1);
    expect(result.mergeSummary.skipped).toBe(1);
    expect(result.mergedThreads.map((t) => t.id).sort()).toEqual(['t-local', 't-remote']);

    const n1 = localDb.exec("SELECT titulo FROM notas WHERE id = 'n1'")[0].values[0][0];
    const n2 = localDb.exec("SELECT titulo FROM notas WHERE id = 'n2'")[0].values[0][0];
    expect(n1).toBe('Remota Mais Nova');
    expect(n2).toBe('Local Mais Nova');

    remoteDb.close();
    localDb.close();
  });

  it('rejeita senha incorreta e checksum SHA-256 adulterado', async () => {
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    setupSchema(db);
    db.run("INSERT INTO pastas (id, nome) VALUES ('p1', 'Estudo')");
    const sqliteBytes = new Uint8Array(db.export());

    const envelope = await buildEncryptedSyncEnvelope({
      sqliteBytes,
      password: 'correta-password',
      deviceId: 'dev_a',
    });

    await expect(
      parseAndApplySyncEnvelope({
        envelope,
        password: 'errada-password',
        targetDb: db,
        initSqlJsFn: () => Promise.resolve(SQL),
      })
    ).rejects.toThrow();

    // Testa detecção de checksum SHA-256 divergente dentro do payload decifrado
    const { encryptBackupPayload } = await import('../lib/storage/backupCrypto.js');
    const tamperedEnvelope = await encryptBackupPayload(
      {
        app: 'NexoMente',
        format: SYNC_FORMAT,
        deviceId: 'dev_bad',
        exportedAt: new Date().toISOString(),
        checksumSha256: '0'.repeat(64),
        sqliteBase64: btoa(String.fromCharCode(...sqliteBytes)),
        copilotThreads: [],
      },
      'correta-password'
    );

    await expect(
      parseAndApplySyncEnvelope({
        envelope: tamperedEnvelope,
        password: 'correta-password',
        targetDb: db,
        initSqlJsFn: () => Promise.resolve(SQL),
      })
    ).rejects.toThrow(/checksum/i);

    const hash = await computeSha256Hex(sqliteBytes);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    db.close();
  });

  it('valida WebDAV (HTTPS remoto, HTTP loopback) e faz push/pull via fetch mockado', async () => {
    expect(() => validateWebDavUrl('http://cloud.exemplo.com/dav')).toThrow(/HTTPS/i);
    expect(() => validateWebDavUrl('ftp://cloud.exemplo.com/dav')).toThrow(/HTTPS/i);
    expect(validateWebDavUrl('https://cloud.exemplo.com/dav/')).toBe('https://cloud.exemplo.com/dav');
    expect(validateWebDavUrl('http://localhost:8080/dav/')).toBe('http://localhost:8080/dav');
    expect(validateWebDavUrl('http://127.0.0.1:8080/dav')).toBe('http://127.0.0.1:8080/dav');

    const stored = { body: null };
    const fetchFn = vi.fn(async (url, opts) => {
      if (opts.method === 'PUT') {
        expect(url).toBe(`https://cloud.exemplo.com/dav/${SYNC_FILENAME}`);
        expect(opts.headers.Authorization).toMatch(/^Basic /);
        stored.body = opts.body;
        return { ok: true, status: 201 };
      }
      return { ok: true, status: 200, json: async () => JSON.parse(stored.body) };
    });

    const envelope = { encrypted: true, format: 'nexomente-enc-v1', ciphertext: 'abc' };
    const pushRes = await pushToWebDav({
      url: 'https://cloud.exemplo.com/dav',
      username: 'user',
      password: 'app-password',
      envelope,
      fetchFn,
    });
    expect(pushRes.ok).toBe(true);

    const pulled = await pullFromWebDav({
      url: 'https://cloud.exemplo.com/dav',
      username: 'user',
      password: 'app-password',
      fetchFn,
    });
    expect(pulled).toEqual(envelope);
  });

  it('suporta pasta sincronizada Web via dirHandle mockado', async () => {
    let savedContent = '';
    const fileHandle = {
      createWritable: async () => ({
        write: async (data) => {
          savedContent = data;
        },
        close: async () => {},
      }),
      getFile: async () => ({
        text: async () => savedContent,
      }),
    };
    const dirHandle = {
      getFileHandle: vi.fn(async () => fileHandle),
    };
    const envelope = { encrypted: true, ciphertext: 'xyz' };
    await pushToSyncFolder({ envelope, dirHandle });
    const pulled = await pullFromSyncFolder({ dirHandle });
    expect(pulled).toEqual(envelope);
    expect(dirHandle.getFileHandle).toHaveBeenCalledWith(SYNC_FILENAME, { create: true });
  });

  it('confina electron/ipc/syncHandlers à pasta configurada e grava/lê atomicamente', () => {
    expect(() => resolveAllowedSyncFilePath('')).toThrow();
    expect(() => resolveAllowedSyncFilePath(tmpDir, '../evil.json')).toThrow();
    expect(() => resolveAllowedSyncFilePath(tmpDir, 'outro.json')).toThrow();

    const resolved = resolveAllowedSyncFilePath(tmpDir, ALLOWED_SYNC_FILENAME);
    expect(path.basename(resolved)).toBe(ALLOWED_SYNC_FILENAME);
    expect(readSyncFile(tmpDir)).toBeNull();

    const payload = JSON.stringify({ encrypted: true, sample: 123 });
    const meta = writeSyncFile(tmpDir, payload);
    expect(meta.sizeBytes).toBeGreaterThan(0);
    expect(readSyncFile(tmpDir)).toBe(payload);
    expect(fs.existsSync(`${resolved}.tmp`)).toBe(false);
  });
});
