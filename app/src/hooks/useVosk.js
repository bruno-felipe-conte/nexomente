import { log } from '../core/log.js';
import { reportError } from '../core/errorCenter.js';
import { useState, useRef, useEffect, useCallback } from 'react';
import {
  createVoiceDSPChain,
  downmixAntiPhase,
  prepareAudioFrameForASR,
  RealtimeProsodyAnalyzer,
} from '../lib/audio/audioDecoder.js';

// Cache singleton do modelo Vosk WASM para evitar duplo carregamento entre Arena e Modal
let sharedVoskModel = null;
let sharedVoskPromise = null;

const MIC_STORAGE_KEY = 'nexomente_audio_input_id';
const ENGINE_STORAGE_KEY = 'nexomente_stt_engine';

function getSpeechRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  if (window.electronAPI) return null; // Desktop prioriza Vosk offline determinístico
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function readStoredValue(key, fallback) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function writeStoredValue(key, value) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (!value) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* ignore */ }
}

/**
 * Hook híbrido para reconhecimento de voz (E15):
 * - Web Speech API (`pt-BR`) quando disponível e online (modo `'auto'`), com fallback
 *   automático para Vosk Offline WASM (`model.zip`) sem depender de nuvem em falhas de rede.
 * - Seleciona o microfone padrão do SO (ou dispositivo escolhido manualmente) sem pular `'default'`.
 * - Pipeline DSP transparente + reamostragem 16kHz sem hard-gate destrutivo.
 */
