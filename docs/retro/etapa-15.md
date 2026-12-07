# Retrospectiva da Etapa E15 (`/act`) — Fechamento Técnico: Bundle < 600 kB, i18n 100%, Zero Warnings & Validação Visual/CSP

- **Data:** 2026-12-06
- **Modo:** `/auto-process` (`P → D → C → A`)
- **Commit prévio de consolidação (ajustes locais anteriores):** `e131054`
- **Tag de fechamento:** `e15-fechada`

---

## 1. Comparação com as Metas (`BUR-20`, `BUR-23`, `BUR-24`)
| Meta / Dívida | Antes (`E13`/`E14`) | Depois (`E15`) | Status |
|---|---|---|---|
| **Bundle Inicial `< 600 kB` (`BUR-20`)** | Chunk `index-*.js` em `809,52 kB` | `dist/assets/index-Dlb2ZHAb.js` em **`335,89 kB`** (`109,29 kB` gzip) e `0` avisos `INEFFECTIVE_DYNAMIC_IMPORT` (via lazy loading de `AICopilotDrawer`/`LevelUpOverlay` + `manualChunks` funcional em `vite.config.js`). | ✅ Atendida |
| **Internacionalização Completa (`BUR-24`)** | Textos hardcoded em 23+ subcomponentes secundários, `Header`, `Notas`, `Flashcards` e painéis de configurações | **`851` chaves por idioma** (`pt-BR`, `en-US`, `es-ES`) com **100% de paridade** em `app/src/lib/i18n.js`, cobertura completa dos subcomponentes e validação ao vivo sem mistura visível. | ✅ Atendida |
| **ESLint `0` Erros e `0` Warnings** | `13`–`17` warnings (`set-state-in-effect`, `exhaustive-deps`, `preserve-manual-memoization`, `refs`, `no-console`) | **`0` erros e `0` warnings** em `npx eslint app/src/ electron/`. | ✅ Atendida |
| **Vitest `0` Avisos `act(...)` (`BUR-23`)** | Avisos `not wrapped in act(...)` em `settingsFocusMode.test.jsx`, `settingsEmpirical.test.jsx`, `behavioralScreen.test.jsx` e `diagnosticsSettings.test.jsx` | **`55/55` arquivos**, **`504/504` testes verdes**, e **`0` avisos `not wrapped in act(...)`** (isolamento com `cleanup()` antes de resets de store no `afterEach` + `await act(...)`). | ✅ Atendida |
| **Verificação Visual, CSP & Acessibilidade** | Sem auditoria integrada pós-unificação i18n/bundle | Validado ao vivo em `http://localhost:5174/` com **`0` erros de CSP/console**, temas `vanilla`/`roasted` e viewports `1440×900`, `1280×800` e `460×844` (`BottomNav` sem overflow) e alternância `pt-BR → en-US → es-ES → pt-BR`. | ✅ Atendida |

---

## 2. Evidências Objetivas de Verificação (`/check` em Série após a Última Edição)
- **Mapa de Conexões (`npm run mapa:check`):** `exit code 0` — `89` arquivos e `18` canais IPC `100%` sincronizados com [MAPA.md](file:///mnt/c/Users/bruno/Documents/nexomente/docs/MAPA.md) e [mapa.json](file:///mnt/c/Users/bruno/Documents/nexomente/docs/mapa.json).
- **Linter (`npx eslint app/src/ electron/`):** `exit code 0` — `0` erros, `0` warnings.
- **Suíte Completa de Testes (`CI=true npx vitest run --maxWorkers=2`):** `exit code 0` — `55 passed (55)` / `504 passed (504)`, `0` ocorrências de `not wrapped in act`.
- **Build de Produção (`npx vite build`):** `exit code 0` (`2m 10s`) — `dist/assets/index-Dlb2ZHAb.js` = `335,89 kB` (`gzip: 109,29 kB`), `0` ocorrências de `INEFFECTIVE_DYNAMIC_IMPORT`.
- **Auditoria Visual no Navegador (`http://localhost:5174/`):**
  - Verificada inicialização de `sql.js`, `AICopilotDrawer` (`MermaidViewer`) e Dojo de Poemas (`Vosk`) sob CSP com `'wasm-unsafe-eval'` sem violações.
  - Captura final após restauração em `pt-BR`: `/home/bruno/.gemini/antigravity/brain/d3498e84-93e2-4c5c-96af-adc83a1a4987/browser_evidence/b2073b44-fde1-4422-9b93-9ef5efb9756d/final_step_109.png` (confirmada em `BROWSER_HOST_FACTS`).

---

## 3. Análise de Desvios (5 Porquês — registro breve)
1. **Numeração da etapa (`E14` → `E15`):** A tag `e14-fechada` (`5545ef0`, Global Error Center) já havia sido encerrada em sessão anterior, enquanto 15 arquivos locais de seed/áudio/grafo estavam abertos na working tree. Por isso consolidou-se primeiro o commit `e131054` e renumerou-se o presente fechamento para **`E15`** (`e15-fechada`).
2. **Textos residuais detectados no navegador:** Alguns componentes pais e botões recentes (`Header.jsx`, `BasicSettingsView.jsx`, `AdvancedSettingsFocusView.jsx`, `AIPerformancePanel.jsx`, `DataBackupSettings.jsx`, `CategoriaSelector.jsx`, `Notas.jsx`, `Flashcards.jsx`, `FlashcardViewer.jsx`) ainda tinham strings hardcoded fora da lista inicial dos 23 subcomponentes. A inspeção ao vivo em `en-US` e `es-ES` capturou todos os resíduos visíveis, que foram migrados para `i18n.js` e revalidados no navegador antes do `/check`.
3. **Falha transitória em `adversarialM3.test.js`:** A remoção de `console.warn` na linha 444 para atender `no-console` violou a asserção explícita do teste (`expect(warnSpy).toHaveBeenCalledWith(...)`). Restauramos o `console.warn` esperado pelo contrato com `// eslint-disable-next-line no-console`, preservando o teste e o zero-warning do ESLint.

---

## 4. Plano de Reversão (`Rollback`)
- Ponto de retorno estável anterior à `E15`: tag `e14-fechada` (commit `5545ef0`) ou commit de consolidação `e131054`.
- Reversão segura não destrutiva:
  ```bash
  git revert --no-commit e131054..e15-fechada
  ```
- Não há alterações de schema SQLite nem migrations destrutivas nesta etapa.
