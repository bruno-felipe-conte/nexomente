import { electronLog, setElectronErrorSink } from './logger.js';
import electronPkg from 'electron';
const { app, BrowserWindow, session, screen, shell } = electronPkg;
import path, { dirname } from 'path';
import { fileURLToPath } from 'url';
import { registerWindowHandlers } from './ipc/windowHandlers.js';
import { registerAiHandlers } from './ipc/aiHandlers.js';
import { registerAudioHandlers } from './ipc/audioHandlers.js';
import { registerVaultHandlers } from './ipc/vaultHandlers.js';
import { registerDiagnosticsHandlers, recordMainError } from './ipc/diagnosticsHandlers.js';

setElectronErrorSink((payload) => {
  recordMainError(payload);
});

process.on('uncaughtException', (err) => {
  electronLog.error('[MAIN] Excecao nao capturada:', err);
  recordMainError({
    severity: 'critical',
    module: 'electron-main',
    code: 'ERR_MAIN_UNCAUGHT',
    title: 'Exceção crítica no processo principal',
    message: err?.message || String(err),
    cause: err?.message || String(err),
    consequence: 'Uma operação de sistema do Electron falhou inesperadamente.',
    stack: err?.stack || '',
  });
});
process.on('unhandledRejection', (reason) => {
  electronLog.error('[MAIN] Rejeicao de promise nao tratada:', reason);
  const err = reason instanceof Error ? reason : null;
  recordMainError({
    severity: 'error',
    module: 'electron-main',
    code: 'ERR_MAIN_REJECTION',
    title: 'Promise não tratada no processo principal',
    message: err?.message || String(reason),
    cause: err?.message || String(reason),
    consequence: 'Uma rotina assíncrona em segundo plano no Electron não foi concluída.',
    stack: err?.stack || '',
  });
});

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const isDev = process.env.NODE_ENV === 'development';

let mainWindow = null;

const DEV_PORT = process.env.VITE_PORT || 5174;
const ALLOWED_ORIGINS = [
  'file://',
  `http://localhost:${DEV_PORT}`,
  `http://127.0.0.1:${DEV_PORT}`,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

function isAllowedOrigin(origin) {
  return ALLOWED_ORIGINS.some(allowed => origin.startsWith(allowed));
}

app.whenReady().then(() => {
  electronLog.info('====================================');
  electronLog.info('NEXOMENTE MAIN PROCESS STARTING...');
  electronLog.info('====================================');

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = { ...details.responseHeaders };
    const requestOrigin = details.requestHeaders?.Origin || details.requestHeaders?.origin;
    const origin = Array.isArray(requestOrigin) ? requestOrigin[0] : requestOrigin;
    const allowedOrigin = origin && isAllowedOrigin(origin) ? origin : 'file://';

    if (responseHeaders['Access-Control-Allow-Origin']) delete responseHeaders['Access-Control-Allow-Origin'];
    if (responseHeaders['access-control-allow-origin']) delete responseHeaders['access-control-allow-origin'];

    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: data:",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      `connect-src 'self' https: http://localhost:1234 http://localhost:11434 http://localhost:${DEV_PORT} ws://localhost:${DEV_PORT} http://localhost:5173 ws://localhost:5173 data: blob:`,
      "worker-src 'self' blob: data:",
      "media-src 'self' blob: data: mediastream:",
      "object-src 'none'",
      "base-uri 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
    ].join('; ');

    callback({
      responseHeaders: {
        ...responseHeaders,
        'Access-Control-Allow-Origin': [allowedOrigin],
        'Access-Control-Allow-Headers': ['Content-Type', 'Authorization'],
        'Access-Control-Allow-Methods': ['GET', 'POST', 'OPTIONS'],
        'Access-Control-Allow-Credentials': ['true'],
        'Content-Security-Policy': [csp],
        'X-Content-Type-Options': ['nosniff'],
        'X-Frame-Options': ['DENY'],
        'Referrer-Policy': ['strict-origin-when-cross-origin'],
      },
    });
  });
});

async function waitForUrl(url, maxAttempts = 30) {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1000) });
      if (res.ok || res.status) return true;
    } catch {
      // Ignora erro de conexão enquanto Vite inicializa
    }
    await new Promise(r => setTimeout(r, 500));
  }
  return false;
}

function createWindow() {
  electronLog.info('[WINDOW] Criando janela principal...');
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenWidth } = primaryDisplay.workAreaSize;
  const minAppWidth = Math.floor(screenWidth * 0.325);

  mainWindow = new BrowserWindow({
    width: 1280,
    icon: path.join(__dirname, "../build/icon.png"),
    height: 800,
    minWidth: minAppWidth,
    minHeight: 500,
    frame: false,
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
    backgroundColor: '#0F0E17',
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const isAllowedNav = isDev
      ? url.startsWith(`http://localhost:${DEV_PORT}`) || url.startsWith(`http://127.0.0.1:${DEV_PORT}`)
      : url.startsWith('file://');
    if (!isAllowedNav) {
      event.preventDefault();
    }
  });

  if (isDev) {
    const devUrl = `http://localhost:${DEV_PORT}`;
    mainWindow.loadURL(devUrl).catch(async (err) => {
      electronLog.info('[WINDOW] Vite inicializando, aguardando conexao...');
      const ok = await waitForUrl(devUrl);
      if (ok) {
        await mainWindow.loadURL(devUrl);
      } else {
        electronLog.error('[WINDOW] Vite nao respondeu:', err);
      }
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    recordMainError({
      severity: 'critical',
      module: 'electron-main',
      code: 'ERR_RENDERER_GONE',
      title: 'Processo de interface encerrado inesperadamente',
      message: `Renderer encerrado (${details?.reason || 'unknown'}, exitCode: ${details?.exitCode ?? '-'})`,
      cause: `Motivo informado pelo Chromium: ${details?.reason || 'unknown'}`,
      consequence: 'A interface pode precisar ser recarregada para retomar os estudos.',
    });
  });

  mainWindow.once('closed', () => {
    mainWindow = null;
  });
}

async function bootstrap() {
  try {
    registerDiagnosticsHandlers(() => mainWindow);
    registerWindowHandlers(() => mainWindow);
    registerAiHandlers();
    registerAudioHandlers();
    registerVaultHandlers();
    createWindow();
  } catch (error) {
    electronLog.error('[BOOTSTRAP] Falha critica na inicializacao:', error);
    app.quit();
  }
}

app.whenReady().then(bootstrap);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on('before-quit', () => {
  electronLog.info('[MAIN] Encerrando aplicacao e liberando recursos...');
});
