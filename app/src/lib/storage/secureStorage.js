import { log } from '../../core/log.js';
/**
 * Armazenamento seguro de dados sensíveis utilizando Web Crypto API (AES-GCM).
 * Deriva uma chave estável e segura baseada no ambiente local do dispositivo.
 */

const ENCRYPTION_PREFIX = "enc:v1:";
const SALT = new Uint8Array([110, 101, 120, 111, 109, 101, 110, 116, 101, 95, 115, 101, 99, 117, 114, 101]); // "nexomente_secure"

let cachedKey = null;

async function getDeviceKey() {
  if (cachedKey) return cachedKey;
  if (typeof window === "undefined" || !window.crypto || !window.crypto.subtle) {
    return null;
  }

  // Identificador do dispositivo como material de chave base
  const rawId = `${navigator.userAgent || "default"}_${screen.width || 1920}x${screen.height || 1080}_nexomente`;
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    "raw",
    enc.encode(rawId),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  cachedKey = await window.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: SALT,
      iterations: 100000,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );

  return cachedKey;
}

function hasNativeSecretsBridge() {
  return (
    typeof window !== "undefined" &&
    typeof window.electronAPI?.secretsGet === "function" &&
    typeof window.electronAPI?.secretsSet === "function" &&
    typeof window.electronAPI?.secretsDelete === "function"
  );
}

export async function encryptSensitiveData(plainText) {
  if (typeof plainText !== "string") {
    plainText = JSON.stringify(plainText);
  }
  const key = await getDeviceKey();
  if (!key) {
    throw new Error("Web Crypto API indisponível para cifrar segredo com segurança.");
  }

  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encodedData = new TextEncoder().encode(plainText);

  const ciphertext = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encodedData
  );

  const ivBase64 = btoa(String.fromCharCode(...iv));
  const cipherBase64 = btoa(String.fromCharCode(...new Uint8Array(ciphertext)));

  return `${ENCRYPTION_PREFIX}${ivBase64}:${cipherBase64}`;
}

export async function decryptSensitiveData(encryptedData) {
  if (typeof encryptedData !== "string" || !encryptedData.startsWith(ENCRYPTION_PREFIX)) {
    return encryptedData;
  }
  try {
    const key = await getDeviceKey();
    if (!key) return encryptedData;

    const parts = encryptedData.slice(ENCRYPTION_PREFIX.length).split(":");
    if (parts.length !== 2) return encryptedData;

    const iv = Uint8Array.from(atob(parts[0]), (c) => c.charCodeAt(0));
    const ciphertext = Uint8Array.from(atob(parts[1]), (c) => c.charCodeAt(0));

    const decrypted = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      ciphertext
    );

    return new TextDecoder().decode(decrypted);
  } catch (e) {
    log.warn("[SECURE STORAGE] Falha na decriptação:", e.message);
    return null;
  }
}

export const secureStorage = {
  async setItem(key, value) {
    const serialized = typeof value === "string" ? value : JSON.stringify(value);
    const encrypted = await encryptSensitiveData(serialized);
    localStorage.setItem(key, encrypted);
  },

  async getItem(key) {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const decrypted = await decryptSensitiveData(raw);
    try {
      return JSON.parse(decrypted);
    } catch {
      return decrypted;
    }
  },

  removeItem(key) {
    localStorage.removeItem(key);
  },
};

const secretCache = new Map();

export function getSecretSync(key) {
  const cached = secretCache.get(key);
  if (hasNativeSecretsBridge()) {
    return cached?.plain || "";
  }
  if (typeof localStorage === "undefined") {
    return cached?.plain || "";
  }
  const raw = localStorage.getItem(key);
  if (!raw) {
    secretCache.delete(key);
    return "";
  }
  if (!raw.startsWith(ENCRYPTION_PREFIX)) {
    secretCache.set(key, { raw, plain: raw });
    // Migração silenciosa para armazenamento cifrado em background
    setSecret(key, raw).catch(() => {});
    return raw;
  }
  if (cached && cached.raw === raw) {
    return cached.plain || "";
  }
  return "";
}

export async function hydrateSecret(key) {
  // Desktop (Electron): usa cofre criptográfico do SO (safeStorage) e migra legado do localStorage
  if (hasNativeSecretsBridge()) {
    try {
      const res = await window.electronAPI.secretsGet(key);
      if (res?.success && res.value) {
        secretCache.set(key, { raw: "__native__", plain: res.value });
        if (typeof localStorage !== "undefined") localStorage.removeItem(key);
        return res.value;
      }
      // Migração aditiva única de valor legado do localStorage para safeStorage
      if (typeof localStorage !== "undefined") {
        const legacyRaw = localStorage.getItem(key);
        if (legacyRaw) {
          const plain = legacyRaw.startsWith(ENCRYPTION_PREFIX)
            ? await decryptSensitiveData(legacyRaw)
            : legacyRaw;
          if (typeof plain === "string" && plain.trim()) {
            const setRes = await window.electronAPI.secretsSet(key, plain.trim());
            if (setRes?.success) {
              localStorage.removeItem(key);
              secretCache.set(key, { raw: "__native__", plain: plain.trim() });
              return plain.trim();
            }
          }
        }
      }
      secretCache.delete(key);
      return "";
    } catch (e) {
      log.warn("[SECURE STORAGE] Falha ao hidratar segredo via safeStorage:", e.message);
      return "";
    }
  }

  if (typeof localStorage === "undefined") return "";
  const raw = localStorage.getItem(key);
  if (!raw) {
    secretCache.delete(key);
    return "";
  }
  if (!raw.startsWith(ENCRYPTION_PREFIX)) {
    secretCache.set(key, { raw, plain: raw });
    try {
      await setSecret(key, raw);
    } catch {
      // Mantém apenas em memória se Web Crypto estiver indisponível
    }
    return raw;
  }
  const decrypted = await decryptSensitiveData(raw);
  const value = typeof decrypted === "string" ? decrypted : "";
  secretCache.set(key, { raw, plain: value });
  return value;
}

export async function setSecret(key, value) {
  const clean = typeof value === "string" ? value.trim() : "";
  if (!clean) {
    secretCache.delete(key);
    if (hasNativeSecretsBridge()) {
      await window.electronAPI.secretsDelete(key).catch(() => {});
    }
    if (typeof localStorage !== "undefined") localStorage.removeItem(key);
    return "";
  }

  if (hasNativeSecretsBridge()) {
    const res = await window.electronAPI.secretsSet(key, clean);
    if (!res?.success) {
      throw new Error(res?.error || "Falha ao gravar segredo no cofre nativo (safeStorage).");
    }
    if (typeof localStorage !== "undefined") localStorage.removeItem(key);
    secretCache.set(key, { raw: "__native__", plain: clean });
    return "__native__";
  }

  if (typeof localStorage !== "undefined") {
    const encrypted = await encryptSensitiveData(clean);
    localStorage.setItem(key, encrypted);
    secretCache.set(key, { raw: encrypted, plain: clean });
    return encrypted;
  }
  secretCache.set(key, { raw: clean, plain: clean });
  return clean;
}

export function clearSecretCache(key) {
  if (key) secretCache.delete(key);
  else secretCache.clear();
}
