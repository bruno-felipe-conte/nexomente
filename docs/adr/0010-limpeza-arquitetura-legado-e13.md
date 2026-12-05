# ADR-0010: Limpeza de Código Morto, Páginas Legadas e Legado `better-sqlite3` (Etapa E13)

- **Data:** 2026-12-05
- **Status:** Aceito (Etapa E13)
- **Tag de segurança prévia:** `pre-e13-limpeza`
- **Contexto:** Após a consolidação da persistência real em arquivo via `nexomente-vault.sqlite` (`ADR-0008`) e a consolidação das telas pelas 5 Diretrizes UI/UX (`LEGACY_ROUTES` em `App.jsx`), permaneceram no repositório páginas isoladas aposentadas (`AIChat`, `Study`, `Gerador`, `Statistics`, `Onboarding`), hooks/serviços órfãos (`useWhisper`, `whisper.worker`, `useSpeechRecognition`, `GeneralSettings`, `syncService`, `useKeyboardShortcuts`, `lib/plugins/*`), o motor legado `better-sqlite3` não consumido pelo renderer e 4 testes que ainda importavam esses artefatos aposentados.
- **Decisões:**
  1. **Remoção de código morto/legado (D-02A):** Remover páginas e módulos órfãos confirmados sem referências em produção, além de `electron/db/*`, `electron/ipc/dbHandlers.js`, `electron/ipc/db/*` e os métodos `db-*`/`getDbPath` do `preload.js`/`windowHandlers.js`. Nenhum arquivo de dados do usuário (`.db`/`.sqlite`) é removido do disco.
  2. **Módulos mantidos por uso ativo comprovado:** `electron/ai/turboQuant/*` (consumido por `SmartContextManager.js`) e `app/src/hooks/sm2.js` (fachada de compatibilidade que delega ao `ankiSrsEngine` no renderer).
  3. **Ajuste de testes de etapas anteriores:**
     - `behavioralScreen.test.jsx`: Fluxo 1 migrado de `Study.jsx` para `Header` (Popover Pomodoro) + `useStudyTimerStore`, preservando a cobertura idêntica de contagem, pausa, conclusão e não duplicação de XP sob StrictMode.
     - `smoke.test.jsx`: caso `Study` migrado para `useStudyTimerStore` + `MiniTimerWidget`.
     - `uiPages.test.jsx`: removidos imports/casos das páginas aposentadas `GeradorPage` e `AIChatPage`, mantendo integralmente os testes de `PoemasGerenciador` (funcionalidades de Forja IA e Copiloto são cobertas por `Flashcards` e `socraticDLC.test.js`).
     - `voiceHooks.test.jsx`: removido caso de `useWhisper` (órfão), mantendo integralmente `PoemaRecitacao` e `PoemasPage`.
     - `pluginSystem.test.js`: removido junto com `app/src/lib/plugins/*`; barramento oficial consolidado em `app/src/core/events/eventBus.js`.
     - `socraticDLC.test.js` (`M5-01`): limite mínimo de canais IPC em `mapa.json` ajustado de `>= 39` para `>= 15` após remoção dos 27 canais legados `db-*`/`db:getPath`.
  4. **Dependências:** Declarar `prop-types` (`^15.8.1`) explicitamente em `package.json` e remover `react-router-dom`, `chokidar`, `@xenova/transformers` e `better-sqlite3`.
- **Consequências:** Base enxuta, sem duplicidade de `eventBus`, mapa sincronizado e build sem dependências fantasma.
