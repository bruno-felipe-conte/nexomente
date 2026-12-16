/**
 * Núcleo Global de Tratamento de Erros e Histórico Diagnóstico (E14).
 *
 * Mantém histórico independente do SQLite (ring-buffer em localStorage + memória),
 * captura erros não tratados do renderer, aplica deduplicação, redação de segredos
 * e integra com o processo principal do Electron quando disponível.
 */
import { redactSensitiveText, sanitizeDiagnosticData } from './errorSanitizer.js';

export const STORAGE_KEY = 'nexomente_error_history_v1';
export const MAX_ENTRIES = 500;
export const RETENTION_DAYS = 30;
export const MAX_BREADCRUMBS = 15;
export const DEDUP_COOLDOWN_MS = 15000;
export const VALID_SEVERITIES = ['critical', 'error', 'warn'];

const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000;

let entries = null;
let breadcrumbs = [];
const listeners = new Set();
let toastHandler = null;
let isRecording = false;
let globalHandlersCleanup = null;

function generateId() {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `err_${crypto.randomUUID()}`;
    }
  } catch { /* ignore */ }
  return `err_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function safeLocalStorageGet(key) {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeLocalStorageSet(key, value) {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeLocalStorageRemove(key) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(key);
  } catch { /* ignore */ }
}

function pruneEntries(list, now = Date.now()) {
  const cutoff = now - RETENTION_MS;
  const filtered = (Array.isArray(list) ? list : []).filter((item) => {
    if (!item || typeof item !== 'object') return false;
    const ts = Date.parse(item.lastSeenAt || item.timestamp || '');
    return Number.isNaN(ts) || ts >= cutoff;
  });
  filtered.sort((a, b) => {
    const ta = Date.parse(a.lastSeenAt || a.timestamp || '') || 0;
    const tb = Date.parse(b.lastSeenAt || b.timestamp || '') || 0;
    return tb - ta;
  });
  return filtered.slice(0, MAX_ENTRIES);
}

function loadEntriesFromStorage() {
  if (entries !== null) return entries;
  try {
    const raw = safeLocalStorageGet(STORAGE_KEY);
    if (!raw) {
      entries = [];
      return entries;
    }
    const parsed = JSON.parse(raw);
    entries = pruneEntries(parsed);
  } catch {
    entries = [];
  }
  return entries;
}

function persistEntries(list) {
  const pruned = pruneEntries(list);
  entries = pruned;
  const ok = safeLocalStorageSet(STORAGE_KEY, JSON.stringify(pruned));
  if (!ok && pruned.length > 10) {
    // Em caso de QuotaExceededError, reduz pela metade para preservar registros mais recentes
    const halved = pruned.slice(0, Math.max(10, Math.floor(pruned.length / 2)));
    entries = halved;
    safeLocalStorageSet(STORAGE_KEY, JSON.stringify(halved));
  }
  return entries;
}

function notifyListeners() {
  const snapshot = getErrorHistory();
  for (const listener of listeners) {
    try {
      listener(snapshot);
    } catch { /* evita que erro em subscriber quebre o pipeline */ }
  }
}

const MODULE_TAXONOMY = {
  db: {
    title: 'Falha no banco de dados local',
    cause: 'Erro ao inicializar, ler ou gravar no motor SQLite local.',
    consequence: 'Dados recentes ou operações de leitura/gravação podem não ter sido aplicados.',
    code: 'ERR_DB_ENGINE',
  },
  storage: {
    title: 'Falha de persistência em armazenamento local',
    cause: 'Armazenamento indisponível, corrompido ou limite de cota excedido.',
    consequence: 'Sistema ativou mecanismo alternativo ou não conseguiu persistir alterações.',
    code: 'ERR_STORAGE',
  },
  ai: {
    title: 'Falha ou degradação no motor de IA',
    cause: 'Provedor de IA configurado não respondeu ou retornou erro.',
    consequence: 'Resposta da IA não foi concluída ou houve fallback para provedor alternativo.',
    code: 'ERR_AI_PROVIDER',
  },
  audio: {
    title: 'Falha no processamento de áudio/voz',
    cause: 'Permissão de microfone, codec Web Audio ou motor de voz indisponível.',
    consequence: 'Captura ou síntese de áudio ficou indisponível nesta sessão.',
    code: 'ERR_AUDIO_PIPELINE',
  },
  parser: {
    title: 'Falha ao processar ou importar conteúdo',
    cause: 'Formato de documento ou resposta estruturada inesperada durante a análise.',
    consequence: 'Parte do conteúdo ou dos cartões não pôde ser extraída.',
    code: 'ERR_CONTENT_PARSER',
  },
  ipc: {
    title: 'Falha de comunicação Desktop (IPC)',
    cause: 'Canal de comunicação entre interface e processo principal do Electron falhou.',
    consequence: 'A ação solicitada ao sistema operacional ou ao disco não foi concluída.',
    code: 'ERR_ELECTRON_IPC',
  },
  'electron-main': {
    title: 'Erro no processo principal Desktop',
    cause: 'Exceção capturada no processo nativo Electron.',
    consequence: 'Operações nativas ou persistência em disco podem ter sido afetadas.',
    code: 'ERR_ELECTRON_MAIN',
  },
  ui: {
    title: 'Falha de renderização na interface',
    cause: 'Componente React lançou exceção inesperada durante a renderização.',
    consequence: 'O módulo afetado foi isolado para proteger o restante do aplicativo.',
    code: 'ERR_REACT_BOUNDARY',
  },
  network: {
    title: 'Falha de rede ou requisição externa',
    cause: 'Tempo limite, desconexão ou resposta HTTP inválida.',
    consequence: 'A operação dependente de rede não pôde ser concluída.',
    code: 'ERR_NETWORK',
  },
  app: {
    title: 'Erro inesperado na aplicação',
    cause: 'Exceção ou rejeição assíncrona não tratada.',
    consequence: 'A ação em andamento pode ter sido interrompida.',
    code: 'ERR_UNHANDLED',
  },
};

function inferModuleFromMessage(message = '', explicitModule = '') {
  if (explicitModule) return explicitModule.toLowerCase();
  const lower = String(message).toLowerCase();
  if (lower.includes('wasm') || lower.includes('sqlite') || lower.includes('usedbstore') || lower.includes('nexomente-vault')) return 'db';
  if (lower.includes('quota') || lower.includes('indexeddb') || lower.includes('localstorage') || lower.includes('vault')) return 'storage';
  if (lower.includes('aiprovider') || lower.includes('httpprovider') || lower.includes('embedded') || lower.includes('gemini') || lower.includes('openrouter') || lower.includes('gguf')) return 'ai';
  if (lower.includes('vosk') || lower.includes('audio') || lower.includes('microfone') || lower.includes('speech')) return 'audio';
  if (lower.includes('parser') || lower.includes('flashcard')) return 'parser';
  if (lower.includes('ipc') || lower.includes('electron')) return 'ipc';
  if (lower.includes('fetch') || lower.includes('network') || lower.includes('http')) return 'network';
  return 'app';
}

function inferErrorTaxonomy({ module, message, code, severity }) {
  const normalizedModule = inferModuleFromMessage(message, module);
  const preset = MODULE_TAXONOMY[normalizedModule] || MODULE_TAXONOMY.app;
  return {
    module: normalizedModule,
    code: code || (severity === 'warn' ? preset.code.replace('ERR_', 'WARN_') : preset.code),
    title: preset.title,
    cause: redactSensitiveText(message || preset.cause, 500),
    consequence: preset.consequence,
  };
}

function computeFingerprint({ source, severity, module, code, message }) {
  const normalizedMsg = String(message || '')
    .replace(/\b\d+\b/g, '#')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
  return `${source || 'renderer'}|${severity}|${module}|${code}|${normalizedMsg}`;
}

export function collectEnvironmentSnapshot() {
  const hasElectron = typeof window !== 'undefined' && Boolean(window.electronAPI);
  return {
    appVersion: '1.3.1',
    runtime: hasElectron ? 'electron' : 'web',
    platform: typeof navigator !== 'undefined' ? navigator.platform || 'unknown' : 'node',
    theme: safeLocalStorageGet('nexomente_theme') || 'vanilla',
    locale: safeLocalStorageGet('nexomente_locale') || 'pt-BR',
    aiProvider: safeLocalStorageGet('nexomente_ai_provider') || 'embedded',
  };
}

function getCurrentRoute() {
  if (typeof window === 'undefined') return '';
  try {
    const params = new URLSearchParams(window.location.search || '');
    return params.get('tab') || safeLocalStorageGet('nexomente_last_tab') || '';
  } catch {
    return '';
  }
}

/**
 * Registra um breadcrumb leve no ring-buffer (máx 15 ações recentes).
 */
export function recordBreadcrumb(input) {
  if (!input) return;
  const item = typeof input === 'string'
    ? { category: 'app', message: input }
    : input;

  const entry = {
    ts: new Date().toISOString(),
    category: redactSensitiveText(item.category || 'app', 40),
    message: redactSensitiveText(item.message || '', 240),
  };
  if (item.data !== undefined) {
    entry.data = sanitizeDiagnosticData(item.data);
  }

  breadcrumbs = [...breadcrumbs, entry].slice(-MAX_BREADCRUMBS);
}

export function getBreadcrumbs() {
  return [...breadcrumbs];
}

function normalizeInput(input) {
  if (input instanceof Error) {
    return { error: input, message: input.message || input.name };
  }
  if (typeof input === 'string') {
    return { message: input };
  }
  if (input && typeof input === 'object') {
    return { ...input };
  }
  return { message: String(input ?? 'Erro desconhecido') };
}

/**
 * Identifica ruído transitório exclusivo do WebSocket de HMR de desenvolvimento (`/@vite/client`)
 * quando o servidor dev Vite reinicia com a aba aberta, sem mascarar erros da aplicação.
 */
export function isTransientViteHmrNoise({ message = '', stack = '', filename = '', cause = '' } = {}) {
  const originText = `${stack}\n${filename}\n${cause}`;
  if (!originText.includes('/@vite/client')) {
    return false;
  }
  const msg = String(message || '');
  return (
    msg.includes('send was called before connect') ||
    msg.includes("Cannot read properties of undefined (reading 'send')")
  );
}

/**
 * Registra um erro ou aviso estruturado no histórico diagnóstico global.
 */
export function reportError(input) {
  if (isRecording) return null;

  const normalized = normalizeInput(input);
  const preErr = normalized.error instanceof Error ? normalized.error : null;
  if (
    isTransientViteHmrNoise({
      message: normalized.message || preErr?.message || '',
      stack: normalized.stack || preErr?.stack || '',
      filename: normalized.filename || '',
      cause: normalized.cause || '',
    })
  ) {
    return null;
  }
  const severity = String(normalized.severity || 'error').toLowerCase();
  if (!VALID_SEVERITIES.includes(severity)) {
    return null;
  }

  isRecording = true;
  try {
    const errObj = normalized.error instanceof Error ? normalized.error : null;
    const rawMessage = normalized.message || errObj?.message || 'Ocorreu uma falha inesperada.';
    const taxonomy = inferErrorTaxonomy({
      module: normalized.module,
      message: rawMessage,
      code: normalized.code,
      severity,
    });

    const nowIso = new Date().toISOString();
    const nowMs = Date.parse(nowIso);
    const source = normalized.source || 'renderer';
    const message = redactSensitiveText(rawMessage, 1000);
    const title = redactSensitiveText(normalized.title || taxonomy.title, 180);
    const cause = redactSensitiveText(normalized.cause || taxonomy.cause, 1000);
    const consequence = redactSensitiveText(normalized.consequence || taxonomy.consequence, 1000);
    const stack = redactSensitiveText(normalized.stack || errObj?.stack || '', 4000);
    const componentStack = redactSensitiveText(normalized.componentStack || '', 4000);
    const action = redactSensitiveText(normalized.action || '', 240);
    const route = redactSensitiveText(normalized.route || getCurrentRoute(), 120);
    const code = redactSensitiveText(normalized.code || taxonomy.code, 80);
    const moduleName = redactSensitiveText(taxonomy.module, 60);
    const fingerprint = computeFingerprint({
      source,
      severity,
      module: moduleName,
      code,
      message,
    });

    const current = loadEntriesFromStorage();
    const existingIndex = current.findIndex((item) => {
      if (item.fingerprint !== fingerprint) return false;
      const lastMs = Date.parse(item.lastSeenAt || item.timestamp || '');
      return !Number.isNaN(lastMs) && (nowMs - lastMs) <= DEDUP_COOLDOWN_MS;
    });

    let savedEntry;
    let wasDeduplicated = false;

    if (existingIndex >= 0) {
      wasDeduplicated = true;
      const existing = current[existingIndex];
      savedEntry = {
        ...existing,
        occurrences: (existing.occurrences || 1) + 1,
        lastSeenAt: nowIso,
        breadcrumbs: getBreadcrumbs(),
      };
      const updatedList = [...current];
      updatedList[existingIndex] = savedEntry;
      persistEntries(updatedList);
    } else {
      savedEntry = sanitizeDiagnosticData({
        id: normalized.id || generateId(),
        timestamp: normalized.timestamp || nowIso,
        lastSeenAt: normalized.lastSeenAt || nowIso,
        occurrences: 1,
        fingerprint,
        source,
        severity,
        module: moduleName,
        code,
        title,
        message,
        cause,
        consequence,
        action,
        route,
        stack,
        componentStack,
        breadcrumbs: getBreadcrumbs(),
        environment: normalized.environment || collectEnvironmentSnapshot(),
      });
      persistEntries([savedEntry, ...current]);
    }

    notifyListeners();

    if (
      source === 'renderer' &&
      !wasDeduplicated &&
      typeof window !== 'undefined' &&
      typeof window.electronAPI?.diagnosticsRecord === 'function'
    ) {
      Promise.resolve(window.electronAPI.diagnosticsRecord(savedEntry)).catch(() => {});
    }

    if (
      !normalized.silent &&
      !wasDeduplicated &&
      (severity === 'error' || severity === 'critical') &&
      typeof toastHandler === 'function'
    ) {
      try {
        toastHandler(savedEntry);
      } catch { /* ignore toast errors */ }
    }

    return savedEntry;
  } finally {
    isRecording = false;
  }
}

/**
 * Mescla uma entrada recebida do Electron Main (sem reenviar ao IPC).
 */
export function ingestExternalError(rawEntry) {
  if (!rawEntry || typeof rawEntry !== 'object') return null;
  const severity = VALID_SEVERITIES.includes(String(rawEntry.severity).toLowerCase())
    ? String(rawEntry.severity).toLowerCase()
    : 'error';

  const current = loadEntriesFromStorage();
  if (rawEntry.id && current.some((item) => item.id === rawEntry.id)) {
    return null;
  }

  const normalized = sanitizeDiagnosticData({
    id: rawEntry.id || generateId(),
    timestamp: rawEntry.timestamp || new Date().toISOString(),
    lastSeenAt: rawEntry.lastSeenAt || rawEntry.timestamp || new Date().toISOString(),
    occurrences: rawEntry.occurrences || 1,
    fingerprint: rawEntry.fingerprint || computeFingerprint(rawEntry),
    source: rawEntry.source || 'electron-main',
    severity,
    module: rawEntry.module || 'electron-main',
    code: rawEntry.code || 'ERR_ELECTRON_MAIN',
    title: rawEntry.title || 'Erro no processo Desktop',
    message: rawEntry.message || '',
    cause: rawEntry.cause || rawEntry.message || 'Falha no processo principal.',
    consequence: rawEntry.consequence || 'Operação nativa pode ter sido afetada.',
    action: rawEntry.action || '',
    route: rawEntry.route || '',
    stack: rawEntry.stack || '',
    componentStack: rawEntry.componentStack || '',
    breadcrumbs: Array.isArray(rawEntry.breadcrumbs) ? rawEntry.breadcrumbs : [],
    environment: rawEntry.environment || collectEnvironmentSnapshot(),
  });

  persistEntries([normalized, ...current]);
  notifyListeners();
  return normalized;
}

/**
 * Sincroniza histórico persistido no processo principal Electron (`diagnostics:list`).
 */
export async function syncElectronDiagnostics() {
  if (typeof window === 'undefined' || typeof window.electronAPI?.diagnosticsList !== 'function') {
    return [];
  }
  try {
    const res = await window.electronAPI.diagnosticsList();
    const remoteEntries = Array.isArray(res?.entries) ? res.entries : [];
    if (remoteEntries.length === 0) return getErrorHistory();

    const current = loadEntriesFromStorage();
    const byId = new Map(current.map((e) => [e.id, e]));
    for (const item of remoteEntries) {
      if (item && item.id && !byId.has(item.id)) {
        byId.set(item.id, sanitizeDiagnosticData(item));
      }
    }
    const merged = persistEntries([...byId.values()]);
    notifyListeners();
    return merged;
  } catch {
    return getErrorHistory();
  }
}

/**
 * Retorna histórico filtrado (ordem cronológica reversa).
 */
export function getErrorHistory(filters = {}) {
  const list = loadEntriesFromStorage();
  const severityFilter = filters.severity && filters.severity !== 'all' ? filters.severity : null;
  const moduleFilter = filters.module && filters.module !== 'all' ? filters.module : null;
  const search = filters.search ? String(filters.search).trim().toLowerCase() : '';

  return list.filter((item) => {
    if (severityFilter && item.severity !== severityFilter) return false;
    if (moduleFilter && item.module !== moduleFilter) return false;
    if (search) {
      const haystack = [
        item.title,
        item.message,
        item.cause,
        item.consequence,
        item.module,
        item.code,
        item.route,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });
}

/**
 * Estatísticas agregadas do histórico atual.
 */
export function getErrorStats() {
  const list = loadEntriesFromStorage();
  const stats = {
    total: list.length,
    critical: 0,
    error: 0,
    warn: 0,
    byModule: {},
  };

  for (const item of list) {
    if (item.severity === 'critical') stats.critical += 1;
    else if (item.severity === 'error') stats.error += 1;
    else if (item.severity === 'warn') stats.warn += 1;
    const mod = item.module || 'app';
    stats.byModule[mod] = (stats.byModule[mod] || 0) + 1;
  }

  return stats;
}

/**
 * Limpa todo o histórico diagnóstico local e no Electron.
 */
export function clearErrorHistory() {
  entries = [];
  safeLocalStorageRemove(STORAGE_KEY);
  if (typeof window !== 'undefined' && typeof window.electronAPI?.diagnosticsClear === 'function') {
    Promise.resolve(window.electronAPI.diagnosticsClear()).catch(() => {});
  }
  notifyListeners();
}

export function subscribeErrorHistory(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setErrorToastHandler(handler) {
  toastHandler = typeof handler === 'function' ? handler : null;
}

/**
 * Instala captura global de erros JS síncronos/assíncronos no navegador.
 */
export function installGlobalErrorHandlers() {
  if (typeof window === 'undefined') return () => {};
  if (globalHandlersCleanup) return globalHandlersCleanup;

  const onWindowError = (event) => {
    const err = event?.error instanceof Error ? event.error : null;
    const msg = err?.message || event?.message || 'Erro de execução JavaScript não tratado';
    reportError({
      error: err,
      severity: 'error',
      module: 'app',
      code: 'ERR_WINDOW_ERROR',
      title: 'Erro inesperado de execução',
      message: msg,
      cause: event?.filename ? `${msg} (${event.filename}:${event.lineno || 0})` : msg,
      consequence: 'Uma operação em segundo plano ou interação atual foi interrompida.',
      stack: err?.stack || '',
    });
  };

  const onUnhandledRejection = (event) => {
    const reason = event?.reason;
    const err = reason instanceof Error ? reason : null;
    const msg = err?.message || (typeof reason === 'string' ? reason : 'Promise rejeitada sem tratamento');
    reportError({
      error: err,
      severity: 'error',
      module: 'app',
      code: 'ERR_UNHANDLED_REJECTION',
      title: 'Operação assíncrona falhou sem tratamento',
      message: msg,
      cause: msg,
      consequence: 'Uma requisição ou tarefa assíncrona não foi concluída corretamente.',
      stack: err?.stack || '',
    });
  };

  window.addEventListener('error', onWindowError);
  window.addEventListener('unhandledrejection', onUnhandledRejection);

  globalHandlersCleanup = () => {
    window.removeEventListener('error', onWindowError);
    window.removeEventListener('unhandledrejection', onUnhandledRejection);
    globalHandlersCleanup = null;
  };

  return globalHandlersCleanup;
}

export function resetErrorCenterForTests() {
  if (globalHandlersCleanup) {
    globalHandlersCleanup();
  }
  entries = [];
  breadcrumbs = [];
  toastHandler = null;
  isRecording = false;
  safeLocalStorageRemove(STORAGE_KEY);
  notifyListeners();
}
