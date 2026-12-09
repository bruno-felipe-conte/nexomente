/**
 * secretsStorage.js — Cofre nativo de segredos Desktop via electron.safeStorage (E17 / SEC-04).
 *
 * Protege API keys com DPAPI (Windows), Keychain (macOS) ou libsecret (Linux),
 * persistindo apenas blobs cifrados em `<userData>/secrets.json` com escrita atômica.
 * Falha fechado se `safeStorage.isEncryptionAvailable()` não estiver ativo (nunca grava texto plano).
 */
import fs from "fs";
import path from "path";

export const SECRETS_FILENAME = "secrets.json";
export const MAX_SECRET_LENGTH = 8192;

export const ALLOWED_SECRET_KEYS = new Set([
  "nexomente_ai_http_api_key",
  "nexomente_gemini_key",
]);

function assertAllowedKey(key) {
  if (typeof key !== "string" || !ALLOWED_SECRET_KEYS.has(key)) {
    throw new Error(`Chave de segredo não permitida: ${String(key)}`);
  }
}

function writeJsonAtomic(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), {
    encoding: "utf-8",
    mode: 0o600,
  });
  fs.renameSync(tmpPath, filePath);
}

/**
 * @param {{ userDataDir: string, safeStorage: { isEncryptionAvailable: Function, encryptString: Function, decryptString: Function } }} options
 */
export function createSecretsStorage({ userDataDir, safeStorage }) {
  if (!userDataDir) {
    throw new Error("createSecretsStorage requer userDataDir");
  }

  const filePath = path.join(userDataDir, SECRETS_FILENAME);

  function ensureEncryptionAvailable() {
    if (!safeStorage || typeof safeStorage.isEncryptionAvailable !== "function" || !safeStorage.isEncryptionAvailable()) {
      throw new Error("Cofre criptográfico do sistema operacional indisponível (safeStorage).");
    }
  }

  function readStore() {
    if (!fs.existsSync(filePath)) return {};
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function get(key) {
    assertAllowedKey(key);
    ensureEncryptionAvailable();
    const store = readStore();
    const entry = store[key];
    if (!entry || typeof entry.cipher !== "string") return "";
    const decrypted = safeStorage.decryptString(Buffer.from(entry.cipher, "base64"));
    return typeof decrypted === "string" ? decrypted : "";
  }

  function set(key, value) {
    assertAllowedKey(key);
    ensureEncryptionAvailable();
    const clean = typeof value === "string" ? value.trim() : "";
    if (clean.length > MAX_SECRET_LENGTH) {
      throw new Error("Segredo excede o tamanho máximo permitido.");
    }
    const store = readStore();
    if (!clean) {
      delete store[key];
      writeJsonAtomic(filePath, store);
      return { success: true, stored: false };
    }
    const encryptedBuf = safeStorage.encryptString(clean);
    store[key] = {
      v: 1,
      cipher: Buffer.from(encryptedBuf).toString("base64"),
      updatedAt: new Date().toISOString(),
    };
    writeJsonAtomic(filePath, store);
    return { success: true, stored: true };
  }

  function remove(key) {
    assertAllowedKey(key);
    const store = readStore();
    if (key in store) {
      delete store[key];
      writeJsonAtomic(filePath, store);
    }
    return { success: true };
  }

  return {
    filePath,
    get,
    set,
    remove,
  };
}
