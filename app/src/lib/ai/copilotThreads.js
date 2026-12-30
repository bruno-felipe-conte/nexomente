/**
 * @module copilotThreads
 * @description Persistência local de múltiplas sessões (threads) do Copiloto IA,
 * compactação determinística de contexto para o motor local e exportação como Nota Markdown.
 */

import { sanitizeSources, sanitizeReasoning } from './copilotInsights';

export const COPILOT_THREADS_STORAGE_KEY = 'nexomente_copilot_threads_v1';
export const MAX_COPILOT_THREADS = 50;
export const MAX_MESSAGES_PER_THREAD = 120;
export const DEFAULT_KEEP_RECENT_TURNS = 6;

function generateThreadId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `thread_${crypto.randomUUID()}`;
  }
  return `thread_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizeMessage(msg, idx = 0) {
  if (!msg || typeof msg !== 'object') return null;
  const role = msg.role === 'user' ? 'user' : 'assistant';
  const text = typeof msg.text === 'string' ? msg.text : String(msg.text ?? '');
  return {
    id: typeof msg.id === 'string' && msg.id ? msg.id : `msg-${idx}-${Date.now()}`,
    role,
    text,
    responseTimeMs: typeof msg.responseTimeMs === 'number' ? msg.responseTimeMs : undefined,
    provider: typeof msg.provider === 'string' ? msg.provider : undefined,
    groupId: typeof msg.groupId === 'string' ? msg.groupId : undefined,
    partIndex: typeof msg.partIndex === 'number' ? msg.partIndex : undefined,
    totalParts: typeof msg.totalParts === 'number' ? msg.totalParts : undefined,
    createdAt: typeof msg.createdAt === 'string' ? msg.createdAt : undefined,
    sources: sanitizeSources(msg.sources),
    reasoning: sanitizeReasoning(msg.reasoning),
  };
}

export function deriveThreadTitle(messages = [], fallbackTitle = 'Nova Conversa') {
  const firstUser = (Array.isArray(messages) ? messages : []).find(
    (m) => m && m.role === 'user' && typeof m.text === 'string' && m.text.trim().length > 0
  );
  if (!firstUser) return fallbackTitle;
  const cleaned = firstUser.text.replace(/\s+/g, ' ').replace(/[#*`]/g, '').trim();
  if (!cleaned) return fallbackTitle;
  return cleaned.length > 48 ? `${cleaned.slice(0, 45).trim()}...` : cleaned;
}

export function createThread({
  id,
  mode = 'assistant',
  sourceNoteId = null,
  sourceNoteTitle = '',
  title = '',
  messages = [],
  createdAt,
  updatedAt,
} = {}) {
  const now = new Date().toISOString();
  const safeMessages = (Array.isArray(messages) ? messages : [])
    .map((m, i) => sanitizeMessage(m, i))
    .filter(Boolean)
    .slice(-MAX_MESSAGES_PER_THREAD);

  return {
    id: typeof id === 'string' && id ? id : generateThreadId(),
    title: (typeof title === 'string' && title.trim()) || deriveThreadTitle(safeMessages),
    mode: mode === 'socratic' ? 'socratic' : 'assistant',
    sourceNoteId: sourceNoteId || null,
    sourceNoteTitle: typeof sourceNoteTitle === 'string' ? sourceNoteTitle : '',
    createdAt: createdAt || now,
    updatedAt: updatedAt || now,
    messages: safeMessages,
  };
}

export function loadThreads(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage || typeof storage.getItem !== 'function') return [];
  try {
    const raw = storage.getItem(COPILOT_THREADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t) => t && typeof t === 'object' && Array.isArray(t.messages))
      .map((t) => createThread(t))
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      .slice(0, MAX_COPILOT_THREADS);
  } catch {
    return [];
  }
}

export function saveThreads(threads = [], storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage || typeof storage.setItem !== 'function') return [];
  const normalized = (Array.isArray(threads) ? threads : [])
    .filter((t) => t && typeof t === 'object')
    .map((t) => createThread(t))
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .slice(0, MAX_COPILOT_THREADS);

  try {
    storage.setItem(COPILOT_THREADS_STORAGE_KEY, JSON.stringify(normalized));
    return normalized;
  } catch {
    // Fallback defensivo se atingir cota de armazenamento: reduz para metade mais recente
    const trimmed = normalized.slice(0, Math.max(10, Math.floor(normalized.length / 2)));
    try {
      storage.setItem(COPILOT_THREADS_STORAGE_KEY, JSON.stringify(trimmed));
      return trimmed;
    } catch {
      return normalized;
    }
  }
}

