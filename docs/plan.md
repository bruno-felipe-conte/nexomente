# Plano de Implementação — Ciclo 10: Configurações Básicas & Modo Foco Avançado

## Tarefas Atômicas
1. **ADR & Contrato de Estado (`useUIStore.jsx`, `App.jsx`):**
   - Criar `docs/adr/0007-configuracoes-basicas-e-modo-foco-avancado.md`.
   - Adicionar `advancedSettingsOpen`, `openAdvancedSettings`, `closeAdvancedSettings` e auto-reset em `setActiveTab`.
   - Condicionar `Sidebar`, `Header`, `BottomNav`, `AICopilotDrawer` e atalhos globais em `App.jsx` a `!isImmersiveSettingsFocus`.
2. **Modularização (`app/src/components/settings/` & `Settings.jsx`):**
   - Extrair `AIProviderSettings.jsx`, `DataBackupSettings.jsx` e `ShortcutsReference.jsx`.
   - Criar `BasicSettingsView.jsx` e `AdvancedSettingsFocusView.jsx` (acordeões sem abas, slot `ADVANCED_SECTIONS`, topo puro com seta `←`).
   - Refatorar `Settings.jsx` com `FEATURE_ADVANCED_FOCUS_MODE = true` e cleanup no unmount.
3. **Testes, Mapa & Verificação:**
   - Adaptar `settingsEmpirical.test.jsx`, criar `settingsFocusMode.test.jsx` e expandir `useUIStore.test.js`.
   - Atualizar `docs/MAPA.md` e `docs/mapa.json`.
   - Validar testes focados, `npm run mapa:check`, `eslint --quiet`, `vite build` e suíte completa Vitest.

---

# Plano de Implementação — Etapa E11 (P0 Persistência Desktop, Streaming IPC & Backup Seguro)

## Tabela das 5 Fronteiras (E11)
- **Leitura:** `vault:load` lê `nexomente-vault.sqlite` (ou fallback para `.bak1` se ausente); `wasmEngine.initDB()` prioriza `vault → IndexedDB → localStorage`.
- **Tempo:** `scheduleBackgroundPersist` com debounce de 300ms; gravação IPC serializada/atômica (`.tmp` → `renameSync`).
- **Estado:** `sql.js` em memória continua fonte síncrona; na 1ª execução desktop com vault vazio e snapshot IDB/LS existente, replica para o arquivo sem apagar a origem.
- **Módulo:** Novo `electron/ipc/vaultHandlers.js` registrado em `electron/main.js`, ponte em `electron/preload.js`, adaptador em `DatabaseAdapter.js` + `wasmEngine.js` + `DataBackupSettings.jsx`.
- **Ciclo:** `vault:purge` apenas no fluxo explícito `CONFIRMAR`, movendo arquivo para backup `.bak` (zero deleção destrutiva irreversível).

## Tarefas Atômicas
1. Criar `electron/ipc/vaultHandlers.js` (`vault:load`, `vault:save`, `vault:purge`) e registrar em `electron/main.js`.
2. Atualizar `electron/preload.js`: expor `vaultLoad`, `vaultSave`, `vaultPurge` e `on(channel, cb)` com allowlist `ai:stream:` retornando cleanup.
3. Atualizar `DatabaseAdapter.js`, `wasmEngine.js` e `DataBackupSettings.jsx` para persistência desktop/IDB segura sem estourar `localStorage`.
4. Criar testes `preloadContract.test.js`, `vaultPersistence.test.js` e `srsParity.test.js`.
5. Atualizar `docs/MAPA.md`, `docs/mapa.json` e executar `/check` (testes, lint, mapa, build e verificação no navegador).

---

# Plano de Implementação — Etapa E14 (Tratamento Global de Erros & Diagnóstico Exportável)

