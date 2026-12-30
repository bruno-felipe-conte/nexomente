/**
 * @module CopilotSources
 * @description Chip dobrável "Usou N notas" (padrão ui/sources + ui/inline-citation do shadcn.io, nativo).
 * Clicar numa fonte abre a nota no Editor via `onOpenNote`.
 */
import { useState } from 'react';
import PropTypes from 'prop-types';
import { BookOpen, ChevronRight, FileText } from 'lucide-react';
import { useTranslation } from '../../lib/i18n';

export default function CopilotSources({ sources, onOpenNote }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (!Array.isArray(sources) || sources.length === 0) return null;

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-nx-border bg-nx-depth text-[10.5px] font-semibold text-nx-dim hover:text-nx-bright cursor-pointer"
      >
        <BookOpen size={11} className="text-nx-secondary" />
        <span>{t('copilot.sources.used', 'Usou {count} nota(s)', { count: sources.length })}</span>
        <ChevronRight size={11} className={`transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>
      {open && (
        <ul className="mt-1.5 space-y-1">
          {sources.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onOpenNote?.(s.id)}
                title={t('copilot.sources.open', 'Abrir nota')}
                className="w-full text-left flex items-start gap-1.5 px-2 py-1.5 rounded-lg bg-nx-surface border border-nx-border/70 hover:border-nx-primary/50 cursor-pointer"
              >
                <span className="shrink-0 mt-0.5 text-[9.5px] font-mono font-bold text-nx-primary">[{i + 1}]</span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-nx-bright">
                    <FileText size={10} className="shrink-0" />
                    <span className="truncate">{s.title}</span>
                  </span>
                  {s.excerpt && (
                    <span className="block text-[10px] text-nx-dim line-clamp-2">{s.excerpt}</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

CopilotSources.propTypes = {
  sources: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      title: PropTypes.string,
      excerpt: PropTypes.string,
    })
  ),
  onOpenNote: PropTypes.func,
};
