import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import BasicSettingsView from '../components/settings/BasicSettingsView';
import BottomNav from '../components/layout/BottomNav';
import Sidebar from '../components/layout/Sidebar';
import { useUIStore } from '../store/useUIStore';

vi.mock('../hooks/useFlashcards', () => ({ useFlashcards: () => ({ stats: { paraRevisar: 0 } }) }));
vi.mock('../hooks/useNotes', () => ({ useNotes: () => ({ notas: [] }) }));
vi.mock('../components/gamification/KoraProfileModal', () => ({ default: () => null }));

describe('E25 — Toggles opt-in Dojo/Kora & Agenda .ics (RF-E25-01 / RF-E25-06)', () => {
  beforeEach(() => {
    localStorage.clear();
    useUIStore.setState({ showDojo: true, showKora: true, sidebarPinned: true });
  });

  it('permite alternar showDojo e showKora em Configurações Básicas e renderiza botão .ics', () => {
    render(<BasicSettingsView onOpenAdvanced={vi.fn()} />);
    expect(screen.getByTestId('btn-download-ics')).toBeTruthy();

    fireEvent.click(screen.getByTestId('toggle-show-dojo'));
    expect(useUIStore.getState().showDojo).toBe(false);
    expect(localStorage.getItem('nexomente_show_dojo')).toBe('false');

    fireEvent.click(screen.getByTestId('toggle-show-kora'));
    expect(useUIStore.getState().showKora).toBe(false);
    expect(localStorage.getItem('nexomente_show_kora')).toBe('false');
  });

  it('oculta Dojo e Kora na Sidebar e no Menu mobile quando desativados', () => {
    useUIStore.setState({ showDojo: false, showKora: false });
    const { container } = render(
      <>
        <Sidebar isOpen currentPage="dashboard" onNavigate={vi.fn()} />
        <BottomNav currentPage="dashboard" onNavigate={vi.fn()} />
      </>
    );

    expect(container.querySelector('[data-tour="nav-poemas"]')).toBeNull();
    expect(screen.queryByTestId('kora-sidebar-card')).toBeNull();

    fireEvent.click(screen.getByTestId('bottom-nav-menu'));
    expect(screen.queryByTestId('bottom-nav-menu-dojo')).toBeNull();
    expect(screen.queryByTestId('bottom-nav-menu-kora')).toBeNull();
    expect(screen.getByTestId('bottom-nav-menu-settings')).toBeTruthy();
  });
});
