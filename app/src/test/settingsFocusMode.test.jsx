// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act, cleanup } from '@testing-library/react';
import Settings from '../pages/Settings';
import App from '../App';
import { useUIStore } from '../store/useUIStore';

vi.mock('framer-motion', () => ({
  motion: new Proxy({}, {
    get: (_, tag) => ({ children, ...props }) => React.createElement(tag, props, children),
  }),
  AnimatePresence: ({ children }) => children,
}));

describe('Ciclo 10 — Configurações Básicas Limpas & Modo Foco Total (Avançado)', () => {
  beforeEach(() => {
    localStorage.clear();
    useUIStore.setState({
      sidebarOpen: true,
      loadingGlobal: false,
      activeTab: 'settings',
      advancedSettingsOpen: false,
      onboardingCompleted: true,
      userName: 'Bruno',
      theme: 'vanilla',
    });
  });

  afterEach(() => {
    cleanup();
    useUIStore.getState().closeAdvancedSettings();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('RF-01: abre na visão básica limpa sem abas e sem campos técnicos expostos', async () => {
    await act(async () => {
      render(<Settings />);
    });

    expect(screen.getByText('Configurações')).toBeDefined();
    expect(screen.getByLabelText('Seu Nome / Apelido')).toBeDefined();
    expect(screen.getByRole('button', { name: /Alternar Tema/i })).toBeDefined();
    expect(screen.getByLabelText('Alternar lembretes de revisão')).toBeDefined();
    expect(screen.getByTestId('open-advanced-settings')).toBeDefined();

    // Campos avançados não devem aparecer na tela básica
    expect(screen.queryByTestId('advanced-settings-focus-view')).toBeNull();
    expect(screen.queryByText(/Provedor Ativo do Sistema/i)).toBeNull();
    expect(screen.queryByText(/Taxa de Retenção Desejada/i)).toBeNull();
    expect(screen.queryByText(/Zona de Perigo/i)).toBeNull();
  });

  it('RF-02, RF-03 & RF-04: entrar em Avançado oculta Sidebar, Header, BottomNav e atalhos globais; seta ← restaura tudo', async () => {
    await act(async () => {
      render(<App />);
    });

    // Aguarda lazy chunk de Settings carregar no modo básico
    const advBtn = await screen.findByTestId('open-advanced-settings');

    // Shell global está visível antes de clicar em Avançado
    expect(screen.getByLabelText('Navegação Inferior Mobile')).toBeDefined();
    expect(screen.getByTitle('Copiloto Neural Global (Ctrl+J)')).toBeDefined();

    // Entra no modo foco total (Avançado)
    await act(async () => {
      fireEvent.click(advBtn);
    });

    await waitFor(() => {
      expect(screen.getByTestId('advanced-settings-focus-view')).toBeDefined();
    });

    // Todo o shell do app sumiu
    expect(screen.queryByLabelText('Navegação Inferior Mobile')).toBeNull();
    expect(screen.queryByTitle('Copiloto Neural Global (Ctrl+J)')).toBeNull();
    expect(screen.queryByRole('banner')).toBeNull();

    // Botão único de retorno no canto superior esquerdo (seta ←)
    const backBtn = screen.getByTestId('close-advanced-settings');
    expect(backBtn.getAttribute('aria-label')).toBe('Voltar para configurações básicas');
    expect(backBtn.querySelector('svg')).not.toBeNull();

    // Atalhos globais (Ctrl+1, Ctrl+B, Alt+ArrowLeft) são ignorados no modo foco total
    await act(async () => {
      fireEvent.keyDown(window, { key: '1', ctrlKey: true });
      fireEvent.keyDown(window, { key: 'b', ctrlKey: true });
      fireEvent.keyDown(window, { key: 'ArrowLeft', altKey: true });
    });
    expect(useUIStore.getState().activeTab).toBe('settings');
    expect(useUIStore.getState().sidebarOpen).toBe(true);
    expect(useUIStore.getState().advancedSettingsOpen).toBe(true);

    // Clicar na seta ← sai do foco total e restaura as configurações básicas e o shell
    await act(async () => {
      fireEvent.click(backBtn);
    });

    await waitFor(() => {
      expect(screen.getByTestId('open-advanced-settings')).toBeDefined();
    });
    expect(useUIStore.getState().advancedSettingsOpen).toBe(false);
    expect(screen.getByLabelText('Navegação Inferior Mobile')).toBeDefined();
    expect(screen.getByTitle('Copiloto Neural Global (Ctrl+J)')).toBeDefined();
  });

  it('4A (Escape) & RNF-01: Escape fecha modal crítico antes do modo Avançado e API key reseta para password ao sair', async () => {
    await act(async () => {
      render(<Settings />);
    });

    // Entra no Avançado
    await act(async () => {
      fireEvent.click(screen.getByTestId('open-advanced-settings'));
    });

    // Revela chave de API (RNF-01)
    const keyInput = screen.getByPlaceholderText(/sk-or-v1-\.\.\./i);
    await act(async () => {
      fireEvent.click(screen.getByTitle('Exibir chave de API'));
    });
    expect(keyInput.getAttribute('type')).toBe('text');

    // Expande seção Dados & Backup e abre modal crítico CONFIRMAR
    await act(async () => {
      fireEvent.click(screen.getByTestId('toggle-section-data'));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Reset Total/i }));
    });
    expect(screen.getByRole('dialog')).toBeDefined();

    // 1º Escape fecha apenas o modal crítico, mantendo o modo Avançado aberto
    await act(async () => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('advanced-settings-focus-view')).toBeDefined();

    // 2º Escape sai do modo Avançado para Configurações Básicas
    await act(async () => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    await waitFor(() => {
      expect(screen.getByTestId('open-advanced-settings')).toBeDefined();
    });

    // Reentrando no Avançado, a chave de API volta mascarada (type="password")
    await act(async () => {
      fireEvent.click(screen.getByTestId('open-advanced-settings'));
    });
    expect(screen.getByPlaceholderText(/sk-or-v1-\.\.\./i).getAttribute('type')).toBe('password');
  });

  it('2A: blocos expansíveis de FSRS e Atalhos abrem sem usar abas', async () => {
    await act(async () => {
      render(<Settings />);
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('open-advanced-settings'));
    });

    expect(screen.queryByText(/Taxa de Retenção Desejada \(FSRS\)/i)).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByTestId('toggle-section-fsrs'));
    });
    expect(screen.getByText(/Taxa de Retenção Desejada \(FSRS\)/i)).toBeDefined();

    await act(async () => {
      fireEvent.click(screen.getByTestId('toggle-section-shortcuts'));
    });
    expect(screen.getByText('Espaço')).toBeDefined();
  });
});