## Tabela das 5 Fronteiras (E14)
- **Leitura:** `getErrorHistory(filters)` lê do ring-buffer em memória hidratado por `localStorage('nexomente_error_history_v1')`; no Electron, `syncElectronDiagnostics()` mescla entradas de `<userData>/diagnostics/errors.jsonl` via `diagnostics:list`.
- **Tempo:** Deduplicação por `fingerprint` com cooldown de `15s` (incrementa `occurrences` e atualiza `lastSeenAt` sem spam de toast nem multiplicação de entradas repetidas em loop).
- **Estado:** Histórico mantido fora do SQLite (`useDBStore`) para permanecer acessível mesmo em crash de inicialização do `sql.js`/vault; guarda booleana anti-recursão impede loops entre `log.error` e `errorCenter`.
- **Módulo:** Núcleo em `app/src/core/errorCenter.js`, `errorSanitizer.js`, `errorExport.js`, conectado a `log.js`, `ErrorBoundary.jsx`, `main.jsx`, `App.jsx`, `useUIStore.jsx`; camada desktop em `electron/ipc/diagnosticsStorage.js`, `diagnosticsHandlers.js`, `logger.js`, `main.js`, `preload.js`; UI em `app/src/components/settings/DiagnosticsSettings.jsx`, `AdvancedSettingsFocusView.jsx` e `BasicSettingsView.jsx`.
- **Ciclo:** Retenção automática de `30 dias` e teto de `500` registros (com rotação `.bak.jsonl` acima de `2 MB` no desktop); `clearErrorHistory()` requer confirmação explícita do usuário na UI.

## Tarefas Atômicas
1. Documentar ADR `0011`, Threat Model STRIDE e atualizar docs PDCA.
2. Fatia 1 (`core`): `errorSanitizer.js`, `errorExport.js`, `errorCenter.js` e integração em `log.js`.
3. Fatia 2 (`electron`): `diagnosticsStorage.js`, `diagnosticsHandlers.js`, atualização de `logger.js`, `main.js`, `preload.js` e `catch` dos handlers IPC.
4. Fatia 3 (`app` instrumentação): `main.jsx`, `useUIStore.jsx`, `ErrorBoundary.jsx`, `App.jsx`, `wasmEngine.js`, `useDBStore.js`, `aiProvider.js`, `httpProvider.js`, `parser.js`.
5. Fatia 4 (`settings UI` & `i18n`): `DiagnosticsSettings.jsx`, slot `'diagnostics'` em `AdvancedSettingsFocusView.jsx`, badge em `BasicSettingsView.jsx`, chaves em `i18n.js`.
6. Fatia 5 (Mapa, testes & `/check`): `docs/MAPA.md`, `docs/mapa.json`, `errorCenter.test.js`, `diagnosticsStorage.test.js`, `diagnosticsSettings.test.jsx`, `preloadContract.test.js`, validação completa + browser ao vivo.

---

# Plano de Implementação — Etapa E16 (Hardening SCA & Cadeia de Suprimentos)

## Tabela das 5 Fronteiras (E16)
- **Leitura:** `npm audit --omit=dev` lê exclusivamente `package-lock.json` e metadados de resolução em `node_modules` sem executar código de runtime nem alterar lógica de negócio.
- **Tempo:** Execução determinística em etapas seriais (`/build` → `/check`) para evitar contenção de I/O em `/mnt/c`; upgrades fixados em `package-lock.json` para reprodutibilidade no `npm ci --legacy-peer-deps`.
- **Estado:** `package.json` preserva faixas SemVer compatíveis (sem `--force`); apenas `package-lock.json` e `node_modules/` são atualizados para versões corrigidas dentro das faixas permitidas, removendo resíduos órfãos.
- **Módulo:** Fronteira estritamente de dependências e pipeline (`.github/workflows/ci.yml`, `package-lock.json`, `CHANGELOG.md`, `docs/`), sem editar `app/src/` nem `electron/` salvo necessidade comprovada de mitigação.
- **Ciclo:** Qualquer regressão em build, testes ou UI é revertida atomicamente via `git revert` + `npm ci --legacy-peer-deps`; vulnerabilidades sem fix não-breaking upstream migram para `BUR-26` com controle compensatório.