export function useVosk({ onResult, onPartialResult, onError, grammar = null, autoLoad = false }) {
  const webSpeechSupported = Boolean(getSpeechRecognitionConstructor());

  const [isListening, setIsListening] = useState(false);
  const [isReady, setIsReady] = useState(Boolean(sharedVoskModel));
  const [status, setStatus] = useState(sharedVoskModel ? 'ready' : (autoLoad ? 'loading' : 'idle'));
  const [audioLevel, setAudioLevel] = useState(0);
  const [availableMics, setAvailableMics] = useState([]);
  const [selectedMicId, setSelectedMicIdState] = useState(() => readStoredValue(MIC_STORAGE_KEY, ''));
  const [engineMode, setEngineModeState] = useState(() => readStoredValue(ENGINE_STORAGE_KEY, 'auto'));
  const [activeEngine, setActiveEngine] = useState('vosk');
  const [prosodyMetrics, setProsodyMetrics] = useState({
    syllableRateHz: 0,
    estimatedWpm: 0,
    voicedRatio: 0,
    cadenciaScore: 100,
  });

  const modelRef = useRef(sharedVoskModel);
  const recognizerRef = useRef(null);
  const speechRecRef = useRef(null);
  const speechRestartTimerRef = useRef(null);
  const audioContextRef = useRef(null);
  const streamRef = useRef(null);
  const processorRef = useRef(null);
  const dspChainRef = useRef(null);
  const prosodyAnalyzerRef = useRef(new RealtimeProsodyAnalyzer(16000));
  const isListeningRef = useRef(false);
  const activeEngineRef = useRef('vosk');
  const ignoreResultsUntilRef = useRef(0);
  const lastLevelUpdateRef = useRef(0);
  const grammarRef = useRef(grammar);
  const selectedMicIdRef = useRef(selectedMicId);
  const engineModeRef = useRef(engineMode);

  const onResultRef = useRef(onResult);
  const onPartialResultRef = useRef(onPartialResult);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onResultRef.current = onResult;
    onPartialResultRef.current = onPartialResult;
    onErrorRef.current = onError;
    grammarRef.current = grammar;
  }, [onResult, onPartialResult, onError, grammar]);

  const setSelectedMicId = useCallback((deviceId) => {
    const clean = deviceId || '';
    selectedMicIdRef.current = clean;
    setSelectedMicIdState(clean);
    writeStoredValue(MIC_STORAGE_KEY, clean);
  }, []);

  const setEngineMode = useCallback((mode) => {
    const valid = ['auto', 'webspeech', 'vosk'].includes(mode) ? mode : 'auto';
    engineModeRef.current = valid;
    setEngineModeState(valid);
    writeStoredValue(ENGINE_STORAGE_KEY, valid);
  }, []);

  const refreshMics = useCallback(async () => {
    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return [];
      const devices = await navigator.mediaDevices.enumerateDevices();
      const mics = devices
        .filter((d) => d.kind === 'audioinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Microfone ${idx + 1}`,
        }));
      setAvailableMics(mics);
      return mics;
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void refreshMics();
    });
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', refreshMics);
      return () => navigator.mediaDevices.removeEventListener('devicechange', refreshMics);
    }
    return undefined;
  }, [refreshMics]);

  const loadVoskModel = useCallback(async () => {
    if (sharedVoskModel) {
      modelRef.current = sharedVoskModel;
      setIsReady(true);
      setStatus((prev) => (prev === 'listening' ? 'listening' : 'ready'));
      return sharedVoskModel;
    }
    if (!sharedVoskPromise) {
      setStatus('loading');
      sharedVoskPromise = (async () => {
        const VoskModule = await import('vosk-browser');
        const Vosk = VoskModule?.createModel
          ? VoskModule
          : VoskModule?.default?.createModel
            ? VoskModule.default
            : window.Vosk;
        const model = await Vosk.createModel('/models/vosk/model.zip');
        sharedVoskModel = model;
        return model;
      })();
    }
    try {
      const model = await sharedVoskPromise;
      modelRef.current = model;
      setIsReady(true);
      setStatus((prev) => (prev === 'listening' ? 'listening' : 'ready'));
      return model;
    } catch (err) {
      sharedVoskPromise = null;
      log.error('[VOSK] ❌ Erro ao carregar modelo Vosk:', err);
      reportError({
        error: err,
        severity: 'error',
        module: 'audio',
        code: 'ERR_VOSK_MODEL_LOAD',
        title: 'Falha ao carregar modelo de voz local',
        cause: err?.message || 'Erro ao inicializar vosk-browser ou /models/vosk/model.zip.',
        consequence: 'Reconhecimento de voz offline do Dojo ficou indisponível nesta tentativa.',
        action: 'loadVoskModel',
      });
      setStatus('error');
      onErrorRef.current?.('Falha ao carregar modelo de voz local.');
      throw err;
    }
  }, []);

  useEffect(() => {
    if (!autoLoad) return undefined;
    let mounted = true;
    const init = async () => {
      try {
        await Promise.resolve();
        if (!mounted) return;
        const model = await loadVoskModel();
        if (mounted && model) {
          modelRef.current = model;
          setIsReady(true);
          setStatus((prev) => (prev === 'listening' ? 'listening' : 'ready'));
        }
      } catch (err) {
        log.error('[VOSK] ❌ Erro Init:', err);
      }
    };
    void init();
    return () => {
      mounted = false;
    };
  }, [loadVoskModel, autoLoad]);

  const cleanupRecognizer = useCallback(() => {
    if (recognizerRef.current) {
      try {
        recognizerRef.current.remove?.();
      } catch (err) {
        log.warn('[VOSK] Falha ao desalocar recognizer antigo:', err);
      }
      recognizerRef.current = null;
    }
  }, []);

  const stopSpeechRecognition = useCallback(() => {
    if (speechRestartTimerRef.current) {
      clearTimeout(speechRestartTimerRef.current);
      speechRestartTimerRef.current = null;
    }
    if (speechRecRef.current) {
      const rec = speechRecRef.current;
      speechRecRef.current = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      rec.onsoundstart = null;
      rec.onsoundend = null;
      try {
        rec.abort?.();
      } catch { /* ignore */ }
    }
  }, []);

  const resetRecognizer = useCallback((customGrammar = null) => {
    if (!modelRef.current) return;
    cleanupRecognizer();

    const activeGrammar = customGrammar ?? grammarRef.current;
    let rec;

    if (activeGrammar && Array.isArray(activeGrammar) && activeGrammar.length > 0) {
      try {
        const grammarJson = JSON.stringify(activeGrammar);
        rec = new modelRef.current.KaldiRecognizer(16000, grammarJson);
      } catch (grammarErr) {
        log.warn('[VOSK] Fallback para reconhecimento livre sem gramática restrita:', grammarErr);
        rec = new modelRef.current.KaldiRecognizer(16000);
      }
    } else {
      rec = new modelRef.current.KaldiRecognizer(16000);
    }

    try {
      rec.setWords?.(true);
    } catch {
      // ignora se a versão do vosk não suportar setWords
    }

    rec.on('result', (m) => {
      if (Date.now() < ignoreResultsUntilRef.current) return;
      const text = m?.result?.text || m?.text || '';
      if (text && isListeningRef.current) {
        log.info('[VOSK] 🟢 Final:', text);
        onResultRef.current?.(text);
      }
    });

    rec.on('partialresult', (m) => {
      if (Date.now() < ignoreResultsUntilRef.current) return;
      const partial = m?.result?.partial || m?.partial || '';
      if (partial && isListeningRef.current) {
        onPartialResultRef.current?.(partial);
      }
    });

    recognizerRef.current = rec;
  }, [cleanupRecognizer]);

  const terminateAudio = useCallback(() => {
    isListeningRef.current = false;
    setIsListening(false);
    setAudioLevel(0);
    setStatus(sharedVoskModel ? 'ready' : 'idle');

    stopSpeechRecognition();

    if (dspChainRef.current) {
      try {
        dspChainRef.current.disconnect();
      } catch { /* ignore */ }
      dspChainRef.current = null;
    }

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch { /* ignore */ }
      processorRef.current = null;
    }

    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((t) => t.stop());
      } catch { /* ignore */ }
      streamRef.current = null;
    }

    if (audioContextRef.current) {
      if (audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
      }
      audioContextRef.current = null;
    }

    cleanupRecognizer();
  }, [cleanupRecognizer, stopSpeechRecognition]);

  const startVoskStream = useCallback(async () => {
    if (!modelRef.current) {
      await loadVoskModel();
    }
    if (!modelRef.current) return;

    terminateAudio();
    prosodyAnalyzerRef.current?.reset();
    activeEngineRef.current = 'vosk';
    setActiveEngine('vosk');

    const mics = await refreshMics();
    const chosenId = selectedMicIdRef.current;
    const micExists = chosenId && mics.some((m) => m.deviceId === chosenId);

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    let ctx;
    try {
      ctx = new AudioContextClass({ sampleRate: 16000 });
    } catch {
      ctx = new AudioContextClass();
    }

    if (ctx.state === 'suspended') await ctx.resume();
    audioContextRef.current = ctx;

    resetRecognizer();

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          ...(micExists ? { deviceId: { ideal: chosenId } } : {}),
          channelCount: { ideal: 1 },
          echoCancellation: false,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: { ideal: 16000 },
        },
      });
    } catch (audioErr) {
      log.warn('[useVosk] Fallback para microfone padrão:', audioErr?.message);
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    }
    streamRef.current = stream;
    refreshMics();

    const source = ctx.createMediaStreamSource(stream);
    const dsp = createVoiceDSPChain(ctx, source);
    dspChainRef.current = dsp;

    // Janela de 2048 amostras (~128ms a 16kHz) reduz latência mantendo estabilidade
    try {
      processorRef.current = ctx.createScriptProcessor(2048, 1, 1);
    } catch {
      processorRef.current = ctx.createScriptProcessor(4096, 2, 1);
    }

    processorRef.current.onaudioprocess = (event) => {
      const currentRec = recognizerRef.current;
      if (!isListeningRef.current || !currentRec) return;

      const ch0 = event.inputBuffer.getChannelData(0);
      const ch1 = event.inputBuffer.numberOfChannels > 1
        ? event.inputBuffer.getChannelData(1)
        : null;
      const monoPcm = downmixAntiPhase(ch0, ch1);
      const prepared = prepareAudioFrameForASR(monoPcm, event.inputBuffer.sampleRate, 16000);
      currentRec.acceptWaveformFloat(prepared, 16000);

      const now = performance.now();
      if (now - lastLevelUpdateRef.current >= 75) {
        lastLevelUpdateRef.current = now;
        const telemetry = prosodyAnalyzerRef.current?.processFrame(prepared);
        if (telemetry) {
          setAudioLevel(telemetry.audioLevel);
          setProsodyMetrics({
            syllableRateHz: telemetry.syllableRateHz,
            estimatedWpm: telemetry.estimatedWpm,
            voicedRatio: telemetry.voicedRatio,
            cadenciaScore: telemetry.cadenciaScore,
          });
        }
      }
    };

    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;
    dsp.outputNode.connect(processorRef.current);
    processorRef.current.connect(silentGain);
    silentGain.connect(ctx.destination);

    isListeningRef.current = true;
    setIsListening(true);
    setStatus('listening');
  }, [loadVoskModel, refreshMics, resetRecognizer, terminateAudio]);

  const startWebSpeechStream = useCallback(() => {
    const SpeechRec = getSpeechRecognitionConstructor();
    if (!SpeechRec) return false;

    terminateAudio();
    activeEngineRef.current = 'webspeech';
    setActiveEngine('webspeech');
    isListeningRef.current = true;
    setIsListening(true);
    setStatus('listening');

    const launchRecognition = () => {
      if (!isListeningRef.current || activeEngineRef.current !== 'webspeech') return;

      const rec = new SpeechRec();
      rec.lang = 'pt-BR';
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 3;

      rec.onsoundstart = () => {
        if (isListeningRef.current) setAudioLevel((prev) => Math.max(prev, 42));
      };

      rec.onsoundend = () => {
        if (isListeningRef.current) setAudioLevel(0);
      };

      rec.onresult = (event) => {
        if (!isListeningRef.current || Date.now() < ignoreResultsUntilRef.current) return;
        let finalText = '';
        let interimText = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result?.[0]?.transcript || '';
          if (!transcript) continue;
          if (result.isFinal) {
            finalText += `${transcript} `;
          } else {
            interimText += `${transcript} `;
          }
        }

        if (interimText.trim()) {
          setAudioLevel(55);
          onPartialResultRef.current?.(interimText.trim());
        }
        if (finalText.trim()) {
          setAudioLevel(35);
          onResultRef.current?.(finalText.trim());
        }
      };

      rec.onerror = (event) => {
        const errCode = event?.error || 'unknown';
        if (errCode === 'aborted' || errCode === 'no-speech') return;

        if (errCode === 'not-allowed' || errCode === 'permission-denied') {
          reportError({
            severity: 'error',
            module: 'audio',
            code: 'ERR_MIC_PERMISSION',
            title: 'Permissão de microfone negada',
            cause: `Web Speech API bloqueada (${errCode}).`,
            consequence: 'Não foi possível captar sua voz até que o acesso ao microfone seja permitido.',
          });
          terminateAudio();
          onErrorRef.current?.('Permissão de microfone negada no navegador.');
          return;
        }

        // Falha de rede ou serviço do navegador: fallback automático imediato para Vosk local
        if (engineModeRef.current === 'auto') {
          log.warn(`[WebSpeech] Fallback para Vosk Offline (${errCode})`);
          reportError({
            severity: 'warn',
            module: 'audio',
            code: 'WARN_STT_FALLBACK',
            title: 'Reconhecimento do navegador falhou; alternando para Vosk Offline',
            cause: `Erro na Web Speech API: ${errCode}`,
            consequence: 'Fallback automático ativado para o modelo local Vosk.',
            silent: true,
          });
          stopSpeechRecognition();
          startVoskStream().catch(() => {
            terminateAudio();
            onErrorRef.current?.('Falha ao iniciar reconhecimento de voz.');
          });
        } else {
          terminateAudio();
          onErrorRef.current?.(`Erro no reconhecimento do navegador (${errCode}).`);
        }
      };

      rec.onend = () => {
        if (isListeningRef.current && activeEngineRef.current === 'webspeech' && speechRecRef.current === rec) {
          speechRestartTimerRef.current = setTimeout(() => {
            launchRecognition();
          }, 120);
        }
      };

      speechRecRef.current = rec;
      try {
        rec.start();
      } catch {
        if (engineModeRef.current === 'auto') {
          stopSpeechRecognition();
          startVoskStream().catch(() => {
            terminateAudio();
            onErrorRef.current?.('Falha ao iniciar microfone.');
          });
        }
      }
    };

    launchRecognition();
    return true;
  }, [startVoskStream, stopSpeechRecognition, terminateAudio]);

  // Transição rápida de verso: descarta resíduos por 300ms e limpa buffers sem vazar para a próxima frase
  const nextVerse = useCallback((customGrammar = null) => {
    ignoreResultsUntilRef.current = Date.now() + 300;
    if (activeEngineRef.current === 'webspeech' && isListeningRef.current) {
      stopSpeechRecognition();
      startWebSpeechStream();
      return;
    }

    if (customGrammar) {
      resetRecognizer(customGrammar);
    } else if (recognizerRef.current) {
      try {
        recognizerRef.current.retrieveFinalResult?.();
      } catch (err) {
        log.warn('[VOSK] Erro ao recuperar resultado final no verso:', err);
      }
    }
    prosodyAnalyzerRef.current?.reset();
  }, [resetRecognizer, startWebSpeechStream, stopSpeechRecognition]);

  const startListening = useCallback(async () => {
    try {
      const mode = engineModeRef.current;
      const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
      const canUseWebSpeech = webSpeechSupported && isOnline && (mode === 'webspeech' || mode === 'auto');

      if (canUseWebSpeech) {
        const started = startWebSpeechStream();
        if (started) return;
      }

      await startVoskStream();
    } catch (err) {
      log.error('[VOSK] ❌ Erro Start:', err);
      reportError({
        error: err,
        severity: 'error',
        module: 'audio',
        code: 'ERR_MIC_START',
        title: 'Erro ao iniciar captação de microfone',
        cause: err?.message || 'Dispositivo de áudio indisponível ou bloqueado.',
        consequence: 'A escuta de voz não pôde ser iniciada.',
        action: 'startListening',
      });
      terminateAudio();
      onErrorRef.current?.('Erro ao acessar o microfone.');
    }
  }, [startVoskStream, startWebSpeechStream, terminateAudio, webSpeechSupported]);

  const stopListening = useCallback(() => {
    isListeningRef.current = false;
    setIsListening(false);
    setAudioLevel(0);
    stopSpeechRecognition();
    setStatus(sharedVoskModel ? 'ready' : 'idle');
  }, [stopSpeechRecognition]);

  useEffect(() => {
    return () => {
      terminateAudio();
    };
  }, [terminateAudio]);

  return {
    isListening,
    isReady: isReady || (webSpeechSupported && engineMode !== 'vosk'),
    status,
    isLoadingModel: status === 'loading',
    audioLevel,
    prosodyMetrics,
    startListening,
    stopListening,
    nextVerse,
    resetRecognizer,
    terminateAudio,
    loadVoskModel,
    availableMics,
    selectedMicId,
    setSelectedMicId,
    engineMode,
    setEngineMode,
    activeEngine,
    webSpeechSupported,
  };
}
