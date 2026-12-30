import React from 'react';
import PropTypes from 'prop-types';
import { Cloud, Cpu, Sparkles, BookOpen } from 'lucide-react';
import { useTranslation } from '../../lib/i18n';
import { isDesktopEmbeddedAvailable } from '../../lib/ai/aiDiagnostics';

export default function AIOnboardingCard({ onUseWithoutAI, onOpenAISettings, onDismiss }) {
  const { t } = useTranslation();
  const desktopAvailable = isDesktopEmbeddedAvailable();

  const markDone = (cb) => {
    try {
      localStorage.setItem('nexomente_ai_onboarding_done', 'true');
    } catch {
      // ignora cota
    }
    cb?.();
  };

  return (
    <div
      data-testid="ai-onboarding-card"
      className="m-3 p-4 rounded-2xl bg-nx-depth border border-nx-border shadow-sm space-y-3"
    >
      <div className="flex items-start gap-2.5">
        <span className="p-2 rounded-xl bg-nx-primary/15 text-nx-primary shrink-0">
          <Sparkles size={16} />
        </span>
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-nx-bright">
            {t('copilot.onboarding.title', 'Como você quer usar a IA no NexoMente?')}
          </h4>
          <p className="text-xs text-nx-dim mt-0.5 leading-relaxed">
            {desktopAvailable
              ? t(
                  'copilot.onboarding.descDesktop',
                  'Escolha entre usar só Notas + Flashcards, conectar uma chave de nuvem em 1 clique ou apontar para um modelo local (.gguf / Ollama / LM Studio).'
                )
              : t(
                  'copilot.onboarding.descWeb',
                  'No navegador, o motor embutido GGUF não está disponível. Você pode estudar sem IA, conectar um provedor em nuvem (BYOK) ou usar Ollama/LM Studio local com CORS.'
                )}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2">
        <button
          type="button"
          data-testid="btn-ai-onboard-none"
          onClick={() => markDone(onUseWithoutAI || onDismiss)}
          className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-nx-surface border border-nx-border hover:border-nx-primary/50 text-left transition-colors cursor-pointer"
        >
          <BookOpen size={15} className="text-nx-secondary shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-nx-bright">
              {t('copilot.onboarding.noneTitle', 'Usar sem IA (só Notas + FSRS)')}
            </p>
            <p className="text-[11px] text-nx-dim">
              {t('copilot.onboarding.noneSub', 'Zero configuração. Você pode ativar a IA quando quiser.')}
            </p>
          </div>
        </button>

        <button
          type="button"
          data-testid="btn-ai-onboard-cloud"
          onClick={() => markDone(() => onOpenAISettings?.('cloud'))}
          className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-nx-surface border border-nx-border hover:border-nx-primary/50 text-left transition-colors cursor-pointer"
        >
          <Cloud size={15} className="text-nx-primary shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-nx-bright">
              {t('copilot.onboarding.cloudTitle', 'Nuvem em 1 clique (Gemini / OpenRouter / Groq)')}
            </p>
            <p className="text-[11px] text-nx-dim">
              {t('copilot.onboarding.cloudSub', 'Rápido e leve. Cole sua própria chave de API com proteção local.')}
            </p>
          </div>
        </button>

        <button
          type="button"
          data-testid="btn-ai-onboard-local"
          onClick={() => markDone(() => onOpenAISettings?.('local'))}
          className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-nx-surface border border-nx-border hover:border-nx-primary/50 text-left transition-colors cursor-pointer"
        >
          <Cpu size={15} className="text-nx-accent shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-nx-bright">
              {desktopAvailable
                ? t('copilot.onboarding.localTitleDesktop', 'IA Local (GGUF / Ollama / LM Studio)')
                : t('copilot.onboarding.localTitleWeb', 'IA Local via Ollama / LM Studio')}
            </p>
            <p className="text-[11px] text-nx-dim">
              {desktopAvailable
                ? t('copilot.onboarding.localSubDesktop', 'Os arquivos .gguf (~3,2–4,2 GB) ficam fora do instalador. Aponte o caminho ou use Ollama.')
                : t('copilot.onboarding.localSubWeb', 'Exige servidor local ativo (porta 11434/1234) com CORS habilitado.')}
            </p>
          </div>
        </button>
      </div>
    </div>
  );
}

AIOnboardingCard.propTypes = {
  onUseWithoutAI: PropTypes.func,
  onOpenAISettings: PropTypes.func,
  onDismiss: PropTypes.func,
};
