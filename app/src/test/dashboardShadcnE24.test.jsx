import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { heatLevel, buildCountMap, goalFraction, overallPercent, computeRingArcs } from '../lib/dashboardMetrics';
import GoalRingsCard from '../components/gamification/GoalRingsCard';
import ActivityHeatmap from '../components/gamification/ActivityHeatmap';

const goals = [
  { key: 'a', label: 'Foco', current: 250, target: 500, unit: 'min', color: 'red' },
  { key: 'b', label: 'Notas', current: 10, target: 10, unit: 'notas', color: 'blue' },
  { key: 'c', label: 'Cards', current: 0, target: 20, unit: 'cards', color: 'green' },
];

describe('E24 — dashboardMetrics', () => {
  it('heatLevel limita em 0..4', () => {
    expect([0, 1, 2, 3, 4, 9, -1, undefined].map(heatLevel)).toEqual([0, 1, 2, 3, 4, 4, 0, 0]);
  });
  it('buildCountMap agrupa por dia e ignora inválidos', () => {
    const m = buildCountMap([{ started_at: '2026-01-02T10:00:00Z' }, { started_at: '2026-01-02T11:00:00Z' }, {}, null]);
    expect(m).toEqual({ '2026-01-02': 2 });
  });
  it('goalFraction trata alvo zero e excesso', () => {
    expect(goalFraction(5, 0)).toBe(0);
    expect(goalFraction(30, 10)).toBe(1);
  });
  it('overallPercent faz média das metas', () => {
    expect(overallPercent(goals)).toBe(50);
    expect(overallPercent([])).toBe(0);
  });
  it('computeRingArcs gera anéis concêntricos decrescentes', () => {
    const arcs = computeRingArcs(goals);
    expect(arcs[0].radius).toBeGreaterThan(arcs[1].radius);
    expect(arcs[1].percent).toBe(100);
    expect(arcs[2].fraction).toBe(0);
  });
});

describe('E24 — GoalRingsCard', () => {
  it('mostra progresso geral e detalha o anel em foco', () => {
    render(<GoalRingsCard goals={goals} />);
    expect(screen.getByText('50%')).toBeTruthy();
    fireEvent.mouseEnter(screen.getByText('Foco').closest('button'));
    expect(screen.getAllByText('Foco').length).toBeGreaterThan(1);
    fireEvent.mouseLeave(screen.getByText('Notas').closest('button'));
  });
});

describe('E24 — ActivityHeatmap temático', () => {
  it('não usa cores ciano neon legadas e renderiza legenda', () => {
    const { container } = render(<ActivityHeatmap sessoes={[{ started_at: new Date().toISOString() }]} />);
    expect(container.innerHTML.toLowerCase()).not.toContain('22d3ee');
    expect(container.innerHTML).toContain('--nx-secondary-rgb');
    expect(screen.getAllByRole('button', { name: /N[ií]vel|Level/ }).length).toBe(5);
  });
});