## Tarefas Atômicas
1. **Fase P (`/discover` + `/goal` + `/plan`):** atualizar `docs/discovery.md`, `docs/goal.md`, `docs/plan.md`, `docs/threat-model.md`, criar `docs/adr/0012-hardening-sca-dependencias-e16.md` e registrar início da `E16` em `docs/04-registro-pdca.md`.
2. **Fase D (`/build`):** executar `npm audit fix --omit=dev --legacy-peer-deps`, validar `npm audit --omit=dev` por severidade, adicionar gate SCA em `.github/workflows/ci.yml` e registrar em `CHANGELOG.md`.
3. **Fase C (`/check`):** executar em série `npm audit --omit=dev`, `npm run mapa:check`, `npx eslint app/src/ electron/ --max-warnings 0`, `node --check` no Electron, `9` suítes Vitest críticas, `npx vite build` e auditoria visual ao vivo no navegador (`http://localhost:5174/`).
4. **Fase A (`/act`):** atualizar `docs/05-buracos.md` (`BUR-25` resolvido + eventual `BUR-26`), `docs/discovery.md`, `docs/04-registro-pdca.md`, criar `docs/retro/etapa-16.md`, commitar localmente e criar tag `e16-fechada` (parando antes de `git push`).

---

# Plano de Implementação — Etapa E17 (Hardening de Segurança P1 + P2)

## Tabela das 5 Fronteiras (E17)
- **Leitura:** `secrets:get` lê blobs cifrados em `<userData>/secrets.json` (via `electron.safeStorage`); `isAllowedOrigin`, `isAllowedNavigationUrl` e `assertTrustedIpcSender` validam origens por igualdade exata via `new URL()` antes de qualquer operação privilegiada.
- **Tempo:** Rate limiter em `aiHandlers.js` indexado por `event.frameId`; middleware dev `vite.config.js` aborta leitura de stream assim que o body excede `256 KB`; `audioHandlers.js` mantém timeout de `6s` + teto de memória no `audioCache`.
- **Estado:** Escrita atômica (`.tmp` + `renameSync`) em `secrets.json` e `config.json`; `secureStorage.js` falha fechado (sem fallback plaintext) quando `!crypto.subtle` no Web e migra chaves legadas do `localStorage` para `electron.safeStorage` no Desktop; `CopilotMessageContent` e `useNotaEditor` sanitizam HTML antes de entrar no DOM/TipTap.
- **Módulo:** Fronteiras isoladas em `electron/ipc/utils/ipcSecurity.js`, `electron/ipc/secretsStorage.js`, `electron/ipc/secretsHandlers.js`, `electron/main.js`, `electron/preload.js`, handlers IPC, `app/src/lib/storage/secureStorage.js`, `app/src/lib/ai/httpProvider.js`, `app/src/components/ai/CopilotMessageContent.jsx`, `app/src/components/editor/EditorToolbar.jsx`, `app/src/hooks/useNotaEditor.js`, `app/src/components/common/ImporterModal.jsx`, `app/src/main.jsx`, `index.html`, `vite.config.js`, `.github/dependabot.yml` e `.github/workflows/ci.yml`.
- **Ciclo:** Nenhuma migration destrutiva de banco; rollback simples via `git revert` para `e16-fechada` / `v1.1.1`; segredos no Desktop migram de forma aditiva do `localStorage` para `secrets.json` na primeira hidratação.

## Tarefas Atômicas
1. **Fase P:** criar `ADR-0013` e atualizar `docs/discovery.md`, `docs/goal.md`, `docs/plan.md`, `docs/threat-model.md`, `docs/05-buracos.md` (`BUR-27`/`BUR-28` para `E18`) e `docs/04-registro-pdca.md`.
2. **Fatia D1 (Electron Main, Preload, IPC & `safeStorage`):** `electron/ipc/utils/ipcSecurity.js`, `electron/ipc/secretsStorage.js`, `electron/ipc/secretsHandlers.js`, `electron/main.js`, `electron/preload.js`, `windowHandlers.js`, `vaultHandlers.js`, `aiHandlers.js`, `audioHandlers.js`, `diagnosticsHandlers.js`, `app/src/lib/storage/secureStorage.js`.
3. **Fatia D2 (XSS, TipTap, CSP, HTTP Provider, Vite Dev & Sentry):** `CopilotMessageContent.jsx`, `EditorToolbar.jsx`, `useNotaEditor.js`, `ImporterModal.jsx`, `httpProvider.js`, `index.html`, `vite.config.js`, `app/src/main.jsx`.
4. **Fatia D3 (DevSecOps, Mapa & Testes):** `.github/dependabot.yml`, `.github/workflows/ci.yml`, `docs/MAPA.md`, `docs/mapa.json`, `app/src/test/preloadContract.test.js` e `app/src/test/securityE17.test.js`.
5. **Fase C (`/check`):** `mapa:check`, `eslint --max-warnings 0`, `node --check`, Vitest (`node` suites + `securityE17.test.js` + `preloadContract.test.js`), `vite build` e validação ao vivo no navegador (`0` erros de console/CSP).
6. **Fase A (`/act`):** atualizar `docs/discovery.md`, `docs/04-registro-pdca.md`, `CHANGELOG.md`, criar `docs/retro/etapa-17.md`, commitar localmente e criar tag `e17-fechada` (parando antes de `git push`).

