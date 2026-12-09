// @vitest-environment node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';
import { describe, it, expect } from 'vitest';
import {
  isAllowedOrigin,
  isAllowedNavigationUrl,
  isAllowedExternalUrl,
  assertTrustedIpcSender,
} from '../../../electron/ipc/utils/ipcSecurity.js';
import { createSecretsStorage } from '../../../electron/ipc/secretsStorage.js';
import { isInsideAllowedDir } from '../../../electron/ipc/aiHandlers.js';
import { normalizePitch, normalizeRate } from '../../../electron/ipc/audioHandlers.js';
import { validateBaseUrl, httpProvider } from '../lib/ai/httpProvider.js';
import { escapeHtmlText, renderLatex } from '../components/ai/CopilotMessageContent.jsx';
import { isSafeLinkUrl } from '../core/urlSecurity.js';
import { markdownToTipTapHtml } from '../components/common/ImporterModal.jsx';
import { encryptSensitiveData } from '../lib/storage/secureStorage.js';

const ROOT = process.cwd();

describe('Hardening de Segurança E17 (SEC-01, SEC-02, SEC-04..SEC-11)', () => {
  it('SEC-01: renderLatex usa trust:false, limites e escapa HTML no fallback sem XSS', () => {
    const ok = renderLatex('E = mc^2', false);
    expect(ok).toContain('katex');

    // Comandos não confiáveis como \href{javascript:...} não devem gerar tag <a> ou atributo href=
    const untrusted = renderLatex('\\href{javascript:alert(1)}{x}', false);
    expect(untrusted).not.toMatch(/<a\b/i);
    expect(untrusted).not.toMatch(/href\s*=/i);

    // escapeHtmlText neutraliza tags e atributos HTML
    const escaped = escapeHtmlText('<img src=x onerror="alert(1)">');
    expect(escaped).not.toContain('<img');
    expect(escaped).toContain('&lt;img');
  });

  it('SEC-02: ipcSecurity bloqueia prefix spoofing, file:// arbitrário e senderFrame externo', () => {
    expect(isAllowedOrigin('http://localhost:5174', { devPort: 5174 })).toBe(true);
    expect(isAllowedOrigin('http://127.0.0.1:5174', { devPort: 5174 })).toBe(true);
    expect(isAllowedOrigin('http://localhost:5174.evil.com', { devPort: 5174 })).toBe(false);
    expect(isAllowedOrigin('file:///etc/passwd', { devPort: 5174 })).toBe(false);

    const fakeDistIndex = path.join(ROOT, 'dist', 'index.html');
    const allowedFileUrl = pathToFileURL(fakeDistIndex).href;
    expect(isAllowedNavigationUrl(allowedFileUrl, { isDev: false, distIndexPath: fakeDistIndex })).toBe(true);
    expect(isAllowedNavigationUrl('file:///etc/passwd', { isDev: false, distIndexPath: fakeDistIndex })).toBe(false);
    expect(isAllowedNavigationUrl('http://localhost:5174.attacker.tld/', { isDev: true, devPort: 5174 })).toBe(false);

    expect(isAllowedExternalUrl('https://github.com/bruno-felipe-conte/nexomente')).toBe(true);
    expect(isAllowedExternalUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedExternalUrl('file:///etc/passwd')).toBe(false);

    expect(() =>
      assertTrustedIpcSender(
        { senderFrame: { url: 'https://evil.example/page' } },
        { isDev: false, distIndexPath: fakeDistIndex }
      )
    ).toThrow(/não autorizada/i);

    expect(
      assertTrustedIpcSender(
        { senderFrame: { url: allowedFileUrl } },
        { isDev: false, distIndexPath: fakeDistIndex }
      )
    ).toBe(true);

    const mainSrc = fs.readFileSync(path.join(ROOT, 'electron', 'main.js'), 'utf8');
    expect(mainSrc).not.toContain('Access-Control-Allow-Credentials');
    expect(mainSrc).not.toContain('origin.startsWith');
    expect(mainSrc).toContain('registerSecretsHandlers');
  });

  it('SEC-04: secretsStorage usa safeStorage sem texto plano em disco e falha fechado quando indisponível', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-secrets-'));
    try {
      const mockSafeStorage = {
        isEncryptionAvailable: () => true,
        encryptString: (str) => Buffer.from(`ENC::${str}`, 'utf8'),
        decryptString: (buf) => buf.toString('utf8').replace(/^ENC::/, ''),
      };
      const store = createSecretsStorage({ userDataDir: tmpDir, safeStorage: mockSafeStorage });

      const setRes = store.set('nexomente_ai_http_api_key', 'sk-demo-secret-12345');
      expect(setRes.success).toBe(true);
      expect(store.get('nexomente_ai_http_api_key')).toBe('sk-demo-secret-12345');

      const rawDisk = fs.readFileSync(store.filePath, 'utf8');
      expect(rawDisk).not.toContain('sk-demo-secret-12345');

      // Chave fora da allowlist deve ser rejeitada
      expect(() => store.set('chave_arbitraria', 'abc')).toThrow(/não permitida/i);

      // Falha fechado quando safeStorage está indisponível
      const disabledStore = createSecretsStorage({
        userDataDir: tmpDir,
        safeStorage: { isEncryptionAvailable: () => false },
      });
      expect(() => disabledStore.set('nexomente_ai_http_api_key', 'sk-test')).toThrow(/indisponível/i);

      // Web secureStorage falha fechado em vez de devolver texto plano quando window.crypto.subtle não existe
      await expect(encryptSensitiveData('sk-plain-never')).rejects.toThrow(/indisponível/i);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('SEC-05 & SEC-06: index.html sem unsafe-eval e vite.config.js com guarda CSRF/DoS sem modelPath', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(html).not.toContain("'unsafe-eval'");
    expect(html).toContain("'wasm-unsafe-eval'");
    expect(html).toContain("object-src 'none'");

    const viteSrc = fs.readFileSync(path.join(ROOT, 'vite.config.js'), 'utf8');
    expect(viteSrc).toContain('DEV_API_MAX_BODY_BYTES');
    expect(viteSrc).toContain('isTrustedDevApiRequest');
    expect(viteSrc).toContain('readBoundedJsonBody');
    expect(viteSrc).toContain('application/json');
    expect(viteSrc).not.toContain('modelPath: info.modelPath');
  });

  it('SEC-07: isInsideAllowedDir bloqueia escape por symlink e audioHandlers valida pitch/rate', () => {
    const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-allow-'));
    const outsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nx-outside-'));
    try {
      const outsideFile = path.join(outsideDir, 'evil.gguf');
      fs.writeFileSync(outsideFile, 'fake');
      const linkPath = path.join(baseDir, 'escape.gguf');
      fs.symlinkSync(outsideFile, linkPath);

      expect(isInsideAllowedDir(linkPath, [baseDir])).toBe(false);

      const legitFile = path.join(baseDir, 'legit.gguf');
      fs.writeFileSync(legitFile, 'ok');
      expect(isInsideAllowedDir(legitFile, [baseDir])).toBe(true);
    } finally {
      fs.rmSync(baseDir, { recursive: true, force: true });
      fs.rmSync(outsideDir, { recursive: true, force: true });
    }

    expect(normalizePitch('+15Hz')).toBe('+15Hz');
    expect(normalizePitch('-20Hz')).toBe('-20Hz');
    expect(normalizePitch('+0Hz"><break time="10s"/>')).toBe('+0Hz');
    expect(normalizePitch(999)).toBe('+50Hz');
    expect(normalizePitch(-999)).toBe('-50Hz');

    expect(normalizeRate(1.25)).toBe('+25%');
    expect(normalizeRate(99)).toBe('+100%');
    expect(normalizeRate(0.1)).toBe('-50%');
  });

  it('SEC-08: httpProvider exige HTTPS para hosts remotos e usa hostname exato', () => {
    expect(validateBaseUrl('http://localhost:1234/v1').valid).toBe(true);
    expect(validateBaseUrl('http://127.0.0.1:11434/v1').valid).toBe(true);
    expect(validateBaseUrl('https://openrouter.ai/api/v1').valid).toBe(true);
    expect(validateBaseUrl('http://api.remoto-inseguro.com/v1').valid).toBe(false);
    expect(validateBaseUrl('javascript:alert(1)').valid).toBe(false);

    const spoofHeaders = httpProvider._buildHeaders('sk-test', 'https://evil.tld/?generativelanguage.googleapis.com&openrouter');
    expect(spoofHeaders['x-goog-api-key']).toBeUndefined();
    expect(spoofHeaders['HTTP-Referer']).toBeUndefined();

    const geminiHeaders = httpProvider._buildHeaders('sk-test', 'https://generativelanguage.googleapis.com/v1beta/openai');
    expect(geminiHeaders['x-goog-api-key']).toBe('sk-test');
  });

  it('SEC-09: isSafeLinkUrl bloqueia javascript:/data: e markdownToTipTapHtml neutraliza HTML perigoso', () => {
    expect(isSafeLinkUrl('https://nexomente.app')).toBe(true);
    expect(isSafeLinkUrl('http://localhost:5174')).toBe(true);
    expect(isSafeLinkUrl('mailto:contato@nexomente.app')).toBe(true);
    expect(isSafeLinkUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeLinkUrl('data:text/html,<script>alert(1)</script>')).toBe(false);

    const out = markdownToTipTapHtml('<p>ok</p><img src=x onerror=alert(1)>');
    expect(out).not.toMatch(/<img\b[^>]*onerror/i);
  });

  it('SEC-10 & SEC-11: Dependabot na raiz, CI com permissions:read + SHAs fixados e Sentry sanitizado', () => {
    const depYml = fs.readFileSync(path.join(ROOT, '.github', 'dependabot.yml'), 'utf8');
    expect(depYml).toContain('directory: "/"');
    expect(depYml).not.toContain('directory: "/nexomente"');
    expect(depYml).toContain('package-ecosystem: "github-actions"');

    const ciYml = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
    expect(ciYml).toContain('permissions:');
    expect(ciYml).toContain('contents: read');
    expect(ciYml).toMatch(/actions\/checkout@[0-9a-f]{40}/);
    expect(ciYml).toMatch(/actions\/setup-node@[0-9a-f]{40}/);

    const mainJsx = fs.readFileSync(path.join(ROOT, 'app', 'src', 'main.jsx'), 'utf8');
    expect(mainJsx).toContain('sendDefaultPii: false');
    expect(mainJsx).toContain('beforeSend');
    expect(mainJsx).toContain('sanitizeDiagnosticData');
  });
});
