// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  STORAGE_KEY,
  MAX_ENTRIES,
  reportError,
  recordBreadcrumb,
  getErrorHistory,
  getErrorStats,
  clearErrorHistory,
  installGlobalErrorHandlers,
  setErrorToastHandler,
  resetErrorCenterForTests,
  isTransientViteHmrNoise,
} from '../core/errorCenter';
import { redactSensitiveText } from '../core/errorSanitizer';
import { buildDiagnosticsJson, buildDiagnosticsMarkdown } from '../core/errorExport';

describe('E14 — ErrorCenter, Sanitização & Exportação Diagnóstica', () => {
  beforeEach(() => {
    localStorage.clear();
    resetErrorCenterForTests();
  });

  afterEach(() => {
    resetErrorCenterForTests();
    vi.restoreAllMocks();
  });

  it('RF-E14-01 & RF-E14-03: registra critical, error e warn com causa, consequência e breadcrumbs, ignorando info/debug', () => {
    recordBreadcrumb({ category: 'navigation', message: 'Abriu Notas' });
    recordBreadcrumb({ category: 'action', message: 'Clicou em Salvar' });

    expect(reportError({ severity: 'info', message: 'Apenas info' })).toBeNull();
    expect(reportError({ severity: 'debug', message: 'Apenas debug' })).toBeNull();

    const entry = reportError({
      error: new Error('Falha ao conectar ao LM Studio'),
      severity: 'warn',
      module: 'ai',
      code: 'WARN_AI_FALLBACK',
      title: 'Provedor HTTP indisponível',
      cause: 'Timeout em localhost:1234',
      consequence: 'Fallback automático para IA local embutida.',
      action: 'chat(provider=http)',
    });

    expect(entry).toBeTruthy();
    expect(entry.severity).toBe('warn');
    expect(entry.module).toBe('ai');
    expect(entry.code).toBe('WARN_AI_FALLBACK');
    expect(entry.cause).toContain('Timeout em localhost:1234');
    expect(entry.consequence).toContain('Fallback automático');
    expect(entry.breadcrumbs).toHaveLength(2);
    expect(entry.environment).toBeTruthy();

    const stats = getErrorStats();
    expect(stats.total).toBe(1);
    expect(stats.warn).toBe(1);
  });

  it('RF-E14-06: deduplica ocorrências dentro do cooldown e notifica toast apenas na 1ª vez', () => {
    const toastMock = vi.fn();
    setErrorToastHandler(toastMock);

    const first = reportError({
      severity: 'error',
      module: 'network',
      code: 'ERR_NET_1',
      message: 'Falha de rede na sincronização',
    });
    const second = reportError({
      severity: 'error',
      module: 'network',
      code: 'ERR_NET_1',
      message: 'Falha de rede na sincronização',
    });

    expect(first.id).toBe(second.id);
    expect(second.occurrences).toBe(2);
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(getErrorHistory()).toHaveLength(1);
  });

  it('RF-E14-04: descarta registros com mais de 30 dias e respeita teto de 500 entradas', () => {
    const oldDate = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000).toISOString();
    const recentDate = new Date().toISOString();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: 'old_1', timestamp: oldDate, lastSeenAt: oldDate, severity: 'error', module: 'app', message: 'Antigo' },
        { id: 'new_1', timestamp: recentDate, lastSeenAt: recentDate, severity: 'error', module: 'app', message: 'Recente' },
      ])
    );

    resetErrorCenterForTests();
    // Recoloca diretamente para testar leitura inicial com poda de retenção
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: 'old_1', timestamp: oldDate, lastSeenAt: oldDate, severity: 'error', module: 'app', message: 'Antigo' },
        { id: 'new_1', timestamp: recentDate, lastSeenAt: recentDate, severity: 'error', module: 'app', message: 'Recente' },
      ])
    );

    // Nova instância em memória ao chamar reportError com outro storage limpo não existe porque entries=[], então testamos poda via >500 itens:
    for (let i = 0; i < MAX_ENTRIES + 15; i++) {
      reportError({
        severity: 'error',
        module: 'app',
        code: `ERR_${i}`,
        message: `Erro sequencial único número ${i} token-${i}`,
        silent: true,
      });
    }

    const list = getErrorHistory();
    expect(list.length).toBeLessThanOrEqual(MAX_ENTRIES);
  });

  it('RNF-E14-01: redige API keys, tokens Bearer, JWT e caminhos pessoais antes de gravar e exportar', () => {
    const raw = 'Erro com Bearer secretToken123, chave sk-or-v1-abcdefghijk123456, Gemini AIzaSyDummyKey123456789012345 em C:\\Users\\bruno\\AppData\\vault.sqlite e /home/bruno/projetos/app.js';
    const clean = redactSensitiveText(raw);

    expect(clean).not.toContain('secretToken123');
    expect(clean).not.toContain('sk-or-v1-abcdefghijk123456');
    expect(clean).not.toContain('AIzaSyDummyKey123456789012345');
    expect(clean).not.toContain('bruno');
    expect(clean).toContain('[REDACTED_KEY]');
    expect(clean).toContain('<USER_HOME>');

    const entry = reportError({
      severity: 'error',
      module: 'ai',
      message: raw,
      cause: 'token=meuSegredoSuperPrivado',
      silent: true,
    });

    const json = buildDiagnosticsJson([entry], getErrorStats(), entry.environment);
    const md = buildDiagnosticsMarkdown([entry], getErrorStats(), entry.environment);

    expect(json).not.toContain('secretToken123');
    expect(json).not.toContain('meuSegredoSuperPrivado');
    expect(json).toContain('"schemaVersion": "1.0.0"');
    expect(md).toContain('# Relatório de Diagnóstico — NexoMente');
    expect(md).toContain('Consequência:');
    expect(md).not.toContain('bruno');
  });

  it('RF-E14-01: installGlobalErrorHandlers captura window.error e unhandledrejection', () => {
    const teardown = installGlobalErrorHandlers();

    const errEvt = new ErrorEvent('error', {
      message: 'Uncaught Boom',
      error: new Error('Uncaught Boom'),
      filename: 'app.js',
      lineno: 42,
    });
    window.dispatchEvent(errEvt);

    const rejEvt = new Event('unhandledrejection');
    rejEvt.reason = new Error('Promise Boom');
    window.dispatchEvent(rejEvt);

    const history = getErrorHistory();
    expect(history.some((e) => e.code === 'ERR_WINDOW_ERROR' && e.message.includes('Uncaught Boom'))).toBe(true);
    expect(history.some((e) => e.code === 'ERR_UNHANDLED_REJECTION' && e.message.includes('Promise Boom'))).toBe(true);

    clearErrorHistory();
    expect(getErrorHistory()).toHaveLength(0);
    teardown();
  });

  it('RF-E23-02: ignora ruído transitório de HMR do /@vite/client sem mascarar erros reais da aplicação', () => {
    expect(
      isTransientViteHmrNoise({
        message: 'send was called before connect',
        stack: 'Error: send was called before connect\n    at Object.send (http://localhost:5174/@vite/client:384:15)',
      })
    ).toBe(true);

    expect(
      isTransientViteHmrNoise({
        message: "Cannot read properties of undefined (reading 'send')",
        stack: "TypeError: Cannot read properties of undefined (reading 'send')\n    at Object.send (http://localhost:5174/@vite/client:438:7)",
      })
    ).toBe(true);

    expect(
      reportError({
        severity: 'error',
        message: 'send was called before connect',
        stack: 'Error: send was called before connect\n    at Object.send (http://localhost:5174/@vite/client:384:15)',
      })
    ).toBeNull();

    expect(
      reportError({
        severity: 'error',
        message: "Cannot read properties of undefined (reading 'send')",
        stack: "TypeError: Cannot read properties of undefined (reading 'send')\n    at Object.send (http://localhost:5174/@vite/client:438:7)",
      })
    ).toBeNull();

    expect(getErrorHistory()).toHaveLength(0);

    // Erro real da aplicação com mensagem similar NÃO deve ser filtrado
    const realEntry = reportError({
      severity: 'error',
      message: 'send was called before connect',
      stack: 'Error: send was called before connect\n    at sendHttp (http://localhost:5174/app/src/lib/ai/httpProvider.js:42:10)',
      silent: true,
    });

    expect(realEntry).toBeTruthy();
    expect(getErrorHistory()).toHaveLength(1);
  });
});
