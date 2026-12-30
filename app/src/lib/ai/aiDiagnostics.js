/**
 * Diagnóstico de falhas de endpoints de IA local/HTTP (RF-E25-03).
 * Nunca expõe chaves de API ou headers Authorization.
 */

export function sanitizeEndpointForDisplay(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.username = '';
    parsed.password = '';
    parsed.search = '';
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return rawUrl.replace(/Bearer\s+[^\s]+/gi, 'Bearer [REDACTED]').slice(0, 120);
  }
}

export function diagnoseLocalEndpointError(url = '', error = '') {
  const safeUrl = sanitizeEndpointForDisplay(url);
  const msg = String(error?.message || error || '').toLowerCase();
  const lowerUrl = safeUrl.toLowerCase();

  const isOllama = lowerUrl.includes(':11434') || lowerUrl.includes('ollama');
  const isLmStudio = lowerUrl.includes(':1234') || lowerUrl.includes('lmstudio');

  if (msg.includes('cors') || msg.includes('access-control') || msg.includes('blocked by cors')) {
    return {
      code: 'cors',
      titleKey: 'settings.ai.diag.corsTitle',
      titleFallback: 'Bloqueio de CORS no endpoint local',
      hintKey: isOllama ? 'settings.ai.diag.corsOllama' : 'settings.ai.diag.corsGeneric',
      hintFallback: isOllama
        ? 'Inicie o Ollama com OLLAMA_ORIGINS="*" (ex.: OLLAMA_ORIGINS="*" ollama serve) ou use o aplicativo Desktop.'
        : 'Habilite CORS nas configurações do servidor local (LM Studio → Server → Enable CORS) ou use o aplicativo Desktop.',
      endpoint: safeUrl,
    };
  }

  if (msg.includes('failed to fetch') || msg.includes('econnrefused') || msg.includes('networkerror') || msg.includes('err_connection_refused')) {
    if (isOllama) {
      return {
        code: 'ollama_offline',
        titleKey: 'settings.ai.diag.ollamaOfflineTitle',
        titleFallback: 'Ollama não encontrado na porta 11434',
        hintKey: 'settings.ai.diag.ollamaOfflineHint',
        hintFallback: 'Confirme se o Ollama está aberto (ollama serve) e escutando em http://localhost:11434/v1.',
        endpoint: safeUrl,
      };
    }
    if (isLmStudio) {
      return {
        code: 'lmstudio_offline',
        titleKey: 'settings.ai.diag.lmStudioOfflineTitle',
        titleFallback: 'LM Studio não encontrado na porta 1234',
        hintKey: 'settings.ai.diag.lmStudioOfflineHint',
        hintFallback: 'No LM Studio, carregue um modelo e clique em "Start Server" na porta 1234 (com CORS ativado).',
        endpoint: safeUrl,
      };
    }
    return {
      code: 'network',
      titleKey: 'settings.ai.diag.networkTitle',
      titleFallback: 'Servidor inacessível ou porta fechada',
      hintKey: 'settings.ai.diag.networkHint',
      hintFallback: 'Verifique URL, porta, firewall local ou se o provedor exige HTTPS.',
      endpoint: safeUrl,
    };
  }

  if (msg.includes('401') || msg.includes('unauthorized') || msg.includes('invalid api key')) {
    return {
      code: 'auth',
      titleKey: 'settings.ai.diag.authTitle',
      titleFallback: 'Chave de API inválida ou ausente',
      hintKey: 'settings.ai.diag.authHint',
      hintFallback: 'Confira se a chave corresponde ao provedor selecionado e cole novamente sem espaços extras.',
      endpoint: safeUrl,
    };
  }

  if (msg.includes('model') && (msg.includes('not found') || msg.includes('gguf') || msg.includes('missing'))) {
    return {
      code: 'model_missing',
      titleKey: 'settings.ai.diag.modelMissingTitle',
      titleFallback: 'Modelo de IA não encontrado',
      hintKey: 'settings.ai.diag.modelMissingHint',
      hintFallback: 'Selecione um arquivo .gguf válido no Desktop ou configure um provedor em nuvem (Gemini/OpenRouter/Groq).',
      endpoint: safeUrl,
    };
  }

  return null;
}

export function isDesktopEmbeddedAvailable() {
  return typeof window !== 'undefined' && typeof window.electronAPI?.embeddedChat === 'function';
}

export function shouldShowAIOnboarding({
  status = 'offline',
  hasApiKey = false,
  hasEmbeddedPath = false,
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
} = {}) {
  if (storage?.getItem('nexomente_ai_onboarding_done') === 'true') return false;
  if (status === 'online') return false;
  if (hasApiKey || hasEmbeddedPath) return false;
  return true;
}
