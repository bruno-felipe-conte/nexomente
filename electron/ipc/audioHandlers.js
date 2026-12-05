import { electronLog } from '../logger.js';
import electronPkg from 'electron';
const { ipcMain } = electronPkg;
import crypto from 'crypto';

// Cache em memória das últimas 50 frases sintetizadas para repetição instantânea sem lag
const audioCache = new Map();
const MAX_CACHE_SIZE = 50;

/**
 * Normaliza o valor de rate (0.8 a 1.5) para o formato percentual do MsEdgeTTS (ex: "-10%", "+15%")
 */
function normalizeRate(rate) {
  if (typeof rate !== 'number' || Number.isNaN(rate)) return '+0%';
  const pct = Math.round((rate - 1.0) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

/**
 * Normaliza o pitch (ex: 0 -> "+0Hz")
 */
function normalizePitch(pitch) {
  if (typeof pitch === 'string') return pitch;
  if (typeof pitch !== 'number' || Number.isNaN(pitch)) return '+0Hz';
  return pitch >= 0 ? `+${Math.round(pitch)}Hz` : `${Math.round(pitch)}Hz`;
}

const SUPPORTED_VOICES = {
  'pt-BR-FranciscaNeural': 'pt-BR-FranciscaNeural',
  'pt-BR-AntonioNeural': 'pt-BR-AntonioNeural',
  'pt-BR-ThalitaMultilingualNeural': 'pt-BR-ThalitaMultilingualNeural',
  'pt-BR-ThalitaNeural': 'pt-BR-ThalitaMultilingualNeural',
  'pt-BR-ManuelaNeural': 'pt-BR-FranciscaNeural',
  'pt-BR-BrendaNeural': 'pt-BR-ThalitaMultilingualNeural',
  'pt-BR-ElzaNeural': 'pt-BR-FranciscaNeural',
  'pt-BR-NicolauNeural': 'pt-BR-AntonioNeural',
  'pt-BR-DonatoNeural': 'pt-BR-AntonioNeural',
  'pt-BR-FabioNeural': 'pt-BR-AntonioNeural',
};

export function registerAudioHandlers() {
  ipcMain.handle('audio:synthesizeSpeech', async (_, payload = {}) => {
    const {
      text,
      voice = 'pt-BR-FranciscaNeural',
      rate = 1.05,
      pitch = 0
    } = payload;

    if (!text || typeof text !== 'string' || !text.trim()) {
      return { success: false, error: 'Texto não fornecido para síntese' };
    }

    const cleanVoice = SUPPORTED_VOICES[voice] || 'pt-BR-FranciscaNeural';
    const cleanText = text.trim();
    const rateStr = normalizeRate(rate);
    const pitchStr = normalizePitch(pitch);

    // Gerar chave de cache
    const cacheKey = crypto
      .createHash('md5')
      .update(`${cleanVoice}|${rateStr}|${pitchStr}|${cleanText}`)
      .digest('hex');

    if (audioCache.has(cacheKey)) {
      return {
        success: true,
        cached: true,
        audioBase64: audioCache.get(cacheKey),
        mimeType: 'audio/mp3'
      };
    }

    try {
      const { MsEdgeTTS, OUTPUT_FORMAT } = await import('msedge-tts');
      const tts = new MsEdgeTTS();

      // Configuração de formato de áudio MP3 de alta clareza
      await tts.setMetadata(cleanVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);

      // [E5] Timeout de 6s para evitar travamento perpétuo de socket em conexões half-open
      const timeoutMs = 6000;
      const abortController = new AbortController();

      const timeoutHandle = setTimeout(() => {
        abortController.abort(new Error(`Timeout de síntese TTS (${timeoutMs}ms)`));
      }, timeoutMs);

      let audioStream = null;
      try {
        const streamResult = await tts.toStream(cleanText, {
          rate: rateStr,
          pitch: pitchStr
        });
        audioStream = streamResult.audioStream;

        const audioBuffer = await new Promise((resolve, reject) => {
          const chunks = [];

          const onAbort = () => {
            try {
              if (audioStream && typeof audioStream.destroy === 'function') {
                audioStream.destroy();
              }
            } catch { /* ignore */ }
            reject(new Error(`Timeout de síntese TTS após ${timeoutMs}ms`));
          };

          if (abortController.signal.aborted) {
            return onAbort();
          }

          abortController.signal.addEventListener('abort', onAbort, { once: true });

          audioStream.on('data', (chunk) => chunks.push(chunk));
          audioStream.on('end', () => {
            abortController.signal.removeEventListener('abort', onAbort);
            resolve(Buffer.concat(chunks));
          });
          audioStream.on('error', (err) => {
            abortController.signal.removeEventListener('abort', onAbort);
            reject(err);
          });
        });

        const audioBase64 = `data:audio/mp3;base64,${audioBuffer.toString('base64')}`;

        // Armazenar no cache com eviction LRU simples
        if (audioCache.size >= MAX_CACHE_SIZE) {
          const firstKey = audioCache.keys().next().value;
          audioCache.delete(firstKey);
        }
        audioCache.set(cacheKey, audioBase64);

        return {
          success: true,
          audioBase64,
          mimeType: 'audio/mp3'
        };
      } finally {
        clearTimeout(timeoutHandle);
      }
    } catch (err) {
      electronLog.error('[AUDIO IPC] Falha ao sintetizar voz via MsEdgeTTS:', err);
      return {
        success: false,
        error: err.message || 'Falha na conexão com motor neural'
      };
    }
  });
}