---

# Plano de Implementação — Etapa E18 (Runtime Electron/Vite, Fuses & Backup Cifrado)

## Tabela das 5 Fronteiras (E18)
- **Leitura:** `decryptBackupPayload(parsed, password)` identifica `encrypted: true` + `format: 'nexomente-enc-v1'` de forma determinística antes de tentar restaurar `sqliteBase64`/`notas`, preservando leitura de backups legados não cifrados; `ci.yml` lê `npm audit --json` via Node em pipe.
- **Tempo:** Derivação PBKDF2 (`250.000` iterações SHA-256) executada de forma assíncrona apenas sob demanda do usuário no modal/card de backup; `afterPack-fuses.js` roda apenas em tempo de empacotamento `electron-builder`.
- **Estado:** Backups cifrados gravam `{ app, format: 'nexomente-enc-v1', kdf: 'PBKDF2-SHA256', iterations: 250000, salt, iv, ciphertext }` sem nunca armazenar a senha do usuário em disco/store; `package-lock.json` atualizado para `electron@^45.7.0`, `vite@^8.4.2`, `electron-builder@^26.18.0` e `@electron/fuses@^2.1.3`.
- **Módulo:** Fronteira isolada em `app/src/lib/storage/backupCrypto.js`, `app/src/components/settings/DataBackupSettings.jsx`, `app/src/lib/i18n.js`, `scripts/afterPack-fuses.js`, `electron/ai/hardwareDetector.js`, `.github/workflows/ci.yml`, `package.json`, `package-lock.json`.
- **Ciclo:** Nenhuma migration de banco; rollback simples via `git revert` + `npm ci --legacy-peer-deps` para `v1.1.2`.

## Tarefas Atômicas
1. **Fase P:** criar `ADR-0014` e atualizar `docs/discovery.md`, `docs/goal.md`, `docs/plan.md`, `docs/threat-model.md`, `docs/04-registro-pdca.md`.
2. **Fatia D1 (Runtime & SCA Gate):** atualizar `electron`, `vite`, `electron-builder`, instalar `@electron/fuses`, rodar `npm audit fix --legacy-peer-deps` preservando `katex@0.16.x`, e adicionar gate `SCA Audit (Electron & Vite)` em `.github/workflows/ci.yml`.
3. **Fatia D2 (Electron Fuses & `hardwareDetector.js`):** criar `scripts/afterPack-fuses.js`, registrar `build.afterPack` em `package.json`, e migrar `electron/ai/hardwareDetector.js` para `execFileSync`.
4. **Fatia D3 (Backup Cifrado Opt-In + i18n + Testes E18):** criar `app/src/lib/storage/backupCrypto.js`, integrar UI opt-in + prompt de senha na restauração em `DataBackupSettings.jsx`, adicionar chaves i18n em `pt-BR`/`en-US`/`es-ES` e criar `app/src/test/securityE18.test.js`.
5. **Fase C (`/check`):** `npm audit` (prod + electron/vite), `mapa:check`, `eslint --max-warnings 0`, `node --check`, Vitest (`securityE18.test.js` + regressão + `i18nParity`), `vite build` e browser ao vivo.
6. **Fase A (`/act`):** fechar `BUR-27` e `BUR-28` em `docs/05-buracos.md`, atualizar `docs/discovery.md`, `docs/04-registro-pdca.md`, `CHANGELOG.md`, criar `docs/retro/etapa-18.md`, commitar localmente e criar tag `e18-fechada` (parando antes de `git push`).

