import { electronLog } from '../logger.js';
import electronPkg from "electron";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { detectHardware } from "../ai/hardwareDetector.js";
import diagnostics from "../ai/diagnostics.js";
import { SmartContextManager } from "../ai/SmartContextManager.js";
import { createErrorResponse, createSuccessResponse, ErrorCodes } from "./utils/errorResponse.js";
import { assertTrustedIpcSender } from "./utils/ipcSecurity.js";

const { ipcMain, app } = electronPkg || {};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isDev = process.env.NODE_ENV === "development";

let llamaInstance = null;
let modelInstance = null;
let contextInstance = null;
let persistentSequence = null;
let smartContext = null;
let currentModelPath = null;
let cachedHardware = null;
let cachedChatWrapper = null;
let warmupPromise = null;

export const DEFAULT_GEMMA_DIR = path.join(__dirname, "..", "models", "gemma-4-E2B-it-GGUF");
export const DEFAULT_GEMMA_FILE = path.join(DEFAULT_GEMMA_DIR, "gemma-4-E2B-it-Q4_K_M.gguf");

/**
 * Token Bucket Rate Limiter para ai:embeddedChat
 * Permite até 3 requisições por segundo com burst de 5
 */
class RateLimiter {
  constructor({ maxTokens = 5, refillRate = 3 } = {}) {
    this.maxTokens = maxTokens;
    this.refillRate = refillRate; // tokens por segundo
    this.buckets = new Map(); // key -> { tokens, lastRefill }
  }

  _refill(bucket) {
    const now = Date.now();
    const elapsed = (now - bucket.lastRefill) / 1000; // segundos
    bucket.tokens = Math.min(this.maxTokens, bucket.tokens + elapsed * this.refillRate);
    bucket.lastRefill = now;
  }

  tryConsume(key, cost = 1) {
    if (!this.buckets.has(key)) {
      this.buckets.set(key, { tokens: this.maxTokens, lastRefill: Date.now() });
    }
    const bucket = this.buckets.get(key);
    this._refill(bucket);
    if (bucket.tokens >= cost) {
      bucket.tokens -= cost;
      return { allowed: true, remaining: Math.floor(bucket.tokens) };
    }
    return { allowed: false, remaining: Math.floor(bucket.tokens), retryAfterMs: Math.ceil((cost - bucket.tokens) / this.refillRate * 1000) };
  }

  // Limpeza periódica de buckets inativos
  cleanup() {
    const now = Date.now();
    for (const [key, bucket] of this.buckets.entries()) {
      if (now - bucket.lastRefill > 60000) { // 1 minuto sem uso
        this.buckets.delete(key);
      }
    }
  }
}

const rateLimiter = new RateLimiter({ maxTokens: 5, refillRate: 3 });
// Limpeza a cada 30 segundos
setInterval(() => rateLimiter.cleanup(), 30000);

/**
 * [E4] AsyncMutex para serializar o acesso concorrente ao node-llama-cpp.
 * Garante que requisições paralelas (ex: Chat + Forja) não acessem a mesma
 * persistentSequence ao mesmo tempo, prevenindo crash SIGSEGV no binding C++.
 */
export class AsyncMutex {
  constructor() {
    this._queue = Promise.resolve();
  }

  lock() {
    let unlock;
    const next = new Promise((resolve) => {
      unlock = resolve;
    });
    const current = this._queue.then(() => unlock);
    this._queue = this._queue.then(() => next).catch(() => next);
    return current;
  }

  async runExclusive(fn) {
    const unlock = await this.lock();
    try {
      return await fn();
    } finally {
      unlock();
    }
  }
}

const inferenceMutex = new AsyncMutex();

function isValidTextGguf(filename) {
  const lower = filename.toLowerCase();
  return (
    lower.endsWith(".gguf") &&
    !lower.startsWith("mmproj-") &&
    !lower.includes("mmproj") &&
    !lower.startsWith("downloading_") &&
    !lower.endsWith(".part")
  );
}

function resolveCanonicalPath(targetPath) {
  const abs = path.resolve(targetPath);
  if (fs.existsSync(abs)) {
    return fs.realpathSync(abs);
  }
  const parent = path.dirname(abs);
  if (parent !== abs && fs.existsSync(parent)) {
    return path.join(fs.realpathSync(parent), path.basename(abs));
  }
  return abs;
}

