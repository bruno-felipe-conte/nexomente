// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import Settings from '../pages/Settings';
import DiagnosticsSettings from '../components/settings/DiagnosticsSettings';
import ErrorBoundary from '../components/ErrorBoundary';
import {
  reportError,
  recordBreadcrumb,
  getErrorHistory,
  resetErrorCenterForTests,
} from '../core/errorCenter';
import { useUIStore } from '../store/useUIStore';

vi.mock('framer-motion', () => ({
  motion: new Proxy({}, {
    get: (_, tag) => ({ children, ...props }) => React.createElement(tag, props, children),
  }),
  AnimatePresence: ({ children }) => children,
}));

describe('E14 — Painel de Diagnóstico & Histórico de Erros em Configurações', () => {
  beforeEach(() => {
    localStorage.clear();
    resetErrorCenterForTests();
    useUIStore.setState({
      sidebarOpen: true,
      loadingGlobal: false,
      activeTab: 'settings',
      advancedSettingsOpen: false,
      advancedSettingsSection: null,
      onboardingCompleted: true,
      userName: 'Bruno',
      theme: 'vanilla',
    });
  });

  afterEach(() => {
    cleanup();
    resetErrorCenterForTests();
    useUIStore.getState().closeAdvancedSettings();
    vi.restoreAllMocks();
  });

  it('RF-E14-05: exibe estado vazio e, com erros, permite filtrar, expandir detalhes, exportar JSON/MD e limpar', async () => {
    let rerenderFn;
    await act(async () => {
      ({ rerender: rerenderFn } = render(<DiagnosticsSettings />));
    });
    expect(screen.getByTestId('diagnostics-empty-state')).toBeDefined();

    await act(async () => {
      recordBreadcrumb({ category: 'navigation', message: 'Abriu Flashcards' });
      reportError({
        severity: 'error',
        module: 'ai',
        code: 'ERR_AI_TIMEOUT',
        title: 'Timeout na IA remota',
        message: 'Falha ao aguardar resposta após 30s',
        cause: 'Servidor externo demorou além do limite.',
        consequence: 'A resposta não pôde ser concluída.',
        silent: true,
      });
      reportError({
        severity: 'warn',
        module: 'storage',
        code: 'WARN_QUOTA',
        title: 'Quota do localStorage atingida',
        message: 'QuotaExceededError',
        cause: 'Espelho superou 5MB.',
        consequence: 'Dados mantidos via IndexedDB.',
        silent: true,
      });
    });

    await act(async () => {
      rerenderFn(<DiagnosticsSettings />);
    });
    expect(screen.getByTestId('diagnostics-stat-total').textContent).toBe('2');
    expect(screen.getByTestId('diagnostics-stat-errors').textContent).toBe('1');
    expect(screen.getByTestId('diagnostics-stat-warns').textContent).toBe('1');

    // Filtra por avisos
    await act(async () => {
      fireEvent.click(screen.getByTestId('filter-severity-warn'));
    });
    expect(screen.getByText('Quota do localStorage atingida')).toBeDefined();
    expect(screen.queryByText('Timeout na IA remota')).toBeNull();

    // Volta para todos e expande o erro de IA
    await act(async () => {
      fireEvent.click(screen.getByTestId('filter-severity-all'));
    });
    await act(async () => {
      fireEvent.click(screen.getByText('Timeout na IA remota'));
    });
    expect(screen.getByText(/Servidor externo demorou além do limite/i)).toBeDefined();
    expect(screen.getByText(/Abriu Flashcards/i)).toBeDefined();

    // Mock download e clipboard
    const createObjectUrlSpy = vi.fn(() => 'blob:mock-diag');
    const revokeObjectUrlSpy = vi.fn();
    globalThis.URL.createObjectURL = createObjectUrlSpy;
    globalThis.URL.revokeObjectURL = revokeObjectUrlSpy;
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    await act(async () => {
      fireEvent.click(screen.getByTestId('export-diagnostics-json'));
      fireEvent.click(screen.getByTestId('export-diagnostics-md'));
    });
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(2);
    expect(clickSpy).toHaveBeenCalledTimes(2);

    // Limpeza com confirmação inline
    await act(async () => {
      fireEvent.click(screen.getByTestId('clear-diagnostics'));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('confirm-clear-diagnostics'));
    });
    expect(getErrorHistory()).toHaveLength(0);
    expect(screen.getByTestId('diagnostics-empty-state')).toBeDefined();
  });

  it('RF-E14-05 & RF-E14-06: BasicSettingsView mostra selo de erro e openDiagnostics abre a seção diretamente', async () => {
    reportError({
      severity: 'critical',
      module: 'db',
      code: 'ERR_DB_INIT',
      title: 'Falha ao abrir SQLite',
      message: 'Erro de boot',
      consequence: 'Banco indisponível.',
      silent: true,
    });

    await act(async () => {
      render(<Settings />);
    });
    expect(screen.getByTestId('advanced-error-badge').textContent).toBe('1 erro');

    await act(async () => {
      useUIStore.getState().openDiagnostics();
    });

    expect(screen.getByTestId('advanced-settings-focus-view')).toBeDefined();
    expect(screen.getByTestId('diagnostics-settings-panel')).toBeDefined();
  });

  it('RF-E14-06: ErrorBoundary registra crash com botões Copiar Relatório e Abrir Diagnóstico', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    function BrokenChild() {
      throw new Error('Explosão de teste no componente');
    }

    render(
      <ErrorBoundary context="Notas">
        <BrokenChild />
      </ErrorBoundary>
    );

    expect(screen.getByTestId('boundary-copy-report')).toBeDefined();
    expect(screen.getByTestId('boundary-open-diagnostics')).toBeDefined();

    const history = getErrorHistory();
    expect(history.some((e) => e.code === 'ERR_REACT_BOUNDARY' && e.message.includes('Explosão de teste'))).toBe(true);

    await act(async () => {
      fireEvent.click(screen.getByTestId('boundary-open-diagnostics'));
    });

    expect(useUIStore.getState().activeTab).toBe('settings');
    expect(useUIStore.getState().advancedSettingsOpen).toBe(true);
    expect(useUIStore.getState().advancedSettingsSection).toBe('diagnostics');
  });
});
