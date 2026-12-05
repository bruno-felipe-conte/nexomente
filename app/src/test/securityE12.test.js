import fs from 'fs';
import path from 'path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { setSecret, getSecretSync, hydrateSecret, clearSecretCache } from '../lib/storage/secureStorage.js';

describe('Segurança & Hardening E12 (AUD-05..13)', () => {
  beforeEach(() => {
    localStorage.clear();
    clearSecretCache();
  });

  afterEach(() => {
    localStorage.clear();
    clearSecretCache();
  });

  it('AUD-07: setSecret cifra a API key no localStorage e recupera via hydrateSecret', async () => {
    await setSecret('nexomente_ai_http_api_key', 'sk-secret-e12-123');
    const raw = localStorage.getItem('nexomente_ai_http_api_key');
    expect(raw).toMatch(/^enc:v1:/);
    expect(raw).not.toContain('sk-secret-e12-123');
    expect(getSecretSync('nexomente_ai_http_api_key')).toBe('sk-secret-e12-123');

    clearSecretCache();
    const hydrated = await hydrateSecret('nexomente_ai_http_api_key');
    expect(hydrated).toBe('sk-secret-e12-123');
    expect(getSecretSync('nexomente_ai_http_api_key')).toBe('sk-secret-e12-123');
  });

  it('AUD-05 & AUD-06: electron/main.js ativa sandbox, guarda navegação e remove unpkg/Google Fonts da CSP', () => {
    const mainSrc = fs.readFileSync(path.resolve(process.cwd(), 'electron/main.js'), 'utf8');
    expect(mainSrc).toContain('sandbox: true');
    expect(mainSrc).toContain('setWindowOpenHandler');
    expect(mainSrc).toContain("on('will-navigate'");
    expect(mainSrc).not.toContain('unpkg.com');
    expect(mainSrc).not.toContain('fonts.googleapis.com');
    expect(mainSrc).not.toContain('fonts.gstatic.com');
    expect(mainSrc).not.toContain("'unsafe-eval'");
  });

  it('AUD-08: windowHandlers.js aplica allowlist e limite de 64 KB em config:set e app:getPath', () => {
    const winHandlersSrc = fs.readFileSync(path.resolve(process.cwd(), 'electron/ipc/windowHandlers.js'), 'utf8');
    expect(winHandlersSrc).toContain('ALLOWED_CONFIG_KEYS');
    expect(winHandlersSrc).toContain('ALLOWED_APP_PATHS');
    expect(winHandlersSrc).toContain('MAX_CONFIG_VALUE_BYTES');
  });

  it('AUD-09: aiHandlers.js confina caminhos de modelo GGUF e appDefaults inicia vazio', () => {
    const aiHandlersSrc = fs.readFileSync(path.resolve(process.cwd(), 'electron/ipc/aiHandlers.js'), 'utf8');
    const defaultsSrc = fs.readFileSync(path.resolve(process.cwd(), 'app/src/lib/bootstrap/appDefaults.js'), 'utf8');
    expect(aiHandlersSrc).toContain('isInsideAllowedDir');
    expect(defaultsSrc).toContain('nexomente_embedded_path: ""');
  });

  it('AUD-11 & AUD-13: atalhos globais mapeiam 1..6 para páginas reais e Header não tem fallback pessoal', () => {
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'app/src/App.jsx'), 'utf8');
    const headerSrc = fs.readFileSync(path.resolve(process.cwd(), 'app/src/components/layout/Header.jsx'), 'utf8');
    expect(appSrc).not.toContain('"7": "ai"');
    expect(appSrc).not.toContain('"9": "statistics"');
    expect(headerSrc).not.toContain("|| 'Bruno'");
  });
});