export function isInsideAllowedDir(targetPath, allowedDirs) {
  try {
    const normalizedTarget = resolveCanonicalPath(targetPath);
    return allowedDirs.some((baseDir) => {
      if (!baseDir) return false;
      const normalizedBase = resolveCanonicalPath(baseDir);
      const rel = path.relative(normalizedBase, normalizedTarget);
      return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
    });
  } catch {
    return false;
  }
}

export function resolveEmbeddedModelPath(requestedPath) {
  const internalModelsDir = app?.isPackaged
    ? path.join(process.resourcesPath, "models")
    : path.join(__dirname, "..", "models");

  let userDataModelsDir = null;
  try {
    const userData = app?.getPath?.("userData");
    if (userData) userDataModelsDir = userData;
  } catch { /* ignore */ }

  const allowedDirs = [internalModelsDir, DEFAULT_GEMMA_DIR, userDataModelsDir].filter(Boolean);

  let safeRequestedPath = null;
  if (typeof requestedPath === "string" && requestedPath.trim()) {
    const trimmed = requestedPath.trim();
    const resolvedReq = path.isAbsolute(trimmed)
      ? path.resolve(trimmed)
      : path.resolve(process.cwd(), trimmed);
    if (isInsideAllowedDir(resolvedReq, allowedDirs)) {
      safeRequestedPath = resolvedReq;
    }
  }

  const candidatePaths = [
    safeRequestedPath,
    path.join(internalModelsDir, "gemma-4-E2B-it-GGUF", "gemma-4-E2B-it-Q4_K_M.gguf"),
    path.join(internalModelsDir, "gemma-4-E2B-it-GGUF"),
    DEFAULT_GEMMA_FILE,
    DEFAULT_GEMMA_DIR,
    internalModelsDir,
  ].filter(Boolean);

  let downloadingPartDetected = null;

  for (const rawCandidate of candidatePaths) {
    const resolved = path.isAbsolute(rawCandidate)
      ? rawCandidate
      : path.resolve(process.cwd(), rawCandidate);

    if (!fs.existsSync(resolved)) continue;

    const stat = fs.statSync(resolved);
    if (stat.isFile()) {
      const base = path.basename(resolved);
      if (isValidTextGguf(base)) {
        return { modelPath: resolved, modelName: base, downloadingPartDetected };
      }
      if (base.endsWith(".part") || base.startsWith("downloading_")) {
        downloadingPartDetected = resolved;
      }
    } else if (stat.isDirectory()) {
      const files = fs.readdirSync(resolved);
      const partFile = files.find((f) => f.endsWith(".part") || f.startsWith("downloading_"));
      if (partFile && !downloadingPartDetected) {
        downloadingPartDetected = path.join(resolved, partFile);
      }
      const validGguf = files.find(isValidTextGguf);
      if (validGguf) {
        const full = path.join(resolved, validGguf);
        return { modelPath: full, modelName: validGguf, downloadingPartDetected };
      }
    }
  }

  return { modelPath: null, modelName: null, downloadingPartDetected };
}

