# Retrospectiva da Etapa E14 (`/act`) — Tratamento Global de Erros, Histórico Persistente e Exportação Diagnóstica

- **Data:** 2026-12-05
- **Modo:** `/auto-process` (`P → D → C → A`)
- **Tag de fechamento:** `e14-fechada`

## 1. Comparação com as Metas (`docs/goal.md`)
| Meta | Resultado | Status |
|---|---|---|
| **1. Rastreabilidade de Ponta a Ponta** | Captura global instalada (`window.error`, `unhandledrejection`, `ErrorBoundary`, `log.warn`/`error`, `useDBStore`, `wasmEngine`, `aiProvider`, `parser`, além de `uncaughtException`, `unhandledRejection`, `render-process-gone` e IPC no Electron Main) gravando causa, consequência, módulo, código, breadcrumbs (≤ 15) e contexto de ambiente. | ✅ Atendida |
| **2. Persistência Resiliente Fora do SQLite** | Ring-buffer independente no Renderer (`localStorage('nexomente_error_history_v1')`, `500` itens / `30 dias`, proteção contra cota) e arquivo JSONL no Desktop (`<userData>/diagnostics/errors.jsonl` com rotação `.bak.jsonl` ≥ `2 MB`). | ✅ Atendida |
| **3. Investigação & Exportação em 1 Clique** | Painel `DiagnosticsSettings.jsx` integrado ao slot `ADVANCED_SECTIONS` de `Configurações → Avançado` com filtros (severidade/módulo/busca), detalhes expandidos, exportação `.json` (`schemaVersion: 1.0.0`), relatório `.md`, cópia em 1 clique, limpeza confirmada, selo discreto em `"Avançado"` e toast deduplicado (`15s`) com botão `"Ver detalhes"`. | ✅ Atendida |
| **4. Privacidade & Qualidade** | Redação determinística de segredos (`sk-*`, `AIza*`, `gsk_*`, `Bearer`, JWT, pares chave/valor) e caminhos pessoais (`/home/*`, `/Users/*`, `C:\Users\*`), paridade i18n (`pt-BR`, `en-US`, `es-ES`), `mapa:check`, ESLint, `vite build`, Vitest e inspeção visual ao vivo aprovados. | ✅ Atendida |

## 2. Evidências Objetivas de Verificação (`/check`)
- **Mapa de Conexões (`npm run mapa:check`):** `exit code 0` — `72` arquivos e `18` canais IPC `100%` sincronizados.
- **Linter (`npx eslint app/src/ electron/ --quiet`):** `exit code 0` — `0` erros.
- **Build de Produção (`npx vite build`):** `exit code 0` (concluído em `2m 40s`).
- **Testes Automatizados (`npx vitest run ... --maxWorkers=2`):** `8/8` arquivos, `38/38` testes aprovados (`errorCenter.test.js`, `diagnosticsStorage.test.js`, `diagnosticsSettings.test.jsx`, `preloadContract.test.js`, `i18nParity.test.js`, `settingsFocusMode.test.jsx`, `settingsEmpirical.test.jsx`, `useUIStore.test.js`).
- **Verificação Visual ao Vivo (`http://localhost:5174/?tab=settings`):** validado em `1280×800` e `862×746` com `0` erros de console/rede e ausência de cortes ou sobreposições (`final_step_35.png`).

## 3. Análise de Desvios (5 Porquês — registro breve)
- Não houve falhas funcionais ou regressões. Apenas observou-se na Etapa `P` que `docs/adr/0009` e `0010` já haviam sido criados em etapas anteriores, adotando-se o identificador sequencial `ADR-0011` para manter histórico linear sem sobrescritas.
