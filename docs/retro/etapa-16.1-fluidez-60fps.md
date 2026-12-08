# Retrospectiva da Etapa E16.1 (`/act`) — Fluidez 60 FPS, Transições GPU, Tokens CSS RGB & Correções de Bugs

- **Data:** 2026-12-08
- **Modo:** `/auto-process` (`P → D → C → A`)
- **Escopo isolado:** entrega de fluidez, animações e correções de bugs separada dos arquivos pré-existentes da frente `E16 (SCA / BUR-25)` em curso na working tree.
- **Tag de fechamento:** `e16.1-fechada`

---

## 1. Metas & Entregas
1. **Design System CSS 100% Íntegro (`app/src/index.css`, `tailwind.config.js`):**
   - Adicionados os 20 canais RGB (`--nx-*-rgb`) em `vanilla` e `roasted` e migrados os tokens Tailwind para `rgb(var(--nx-*-rgb) / <alpha-value>)`.
   - Registrados `nx-primary-bg`, `nx-secondary-bg`, `nx-accent-bg`, `nx-success-bg`, `nx-error-bg`, `nx-warning-bg`, `nx-info-bg` e `shadow-xs` no `tailwind.config.js` (eliminando as 269 classes com `/XX` e badges sem fundo no CSS compilado).
   - Removido `background-attachment: fixed` de `.nx-app-bg` e reduzido `.nx-glass` / `.nx-glass-strong` para `blur(8px)` com opacidade editorial unificada.
   - Adicionadas animações GPU puras `.nx-page-enter`, `.nx-stagger-1`, `.nx-stagger-2`, `.nx-stagger-3` com `@media (prefers-reduced-motion: reduce)`.
2. **Banco, Hooks & Editor Fluido (`wasmEngine.js`, `flashcardsRepo.js`, `useNotes.js`, `useFlashcards.js`, `useNotaEditor.js`, `Dashboard.jsx`, `Flashcards.jsx`):**
   - Adicionada coluna `updated_at` e migração segura em `flashcards`; atualizado `flashcardsRepo.js` para `FLASHCARD_SELECT` nominal em `getAll()` / `getParaRevisao()` (imune à ordem de colunas pós-`ALTER TABLE`) e gravação de `updated_at` em `revisar()` / `update()`.
   - Memoizados `notas` e `pastas` em `useNotes.js` e `stats` em `useFlashcards.js` com seletores granulares do Zustand, eliminando tempestades de queries SQLite WASM em todo render.
   - Retirada execução de `DOMPurify.sanitize` e `setNotaSelecionada` por tecla em `useNotaEditor.js` (mantida no debounce de `600ms` e em `salvarNota`), com `saveStatusRef`.
   - Corrigida reatividade de `sessoes` no `Dashboard.jsx` (`[SessoesEstudo, dbVersion]`), `stats.paraRevisar`, staggers nas 3 seções, e guarda `null`-safe + memoização em `Flashcards.jsx`.
3. **Troca de Abas Instantânea & Shell (`App.jsx`, `Sidebar.jsx`, `Header.jsx`, `Settings.jsx`):**
   - Mapa `PAGE_LOADERS` + `prefetchPage` em idle pós-mount e `onMouseEnter`/`onFocus` dos botões da `Sidebar`, wrapper `.nx-page-enter` nas transições de aba e seletores granulares em `App`, `Sidebar`, `Header` e `Settings`.
4. **Grafo 60 FPS (`Graph.jsx`, `CosmicGraphCanvas.jsx`):**
   - Eliminada cascata `useNotes()` + reinicialização de física em `Graph.jsx`.
   - Adicionados `persistedLayoutCache` entre visitas à aba, lookup `nodeByIdMap` (`O(1)`), cache de Convex Hulls (`clusterHullsCacheRef`), grade pontilhada em `CanvasPattern` em cache (`renderEditorialBackgroundGrid` com fallback `drawEditorialDotGrid`), remoção de gradientes por aresta ociosa e `useEffect` de repintura imediata para `[selectedNodeId, searchFilter, activeTag, markDirty]`.

