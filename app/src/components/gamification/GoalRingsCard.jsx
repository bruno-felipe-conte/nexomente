/**
 * @module GoalRingsCard
 * @description Anéis concêntricos de metas (padrão charts/ring do shadcn.io, implementação nativa SVG).
 * O centro mostra o progresso geral e detalha o anel em foco (hover/teclado).
 */
import { useState, useMemo } from 'react';
import PropTypes from 'prop-types';
import { computeRingArcs, overallPercent } from '../../lib/dashboardMetrics';
import { useTranslation } from '../../lib/i18n';

const SIZE = 144;
const CENTER = SIZE / 2;
const STROKE = 10;

export default function GoalRingsCard({ goals }) {
  const { t } = useTranslation();
  const [focused, setFocused] = useState(null);
  const arcs = useMemo(() => computeRingArcs(goals, { outerRadius: 64, strokeWidth: STROKE }), [goals]);
  const overall = useMemo(() => overallPercent(goals), [goals]);
  const active = focused !== null ? goals[focused] : null;
  const activeArc = focused !== null ? arcs[focused] : null;

  return (
    <div className="flex flex-col xl:flex-row items-center gap-4" data-testid="goal-rings">
      <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="-rotate-90"
          role="img"
          aria-label={t('rings.aria', 'Progresso das metas: {percent}%', { percent: overall })}
        >
          {arcs.map((arc, i) => (
            <g key={arc.key} opacity={focused === null || focused === i ? 1 : 0.3}>
              <circle
                cx={CENTER}
                cy={CENTER}
                r={arc.radius}
                fill="none"
                stroke="rgb(var(--nx-overlay-rgb))"
                strokeWidth={STROKE}
              />
              <circle
                cx={CENTER}
                cy={CENTER}
                r={arc.radius}
                fill="none"
                stroke={goals[i].color}
                strokeWidth={STROKE}
                strokeLinecap="round"
                strokeDasharray={arc.dasharray}
                style={{ transition: 'stroke-dasharray 500ms ease-out' }}
              />
            </g>
          ))}
        </svg>
        <div
          className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none"
          aria-live="polite"
        >
          <span className="text-xl font-display font-bold text-nx-bright leading-none">
            {active ? `${activeArc.percent}%` : `${overall}%`}
          </span>
          <span className="text-[10px] text-nx-dim mt-1 max-w-[64px] leading-tight">
            {active ? active.label : t('rings.overall', 'Meta geral')}
          </span>
        </div>
      </div>

      <ul className="w-full flex-1 min-w-0 divide-y divide-nx-border/60 text-xs">
        {goals.map((g, i) => (
          <li key={g.key}>
            <button
              type="button"
              onMouseEnter={() => setFocused(i)}
              onMouseLeave={() => setFocused(null)}
              onFocus={() => setFocused(i)}
              onBlur={() => setFocused(null)}
              className="w-full py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: g.color }} />
                <span className="text-nx-text truncate">{g.label}</span>
              </span>
              <span className="font-mono font-semibold text-nx-bright shrink-0">
                {g.current}/{g.target} {g.unit}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

GoalRingsCard.propTypes = {
  goals: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      current: PropTypes.number.isRequired,
      target: PropTypes.number.isRequired,
      unit: PropTypes.string,
      color: PropTypes.string.isRequired,
    })
  ).isRequired,
};
