import fs from "fs";
import path from "path";

const DEFAULT_MAX_ENTRIES = 500;
const DEFAULT_RETENTION_DAYS = 30;
const DEFAULT_MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

const SENSITIVE_PATTERNS = [
  [/\bsk-or-v1-[A-Za-z0-9_-]{8,}\b/g, "[REDACTED_KEY]"],
  [/\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{16,}\b/g, "[REDACTED_KEY]"],
  [/\bAIza[0-9A-Za-z_-]{20,}\b/g, "[REDACTED_KEY]"],
  [/\bgsk_[A-Za-z0-9_-]{16,}\b/g, "[REDACTED_KEY]"],
  [/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED_TOKEN]"],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, "[REDACTED_JWT]"],
  [/((?:api[_-]?key|apikey|token|secret|password|senha|authorization)\s*[:=]\s*["']?)([^\s,'"&\]}]+)/gi, "$1[REDACTED]"],
  [/[A-Za-z]:\\Users\\[^\\\s"'`<>|]+/gi, "<USER_HOME>"],
  [/\/Users\/[^/\s"'`<>|]+/g, "<USER_HOME>"],
  [/\/home\/[^/\s"'`<>|]+/g, "<USER_HOME>"],
];

export function redactMainText(text, maxLength = 2000) {
  if (text === null || text === undefined) return "";
  let out = typeof text === "string" ? text : String(text);
  for (const [pattern, replacement] of SENSITIVE_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  if (maxLength > 0 && out.length > maxLength) {
    return `${out.slice(0, maxLength - 3)}...`;
  }
  return out;
}

const SENSITIVE_KEY_RE = /^(api[_-]?key|apikey|token|access[_-]?token|refresh[_-]?token|secret|password|senha|authorization|cookie|set-cookie)$/i;

export function sanitizeMainObject(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return redactMainText(value, 1500);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (depth >= 4) return "[MaxDepth]";
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => sanitizeMainObject(item, depth + 1));
  if (typeof value !== "object") return redactMainText(String(value), 256);

  const out = {};
  for (const key of Object.keys(value).slice(0, 35)) {
    if (SENSITIVE_KEY_RE.test(key)) {
      out[key] = "[REDACTED]";
      continue;
    }
    const maxLen = key === "stack" || key === "componentStack" ? 4000 : 1000;
    const raw = value[key];
    out[key] = typeof raw === "string" ? redactMainText(raw, maxLen) : sanitizeMainObject(raw, depth + 1);
  }
  return out;
}

function generateId() {
  return `main_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Storage independente em JSONL para histórico diagnóstico no Electron (E14).
 */
export function createDiagnosticsStorage({
  userDataDir,
  maxEntries = DEFAULT_MAX_ENTRIES,
  retentionDays = DEFAULT_RETENTION_DAYS,
  maxFileBytes = DEFAULT_MAX_FILE_BYTES,
}) {
  if (!userDataDir || typeof userDataDir !== "string") {
    throw new Error("userDataDir inválido para DiagnosticsStorage");
  }

  const diagnosticsDir = path.join(userDataDir, "diagnostics");
  const filePath = path.join(diagnosticsDir, "errors.jsonl");
  const backupPath = path.join(diagnosticsDir, "errors.bak.jsonl");
  const retentionMs = retentionDays * 24 * 60 * 60 * 1000;

  function ensureDir() {
    if (!fs.existsSync(diagnosticsDir)) {
      fs.mkdirSync(diagnosticsDir, { recursive: true });
    }
  }

  function pruneAndSort(items, now = Date.now()) {
    const cutoff = now - retentionMs;
    const dedup = new Map();

    for (const item of items) {
      if (!item || typeof item !== "object") continue;
      const ts = Date.parse(item.lastSeenAt || item.timestamp || "");
      if (!Number.isNaN(ts) && ts < cutoff) continue;
      const key = item.id || generateId();
      dedup.set(key, item);
    }

    const sorted = [...dedup.values()].sort((a, b) => {
      const ta = Date.parse(a.lastSeenAt || a.timestamp || "") || 0;
      const tb = Date.parse(b.lastSeenAt || b.timestamp || "") || 0;
      return tb - ta;
    });

    return sorted.slice(0, maxEntries);
  }

  function readRawEntries() {
    if (!fs.existsSync(filePath)) return [];
    const content = fs.readFileSync(filePath, "utf-8");
    const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const parsed = [];
    for (const line of lines) {
      try {
        parsed.push(JSON.parse(line));
      } catch { /* ignora linha parcial/corrompida */ }
    }
    return parsed;
  }

  function list() {
    const valid = pruneAndSort(readRawEntries());
    return valid;
  }

  function rewriteCompact(entries) {
    ensureDir();
    const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    const body = entries.map((item) => JSON.stringify(item)).join("\n");
    fs.writeFileSync(tmpPath, body ? `${body}\n` : "", "utf-8");
    fs.renameSync(tmpPath, filePath);
  }

  function rotateIfNeeded() {
    if (!fs.existsSync(filePath)) return;
    const stat = fs.statSync(filePath);
    if (stat.size >= maxFileBytes) {
      if (fs.existsSync(backupPath)) {
        fs.unlinkSync(backupPath);
      }
      fs.renameSync(filePath, backupPath);
    }
  }

  function append(rawEntry) {
    ensureDir();
    rotateIfNeeded();

    const nowIso = new Date().toISOString();
    const sanitized = sanitizeMainObject({
      id: rawEntry?.id || generateId(),
      timestamp: rawEntry?.timestamp || nowIso,
      lastSeenAt: rawEntry?.lastSeenAt || rawEntry?.timestamp || nowIso,
      occurrences: rawEntry?.occurrences || 1,
      fingerprint: rawEntry?.fingerprint || `${rawEntry?.source || "electron-main"}|${rawEntry?.severity || "error"}|${rawEntry?.module || "electron-main"}|${rawEntry?.message || ""}`,
      source: rawEntry?.source || "electron-main",
      severity: ["critical", "error", "warn"].includes(rawEntry?.severity) ? rawEntry.severity : "error",
      module: rawEntry?.module || "electron-main",
      code: rawEntry?.code || "ERR_ELECTRON_MAIN",
      title: rawEntry?.title || "Erro no processo Desktop",
      message: rawEntry?.message || "Erro sem mensagem detalhada.",
      cause: rawEntry?.cause || rawEntry?.message || "Falha interna no processo Electron.",
      consequence: rawEntry?.consequence || "A operação nativa solicitada pode não ter sido concluída.",
      action: rawEntry?.action || "",
      route: rawEntry?.route || "",
      stack: rawEntry?.stack || "",
      componentStack: rawEntry?.componentStack || "",
      breadcrumbs: Array.isArray(rawEntry?.breadcrumbs) ? rawEntry.breadcrumbs : [],
      environment: rawEntry?.environment || {
        appVersion: "1.1.0",
        runtime: "electron",
        platform: process.platform,
      },
    });

    fs.appendFileSync(filePath, `${JSON.stringify(sanitized)}\n`, "utf-8");

    // Mantém teto de maxEntries e retenção em arquivo após append
    const current = readRawEntries();
    if (current.length > maxEntries) {
      rewriteCompact(pruneAndSort(current));
    }

    return sanitized;
  }

  function clear() {
    if (fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, "", "utf-8");
    }
    if (fs.existsSync(backupPath)) {
      fs.unlinkSync(backupPath);
    }
    return { success: true };
  }

  return {
    filePath,
    backupPath,
    list,
    append,
    clear,
  };
}
