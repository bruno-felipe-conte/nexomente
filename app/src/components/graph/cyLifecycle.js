/**
 * cyLifecycle.js — Destruição segura e neutralização pós-destroy de instâncias Cytoscape.
 *
 * Além de parar layouts/animações assíncronos antes de destroy(), neutraliza
 * endBatch/startBatch e o renderer interno para que nenhum requestAnimationFrame
 * residual (como o loop interno de `cose` com `animate: true`) lance
 * "Cannot read properties of null (reading 'notify')" no frame seguinte.
 */
const NOOP_RENDERER = Object.freeze({
  notify: () => {},
  destroy: () => {},
});

export function isCyDestroyed(cy) {
  return !cy || (typeof cy.destroyed === 'function' && cy.destroyed());
}

function neutralizeDestroyedCy(cy) {
  if (!cy || typeof cy !== 'object') return;
  try {
    if (cy._private && typeof cy._private === 'object') {
      cy._private.batchCount = 0;
      cy._private.batchNotifications = {};
      if (cy._private.renderer == null) {
        cy._private.renderer = NOOP_RENDERER;
      }
    }
    const returnSelf = () => cy;
    cy.startBatch = returnSelf;
    cy.endBatch = returnSelf;
    cy.fit = returnSelf;
    cy.animate = returnSelf;
    if (typeof cy.renderer === 'function') {
      cy.renderer = () => NOOP_RENDERER;
    }
  } catch {
    // objeto congelado ou mock parcial em testes
  }
}

export function safeDestroyCy(cy, activeLayout = null) {
  if (!cy) return;
  try {
    if (activeLayout && typeof activeLayout.stop === 'function') activeLayout.stop();
  } catch {
    // layout já finalizado
  }
  try {
    if (isCyDestroyed(cy)) {
      neutralizeDestroyedCy(cy);
      return;
    }
    cy.stop(true, false);
    cy.removeAllListeners();
    cy.destroy();
  } catch {
    // instância já destruída
  }
  neutralizeDestroyedCy(cy);
}
