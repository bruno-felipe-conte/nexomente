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
});
