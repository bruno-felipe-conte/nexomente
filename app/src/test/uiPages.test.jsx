import { describe, it, expect, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import PoemasGerenciador from '../components/poemas/PoemasGerenciador';
import { useDBStore } from '../store/useDBStore';

describe('Refactored UI Components (PoemasGerenciador — ADR-0010)', () => {
  beforeEach(async () => {
    localStorage.clear();
    await useDBStore.getState().init();
  });

  it('PoemasGerenciador renderiza lista de poemas, alterna para Novo Poema e Importar com IA', () => {
    const { getByText } = render(
      <PoemasGerenciador onLeitura={() => {}} onSelectPoema={() => {}} />
    );
    expect(getByText(/Biblioteca Poética/i)).toBeDefined();

    // Alterna para Importar com IA
    fireEvent.click(getByText(/Importar com IA/i));
    expect(getByText(/Extração de Poemas/i)).toBeDefined();

    // Volta para gerenciador e abre Novo Poema
    fireEvent.click(getByText(/Cancelar/i));
    fireEvent.click(getByText(/Novo Poema/i));
    expect(getByText(/Corpo do Poema/i)).toBeDefined();
  });
});
