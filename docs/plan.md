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
