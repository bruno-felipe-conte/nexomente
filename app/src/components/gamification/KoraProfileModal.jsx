import React, { useEffect } from 'react';
import PropTypes from 'prop-types';
import { X, Sparkles, Zap, Heart, Shield, Layers, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTamagotchiStore, getLevelData, getLevelProgress } from '../../store/useTamagotchiStore';
import { useTranslation } from '../../lib/i18n';

function getMultiplier(streak) {
  if (streak >= 30) return 3;
  if (streak >= 14) return 2.5;
  if (streak >= 7) return 2;
  if (streak >= 3) return 1.5;
  return 1;
}

export default function KoraProfileModal({ isOpen, onClose, onNavigate }) {
  const { t } = useTranslation();
  const { player } = useTamagotchiStore();
  const safeXp = player?.xp || 0;
  const levelData = getLevelData(safeXp);
  const xpInfo = getLevelProgress(safeXp);
  const progressPct = typeof xpInfo === 'number' ? xpInfo : (xpInfo.progress ?? 0);
  const nextXp = xpInfo?.nextXp ?? levelData.xp;
  const hp = player?.hp ?? 60;
  const hpMax = player?.hp_max ?? 60;
  const streak = player?.streak ?? 0;
  const freezes = player?.streak_freezes ?? 0;
  const multiplier = getMultiplier(streak);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleGoFlashcards = () => {
    onClose();
    onNavigate?.('flashcards');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('kora.modal.aria', 'Apresentação e funções da Kora')}
          data-testid="kora-profile-modal"
          className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-nx-surface border border-nx-border shadow-2xl overflow-hidden text-nx-text"
          >
            {/* Cabeçalho */}
            <div className="p-5 bg-nx-depth/60 border-b border-nx-border flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-13 h-13 rounded-2xl bg-nx-overlay border border-nx-secondary/50 flex items-center justify-center text-2xl shrink-0 shadow-glow-cyan">
                  <span aria-hidden="true">{levelData.form}</span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg font-serif font-bold text-nx-bright">Kora</h2>
                    <span className="px-2 py-0.5 rounded-full bg-nx-primary-bg border border-nx-primary/30 text-nx-primary text-[10px] font-mono font-bold uppercase">
                      NV {levelData.level}/30 • {levelData.title}
                    </span>
                  </div>
                  <p className="text-xs text-nx-dim mt-0.5 flex items-center gap-1">
                    <Sparkles size={12} className="text-nx-secondary shrink-0" />
                    <span>{t('kora.modal.who', 'Quem é a Kora?')}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t('kora.modal.close', 'Fechar apresentação da Kora')}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-nx-dim hover:text-nx-bright hover:bg-nx-overlay transition-colors cursor-pointer shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Corpo */}
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto scrollbar-thin">
              <p className="text-xs text-nx-bright leading-relaxed bg-nx-depth/40 border border-nx-border rounded-2xl p-3.5">
                Sua companheira cognitiva de estudos no NexoMente. A Kora evolui junto com a sua
                constância: cada sessão de foco, revisão de flashcards ou recitação no Dojo alimenta o
                crescimento dela.
              </p>

              {/* Status Atual */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-nx-depth/50 border border-nx-border space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase text-nx-dim">
                    <span>{t('kora.modal.xp', 'Experiência (XP)')}</span>
                    <span className="text-nx-primary font-bold">{Math.round(progressPct)}%</span>
                  </div>
                  <div className="text-xs font-mono font-bold text-nx-bright">
                    {safeXp} / {nextXp} XP
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-nx-void overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(6, progressPct))}%`,
                        background: 'linear-gradient(90deg, var(--nx-accent) 0%, var(--nx-primary) 100%)',
                      }}
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-nx-depth/50 border border-nx-border space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-nx-dim">
                    <Heart size={11} className="text-nx-error" />
                    <span>Vitalidade (HP)</span>
                  </div>
                  <div className="text-xs font-mono font-bold text-nx-bright">
                    {hp} / {hpMax} HP
                  </div>
                  <p className="text-[10px] text-nx-dim">Energia vital atual</p>
                </div>

                <div className="p-3 rounded-xl bg-nx-depth/50 border border-nx-border space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-nx-dim">
                    <Shield size={11} className="text-nx-secondary" />
                    <span>Ofensiva &amp; Proteção</span>
                  </div>
                  <div className="text-xs font-mono font-bold text-nx-bright">
                    {streak} dias ({multiplier}x XP)
                  </div>
                  <p className="text-[10px] text-nx-dim">{freezes} escudo(s) ativo(s)</p>
                </div>
              </div>

              {/* Funções da Kora */}
              <div className="space-y-2">
                <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-nx-dim">
                  Como a Kora funciona
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-nx-depth/40 border border-nx-border space-y-1">
                    <div className="text-xs font-bold text-nx-bright flex items-center gap-1.5">
                      <Zap size={13} className="text-nx-accent" />
                      <span>Ganhe XP</span>
                    </div>
                    <p className="text-[11px] text-nx-dim leading-snug">
                      Sessões Pomodoro (+5 a +120 XP), revisões de Flashcards FSRS e práticas no Dojo de Voz (+25 a +45 XP).
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-nx-depth/40 border border-nx-border space-y-1">
                    <div className="text-xs font-bold text-nx-bright flex items-center gap-1.5">
                      <Layers size={13} className="text-nx-primary" />
                      <span>30 Níveis de Evolução</span>
                    </div>
                    <p className="text-[11px] text-nx-dim leading-snug">
                      Quatro fases: Recém-Nascido (1–5), Aprendiz Ativo (6–15), Guardião do Saber (16–25) e Entidade Cósmica (26–30).
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-nx-depth/40 border border-nx-border space-y-1">
                    <div className="text-xs font-bold text-nx-bright flex items-center gap-1.5">
                      <Heart size={13} className="text-nx-error" />
                      <span>Vitalidade (HP)</span>
                    </div>
                    <p className="text-[11px] text-nx-dim leading-snug">
                      Dias longos sem estudar drenam a energia da Kora; qualquer revisão ou sessão de foco restaura o HP dela.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-nx-depth/40 border border-nx-border space-y-1">
                    <div className="text-xs font-bold text-nx-bright flex items-center gap-1.5">
                      <Shield size={13} className="text-nx-secondary" />
                      <span>Escudos de Ofensiva</span>
                    </div>
                    <p className="text-[11px] text-nx-dim leading-snug">
                      Protegem automaticamente sua sequência de dias se você precisar pausar por um dia.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Rodapé */}
            <div className="px-5 py-3.5 bg-nx-depth/40 border-t border-nx-border flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-nx-surface hover:bg-nx-overlay border border-nx-border text-xs font-semibold text-nx-bright transition-colors cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={handleGoFlashcards}
                className="px-4 py-2 rounded-xl bg-nx-primary hover:bg-nx-primary-hover text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Ir para Flashcards</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

KoraProfileModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onNavigate: PropTypes.func,
};