---

# Plano da Etapa E19 (PDCA) — Copiloto IA: Threads Persistentes, Exportação, `[[WikiLinks]]`/`@nota`, Compactação & TipTap

## Tabela das 5 Fronteiras (E19)
- **Leitura:** `loadThreads()` lê `nexomente_copilot_threads_v1` com parse defensivo (`try/catch`, sanitização de schema); `@nota` filtra `notas` em memória pelo texto após `@`; `[[Nota]]` casa por título case-insensitive sem alterar conteúdo bruto.
- **Tempo:** Salvamento automático de threads após mudanças de mensagem sem bloquear digitação; compactação (`compactMessagesForContext`) síncrona e instantânea antes do envio ao LLM; inserção no TipTap imediata via referência ativa ou fallback `updateNote`.
- **Estado:** Threads salvas em `localStorage` (`nexomente_copilot_threads_v1`, cap `50` threads FIFO) + estado reativo no `AICopilotDrawer` sincronizado com `activeThreadId`; backup/restore faz merge não-destrutivo por `id`.
- **Módulo:** Fronteiras isoladas em `app/src/lib/ai/copilotThreads.js`, `app/src/components/ai/CopilotMessageContent.jsx`, `app/src/components/ai/AICopilotDrawer.jsx`, `app/src/store/useUIStore.jsx`, `app/src/hooks/useNotaEditor.js`, `app/src/components/settings/DataBackupSettings.jsx`, `app/src/lib/i18n.js` e `docs/MAPA.md`/`docs/mapa.json`.
- **Ciclo:** Nenhuma migration de banco SQLite; rollback simples via `git revert` para `e18-fechada` (`v1.1.3`).

## Fatias Atômicas
1. **Fatia D1 (`copilotThreads.js` + `i18n.js`):** módulo puro para threads (`loadThreads`, `saveThreads`, `createThread`, `upsertThread`, `deleteThread`, `filterThreads`, `formatThreadAsMarkdown`, `compactMessagesForContext`, `mergeImportedThreads`) + chaves i18n `pt-BR`/`en-US`/`es-ES`.
2. **Fatia D2 (`CopilotMessageContent.jsx` + `useUIStore.jsx` + `useNotaEditor.js`):** renderização clicável de `[[Nota]]` (sem HTML cru) + slot de inserção no cursor do TipTap ativo.
3. **Fatia D3 (`AICopilotDrawer.jsx` + `DataBackupSettings.jsx` + `MAPA`):** seletor/busca/exclusão de threads no Drawer, botão `+ Nova Conversa`, botão `Exportar Conversa como Nota`, autocomplete `@nota` no input, uso de `compactMessagesForContext` no envio ao LLM, inserção no cursor do TipTap e inclusão de `copilotThreads` no backup/restore.
4. **Fatia D4 (`copilotE19.test.js`) + Fase C (`/check`) + Fase A (`/act`):** testes unitários/contrato, `mapa:check`, `eslint --max-warnings 0`, Vitest, `vite build`, browser ao vivo, `docs/retro/etapa-19.md`, commit local e tag `e19-fechada`.


---

# Plano da Etapa E22 (PDCA) — Animação de Resposta no Chat & Sistema de Tour Guiado

## Arquitetura Modular & Slots
- **Hooks & Utilitários Puros:**
  - `app/src/hooks/useAnimatedStreamText.js`: helpers puros (`prefersReducedMotion`, `computeAdaptiveStep`, `findSafeSliceIndex`) e hook 60fps via `requestAnimationFrame` com cancelamento automático e suporte a `skip()`.
  - `app/src/lib/tour/tourSteps.js`: catálogo declarativo `BRIEF_TOUR_STEPS` (`6` passos) e `FULL_TOUR_STEPS` (`11` passos), seletor `getTourSteps(mode)` e algoritmo geométrico anti-sobreposição `computeTooltipPosition`.
