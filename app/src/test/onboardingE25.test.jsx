import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Dashboard from '../pages/Dashboard';
import { useUIStore } from '../store/useUIStore';

const mockSeed = vi.fn(() => ({ notas: 20, flashcards: 20, poemas: 5 }));
const mockSaveDB = vi.fn();
const mockGetDB = vi.fn(() => ({ exec: vi.fn(), run: vi.fn() }));
const mockIncVersion = vi.fn();

vi.mock('../hooks/useNotes', () => ({ useNotes: () => ({ notas: [] }) }));
vi.mock('../hooks/useFlashcards', () => ({
  useFlashcards: () => ({
    cards: [],
    getDominados: () => [],
    stats: { paraRevisar: 0, total: 0 },
  }),
}));
vi.mock('../hooks/useMaterias', () => ({
  usePoemas: () => ({ poemas: [], registrarRecitacao: vi.fn() }),
}));
vi.mock('../store/useDBStore', () => ({
  useDBStore: Object.assign(
    (sel) => sel({ version: 1, SessoesEstudo: { getAll: () => [] }, incrementVersion: mockIncVersion }),
    { getState: () => ({ incrementVersion: mockIncVersion }) }
  ),
  getDB: () => mockGetDB(),
  saveDB: () => mockSaveDB(),
}));
vi.mock('../lib/db/philosophySeed', () => ({
  seedPhilosophyPack: (...args) => mockSeed(...args),
  PHILOSOPHY_SEED_FLAG: 'nexomente_seed_filosofos_v1',
}));

describe('E25 — Onboarding acolhedor no Dashboard vazio (RF-E25-02)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useUIStore.setState({ onboardingChoice: null, onboardingCompleted: false, showDojo: true });
  });

  it('exibe card de boas-vindas e carrega 20 Filósofos em 1 clique', () => {
    render(<Dashboard />);
    expect(screen.getByTestId('welcome-empty-card')).toBeTruthy();

    fireEvent.click(screen.getByTestId('btn-welcome-philosophy'));
    expect(mockSeed).toHaveBeenCalledTimes(1);
    expect(mockSaveDB).toHaveBeenCalledTimes(1);
    expect(useUIStore.getState().onboardingChoice).toBe('philosophy');
  });

  it('permite começar do zero e oculta o card de boas-vindas', () => {
    render(<Dashboard />);
    fireEvent.click(screen.getByTestId('btn-welcome-scratch'));
    expect(useUIStore.getState().onboardingChoice).toBe('scratch');
    expect(screen.queryByTestId('welcome-empty-card')).toBeNull();
  });
});
