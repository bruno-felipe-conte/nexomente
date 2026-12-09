// @vitest-environment node
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { describe, it, expect, vi } from 'vitest';

const ROOT = process.cwd();
const PRELOAD_PATH = path.join(ROOT, 'electron', 'preload.js');
const APP_SRC = path.join(ROOT, 'app', 'src');

function loadPreload() {
  const source = fs.readFileSync(PRELOAD_PATH, 'utf8');
  const ipcRenderer = {
    invoke: vi.fn().mockResolvedValue({ success: true }),
    on: vi.fn(),
    removeListener: vi.fn(),
  };
  let exposed = null;
  const contextBridge = {
    exposeInMainWorld: (_name, api) => {
      exposed = api;
    },
  };
  const sandbox = {
    require: (id) => {
      if (id === 'electron') return { contextBridge, ipcRenderer };
      throw new Error(`require inesperado no preload: ${id}`);
    },
    module: { exports: {} },
    exports: {},
    console,
  };
  vm.runInNewContext(source, sandbox, { filename: 'electron/preload.js' });
  return { api: exposed, ipcRenderer };
}

function collectSourceFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const isTestDir = entry.isDirectory() && (entry.name === 'test' || entry.name === '__tests__');
    if (entry.isDirectory()) {
      if (!isTestDir) collectSourceFiles(full, acc);
      continue;
    }
    if (/\.(js|jsx)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

function collectUsedElectronMethods() {
  const methodRe = /electronAPI\s*\??\.\s*([A-Za-z_$][\w$]*)/g;
  const used = new Set();
  for (const file of collectSourceFiles(APP_SRC)) {
    const content = fs.readFileSync(file, 'utf8');
    let match;
    while ((match = methodRe.exec(content)) !== null) {
      used.add(match[1]);
    }
  }
  return used;
}

describe('Contrato IPC preload ↔ renderer (E11)', () => {
  it('expõe todos os métodos window.electronAPI.* usados em app/src', () => {
    const { api } = loadPreload();
    expect(api).toBeTruthy();

    const used = collectUsedElectronMethods();
    expect(used.size).toBeGreaterThan(0);

    const missing = [...used].filter((method) => typeof api[method] !== 'function');
    expect(missing).toEqual([]);
  });

  it('expõe a ponte de vault e o listener de streaming', () => {
    const { api } = loadPreload();
    expect(typeof api.vaultLoad).toBe('function');
    expect(typeof api.vaultSave).toBe('function');
    expect(typeof api.vaultPurge).toBe('function');
    expect(typeof api.on).toBe('function');
  });

  it('vault* invoca exatamente os canais vault:load/save/purge', async () => {
    const { api, ipcRenderer } = loadPreload();
    const bytes = new Uint8Array([1, 2, 3]);

    await api.vaultLoad();
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('vault:load');

    await api.vaultSave(bytes);
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('vault:save', bytes);

    await api.vaultPurge();
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('vault:purge');
  });

  it('on() aceita apenas canais ai:stream:* e devolve cleanup funcional', () => {
    const { api, ipcRenderer } = loadPreload();
    const callback = vi.fn();

    const cleanup = api.on('ai:stream:abc', callback);
    expect(typeof cleanup).toBe('function');
    expect(ipcRenderer.on).toHaveBeenCalledTimes(1);

    const [channel, listener] = ipcRenderer.on.mock.calls[0];
    expect(channel).toBe('ai:stream:abc');

    const event = { type: 'event' };
    listener(event, { chunk: 'tokens' });
    expect(callback).toHaveBeenCalledWith(event, { chunk: 'tokens' });

    cleanup();
    expect(ipcRenderer.removeListener).toHaveBeenCalledWith('ai:stream:abc', listener);
  });

  it('on() rejeita canais fora da allowlist e callbacks inválidos', () => {
    const { api } = loadPreload();
    expect(() => api.on('ai:embeddedChat', vi.fn())).toThrow(/nao permitido/i);
    expect(() => api.on('vault:save', vi.fn())).toThrow(/nao permitido/i);
    expect(() => api.on('ai:stream:abc', 'not-a-function')).toThrow(/invalido/i);
  });

  it('expõe ponte diagnóstica E14 (diagnosticsList/Record/Clear e onDiagnosticError)', async () => {
    const { api, ipcRenderer } = loadPreload();
    expect(typeof api.diagnosticsList).toBe('function');
    expect(typeof api.diagnosticsRecord).toBe('function');
    expect(typeof api.diagnosticsClear).toBe('function');
    expect(typeof api.onDiagnosticError).toBe('function');

    await api.diagnosticsList();
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('diagnostics:list');

    await api.diagnosticsRecord({ id: 'e1' });
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('diagnostics:record', { id: 'e1' });

    await api.diagnosticsClear();
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('diagnostics:clear');

    const cb = vi.fn();
    const cleanup = api.onDiagnosticError(cb);
    expect(ipcRenderer.on).toHaveBeenCalledTimes(1);
    const [channel, listener] = ipcRenderer.on.mock.calls[0];
    expect(channel).toBe('diagnostics:error');
    listener({}, { id: 'main_1' });
    expect(cb).toHaveBeenCalledWith({ id: 'main_1' });

    cleanup();
    expect(ipcRenderer.removeListener).toHaveBeenCalledWith('diagnostics:error', listener);
    expect(() => api.onDiagnosticError('invalid')).toThrow(/invalido/i);
  });

  it('expõe ponte de segredos nativos E17 (secretsGet/Set/Delete -> secrets:*)', async () => {
    const { api, ipcRenderer } = loadPreload();
    expect(typeof api.secretsGet).toBe('function');
    expect(typeof api.secretsSet).toBe('function');
    expect(typeof api.secretsDelete).toBe('function');

    await api.secretsGet('nexomente_ai_http_api_key');
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('secrets:get', 'nexomente_ai_http_api_key');

    await api.secretsSet('nexomente_ai_http_api_key', 'sk-demo');
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('secrets:set', 'nexomente_ai_http_api_key', 'sk-demo');

    await api.secretsDelete('nexomente_ai_http_api_key');
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('secrets:delete', 'nexomente_ai_http_api_key');
  });
});