export async function ensureEmbeddedEngineReady(requestedModelPath) {
  const { getLlama, LlamaChatSession, Gemma4ChatWrapper, resolveChatWrapper } = await import("node-llama-cpp");

  if (!llamaInstance) {
    electronLog.info("[AI ENGINE] Inicializando instancia Llama (GPU auto)...");
    llamaInstance = await getLlama({
      gpu: "auto",
      debug: false,
    });
    electronLog.info(`[AI ENGINE] Instancia Llama pronta (Backend GPU: ${llamaInstance.gpu || "CPU"}).`);
  }

  const resolvedInfo = resolveEmbeddedModelPath(requestedModelPath);
  const finalModelPath = resolvedInfo.modelPath;

  if (!finalModelPath || !fs.existsSync(finalModelPath)) {
    const partMsg = resolvedInfo.downloadingPartDetected
      ? ` O arquivo "${path.basename(resolvedInfo.downloadingPartDetected)}" ainda está incompleto (.part).`
      : "";
    throw new Error(`Modelo GGUF não encontrado para o caminho "${requestedModelPath || DEFAULT_GEMMA_DIR}".${partMsg}`);
  }

  if (!modelInstance || currentModelPath !== finalModelPath) {
    electronLog.info("[AI ENGINE] Carregando modelo em VRAM:", finalModelPath);

    if (persistentSequence) {
      try { persistentSequence.dispose?.(); } catch { /* ignore */ }
      persistentSequence = null;
    }
    if (contextInstance) {
      try { await contextInstance.dispose?.(); } catch { /* ignore */ }
      contextInstance = null;
    }
    if (modelInstance) {
      try { await modelInstance.dispose?.(); } catch { /* ignore */ }
      modelInstance = null;
    }

    try {
      modelInstance = await llamaInstance.loadModel({
        modelPath: finalModelPath,
        gpuLayers: "auto",
        useMmap: true,
      });
    } catch (gpuError) {
      electronLog.warn("[AI ENGINE] Fallback para modo CPU/Compatibilidade:", gpuError.message);
      modelInstance = await llamaInstance.loadModel({
        modelPath: finalModelPath,
        gpuLayers: 0,
        useMmap: false,
      });
    }

    currentModelPath = finalModelPath;
    electronLog.info(`[AI ENGINE] Modelo carregado (${resolvedInfo.modelName}) | Camadas em GPU: ${modelInstance.gpuLayers}`);

    if (!cachedHardware) {
      cachedHardware = await detectHardware();
    }
    diagnostics.snapshot("before-context");

    const contextConfig = {
      contextSize: 8192,
      batchSize: 512,
      threads: Math.max(4, Math.floor(cachedHardware.cpuCores * 0.75)),
    };

    contextInstance = await modelInstance.createContext(contextConfig);
    persistentSequence = contextInstance.getSequence();
    smartContext = new SmartContextManager(contextInstance, cachedHardware);

    const isGemma4 = resolvedInfo.modelName.toLowerCase().includes("gemma-4") ||
      modelInstance.fileInfo?.metadata?.general?.architecture === "gemma4";
    cachedChatWrapper = isGemma4
      ? new Gemma4ChatWrapper({ reasoning: false })
      : resolveChatWrapper(modelInstance);

    try {
      const warmupSession = new LlamaChatSession({
        contextSequence: persistentSequence,
        chatWrapper: cachedChatWrapper,
      });
      await warmupSession.prompt("Oi", { maxTokens: 2 });
      if (persistentSequence.nextTokenIndex > 0) {
        await persistentSequence.eraseContextTokenRanges([{ start: 0, end: persistentSequence.nextTokenIndex }]);
      }
      electronLog.info("[AI ENGINE] Shaders GPU aquecidos e prontos para resposta instantânea.");
    } catch (warmErr) {
      electronLog.warn("[AI ENGINE] Aviso no aquecimento de shaders:", warmErr.message);
    }

    diagnostics.snapshot("after-context");
  }

  return { resolvedInfo, finalModelPath };
}

export function warmupEmbeddedModel(requestedModelPath) {
  if (!warmupPromise) {
    const resolved = resolveEmbeddedModelPath(requestedModelPath);
    if (!resolved?.modelPath) {
      electronLog.info(
        "[AI ENGINE] Nenhum modelo GGUF local encontrado — warmup em background ignorado (configure em Configurações → Avançado → IA)."
      );
      return Promise.resolve(null);
    }
    warmupPromise = ensureEmbeddedEngineReady(requestedModelPath).catch((err) => {
      electronLog.warn("[AI ENGINE] Warmup em background falhou:", err.message);
      warmupPromise = null;
    });
  }
  return warmupPromise;
}

