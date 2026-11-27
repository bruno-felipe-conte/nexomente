import { describe, it, expect, vi, beforeEach } from 'vitest';
import { httpProvider } from '../lib/ai/httpProvider';
import * as aiProvider from '../lib/ai/aiProvider';

describe('AI Streaming Protocol (Ciclo 4)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('httpProvider.chat processa stream SSE e emite tokens progressivos', async () => {
    const sseChunks = [
      'data: {"choices":[{"delta":{"content":"Neuro"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":"plasticidade"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":" sináptica"}}]}\n\n',
      'data: [DONE]\n\n',
    ];

    const stream = new ReadableStream({
      start(controller) {
        for (const chunk of sseChunks) {
          controller.enqueue(new TextEncoder().encode(chunk));
        }
        controller.close();
      },
    });

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      body: stream,
      headers: new Headers({ 'content-type': 'text/event-stream' }),
    });

    const receivedTokens = [];
    const result = await httpProvider.chat([{ role: 'user', content: 'Explique neuroplasticidade' }], {
      onToken: (chunk) => receivedTokens.push(chunk),
    });

    expect(receivedTokens).toEqual(['Neuro', 'plasticidade', ' sináptica']);
    expect(result.success).toBe(true);
    expect(result.response).toBe('Neuroplasticidade sináptica');
  });

  it('aiProvider.chat propaga callback onToken para o provedor', async () => {
    const fakeProvider = {
      chat: vi.fn().mockImplementation(async (messages, options) => {
        options.onToken?.('Parte 1');
        options.onToken?.(' Parte 2');
        return { success: true, response: 'Parte 1 Parte 2', content: 'Parte 1 Parte 2' };
      }),
      checkStatus: vi.fn().mockResolvedValue({ status: 'online', models: ['mock-model'] }),
    };

    aiProvider.registerAIProvider('test-mock', fakeProvider);
    aiProvider.setActiveProvider('test-mock');

    const emitted = [];
    const res = await aiProvider.chat([{ role: 'user', content: 'teste' }], {
      onToken: (t) => emitted.push(t),
    });

    expect(emitted).toEqual(['Parte 1', ' Parte 2']);
    expect(res.success).toBe(true);
    expect(res.response).toBe('Parte 1 Parte 2');

    aiProvider.setActiveProvider('embedded');
  });

  it('askAI preserva os tokens transmitidos via stream mesmo quando ocorre timeout ao final (nunca retorna "Sem resposta do modelo.")', async () => {
    const timeoutProvider = {
      chat: vi.fn().mockImplementation(async (_messages, options) => {
        options.onToken?.('Referindo-se à **Fórmula de Bhaskara**:\n\n');
        options.onToken?.('$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$');
        // Simula corte por timeout de 30s após já ter transmitido a resposta na UI
        return { success: false, error: 'Timeout: modelo não respondeu no tempo limite de 30s' };
      }),
      checkStatus: vi.fn().mockResolvedValue({ status: 'online', models: ['gemma-4'] }),
    };

    aiProvider.registerAIProvider('timeout-mock', timeoutProvider);
    aiProvider.setActiveProvider('timeout-mock');

    const streamed = [];
    const res = await aiProvider.askAI('Explique Bhaskara', '', {
      withMetrics: true,
      onToken: (chunk) => streamed.push(chunk),
    });

    expect(res.text).not.toBe('Sem resposta do modelo.');
    expect(res.text).toContain('Fórmula de Bhaskara');
    expect(res.text).toContain('$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$');

    aiProvider.setActiveProvider('embedded');
  });

  it('enforceCharLimit preserva separadores Markdown (---), blocos de código e quebras de linha sem cortar a resposta', () => {
    const markdownResponse = [
      '### Resumo de Funções',
      '---------',
      '| Termo | Definição |',
      '|---|---|',
      '| $\\Delta$ | Discriminante |',
      '',
      '```plot',
      'f(x) = x^2 - 4x + 3',
      '```',
    ].join('\n');

    const cleaned = aiProvider.enforceCharLimit(markdownResponse, 1500);
    expect(cleaned).toContain('### Resumo de Funções');
    expect(cleaned).toContain('| $\\Delta$ | Discriminante |');
    expect(cleaned).toContain('f(x) = x^2 - 4x + 3');
    expect(cleaned).toContain('\n');
  });
});
