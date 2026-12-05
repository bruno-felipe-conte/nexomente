import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createVaultStorage,
  isValidSqliteBuffer,
  VAULT_FILENAME,
} from '../../../electron/ipc/vaultStorage.js';
import {
  isDesktopVaultAvailable,
  loadSnapshotFromVault,
  saveSnapshotToVault,
  purgeVault,
} from '../infra/db/DatabaseAdapter.js';

const SQLITE_HEADER = 'SQLite format 3\u0000';

function makeSqliteBuffer(totalBytes = 4096) {
  const header = Buffer.from(SQLITE_HEADER, 'latin1');
  const padding = Buffer.alloc(Math.max(0, totalBytes - header.length), 0x20);
  return Buffer.concat([header, padding]);
}

describe('vaultStorage — persistência atômica em arquivo (E11)', () => {
  let dir;
  let vault;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexomente-vault-'));
    vault = createVaultStorage({ userDataDir: dir });
  });

  afterEach(() => {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });

  it('grava e lê o snapshot no arquivo principal', async () => {
    const bytes = makeSqliteBuffer();
    const result = await vault.save(bytes);
    expect(result.success).toBe(true);

    const vaultPath = path.join(dir, VAULT_FILENAME);
    expect(fs.existsSync(vaultPath)).toBe(true);
    expect(fs.existsSync(`${vaultPath}.tmp`)).toBe(false);

    const loaded = vault.load();
    expect(loaded).not.toBeNull();
    expect(loaded.size).toBe(bytes.length);
    expect(loaded.source).toBe(VAULT_FILENAME);
    expect(Buffer.from(loaded.bytes).equals(bytes)).toBe(true);
  });

  it('rotaciona .bak1..3 e mantém as 3 versões anteriores', async () => {
    const vaultPath = path.join(dir, VAULT_FILENAME);
    for (let version = 1; version <= 4; version += 1) {
      const bytes = makeSqliteBuffer(4096 + version);
      bytes[20] = version;
      const result = await vault.save(new Uint8Array(bytes));
      expect(result.success).toBe(true);
    }

    expect(fs.readFileSync(vaultPath)[20]).toBe(4);
    expect(fs.readFileSync(`${vaultPath}.bak1`)[20]).toBe(3);
    expect(fs.readFileSync(`${vaultPath}.bak2`)[20]).toBe(2);
    expect(fs.readFileSync(`${vaultPath}.bak3`)[20]).toBe(1);
  });

  it('rejeita payload sem cabeçalho SQLite e não sobrescreve o vault válido', async () => {
    const valid = makeSqliteBuffer();
    await vault.save(valid);

    const invalid = Buffer.from('isto nao e um banco sqlite valido');
    const result = await vault.save(invalid);
    expect(result.success).toBe(false);
    expect(result.error).toBe('VAULT_INVALID_MAGIC');

    const loaded = vault.load();
    expect(Buffer.from(loaded.bytes).equals(valid)).toBe(true);
  });

  it('rejeita tipos inválidos', async () => {
    const result = await vault.save('not-bytes');
    expect(result.success).toBe(false);
    expect(result.error).toBe('VAULT_INVALID_TYPE');
  });

  it('faz fallback para .bak1 quando o arquivo principal desaparece', async () => {
    const first = makeSqliteBuffer(4096);
    first[30] = 1;
    await vault.save(first);
    const second = makeSqliteBuffer(4096);
    second[30] = 2;
    await vault.save(second);

    fs.unlinkSync(path.join(dir, VAULT_FILENAME));
    const loaded = vault.load();
    expect(loaded.source).toBe(`${VAULT_FILENAME}.bak1`);
    expect(loaded.bytes[30]).toBe(1);
  });

  it('persiste uma base de 10 MB sem QuotaExceededError', async () => {
    const tenMb = makeSqliteBuffer(10 * 1024 * 1024);
    const result = await vault.save(tenMb);
    expect(result.success).toBe(true);
    expect(result.size).toBe(tenMb.length);

    const loaded = vault.load();
    expect(loaded.size).toBe(tenMb.length);
    expect(isValidSqliteBuffer(loaded.bytes)).toBe(true);
  });

  it('purge move vault e backups para quarentena e deixa o caminho ativo vazio', async () => {
    await vault.save(makeSqliteBuffer());
    await vault.save(makeSqliteBuffer(5000));

    const purged = vault.purge();
    expect(purged.success).toBe(true);
    expect(purged.moved.length).toBeGreaterThanOrEqual(2);
    expect(fs.existsSync(path.join(dir, VAULT_FILENAME))).toBe(false);
    expect(vault.load()).toBeNull();
    expect(fs.existsSync(purged.directory)).toBe(true);
  });
});

describe('DatabaseAdapter — ponte vault no renderer', () => {
  afterEach(() => {
    if (typeof window !== 'undefined') {
      delete window.electronAPI;
    }
    vi.restoreAllMocks();
  });

  it('detecta o vault, lê, grava e purga via electronAPI', async () => {
    const bytes = new Uint8Array(makeSqliteBuffer());
    const vaultSave = vi.fn().mockResolvedValue({ success: true });
    const vaultPurge = vi.fn().mockResolvedValue({ success: true });

    globalThis.window.electronAPI = {
      vaultLoad: vi.fn().mockResolvedValue({ success: true, bytes, size: bytes.length }),
      vaultSave,
      vaultPurge,
    };

    expect(isDesktopVaultAvailable()).toBe(true);

    const loaded = await loadSnapshotFromVault();
    expect(loaded).toBeInstanceOf(Uint8Array);
    expect(loaded.byteLength).toBe(bytes.length);

    await expect(saveSnapshotToVault(bytes)).resolves.toBe(true);
    expect(vaultSave).toHaveBeenCalledTimes(1);
    expect(vaultSave.mock.calls[0][0]).toBeInstanceOf(Uint8Array);

    await expect(purgeVault()).resolves.toBe(true);
    expect(vaultPurge).toHaveBeenCalledTimes(1);
  });

  it('retorna null/false quando o vault não está disponível', async () => {
    delete globalThis.window.electronAPI;
    expect(isDesktopVaultAvailable()).toBe(false);
    expect(await loadSnapshotFromVault()).toBeNull();
    expect(await saveSnapshotToVault(new Uint8Array([1, 2]))).toBe(false);
    expect(await purgeVault()).toBe(false);
  });
});
