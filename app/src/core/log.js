/**
 * Logger central do NexoMente (E13 / AUD-21).
 * Silencia logs informativos em produção e preserva erros críticos.
 */

const isProd = (() => {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env) {
      return Boolean(import.meta.env.PROD) && import.meta.env.MODE !== 'test';
    }
  } catch { /* ignore */ }
  return typeof process !== 'undefined' && process.env?.NODE_ENV === 'production';
})();

/* eslint-disable no-console */
export const log = {
  info: (...args) => {
    if (!isProd) console.info(...args);
  },
  warn: (...args) => {
    if (!isProd) console.warn(...args);
  },
  error: (...args) => {
    console.error(...args);
  },
  debug: (...args) => {
    if (!isProd) console.debug(...args);
  },
};
/* eslint-enable no-console */

export default log;
