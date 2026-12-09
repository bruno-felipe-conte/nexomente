import { electronLog } from '../logger.js';
import electronPkg from 'electron';
const { ipcMain } = electronPkg || {};
import crypto from 'crypto';
import { assertTrustedIpcSender } from './utils/ipcSecurity.js';

// Cache em memória das últimas 50 frases sintetizadas com teto global de 16 MB
const audioCache = new Map();
const MAX_CACHE_SIZE = 50;
const MAX_AUDIO_CACHE_BYTES = 16 * 1024 * 1024;
export const MAX_TTS_TEXT_LENGTH = 4000;
let audioCacheBytes = 0;

/**
 * Normaliza o valor de rate (clamp seguro entre 0.5 e 2.0) para percentual do MsEdgeTTS
 */
export function normalizeRate(rate) {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) return '+0%';
  const clamped = Math.min(2.0, Math.max(0.5, rate));
  const pct = Math.round((clamped - 1.0) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

/**
 * Normaliza e valida pitch estritamente contra injeção SSML (apenas ±0..50Hz)
 */
export function normalizePitch(pitch) {
  if (typeof pitch === 'string') {
    const trimmed = pitch.trim();
    const match = trimmed.match(/^([+-]?)(\d{1,2})Hz$/i);
    if (!match) return '+0Hz';
    const sign = match[1] === '-' ? '-' : '+';
    const num = Math.min(50, parseInt(match[2], 10));
    return `${sign}${num}Hz`;
  }
  if (typeof pitch !== 'number' || !Number.isFinite(pitch)) return '+0Hz';
  const clamped = Math.min(50, Math.max(-50, Math.round(pitch)));
  return clamped >= 0 ? `+${clamped}Hz` : `${clamped}Hz`;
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
  ipcMain.handle('audio:synthesizeSpeech', async (event, payload = {}) => {
    try {
      assertTrustedIpcSender(event);
    } catch (error) {
      return { success: false, error: error?.message || 'Origem IPC não autorizada' };
    }

    const {
      text,
      voice = 'pt-BR-FranciscaNeural',
      rate = 1.05,
      pitch = 0
    } = payload;

    if (!text || typeof text !== 'string' || !text.trim()) {
      return { success: false, error: 'Texto não fornecido para síntese' };
    }

    const cleanText = text.trim();
    if (cleanText.length > MAX_TTS_TEXT_LENGTH) {
      return {
        success: false,
        error: `Texto excede o limite seguro de ${MAX_TTS_TEXT_LENGTH} caracteres para síntese.`,
      };
    }

    const cleanVoice = SUPPORTED_VOICES[voice] || 'pt-BR-FranciscaNeural';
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

        // Armazenar no cache com eviction LRU por contagem e teto de bytes (16 MB)
        const entryBytes = Buffer.byteLength(audioBase64, 'utf8');
        if (entryBytes <= MAX_AUDIO_CACHE_BYTES) {
          while (audioCache.size >= MAX_CACHE_SIZE || audioCacheBytes + entryBytes > MAX_AUDIO_CACHE_BYTES) {
            const firstKey = audioCache.keys().next().value;
            if (!firstKey) break;
            const oldVal = audioCache.get(firstKey);
            audioCacheBytes = Math.max(0, audioCacheBytes - Buffer.byteLength(oldVal || '', 'utf8'));
            audioCache.delete(firstKey);
          }
          audioCache.set(cacheKey, audioBase64);
          audioCacheBytes += entryBytes;
        }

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