export async function runEmbeddedInference({ modelPath, messages = [], options = {} }) {
  return await inferenceMutex.runExclusive(async () => {
    try {
      const { LlamaChatSession, Gemma4ChatWrapper } = await import("node-llama-cpp");

      if (warmupPromise) {
        await warmupPromise;
        warmupPromise = null;
      }

      await ensureEmbeddedEngineReady(modelPath);

      const boundedMessages = Array.isArray(messages)
        ? messages.slice(-50).map((m) => ({
            ...m,
            content: typeof m?.content === "string" ? m.content.slice(0, 32000) : m?.content,
            texto: typeof m?.texto === "string" ? m.texto.slice(0, 32000) : m?.texto,
          }))
        : [];
      const systemMsg = boundedMessages.find((m) => m.role === "system");
    const userMessages = boundedMessages.filter((m) => m.role !== "system");
    const lastMessageObj = userMessages[userMessages.length - 1] || boundedMessages[boundedMessages.length - 1] || {};
    const lastMessage = lastMessageObj.content || lastMessageObj.texto || "";

    await smartContext.addMessage("user", lastMessage);

    if (!persistentSequence || persistentSequence.disposed) {
      persistentSequence = contextInstance.getSequence();
    } else if (persistentSequence.nextTokenIndex > 0) {
      await persistentSequence.eraseContextTokenRanges([
        { start: 0, end: persistentSequence.nextTokenIndex },
      ]);
    }

    const useReasoning = Boolean(options.reasoning);
    const activeWrapper = useReasoning
      ? new Gemma4ChatWrapper({ reasoning: true })
      : cachedChatWrapper;

    const session = new LlamaChatSession({
      contextSequence: persistentSequence,
      chatWrapper: activeWrapper,
      systemPrompt: systemMsg?.content || undefined,
    });

    const rawMaxTokens = Number(options.max_tokens || options.num_predict) || 800;
    const maxTokens = Math.min(Math.max(1, Math.floor(rawMaxTokens)), 4096);
    const rawMaxChars = Number(options.maxChars) || 1500;
    const maxChars = Math.min(Math.max(0, Math.floor(rawMaxChars)), 24000);
    const promptOptions = {
      maxTokens,
      temperature: Number(options.temperature ?? 0.35),
      topP: Number(options.top_p ?? 0.90),
      minP: Number(options.min_p ?? 0.05),
      repeatPenalty: {
        lastTokens: 64,
        penalty: Number(options.repeat_penalty ?? 1.10),
      },
    };

    if (options.jsonSchema && llamaInstance) {
      try {
        promptOptions.grammar = await llamaInstance.createGrammarForJsonSchema(options.jsonSchema);
      } catch (grammarErr) {
        electronLog.warn("[AI ENGINE] Falha ao compilar JSON Grammar, seguindo sem grammar:", grammarErr.message);
      }
    }

    // C8: Idle Timeout configurável com AbortSignal
    // - TTFT (até o 1º token): 90s em CPU (gpuLayers === 0) ou 60s com GPU
    // - Idle entre tokens após o 1º token: 45s (reiniciado a cada token)
    const isCpuOnly = !modelInstance?.gpuLayers || modelInstance.gpuLayers === 0;
    const baseTimeoutMs = Number(options.timeoutMs || process.env.AI_INFERENCE_TIMEOUT_MS) || 45000;
    const firstTokenTimeoutMs = Math.max(baseTimeoutMs, isCpuOnly ? 90000 : 60000);
    const maxTotalTimeoutMs = Math.max(firstTokenTimeoutMs * 2, 180000);
    const abortController = new AbortController();
    let earlyStopTriggered = false;
    let hasReceivedFirstToken = false;
    let streamedText = "";
    let idleTimeoutHandle = null;

    const resetIdleTimer = () => {
      if (idleTimeoutHandle) clearTimeout(idleTimeoutHandle);
      const currentLimitMs = hasReceivedFirstToken ? baseTimeoutMs : firstTokenTimeoutMs;
      idleTimeoutHandle = setTimeout(() => {
        if (streamedText.trim().length > 0) {
          earlyStopTriggered = true;
        }
        abortController.abort(
          new Error(`Timeout: modelo não respondeu no tempo limite de ${Math.round(currentLimitMs / 1000)}s`)
        );
      }, currentLimitMs);
    };

    resetIdleTimer();
    const maxTimeoutHandle = setTimeout(() => {
      if (streamedText.trim().length > 0) {
        earlyStopTriggered = true;
      }
      abortController.abort(new Error("Timeout total de inferência atingido (" + (maxTotalTimeoutMs / 1000) + "s)"));
    }, maxTotalTimeoutMs);

    let meta;
    const startTimeMs = Date.now();
    try {
      meta = await session.promptWithMeta(lastMessage, {
        ...promptOptions,
        signal: abortController.signal,
        onTextChunk: (chunk) => {
          hasReceivedFirstToken = true;
          resetIdleTimer();
          // Bloqueia tokens degenerados em scripts não-latinos corrompidos (ex: tailandês "ดับ")
          if (/[\u0E00-\u0E7F]/.test(chunk)) {
            earlyStopTriggered = true;
            abortController.abort();
            return;
          }
          streamedText += chunk;
          if (options.onChunk) {
            options.onChunk(chunk);
          }
          // Detecta loop de repetição consecutiva de palavras/sílabas alfanuméricas (4+ vezes seguidas)
          if (/(\b[a-zA-ZÀ-ÿ0-9]{2,15}\s+)\1{3,}$/i.test(streamedText)) {
            earlyStopTriggered = true;
            abortController.abort();
            return;
          }
          // Parada antecipada se atingir margem do limite de caracteres solicitado
          if (maxChars > 0 && streamedText.length >= maxChars + 150) {
            earlyStopTriggered = true;
            abortController.abort();
          }
        },
      });
    } catch (promptErr) {
      if (!earlyStopTriggered && streamedText.trim().length === 0) {
        throw promptErr;
      }
    } finally {
      if (idleTimeoutHandle) clearTimeout(idleTimeoutHandle);
      clearTimeout(maxTimeoutHandle);
    }

    const durationMs = Date.now() - startTimeMs;
    let response = ((meta?.responseText || streamedText) || "").trim();
    if (!response && Array.isArray(meta?.response)) {
      response = meta.response
        .map((seg) => (typeof seg === "string" ? seg : seg?.text || ""))
        .join("\n")
        .trim();
    }
    if (!response && streamedText.trim().length > 0) {
      response = streamedText.trim();
    }

    // Limpeza de loops de repetição alfanumérica e caracteres corrompidos residuais
    response = response
      .replace(/[\u0E00-\u0E7F]+/g, "")
      .replace(/(?:,\s*|\s+)?(\b[a-zA-ZÀ-ÿ0-9]{2,15})(?:\s+\1){3,}[\s\S]*$/gi, "")
      .replace(/[,;:\s]+$/, "")
      .trim();

    await smartContext.addMessage("assistant", response);

    return createSuccessResponse({
      response,
      durationMs,
      modelName: path.basename(currentModelPath),
      modelPath: currentModelPath,
    });
    } catch (error) {
      electronLog.error("[AI ENGINE] ERRO CRITICO:", error);

      return createErrorResponse(error, null, "Consulte o manual para o código de erro", isDev);
    }
  });
}

