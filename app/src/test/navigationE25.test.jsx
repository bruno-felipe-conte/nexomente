import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import BottomNav from '../components/layout/BottomNav';
import Header from '../components/layout/Header';
import { useUIStore } from '../store/useUIStore';

vi.mock('../components/gamification/KoraProfileModal', () => ({ default: () => null }));
vi.mock('../hooks/useNotes', () => ({ useNotes: () => ({ notas: [] }) }));
vi.mock('../hooks/useFlashcards', () => ({ useFlashcards: () => ({ cards: [], stats: { paraRevisar: 0 } }) }));

describe('E25 — BottomNav mobile com 5 abas >= 11px e Menu (RF-E25-05)', () => {
  beforeEach(() => {
    useUIStore.setState({ showDojo: true, showKora: true });
  });

  it('exibe exatamente 5 abas principais sem rótulos text-[9px] e abre popover Menu com Dojo/Kora/Config', async () => {
    const onNavigate = vi.fn();
    const { container } = render(<BottomNav currentPage="dashboard" onNavigate={onNavigate} />);

    const buttons = container.querySelectorAll('nav > div > button');
    expect(buttons.length).toBe(5);
    expect(container.innerHTML).not.toContain('text-[9px]');
    expect(container.innerHTML).toContain('text-[11px]');

    fireEvent.click(screen.getByTestId('bottom-nav-menu'));
    expect(screen.getByTestId('bottom-nav-menu-sheet')).toBeTruthy();
    expect(screen.getByTestId('bottom-nav-menu-dojo')).toBeTruthy();
    expect(screen.getByTestId('bottom-nav-menu-kora')).toBeTruthy();
    expect(screen.getByTestId('bottom-nav-menu-settings')).toBeTruthy();

    fireEvent.click(screen.getByTestId('bottom-nav-menu-dojo'));
    expect(onNavigate).toHaveBeenCalledWith('poemas');
    await waitFor(() => {
      expect(screen.queryByTestId('bottom-nav-menu-sheet')).toBeNull();
    });
  });

  it('fecha popover Menu ao pressionar Escape', async () => {
    render(<BottomNav currentPage="dashboard" onNavigate={vi.fn()} />);
    fireEvent.click(screen.getByTestId('bottom-nav-menu'));
    expect(screen.getByTestId('bottom-nav-menu-sheet')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByTestId('bottom-nav-menu-sheet')).toBeNull();
    });
  });

  it('não renderiza botão redundante "Abrir Menu Lateral" no Header (E25.1)', () => {
    render(<Header title="dashboard" onNavigate={vi.fn()} onToggleCopilot={vi.fn()} />);
    expect(screen.queryByLabelText('Abrir Menu Lateral')).toBeNull();
  });
});
