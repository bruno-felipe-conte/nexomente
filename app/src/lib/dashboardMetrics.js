/**
 * @module dashboardMetrics
 * @description Funções puras do Dashboard (E24): níveis do heatmap e geometria dos anéis de metas.
 */

export const HEAT_LEVELS = 5;

/** Converte contagem de sessões em nível de intensidade 0..4. */
export function heatLevel(count) {
  const n = Number(count) || 0;
  if (n <= 0) return 0;
  return Math.min(n, HEAT_LEVELS - 1);
}

/** Agrupa sessões por dia (`yyyy-MM-dd`). */
export function buildCountMap(sessoes = []) {
  const map = {};
  (Array.isArray(sessoes) ? sessoes : []).forEach((s) => {
    if (s && typeof s.started_at === 'string' && s.started_at.length >= 10) {
      const key = s.started_at.slice(0, 10);
      map[key] = (map[key] || 0) + 1;
    }
  });
  return map;
}

/** Progresso 0..1 de uma meta (alvo inválido ou zero resulta em 0). */
export function goalFraction(current, target) {
  const c = Number(current) || 0;
  const t = Number(target) || 0;
  if (t <= 0 || c <= 0) return 0;
  return Math.min(c / t, 1);
}

/** Progresso médio (0..100, inteiro) de uma lista de metas. */
export function overallPercent(goals = []) {
  if (!Array.isArray(goals) || goals.length === 0) return 0;
  const sum = goals.reduce((acc, g) => acc + goalFraction(g.current, g.target), 0);
  return Math.round((sum / goals.length) * 100);
}

/**
 * Calcula a geometria SVG de anéis concêntricos (o primeiro é o mais externo).
 * @returns {Array<{key:string, radius:number, circumference:number, fraction:number, percent:number, dasharray:string}>}
 */
export function computeRingArcs(goals = [], { outerRadius = 62, strokeWidth = 10, gap = 5 } = {}) {
  return (Array.isArray(goals) ? goals : []).map((g, i) => {
    const radius = Math.max(4, outerRadius - i * (strokeWidth + gap));
    const circumference = 2 * Math.PI * radius;
    const fraction = goalFraction(g.current, g.target);
    return {
      key: g.key,
      radius,
      circumference,
      fraction,
      percent: Math.round(fraction * 100),
      dasharray: `${(circumference * fraction).toFixed(2)} ${circumference.toFixed(2)}`,
    };
  });
}
