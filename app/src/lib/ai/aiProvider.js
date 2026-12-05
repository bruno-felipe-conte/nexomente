import { log } from '../../core/log.js';
import { reportError } from '../../core/errorCenter.js';
import * as embedded from './embeddedService.js';
import { httpProvider } from './httpProvider.js';

export const MAX_COPILOT_CHARS = 1500;

export const DEFAULT_COPILOT_SYSTEM_PROMPT = `Você é o Copiloto Neural, um assistente local de estudos, ciências exatas, humanidades e gestão de conhecimento altamente analítico, dedutivo e visual.

REGRAS DE OURO DE INTERPRETAÇÃO E RESPOSTA:
1. ANCORAGEM E CORREÇÃO FONÉTICA: O usuário pode digitar rápido, com erros de digitação ou fonéticos (ex: "baskar", "bascar", "bhaskara" -> Fórmula de Bhaskara; "tutancamom" -> Faraó Tutancâmon; "pitagora" -> Teorema de Pitágoras). SEMPRE inicie a resposta identificando e ancorando explicitamente o conceito correto no 1º token (ex: "Referindo-se à **Fórmula de Bhaskara** (equação do 2º grau): ..."). NUNCA confunda nomes de cientistas ou fórmulas com busca binária, métodos de Excel ou funções de planilha, a menos que o usuário mencione explicitamente programação ou planilhas.
2. CORREÇÃO DE PREMISSAS COM DEDUÇÃO: Se a pergunta contiver uma premissa inexata, entregue a resposta histórica/científica equivalente explicando o contexto sem recusar.
3. PRECISÃO MATEMÁTICA E RENDERIZAÇÃO LATEX: O aplicativo possui renderizador KaTeX nativo. SEMPRE escreva fórmulas matemáticas em LaTeX: use $$...$$ em blocos destacados para a fórmula principal (ex: $$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$) e $...$ para variáveis e termos inline (ex: $a$, $b$, $c$, $\\Delta = b^2 - 4ac$).
4. HABILIDADE DE GRÁFICOS VISUAIS: O aplicativo possui plotter SVG nativo para funções matemáticas e gráficos comparativos. Quando o usuário pedir para "ver", visualizar ou pedir o gráfico de uma função quadrática ou polinomial, inclua um bloco declarativo de plot no formato:
\`\`\`plot
f(x) = x^2 - 4x + 3
raizes: [1, 3]
vertice: [2, -1]
titulo: Parábola de Bhaskara
\`\`\`
Para dados comparativos ou estatísticos, use:
\`\`\`chart
Item A: 10
Item B: 25
\`\`\`
5. CONCISÃO INTELIGENTE: Vá direto ao ponto, com rigor e clareza, sem preâmbulos redundantes.`;

/**
 * Interface AIProvider (Plugin System para IA - E1)
 * Suporta múltiplos provedores intercambiáveis:
 * - 'embedded': Motor Local GGUF nativo (node-llama-cpp / Gemma 4)
 * - 'http': Servidor Local HTTP / OpenAI compatível (LM Studio / Ollama)
 */
const providers = {
  embedded,
  http: httpProvider,
};

export function registerAIProvider(name, providerInstance) {
  providers[name] = providerInstance;
}

export function getAvailableProviders() {
  return Object.keys(providers);
}

/**
 * Higieniza, remove loops de repetição/preâmbulos verborrágicos e aplica limite inteligente de até 1500 caracteres.
 */
