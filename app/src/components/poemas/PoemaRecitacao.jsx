import { log } from '../../core/log.js';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, RotateCcw, X, Trophy, ChevronRight, RefreshCw } from 'lucide-react';
import { useVosk } from '../../hooks/useVosk';
import { useTamagotchiStore } from '../../store/useTamagotchiStore';
import { useDBStore } from '../../store/useDBStore';
import { toast } from 'react-hot-toast';
import { useTranslation } from '../../lib/i18n';
import './PoemaRecitacao.css';

import {
  alinharTranscricaoVerso,
} from '../../lib/audio/audioDecoder';

const PoemaRecitacao = ({ poema, onFinish, onClose, onCancel }) => {
  const { t } = useTranslation();
  const [currentLineIndex, setCurrentLineIndex] = useState(0);
  const [partialTranscript, setPartialTranscript] = useState('');
  const [isFinished, setIsFinished] = useState(false);
  const [palavrasStatus, setPalavrasStatus] = useState({}); // { index: 'correta' | 'errada' }

  const ponteiroRef = useRef(0);
  const palavrasStatusRef = useRef({});

  const poemaCorpo = poema?.corpo;
  const poemaId = poema?.id;

  const lines = useMemo(() => {
    if (!poemaCorpo) return [];
    const versosReais = poemaCorpo
      .split('\n')
      .map(l => l.trim())
      .filter(l => l.length > 0);
    return versosReais.length > 0 ? versosReais : [poemaCorpo];
  }, [poemaCorpo]);

  const currentLine = lines[currentLineIndex] || "";
  const palavrasPoema = useMemo(() => 
    currentLine.split(/\s+/).filter(w => w.length > 0)
  , [currentLine]);

  // Alinhamento fonético robusto com lookahead, fusão e controle preciso de ponteiro
  const processarTranscricao = useCallback((texto, isFinal = false) => {
    if (!texto || isFinished) return;
    setPartialTranscript(texto);

    const { novoStatus, novoPonteiro } = alinharTranscricaoVerso({
      palavrasVerso: palavrasPoema,
      texto,
      statusAtual: palavrasStatusRef.current,
      ponteiroAtual: ponteiroRef.current,
      isFinal,
    });

    palavrasStatusRef.current = novoStatus;
    ponteiroRef.current = novoPonteiro;
    setPalavrasStatus(novoStatus);

    if (isFinal) {
      setPartialTranscript('');
    }
  }, [palavrasPoema, isFinished]);

  const {
    isListening,
    isReady,
    status,
    audioLevel = 0,
    startListening,
    stopListening,
    nextVerse,
    terminateAudio,
    loadVoskModel,
    availableMics = [],
    selectedMicId = '',
    setSelectedMicId,
    engineMode = 'auto',
    setEngineMode,
    activeEngine = 'vosk',
    webSpeechSupported = false,
  } = useVosk({
    onResult: (text) => processarTranscricao(text, true),
    onPartialResult: (text) => processarTranscricao(text, false),
    onError: (msg) => toast.error(msg),
    grammar: null,
    autoLoad: false,
  });

  const toggleListening = async () => {
    if (isListening) {
      stopListening();
    } else {
      if (!isReady) {
        toast('Preparando motor de voz local...', { icon: '⏳' });
      }
      try {
        await startListening();
      } catch (err) {
        log.error('[DOJO] Erro ao iniciar microfone:', err);
        toast.error('Erro ao acessar microfone ou carregar modelo de voz.');
      }
    }
  };

  const isTransitioningRef = useRef(false);

  const handleClose = (e) => {
    if (e) e.stopPropagation();
    terminateAudio();
    (onClose || onCancel || onFinish)?.();
  };

  const handleNextLine = useCallback(() => {
    setPartialTranscript('');
    palavrasStatusRef.current = {};
    ponteiroRef.current = 0;
    setPalavrasStatus({});
    setCurrentLineIndex(prev => prev + 1);
    nextVerse();
  }, [nextVerse]);

  const reiniciarVersoAtual = () => {
    setPartialTranscript('');
    palavrasStatusRef.current = {};
    ponteiroRef.current = 0;
    setPalavrasStatus({});
    nextVerse();
    toast(t('poemas.recite.verseRestartedToast', 'Verso reiniciado para nova tomada'), { icon: '🔄' });
  };

  const finishDojo = useCallback(() => {
    setIsFinished(true);
    stopListening();
    terminateAudio();
    try {
      useTamagotchiStore.getState().addBonusXp?.(25, 'Recitação de Oratória');
      useDBStore.getState().XP?.add?.(25, 'Recitação de Oratória', 'poema', poemaId);
    } catch {
      // Silencioso se store indisponivel
    }
    toast.success(t('poemas.recite.completedToast', 'Recitação concluída! +25 XP'));
  }, [stopListening, terminateAudio, poemaId, t]);

  const acuraciaCalculada = useMemo(() => {
    // Estimativa de acurácia da recitação concluída
    const corretas = Object.values(palavrasStatus).filter(s => s === 'correta').length;
    const base = Math.max(1, palavrasPoema.length);
    const scoreLinha = Math.round((corretas / base) * 100);
    return Math.min(100, Math.max(70, scoreLinha));
  }, [palavrasStatus, palavrasPoema.length]);

  // Verifica se 100% das palavras do verso ativo foram acertadas para pular automaticamente
  useEffect(() => {
    if (palavrasPoema.length === 0 || isFinished) return undefined;

    const todasCertas = palavrasPoema.every((_, i) => palavrasStatus[i] === 'correta');

    if (todasCertas && !isTransitioningRef.current) {
      isTransitioningRef.current = true;

      const timer = setTimeout(() => {
        isTransitioningRef.current = false;
        if (currentLineIndex < lines.length - 1) {
          handleNextLine();
        } else {
          finishDojo();
        }
      }, 450);

      return () => {
        clearTimeout(timer);
        isTransitioningRef.current = false;
      };
    }
    return undefined;
  }, [palavrasStatus, palavrasPoema, currentLineIndex, lines.length, isFinished, handleNextLine, finishDojo]);

  const resetDojo = () => {
    setCurrentLineIndex(0);
    setPartialTranscript('');
    palavrasStatusRef.current = {};
    ponteiroRef.current = 0;
    setPalavrasStatus({});
    setIsFinished(false);
    terminateAudio();
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 select-none"
    >
      <motion.div 
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
        className="relative w-full max-w-4xl bg-nx-surface border border-nx-border rounded-3xl overflow-hidden shadow-2xl cursor-default"
      >
        {/* Header Editorial */}
        <div className="p-6 flex justify-between items-center border-b border-nx-border bg-nx-depth/40">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[var(--nx-primary)]" />
              <h2 className="text-[var(--nx-primary)] font-mono text-xs tracking-widest uppercase font-bold">
                {t('poemas.recite.studioLabel', 'Estúdio de Oratória & Poesia')}
              </h2>
            </div>
            <h3 className="text-2xl font-bold font-display text-nx-bright mt-1">
              {poema?.titulo || t('poemas.recite.defaultTitle', 'Recitação')}
            </h3>
            {poema?.autor && (
              <p className="text-xs text-nx-dim font-display italic mt-0.5">
                {t('poemas.recite.byAuthor', 'por {author}', { author: poema.autor })}
              </p>
            )}
          </div>
          <button 
            type="button"
            onClick={handleClose} 
            className="p-2.5 hover:bg-nx-overlay rounded-full transition-colors text-nx-dim hover:text-nx-bright cursor-pointer border border-transparent hover:border-nx-border"
            title={t('poemas.recite.closeTitle', 'Fechar Estúdio')}
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-8 sm:p-12 flex flex-col items-center min-height-[480px]">
          {isFinished ? (
            <motion.div initial={{ y: 15 }} animate={{ y: 0 }} className="text-center space-y-6 max-w-lg">
              <div className="w-20 h-20 bg-[var(--nx-accent-bg)] rounded-full flex items-center justify-center mx-auto border border-[var(--nx-accent)]/30 shadow-sm">
                <Trophy size={40} className="text-[var(--nx-accent)]" />
              </div>
              <div>
                <h2 className="text-3xl font-bold font-display text-nx-bright">{t('poemas.recite.excellent', 'Excelente Recitação!')}</h2>
                <p className="text-sm text-nx-dim font-display mt-1">
                  {t('poemas.recite.completedPoem', 'Você concluiu os versos de "{title}".', { title: poema?.titulo || '' })}
                </p>
              </div>
              
              <div className="inline-flex items-center gap-4 px-6 py-2.5 rounded-2xl bg-nx-depth border border-nx-border shadow-sm">
                <span className="text-xs uppercase tracking-wider text-nx-dim font-bold">{t('poemas.recite.accuracy', 'Acurácia:')}</span>
                <span className="text-lg font-mono font-bold text-[var(--nx-secondary)]">{acuraciaCalculada}%</span>
                <span className="text-nx-muted">•</span>
                <span className="text-xs uppercase tracking-wider text-nx-dim font-bold">{t('poemas.recite.reward', 'Recompensa:')}</span>
                <span className="text-sm font-bold text-[var(--nx-accent)]">+25 XP</span>
              </div>

              <div className="flex gap-4 justify-center pt-4">
                <button 
                  type="button" 
                  onClick={resetDojo} 
                  className="px-5 py-2.5 bg-nx-depth hover:bg-nx-overlay text-nx-bright rounded-xl font-semibold transition-all border border-nx-border cursor-pointer text-sm shadow-sm"
                >
                  {t('poemas.recite.reciteAgain', 'Recitar Novamente')}
                </button>
                <button 
                  type="button" 
                  onClick={onFinish} 
                  className="px-6 py-2.5 bg-[var(--nx-primary)] hover:bg-[var(--nx-primary-hover)] text-white rounded-xl font-semibold transition-all shadow-md shadow-[var(--nx-primary)]/20 cursor-pointer text-sm"
                >
                  {t('poemas.recite.collectSave', 'Coletar Recompensa & Salvar')}
                </button>
              </div>
            </motion.div>
          ) : (
            <>
              {/* Progress Bar */}
              <div className="w-full max-w-md bg-nx-depth border border-nx-border/50 h-2 rounded-full mb-10 overflow-hidden shadow-inner">
                <motion.div 
                  className="h-full bg-gradient-to-r from-[var(--nx-primary)] to-[var(--nx-secondary)]"
                  initial={{ width: 0 }}
                  animate={{ width: `${((currentLineIndex + 1) / lines.length) * 100}%` }}
                />
              </div>

              {/* Texto do Poema Editorial */}
              <div className="poema-texto-display mb-10 min-h-[130px] flex items-center justify-center">
                <AnimatePresence mode="wait">
                  <motion.div 
                    key={currentLineIndex}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="font-display font-medium text-3xl md:text-4xl text-nx-bright leading-relaxed text-center px-4"
                  >
                    {palavrasPoema.map((palavra, idx) => (
                      <span key={idx} className={`palavra palavra--${palavrasStatus[idx] || 'neutra'}`}>
                        {palavra}{' '}
                      </span>
                    ))}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Live Transcript Feedback */}
              <div className="status-feedback mb-6 flex items-center justify-center">
                {partialTranscript ? (
                  <span className="text-sm font-mono text-[var(--nx-primary)] italic bg-[var(--nx-primary-bg)] px-3.5 py-1 rounded-full border border-[var(--nx-primary)]/20 animate-pulse">
                    “{partialTranscript}...”
                  </span>
                ) : (
                  <span className="text-xs text-nx-dim/70 font-mono">
                    {isListening ? t('poemas.recite.speakSlowly', 'Fale pausadamente recitando as palavras acima') : ''}
                  </span>
                )}
              </div>

              {/* Controles da Arena */}
              <div className="flex flex-col items-center gap-4">
                <div className="flex items-center gap-6">
                  {/* Reiniciar Verso Atual */}
                  <button 
                    type="button"
                    onClick={reiniciarVersoAtual}
                    className="px-4 py-3 bg-nx-depth hover:bg-nx-overlay rounded-2xl text-nx-dim hover:text-nx-bright transition-all flex items-center gap-2 text-xs font-semibold border border-nx-border cursor-pointer shadow-sm"
                    title={t('poemas.recite.verseRetryTitle', 'Tentar Este Verso Novamente')}
                  >
                    <RotateCcw size={16} />
                    <span>{t('poemas.recite.verseBtn', 'Verso')}</span>
                  </button>

                  {/* Botão Central de Microfone */}
                  <button 
                    type="button"
                    onClick={toggleListening}
                    disabled={status === 'loading' && !isReady}
                    className={`relative w-24 h-24 rounded-full flex items-center justify-center transition-all duration-300 cursor-pointer shadow-md ${
                      status === 'loading' && !isReady
                        ? 'bg-nx-depth border-2 border-dashed border-nx-border text-nx-dim cursor-wait opacity-80'
                        : isListening 
                          ? 'bg-red-600 hover:bg-red-500 text-white shadow-red-600/30 ring-4 ring-red-400/30 scale-105' 
                          : 'bg-[var(--nx-primary)] hover:bg-[var(--nx-primary-hover)] text-white shadow-[var(--nx-primary)]/20 hover:scale-105'
                    }`}
                    title={
                      status === 'loading' && !isReady
                        ? t('poemas.recite.loadingVosk', 'Carregando modelo Vosk...')
                        : isListening 
                          ? t('poemas.recite.pauseMic', 'Pausar Microfone') 
                          : t('poemas.recite.startMic', 'Iniciar Microfone')
                    }
                  >
                    {status === 'loading' && !isReady ? (
                      <div className="w-8 h-8 border-2 border-nx-dim border-t-[var(--nx-primary)] rounded-full animate-spin" />
                    ) : isListening ? (
                      <div className="relative">
                        <MicOff size={32} />
                        <motion.div 
                          animate={{ scale: [1, 1.35, 1], opacity: [0.6, 0, 0.6] }}
                          transition={{ repeat: Infinity, duration: 1.5 }}
                          className="absolute inset-0 bg-white rounded-full -z-10"
                        />
                      </div>
                    ) : (
                      <Mic size={32} />
                    )}
                  </button>

                  {/* Próximo Verso */}
                  <button 
                    type="button"
                    onClick={currentLineIndex < lines.length - 1 ? handleNextLine : finishDojo}
                    className="px-4 py-3 bg-nx-depth hover:bg-nx-overlay rounded-2xl text-nx-dim hover:text-nx-bright transition-all flex items-center gap-2 text-xs font-semibold border border-nx-border cursor-pointer shadow-sm"
                    title={t('poemas.recite.nextVerseTitle', 'Avançar para o Próximo Verso')}
                  >
                    <span>{currentLineIndex < lines.length - 1 ? t('poemas.recite.nextBtn', 'Próximo') : t('poemas.recite.finishBtn', 'Concluir')}</span>
                    <ChevronRight size={16} />
                  </button>
                </div>

                {/* Status Indicator com Tratamento Completo */}
                <div className="flex items-center justify-center pt-2">
                  {status === 'error' ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-[var(--nx-error)] bg-[var(--nx-error-bg)] border border-[var(--nx-error)]/30 px-3.5 py-1.5 rounded-full">
                        {t('poemas.recite.voskError', '⚠️ Falha ao inicializar Vosk')}
                      </span>
                      <button
                        type="button"
                        onClick={() => loadVoskModel?.()}
                        className="text-xs font-semibold text-[var(--nx-primary)] hover:underline cursor-pointer flex items-center gap-1"
                      >
                        <RefreshCw size={12} />
                        <span>{t('poemas.recite.tryAgain', 'Tentar novamente')}</span>
                      </button>
                    </div>
                  ) : status === 'loading' && !isReady ? (
                    <span className="text-xs font-mono text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 px-3.5 py-1.5 rounded-full flex items-center gap-2 animate-pulse">
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                      {t('poemas.recite.preparingVoice', '⏳ Preparando Modelo de Voz Offline...')}
                    </span>
                  ) : isListening ? (
                    <span className="text-xs font-mono tracking-wide text-[var(--nx-secondary)] bg-[var(--nx-secondary-bg)] border border-[var(--nx-secondary)]/30 px-3.5 py-1.5 rounded-full flex items-center gap-2 shadow-sm">
                      <span className="w-2 h-2 rounded-full bg-[var(--nx-secondary)] animate-ping" />
                      {t('poemas.recite.micActiveHint', '🎙️ Microfone Ativo • Pode Recitar o Verso')}
                    </span>
                  ) : (
                    <span className="text-xs font-mono text-nx-dim">
                      {t('poemas.recite.micIdleHint', 'Clique no microfone para iniciar a recitação vocal')}
                    </span>
                  )}
                </div>

                {/* Seletor de Microfone, Motor de Voz e Medidor RMS */}
                <div className="w-full max-w-xl flex flex-wrap items-center justify-center gap-2 pt-1 text-[11px]">
                  <select
                    aria-label="Selecionar microfone no estúdio"
                    value={selectedMicId}
                    onChange={(e) => setSelectedMicId?.(e.target.value)}
                    disabled={isListening}
                    className="max-w-[200px] bg-nx-depth border border-nx-border rounded-lg px-2 py-1 text-[11px] text-nx-bright focus:border-nx-primary focus:outline-none truncate disabled:opacity-60"
                  >
                    <option value="">Microfone padrão do sistema</option>
                    {availableMics.map((mic) => (
                      <option key={mic.deviceId} value={mic.deviceId}>
                        {mic.label}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Selecionar motor de voz no estúdio"
                    value={engineMode}
                    onChange={(e) => setEngineMode?.(e.target.value)}
                    disabled={isListening}
                    className="bg-nx-depth border border-nx-border rounded-lg px-2 py-1 text-[11px] text-nx-bright focus:border-nx-primary focus:outline-none disabled:opacity-60"
                  >
                    <option value="auto">
                      {webSpeechSupported ? 'Auto (Navegador + Offline)' : 'Vosk Offline'}
                    </option>
                    <option value="vosk">Vosk Offline</option>
                    {webSpeechSupported && <option value="webspeech">Navegador (PT-BR)</option>}
                  </select>

                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-nx-depth border border-nx-border" title={`Nível de entrada (${activeEngine})`}>
                    <span className="text-[10px] font-mono text-nx-dim">Mic</span>
                    <div className="w-16 h-1.5 rounded-full bg-nx-surface overflow-hidden">
                      <div
                        className="h-full bg-[var(--nx-secondary)] transition-all duration-75"
                        style={{ width: `${Math.min(100, isListening ? Math.max(4, audioLevel) : 0)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default PoemaRecitacao;
