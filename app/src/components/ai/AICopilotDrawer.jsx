/**
 * @module AICopilotDrawer
 * @description Copiloto Neural Global (Slide-over Drawer) do NexoMente:
 * - Acessível em qualquer tela via TopBar ou atalho Ctrl+J / Cmd+J
 * - Detecta contexto automático (nota ativa, nó do grafo, resumo do dia)
 * - Inferência privada com Gemma 4 Local / embeddedService
 * - Conversação por Áudio Bidirecional: Reconhecimento de Voz Offline (Vosk) + Síntese de Voz (TTS pt-BR)
 */
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import PropTypes from 'prop-types';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  X,
  Send,
  Loader2,
  Maximize2,
  Bot,
  Trash2,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Clock,
  Sliders,
  GraduationCap,
  Play,
  Square,
  Paperclip,
  FileText,
  FilePlus,
  ArrowDownToLine,
  Map,
  Check,
  History,
  Plus,
  Search,
} from 'lucide-react';
import { useNotes } from '../../hooks/useNotes';
import { useUIStore } from '../../store/useUIStore';
import { useFlashcards } from '../../hooks/useFlashcards';
import { useVosk } from '../../hooks/useVosk';
import { normalizarTranscricaoCopiloto } from '../../lib/audio/audioDecoder';
import { neuralTTS, NEURAL_VOICES, VOICE_ALIAS_MAP } from '../../lib/audio/neuralTTS';
import * as aiProvider from '../../lib/ai/aiProvider';
import { SOCRATIC_SYSTEM_PROMPT, getGenerateMapAndPracticePrompt } from '../../lib/ai/socraticPrompts';
import CopilotMessageContent from './CopilotMessageContent';
import AnimatedCopilotText from './AnimatedCopilotText';
import AIMemoryIndicator from './AIMemoryIndicator';
import CopilotReasoning from './CopilotReasoning';
import CopilotSources from './CopilotSources';
import AIOnboardingCard from './AIOnboardingCard';
import { shouldShowAIOnboarding } from '../../lib/ai/aiDiagnostics';
import { computeContextBreakdown, extractThinkBlock, buildSourcesFromNotes } from '../../lib/ai/copilotInsights';
import toast from 'react-hot-toast';
import { useTranslation } from '../../lib/i18n';
import {
  loadThreads,
  saveThreads,
  createThread,
  upsertThread,
  deleteThread,
  filterThreads,
  compactMessagesForContext,
  formatThreadAsMarkdown,
} from '../../lib/ai/copilotThreads';

const MAX_CHARS = aiProvider.MAX_COPILOT_CHARS || 1500;
export const MAX_CHAIN_BUBBLES = 5;

/**
 * Retorna todas as mensagens vinculadas ao mesmo groupId, ordenadas por partIndex.
 */
export function getLinkedGroupMessages(messageId, messages = []) {
  const target = messages.find((m) => m.id === messageId);
  if (!target) return [];
  if (!target.groupId) return [target];
  return messages
    .filter((m) => m.groupId === target.groupId)
    .sort((a, b) => (a.partIndex || 1) - (b.partIndex || 1));
}

/**
 * Concatena o texto de todos os balões vinculados da mesma resposta em ordem (1 -> N).
 */