- **UI Desacoplada:**
  - `app/src/components/ai/AnimatedCopilotText.jsx`: encapsula indicador pré-token, renderização progressiva com `CopilotMessageContent`, cursor `.nx-chat-cursor` e botão `Mostrar tudo` sem acoplar estado de frame ao `AICopilotDrawer` inteiro.
  - `app/src/components/tour/AppTourOverlay.jsx`: carregado via `React.lazy` em `App.jsx`, com navegação automática entre abas, spotlight, barra de progresso e atalhos de teclado.
- **Estado & Configurações:**
  - `app/src/store/useUIStore.jsx`: flags `chatResponseAnimation` e máquina de estados do tour (`tourActive`, `tourMode`, `tourStepIndex`, `tourStatus`) sincronizada de forma aditiva com `onboardingCompleted`.
  - `app/src/components/settings/BasicSettingsView.jsx`: toggle de animação do chat e card "Guia & Tour do App".

## Tabela das 5 Fronteiras (`E22`)
- **Leitura:** `useUIStore` lê `nexomente_chat_animation` e `nexomente_tour_v1_status` (com fallback compatível para `nexomente_onboarding_done` e `?tab=` na URL) via `localStorage` protegido; `AppTourOverlay` mede `getBoundingClientRect()` apenas do seletor `[data-tour="..."]` do passo atual.
- **Tempo:** `requestAnimationFrame` avança caracteres adaptativamente pelo tempo real (`deltaMs`, clamp `1..4x` de 16.67ms); auto-start do Tour Breve dispara após `650ms` no 1º acesso; medição pós-troca de aba aguarda `80ms` + `rAF` com cleanup em unmount.
- **Estado:** `nexomente_chat_animation` (`'true' | 'false'`) e `nexomente_tour_v1_status` (`'pending' | 'completed' | 'skipped'`) persistem em `localStorage`; estado transitório (`animate: true` em mensagens recém-criadas) vive apenas em memória e nunca altera o texto salvo nas threads do Copiloto.
- **Módulo:** Fronteira isolada em `useAnimatedStreamText.js`, `AnimatedCopilotText.jsx`, `tourSteps.js`, `AppTourOverlay.jsx`, `useUIStore.jsx`, `AICopilotDrawer.jsx`, `BasicSettingsView.jsx`, `Sidebar.jsx`, `Header.jsx`, `App.jsx`, `index.css` e `i18n.js`.
- **Ciclo:** Nenhuma migration SQLite; rollback não destrutivo via `git revert --no-commit e21-fechada..e22-fechada`.

## Fatias Incrementais (`D1 → D3`)
1. **Fatia D1 (Núcleo + Estado + i18n):** `useAnimatedStreamText.js`, `AnimatedCopilotText.jsx`, `tourSteps.js`, atualização de `useUIStore.jsx` e traduções em `i18n.js` (`pt-BR`, `en-US`, `es-ES`).
2. **Fatia D2 (Integração UI + Tour Overlay + Mapa):** `index.css`, `AICopilotDrawer.jsx`, `AppTourOverlay.jsx`, âncoras `data-tour` em `Sidebar.jsx`/`Header.jsx`, controles em `BasicSettingsView.jsx`, lazy-mount/auto-start em `App.jsx` e sincronia em `docs/MAPA.md` + `docs/mapa.json`.
3. **Fatia D3 (Testes & Check):** `app/src/test/tourAndChatAnimationE22.test.js`, `mapa:check`, `eslint --max-warnings 0`, Vitest (suítes novas + regressão) e verificação visual ao vivo nos 2 temas.


---

# Plano da Etapa E23 (PDCA) — Blindagem Definitiva do Cytoscape & Filtro Dev HMR

## Tabela das 5 Fronteiras (`E23`)
- **Leitura:** `isTransientViteHmrNoise` inspeciona `message`, `stack` e `filename` apenas em memória antes de gravar no ring-buffer `nexomente_error_history_v1`.
- **Tempo:** `forceLayout` com `animate: 'end'` remove o loop `requestAnimationFrame(_frame)` não-cancelável do `cose`; `safeDestroyCy` instala no-ops síncronos imediatamente após `cy.destroy()` para absorver qualquer callback assíncrono residual no frame seguinte.
- **Estado:** `cy._private.batchNotifications` é esvaziado e `cy._private.batchCount = 0` após `cy.destroy()` para não reter referências a elementos do grafo na memória.
- **Módulo:** Fronteira estrita em `app/src/components/graph/cyLifecycle.js`, `app/src/pages/Graph.jsx`, `app/src/core/errorCenter.js` e testes `cytoscapeLifecycleE17.test.js` + `errorCenter.test.js`.
- **Ciclo:** Nenhuma migration SQLite; rollback via `git revert --no-commit e22.1-fechada..e23-fechada`.


