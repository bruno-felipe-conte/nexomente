# Retrospectiva da Etapa E22 (`/act`) — Animação de Resposta no Chat & Sistema de Tour Guiado

- **Data:** 2026-12-13
- **Modo:** `/auto-process` (`P → D → C → A`, opções ⭐ recomendadas aprovadas)
- **Tag de fechamento:** `e22-fechada`

---

## 1. Comparação com a Meta
| Meta / Objetivo | Antes (`v1.2.2`) | Depois (`E22`) | Status |
|---|---|---|---|
| **Animação progressiva na reprodução das respostas do chat (`RF-E22-01`, `RF-E22-02`)** | Respostas rápidas ou em bloco apareciam de uma só vez no `AICopilotDrawer`, sem controle dedicado | `useAnimatedStreamText.js` + `AnimatedCopilotText.jsx`: typewriter adaptativo em 60fps (`rAF`), fatiamento seguro para `[[WikiLinks]]` e KaTeX `$...$`, indicador pré-token (3 pontinhos), botão **"Mostrar tudo"**, respeito a `prefers-reduced-motion` e toggle persistente em Configurações | ✅ Atendida |
| **Tour Breve automático no 1º acesso (`RF-E22-03`, `RF-E22-05`)** | Sem guia interativo inicial ao abrir o app pela primeira vez | `AppTourOverlay.jsx` (lazy) + `tourSteps.js`: 6 passos com spotlight e barra de progresso disparados após `650ms` no 1º acesso, com persistência em `nexomente_tour_v1_status` sincronizada com `nexomente_onboarding_done` e convite ao Tour Completo | ✅ Atendida |
| **Tour Completo em Configurações (`RF-E22-04`)** | Nenhuma opção em Configurações para rever o guia ou explorar todo o app | Card **"Guia & Tour do App"** em `BasicSettingsView.jsx` com **"Rever Tour Breve (6 passos)"** e **"Iniciar Tour Completo (11 passos)"** navegando automaticamente pelas abas reais e recursos globais | ✅ Atendida |
| **Anti-sobreposição, acessibilidade & i18n (`RF-E22-06`, `RNF-E22-01`)** | Sem cobertura de posicionamento de tour nem chaves i18n de tour/animação | `computeTooltipPosition` com validação geométrica de não interseção e fallback centralizado; `69` novas chaves 100% pareadas em `pt-BR`/`en-US`/`es-ES`; validação ao vivo com `0` colisões e `0` erros nos 2 temas | ✅ Atendida |

---

## 2. Evidências Objetivas de Verificação (`/check`)
- **Mapa de Conexões (`npm run mapa:check`):** `exit code 0` — `96` arquivos citados e `22` canais IPC `100%` sincronizados.
- **Linter (`./node_modules/.bin/eslint ... --max-warnings 0` nos 11 arquivos da `E22`):** `exit code 0` — `0` erros e `0` warnings.
- **Testes Automatizados (`Vitest`, 6 suítes consolidadas após a correção final):** `exit code 0` — **`6 passed (6)` suítes / `30 passed (30)` testes** em `5.01s`:
  - `app/src/test/tourAndChatAnimationE22.test.js`: `6/6`
  - `app/src/test/i18nParity.test.js`: `2/2`
  - `app/src/test/copilotE19.test.js`: `4/4`
  - `app/src/test/preloadContract.test.js`: `7/7`
  - `app/src/test/useUIStore.test.js`: `7/7`
  - `app/src/test/settingsFocusMode.test.jsx`: `4/4`
- **Validação Visual ao Vivo (`http://localhost:5174`, `1280x800`):**
  - `0` erros de console, `0` `pageerror`, `0` violações de CSP.
  - Tour Breve automático no 1º acesso, Tour Completo navegando pelas abas (`Dashboard` → `Notas` → `Flashcards` → `Poemas` → `Grafo` → `Pomodoro`), Configurações nos temas **Papel & Café** e **Café Torrado**, e resposta animada no **Copiloto Neural** com botão `"Mostrar tudo"` (`copilot-skip-animation`).
  - Medição geométrica de sobreposição: **`overlaps: false`** e **`cardInsideViewport: true`** nos passos verificados.

---

## 3. Análise de Desvios (5 Porquês)
1. **Por que a 1ª rodada no browser ao vivo falhou com tela de `ErrorBoundary`?** Porque lançou `ReferenceError: Cannot access 'isImmersiveSettingsFocus' before initialization` em `app/src/App.jsx`.
2. **Por que essa exceção ocorreu?** Porque o `useEffect` de auto-start do Tour Breve foi inserido acima da linha `const isImmersiveSettingsFocus = currentPage === "settings" && advancedSettingsOpen;`, causando acesso na Temporal Dead Zone (TDZ) no primeiro render.
3. **Por que o ESLint e os testes `node` não detectaram o erro antes do browser?** Porque `tourAndChatAnimationE22.test.js` em `--environment node` validava apenas contratos estáticos, e o ESLint padrão não bloqueia ordem de `const` antes de closures — quem pegou imediatamente foi o runtime ao vivo e a suíte `settingsFocusMode.test.jsx` (`jsdom`).
4. **Por que houve também timeout de 60s do `vitest-pool-runner` no WSL2?** Porque inicializar `jsdom` + `@testing-library/react` sobre `/mnt/c` (9p) ultrapassava o `START_TIMEOUT` padrão de `60s`, resolvido executando o binário nativo do Windows no mesmo workspace (`5.01s`).
5. **Ação corretiva (`E22`):** Movido `const isImmersiveSettingsFocus` para antes do `useEffect` em `App.jsx` e validada a árvore completa ao vivo no browser (`0` erros) e nas 6 suítes Vitest (`30/30` verdes).

---

## 4. Plano de Reversão (`Rollback`)
- Reversão não destrutiva da `E22`:
  ```bash
  git revert --no-commit e21-fechada..e22-fechada
  ```
- Não houve alterações de schema SQLite (`nexomente-vault.sqlite`) nem de `node_modules`.


---

## 5. Micro-Hotfix `E22.1` (`2026-12-14` — `e22.1-fechada`)
- **Causa identificada no GitHub Actions CI (`run #49413822413`):** `empiricalCopilotMode.test.jsx:303` (`handles AI inference failure gracefully in Socratic mode without crashing`) verificava sincronamente a mensagem de erro `"O motor neural local está aquecendo..."`, enquanto o bloco `catch` de `executeSend` em `AICopilotDrawer.jsx` mantinha `animate: true`, atrasando 1 frame do `requestAnimationFrame`.
- **Correção aplicada:** `animate: false` explícito no `catch` de `AICopilotDrawer.jsx` (mensagens de erro/fallback do sistema nunca devem sofrer atraso de animação typewriter) + asserção contratual em `tourAndChatAnimationE22.test.js` + remoção dos instaladores obsoletos `1.2.1`/`1.2.2` de `dist-electron/` (`2,4 GB -> 793 MB`).
- **Evidências de `/check` (`E22.1`):**
  - `npm run mapa:check`: `exit code 0` (`96` arquivos / `22` canais IPC).
  - `eslint app/src/ electron/ --max-warnings 0`: `exit code 0` (`0` erros / `0` warnings).
  - `vitest run` (suíte completa): **`63 passed (63)` suítes / `541 passed (541)` testes** em `32.44s`.
