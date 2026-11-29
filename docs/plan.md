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
