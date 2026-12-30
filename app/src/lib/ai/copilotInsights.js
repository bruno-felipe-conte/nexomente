/**
 * @module copilotInsights
 * @description Funções puras do Copiloto (E24): estimativa de contexto, extração de <think> e fontes RAG.
 */

export const MAX_SOURCES = 10;
export const MAX_REASONING_CHARS = 4000;
export const DEFAULT_CONTEXT_TOKENS = 4096;
export const CONTEXT_WARN_RATIO = 0.8;

export function estimateTokens(text) {
  return typeof text === 'string' && text.length > 0 ? Math.ceil(text.length / 4) : 0;
}

/** Estima o uso da janela de contexto separando histórico, notas anexadas e rascunho. */
export function computeContextBreakdown({
  messages = [],
  attachedNotes = [],
  draft = '',
  maxTokens = DEFAULT_CONTEXT_TOKENS,
} = {}) {
  const history = (Array.isArray(messages) ? messages : []).reduce(
    (acc, m) => acc + estimateTokens(m?.text),
    0
  );
  const notes = (Array.isArray(attachedNotes) ? attachedNotes : []).reduce(
    (acc, n) => acc + estimateTokens(n?.titulo) + estimateTokens(n?.conteudo),
    0
  );
  const draftTokens = estimateTokens(draft);
  const used = history + notes + draftTokens;
  const limit = maxTokens > 0 ? maxTokens : DEFAULT_CONTEXT_TOKENS;
  const ratio = Math.min(used / limit, 1);
  return {
    history,
    notes,
    draft: draftTokens,
    used,
    limit,
    percent: Math.round(ratio * 100),
    warn: used / limit >= CONTEXT_WARN_RATIO,
  };
}

/**
 * Separa blocos `<think>...</think>` da resposta.
 * Bloco sem fechamento (streaming) é tratado como raciocínio em andamento.
 * @returns {{reasoning: string, answer: string, isOpen: boolean}}
 */
export function extractThinkBlock(text) {
  const raw = typeof text === 'string' ? text : '';
  if (!raw.includes('<think>')) return { reasoning: '', answer: raw, isOpen: false };

  const parts = [];
  let answer = raw.replace(/<think>([\s\S]*?)<\/think>/g, (_, inner) => {
    parts.push(inner.trim());
    return '';
  });

  let isOpen = false;
  const openIdx = answer.indexOf('<think>');
  if (openIdx !== -1) {
    parts.push(answer.slice(openIdx + '<think>'.length).trim());
    answer = answer.slice(0, openIdx);
    isOpen = true;
  }

  return {
    reasoning: sanitizeReasoning(parts.filter(Boolean).join('\n\n')),
    answer: answer.trim(),
    isOpen,
  };
}

export function sanitizeReasoning(value) {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.length > MAX_REASONING_CHARS ? trimmed.slice(0, MAX_REASONING_CHARS) : trimmed;
}

/** Normaliza lista de fontes (id, título, trecho) com limites estritos. */
export function sanitizeSources(list) {
  if (!Array.isArray(list)) return undefined;
  const clean = list
    .filter((s) => s && typeof s === 'object' && s.id !== undefined && s.id !== null)
    .slice(0, MAX_SOURCES)
    .map((s) => ({
      id: String(s.id),
      title: String(s.title ?? '').slice(0, 120),
      excerpt: String(s.excerpt ?? '').slice(0, 240),
    }));
  return clean.length > 0 ? clean : undefined;
}

/** Converte notas anexadas em fontes citáveis. */
export function buildSourcesFromNotes(notes = []) {
  return sanitizeSources(
    (Array.isArray(notes) ? notes : []).map((n) => ({
      id: n?.id,
      title: n?.titulo || '',
      excerpt: (n?.conteudo || '').replace(/\s+/g, ' ').trim().slice(0, 240),
    }))
  );
}
