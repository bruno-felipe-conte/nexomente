# Retrospectiva PDCA — Etapa E23 (`/act`)

- **Data:** 2026-12-15
- **Tag de fechamento:** `e23-fechada`
- **Escopo:** Blindagem definitiva contra `TypeError: Cannot read properties of null (reading 'notify')` no Cytoscape (`Graph.jsx` + `cyLifecycle.js`) e filtro estrito de ruído transitório de HMR de desenvolvimento (`/@vite/client`) em `errorCenter.js`.

---

## 1. Comparação com as Metas (`docs/goal.md`)

| Requisito | Meta | Resultado Alcançado | Status |
|---|---|---|---|
| **RF-E23-01** | Zero `Cannot read properties of null (reading 'notify')` ao desmontar `Graph.jsx` durante layout `cose` ativo (ex.: avanço rápido de abas no Tour Completo) | `forceLayout` migrado para `animate: animate ? 'end' : false`, `dragfree` rastreado em `layoutRunRef`, handlers guardados por `isCyDestroyed(cy)` e `neutralizeDestroyedCy` adicionado em `safeDestroyCy` (`NOOP_RENDERER` + reset de `batchCount`/`batchNotifications`) | ✅ Cumprido |
| **RF-E23-02** | Filtrar ruído exclusivo de WebSocket HMR (`/@vite/client`) sem suprimir erros reais da aplicação ou de produção | `isTransientViteHmrNoise` exige origem `/@vite/client` + mensagens `send was called before connect` ou `Cannot read properties of undefined (reading 'send')`; validado que erro homônimo fora de `/@vite/client` continua registrado | ✅ Cumprido |
| **RNF-E23-01** | `mapa:check` 100%, `eslint` 0 warnings, suíte Vitest integral verde | `mapa:check` (`96` arquivos / `22` canais IPC), `eslint` (`0` erros / `0` warnings), Vitest (`63/63` suítes / `543/543` testes em `35.68s`) | ✅ Cumprido |

---

## 2. Análise de Causa Raiz — 5 Porquês

### A. `TypeError: Cannot read properties of null (reading 'notify')` no Cytoscape
1. **Por que o erro ocorreu durante a navegação para fora da aba `graph`?**
   Porque `Core.endBatch()` executou `this.renderer().notify(...)` quando `cy._private.renderer` já era `null`.
2. **Por que `cy._private.renderer` era `null` no momento de `Core.endBatch()`?**
   Porque o usuário avançou para a aba seguinte no Tour Completo (~`478ms` após entrar em `graph`), disparando o cleanup do `useEffect` que chamou `safeDestroyCy(cy, layout)` → `cy.destroy()`.
3. **Por que `Core.endBatch()` ainda foi chamado após `layout.stop()` e `cy.destroy()`?**
   Porque o layout interno `cose` do Cytoscape, quando iniciado com `animate: true`, agenda `requestAnimationFrame(_frame)` sem armazenar nem cancelar o ID com `cancelAnimationFrame` em `layout.stop()`.
4. **Por que o tick residual de `_frame` chamou `Core.endBatch()` mesmo vendo `layout.stopped === true`?**
   Porque a implementação de `cose` em `cytoscape.js` verifica `if (self.stopped) { loopRet = false; }` e em seguida chama `done() -> refresh() -> refreshPositions() -> Collection.positions() -> cy.endBatch()`, assumindo que a instância `cy` ainda não foi destruída.
5. **Por que o `safeDestroyCy` da `E17.1` não impediu esse caminho?**
   Porque na `E17.1` `safeDestroyCy` parava `activeLayout.stop()` e `cy.stop()`, mas não neutralizava `cy.endBatch`/`cy._private.renderer` pós-`destroy()`, e `forceLayout` usava `animate: true` (loop `rAF` não-cancelável) em vez de `animate: 'end'` (cálculo síncrono + animação cancelável por `cy.stop()`).

**Ação corretiva permanente (`ADR-0019`):** dupla defesa — `animate: animate ? 'end' : false` + rastreamento de `dragfree` em `Graph.jsx` na camada de uso, e `neutralizeDestroyedCy` com `NOOP_RENDERER` congelado em `cyLifecycle.js` na camada de infraestrutura.

### B. Flood de `ERR_UNHANDLED_REJECTION` do `/@vite/client` no `localStorage`
1. **Por que surgiram ~126 mil ocorrências em `errorCenter` no ambiente `web`?**
   Porque o cliente HMR do Vite (`/@vite/client`) tentou enviar logs/erros pelo WebSocket enquanto o servidor de desenvolvimento reiniciava com a aba aberta, gerando rejeições `send was called before connect` e `reading 'send'`, agora filtradas cirurgicamente por origem + assinatura em `isTransientViteHmrNoise`.

---

## 3. Evidências Objetivas do `/check`
- `npm run mapa:check`: `exit code 0` (`96` arquivos validados, `22` canais IPC sincronizados).
- `eslint app/src/ electron/ --max-warnings 0`: `exit code 0` (`0` erros, `0` warnings).
- `vitest run` (`CI=true`): `exit code 0` — **`63 passed (63)` suítes / `543 passed (543)` testes** em `35.68s` (`cytoscapeLifecycleE17.test.js` `4/4`, `errorCenter.test.js` `6/6`).
- Contratos e documentação atualizados: `docs/MAPA.md`, `docs/mapa.json`, `docs/adr/0019-blindagem-cytoscape-endbatch-e-filtro-vite-hmr-e23.md`, `docs/discovery.md`, `docs/goal.md`, `docs/plan.md`, `docs/threat-model.md`.

---

## 4. Plano de Reversão (Rollback)
- Nenhuma migration de banco de dados SQLite nem alteração de canal IPC foi introduzida na `E23`.
- Em caso de necessidade de reversão isolada: `git revert e23-fechada` (ou checkout para `e22.1-fechada` / `v1.3.1`), mantendo compatibilidade total com `nexomente-vault.sqlite` e `localStorage`.