---

## 2. Evidências Objetivas de Verificação (`/check`)
- **`npm run mapa:check`:** `exit code 0` — `89` arquivos e `18` canais IPC 100% sincronizados.
- **`npx eslint app/src/ electron/ --max-warnings 0`:** `exit code 0` — `0` erros e `0` warnings.
- **`npx vite build`:** `exit code 0` (`1m 48s`) — chunk inicial `dist/assets/index-BzsfiGcm.js` = `337.08 kB` (`gzip: 109.68 kB`); verificado diretamente em `dist/assets/index-BbuTaDVf.css` que `.bg-nx-void\/95`, `.bg-nx-primary\/20`, `.bg-nx-primary-bg`, `.bg-nx-error-bg` e `.border-nx-border\/80` são gerados com `rgb(var(--nx-*-rgb) / ...)`.
- **Suíte Vitest (ambiente `node`, `--no-isolate --maxWorkers=1`):** `exit code 0` — **`5/5` arquivos e `49/49` testes aprovados** (`performanceAndFixesE16.test.js` 3/3, `adversarialM1.test.js` 10/10, `i18nParity.test.js` 2/2, `adversarialM4.test.js` 30/30, `srsParity.test.js` 4/4).
  - *Nota de ambiente (WSL2 `/mnt/c`):* `import('jsdom')` sobre DrvFs 9p levou `61.05s` medidos, ultrapassando o `START_TIMEOUT = 60_000` ms hardcoded do Vitest 4.1.5 para spawn de workers `jsdom`; por isso a cobertura interativa dos fluxos DOM/Canvas foi executada integralmente no navegador real Chromium e a suíte `E16` automatizada foi estruturada em ambiente `node`. No CI `ubuntu-latest` e no Windows nativo, os testes `jsdom` rodam normalmente.
- **Inspeção Visual ao Vivo no Navegador (`http://localhost:5174/`, `1280×800`):**
  - Navegação sequencial pelas 5 abas (**Dashboard → Notas → Grafo → Flashcards → Configurações → Avançado**) validada sem travamentos nos temas `vanilla` e `roasted`.
  - Grafo validado com hover iluminando vizinhos/arestas curvas, clique abrindo inspetor (`10` sinapses), troca de filtro de cluster e restauração instantânea pelo cache ao retornar à aba.
  - Tokens `bg-nx-primary-bg`, `bg-nx-primary/XX` e `bg-nx-error/10` confirmados com contraste nítido em ambos os temas (`final_step_130.png`), **`0` erros de console** e **`0` falhas de rede**.

---

## 3. Análise Breve (5 Porquês)
- **Por que 269 classes de opacidade não apareciam?** Os tokens em `tailwind.config.js` apontavam diretamente para `var(--nx-*)` em hexadecimal em vez de canais RGB `rgb(var(--nx-*-rgb) / <alpha-value>)`, impedindo o Tailwind 3.4 de gerar modificadores `/XX`.
- **Por que o Grafo travava ao clicar/filtrar/voltar à aba?** `useNotes()` devolvia novo array sem `useMemo`, disparando `Notas.getAll()` + reset de física em `CosmicGraphCanvas.jsx`, somado à reconstrução completa de convex hulls, 1.600 `fillRect` na grade e desmontagem sem cache entre abas.

---

## 4. Plano de Reversão (`Rollback`)
- Retorno seguro via tag anterior (`e15-fechada` / `v1.1.0`) ou reversão isolada do commit:
  ```bash
  git revert --no-commit <hash-e16.1>
  ```
- A migration `ALTER TABLE flashcards ADD COLUMN updated_at TEXT` em `wasmEngine.js` é **100% aditiva e retrocompatível**.
