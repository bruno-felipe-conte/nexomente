// @vitest-environment node
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { describe, it, expect, vi, afterEach } from 'vitest';

const ROOT = process.cwd();

describe('Boot Desktop Electron & Resiliência (E21)', () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    if (originalWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = originalWindow;
    }
    vi.doUnmock('electron');
    vi.restoreAllMocks();
  });

  it('resolveSqlWasmUrl resolve caminho relativo ao app.asar em file:// e URL em http://', async () => {
    const { resolveSqlWasmUrl } = await import('../lib/db/wasmEngine.js');

    globalThis.window = {
      location: {
        href: 'file:///C:/Users/demo/AppData/Local/Programs/NexoMente/resources/app.asar/dist/index.html',
      },
    };
    expect(resolveSqlWasmUrl('sql-wasm.wasm')).toBe(
      'file:///C:/Users/demo/AppData/Local/Programs/NexoMente/resources/app.asar/dist/sql-wasm.wasm'
    );

    globalThis.window = {
      location: { href: 'http://localhost:5174/?tab=settings' },
    };
    expect(resolveSqlWasmUrl('sql-wasm.wasm')).toBe('http://localhost:5174/sql-wasm.wasm');
  });

  it('wasmEngine.js usa vaultLoadWasm (wasmBinary), evita unpkg/${file} e protege dbPromise contra unhandled rejection', () => {
    const src = fs.readFileSync(path.join(ROOT, 'app', 'src', 'lib', 'db', 'wasmEngine.js'), 'utf8');
    expect(src).toContain('vaultLoadWasm');
    expect(src).toContain('wasmBinary');
    expect(src).toContain('dbPromise.catch(() => {})');
    expect(src).not.toContain('https://unpkg.com');
    expect(src).not.toContain('`/${file}`');
  });

  it('vaultHandlers.js registra vault:loadWasm com assertTrustedIpcSender e retorna bytes WASM válidos', async () => {
    const src = fs.readFileSync(path.join(ROOT, 'electron', 'ipc', 'vaultHandlers.js'), 'utf8');
    expect(src).toContain('"vault:loadWasm"');
    expect(src).toContain('assertTrustedIpcSender');

    const handlers = {};
    vi.doMock('electron', () => ({
      default: {
        ipcMain: {
          handle: (ch, fn) => {
            handlers[ch] = fn;
          },
        },
        app: { getPath: () => ROOT },
      },
    }));

    vi.resetModules();
    const { registerVaultHandlers } = await import('../../../electron/ipc/vaultHandlers.js');
    registerVaultHandlers();
    expect(typeof handlers['vault:loadWasm']).toBe('function');

    const trustedEvent = {
      senderFrame: { url: pathToFileURL(path.join(ROOT, 'dist', 'index.html')).href },
    };
    const res = await handlers['vault:loadWasm'](trustedEvent);
    expect(res.success).toBe(true);
    expect(res.bytes).toBeInstanceOf(Uint8Array);
    expect(Array.from(res.bytes.slice(0, 4))).toEqual([0x00, 0x61, 0x73, 0x6d]);

    const untrustedRes = await handlers['vault:loadWasm']({
      senderFrame: { url: 'file:///C:/evil/index.html' },
    });
    expect(untrustedRes.success).toBe(false);
  });

  it('warmupEmbeddedModel retorna null sem electronLog.warn quando não há modelo GGUF', async () => {
    vi.resetModules();
    const electronMock = {
      ipcMain: { handle: vi.fn() },
      app: { isPackaged: false, getPath: () => path.join(ROOT, '__empty_e21__') },
    };
    vi.doMock('electron', () => ({ ...electronMock, default: electronMock }));

    const { electronLog } = await import('../../../electron/logger.js');
    const warnSpy = vi.spyOn(electronLog, 'warn').mockImplementation(() => {});
    const infoSpy = vi.spyOn(electronLog, 'info').mockImplementation(() => {});

    const { warmupEmbeddedModel } = await import('../../../electron/ipc/aiHandlers.js');
    vi.spyOn(fs, 'existsSync').mockReturnValue(false);
    const result = await warmupEmbeddedModel();

    expect(result).toBeNull();
    expect(warnSpy).not.toHaveBeenCalled();
    expect(infoSpy).toHaveBeenCalled();
  });

  it('hardwareDetector.js executa GPU detection assíncrona no win32 com windowsHide, timeout 15s e fallback info', () => {
    const src = fs.readFileSync(path.join(ROOT, 'electron', 'ai', 'hardwareDetector.js'), 'utf8');
    expect(src).toContain('promisify(execFile)');
    expect(src).toContain('windowsHide: true');
    expect(src).toContain('timeout: 15000');
    expect(src).toContain('shell: false');
    expect(src).toContain("electronLog.info('[HardwareDetector]");
    expect(src).not.toContain("electronLog.warn('[HardwareDetector] PowerShell");
  });
});