export function registerAiHandlers() {
  setTimeout(() => {
    warmupEmbeddedModel();
  }, 1500);

  // Embedded LLM (node-llama-cpp) com Rate Limiting e Streaming
  ipcMain.handle("ai:embeddedChat", async (event, payload) => {
    try {
      assertTrustedIpcSender(event);
    } catch (error) {
      return createErrorResponse(error);
    }
    // Rate limit por frame/sender
    const key = event?.frameId ?? event?.sender?.id ?? "default";
    const rateLimit = rateLimiter.tryConsume(key);
    if (!rateLimit.allowed) {
      electronLog.warn(`[AI RATE LIMIT] Bloqueado: ${key}, retry after ${rateLimit.retryAfterMs}ms`);
      return createErrorResponse(
        new Error("Rate limit excedido. Aguarde um momento antes de tentar novamente."),
        ErrorCodes.AI_RATE_LIMIT,
        `Tente novamente em ${Math.ceil(rateLimit.retryAfterMs / 1000)}s`
      );
    }

    const streamChannel = payload?.options?.streamChannel;
    const isAllowedStreamChannel =
      typeof streamChannel === "string" && streamChannel.startsWith("ai:stream:");
    if (isAllowedStreamChannel && event.sender) {
      payload.options.onChunk = (chunk) => {
        event.sender.send(streamChannel, { chunk });
      };
    }

    return runEmbeddedInference(payload || {});
  });

  ipcMain.handle("ai:getHardwareInfo", async (event) => {
    try {
      assertTrustedIpcSender(event);
      if (!cachedHardware) {
        cachedHardware = await detectHardware();
      }
      return createSuccessResponse(cachedHardware);
    } catch (error) {
      return createErrorResponse(error);
    }
  });

  ipcMain.handle("ai:getContextStats", async (event) => {
    try {
      assertTrustedIpcSender(event);
    } catch (error) {
      return createErrorResponse(error);
    }
    if (!smartContext) return createSuccessResponse({ activeTokens: 0, maxTokens: 4096 });
    return createSuccessResponse({
      activeTokens: smartContext.getTotalActiveTokens(),
      maxTokens: smartContext.maxActiveTokens,
    });
  });
}