export function upsertThread(threads = [], thread) {
  if (!thread || !thread.id) return Array.isArray(threads) ? threads : [];
  const list = Array.isArray(threads) ? threads : [];
  const normalized = createThread(thread);
  const filtered = list.filter((t) => t && t.id !== normalized.id);
  return [normalized, ...filtered]
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .slice(0, MAX_COPILOT_THREADS);
}

export function deleteThread(threads = [], threadId) {
  return (Array.isArray(threads) ? threads : []).filter((t) => t && t.id !== threadId);
}

export function filterThreads(threads = [], query = '') {
  const list = Array.isArray(threads) ? threads : [];
  const q = String(query || '').trim().toLowerCase();
  if (!q) return list;
  return list.filter((t) => {
    if (!t) return false;
    if ((t.title || '').toLowerCase().includes(q)) return true;
    if ((t.sourceNoteTitle || '').toLowerCase().includes(q)) return true;
    return (t.messages || []).some((m) => (m?.text || '').toLowerCase().includes(q));
  });
}

/**
 * Compacta o histórico de mensagens para envio ao LLM local (ex.: Gemma 4):
 * mantém os últimos `keepRecent` turnos íntegros e gera um resumo extrativo determinístico
 * dos turnos mais antigos para economizar tokens da janela de contexto sem latência extra.
 */
export function compactMessagesForContext(
  messages = [],
  { keepRecent = DEFAULT_KEEP_RECENT_TURNS, maxSummaryChars = 900 } = {}
) {
  const conversation = (Array.isArray(messages) ? messages : []).filter(
    (m) => m && m.id !== 'init-1' && typeof m.text === 'string' && m.text.trim().length > 0
  );

  if (conversation.length <= keepRecent) {
    return {
      summary: '',
      recentMessages: conversation,
      compactedCount: 0,
    };
  }

  const splitIndex = Math.max(0, conversation.length - keepRecent);
  const older = conversation.slice(0, splitIndex);
  const recentMessages = conversation.slice(splitIndex);

  const lines = [];
  let usedChars = 0;
  for (const msg of older) {
    const label = msg.role === 'user' ? 'Usuário' : 'Copiloto';
    const snippet = msg.text.replace(/\s+/g, ' ').trim().slice(0, 140);
    const line = `- ${label}: ${snippet}${msg.text.length > 140 ? '...' : ''}`;
    if (usedChars + line.length + 1 > maxSummaryChars) break;
    lines.push(line);
    usedChars += line.length + 1;
  }

  return {
    summary: lines.join('\n'),
    recentMessages,
    compactedCount: older.length,
  };
}

/**
 * Converte uma thread completa em uma Nota Markdown pronta para o Vault com [[WikiLinks]].
 */
export function formatThreadAsMarkdown(thread, { locale = 'pt-BR' } = {}) {
  const safeThread = createThread(thread || {});
  const dateLabel = new Date(safeThread.updatedAt || Date.now()).toLocaleDateString(locale || 'pt-BR');
  const title =
    safeThread.title && safeThread.title !== 'Nova Conversa'
      ? `Conversa IA: ${safeThread.title}`
      : `Conversa Copiloto (${dateLabel})`;

  const modeLabel = safeThread.mode === 'socratic' ? 'Tutor Socrático' : 'Copiloto Assistente';
  const metaLines = [
    `# ${title}`,
    '',
    `- **Data:** ${dateLabel}`,
    `- **Modo:** ${modeLabel}`,
  ];
  if (safeThread.sourceNoteTitle) {
    metaLines.push(`- **Nota de Origem:** [[${safeThread.sourceNoteTitle}]]`);
  }
  metaLines.push('', '---', '');

  const turnLines = [];
  for (const msg of safeThread.messages || []) {
    if (!msg || !msg.text?.trim() || msg.id === 'init-1') continue;
    const speaker = msg.role === 'user' ? '## 🧑‍🎓 Você' : '## 🤖 Copiloto';
    turnLines.push(speaker, '', msg.text.trim(), '');
  }

  return {
    title: title.slice(0, 80),
    content: `${metaLines.join('\n')}${turnLines.join('\n')}`.trim(),
    tags: ['copiloto', 'conversa', safeThread.mode === 'socratic' ? 'socratico' : 'estudo'],
  };
}

export function mergeImportedThreads(existingThreads = [], importedThreads = []) {
  const byId = new Map();
  for (const t of Array.isArray(existingThreads) ? existingThreads : []) {
    if (t && t.id) byId.set(t.id, createThread(t));
  }
  for (const raw of Array.isArray(importedThreads) ? importedThreads : []) {
    if (!raw || !raw.id) continue;
    const candidate = createThread(raw);
    const current = byId.get(candidate.id);
    if (!current || String(candidate.updatedAt) >= String(current.updatedAt)) {
      byId.set(candidate.id, candidate);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .slice(0, MAX_COPILOT_THREADS);
}
