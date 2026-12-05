/**
 * vaultStorage.js — Persistência binária atômica do vault SQLite no disco.
 *
 * Mantido sem dependência direta do Electron para ser testável em Vitest.
 * O renderer continua usando sql.js de forma síncrona; este módulo apenas
 * materializa o snapshot exportado em `nexomente-vault.sqlite` (userData),
 * com rotação de backups `.bak1..3` e escrita atômica via `.tmp` + rename.
 */
import fs from "fs";
import path from "path";

export const VAULT_FILENAME = "nexomente-vault.sqlite";
export const MAX_VAULT_BYTES = 512 * 1024 * 1024;
export const SQLITE_MAGIC = "SQLite format 3\0";
export const BACKUP_COUNT = 3;

export const VAULT_ERRORS = {
  INVALID_TYPE: "VAULT_INVALID_TYPE",
  INVALID_MAGIC: "VAULT_INVALID_MAGIC",
  TOO_LARGE: "VAULT_TOO_LARGE",
  IO_ERROR: "VAULT_IO_ERROR",
};

function toBuffer(input) {
  if (input == null) return null;
  if (Buffer.isBuffer(input)) return input;
  if (input instanceof Uint8Array) {
    return Buffer.from(input.buffer, input.byteOffset, input.byteLength);
  }
  if (Array.isArray(input)) return Buffer.from(input);
  if (input?.type === "Buffer" && Array.isArray(input.data)) {
    return Buffer.from(input.data);
  }
  return null;
}

export function isValidSqliteBuffer(input) {
  const buf = toBuffer(input);
  if (!buf || buf.length < SQLITE_MAGIC.length) return false;
  return buf.subarray(0, SQLITE_MAGIC.length).toString("latin1") === SQLITE_MAGIC;
}

function toError(error) {
  return error instanceof Error ? error.message : String(error);
}

/**
 * @param {{ userDataDir: string }} options
 */
export function createVaultStorage({ userDataDir }) {
  if (!userDataDir) {
    throw new Error("createVaultStorage requer userDataDir");
  }

  const vaultPath = path.join(userDataDir, VAULT_FILENAME);
  const purgedDir = path.join(userDataDir, "purged");
  let writeQueue = Promise.resolve();

  const tmpPath = () => `${vaultPath}.tmp`;
  const backupPath = (index) => `${vaultPath}.bak${index}`;

  function ensureDir() {
    fs.mkdirSync(userDataDir, { recursive: true });
  }

  function moveIfExists(from, to) {
    if (!fs.existsSync(from)) return;
    try {
      if (fs.existsSync(to)) fs.unlinkSync(to);
      fs.renameSync(from, to);
    } catch {
      // Rotação é melhor esforço; nunca impede a gravação principal.
    }
  }

  function rotateBackups() {
    moveIfExists(backupPath(BACKUP_COUNT - 1), backupPath(BACKUP_COUNT));
    moveIfExists(backupPath(BACKUP_COUNT - 2), backupPath(BACKUP_COUNT - 1));
    moveIfExists(vaultPath, backupPath(1));
  }

  function load() {
    ensureDir();
    const candidates = [
      vaultPath,
      backupPath(1),
      backupPath(2),
      backupPath(3),
    ];

    for (const candidate of candidates) {
      if (!fs.existsSync(candidate)) continue;
      try {
        const buf = fs.readFileSync(candidate);
        if (buf.length === 0 || !isValidSqliteBuffer(buf)) continue;
        return {
          bytes: new Uint8Array(buf),
          size: buf.length,
          source: path.basename(candidate),
          updatedAt: fs.statSync(candidate).mtimeMs,
        };
      } catch {
        // Tenta o próximo candidato (backup).
      }
    }

    return null;
  }

  function writeNow(input) {
    const buf = toBuffer(input);
    if (!buf) {
      return { success: false, error: VAULT_ERRORS.INVALID_TYPE };
    }
    if (buf.length > MAX_VAULT_BYTES) {
      return { success: false, error: VAULT_ERRORS.TOO_LARGE };
    }
    if (!isValidSqliteBuffer(buf)) {
      return { success: false, error: VAULT_ERRORS.INVALID_MAGIC };
    }

    ensureDir();
    const tmp = tmpPath();

    try {
      fs.writeFileSync(tmp, buf);
      rotateBackups();
      fs.renameSync(tmp, vaultPath);
      return {
        success: true,
        size: buf.length,
        updatedAt: Date.now(),
        source: VAULT_FILENAME,
      };
    } catch (error) {
      try {
        if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
      } catch {
        // ignore
      }
      return { success: false, error: VAULT_ERRORS.IO_ERROR, message: toError(error) };
    }
  }

  function save(input) {
    writeQueue = writeQueue.then(
      () => writeNow(input),
      () => writeNow(input)
    );
    return writeQueue;
  }

  function purge() {
    ensureDir();
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const destination = path.join(purgedDir, stamp);
    const targets = [
      vaultPath,
      backupPath(1),
      backupPath(2),
      backupPath(3),
      tmpPath(),
    ];

    const moved = [];
    try {
      for (const target of targets) {
        if (!fs.existsSync(target)) continue;
        fs.mkdirSync(destination, { recursive: true });
        const dest = path.join(destination, path.basename(target));
        fs.renameSync(target, dest);
        moved.push(path.basename(target));
      }
      return { success: true, moved, directory: destination };
    } catch (error) {
      return { success: false, error: VAULT_ERRORS.IO_ERROR, message: toError(error), moved };
    }
  }

  return {
    vaultPath,
    load,
    save,
    purge,
  };
}
