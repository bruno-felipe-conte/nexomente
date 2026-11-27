// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import AICopilotDrawer, {
  MAX_CHAIN_BUBBLES,
  getLinkedGroupMessages,
  getLinkedGroupText,
} from '../components/ai/AICopilotDrawer';
import * as aiProvider from '../lib/ai/aiProvider';

const createNoteMock = vi.fn(() => 'nova-nota-id');
const updateNoteMock = vi.fn();

vi.mock('../hooks/useNotes', () => ({
  useNotes: () => ({
    notas: [
      { id: 'nota-1', titulo: 'Termodinâmica', conteudo: 'Entropia inicial.' },
    ],
    create: createNoteMock,
    update: updateNoteMock,
  }),
}));

vi.mock('../hooks/useFlashcards', () => ({
  useFlashcards: () => ({
    create: vi.fn(),
    cards: [],
  }),
}));

vi.mock('../store/useUIStore', () => ({
  useUIStore: () => ({
    activeTab: 'notes',
    pendingNoteAction: { noteId: 'nota-1' },
  }),
}));

vi.mock('../hooks/useVosk', () => ({
  useVosk: () => ({
    isListening: false,
    audioLevel: 0,
    startListening: vi.fn(),
    stopListening: vi.fn(),
    terminateAudio: vi.fn(),
  }),
}));

describe('Ciclo 8: Respostas Extensas em Balões Vinculados e Exportação Unificada', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('nexomente_copilot_tts', 'false');
    localStorage.setItem('nexomente_copilot_mode', 'assistant');
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    vi.restoreAllMocks();
    createNoteMock.mockClear();
    updateNoteMock.mockClear();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('RF-03 / RF-04: getLinkedGroupMessages e getLinkedGroupText ordenam e unem todos os balões do mesmo groupId', () => {
    const msgs = [
      { id: 'u1', role: 'user', text: 'Explique tudo' },
      { id: 'a1-p2', role: 'assistant', text: 'Segunda parte.', groupId: 'g1', partIndex: 2 },
      { id: 'a1-p1', role: 'assistant', text: 'Primeira parte.', groupId: 'g1', partIndex: 1 },
      { id: 'a1-p3', role: 'assistant', text: 'Terceira parte.', groupId: 'g1', partIndex: 3 },
      { id: 'a2', role: 'assistant', text: 'Outro balão isolado.' },
    ];

    const group = getLinkedGroupMessages('a1-p2', msgs);
    expect(group.map((m) => m.id)).toEqual(['a1-p1', 'a1-p2', 'a1-p3']);
    expect(getLinkedGroupText('a1-p2', msgs)).toBe('Primeira parte.\n\nSegunda parte.\n\nTerceira parte.');
    expect(getLinkedGroupText('a2', msgs)).toBe('Outro balão isolado.');
  });

  it('RF-01 / RF-02 / RF-03 / RF-04: pergunta Curta vs Longa ao atingir limite, continua em múltiplos balões vinculados e exporta tudo junto', async () => {
    const part1Long = `${'A'.repeat(1480)} fim da parte um.`;
    const part2Long = `${'B'.repeat(1480)} fim da parte dois.`;
    const part3Short = 'Conclusão objetiva da terceira parte.';

    const askSpy = vi
      .spyOn(aiProvider, 'askAI')
      .mockResolvedValueOnce({
        text: part1Long.slice(0, 1480),
        rawFullText: part1Long,
        wasTruncated: true,
        durationMs: 120,
      })
      .mockResolvedValueOnce({
        text: part2Long.slice(0, 1480),
        rawFullText: part2Long,
        wasTruncated: true,
        durationMs: 130,
      })
      .mockResolvedValueOnce({
        text: part3Short,
        rawFullText: part3Short,
        wasTruncated: false,
        durationMs: 90,
      });

    render(<AICopilotDrawer isOpen={true} onClose={() => {}} />);

    const input = screen.getByPlaceholderText(/Pergunte ou digite @/i);
    await act(async () => {
      fireEvent.change(input, { target: { value: 'Explique termodinâmica em detalhes' } });
    });

    const sendBtn = screen.getByTitle('Enviar mensagem');
    await act(async () => {
      fireEvent.click(sendBtn);
    });

    // RF-01: Deve perguntar se o usuário quer resposta curta ou longa
    await waitFor(() => {
      expect(screen.getByText(/Resposta extensa detectada/i)).toBeTruthy();
      expect(screen.getByRole('button', { name: /Longa \(continuar em balões\)/i })).toBeTruthy();
      expect(screen.getByRole('button', { name: /Curta \(manter resumo\)/i })).toBeTruthy();
    });

    // Clica em "Longa (continuar em balões)" -> deve continuar automaticamente parte 2 e parte 3
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Longa \(continuar em balões\)/i }));
    });

    await waitFor(() => {
      expect(askSpy).toHaveBeenCalledTimes(3);
    });

    await waitFor(() => {
      const badges = screen.getAllByText(/Parte \d+\/\d+/);
      expect(badges.map((b) => b.textContent)).toEqual(['Parte 1/3', 'Parte 2/3', 'Parte 3/3']);
    });

    expect(askSpy).toHaveBeenCalledTimes(3);
    expect(MAX_CHAIN_BUBBLES).toBe(5);

    // RF-04: Exportar para Nova Nota a partir de qualquer balão exporta todas as 3 partes juntas
    const novaNotaBtns = screen.getAllByRole('button', { name: /Nova Nota/i });
    await act(async () => {
      fireEvent.click(novaNotaBtns[novaNotaBtns.length - 1]);
    });

    expect(createNoteMock).toHaveBeenCalledTimes(1);
    const createdPayload = createNoteMock.mock.calls[0][0];
    expect(createdPayload.conteudo).toContain('A'.repeat(50));
    expect(createdPayload.conteudo).toContain('B'.repeat(50));
    expect(createdPayload.conteudo).toContain('Conclusão objetiva da terceira parte.');
  });

  it('RF-01: clicar em Curta dispensa o prompt e mantém apenas o primeiro balão', async () => {
    const part1Long = `${'C'.repeat(1480)} resto.`;
    vi.spyOn(aiProvider, 'askAI').mockResolvedValueOnce({
      text: part1Long.slice(0, 1480),
      rawFullText: part1Long,
      wasTruncated: true,
      durationMs: 100,
    });

    render(<AICopilotDrawer isOpen={true} onClose={() => {}} />);

    const input = screen.getByPlaceholderText(/Pergunte ou digite @/i);
    await act(async () => {
      fireEvent.change(input, { target: { value: 'Resumo curto' } });
    });
    await act(async () => {
      fireEvent.click(screen.getByTitle('Enviar mensagem'));
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Curta \(manter resumo\)/i })).toBeTruthy();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Curta \(manter resumo\)/i }));
    });

    expect(screen.queryByText(/Resposta extensa detectada/i)).toBeNull();
    expect(screen.queryByText(/Parte 1\//i)).toBeNull();
  });
});

