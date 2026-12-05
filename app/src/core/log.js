/**
 * Logger central do NexoMente (E13 / AUD-21 + integração diagnóstica E14).
 * Silencia logs informativos em produção, preserva erros críticos e registra
 * avisos/erros no ErrorCenter global sem causar recursão.
 */
import { reportError } from './errorCenter.js';

const isProd = (() => {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env) {
      return Boolean(import.meta.env.PROD) && import.meta.env.MODE !== 'test';
    }
  } catch { /* ignore */ }
  return typeof process !== 'undefined' && process.env?.NODE_ENV === 'production';
})();

function forwardToErrorCenter(severity, args) {
  try {
    let explicitModule = '';
    const textParts = [];
    let errorObj = null;

    for (const arg of args) {
      if (arg instanceof Error && !errorObj) {
        errorObj = arg;
      }
      if (typeof arg === 'string') {
        const prefixMatch = !explicitModule ? arg.match(/^\[([A-Za-z0-9_.-]+)\]/) : null;
        if (prefixMatch) {
          explicitModule = prefixMatch[1].toLowerCase();
        }
        textParts.push(arg);
      } else if (arg instanceof Error) {
        textParts.push(arg.message || arg.name);
      } else if (arg !== null && arg !== undefined) {
        try {
          textParts.push(JSON.stringify(arg));
        } catch {
          textParts.push(String(arg));
        }
      }
    }

    const message = textParts.join(' ').trim() || errorObj?.message || 'Erro registrado via log';
    reportError({
      error: errorObj,
      severity,
      module: explicitModule || undefined,
      message,
      cause: errorObj?.message || message,
      silent: true,
    });
  } catch { /* nunca quebra fluxo de logging */ }
}

/* eslint-disable no-console */
export const log = {
  info: (...args) => {
    if (!isProd) console.info(...args);
  },
  warn: (...args) => {
    if (!isProd) console.warn(...args);
    forwardToErrorCenter('warn', args);
  },
  error: (...args) => {
    console.error(...args);
    forwardToErrorCenter('error', args);
  },
  debug: (...args) => {
    if (!isProd) console.debug(...args);
  },
};
/* eslint-enable no-console */

export default log;
