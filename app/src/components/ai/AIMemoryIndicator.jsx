/**
 * @module AIMemoryIndicator
 * @description Medidor de contexto do Copiloto (padrão ui/context do shadcn.io, nativo):
 * badge compacto "% contexto" com alerta >= 80% e popover com breakdown estimado.
 */
import { useState } from 'react';
import PropTypes from 'prop-types';
import { BrainCircuit } from 'lucide-react';
import { useTranslation } from '../../lib/i18n';

export default function AIMemoryIndicator({ breakdown }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (!breakdown || !breakdown.limit) return null;

  const { percent, warn, used, limit } = breakdown;
  const barColor = warn ? 'bg-nx-error' : percent > 60 ? 'bg-nx-warning' : 'bg-nx-secondary';
  const rows = [
    ['history', t('copilot.context.history', 'Histórico'), breakdown.history],
    ['notes', t('copilot.context.notes', 'Notas anexadas'), breakdown.notes],
    ['draft', t('copilot.context.draft', 'Mensagem atual'), breakdown.draft],
  ];

  return (
    <div
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10px] font-mono font-semibold cursor-pointer transition-colors ${
          warn
            ? 'border-nx-error/50 text-nx-error bg-nx-error-bg'
            : 'border-nx-border text-nx-dim bg-nx-depth hover:text-nx-bright'
        }`}
      >
        <BrainCircuit size={11} />
        <span>
          {percent}% {t('copilot.context.label', 'Contexto')}
        </span>
        {warn && <span className="sr-only">{t('copilot.context.nearlyFull', 'quase cheio')}</span>}
      </button>

      {open && (
        <div
          role="dialog"
          className="absolute bottom-full left-0 mb-2 w-60 z-30 p-3 rounded-xl border border-nx-border bg-nx-surface shadow-glow-md space-y-2"
        >
          <div className="flex justify-between text-[10.5px] font-mono text-nx-dim">
            <span>{t('copilot.context.tokens', '{used} / {limit} tokens (estimado)', {
              used: used.toLocaleString(),
              limit: limit.toLocaleString(),
            })}</span>
          </div>
          <div
            role="progressbar"
            aria-label={t('copilot.context.label', 'Contexto')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-1.5 w-full bg-nx-overlay rounded-full overflow-hidden"
          >
            <div className={`h-full ${barColor} transition-all duration-500`} style={{ width: `${percent}%` }} />
          </div>
          <ul className="space-y-1 text-[10.5px] text-nx-text">
            {rows.map(([key, label, value]) => (
              <li key={key} className="flex justify-between">
                <span>{label}</span>
                <span className="font-mono text-nx-bright">{value.toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

AIMemoryIndicator.propTypes = {
  breakdown: PropTypes.shape({
    history: PropTypes.number,
    notes: PropTypes.number,
    draft: PropTypes.number,
    used: PropTypes.number,
    limit: PropTypes.number,
    percent: PropTypes.number,
    warn: PropTypes.bool,
  }),
};
