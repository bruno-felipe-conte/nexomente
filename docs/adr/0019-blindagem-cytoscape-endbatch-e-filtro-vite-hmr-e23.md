# ADR-0019: Blindagem Pós-Destroy do Cytoscape (`Core.endBatch`) & Filtro Dev HMR (`E23`)

- **Data:** 2026-12-15
- **Status:** Aceita
- **Etapa:** `E23`

## Contexto
1. Durante o Tour Completo (`E22`), ao passar pela aba `graph` sob o motor Clássico (Cytoscape) e avançar rapidamente (~`478ms`), foi registrado `TypeError: Cannot read properties of null (reading 'notify')` em `Core.endBatch` (`cytoscape.js`).
   - A inspeção do código interno do Cytoscape revelou que o layout `cose` com `animate: true` agenda `requestAnimationFrame(_frame)` sem `cancelAnimationFrame` em `layout.stop()`: no frame seguinte a `cy.destroy()` (que define `cy._private.renderer = null`), `_frame` detecta `layout.stopped === true`, executa `done() -> refreshPositions() -> Collection.positions() -> cy.endBatch()` e invoca `renderer.notify()` sobre `null`.
2. O relatório de diagnóstico acumulava centenas de milhares de ocorrências dev (`298.344`) geradas por `/@vite/client` (`send was called before connect` / `Cannot read properties of undefined (reading 'send')`) quando o servidor dev Vite reiniciava com a aba aberta.

## Decisão
1. **Dupla camada contra `reading 'notify'` no Cytoscape:**
   - Em `app/src/pages/Graph.jsx`: `forceLayout` passa a usar `animate: animate ? 'end' : false` (simulação síncrona sem `rAF` órfão + animação suave cancelável por `cy.stop`) e `wireGraphInteractions` registra o layout de `dragfree` em `layoutRunRef`.
   - Em `app/src/components/graph/cyLifecycle.js` (`safeDestroyCy`): após `cy.destroy()`, limpa `batchNotifications`/`batchCount`, injeta singleton inerte `NOOP_RENDERER` caso `_private.renderer` seja `null` e substitui `endBatch`/`startBatch`/`fit`/`animate` por no-ops seguros.
2. **Filtro estrito de ruído HMR dev em `app/src/core/errorCenter.js`:**
   - `isTransientViteHmrNoise` ignora eventos somente quando `stack` ou `filename` contém `/@vite/client` e a mensagem corresponde às falhas transitórias de WebSocket do HMR.

## Consequências
- **Positivas:** elimina 100% das exceções de frame tardio ao sair rapidamente do Grafo e impede poluição massiva do histórico de diagnóstico durante desenvolvimento com Vite.
- **Negativas / Trade-off:** nenhum impacto em produção (onde `/@vite/client` não existe) e zero overhead perceptível (`animate: 'end'` roda em poucos milissegundos para grafos típicos de notas).

## Plano de Rollback
`git revert --no-commit e22.1-fechada..e23-fechada`.
