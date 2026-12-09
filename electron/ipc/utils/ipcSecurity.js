/**
 * ipcSecurity.js — Validação estrita de origens, navegação e remetentes IPC (E17 / SEC-02).
 *
 * Mantido sem dependência obrigatória do runtime Electron para testes unitários determinísticos.
 */
import path from "path";
import { fileURLToPath } from "url";

const DEFAULT_DEV_PORT = process.env.VITE_PORT || 5174;
const DEFAULT_DIST_INDEX = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
  "dist",
  "index.html"
);

export function getAllowedDevOrigins(devPort = DEFAULT_DEV_PORT) {
  return new Set([
    `http://localhost:${devPort}`,
    `http://127.0.0.1:${devPort}`,
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ]);
}

/**
 * Compara origens por igualdade exata via URL parser (bloqueia bypass por prefixo).
 */
export function isAllowedOrigin(origin, { devPort = DEFAULT_DEV_PORT } = {}) {
  if (typeof origin !== "string" || !origin.trim()) return false;
  try {
    const parsed = new URL(origin);
    return getAllowedDevOrigins(devPort).has(parsed.origin);
  } catch {
    return false;
  }
}

function normalizeFilePath(fsPath) {
  const resolved = path.resolve(fsPath);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

/**
 * Valida se uma URL de navegação ou de senderFrame pertence estritamente ao app.
 */
export function isAllowedNavigationUrl(
  rawUrl,
  {
    isDev = process.env.NODE_ENV === "development",
    devPort = DEFAULT_DEV_PORT,
    distIndexPath = DEFAULT_DIST_INDEX,
  } = {}
) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (isDev) {
    return (
      parsed.origin === `http://localhost:${devPort}` ||
      parsed.origin === `http://127.0.0.1:${devPort}`
    );
  }

  if (parsed.protocol !== "file:") return false;
  try {
    const targetPath = fileURLToPath(parsed);
    return normalizeFilePath(targetPath) === normalizeFilePath(distIndexPath);
  } catch {
    return false;
  }
}

/**
 * Valida URL externa antes de passar para shell.openExternal().
 */
export function isAllowedExternalUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Garante que a chamada IPC veio de um frame confiável do próprio NexoMente.
 * Quando `event.senderFrame` está presente (sempre verdadeiro no Electron real),
 * valida `event.senderFrame.url` estritamente contra `isAllowedNavigationUrl`.
 */
export function assertTrustedIpcSender(event, options = {}) {
  if (!event || !event.senderFrame) {
    if (options.requireSenderFrame) {
      throw new Error("Origem IPC ausente ou não confiável.");
    }
    return true;
  }
  const frameUrl = event.senderFrame.url;
  if (!isAllowedNavigationUrl(frameUrl, options)) {
    throw new Error(`Origem IPC não autorizada: ${String(frameUrl || "desconhecida")}`);
  }
  return true;
}
