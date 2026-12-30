import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  estimateTokens,
  computeContextBreakdown,
  extractThinkBlock,
  sanitizeSources,
  sanitizeReasoning,
  buildSourcesFromNotes,
  MAX_SOURCES,
  MAX_REASONING_CHARS,
} from '../lib/ai/copilotInsights';
import { createThread } from '../lib/ai/copilotThreads';
import AIMemoryIndicator from '../components/ai/AIMemoryIndicator';
import CopilotReasoning from '../components/ai/CopilotReasoning';
import CopilotSources from '../components/ai/CopilotSources';

describe('E24 — copilotInsights', () => {
  it('estimateTokens usa ceil(chars/4)', () => {
    expect(estimateTokens('abcde')).toBe(2);
    expect(estimateTokens('')).toBe(0);
    expect(estimateTokens(null)).toBe(0);
  });

  it('computeContextBreakdown soma e sinaliza alerta >= 80%', () => {
    const low = computeContextBreakdown({ messages: [{ text: 'a'.repeat(400) }], maxTokens: 1000 });
    expect(low.used).toBe(100);
    expect(low.warn).toBe(false);
    const high = computeContextBreakdown({ attachedNotes: [{ titulo: 't', conteudo: 'x'.repeat(3400) }], maxTokens: 1000 });
    expect(high.warn).toBe(true);
    expect(high.percent).toBeGreaterThanOrEqual(80);
  });

  it('extractThinkBlock separa raciocínio completo e em andamento', () => {
    const done = extractThinkBlock('<think>passo 1</think>Resposta final');
    expect(done).toEqual({ reasoning: 'passo 1', answer: 'Resposta final', isOpen: false });
    const open = extractThinkBlock('Antes<think>pensando ainda');
    expect(open.isOpen).toBe(true);
    expect(open.answer).toBe('Antes');
    expect(extractThinkBlock('sem bloco').reasoning).toBe('');
  });

  it('sanitiza fontes e raciocínio com limites', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ id: i, title: 't', excerpt: 'e' }));
    expect(sanitizeSources(many)).toHaveLength(MAX_SOURCES);
    expect(sanitizeSources([{ title: 'sem id' }])).toBeUndefined();
    expect(sanitizeReasoning('x'.repeat(MAX_REASONING_CHARS + 50))).toHaveLength(MAX_REASONING_CHARS);
    expect(buildSourcesFromNotes([{ id: 'n1', titulo: 'A', conteudo: 'texto' }])[0].id).toBe('n1');
  });

  it('threads preservam sources/reasoning de forma retrocompatível', () => {
    const t = createThread({
      messages: [
        { id: 'm1', role: 'assistant', text: 'ok', sources: [{ id: 'n1', title: 'A', excerpt: 'x' }], reasoning: 'r' },
        { id: 'm2', role: 'user', text: 'oi' },
      ],
    });
    expect(t.messages[0].sources).toHaveLength(1);
    expect(t.messages[0].reasoning).toBe('r');
    expect(t.messages[1].sources).toBeUndefined();
  });
});

describe('E24 — componentes do Copiloto', () => {
  it('AIMemoryIndicator exibe % e abre popover', () => {
    const breakdown = computeContextBreakdown({ messages: [{ text: 'a'.repeat(400) }], maxTokens: 1000 });
    render(<AIMemoryIndicator breakdown={breakdown} />);
    const btn = screen.getByRole('button');
    expect(btn.textContent).toContain('10%');
    fireEvent.click(btn);
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('CopilotReasoning abre durante running e respeita clique manual', () => {
    const { rerender } = render(<CopilotReasoning text="pensando" running />);
    expect(screen.getByText('pensando')).toBeTruthy();
    rerender(<CopilotReasoning text="pensando" running={false} />);
    expect(screen.queryByText('pensando')).toBeNull();
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByText('pensando')).toBeTruthy();
  });

  it('CopilotSources lista notas e dispara onOpenNote', () => {
    const calls = [];
    render(<CopilotSources sources={[{ id: 'n1', title: 'Nota A', excerpt: 'trecho' }]} onOpenNote={(id) => calls.push(id)} />);
    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByText('Nota A').closest('button'));
    expect(calls).toEqual(['n1']);
  });

  it('CopilotSources não renderiza sem fontes e escapa HTML', () => {
    const { container, rerender } = render(<CopilotSources sources={[]} />);
    expect(container.innerHTML).toBe('');
    rerender(<CopilotSources sources={[{ id: 'x', title: '<img src=x onerror=alert(1)>', excerpt: '' }]} />);
    fireEvent.click(screen.getByRole('button'));
    expect(container.querySelector('img')).toBeNull();
  });
});