---

# Plano da Etapa E24 (PDCA) — Padrões shadcn.io Nativos: Dashboard (Heatmap + Anéis) & Copiloto (Contexto, Raciocínio, Fontes)

## Tabela das 5 Fronteiras (`E24`)
- **Leitura:** componentes recebem props derivadas de `useDBStore`/`useNotes`/`useFlashcards`; tokens estimados por `ceil(chars/4)`; `sources`/`reasoning` lidos de mensagens com sanitização de schema.
- **Tempo:** animações respeitam `prefers-reduced-motion`; `CopilotReasoning` segue `isStreaming` sem timers.
- **Estado:** sem migration SQLite; `copilotThreads.sanitizeMessage` preserva aditivamente `sources` (≤10) e `reasoning` (≤4000 chars).
- **Módulo:** `lib/dashboardMetrics.js`, `lib/ai/copilotInsights.js`, `GoalRingsCard.jsx`, `ActivityHeatmap.jsx`, `AIMemoryIndicator.jsx`, `CopilotReasoning.jsx`, `CopilotSources.jsx`, `AICopilotDrawer.jsx`, `Dashboard.jsx`, `i18n.js`.
- **Ciclo:** rollback `git revert --no-commit e23-fechada..e24-fechada`; ADR-0020.

## Fatias
1. P0: ADR-0020, plan, threat model.
2. D1 (Dashboard): heatmap temático + `GoalRingsCard` + i18n + testes.
3. D2 (Copiloto): ContextMeter, Reasoning, Sources, IME + i18n + testes.
4. D3: MAPA.md/mapa.json, `mapa:check`, eslint, vitest, build, `/check`.

---

# Plano da Etapa E25 (PDCA) — Confiança, UX & Onboarding (pós-MiroFish)

## Tabela das 5 Fronteiras (`E25`)
- **Leitura:** lembretes leem `nexomente_notif_study`, `nexomente_notif_time`, `nexomente_notif_last_sent` e `dueCount`; merge lê SQLite binário em memória (`sql.js`) ou JSON legado/cifrado; onboarding lê contagem de notas/cards + `nexomente_onboarding_choice`; UI lê `showDojo`/`showKora`/`theme` de `useUIStore`.
- **Tempo:** `setInterval` de 60s em `App.jsx` com cleanup no desmonte e deduplicação diária (`nexomente_notif_last_sent`); Tour Breve aguarda escolha do vault vazio antes de disparar.
- **Estado:** sem migration de schema SQLite; novas chaves `localStorage` exclusivamente aditivas (`nexomente_notif_time`, `nexomente_notif_last_sent`, `nexomente_onboarding_choice`, `nexomente_ai_onboarding_done`, `nexomente_show_dojo`, `nexomente_show_kora`); merge SQLite transacional (`BEGIN`/`COMMIT`/`ROLLBACK`).
- **Módulo:** novos módulos puros `app/src/lib/reminders/studyReminders.js`, `app/src/lib/storage/backupMerge.js`, `app/src/lib/ai/aiDiagnostics.js` e componente `app/src/components/ai/AIOnboardingCard.jsx`; integração mínima em `App.jsx`, `Dashboard.jsx`, `BasicSettingsView.jsx`, `DataBackupSettings.jsx`, `AICopilotDrawer.jsx`, `AIProviderSettings.jsx`, `Sidebar.jsx`, `BottomNav.jsx`, `MermaidViewer.jsx`, `MiniTimerWidget.jsx`, `useUIStore.jsx`, `appDefaults.js`, `Notas.jsx`, `Flashcards.jsx`, `i18n.js`.
- **Ciclo:** rollback `git revert --no-commit e24-fechada..e25-fechada`; `ADR-0021`.

