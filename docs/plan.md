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
