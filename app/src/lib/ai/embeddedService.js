import { log } from '../../core/log.js';
/**
 * embeddedService.js — Provedor de IA embutido usando node-llama-cpp.
 * Carrega modelos GGUF locais diretamente no processo do Electron ou via bridge local do Vite.
 */

export const DEFAULT_EMBEDDED_MODEL_PATH = "./electron/models/gemma-4-E2B-it-GGUF/gemma-4-E2B-it-Q4_K_M.gguf";

export const getModelPath = () => {
  const saved = localStorage.getItem("nexomente_embedded_path");
  if (
    !saved ||
    saved.includes("llama-3-8b") ||
    saved.includes("llama-3.2-1b") ||
    saved.includes(".lmstudio")
  ) {
    return DEFAULT_EMBEDDED_MODEL_PATH;
  }
  return saved;
};

function extractErrorMessage(res) {
  if (!res?.error) return "O motor interno de IA não respondeu.";
  // Novo formato canônico: { error: { code, message, details?, stack? } }
  if (typeof res.error === "object" && res.error.message) {
    return res.error.message;
  }
  // Formato legado: error é string
  return String(res.error);
}

function extractErrorCode(res) {
  if (!res?.error) return "ERR-AI-500";
  // Novo formato canônico
  if (typeof res.error === "object" && res.error.code) {
    return res.error.code;
  }
  // Formato legado
  return res.code || "ERR-AI-500";
}

export async function chat(messages, options = {}) {
  const modelPath = options.modelPath || getModelPath();
  const shouldStream = typeof options.onToken === 'function';
  const streamChannel = shouldStream
    ? `ai:stream:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`
    : null;

  const payload = {
    modelPath,
    messages,
    stream: shouldStream,
    options: {
      temperature: options.temperature ?? 0.35,
      top_p: options.top_p ?? 0.90,
      min_p: options.min_p ?? 0.05,
      repeat_penalty: options.repeat_penalty ?? 1.10,
      max_tokens: options.max_tokens || 800,
      num_predict: options.num_predict || 800,
      maxChars: options.maxChars || 1500,
      reasoning: Boolean(options.reasoning),
      jsonSchema: options.jsonSchema || undefined,
      stream: shouldStream,
      streamChannel: streamChannel || undefined,
    }
  };

  let cleanupListener = null;
  let streamedContent = "";
  const startStreamTime = Date.now();

  try {
    let res;
    if (window.electronAPI?.embeddedChat) {
      if (shouldStream && streamChannel && typeof window.electronAPI.on === 'function') {
        cleanupListener = window.electronAPI.on(streamChannel, (_evt, data) => {
          if (data?.chunk) {
            streamedContent += data.chunk;
            if (options.onToken) {
              options.onToken(data.chunk);
            }
          }
        });
      }
      res = await window.electronAPI.embeddedChat(payload);
    } else {
      const timeoutMs = options.timeout || 90000;
      const signal =
        typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(timeoutMs)
          : undefined;
      const httpRes = await fetch("/api/embedded/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal,
      });

      if (shouldStream && httpRes.body && httpRes.headers.get("content-type")?.includes("text/event-stream")) {
        const reader = httpRes.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";
        let finalResult = null;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith("data: ")) continue;
            try {
              const data = JSON.parse(trimmed.slice(6));
              if (data.chunk) {
                streamedContent += data.chunk;
                if (options.onToken) {
                  options.onToken(data.chunk);
                }
              }
              if (data.done && data.result) {
                finalResult = data.result;
              }
            } catch {
              // Ignora parse parcial
            }
          }
        }
        // Processa eventual linha residual no buffer ao encerrar o stream
        if (buffer.trim().startsWith("data: ")) {
          try {
            const data = JSON.parse(buffer.trim().slice(6));
            if (data.chunk) {
              streamedContent += data.chunk;
              if (options.onToken) {
                options.onToken(data.chunk);
              }
            }
            if (data.done && data.result) {
              finalResult = data.result;
            }
          } catch {
            // Ignora parse parcial
          }
        }
        res = finalResult || { success: true, response: streamedContent.trim() };
      } else {
        res = await httpRes.json();
      }
    }

    const fallbackStreamText = streamedContent.trim();

    if ((!res || !res.success) && fallbackStreamText.length > 0) {
      return {
        success: true,
        content: fallbackStreamText,
        response: fallbackStreamText,
        durationMs: res?.durationMs || (Date.now() - startStreamTime),
        modelName: res?.modelName || "gemma-4-E2B-it (Motor Interno)",
        role: "assistant"
      };
    }

    if (!res || !res.success) {
      return {
        success: false,
        error: extractErrorMessage(res),
        code: extractErrorCode(res)
      };
    }

    const finalResponseText = (res.response && res.response.trim().length > 0)
      ? res.response
      : fallbackStreamText;

    return {
      success: true,
      content: finalResponseText,
      response: finalResponseText,
      durationMs: res.durationMs || (Date.now() - startStreamTime),
      modelName: res.modelName,
      role: "assistant"
    };
  } catch (error) {
    if (streamedContent.trim().length > 0) {
      const recovered = streamedContent.trim();
      return {
        success: true,
        content: recovered,
        response: recovered,
        durationMs: Date.now() - startStreamTime,
        modelName: "gemma-4-E2B-it (Motor Interno)",
        role: "assistant"
      };
    }
    log.error("Embedded AI Error:", error);
    return {
      success: false,
      code: "ERR-IPC-500",
      error: `Erro de conexão com o motor interno: ${error.message}`
    };
  } finally {
    if (typeof cleanupListener === "function") {
      cleanupListener();
    }
  }
}

export async function checkStatus() {
  if (window.electronAPI?.embeddedChat) {
    return { status: "online", models: ["gemma-4-E2B-it (Motor Interno)"] };
  }
  try {
    const res = await fetch("/api/embedded/status");
    if (res.ok) {
      const data = await res.json();
      return {
        status: data.status || "online",
        models: data.models || ["gemma-4-E2B-it (Motor Interno)"],
        modelPath: data.modelPath,
        downloadingPartDetected: data.downloadingPartDetected,
      };
    }
  } catch {
    // ignore
  }
  return { status: "online", models: ["gemma-4-E2B-it (Motor Interno)"] };
}

