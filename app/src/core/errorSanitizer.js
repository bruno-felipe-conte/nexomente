/**
 * Sanitização determinística de registros diagnósticos (E14 / RNF-E14-01).
 * Remove segredos, tokens, credenciais e caminhos pessoais antes de persistir ou exportar.
 */

const DEFAULT_MAX_STRING = 1000;
const DEFAULT_MAX_DEPTH = 4;

const SENSITIVE_PATTERNS = [
  // Chaves OpenRouter / OpenAI / Groq / Google Gemini
  [/\bsk-or-v1-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED_KEY]'],
  [/\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{16,}\b/g, '[REDACTED_KEY]'],
  [/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED_KEY]'],
  [/\bgsk_[A-Za-z0-9_-]{16,}\b/g, '[REDACTED_KEY]'],
  // Bearer tokens e JWTs
  [/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED_TOKEN]'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_JWT]'],
  // Pares chave=valor / chave: valor sensíveis
  [/((?:api[_-]?key|apikey|token|secret|password|senha|authorization)\s*[:=]\s*["']?)([^\s,'"&\]}]+)/gi, '$1[REDACTED]'],
  // Caminhos pessoais Windows / Linux / macOS
  [/[A-Za-z]:\\Users\\[^\\\s"'`<>|]+/gi, '<USER_HOME>'],
  [/\/Users\/[^/\s"'`<>|]+/g, '<USER_HOME>'],
  [/\/home\/[^/\s"'`<>|]+/g, '<USER_HOME>'],
];

/**
 * Redige segredos e caminhos pessoais em texto livre e aplica truncamento seguro.
 */
export function redactSensitiveText(text, maxLength = DEFAULT_MAX_STRING) {
  if (text === null || text === undefined) return '';
  let result = typeof text === 'string' ? text : String(text);

  for (const [pattern, replacement] of SENSITIVE_PATTERNS) {
    result = result.replace(pattern, replacement);
  }

  if (maxLength > 0 && result.length > maxLength) {
    return `${result.slice(0, maxLength - 3)}...`;
  }
  return result;
}

const SENSITIVE_KEY_RE = /^(api[_-]?key|apikey|token|access[_-]?token|refresh[_-]?token|secret|password|senha|authorization|cookie|set-cookie)$/i;

/**
 * Sanitiza recursivamente objetos/arrays para registro diagnóstico seguro (sem referências circulares).
 */
export function sanitizeDiagnosticData(value, depth = 0, seen = new WeakSet()) {
  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    return redactSensitiveText(value, DEFAULT_MAX_STRING);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (value instanceof Error) {
    return {
      name: redactSensitiveText(value.name || 'Error', 120),
      message: redactSensitiveText(value.message || '', DEFAULT_MAX_STRING),
      stack: redactSensitiveText(value.stack || '', 4000),
    };
  }
  if (typeof value !== 'object') {
    return redactSensitiveText(String(value), 256);
  }
  if (seen.has(value)) {
    return '[Circular]';
  }
  if (depth >= DEFAULT_MAX_DEPTH) {
    return '[MaxDepth]';
  }

  seen.add(value);

  if (Array.isArray(value)) {
    return value.slice(0, 25).map((item) => sanitizeDiagnosticData(item, depth + 1, seen));
  }

  const out = {};
  const keys = Object.keys(value).slice(0, 40);
  for (const key of keys) {
    if (SENSITIVE_KEY_RE.test(key)) {
      out[key] = '[REDACTED]';
      continue;
    }
    const maxLen = key === 'stack' || key === 'componentStack' ? 4000 : DEFAULT_MAX_STRING;
    const rawVal = value[key];
    if (typeof rawVal === 'string') {
      out[key] = redactSensitiveText(rawVal, maxLen);
    } else {
      out[key] = sanitizeDiagnosticData(rawVal, depth + 1, seen);
    }
  }
  return out;
}
