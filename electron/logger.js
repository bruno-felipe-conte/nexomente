/**
 * Logger central para o processo Main do Electron (E13 / AUD-21).
 */
const isProd = process.env.NODE_ENV === 'production';

/* eslint-disable no-console */
export const electronLog = {
  info: (...args) => {
    if (!isProd) console.info(...args);
  },
  warn: (...args) => {
    if (!isProd) console.warn(...args);
  },
  error: (...args) => {
    console.error(...args);
  },
};
/* eslint-enable no-console */