export function getLinkedGroupText(messageId, messages = []) {
  const group = getLinkedGroupMessages(messageId, messages);
  return group
    .map((m) => (m.text || '').trim())
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Extrai o conteúdo residual após o corte de enforceCharLimit quando o texto bruto excedeu o limite.
 */
function extractRemainingText(fullText = '', headText = '') {
  const full = (fullText || '').trim();
  const head = (headText || '').trim();
  if (!full || full.length <= head.length) return '';
  if (full.startsWith(head)) {
    return full.slice(head.length).replace(/^[.,;:\s]+/, '').trim();
  }
  const probe = head.slice(-40).replace(/\.$/, '').trim();
  if (probe) {
    const searchFrom = Math.max(0, head.length - 80);
    const idx = full.indexOf(probe, searchFrom);
    if (idx !== -1) {
      return full.slice(idx + probe.length).replace(/^[.,;:\s]+/, '').trim();
    }
  }
  return full.slice(head.length).trim();
}

/**
 * Extrator flexível e resiliente de proposições FSRS em blocos markdown ```flashcard
 */
export const extractFlashcardBlocks = (text) => {
  if (!text || typeof text !== 'string') return [];
  const regex = /```flashcard\s*[\r\n]+([\s\S]*?)```/gi;
  const cards = [];
  let match;

  while ((match = regex.exec(text)) !== null) {
    const blockContent = match[1];
    const frenteMatch = blockContent.match(/(?:Frente|Front):\s*([^\r\n]+(?:\r?\n(?!(?:Verso|Back):)[^\r\n]+)*)/i);
    const versoMatch = blockContent.match(/(?:Verso|Back):\s*([\s\S]+)$/i);

    if (frenteMatch && versoMatch) {
      const frente = frenteMatch[1].trim();
      const verso = versoMatch[1].trim();
      if (frente && verso) {
        cards.push({ frente, verso });
      }
    }
  }
  return cards;
};

export default function AICopilotDrawer({ isOpen, onClose, onExpandFullScreen, initialDetail = null }) {
  const { t, locale } = useTranslation();
  const { create: createFlashcard } = useFlashcards();
  const processedCardHashesRef = useRef(new Set());
  const [threads, setThreads] = useState(() => loadThreads());
  const [activeThreadId, setActiveThreadId] = useState(() => {
    const initial = loadThreads();
    if (initial.length > 0) return initial[0].id;
    const savedMode = localStorage.getItem('nexomente_copilot_mode') || 'assistant';
    return createThread({ mode: savedMode }).id;
  });
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);
  const [threadSearch, setThreadSearch] = useState('');
  const [copilotMode, setCopilotMode] = useState(() => {
    const initial = loadThreads();
    if (initial.length > 0) return initial[0].mode || 'assistant';
    return localStorage.getItem('nexomente_copilot_mode') || 'assistant';
  });
  const [messages, setMessages] = useState(() => {
    const initial = loadThreads();
    if (initial.length > 0 && Array.isArray(initial[0].messages) && initial[0].messages.length > 0) {
      return initial[0].messages;
    }
    const savedMode = localStorage.getItem('nexomente_copilot_mode') || 'assistant';
    return [
      {
        id: 'init-1',
        role: 'assistant',
        text:
          savedMode === 'socratic'
            ? t('copilot.welcomeSocratic', 'Olá! Sou seu Tutor Socrático. Qual conceito ou tema você gostaria de explorar e dominar passo a passo hoje?')
            : t('copilot.welcomeAssistant', 'Olá! Sou seu Copiloto Neural local. Como posso ajudar com seus estudos ou notas hoje?'),
        responseTimeMs: 42,
      },
    ];
  });
  const [input, setInput] = useState(() => {
    if (initialDetail?.initialPrompt) return initialDetail.initialPrompt;
    if (initialDetail?.selectedSnippet) {
      return `Explique e analise este trecho da nota: "${initialDetail.selectedSnippet.slice(0, 120)}..."`;
    }
    return '';
  });
  const [loading, setLoading] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [partialVoice, setPartialVoice] = useState('');
  const [speakingMessageId, setSpeakingMessageId] = useState(null);
  const [continuingGroupId, setContinuingGroupId] = useState(null);
  const continuationAbortRef = useRef(false);
  const [activeProvider, setActiveProviderState] = useState(() => aiProvider.getActiveProvider());
  const [aiOnboardingDismissed, setAiOnboardingDismissed] = useState(
    () => typeof localStorage !== 'undefined' && localStorage.getItem('nexomente_ai_onboarding_done') === 'true'
  );
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);

  const openAdvancedSettings = useUIStore((s) => s.openAdvancedSettings);
  const setActiveTab = useUIStore((s) => s.setActiveTab);
  const showAIOnboardingCard = useMemo(() => {
    if (aiOnboardingDismissed) return false;
    const hasKey = Boolean(localStorage.getItem('nexomente_ai_http_api_key'));
    const hasPath = Boolean(localStorage.getItem('nexomente_embedded_path'));
    const providerStatus = activeProvider === 'http' && hasKey ? 'online' : 'offline';
    return shouldShowAIOnboarding({
      status: providerStatus,
      hasApiKey: hasKey,
      hasEmbeddedPath: hasPath,
    });
  }, [aiOnboardingDismissed, activeProvider]);

  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setActiveProviderState(aiProvider.getActiveProvider());
    } else {
      setPartialVoice('');
    }
  }

  const modelBadgeLabel = useMemo(() => {
    if (activeProvider === 'http') {
      const httpUrl = (localStorage.getItem('nexomente_ai_http_url') || '').toLowerCase();
      const httpModel = localStorage.getItem('nexomente_ai_http_model') || 'gemini-2.5-flash';
      if (httpUrl.includes('googleapis') || httpModel.includes('gemini')) {
        return `Gemini (${httpModel.replace(/^models\//, '')})`;
      }
      if (httpUrl.includes('groq')) {
        return `Groq (${httpModel})`;
      }
      if (httpUrl.includes('openrouter')) {
        return `OpenRouter (${httpModel.split('/').pop()})`;
      }
      return httpModel || 'Nuvem (HTTP)';
    }
    return copilotMode === 'socratic' ? 'LearnHarness (Local)' : 'Gemma 4 (Local)';
  }, [activeProvider, copilotMode]);

  const messagesRef = useRef(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const handleModeChange = (newMode) => {
    if (newMode === copilotMode) return;
    setCopilotMode(newMode);
    localStorage.setItem('nexomente_copilot_mode', newMode);
    toast(
      newMode === 'socratic'
        ? t('copilot.socraticToast', '🎓 Modo Tutor Socrático ativado: aprendizado guiado por dedução')
        : 'Modo Assistente ativado: respostas diretas e suporte geral',
      { icon: newMode === 'socratic' ? '🎓' : '🤖' }
    );
  };

  // Preferências de áudio persistidas
  const [ttsEnabled, setTtsEnabled] = useState(
    () => localStorage.getItem('nexomente_copilot_tts') !== 'false'
  );
  const [autoSendVoice, setAutoSendVoice] = useState(
    () => localStorage.getItem('nexomente_copilot_voice_autosend') === 'true'
  );
  const [selectedVoice, setSelectedVoice] = useState(() => {
    const saved = localStorage.getItem('nexomente_copilot_voice');
    if (!saved) return 'pt-BR-FranciscaNeural';
    const resolved = VOICE_ALIAS_MAP[saved] || saved;
    const exists = NEURAL_VOICES.some((v) => v.id === resolved);
    return exists ? resolved : 'pt-BR-FranciscaNeural';
  });
  const [speechRate, setSpeechRate] = useState(
    () => parseFloat(localStorage.getItem('nexomente_copilot_voice_speed') || '1.05')
  );
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);

  // Sincroniza estado de reprodução do motor de áudio neural
  useEffect(() => {
    return neuralTTS.subscribe((state) => {
      setSpeakingMessageId(state?.isPlaying ? state.messageId : null);
    });
  }, []);

  const bottomRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const inputRef = useRef(null);
  const handleSendRef = useRef(null);

  const { notas, create: createNote, update: updateNote } = useNotes();
  const { activeTab, pendingNoteAction, chatResponseAnimation } = useUIStore();

  // Estados de Anexo de Notas e Contexto Inteligente
  const [attachedNotes, setAttachedNotes] = useState(() => {
    if (!initialDetail?.note?.id) return [];
    const cleanContent = (initialDetail.note.conteudo || '').replace(/<[^>]*>/g, '').trim();
    return [{
      id: initialDetail.note.id,
      titulo: initialDetail.note.titulo || 'Nota sem título',
      conteudo: cleanContent,
    }];
  });
  const [selectedSnippet, setSelectedSnippet] = useState(() => initialDetail?.selectedSnippet || '');
  const [showClipMenu, setShowClipMenu] = useState(false);
  const [clipSearch, setClipSearch] = useState('');
  const [mentionQuery, setMentionQuery] = useState(null);

  const addAttachedNote = useCallback((nota) => {
    if (!nota || !nota.id) return;
    setAttachedNotes((prev) => {
      if (prev.some((n) => n.id === nota.id)) return prev;
      const cleanContent = (nota.conteudo || '').replace(/<[^>]*>/g, '').trim();
      return [...prev, { id: nota.id, titulo: nota.titulo || 'Nota sem título', conteudo: cleanContent }];
    });
    toast.success(t('copilot.noteAttachedToast', 'Nota "{title}" vinculada ao Copiloto!', { title: nota.titulo || t('copilot.defaultNoteTitle', 'Nota') }), { icon: '📎' });
  }, [t]);

  const removeAttachedNote = useCallback((id) => {
    setAttachedNotes((prev) => prev.filter((n) => n.id !== id));
  }, []);

  // Escuta evento global toggle-copilot para vincular nota ou trecho selecionado
  useEffect(() => {
    const handleCopilotEvent = (e) => {
      const detail = e?.detail;
      if (!detail) return;
      if (detail.note) {
        addAttachedNote(detail.note);
      }
      if (detail.selectedSnippet) {
        setSelectedSnippet(detail.selectedSnippet);
        setInput((prev) => prev ? prev : `Explique e analise este trecho da nota: "${detail.selectedSnippet.slice(0, 120)}..."`);
      }
      if (detail.initialPrompt) {
        setInput(detail.initialPrompt);
      }
    };

    window.addEventListener('toggle-copilot', handleCopilotEvent);
    return () => window.removeEventListener('toggle-copilot', handleCopilotEvent);
  }, [addAttachedNote]);

  // Contexto dinâmico enriquecido e adaptativo (Nuvem Integral vs. Local Compacto)
  const isOnline = activeProvider === 'http';

  const buildEnrichedContext = useCallback(() => {
    const lines = [];

    // 1. Notas anexadas explicitamente
    if (attachedNotes.length > 0) {
      lines.push('=== NOTAS VINCULADAS COMO CONTEXTO ===');
      attachedNotes.forEach((nota, idx) => {
        const cleanContent = (nota.conteudo || '').replace(/<[^>]*>/g, '').trim();
        if (isOnline) {
          // Nuvem: envia o conteúdo completo
          lines.push(`[Nota ${idx + 1}: "${nota.titulo}"]\n${cleanContent}\n`);
        } else {
          // Local (Gemma 4): janela protegida (~800 chars por nota)
          const excerpt = cleanContent.length > 800 ? `${cleanContent.slice(0, 800)}... [continua]` : cleanContent;
          lines.push(`[Nota ${idx + 1}: "${nota.titulo}" (Extrato Compacto)]\n${excerpt}\n`);
        }
      });
    }

    // 2. Trecho selecionado no editor
    if (selectedSnippet) {
      lines.push(`=== TRECHO SELECIONADO NA NOTA ATIVA ===\n"${selectedSnippet}"\n`);
    }

    // 3. Fallback: nota ativa da tela se nada estiver anexado manualmente
    if (attachedNotes.length === 0 && !selectedSnippet) {
      if (activeTab === 'notes' && pendingNoteAction?.noteId) {
        const nota = notas.find((n) => n.id === pendingNoteAction.noteId);
        if (nota) {
          const clean = (nota.conteudo || '').replace(/<[^>]*>/g, '').trim();
          const limit = isOnline ? 2500 : 500;
          lines.push(`[Nota Ativa Aberta: "${nota.titulo}"]\n${clean.slice(0, limit)}`);
        }
      } else {
        lines.push(`Tela ativa: ${activeTab}. Total de notas no Vault: ${notas.length}.`);
      }
    }

    return lines.join('\n');
  }, [isOnline, attachedNotes, selectedSnippet, activeTab, pendingNoteAction, notas]);

  // Contexto legado simplificado para compatibilidade
  const getContextSnippet = buildEnrichedContext;

  // Síntese de Voz Neural em Português de Alta Fidelidade
  const speakText = useCallback(
    (texto, msgId) => {
      neuralTTS.speak(texto, {
        messageId: msgId,
        voice: selectedVoice,
        rate: speechRate,
      });
    },
    [selectedVoice, speechRate]
  );

  const stopSpeaking = useCallback(() => {
    neuralTTS.stop();
  }, []);

  // Cronômetro em tempo real durante a geração da resposta
  useEffect(() => {
    if (!loading) return;
    const start = performance.now();
    const interval = setInterval(() => {
      setElapsedMs(Math.round(performance.now() - start));
    }, 100);
    return () => {
      clearInterval(interval);
      setElapsedMs(0);
    };
  }, [loading]);

  const executeSend = useCallback(
    async (textoParaEnviar) => {
      const texto = (textoParaEnviar || input).trim();
      if (!texto || loading) return;

      stopSpeaking();
      const userMsg = { id: `u-${Date.now()}`, role: 'user', text: texto };
      const assistantMsgId = `a-${Date.now()}`;
      let streamedAccumulator = '';

      setMessages((prev) => [
        ...prev,
        userMsg,
        {
          id: assistantMsgId,
          role: 'assistant',
          text: '',
          isStreaming: true,
          animate: true,
          groupId: assistantMsgId,
          partIndex: 1,
        },
      ]);
      setInput('');
      setPartialVoice('');
      setLoading(true);
      const t0 = performance.now();

      const onToken = (chunk) => {
        if (!chunk) return;
        streamedAccumulator += chunk;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, text: streamedAccumulator }
              : m
          )
        );
      };

      try {
        const context = getContextSnippet();
        const { summary: compactedSummary, recentMessages } = compactMessagesForContext(
          messagesRef.current || messages
        );
        const enrichedContext = compactedSummary
          ? `[Resumo dos turnos anteriores]\n${compactedSummary}\n\n${context}`
          : context;
        let resposta = '';
        let durationMs = 0;

        let rawResult = null;
        if (copilotMode === 'socratic') {
          // Modo Tutor Socrático Adaptativo: Injeta SOCRATIC_SYSTEM_PROMPT e histórico compactado
          const systemMsg = {
            role: 'system',
            content: `${SOCRATIC_SYSTEM_PROMPT}\n\n[Contexto do Vault e Notas]: ${enrichedContext}`,
          };
          const priorHistory = recentMessages
            .filter((m) => m.role === 'user' || m.role === 'assistant')
            .map((m) => ({
              role: m.role,
              content: m.text,
            }));

          const chatMessages = [systemMsg, ...priorHistory, { role: 'user', content: texto }];
          rawResult = await aiProvider.chat(chatMessages, { withMetrics: true, onToken });
          if (rawResult && (rawResult.response || rawResult.content || rawResult.success || streamedAccumulator.trim())) {
            resposta = rawResult.response || rawResult.content || streamedAccumulator.trim() || '';
            durationMs = rawResult.durationMs;
          } else {
            throw new Error(rawResult?.error || 'Erro na resposta do Tutor Socrático');
          }
        } else if (aiProvider?.askAI) {
          const recentHistoryText =
            recentMessages.length > 0
              ? `\n\n[Turnos recentes]\n${recentMessages
                  .map((m) => `${m.role === 'user' ? 'Usuário' : 'Copiloto'}: ${m.text}`)
                  .join('\n')}`
              : '';
          rawResult = await aiProvider.askAI(texto, `${enrichedContext}${recentHistoryText}`, { withMetrics: true, onToken });
          if (rawResult && typeof rawResult === 'object') {
            resposta = rawResult.text;
            durationMs = rawResult.durationMs;
          } else {
            resposta = String(rawResult || '');
          }
        } else {
          resposta = `Com base no seu Vault local (${notas.length} notas) e no contexto de ${activeTab}, essa conexão fortalece sua rede de estudos.`;
        }

        if (!durationMs) {
          durationMs = Math.round(performance.now() - t0);
        }

        const isFallback = Boolean(rawResult?.isFallback);
        const resolvedModel = isFallback
          ? 'Gemma 4 (Fallback Offline)'
          : (activeProvider === 'http' ? modelBadgeLabel : 'Gemma 4 Local');

        if (isFallback) {
          toast('⚠️ Falha no endpoint externo. Resposta gerada pelo motor local offline (fallback).', {
            icon: '🔄',
            duration: 4500,
          });
        }

        const rawClean =
          resposta && resposta !== 'Sem resposta do modelo.'
            ? resposta
            : streamedAccumulator.trim();
        const { reasoning: thinkReasoning, answer: cleanResposta } = extractThinkBlock(rawClean);

        const rawFull =
          rawResult?.rawFullText ||
          cleanResposta ||
          streamedAccumulator.trim() ||
          '';

        const enforceLimit = aiProvider?.enforceCharLimit || ((s) => s.slice(0, MAX_CHARS));
        const assistantText = enforceLimit(
          cleanResposta || streamedAccumulator.trim() || 'Análise concluída com sucesso pelo motor local.',
          MAX_CHARS
        );

        const isLongCandidate =
          Boolean(rawResult?.wasTruncated) ||
          rawFull.trim().length > MAX_CHARS ||
          assistantText.length >= Math.floor(MAX_CHARS * 0.92);
        const remainingBuffer = isLongCandidate ? extractRemainingText(rawFull, assistantText) : '';

        // Auto-Forja FSRS em background (Proposições -> Flashcards)
        const detectedCards = extractFlashcardBlocks(assistantText);
        let createdCount = 0;
        if (detectedCards.length > 0) {
          const activeNote = (activeTab === 'notes' && pendingNoteAction?.noteId)
            ? notas.find((n) => n.id === pendingNoteAction.noteId)
            : null;
          const activeNoteId = activeNote?.id || null;
          const activeMateriaId = activeNote?.materia_id || activeNote?.materia || null;

          for (const card of detectedCards) {
            const cardFingerprint = `${card.frente.trim()}:::${card.verso.trim()}`;
            if (!processedCardHashesRef.current.has(cardFingerprint)) {
              processedCardHashesRef.current.add(cardFingerprint);
              try {
                if (typeof createFlashcard === 'function') {
                  createFlashcard({
                    frente: card.frente.trim(),
                    verso: card.verso.trim(),
                    materia_id: activeMateriaId || 'Tutor Socrático',
                    nota_id: activeNoteId || null,
                  });
                  createdCount++;
                }
              } catch {
                /* ignore flashcard auto-forge error */
              }
            }
          }

          if (createdCount > 0) {
            toast('💡 Conceito aprendido gravado nos Flashcards FSRS!', {
              icon: '🎓',
              duration: 3500,
            });
          }
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  text: assistantText,
                  isStreaming: false,
                  responseTimeMs: durationMs,
                  isFallback,
                  modelUsed: resolvedModel,
                  groupId: assistantMsgId,
                  partIndex: 1,
                  lengthChoicePending: isLongCandidate,
                  remainingBuffer,
                  originalPrompt: texto,
                  sources: buildSourcesFromNotes(attachedNotes),
                  reasoning: thinkReasoning || undefined,
                }
              : m
          )
        );

        // Reprodução por voz automática caso ativada
        if (ttsEnabled) {
          speakText(assistantText, assistantMsgId);
        }
      } catch {
        const durationMs = Math.round(performance.now() - t0);
        const partialText = streamedAccumulator.trim();
        if (!partialText) {
          toast.error(t('copilot.inferenceError', 'Erro na inferência do Copiloto'));
        }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  text: partialText || t('copilot.warmupFallback', 'O motor neural local está aquecendo. Tente novamente em instantes.'),
                  isStreaming: false,
                  animate: false,
                  responseTimeMs: durationMs,
                  modelUsed: activeProvider === 'http' ? modelBadgeLabel : 'Gemma 4 Local',
                }
              : m
          )
        );
      } finally {
        setLoading(false);
      }
    },
    [input, loading, getContextSnippet, attachedNotes, notas, activeTab, pendingNoteAction, ttsEnabled, speakText, stopSpeaking, copilotMode, messages, createFlashcard, activeProvider, modelBadgeLabel, t]
  );

  useEffect(() => {
    handleSendRef.current = executeSend;
  });

  const handleStopContinuation = useCallback(() => {
    continuationAbortRef.current = true;
    setContinuingGroupId(null);
  }, []);

  const handleChooseResponseLength = useCallback(
    async (msgId, choice) => {
      const currentMsgs = messagesRef.current || messages;
      const rootMsg = currentMsgs.find((m) => m.id === msgId);
      if (!rootMsg) return;

      if (choice === 'short') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msgId
              ? { ...m, lengthChoicePending: false, lengthChoice: 'short', remainingBuffer: '' }
              : m
          )
        );
        return;
      }

      const groupId = rootMsg.groupId || rootMsg.id;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId ? { ...m, lengthChoicePending: false, lengthChoice: 'long' } : m
        )
      );

      continuationAbortRef.current = false;
      setContinuingGroupId(groupId);

      const enforceLimit = aiProvider?.enforceCharLimit || ((s) => s.slice(0, MAX_CHARS));
      let buffer = rootMsg.remainingBuffer || '';
      let lastText = rootMsg.text || '';
      let nextPart = (rootMsg.partIndex || 1) + 1;

      try {
        while (nextPart <= MAX_CHAIN_BUBBLES && !continuationAbortRef.current) {
          const currentPartIndex = nextPart;
          const partMsgId = `a-${Date.now()}-p${currentPartIndex}`;

          if (buffer.trim().length > 40) {
            const chunkText = enforceLimit(buffer, MAX_CHARS);
            const nextBuffer = extractRemainingText(buffer, chunkText);

            setMessages((prev) => [
              ...prev,
              {
                id: partMsgId,
                role: 'assistant',
                text: chunkText,
                isStreaming: false,
                animate: true,
                responseTimeMs: 45,
                modelUsed: rootMsg.modelUsed || 'Gemma 4 Local',
                groupId,
                partIndex: currentPartIndex,
              },
            ]);

            buffer = nextBuffer;
            lastText = chunkText;
            const shouldContinue = buffer.trim().length > 40 || chunkText.length >= Math.floor(MAX_CHARS * 0.92);
            if (!shouldContinue) break;
            nextPart = currentPartIndex + 1;
            continue;
          }

          let partStream = '';
          setMessages((prev) => [
            ...prev,
            {
              id: partMsgId,
              role: 'assistant',
              text: '',
              isStreaming: true,
              animate: true,
              groupId,
              partIndex: currentPartIndex,
            },
          ]);

          const tStart = performance.now();
          const onPartToken = (chunk) => {
            if (!chunk || continuationAbortRef.current) return;
            partStream += chunk;
            setMessages((prev) =>
              prev.map((m) => (m.id === partMsgId ? { ...m, text: partStream } : m))
            );
          };

          const tail = lastText.slice(-220).trim();
          const contPrompt = `Continue a resposta anterior exatamente de onde ela parou, sem repetir o que já foi explicado. Trecho final anterior: "${tail}"`;
          const context = getContextSnippet();

          let contRes = null;
          let contRaw = '';
          let contDuration = 0;

          if (copilotMode === 'socratic') {
            const chatMsgs = [
              { role: 'system', content: `${SOCRATIC_SYSTEM_PROMPT}\n\n[Contexto]: ${context}` },
              { role: 'user', content: rootMsg.originalPrompt || 'Continue' },
              { role: 'assistant', content: lastText },
              { role: 'user', content: contPrompt },
            ];
            contRes = await aiProvider.chat(chatMsgs, { withMetrics: true, onToken: onPartToken });
            contRaw = contRes?.rawFullText || contRes?.response || contRes?.content || partStream.trim();
            contDuration = contRes?.durationMs || Math.round(performance.now() - tStart);
          } else if (aiProvider?.askAI) {
            contRes = await aiProvider.askAI(contPrompt, context, { withMetrics: true, onToken: onPartToken });
            contRaw = contRes?.rawFullText || contRes?.text || partStream.trim();
            contDuration = contRes?.durationMs || Math.round(performance.now() - tStart);
          }

          const finalPartText = enforceLimit(contRaw || partStream.trim() || '', MAX_CHARS);
          if (!finalPartText || finalPartText === lastText) {
            setMessages((prev) => prev.filter((m) => m.id !== partMsgId));
            break;
          }

          const partWasTruncated =
            Boolean(contRes?.wasTruncated) ||
            contRaw.trim().length > MAX_CHARS ||
            finalPartText.length >= Math.floor(MAX_CHARS * 0.92);

          buffer = partWasTruncated ? extractRemainingText(contRaw, finalPartText) : '';
          lastText = finalPartText;

          setMessages((prev) =>
            prev.map((m) =>
              m.id === partMsgId
                ? {
                    ...m,
                    text: finalPartText,
                    isStreaming: false,
                    responseTimeMs: contDuration,
                    modelUsed: rootMsg.modelUsed || (activeProvider === 'http' ? modelBadgeLabel : 'Gemma 4 Local'),
                    groupId,
                    partIndex: currentPartIndex,
                  }
                : m
            )
          );

          if (!partWasTruncated && !buffer) {
            break;
          }
          nextPart = currentPartIndex + 1;
        }
      } catch {
        toast.error(t('copilot.continueError', 'Erro ao continuar resposta longa.'));
      } finally {
        setContinuingGroupId(null);
      }
    },
    [messages, getContextSnippet, copilotMode, activeProvider, modelBadgeLabel, t]
  );

  // Reconhecimento de Voz Offline via Vosk Browser (Singleton WASM)
  const {
    isListening,
    isReady,
    status,
    audioLevel,
    startListening,
    stopListening,
    terminateAudio,
  } = useVosk({
    onPartialResult: (partial) => {
      if (partial) {
        if (partial.trim().length > 2) {
          stopSpeaking(); // Barge-in imediato: para a voz da IA assim que o usuário começa a falar
        }
        setPartialVoice(partial);
      }
    },
    onResult: (finalText) => {
      if (!finalText) return;
      const textoHigienizado = normalizarTranscricaoCopiloto(finalText);
      setPartialVoice('');

      if (autoSendVoice) {
        handleSendRef.current?.(textoHigienizado);
      } else {
        setInput((prev) => (prev ? `${prev} ${textoHigienizado}` : textoHigienizado));
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    },
    onError: (err) => {
      toast.error(err || t('copilot.micError', 'Erro no microfone do Copiloto'));
    },
  });

  const toggleVoice = () => {
    if (status === 'loading' && !isReady) return;
    if (isListening) {
      stopListening();
      setPartialVoice('');
      toast(t('copilot.micPaused', 'Microfone do Copiloto pausado'), { icon: '⏸️' });
    } else {
      stopSpeaking(); // Prevenção de eco caso Copiloto esteja falando
      if (!isReady) {
        toast(t('poemas.recite.preparingToast', 'Preparando motor de voz local...'), { icon: '⏳' });
      }
      startListening();
      toast(t('copilot.micListening', 'Escutando... Fale sua pergunta para o Copiloto'), { icon: '🎙️' });
    }
  };

  const toggleTts = () => {
    const next = !ttsEnabled;
    setTtsEnabled(next);
    localStorage.setItem('nexomente_copilot_tts', String(next));
    if (!next) stopSpeaking();
    toast(next ? t('copilot.ttsOn', 'Voz do Copiloto ativada (TTS)') : t('copilot.ttsOff', 'Voz do Copiloto silenciada'), {
      icon: next ? '🔊' : '🔇',
    });
  };

  const toggleAutoSend = () => {
    const next = !autoSendVoice;
    setAutoSendVoice(next);
    localStorage.setItem('nexomente_copilot_voice_autosend', String(next));
    toast(
      next
        ? 'Modo Mãos-Livres: Envio automático ao falar'
        : 'Modo Ditado: Texto inserido no campo para revisão',
      { icon: next ? '⚡' : '✍️' }
    );
  };

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 150);
      const onKeyDown = (e) => {
        if (e.key === 'Escape') {
          onClose?.();
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    } else {
      // Limpeza de áudio ao fechar gaveta
      terminateAudio();
      stopSpeaking();
    }
    return undefined;
  }, [isOpen, onClose, terminateAudio, stopSpeaking]);

  const scrollIfNearBottom = useCallback((behavior = 'smooth') => {
    const container = messagesContainerRef.current;
    if (container) {
      const distanceFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
      if (distanceFromBottom > 140) return;
    }
    if (typeof bottomRef.current?.scrollIntoView === 'function') {
      bottomRef.current.scrollIntoView({ behavior });
    }
  }, []);

  useEffect(() => {
    scrollIfNearBottom('smooth');
  }, [messages, loading, partialVoice, scrollIfNearBottom]);

  const handleFinishMsgAnimation = useCallback((msgId) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId && m.animate ? { ...m, animate: false } : m))
    );
  }, []);

  const handleBubbleAnimatingChange = useCallback(
    (isStillAnimating) => {
      if (isStillAnimating) {
        scrollIfNearBottom('auto');
      }
    },
    [scrollIfNearBottom]
  );

  // Gerar Mapa Mental / Fluxograma Dedutivo e Desafios Práticos
  const handleGerarMapaEPratica = useCallback(() => {
    const topic =
      attachedNotes.map((n) => n.titulo).join(', ') ||
      selectedSnippet ||
      'o tema de estudo em discussão';
    const prompt = getGenerateMapAndPracticePrompt(topic, buildEnrichedContext());
    executeSend(prompt);
  }, [attachedNotes, selectedSnippet, buildEnrichedContext, executeSend]);

  // Ação de retorno: Criar Nova Nota com a síntese do chat
  const handleCriarNovaNota = useCallback(
    (text) => {
      const now = new Date().toLocaleDateString(locale || 'pt-BR');
      const lines = text.split('\n').filter((l) => l.trim().length > 0);
      const firstLine = (lines[0] || '').replace(/[#*`_]/g, '').trim();
      const titulo = firstLine.slice(0, 45) || `Estudo Copiloto (${now})`;

      const id = createNote({
        titulo,
        conteudo: text,
        tags: ['copiloto', copilotMode === 'socratic' ? 'socratico' : 'estudo'],
      });

      if (id) {
        toast.success(t('copilot.noteCreated', 'Nota "{title}" criada com sucesso no seu Vault!', { title: titulo }), { icon: '📝' });
      }
    },
    [createNote, copilotMode, locale, t]
  );

  // Ação de retorno: Inserir no cursor ativo do TipTap ou anexar ao final da nota ativa
  const handleInserirNaNotaAtiva = useCallback(
    (text) => {
      const target =
        attachedNotes[0] ||
        (pendingNoteAction?.noteId ? notas.find((n) => n.id === pendingNoteAction.noteId) : null);

      const insertAtCursor = useUIStore.getState().copilotInsertHandler;
      if (activeTab === 'notes' && typeof insertAtCursor === 'function') {
        const inserted = insertAtCursor(text);
        if (inserted) {
          toast.success(
            t('copilot.noteInserted', 'Conteúdo inserido na nota "{title}"!', {
              title: target?.titulo || 'Nota Ativa',
            }),
            { icon: '📌' }
          );
          return;
        }
      }

      if (!target) {
        toast(t('copilot.noActiveNote', 'Nenhuma nota aberta ou anexada. Use "Criar Nova Nota".'), { icon: 'ℹ️' });
        return;
      }
      const currentNoteData = notas.find((n) => n.id === target.id) || target;
      const currentContent = currentNoteData.conteudo || '';
      const divider = '\n\n---\n### 🧠 Síntese do Copiloto:\n\n';
      const novoConteudo = currentContent ? `${currentContent}${divider}${text}` : text;
      updateNote(target.id, { conteudo: novoConteudo });
      toast.success(t('copilot.noteInserted', 'Conteúdo inserido na nota "{title}"!', { title: target.titulo }), { icon: '📌' });
    },
    [attachedNotes, pendingNoteAction, notas, updateNote, activeTab, t]
  );

  // Persistência automática das threads em localStorage (E19)
  useEffect(() => {
    const hasUserTurn = messages.some((m) => m.role === 'user');
    if (!hasUserTurn) return;

    // Salva turnos já consolidados (inclui imediatamente a pergunta do usuário mesmo durante streaming)
    const persistableMessages = messages.filter(
      (m) => !(m.role === 'assistant' && m.isStreaming && !String(m.text || '').trim())
    );
    if (persistableMessages.length === 0) return;

    const originNote =
      attachedNotes[0] ||
      (pendingNoteAction?.noteId ? notas.find((n) => n.id === pendingNoteAction.noteId) : null);

    const existingList = loadThreads();
    const existing = existingList.find((th) => th.id === activeThreadId);
    const updated = createThread({
      id: activeThreadId,
      mode: copilotMode,
      sourceNoteId: existing?.sourceNoteId || originNote?.id || null,
      sourceNoteTitle: existing?.sourceNoteTitle || originNote?.titulo || '',
      createdAt: existing?.createdAt,
      updatedAt: new Date().toISOString(),
      messages: persistableMessages,
    });
    saveThreads(upsertThread(existingList, updated));
  }, [messages, activeThreadId, copilotMode, attachedNotes, pendingNoteAction, notas]);

  const buildWelcomeMessage = useCallback(
    (mode) => ({
      id: `init-${Date.now()}`,
      role: 'assistant',
      text:
        mode === 'socratic'
          ? t('copilot.welcomeSocratic', 'Olá! Sou seu Tutor Socrático. Qual conceito ou tema você gostaria de explorar e dominar passo a passo hoje?')
          : t('copilot.welcomeAssistant', 'Olá! Sou seu Copiloto Neural local. Como posso ajudar com seus estudos ou notas hoje?'),
      responseTimeMs: 25,
    }),
    [t]
  );

  const handleNewThread = useCallback(() => {
    stopSpeaking();
    const originNote =
      attachedNotes[0] ||
      (pendingNoteAction?.noteId ? notas.find((n) => n.id === pendingNoteAction.noteId) : null);
    const next = createThread({
      mode: copilotMode,
      sourceNoteId: originNote?.id || null,
      sourceNoteTitle: originNote?.titulo || '',
    });
    setActiveThreadId(next.id);
    setMessages([buildWelcomeMessage(copilotMode)]);
    setAttachedNotes([]);
    setSelectedSnippet('');
    setShowHistoryPanel(false);
  }, [stopSpeaking, copilotMode, attachedNotes, pendingNoteAction, notas, buildWelcomeMessage]);

  const handleSelectThread = useCallback(
    (thread) => {
      if (!thread) return;
      stopSpeaking();
      setActiveThreadId(thread.id);
      setCopilotMode(thread.mode === 'socratic' ? 'socratic' : 'assistant');
      setMessages(
        Array.isArray(thread.messages) && thread.messages.length > 0
          ? thread.messages
          : [buildWelcomeMessage(thread.mode)]
      );
      setShowHistoryPanel(false);
    },
    [stopSpeaking, buildWelcomeMessage]
  );

  const handleDeleteThread = useCallback(
    (threadId) => {
      setThreads((prev) => {
        const nextList = deleteThread(prev, threadId);
        saveThreads(nextList);
        if (threadId === activeThreadId) {
          if (nextList.length > 0) {
            const fallback = nextList[0];
            setActiveThreadId(fallback.id);
            setCopilotMode(fallback.mode === 'socratic' ? 'socratic' : 'assistant');
            setMessages(
              fallback.messages?.length ? fallback.messages : [buildWelcomeMessage(fallback.mode)]
            );
          } else {
            const fresh = createThread({ mode: copilotMode });
            setActiveThreadId(fresh.id);
            setMessages([buildWelcomeMessage(copilotMode)]);
          }
        }
        return nextList;
      });
    },
    [activeThreadId, copilotMode, buildWelcomeMessage]
  );

  const handleExportThreadAsNote = useCallback(() => {
    const hasContent = messages.some((m) => m.role === 'user');
    if (!hasContent) {
      toast(t('copilot.threads.empty', 'Nenhuma conversa encontrada.'), { icon: 'ℹ️' });
      return;
    }
    const current =
      threads.find((th) => th.id === activeThreadId) ||
      createThread({ id: activeThreadId, mode: copilotMode, messages });
    const exported = formatThreadAsMarkdown({ ...current, messages }, { locale });
    const id = createNote({
      titulo: exported.title,
      conteudo: exported.content,
      tags: exported.tags,
    });
    if (id) {
      toast.success(
        t('copilot.threads.exported', 'Conversa exportada para "{title}" no Vault!', {
          title: exported.title,
        }),
        { icon: '📝' }
      );
    }
  }, [messages, threads, activeThreadId, copilotMode, locale, createNote, t]);

  const handleOpenWikiLink = useCallback(
    (noteTitle) => {
      const targetTitle = String(noteTitle || '').trim().toLowerCase();
      if (!targetTitle) return;
      const found =
        (notas || []).find((n) => (n.titulo || '').trim().toLowerCase() === targetTitle) ||
        (notas || []).find((n) => (n.titulo || '').trim().toLowerCase().includes(targetTitle));
      if (!found) {
        toast(t('copilot.noteNotFound', 'Nota "[[{title}]]" não encontrada no Vault.', { title: noteTitle }), {
          icon: '🔍',
        });
        return;
      }
      const ui = useUIStore.getState();
      ui.setPendingNoteAction({ noteId: found.id });
      ui.setActiveTab('notes');
    },
    [notas, t]
  );

  const filteredThreadsList = useMemo(
    () => filterThreads(threads, threadSearch),
    [threads, threadSearch]
  );

  // Detecção de Menção com @ no input
  const handleInputChange = (e) => {
    const val = e.target.value;
    setInput(val);

    const match = val.match(/@([a-zA-Z0-9À-ÿ\s]*)$/);
    if (match) {
      setMentionQuery(match[1]);
    } else {
      setMentionQuery(null);
    }
  };

  const handleSelectMentionNote = (nota) => {
    addAttachedNote(nota);
    setInput((prev) => prev.replace(/@([a-zA-Z0-9À-ÿ\s]*)$/, '').trimStart());
    setMentionQuery(null);
    inputRef.current?.focus();
  };

  const filteredMentionNotes = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase().trim();
    return (notas || [])
      .filter((n) => !attachedNotes.some((an) => an.id === n.id))
      .filter((n) => !q || (n.titulo || '').toLowerCase().includes(q) || (n.conteudo || '').toLowerCase().includes(q))
      .slice(0, 5);
  }, [mentionQuery, notas, attachedNotes]);

  const filteredClipNotes = useMemo(() => {
    const q = clipSearch.toLowerCase().trim();
    return (notas || [])
      .filter((n) => !q || (n.titulo || '').toLowerCase().includes(q) || (n.conteudo || '').toLowerCase().includes(q))
      .slice(0, 10);
  }, [clipSearch, notas]);

  const handleOpenSourceNote = useCallback((noteId) => {
    const ui = useUIStore.getState();
    ui.setPendingNoteAction({ noteId });
    ui.setActiveTab('notes');
  }, []);

  const contextBreakdown = useMemo(
    () => computeContextBreakdown({ messages, attachedNotes, draft: input }),
    [messages, attachedNotes, input]
  );

  const handleInputKeyDown = (e) => {
    if (e.key === 'Enter' && (e.nativeEvent?.isComposing || e.keyCode === 229)) {
      e.preventDefault();
    }
  };

  const handleFormSubmit = (e) => {
    e?.preventDefault();
    setMentionQuery(null);
    setShowClipMenu(false);
    executeSend();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop com blur suave */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[110]"
          />

          {/* Drawer Lateral */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="fixed top-0 right-0 bottom-0 w-full sm:w-[420px] bg-nx-depth border-l border-nx-border z-[120] flex flex-col shadow-2xl"
          >
            {/* Header da Gaveta */}
            <div className="px-4 py-3 border-b border-nx-border bg-nx-surface/60 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-lg bg-nx-primary/15 border border-nx-primary/40 flex items-center justify-center text-nx-primary shrink-0">
                    <Sparkles size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-nx-bright leading-tight flex items-center gap-1.5 min-w-0">
                      <span className="truncate">
                        {copilotMode === 'socratic' ? t('copilot.modeSocraticTitle', 'Tutor Socrático') : t('copilot.modeAssistantTitle', 'Copiloto Neural')}
                      </span>
                      <span
                        className={`text-[9px] font-mono px-1.5 py-0.5 rounded border max-w-[140px] truncate shrink-0 ${
                          activeProvider === 'http'
                            ? 'bg-indigo-950/60 border-indigo-500/40 text-indigo-300'
                            : 'bg-nx-overlay border-nx-primary/40 text-nx-secondary'
                        }`}
                        title={modelBadgeLabel}
                      >
                        {modelBadgeLabel}
                      </span>
                    </h3>
                    <p className="text-[10px] text-nx-dim truncate">
                      {copilotMode === 'socratic'
                        ? t('copilot.subSocratic', 'Dedução Passo a Passo • FSRS')
                        : t('copilot.subAssistant', 'RAG Local • Conversação por Voz')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {onExpandFullScreen && (
                    <button
                      type="button"
                      onClick={onExpandFullScreen}
                      title={t('copilot.expandTitle', 'Expandir para tela cheia')}
                      className="p-1.5 rounded-lg text-nx-dim hover:text-nx-bright hover:bg-nx-surface transition-colors cursor-pointer"
                    >
                      <Maximize2 size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    title={t('copilot.closeTitle', 'Fechar (Esc)')}
                    className="p-1.5 rounded-lg text-nx-dim hover:text-nx-bright hover:bg-nx-surface transition-colors cursor-pointer"
                  >
                    <X size={17} />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-1 pt-0.5">
                <div className="flex items-center gap-1">
                  {/* Seletor de Voz Neural e Velocidade */}
                  <button
                    type="button"
                    onClick={() => setVoiceMenuOpen(!voiceMenuOpen)}
                    title={t('copilot.voiceConfigTitle', 'Configurar Voz Neural e Velocidade')}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      voiceMenuOpen
                        ? 'text-nx-primary bg-nx-primary/20 border border-nx-primary/40'
                        : 'text-nx-dim hover:text-nx-bright hover:bg-nx-surface'
                    }`}
                  >
                    <Sliders size={14} />
                  </button>

                  {/* Botão de Síntese de Voz (TTS) */}
                  <button
                    type="button"
                    onClick={toggleTts}
                    title={ttsEnabled ? t('copilot.ttsMuteTitle', 'Silenciar leitura em voz alta') : t('copilot.ttsUnmuteTitle', 'Ativar leitura em voz alta (TTS)')}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      ttsEnabled
                        ? 'text-nx-primary bg-nx-primary/15 border border-nx-primary/30'
                        : 'text-nx-dim hover:text-nx-bright hover:bg-nx-surface'
                    }`}
                  >
                    {ttsEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                  </button>

                  {/* Botão de Auto-Envio por Voz */}
                  <button
                    type="button"
                    onClick={toggleAutoSend}
                    title={
                      autoSendVoice
                        ? t('copilot.autoSendOnTitle', 'Auto-envio ativado: perguntas faladas são enviadas direto')
                        : t('copilot.autoSendOffTitle', 'Auto-envio desativado: fala vira rascunho no campo')
                    }
                    className={`px-1.5 py-1 rounded-lg text-[10px] font-mono font-bold transition-colors cursor-pointer ${
                      autoSendVoice
                        ? 'text-accent-gold bg-accent-gold/15 border border-accent-gold/30'
                        : 'text-nx-dim hover:text-nx-bright hover:bg-nx-surface'
                    }`}
                  >
                    ⚡AUTO
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setThreads(loadThreads());
                      setShowHistoryPanel((prev) => !prev);
                    }}
                    data-testid="copilot-history-toggle"
                    title={t('copilot.threads.title', 'Histórico de Conversas')}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer relative ${
                      showHistoryPanel
                        ? 'bg-nx-primary/15 text-nx-primary'
                        : 'text-nx-dim hover:text-nx-bright hover:bg-nx-surface'
                    }`}
                  >
                    <History size={14} />
                    {threads.length > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-nx-primary text-white text-[9px] font-bold flex items-center justify-center">
                        {threads.length}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleNewThread}
                    data-testid="copilot-new-thread"
                    title={t('copilot.threads.new', 'Nova Conversa')}
                    className="p-1.5 rounded-lg text-nx-dim hover:text-nx-bright hover:bg-nx-surface transition-colors cursor-pointer"
                  >
                    <Plus size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={handleExportThreadAsNote}
                    data-testid="copilot-export-thread"
                    title={t('copilot.threads.exportNote', 'Exportar conversa como nota')}
                    className="p-1.5 rounded-lg text-nx-dim hover:text-nx-bright hover:bg-nx-surface transition-colors cursor-pointer"
                  >
                    <FilePlus size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={handleNewThread}
                    title={t('copilot.clearTitle', 'Limpar histórico e contexto')}
                    className="p-1.5 rounded-lg text-nx-dim hover:text-nx-bright hover:bg-nx-surface transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>

            {/* Seletor de Modo no Cabeçalho: [ Assistente | 🎓 Tutor Socrático ] */}
            <div className="px-4 py-2 border-b border-nx-border/70 bg-nx-surface/35">
              <div className="flex items-center p-0.5 rounded-lg bg-nx-depth border border-nx-border text-xs font-medium">
                <button
                  type="button"
                  onClick={() => handleModeChange('assistant')}
                  className={`flex-1 py-1 px-3 rounded-md text-[11px] font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    copilotMode === 'assistant'
                      ? 'bg-nx-primary text-white shadow-sm'
                      : 'text-nx-dim hover:text-nx-bright hover:bg-nx-surface/50'
                  }`}
                >
                  <Bot size={13} />
                  <span>{t('copilot.assistantBtn', 'Assistente')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange('socratic')}
                  className={`flex-1 py-1 px-3 rounded-md text-[11px] font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    copilotMode === 'socratic'
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40 shadow-sm font-bold'
                      : 'text-nx-dim hover:text-nx-bright hover:bg-nx-surface/50'
                  }`}
                >
                  <GraduationCap size={13} />
                  <span>{t('copilot.socraticBtn', '🎓 Tutor Socrático')}</span>
                </button>
              </div>
            </div>

            {/* Painel Expansível de Histórico de Conversas (Threads - E19) */}
            <AnimatePresence>
              {showHistoryPanel && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden border-b border-nx-border bg-nx-depth/95"
                  data-testid="copilot-history-panel"
                >
                  <div className="p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-nx-bright flex items-center gap-1.5">
                        <History size={12} className="text-nx-primary" />
                        {t('copilot.threads.title', 'Histórico de Conversas')}
                      </span>
                      <button
                        type="button"
                        onClick={handleNewThread}
                        className="text-[10px] font-semibold text-nx-primary hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={11} />
                        {t('copilot.threads.new', 'Nova Conversa')}
                      </button>
                    </div>

                    <div className="relative">
                      <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-nx-dim" />
                      <input
                        type="text"
                        value={threadSearch}
                        onChange={(e) => setThreadSearch(e.target.value)}
                        data-testid="copilot-history-search"
                        placeholder={t('copilot.threads.searchPlaceholder', 'Buscar conversas...')}
                        className="w-full h-7 pl-7 pr-2.5 bg-nx-surface border border-nx-border rounded-lg text-[11px] text-nx-bright placeholder-nx-subtle focus:outline-none focus:border-nx-primary"
                      />
                    </div>

                    <div className="max-h-48 overflow-y-auto space-y-1 scrollbar-thin">
                      {filteredThreadsList.length === 0 ? (
                        <div className="py-3 text-center text-[11px] text-nx-dim">
                          {t('copilot.threads.empty', 'Nenhuma conversa encontrada.')}
                        </div>
                      ) : (
                        filteredThreadsList.map((th) => {
                          const isCurrent = th.id === activeThreadId;
                          return (
                            <div
                              key={th.id}
                              className={`group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] transition-colors ${
                                isCurrent
                                  ? 'bg-nx-primary/15 border-nx-primary/40 text-nx-bright'
                                  : 'bg-nx-surface/40 border-nx-border/60 text-nx-text hover:bg-nx-surface'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleSelectThread(th)}
                                className="flex-1 min-w-0 text-left cursor-pointer"
                              >
                                <div className="font-semibold truncate">{th.title}</div>
                                <div className="text-[9px] text-nx-dim flex items-center gap-1.5 truncate">
                                  <span>{th.mode === 'socratic' ? '🎓' : '🤖'}</span>
                                  <span>{new Date(th.updatedAt).toLocaleDateString(locale || 'pt-BR')}</span>
                                  {th.sourceNoteTitle && <span className="truncate">• [[{th.sourceNoteTitle}]]</span>}
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteThread(th.id)}
                                data-testid="copilot-thread-delete"
                                title={t('copilot.threads.deleteTitle', 'Excluir conversa')}
                                className="p-1 rounded text-nx-dim hover:text-nx-error hover:bg-nx-error-bg/50 transition-colors cursor-pointer shrink-0"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Painel Expansível de Configuração de Voz Neural */}
            <AnimatePresence>
              {voiceMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="border-b border-nx-border bg-nx-surface/95 px-4 py-3 space-y-2.5 backdrop-blur-md overflow-hidden shrink-0"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-nx-bright flex items-center gap-1.5">
                      <Sparkles size={13} className="text-nx-primary" />
                      {t('copilot.voiceHeader', 'Voz do Copiloto Neural')}
                    </span>
                    <span className="text-[10px] text-nx-dim font-mono">{t('copilot.highFidelity', 'Alta Fidelidade')}</span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {NEURAL_VOICES.map((v) => {
                      const isSelected = selectedVoice === v.id;
                      const isPreviewPlaying = speakingMessageId === `preview-${v.id}`;
                      return (
                        <div
                          key={v.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            setSelectedVoice(v.id);
                            localStorage.setItem('nexomente_copilot_voice', v.id);
                            toast.success(t('copilot.voiceToast', 'Voz: {name}', { name: v.name }));
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedVoice(v.id);
                              localStorage.setItem('nexomente_copilot_voice', v.id);
                              toast.success(t('copilot.voiceToast', 'Voz: {name}', { name: v.name }));
                            }
                          }}
                          className={`p-2 rounded-lg text-left border text-[11px] transition-all cursor-pointer flex flex-col justify-between ${
                            isSelected
                              ? 'bg-nx-primary/20 border-nx-primary text-nx-bright shadow-sm ring-1 ring-nx-primary/30'
                              : 'bg-nx-overlay/40 border-nx-border/60 text-nx-dim hover:text-nx-bright hover:bg-nx-overlay'
                          }`}
                        >
                          <div className="font-bold flex items-center justify-between gap-1">
                            <span className="truncate">{v.name.replace(' Neural', '')}</span>
                            <div className="flex items-center gap-1 shrink-0">
                              {v.recommended && (
                                <span className="text-[8px] bg-nx-primary/30 text-nx-primary px-1 py-0.2 rounded font-mono shrink-0">
                                  HD
                                </span>
                              )}
                              <button
                                type="button"
                                data-testid={`preview-voice-${v.id}`}
                                title={isPreviewPlaying ? t('copilot.stopSample', 'Parar amostra de {name}', { name: v.name }) : t('copilot.playSample', 'Ouvir amostra de {name}', { name: v.name })}
                                aria-label={isPreviewPlaying ? t('copilot.stopSample', 'Parar amostra de {name}', { name: v.name }) : t('copilot.playSample', 'Ouvir amostra de {name}', { name: v.name })}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isPreviewPlaying) {
                                    neuralTTS.stop();
                                  } else {
                                    neuralTTS.speak(
                                      v.sampleText || t('copilot.sampleFallback', 'Olá, eu sou a voz {name}...', { name: v.name }),
                                      {
                                        voice: v.id,
                                        messageId: `preview-${v.id}`,
                                        rate: speechRate,
                                      }
                                    );
                                  }
                                }}
                                className={`p-1 rounded transition-colors cursor-pointer ${
                                  isPreviewPlaying
                                    ? 'bg-nx-primary text-white shadow-sm animate-pulse'
                                    : 'text-nx-dim hover:text-nx-bright hover:bg-nx-surface/80'
                                }`}
                              >
                                {isPreviewPlaying ? (
                                  <Square size={10} className="fill-current" />
                                ) : (
                                  <Play size={10} className="fill-current" />
                                )}
                              </button>
                            </div>
                          </div>
                          <div
                            className="text-[9px] text-nx-dim mt-0.5 leading-tight line-clamp-1"
                            title={v.desc || v.description}
                          >
                            {v.gender}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-nx-border/40 text-[11px]">
                    <span className="text-nx-dim">{t('copilot.speedLabel', 'Velocidade:')}</span>
                    <div className="flex items-center gap-1">
                      {[0.9, 1.0, 1.05, 1.2, 1.35].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => {
                            setSpeechRate(rate);
                            localStorage.setItem('nexomente_copilot_voice_speed', String(rate));
                          }}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                            speechRate === rate
                              ? 'bg-nx-primary text-white font-bold'
                              : 'bg-nx-overlay text-nx-dim hover:text-nx-bright'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Mensagens */}
            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 space-y-3.5 scrollbar-thin">
              {showAIOnboardingCard && (
                <AIOnboardingCard
                  onUseWithoutAI={() => setAiOnboardingDismissed(true)}
                  onOpenAISettings={() => {
                    setAiOnboardingDismissed(true);
                    onClose?.();
                    setActiveTab('settings');
                    openAdvancedSettings?.('ai');
                  }}
                />
              )}
              {messages.map((m) => {
                const isUser = m.role === 'user';
                const thinkParsed = isUser
                  ? { reasoning: '', answer: m.text, isOpen: false }
                  : extractThinkBlock(m.text);
                const isSpeakingThis = speakingMessageId === m.id;
                const groupMessages = !isUser && m.groupId ? getLinkedGroupMessages(m.id, messages) : [m];
                const totalParts = groupMessages.length;
                const isLinkedGroup = !isUser && totalParts > 1;
                const isContinuation = isLinkedGroup && (m.partIndex || 1) > 1;

                return (
                  <div
                    key={m.id}
                    data-group-id={m.groupId || undefined}
                    className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'} ${
                      isContinuation ? 'ml-3 pl-2.5 border-l-2 border-nx-primary/40' : ''
                    }`}
                  >
                    {!isUser && (
                      <div className="w-6 h-6 rounded-full bg-nx-primary/20 border border-nx-primary/40 flex items-center justify-center shrink-0 mt-0.5">
                        <Bot size={13} className="text-nx-primary" />
                      </div>
                    )}
                    <div
                      className={`relative group max-w-[85%] rounded-[12px] p-3 text-xs leading-relaxed ${
                        isUser
                          ? 'bg-nx-primary text-white rounded-br-none'
                          : 'bg-nx-surface border border-nx-border text-nx-bright rounded-bl-none'
                      } ${isLinkedGroup ? 'ring-1 ring-nx-primary/20' : ''}`}
                    >
                      {isLinkedGroup && (
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-nx-primary-bg text-nx-primary border border-nx-primary/30 text-[9.5px] font-mono font-bold">
                            {t('copilot.partOf', 'Parte {part}/{total}', { part: m.partIndex || 1, total: totalParts })}
                          </span>
                          {continuingGroupId === m.groupId && (m.partIndex || 1) === totalParts && (
                            <button
                              type="button"
                              onClick={handleStopContinuation}
                              className="px-2 py-0.5 rounded bg-nx-error-bg text-nx-error border border-nx-error/30 text-[10px] font-semibold cursor-pointer hover:opacity-85"
                            >
                              {t('copilot.stopContinue', 'Parar continuação')}
                            </button>
                          )}
                        </div>
                      )}

                      {!isUser && (m.reasoning || thinkParsed.reasoning) && (
                        <CopilotReasoning
                          text={m.reasoning || thinkParsed.reasoning}
                          running={Boolean(m.isStreaming) && thinkParsed.isOpen}
                        />
                      )}

                      {isUser ? (
                        <CopilotMessageContent content={m.text} isUser={isUser} onOpenWikiLink={handleOpenWikiLink} />
                      ) : (
                        <AnimatedCopilotText
                          text={thinkParsed.answer}
                          isStreaming={Boolean(m.isStreaming)}
                          animate={Boolean(m.animate)}
                          enabled={chatResponseAnimation}
                          isUser={false}
                          onOpenWikiLink={handleOpenWikiLink}
                          onComplete={() => handleFinishMsgAnimation(m.id)}
                          onAnimatingChange={handleBubbleAnimatingChange}
                        />
                      )}

                      {!isUser && !m.isStreaming && (
                        <CopilotSources sources={m.sources} onOpenNote={handleOpenSourceNote} />
                      )}

                      {!isUser && !m.isStreaming && m.lengthChoicePending && (
                        <div className="mt-2.5 p-2.5 rounded-xl bg-nx-depth/70 border border-nx-primary/30 space-y-2">
                          <p className="text-[11px] font-medium text-nx-bright">
                            {t('copilot.longPrompt', 'Resposta extensa detectada. Prefere ela curta ou longa?')}
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleChooseResponseLength(m.id, 'short')}
                              className="px-2.5 py-1 rounded-lg bg-nx-surface border border-nx-border text-nx-dim hover:text-nx-bright text-[11px] font-semibold cursor-pointer transition-colors"
                            >
                              {t('copilot.shortBtn', 'Curta (manter resumo)')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleChooseResponseLength(m.id, 'long')}
                              className="px-2.5 py-1 rounded-lg bg-nx-primary text-white hover:bg-nx-primary-hover text-[11px] font-semibold cursor-pointer transition-colors"
                            >
                              {t('copilot.longBtn', 'Longa (continuar em balões)')}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Rodapé da mensagem: Contador de tempo de resposta + Caracteres + Botão de voz */}
                      {!isUser && !m.isStreaming && (
                        <div className="pt-2 mt-1.5 border-t border-nx-border/50 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5 text-[10px] font-mono text-nx-dim flex-wrap">
                            <Clock size={10} className="text-nx-primary" />
                            <span>
                              {m.responseTimeMs !== undefined
                                ? m.responseTimeMs >= 1000
                                  ? `${(m.responseTimeMs / 1000).toFixed(1)}s`
                                  : `${m.responseTimeMs}ms`
                                : '0.1s'}
                            </span>
                            <span className="opacity-40">•</span>
                            <span>
                              {(m.text || '').length}/{MAX_CHARS} chars
                            </span>
                            {m.modelUsed && (
                              <>
                                <span className="opacity-40">•</span>
                                <span
                                  className={`text-[9px] px-1 py-0.5 rounded font-medium ${
                                    m.isFallback
                                      ? 'text-amber-400 bg-amber-950/40 border border-amber-800/40'
                                      : 'text-indigo-300 bg-indigo-950/40 border border-indigo-800/30'
                                  }`}
                                >
                                  {m.isFallback ? `⚠️ ${m.modelUsed}` : `✨ ${m.modelUsed}`}
                                </span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleCriarNovaNota(getLinkedGroupText(m.id, messages))}
                              title={
                                isLinkedGroup
                                  ? t('copilot.newNoteTitleGroup', 'Criar nova nota no Vault com todas as {total} partes vinculadas', { total: totalParts })
                                  : t('copilot.newNoteTitleSingle', 'Criar nova nota no Vault com esta síntese')
                              }
                              className="px-1.5 py-0.5 rounded text-[10px] font-medium flex items-center gap-1 text-nx-dim hover:text-nx-bright hover:bg-nx-overlay/60 transition-colors cursor-pointer opacity-80 group-hover:opacity-100"
                            >
                              <FilePlus size={11} className="text-nx-secondary" />
                              <span className="hidden sm:inline">{t('copilot.newNoteBtn', 'Nova Nota')}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleInserirNaNotaAtiva(getLinkedGroupText(m.id, messages))}
                              title={
                                isLinkedGroup
                                  ? t('copilot.attachTitleGroup', 'Anexar todas as {total} partes vinculadas ao final da nota ativa', { total: totalParts })
                                  : t('copilot.attachTitleSingle', 'Anexar esta resposta ao final da nota ativa')
                              }
                              className="px-1.5 py-0.5 rounded text-[10px] font-medium flex items-center gap-1 text-nx-dim hover:text-nx-bright hover:bg-nx-overlay/60 transition-colors cursor-pointer opacity-80 group-hover:opacity-100"
                            >
                              <ArrowDownToLine size={11} className="text-nx-primary" />
                              <span className="hidden sm:inline">{t('copilot.attachBtn', 'Anexar')}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => speakText(m.text, m.id)}
                              title={isSpeakingThis ? t('copilot.stopReadTitle', 'Parar leitura') : t('copilot.readAloudTitle', 'Ouvir resposta em voz alta')}
                              className={`px-2 py-0.5 rounded text-[10px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                                isSpeakingThis
                                  ? 'bg-nx-primary/25 text-nx-primary font-bold shadow-sm'
                                  : 'text-nx-dim hover:text-nx-bright hover:bg-nx-overlay/60 opacity-80 group-hover:opacity-100'
                              }`}
                            >
                              {isSpeakingThis ? (
                                <>
                                  <span className="flex items-end gap-0.5 h-3 px-0.5" aria-hidden="true">
                                    <span className="w-0.5 h-2 bg-nx-primary animate-pulse rounded-full" />
                                    <span
                                      className="w-0.5 h-3 bg-nx-primary animate-pulse rounded-full"
                                      style={{ animationDelay: '100ms' }}
                                    />
                                    <span
                                      className="w-0.5 h-1.5 bg-nx-primary animate-pulse rounded-full"
                                      style={{ animationDelay: '200ms' }}
                                    />
                                    <span
                                      className="w-0.5 h-2.5 bg-nx-primary animate-pulse rounded-full"
                                      style={{ animationDelay: '150ms' }}
                                    />
                                  </span>
                                  <span>{t('copilot.stopBtn', 'Parar')}</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 size={11} />
                                  <span>{t('copilot.listenBtn', 'Ouvir')}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {loading && !messages.some((m) => m.isStreaming) && (
                <div className="flex items-center justify-between gap-2 text-xs text-nx-dim px-3 py-2 rounded-xl bg-nx-surface/70 border border-nx-border">
                  <div className="flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin text-nx-primary" />
                    <span>{t('copilot.synthesizing', 'Sintetizando resposta concisa (máx. {max} chars)...', { max: MAX_CHARS })}</span>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-nx-primary flex items-center gap-1">
                    <Clock size={11} />
                    {(elapsedMs / 1000).toFixed(1)}s
                  </span>
                </div>
              )}

              {/* Indicador de fala em tempo real */}
              {isListening && (
                <div className="p-2.5 rounded-xl bg-nx-surface/90 border border-nx-primary/40 flex items-center gap-2.5 shadow-lg">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between text-[10px] font-mono text-nx-dim mb-0.5">
                      <span className="text-nx-primary font-semibold">{t('copilot.listeningSpeech', '🎙️ Escutando fala...')}</span>
                      <span>{audioLevel}% RMS</span>
                    </div>
                    <p className="text-xs text-nx-bright truncate italic">
                      {partialVoice ? `“${partialVoice}...”` : t('copilot.speakNow', 'Fale agora com o Copiloto')}
                    </p>
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>

            {/* Barra de Contexto Vinculado e Ações Rápidas */}
            {(attachedNotes.length > 0 || selectedSnippet || !isOnline) && (
              <div className="px-3 pt-2 pb-1 border-t border-nx-border/50 bg-nx-surface/30 flex items-center justify-between gap-2 overflow-x-auto scrollbar-none text-[11px]">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {/* Chips de Notas Anexadas */}
                  {attachedNotes.map((nota) => (
                    <span
                      key={nota.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-nx-depth border border-nx-border text-nx-bright text-[11px] font-medium"
                    >
                      <FileText size={11} className="text-nx-secondary shrink-0" />
                      <span className="max-w-[130px] truncate" title={nota.titulo}>
                        {nota.titulo}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeAttachedNote(nota.id)}
                        className="text-nx-dim hover:text-red-400 cursor-pointer ml-0.5"
                        title={t('copilot.removeNote', 'Remover nota do contexto')}
                      >
                        <X size={10} />
                      </button>
                    </span>
                  ))}

                  {/* Chip de Snippet Selecionado */}
                  {selectedSnippet && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-950/40 border border-indigo-500/30 text-indigo-300 text-[11px] font-medium">
                      <Sparkles size={11} className="text-indigo-400 shrink-0" />
                      <span className="max-w-[120px] truncate" title={selectedSnippet}>
                        {t('copilot.selectedSnippet', 'Trecho Selecionado')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedSnippet('')}
                        className="text-indigo-400 hover:text-red-400 cursor-pointer ml-0.5"
                        title={t('copilot.removeSnippet', 'Remover trecho')}
                      >
                        <X size={10} />
                      </button>
                    </span>
                  )}

                  {/* Indicador de Contexto Local Compacto vs Nuvem */}
                  {!isOnline && (
                    <span
                      className="text-[10px] text-nx-dim font-mono px-1.5 py-0.5 rounded bg-nx-overlay/60 border border-nx-border/50"
                      title={t('copilot.compactContextTitle', 'Para preservar velocidade do motor local, o contexto é automaticamente resumido em extratos essenciais.')}
                    >
                      {t('copilot.compactContext', 'Contexto Compacto (IA Local)')}
                    </span>
                  )}
                </div>

                {/* Ação Rápida: Gerar Mapa Mental & Desafios Práticos */}
                <button
                  type="button"
                  onClick={handleGerarMapaEPratica}
                  disabled={loading}
                  className="shrink-0 px-2 py-1 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50"
                  title={t('copilot.mapPracticeTitle', 'Gerar Fluxograma Dedutivo (Mermaid) + Síntese + Desafios Práticos a partir do contexto')}
                >
                  <Map size={11} />
                  <span>{t('copilot.mapPracticeBtn', '🗺️ Mapa & Prática')}</span>
                </button>
              </div>
            )}

            {/* Input e Envio com Microfone Integrado e Popovers */}
            <div className="relative">
              {/* Popover de Menção @ */}
              {mentionQuery !== null && filteredMentionNotes.length > 0 && (
                <div className="absolute bottom-full left-3 right-3 mb-1.5 p-1.5 rounded-xl bg-nx-surface/95 border border-nx-border shadow-2xl backdrop-blur-md z-40 space-y-1">
                  <div className="text-[10px] font-bold text-nx-dim px-2 py-0.5 flex items-center gap-1 uppercase tracking-wider">
                    <FileText size={10} className="text-nx-primary" />
                    <span>{t('copilot.mentionHeader', 'Vincular Nota ao Contexto (@)')}</span>
                  </div>
                  {filteredMentionNotes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => handleSelectMentionNote(n)}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-nx-overlay flex items-center justify-between text-xs text-nx-bright transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText size={12} className="text-nx-secondary shrink-0" />
                        <span className="font-semibold truncate">{n.titulo}</span>
                      </div>
                      <span className="text-[10px] text-nx-dim shrink-0 group-hover:text-nx-primary">
                        {t('copilot.mentionAdd', '+ Vincular')}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Popover do Clipe de Anexos */}
              {showClipMenu && (
                <div className="absolute bottom-full left-3 right-3 mb-1.5 p-2 rounded-xl bg-nx-surface/95 border border-nx-border shadow-2xl backdrop-blur-md z-40 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-nx-bright px-1">
                    <span className="flex items-center gap-1.5">
                      <Paperclip size={13} className="text-nx-primary" />
                      {t('copilot.clipHeader', 'Vincular Notas do Vault')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowClipMenu(false)}
                      className="text-nx-dim hover:text-nx-bright cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={clipSearch}
                    onChange={(e) => setClipSearch(e.target.value)}
                    placeholder={t('copilot.clipSearchPlaceholder', 'Pesquisar nota por título ou conteúdo...')}
                    autoFocus
                    className="w-full h-7 px-2.5 bg-nx-depth border border-nx-border rounded-lg text-xs text-nx-bright placeholder-nx-subtle focus:outline-none focus:border-nx-primary"
                  />

                  <div className="max-h-40 overflow-y-auto space-y-0.5 scrollbar-thin">
                    {filteredClipNotes.length === 0 ? (
                      <div className="p-3 text-center text-xs text-nx-dim">{t('copilot.clipEmpty', 'Nenhuma nota encontrada')}</div>
                    ) : (
                      filteredClipNotes.map((n) => {
                        const isAttached = attachedNotes.some((an) => an.id === n.id);
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (isAttached) {
                                removeAttachedNote(n.id);
                              } else {
                                addAttachedNote(n);
                              }
                            }}
                            className={`w-full text-left px-2 py-1.5 rounded-lg flex items-center justify-between text-xs transition-colors cursor-pointer ${
                              isAttached
                                ? 'bg-nx-primary/15 text-nx-primary font-semibold'
                                : 'hover:bg-nx-overlay text-nx-bright'
                            }`}
                          >
                            <div className="flex items-center gap-2 truncate">
                              <FileText size={12} className={isAttached ? 'text-nx-primary' : 'text-nx-dim'} />
                              <span className="truncate">{n.titulo}</span>
                            </div>
                            {isAttached ? (
                              <Check size={12} className="text-nx-primary shrink-0" />
                            ) : (
                              <span className="text-[10px] text-nx-dim shrink-0 hover:text-nx-primary">{t('copilot.clipAttach', '+ Anexar')}</span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              <div className="px-3 pt-2 flex items-center">
                <AIMemoryIndicator breakdown={contextBreakdown} />
              </div>

              <form
                onSubmit={handleFormSubmit}
                className="p-3 border-t border-nx-border bg-nx-surface/40 flex items-center gap-1.5"
              >
                {/* Botão de Anexo (Clipe) */}
                <button
                  type="button"
                  onClick={() => setShowClipMenu(!showClipMenu)}
                  title={t('copilot.clipBtnTitle', 'Vincular notas do Vault como contexto (ou digite @)')}
                  className={`relative h-[38px] w-[38px] rounded-[10px] flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                    showClipMenu || attachedNotes.length > 0
                      ? 'bg-nx-primary/20 text-nx-primary border border-nx-primary/40'
                      : 'bg-nx-depth border border-nx-border text-nx-dim hover:text-nx-primary hover:border-nx-primary/50'
                  }`}
                >
                  <Paperclip size={16} />
                  {attachedNotes.length > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 bg-nx-primary text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                      {attachedNotes.length}
                    </span>
                  )}
                </button>

                {/* Botão de Microfone de Entrada de Voz */}
                <button
                  type="button"
                  onClick={toggleVoice}
                  disabled={status === 'loading' && !isReady}
                  title={
                    status === 'loading' && !isReady
                      ? t('copilot.micLoadingTitle', 'Preparando motor de voz...')
                      : isListening
                      ? t('copilot.micPauseTitle', 'Pausar escuta de voz')
                      : t('copilot.micStartTitle', 'Falar com o Copiloto por áudio')
                  }
                  className={`relative h-[38px] w-[38px] rounded-[10px] flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                    status === 'loading' && !isReady
                      ? 'bg-nx-depth border border-nx-border text-nx-dim cursor-wait opacity-80'
                      : isListening
                      ? 'bg-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.5)] scale-105'
                      : 'bg-nx-depth border border-nx-border text-nx-dim hover:text-nx-primary hover:border-nx-primary/50'
                  }`}
                >
                  {status === 'loading' && !isReady ? (
                    <Loader2 size={16} className="animate-spin text-nx-primary" />
                  ) : isListening ? (
                    <MicOff size={16} />
                  ) : (
                    <Mic size={16} />
                  )}
                </button>

                <input
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={handleInputChange}
                  onKeyDown={handleInputKeyDown}
                  placeholder={
                    isListening
                      ? t('copilot.inputListening', 'Ouvindo sua voz... fale ou digite...')
                      : copilotMode === 'socratic'
                      ? t('copilot.inputSocratic', 'Responda ou digite @ para vincular notas...')
                      : t('copilot.inputAssistant', 'Pergunte ou digite @ para vincular notas (Ctrl+J)...')
                  }
                  className="flex-1 h-[38px] px-3 bg-nx-depth border border-nx-border rounded-[10px] text-xs text-nx-bright placeholder-nx-subtle focus:outline-none focus:border-nx-primary transition-colors"
                />

                <button
                  type="submit"
                  title={t('copilot.sendTitle', 'Enviar mensagem')}
                  aria-label={t('copilot.sendTitle', 'Enviar mensagem')}
                  disabled={loading || !input.trim()}
                  className="h-[38px] px-3.5 bg-nx-primary hover:bg-nx-primary/90 disabled:opacity-40 text-white rounded-[10px] text-xs font-bold flex items-center justify-center transition-all cursor-pointer shrink-0"
                >
                  {loading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                </button>
              </form>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

AICopilotDrawer.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onExpandFullScreen: PropTypes.func,
  initialDetail: PropTypes.object,
};

