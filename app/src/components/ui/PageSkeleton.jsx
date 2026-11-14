/**
 * PageSkeleton — Skeleton estrutural para transições de páginas via Suspense.
 * Elimina telas brancas, spinners descontextualizados e layout shifts (CLS).
 */
import PropTypes from 'prop-types';

export default function PageSkeleton({ variant = 'workspace' }) {
  if (variant === 'grid') {
    return (
      <div className="h-full w-full p-6 space-y-6 animate-pulse bg-nx-void select-none overflow-hidden" aria-busy="true" aria-label="Carregando painel">
        <div className="flex items-center justify-between pb-4 border-b border-nx-border/50">
          <div className="h-7 w-48 bg-nx-surface rounded" />
          <div className="h-8 w-28 bg-nx-surface/80 rounded" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-36 rounded-xl bg-nx-surface/50 border border-nx-border/40 p-4 space-y-3">
              <div className="h-4 w-1/3 bg-nx-depth rounded" />
              <div className="h-8 w-1/2 bg-nx-surface rounded" />
              <div className="h-3 w-4/5 bg-nx-depth/70 rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Padrão: Workspace 2 colunas (Notas / Vault / Flashcards)
  return (
    <div className="h-full w-full flex animate-pulse bg-nx-void select-none overflow-hidden" aria-busy="true" aria-label="Carregando conteúdo">
      {/* Coluna 1: Lista lateral */}
      <div className="w-72 h-full border-r border-nx-border/50 p-3 flex flex-col gap-3 shrink-0 hidden md:flex">
        <div className="h-9 w-full bg-nx-surface rounded-lg" />
        <div className="flex gap-2 py-1">
          <div className="h-6 w-16 bg-nx-depth rounded-full" />
          <div className="h-6 w-20 bg-nx-depth rounded-full" />
        </div>
        <div className="flex flex-col gap-2 pt-2">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-20 rounded-lg bg-nx-surface/40 border border-nx-border/30 p-2.5 space-y-2">
              <div className="h-4 w-3/4 bg-nx-surface rounded" />
              <div className="h-3 w-1/2 bg-nx-depth rounded" />
            </div>
          ))}
        </div>
      </div>

      {/* Coluna 2: Conteúdo central */}
      <div className="flex-1 h-full p-8 space-y-6 overflow-hidden">
        <div className="flex items-center justify-between pb-4 border-b border-nx-border/40">
          <div className="h-5 w-32 bg-nx-surface/60 rounded" />
          <div className="h-7 w-24 bg-nx-depth rounded" />
        </div>
        <div className="h-10 w-2/3 bg-nx-surface rounded-lg" />
        <div className="space-y-3 pt-2">
          <div className="h-4 w-full bg-nx-depth/60 rounded" />
          <div className="h-4 w-11/12 bg-nx-depth/60 rounded" />
          <div className="h-4 w-4/5 bg-nx-depth/60 rounded" />
          <div className="h-4 w-3/4 bg-nx-depth/60 rounded" />
        </div>
      </div>
    </div>
  );
}

PageSkeleton.propTypes = {
  variant: PropTypes.oneOf(['workspace', 'grid']),
};
