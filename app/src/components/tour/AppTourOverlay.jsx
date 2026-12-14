import React, { useState, useEffect, useCallback, useLayoutEffect, useRef } from 'react';
import {
  Compass,
  ChevronLeft,
  ChevronRight,
  X,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { useUIStore } from '../../store/useUIStore';
import { useTranslation } from '../../lib/i18n';
import { getTourSteps, computeTooltipPosition } from '../../lib/tour/tourSteps';

export default function AppTourOverlay() {
  const { t } = useTranslation();
  const tourActive = useUIStore((s) => s.tourActive);
  const tourMode = useUIStore((s) => s.tourMode);
  const tourStepIndex = useUIStore((s) => s.tourStepIndex);
  const activeTab = useUIStore((s) => s.activeTab);
  const setActiveTab = useUIStore((s) => s.setActiveTab);
  const nextTourStep = useUIStore((s) => s.nextTourStep);
  const prevTourStep = useUIStore((s) => s.prevTourStep);
  const finishTour = useUIStore((s) => s.finishTour);
  const startTour = useUIStore((s) => s.startTour);

  const steps = getTourSteps(tourMode);
  const safeIndex = Math.min(Math.max(0, tourStepIndex), Math.max(0, steps.length - 1));
  const step = steps[safeIndex] || steps[0];
  const isLastStep = safeIndex === steps.length - 1;

  const [targetRect, setTargetRect] = useState(null);
  const [cardHeight, setCardHeight] = useState(235);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const cardRef = useRef(null);

  const measureTarget = useCallback(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });

    if (cardRef.current?.offsetHeight) {
      setCardHeight(Math.max(210, cardRef.current.offsetHeight));
    }

    if (!step?.target) {
      setTargetRect(null);
      return;
    }

    const el = document.querySelector(step.target);
    if (!el) {
      setTargetRect(null);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      setTargetRect(null);
      return;
    }

    const pad = 6;
    setTargetRect({
      top: Math.max(4, Math.round(rect.top - pad)),
      left: Math.max(4, Math.round(rect.left - pad)),
      right: Math.min(window.innerWidth - 4, Math.round(rect.right + pad)),
      bottom: Math.min(window.innerHeight - 4, Math.round(rect.bottom + pad)),
      width: Math.round(rect.width + pad * 2),
      height: Math.round(rect.height + pad * 2),
    });
  }, [step]);

  // Navega automaticamente para a aba do passo (especialmente no Tour Completo)
  useEffect(() => {
    if (!tourActive || !step) return undefined;
    if (step.tab && step.tab !== activeTab) {
      setActiveTab(step.tab);
    }

    let rafId = 0;
    const timerId = setTimeout(() => {
      rafId = window.requestAnimationFrame(measureTarget);
    }, 90);

    return () => {
      clearTimeout(timerId);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [tourActive, step, activeTab, setActiveTab, measureTarget]);

  useLayoutEffect(() => {
    if (!tourActive) return undefined;
    const rafId = window.requestAnimationFrame(measureTarget);
    const onResizeOrScroll = () => measureTarget();

    window.addEventListener('resize', onResizeOrScroll);
    window.addEventListener('scroll', onResizeOrScroll, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll, true);
    };
  }, [tourActive, measureTarget]);

  // Navegação por teclado (Esc, Setas)
  useEffect(() => {
    if (!tourActive) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishTour('skipped');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextTourStep(steps.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevTourStep();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tourActive, finishTour, nextTourStep, prevTourStep, steps.length]);

  useEffect(() => {
    if (tourActive && cardRef.current && typeof cardRef.current.focus === 'function') {
      cardRef.current.focus({ preventScroll: true });
    }
  }, [tourActive, safeIndex]);

  if (!tourActive || !step) return null;

  const pos = computeTooltipPosition(targetRect, viewport, {
    width: 348,
    height: cardHeight,
  });

  const progressPct = Math.round(((safeIndex + 1) / steps.length) * 100);
  const modeLabel =
    tourMode === 'full'
      ? t('tour.mode.full', 'Tour Completo')
      : t('tour.mode.brief', 'Tour Breve');

  return (
    <div
      className="fixed inset-0 z-[200] pointer-events-auto"
      data-testid="app-tour-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nx-tour-title"
    >
      {/* Backdrop: sem recorte quando centralizado, ou destaque por box-shadow ao redor do alvo */}
      {pos.centered || !targetRect ? (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
          onClick={() => finishTour('skipped')}
          aria-hidden="true"
        />
      ) : (
        <>
          <div
            className="fixed inset-0 bg-transparent"
            onClick={() => finishTour('skipped')}
            aria-hidden="true"
          />
          <div
            data-testid="tour-spotlight"
            aria-hidden="true"
            className="fixed rounded-2xl pointer-events-none nx-tour-spotlight-ring border-2 border-nx-primary"
            style={{
              top: `${targetRect.top}px`,
              left: `${targetRect.left}px`,
              width: `${targetRect.width}px`,
              height: `${targetRect.height}px`,
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.58)',
            }}
          />
        </>
      )}

      {/* Card Flutuante do Guia */}
      <div
        ref={cardRef}
        tabIndex={-1}
        data-placement={pos.placement}
        className="fixed z-[205] rounded-2xl bg-nx-surface border border-nx-primary/50 shadow-2xl p-4 text-nx-text focus:outline-none"
        style={{
          top: `${pos.top}px`,
          left: `${pos.left}px`,
          width: `${pos.width}px`,
        }}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-nx-primary/15 border border-nx-primary/35 text-[10px] font-bold text-nx-primary shrink-0">
              <Compass size={11} />
              <span>{modeLabel}</span>
            </span>
            <span className="text-[11px] font-mono text-nx-dim truncate">
              {t('tour.stepCounter', 'Passo {current} de {total}', {
                current: safeIndex + 1,
                total: steps.length,
              })}
            </span>
          </div>

          <button
            type="button"
            onClick={() => finishTour('skipped')}
            aria-label={t('tour.closeLabel', 'Fechar guia interativo')}
            className="p-1 rounded-lg text-nx-dim hover:text-nx-bright hover:bg-nx-overlay transition-colors cursor-pointer shrink-0"
          >
            <X size={15} />
          </button>
        </div>

        {/* Barra de Progresso */}
        <div className="w-full h-1 rounded-full bg-nx-depth overflow-hidden mb-3">
          <div
            className="h-full bg-nx-primary rounded-full transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <h3 id="nx-tour-title" className="text-sm font-serif font-bold text-nx-bright leading-snug mb-1.5">
          {t(step.titleKey, step.titleFallback)}
        </h3>
        <p className="text-xs text-nx-text leading-relaxed mb-2.5">
          {t(step.descKey, step.descFallback)}
        </p>

        {step.tipFallback && (
          <div className="mb-3 px-2.5 py-1.5 rounded-xl bg-nx-depth/70 border border-nx-border text-[11px] text-nx-secondary font-medium flex items-center gap-1.5">
            <Sparkles size={12} className="shrink-0" />
            <span>{t(step.tipKey, step.tipFallback)}</span>
          </div>
        )}

        {/* Ações do Tour */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-nx-border/70">
          <button
            type="button"
            data-testid="tour-skip-btn"
            onClick={() => finishTour('skipped')}
            className="text-[11px] font-semibold text-nx-dim hover:text-nx-bright px-2 py-1 rounded-lg hover:bg-nx-overlay transition-colors cursor-pointer"
          >
            {t('tour.skip', 'Pular tour')}
          </button>

          <div className="flex items-center gap-1.5">
            {safeIndex > 0 && (
              <button
                type="button"
                data-testid="tour-prev-btn"
                onClick={prevTourStep}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-nx-depth border border-nx-border text-xs font-semibold text-nx-bright hover:border-nx-primary/50 transition-colors cursor-pointer"
              >
                <ChevronLeft size={13} />
                <span>{t('tour.prev', 'Voltar')}</span>
              </button>
            )}

            {tourMode === 'brief' && isLastStep && (
              <button
                type="button"
                data-testid="tour-upgrade-full-btn"
                onClick={() => startTour('full')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-nx-overlay border border-nx-primary/40 text-xs font-semibold text-nx-primary hover:bg-nx-primary/15 transition-colors cursor-pointer"
              >
                <BookOpen size={12} />
                <span>{t('tour.upgradeFull', 'Fazer Tour Completo')}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="tour-next-btn"
              onClick={() => nextTourStep(steps.length)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-nx-primary hover:bg-nx-primary-hover text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <span>{isLastStep ? t('tour.finish', 'Concluir') : t('tour.next', 'Próximo')}</span>
              {!isLastStep && <ChevronRight size={13} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
