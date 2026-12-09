/**
 * cyLifecycle.js — Destruição segura de instâncias Cytoscape.
 *
 * Interrompe layouts/animações assíncronos pendentes antes de destroy() para evitar
 * "Cannot read properties of null (reading 'notify')" no frame seguinte.
 */
export function isCyDestroyed(cy) {
  return !cy || (typeof cy.destroyed === 'function' && cy.destroyed());
}

export function safeDestroyCy(cy, activeLayout = null) {
  if (!cy) return;
  try {
    if (activeLayout && typeof activeLayout.stop === 'function') activeLayout.stop();
  } catch {
    // layout já finalizado
  }
  try {
    if (isCyDestroyed(cy)) return;
    cy.stop(true, false);
    cy.removeAllListeners();
    cy.destroy();
  } catch {
    // instância já destruída
  }
}
