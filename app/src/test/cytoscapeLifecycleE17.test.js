// @vitest-environment node
import fs from 'fs';
import path from 'path';
import { describe, it, expect, vi } from 'vitest';
import { safeDestroyCy, isCyDestroyed } from '../components/graph/cyLifecycle.js';

function makeFakeCy() {
  let destroyed = false;
  return {
    destroyed: () => destroyed,
    stop: vi.fn(),
    removeAllListeners: vi.fn(),
    destroy: vi.fn(() => {
      destroyed = true;
    }),
  };
}

describe('Ciclo de vida do Cytoscape (fix "reading notify" — E17.1)', () => {
  it('safeDestroyCy para layout ativo e animações antes de destruir, na ordem correta', () => {
    const order = [];
    const cy = makeFakeCy();
    cy.stop.mockImplementation(() => order.push('cy.stop'));
    cy.destroy.mockImplementation(() => order.push('cy.destroy'));
    const layout = { stop: vi.fn(() => order.push('layout.stop')) };

    safeDestroyCy(cy, layout);

    expect(order).toEqual(['layout.stop', 'cy.stop', 'cy.destroy']);
    expect(cy.stop).toHaveBeenCalledWith(true, false);
    expect(cy.removeAllListeners).toHaveBeenCalledTimes(1);
  });

  it('é idempotente e tolera instância nula, já destruída ou layout que lança', () => {
    expect(() => safeDestroyCy(null)).not.toThrow();

    const cy = makeFakeCy();
    safeDestroyCy(cy);
    safeDestroyCy(cy);
    expect(cy.destroy).toHaveBeenCalledTimes(1);
    expect(isCyDestroyed(cy)).toBe(true);

    const cy2 = makeFakeCy();
    const badLayout = { stop: () => { throw new Error('layout já parado'); } };
    expect(() => safeDestroyCy(cy2, badLayout)).not.toThrow();
    expect(cy2.destroy).toHaveBeenCalledTimes(1);
  });

  it('Graph.jsx usa safeDestroyCy em todos os pontos de destruição e guarda callbacks assíncronos', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'app', 'src', 'pages', 'Graph.jsx'), 'utf8');
    expect(src).not.toMatch(/cyRef\.current\.destroy\(\)/);
    expect((src.match(/safeDestroyCy\(/g) || []).length).toBeGreaterThanOrEqual(4);
    expect(src).toContain('layoutRunRef');
    expect(src).toMatch(/layoutstop[\s\S]{0,120}destroyed\(\)/);
    expect(src).toContain("animate: animate ? 'end' : false");
  });

  it('RF-E23-01: neutraliza endBatch/renderer nulo após destroy() evitando "Cannot read properties of null (reading \'notify\')"', async () => {
    const cytoscape = (await import('cytoscape')).default;
    const cy = cytoscape({
      headless: true,
      elements: [
        { data: { id: 'a', label: 'A' } },
        { data: { id: 'b', label: 'B' } },
        { data: { id: 'ab', source: 'a', target: 'b' } },
      ],
    });

    const layout = cy.layout({ name: 'cose', animate: true, numIter: 200 });
    layout.run();

    // Simula saída rápida da aba Graph (ex.: durante o Tour Completo) antes do rAF concluir
    safeDestroyCy(cy, layout);

    expect(isCyDestroyed(cy)).toBe(true);
    expect(() => cy.startBatch()).not.toThrow();
    expect(() => cy.endBatch()).not.toThrow();
    expect(() => cy.renderer()?.notify?.('position')).not.toThrow();
    expect(cy._private?.batchCount).toBe(0);
    expect(cy._private?.batchNotifications).toEqual({});
  });
});
