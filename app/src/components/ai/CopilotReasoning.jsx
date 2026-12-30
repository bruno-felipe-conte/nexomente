/**
 * @module CopilotReasoning
 * @description Bloco dobrável de raciocínio (padrão ui/reasoning do shadcn.io, nativo):
 * aberto enquanto `running`, recolhe ao terminar, salvo escolha manual do usuário.
 * O texto é renderizado como nó de texto React (sem HTML).
 */
import { useState } from 'react';
import PropTypes from 'prop-types';
import { ChevronRight, Brain } from 'lucide-react';
import { useTranslation } from '../../lib/i18n';

export default function CopilotReasoning({ text, running }) {
  const { t } = useTranslation();
  const [manual, setManual] = useState(undefined);
  if (!text && !running) return null;

  const open = manual ?? running;

  return (
    <div className="mb-2 rounded-lg border border-nx-border/70 bg-nx-depth/60">
      <button
        type="button"
        onClick={() => setManual(!open)}
        aria-expanded={open}
        className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-[10.5px] font-semibold text-nx-dim hover:text-nx-bright cursor-pointer"
      >
        <ChevronRight size={11} className={`transition-transform ${open ? 'rotate-90' : ''}`} />
        <Brain size={11} className="text-nx-secondary" />
        <span className={running ? 'animate-pulse-glow' : ''}>
          {running
            ? t('copilot.reasoning.thinking', 'Pensando')
            : t('copilot.reasoning.thought', 'Raciocínio')}
        </span>
      </button>
      {open && (
        <div className="px-2.5 pb-2 text-[11px] leading-relaxed text-nx-dim whitespace-pre-wrap">
          {text}
        </div>
      )}
    </div>
  );
}

CopilotReasoning.propTypes = {
  text: PropTypes.string,
  running: PropTypes.bool,
};
