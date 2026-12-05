/**
 * Logger central para o processo Main do Electron (E13 / AUD-21 + E14).
 */
const isProd = process.env.NODE_ENV === 'production';

let errorSink = null;
let forwarding = false;

export function setElectronErrorSink(fn) {
  errorSink = typeof fn === 'function' ? fn : null;
}

function forwardToSink(severity, args) {
  if (!errorSink || forwarding) return;
  forwarding = true;
  try {
    let explicitModule = 'electron-main';
    let errorObj = null;
    const parts = [];

    for (const arg of args) {
      if (arg instanceof Error && !errorObj) errorObj = arg;
      if (typeof arg === 'string') {
        const match = arg.match(/^\[([A-Za-z0-9_.\s-]+)\]/);
        if (match && explicitModule === 'electron-main') {
          explicitModule = match[1].toLowerCase().includes('ai') ? 'ai'
            : match[1].toLowerCase().includes('audio') ? 'audio'
            : match[1].toLowerCase().includes('vault') ? 'db'
            : 'ipc';
        }
        parts.push(arg);
      } else if (arg instanceof Error) {
        parts.push(arg.message || arg.name);
      } else if (arg !== null && arg !== undefined) {
        try { parts.push(JSON.stringify(arg)); } catch { parts.push(String(arg)); }
      }
    }

    errorSink({
      severity,
      module: explicitModule,
      message: parts.join(' ').trim() || errorObj?.message || 'Erro no processo principal',
      cause: errorObj?.message || parts.join(' ').trim(),
      stack: errorObj?.stack || '',
    });
  } catch { /* nunca falha o logger */ } finally {
    forwarding = false;
  }
}

/* eslint-disable no-console */
export const electronLog = {
  info: (...args) => {
    if (!isProd) console.info(...args);
  },
  warn: (...args) => {
    if (!isProd) console.warn(...args);
    forwardToSink('warn', args);
  },
  error: (...args) => {
    console.error(...args);
    forwardToSink('error', args);
  },
};
/* eslint-enable no-console */
