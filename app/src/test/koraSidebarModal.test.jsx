// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import Sidebar from '../components/layout/Sidebar';
import { useTamagotchiStore } from '../store/useTamagotchiStore';
import { useUIStore } from '../store/useUIStore';

vi.mock('framer-motion', () => ({
  motion: new Proxy({}, {
    get: (_, tag) => ({ children, ...props }) => React.createElement(tag, props, children),
  }),
  AnimatePresence: ({ children }) => children,
}));

describe('Sidebar — Card da Kora centralizado & Modal de Apresentação (KoraProfileModal)', () => {
  beforeEach(() => {
    localStorage.clear();
    useUIStore.setState({
      sidebarOpen: false,
      sidebarPinned: false,
      activeTab: 'dashboard',
    });
    useTamagotchiStore.setState({
      player: {
        xp: 15,
        hp: 60,
        hp_max: 60,
        level: 1,
        streak: 3,
        streak_max: 3,
        streak_freezes: 1,
        streak_freeze_used_today: false,
        last_study_date: null,
        total_study_days: 1,
        total_sessions: 1,
        hibernations: 0,
        hibernating: false,
        pet_name: null,
        created_at: new Date().toISOString(),
      },
    });
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('exibe slot centralizado da Kora na Sidebar recolhida e abre apresentação completa ao clicar', async () => {
    const onNavigate = vi.fn();
    render(<Sidebar isOpen={false} currentPage="dashboard" onNavigate={onNavigate} />);

    const koraCard = screen.getByTestId('kora-sidebar-card');
    expect(koraCard).toBeDefined();
    expect(koraCard.getAttribute('title')).toContain('Clique para conhecer');
    expect(screen.queryByTestId('kora-profile-modal')).toBeNull();

    // Clica no card da Kora -> abre modal de apresentação e funções
    await act(async () => {
      fireEvent.click(koraCard);
    });

    const modal = screen.getByTestId('kora-profile-modal');
    expect(modal).toBeDefined();
    expect(screen.getByText('Quem é a Kora?')).toBeDefined();
    expect(screen.getByText(/Sua companheira cognitiva de estudos no NexoMente/i)).toBeDefined();

    // Status e as 4 funções explicadas
    expect(screen.getByText(/15 \/ 30 XP/i)).toBeDefined();
    expect(screen.getByText(/60 \/ 60 HP/i)).toBeDefined();
    expect(screen.getByText(/3 dias \(1\.5x XP\)/i)).toBeDefined();
    expect(screen.getByText('Ganhe XP')).toBeDefined();
    expect(screen.getByText('30 Níveis de Evolução')).toBeDefined();
    expect(screen.getAllByText('Vitalidade (HP)').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Escudos de Ofensiva')).toBeDefined();

    // Botão Fechar encerra o modal sem mudar de página
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    });
    expect(screen.queryByTestId('kora-profile-modal')).toBeNull();
    expect(onNavigate).not.toHaveBeenCalled();

    // Reabre e testa fechamento via Escape
    await act(async () => {
      fireEvent.click(koraCard);
    });
    expect(screen.getByTestId('kora-profile-modal')).toBeDefined();

    await act(async () => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(screen.queryByTestId('kora-profile-modal')).toBeNull();
  });

  it('CTA "Ir para Flashcards" no modal fecha e navega para flashcards', async () => {
    const onNavigate = vi.fn();
    render(<Sidebar isOpen={false} currentPage="dashboard" onNavigate={onNavigate} />);

    await act(async () => {
      fireEvent.click(screen.getByTestId('kora-sidebar-card'));
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Ir para Flashcards/i }));
    });

    expect(screen.queryByTestId('kora-profile-modal')).toBeNull();
    expect(onNavigate).toHaveBeenCalledWith('flashcards');
  });
});