## Fatias Atômicas (`D1..D6`)
1. **D1 (`RF-E25-01`):** `studyReminders.js` + `BasicSettingsView.jsx` (horário, `Notification API`, `.ics`) + timer em `App.jsx` + `remindersE25.test.js`.
2. **D2 (`RF-E25-04`, `RNF-E25-02`):** `backupMerge.js` + `DataBackupSettings.jsx` (Mesclar padrão / Substituir c/ snapshot prévio) + `backupMergeE25.test.js`.
3. **D3 (`RF-E25-02`):** `useUIStore.jsx` (`onboardingChoice`) + card de boas-vindas em `Dashboard.jsx` (*"Carregar 20 Filósofos"* / *"Começar do zero"*) + gate do Tour em `App.jsx` + `onboardingE25.test.jsx`.
4. **D4 (`RF-E25-03`):** `appDefaults.js` (`getDefaultAIProvider`) + `aiDiagnostics.js` + `AIOnboardingCard.jsx` em `AICopilotDrawer.jsx` + diagnóstico CORS em `AIProviderSettings.jsx` + `aiOnboardingE25.test.jsx`.
5. **D5 (`RF-E25-05`, `RF-E25-06`):** `BottomNav.jsx` (5 abas `≥ 11px` + `Menu`), `Sidebar.jsx` (touch-safe + toggles), `BasicSettingsView.jsx` (`showDojo`/`showKora`), `Dashboard.jsx` (respeita `showDojo`) + `navigationE25.test.jsx` + `modulesToggleE25.test.jsx`.
6. **D6 (`RF-E25-07`, `RF-E25-08`):** `MermaidViewer.jsx` e `MiniTimerWidget.jsx` em tokens `--nx-*` nos 2 temas + migração de toasts/strings PT residuais para `i18n.js` (`pt-BR`/`en-US`/`es-ES`).

---

# Plano da Etapa E26 (PDCA) — Portabilidade Real (`.md`/`.zip` & `.apkg`, `BUR-29`)

## Tabela das 5 Fronteiras (`E26`)
- **Leitura:** lê notas/pastas de `useDBStore` (export) e bytes `.apkg` via `File.arrayBuffer()` (import); nenhuma escrita em disco além do download disparado pelo usuário.
- **Tempo:** descompactação/compactação assíncrona sob demanda sem bloquear o boot inicial.
- **Estado:** sem migration SQLite; import `.apkg` reutiliza `createCard` existente com deduplicação opcional.
- **Módulo:** `app/src/lib/storage/zipCodec.js`, `app/src/lib/storage/markdownExport.js`, `app/src/lib/storage/ankiApkgImporter.js`; integração mínima em `DataBackupSettings.jsx`, `ImporterModal.jsx`, `i18n.js`.
- **Ciclo:** rollback `git revert --no-commit e25.1-fechada..e26-fechada`; `ADR-0022`.

---

# Plano da Etapa E27 (PDCA) — Sync Incremental Opt-In E2EE (`BUR-30`)

## Tabela das 5 Fronteiras (`E27`)
- **Leitura:** exporta snapshot SQLite ativo + `copilotThreads`, cifra com senha E2EE; pull valida SHA-256 antes de abrir em `sql.js`.
- **Tempo:** operações manuais explícitas (Push / Pull) + status da última sincronização; sem polling oculto em background.
- **Estado:** sem migration SQLite; apenas metadados `nexomente_sync_meta_v1` (nunca senha) em `localStorage`; senha WebDAV em `secureStorage` (`safeStorage`/AES-GCM).
- **Módulo:** `app/src/lib/storage/syncEngine.js`, `electron/ipc/syncHandlers.js` (2 novos canais: `sync:readFile`, `sync:writeFile`), `app/src/components/settings/SyncSettings.jsx`; integração mínima em `electron/main.js`, `electron/preload.js`, `electron/ipc/windowHandlers.js` (`syncFolder` em `ALLOWED_CONFIG_KEYS`), `AdvancedSettingsFocusView.jsx`, `i18n.js`.
- **Ciclo:** rollback `git revert --no-commit e26-fechada..e27-fechada`; `ADR-0023`.