export function enforceCharLimit(rawText, maxChars = MAX_COPILOT_CHARS) {
  if (!rawText || typeof rawText !== 'string') return '';

  let cleaned = rawText
    // Remove caracteres tailandeses/corrompidos fora do alfabeto ocidental
    .replace(/[\u0E00-\u0E7F]+/g, '')
    // Remove preâmbulos verborrágicos típicos da LLM
    .replace(/^Como assistente de estudos[^.\n]*\.\s*/i, '')
    .replace(/^A pergunta\s+["“][^"”]+["”]\s+refere-se[^.\n]*\.\s*/i, '')
    .replace(/\*\*Resposta Factual:\*\*\s*/gi, '')
    // Remove caudas de repetição degenerada de palavras alfanuméricas (4+ repetições seguidas) sem afetar Markdown
    .replace(/(?:,\s*|\s+)?(\b[a-zA-ZÀ-ÿ0-9]{2,15})(?:\s+\1){3,}[\s\S]*$/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[,;:\s]+$/, '')
    .trim();

  if (cleaned.length <= maxChars) {
    return cleaned;
  }

  const slice = cleaned.slice(0, maxChars);

  // Tenta encerrar no último ponto final (. ! ?) dentro de uma faixa natural
  const lastSentenceEnd = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('? '),
    slice.endsWith('.') || slice.endsWith('!') || slice.endsWith('?') ? slice.length - 1 : -1
  );

  if (lastSentenceEnd >= 70) {
    return slice.slice(0, lastSentenceEnd + 1).trim();
  }

  // Caso contrário, corta na última palavra inteira antes de maxChars - 1 e fecha com ponto
  const lastSpace = slice.slice(0, maxChars - 1).lastIndexOf(' ');
  if (lastSpace > 40) {
    const wordCut = slice.slice(0, lastSpace).replace(/[,;:\-\s]+$/, '').trim();
    return /[.!?]$/.test(wordCut) ? wordCut : `${wordCut}.`;
  }

  return `${slice.slice(0, maxChars - 1).trim()}.`;
}

/**
 * Busca as configurações personalizadas do usuário
 */
export function getAIConfig() {
  const defaultLanguage = localStorage.getItem('nexomente_ai_language') || 'Português Brasileiro';
  let sysPrompt = localStorage.getItem('nexomente_ai_system_prompt');

  // Sobrescreve automaticamente versões legadas ou prompts truncados gravados anteriormente no navegador
  if (
    !sysPrompt ||
    sysPrompt.includes('alto desempenho') ||
    sysPrompt.includes('em no máximo 2 frases curtas') ||
    !sysPrompt.includes('ANCORAGEM E CORREÇÃO FONÉTICA')
  ) {
    sysPrompt = DEFAULT_COPILOT_SYSTEM_PROMPT;
    localStorage.setItem('nexomente_ai_system_prompt', DEFAULT_COPILOT_SYSTEM_PROMPT);
  }

  sysPrompt += `\n\n[REGRA ESTRITA]: Responda exclusivamente em ${defaultLanguage}, formatando equações em LaTeX ($$..$$ e $..$) e blocos de plot quando solicitado, sem preâmbulos redundantes ("Como assistente...").`;

  // Garante temperatura de 0.35 se estivesse com o legado de 0.7
  const storedTemp = localStorage.getItem('nexomente_ai_temp');
  let temp = parseFloat(storedTemp);
  if (isNaN(temp) || storedTemp === '0.7' || storedTemp === '0.45') {
    temp = 0.35;
    localStorage.setItem('nexomente_ai_temp', '0.35');
  }

  return {
    temperature: temp,
    top_p: 0.90,
    min_p: 0.05,
    repeat_penalty: 1.10,
    max_tokens: parseInt(localStorage.getItem('nexomente_ai_max_tokens')) || 800,
    system_prompt: sysPrompt,
    language: defaultLanguage,
  };
}

export function getActiveProvider() {
  const stored = localStorage.getItem('nexomente_ai_provider');
  return stored && providers[stored] ? stored : 'embedded';
}

export function setActiveProvider(providerName) {
  if (providers[providerName]) {
    localStorage.setItem('nexomente_ai_provider', providerName);
    return true;
  }
  return false;
}

export async function chat(messages, options = {}) {
  const startPerf = performance.now();
  const globalConfig = getAIConfig();
  const providerKey = getActiveProvider();
  const currentProvider = providers[providerKey] || embedded;

  const isStructuredJson = Boolean(options.jsonSchema || options.skipCharLimit);
  const maxChars = isStructuredJson ? 0 : (options.maxChars ?? MAX_COPILOT_CHARS);

  let streamedBuffer = '';
  const userOnToken = options.onToken;

  const finalOptions = {
    temperature: options.temperature ?? globalConfig.temperature,
    top_p: options.top_p ?? globalConfig.top_p,
    min_p: options.min_p ?? globalConfig.min_p,
    repeat_penalty: options.repeat_penalty ?? globalConfig.repeat_penalty,
    max_tokens: isStructuredJson ? (options.max_tokens || 800) : (options.max_tokens || globalConfig.max_tokens || 800),
    maxChars: maxChars || undefined,
    ...options,
    ...(typeof userOnToken === 'function'
      ? {
          onToken: (chunk) => {
            if (chunk) streamedBuffer += chunk;
            userOnToken(chunk);
          },
        }
      : {}),
  };

  const finalMessages = [...messages];
  if (!messages.find((m) => m.role === 'system')) {
    finalMessages.unshift({ role: 'system', content: globalConfig.system_prompt });
  }

  let result;
  if (providerKey === 'http') {
    try {
      result = await currentProvider.chat(finalMessages, finalOptions);
      if (!result || !result.success) {
        log.warn('[AIProvider] Falha no provedor HTTP, acionando fallback resiliente para motor local embutido...', result?.error);
        reportError({
          severity: 'warn',
          module: 'ai',
          code: 'WARN_AI_HTTP_FALLBACK',
          title: 'Provedor HTTP de IA falhou; usando IA local',
          message: result?.error || 'Resposta inválida do provedor HTTP',
          cause: result?.error || 'Servidor HTTP/API externa indisponível ou retornou erro.',
          consequence: 'Fallback automático ativado para o motor de IA local embutido.',
          action: 'chat(provider=http)',
          silent: true,
        });
        const fallbackResult = await embedded.chat(finalMessages, finalOptions);
        result = {
          ...fallbackResult,
          isFallback: true,
          fallbackFrom: 'http',
          originalError: result?.error,
        };
      }
    } catch (err) {
      log.warn('[AIProvider] Exceção no provedor HTTP, acionando fallback resiliente para motor local embutido...', err);
      reportError({
        error: err,
        severity: 'warn',
        module: 'ai',
        code: 'WARN_AI_HTTP_FALLBACK',
        title: 'Exceção no provedor HTTP de IA; usando IA local',
        cause: err?.message || 'Exceção de conexão ou timeout no provedor HTTP.',
        consequence: 'Fallback automático ativado para o motor de IA local embutido.',
        action: 'chat(provider=http)',
        silent: true,
      });
      const fallbackResult = await embedded.chat(finalMessages, finalOptions);
      result = {
        ...fallbackResult,
        isFallback: true,
        fallbackFrom: 'http',
        originalError: err.message,
      };
    }
  } else {
    result = await currentProvider.chat(finalMessages, finalOptions);
  }

  const elapsedMs = Math.round(performance.now() - startPerf);

  // Se o provedor abortou por timeout no final mas já havia emitido tokens via streaming, preserva o conteúdo construído
  if ((!result || !result.success) && streamedBuffer.trim().length > 0) {
    result = {
      ...(result || {}),
      success: true,
      response: streamedBuffer.trim(),
      content: streamedBuffer.trim(),
    };
  }

  if (result.success) {
    const fullRawText = result.response || result.content || streamedBuffer.trim() || '';
    let rawText = fullRawText;
    let wasTruncated = false;
    if (!isStructuredJson && maxChars > 0) {
      rawText = enforceCharLimit(fullRawText, maxChars);
      wasTruncated =
        fullRawText.trim().length > maxChars ||
        (fullRawText.trim().length >= Math.floor(maxChars * 0.9) && rawText.length < fullRawText.trim().length);
    }
    if (!rawText && streamedBuffer.trim().length > 0) {
      rawText = streamedBuffer.trim().slice(0, maxChars || MAX_COPILOT_CHARS);
    }
    result.response = rawText;
    result.content = rawText;
    result.rawFullText = fullRawText;
    result.wasTruncated = wasTruncated;
    result.durationMs = result.durationMs || elapsedMs;
  } else {
    result.durationMs = elapsedMs;
    reportError({
      severity: 'error',
      module: 'ai',
      code: result.statusCode ? `ERR_AI_HTTP_${result.statusCode}` : 'ERR_AI_CHAT',
      title: 'Falha ao gerar resposta da IA',
      message: result.error || 'O motor de IA não conseguiu concluir a geração.',
      cause: result.error || 'Provedor indisponível ou resposta vazia.',
      consequence: 'A resposta solicitada ao Copiloto ou gerador não foi produzida nesta tentativa.',
      action: `chat(provider=${providerKey})`,
    });
  }

  return result;
}

export const aiChat = chat;

export async function generate(prompt, options = {}) {
  const messages = [{ role: 'user', content: prompt }];
  const result = await chat(messages, { ...options, skipCharLimit: options.skipCharLimit ?? true });

  if (
    !result.success &&
    (result.error?.includes('Falha na conexão') ||
      result.error?.includes('Exceeded') ||
      result.error?.includes('fetch') ||
      result.error?.includes('not a function'))
  ) {
    result.isProviderError = true;
  }

  return result;
}

export async function checkStatus() {
  const providerKey = getActiveProvider();
  const currentProvider = providers[providerKey] || embedded;
  return currentProvider.checkStatus();
}

export async function listModels() {
  const res = await checkStatus();
  return res.models || [];
}

export function getModel() {
  const providerKey = getActiveProvider();
  if (providerKey === 'http') {
    return localStorage.getItem('nexomente_ai_http_model') || 'LM Studio / Ollama (HTTP)';
  }
  return localStorage.getItem('nexomente_embedded_model') || 'gemma-4-E2B-it (Motor Interno)';
}

export async function askAI(pergunta, contexto = '', options = {}) {
  const prompt = contexto
    ? `[Contexto: ${contexto}]\n${pergunta}`
    : pergunta;

  const res = await chat([{ role: 'user', content: prompt }], {
    max_tokens: 800,
    maxChars: MAX_COPILOT_CHARS,
    temperature: 0.35,
    top_p: 0.90,
    min_p: 0.05,
    repeat_penalty: 1.10,
    ...options,
  });

  const rawFullText = res.rawFullText || res.response || res.content || 'Sem resposta do modelo.';
  const finalAnswer = enforceCharLimit(rawFullText, MAX_COPILOT_CHARS);
  const wasTruncated = Boolean(res.wasTruncated) || rawFullText.trim().length > MAX_COPILOT_CHARS;

  if (options.withMetrics) {
    return {
      text: finalAnswer,
      rawFullText,
      wasTruncated,
      durationMs: res.durationMs || 0,
      charCount: finalAnswer.length,
      isFallback: Boolean(res.isFallback),
      fallbackFrom: res.fallbackFrom || null,
    };
  }

  return finalAnswer;
}
