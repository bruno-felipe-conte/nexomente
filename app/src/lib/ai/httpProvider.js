/**
 * Provedor HTTP local e remoto compatível com OpenAI (LM Studio / Ollama / OpenRouter / Groq / OpenAI)
 */
import { getSecretSync } from '../storage/secureStorage.js';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

/**
 * Valida URL base de provedor HTTP (E17 / SEC-08):
 * - Exige https: para qualquer host remoto (protege Bearer token e notas em trânsito).
 * - Permite http: exclusivamente para loopback local (LM Studio / Ollama).
 */
export function validateBaseUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'URL do provedor HTTP não informada.' };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'URL do provedor HTTP inválida.' };
  }

  const protocol = parsed.protocol.toLowerCase();
  const hostname = parsed.hostname.toLowerCase();

  if (protocol === 'https:') {
    return { valid: true, parsed, hostname };
  }
  if (protocol === 'http:' && LOOPBACK_HOSTS.has(hostname)) {
    return { valid: true, parsed, hostname };
  }
  return {
    valid: false,
    error: 'Conexões HTTP sem TLS são permitidas apenas em localhost/127.0.0.1. Use HTTPS para servidores remotos.',
  };
}

export const httpProvider = {
  name: 'http',
  defaultBaseUrl: 'http://localhost:1234/v1',
  validateBaseUrl,

  _normalizeBaseUrl(rawUrl) {
    let url = (rawUrl || this.getBaseUrl() || '').trim().replace(/\/+$/, '');
    try {
      const parsed = new URL(url);
      if (parsed.hostname.toLowerCase() === 'generativelanguage.googleapis.com') {
        if (!parsed.pathname.includes('/openai')) {
          if (url.endsWith('/v1beta')) {
            url = `${url}/openai`;
          } else if (parsed.pathname === '' || parsed.pathname === '/') {
            url = `${url}/v1beta/openai`;
          } else {
            url = `${url}/openai`;
          }
        }
      }
    } catch {
      // Será rejeitada por validateBaseUrl antes de qualquer fetch
    }
    return url;
  },

  getBaseUrl() {
    const raw = localStorage.getItem('nexomente_ai_http_url') || this.defaultBaseUrl;
    return this._normalizeBaseUrl(raw);
  },

  getApiKey() {
    return getSecretSync('nexomente_ai_http_api_key');
  },

  _buildHeaders(customApiKey, baseUrl) {
    const headers = { 'Content-Type': 'application/json' };
    const apiKey = customApiKey !== undefined ? customApiKey : this.getApiKey();
    let hostname = '';
    try {
      hostname = new URL(baseUrl || this.getBaseUrl()).hostname.toLowerCase();
    } catch {
      // URL inválida mantém hostname vazio
    }

    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
      if (hostname === 'generativelanguage.googleapis.com') {
        headers['x-goog-api-key'] = apiKey;
      }
    }
    if (hostname === 'openrouter.ai' || hostname.endsWith('.openrouter.ai')) {
      headers['HTTP-Referer'] = 'https://nexomente.app';
      headers['X-Title'] = 'NexoMente';
    }
    return headers;
  },

  async checkStatus() {
    try {
      const baseUrl = this.getBaseUrl();
      const check = validateBaseUrl(baseUrl);
      if (!check.valid) {
        return {
          status: 'offline',
          available: false,
          provider: 'http',
          error: check.error,
          models: [],
        };
      }
      const headers = this._buildHeaders(undefined, baseUrl);

      const res = await fetch(`${baseUrl}/models`, {
        headers,
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) {
        return {
          status: 'offline',
          available: false,
          provider: 'http',
          error: `HTTP ${res.status}`,
          statusCode: res.status,
          models: [],
        };
      }

      const data = await res.json();
      const models = Array.isArray(data?.data)
        ? data.data.map((m) => m.id.replace(/^models\//, ''))
        : ['default'];
      return {
        status: 'online',
        available: true,
        provider: 'http',
        models,
        currentModel: models[0] || 'default',
      };
    } catch (e) {
      return {
        status: 'offline',
        available: false,
        provider: 'http',
        error: e.name === 'TimeoutError' ? 'Tempo limite esgotado (timeout)' : (e.message || 'Falha de conexão'),
        models: [],
      };
    }
  },

  async chat(messages, options = {}) {
    const baseUrl = this.getBaseUrl();
    const check = validateBaseUrl(baseUrl);
    if (!check.valid) {
      return {
        success: false,
        error: check.error,
        isProviderError: true,
      };
    }
    const rawModel = options.model || localStorage.getItem('nexomente_ai_http_model') || 'local-model';
    const model = rawModel.replace(/^models\//, '');
    const headers = this._buildHeaders(options.apiKey, baseUrl);
    const shouldStream = typeof options.onToken === 'function';

    const isLocalLoopback = LOOPBACK_HOSTS.has(check.hostname);
    const payload = {
      model,
      messages,
      temperature: options.temperature ?? 0.35,
      top_p: options.top_p ?? 0.90,
      max_tokens: options.max_tokens ?? 800,
      stream: shouldStream,
    };
    if (isLocalLoopback) {
      payload.min_p = options.min_p ?? 0.05;
      payload.repeat_penalty = options.repeat_penalty ?? 1.10;
      payload.num_predict = options.num_predict ?? 800;
    }

    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(options.timeout || 30000),
      });

      if (!res.ok) {
        let errorDetail = `HTTP ${res.status}`;
        try {
          const errJson = await res.json();
          if (errJson?.error?.message) {
            errorDetail = `${errorDetail}: ${errJson.error.message}`;
          }
        } catch {
          // Mantém errorDetail com status
        }
        return {
          success: false,
          error: errorDetail,
          statusCode: res.status,
          isProviderError: true,
        };
      }

      if (shouldStream && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let accumulatedReply = '';
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith(':')) continue;
            if (trimmed === 'data: [DONE]') continue;
            if (trimmed.startsWith('data: ')) {
              try {
                const parsed = JSON.parse(trimmed.slice(6));
                const delta = parsed.choices?.[0]?.delta?.content || '';
                if (delta) {
                  accumulatedReply += delta;
                  options.onToken(delta);
                }
              } catch {
                // Ignora JSON parcial
              }
            }
          }
        }

        if (buffer.trim().startsWith('data: ') && buffer.trim() !== 'data: [DONE]') {
          try {
            const parsed = JSON.parse(buffer.trim().slice(6));
            const delta = parsed.choices?.[0]?.delta?.content || '';
            if (delta) {
              accumulatedReply += delta;
              options.onToken(delta);
            }
          } catch {
            // Ignora
          }
        }

        return {
          success: true,
          response: accumulatedReply,
          content: accumulatedReply,
          modelName: model,
        };
      }

      const data = await res.json();
      const reply = data.choices?.[0]?.message?.content || '';

      return {
        success: true,
        response: reply,
        content: reply,
        modelName: model,
      };
    } catch (e) {
      return {
        success: false,
        error: e.name === 'TimeoutError' ? 'Tempo limite esgotado (timeout)' : (e.message || 'Falha na conexão HTTP'),
        isProviderError: true,
      };
    }
  },
};
