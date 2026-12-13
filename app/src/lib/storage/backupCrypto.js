/**
 * backupCrypto.js — Criptografia autenticada opt-in para backups portáteis (E18 / SEC-12).
 *
 * Usa Web Crypto API (PBKDF2 SHA-256 250.000 iterações + AES-256-GCM),
 * compatível tanto com navegadores/Electron quanto com Node.js 20+.
 */

export const BACKUP_CRYPTO_FORMAT = 'nexomente-enc-v1';
export const PBKDF2_ITERATIONS = 250000;
export const MIN_BACKUP_PASSWORD_LENGTH = 6;

function getSubtleCrypto() {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.subtle || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('Web Crypto API indisponível neste ambiente para cifrar backups.');
  }
  return cryptoObj;
}

function uint8ToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToUint8(b64) {
  const binary = atob(String(b64 || ''));
  const len = binary.length;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(password, salt, iterations = PBKDF2_ITERATIONS, usage = ['encrypt']) {
  const { subtle } = getSubtleCrypto();
  const keyMaterial = await subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    usage
  );
}

export function isEncryptedBackup(parsed) {
  return Boolean(
    parsed &&
    typeof parsed === 'object' &&
    parsed.encrypted === true &&
    parsed.format === BACKUP_CRYPTO_FORMAT &&
    typeof parsed.salt === 'string' &&
    typeof parsed.iv === 'string' &&
    typeof parsed.ciphertext === 'string'
  );
}

export async function encryptBackupPayload(payload, password) {
  if (typeof password !== 'string' || password.length < MIN_BACKUP_PASSWORD_LENGTH) {
    throw new Error(`A senha do backup deve ter pelo menos ${MIN_BACKUP_PASSWORD_LENGTH} caracteres.`);
  }
  const cryptoObj = getSubtleCrypto();
  const salt = cryptoObj.getRandomValues(new Uint8Array(16));
  const iv = cryptoObj.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt, PBKDF2_ITERATIONS, ['encrypt']);

  const plaintextBytes = new TextEncoder().encode(JSON.stringify(payload));
  const cipherBuffer = await cryptoObj.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintextBytes
  );

  return {
    app: 'NexoMente',
    encrypted: true,
    format: BACKUP_CRYPTO_FORMAT,
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    exportedAt: payload?.exportedAt || new Date().toISOString(),
    salt: uint8ToBase64(salt),
    iv: uint8ToBase64(iv),
    ciphertext: uint8ToBase64(new Uint8Array(cipherBuffer)),
  };
}

export async function decryptBackupPayload(envelope, password) {
  if (!isEncryptedBackup(envelope)) {
    throw new Error('Formato de backup cifrado inválido.');
  }
  if (typeof password !== 'string' || !password) {
    throw new Error('Senha obrigatória para restaurar backup cifrado.');
  }
  const { subtle } = getSubtleCrypto();
  const salt = base64ToUint8(envelope.salt);
  const iv = base64ToUint8(envelope.iv);
  const cipherBytes = base64ToUint8(envelope.ciphertext);
  const iterations = Number(envelope.iterations) || PBKDF2_ITERATIONS;

  const key = await deriveAesKey(password, salt, iterations, ['decrypt']);
  let decryptedBuffer;
  try {
    decryptedBuffer = await subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      cipherBytes
    );
  } catch {
    throw new Error('Senha incorreta ou backup cifrado corrompido.');
  }

  return JSON.parse(new TextDecoder().decode(decryptedBuffer));
}
