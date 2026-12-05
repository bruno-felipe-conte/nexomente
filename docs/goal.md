# Meta do Ciclo 10 (PDCA) — Configurações Básicas & Modo Foco Avançado

## Metas Mensuráveis
1. **Visão Básica Limpa:** 100% dos controles técnicos ocultos por padrão em `Settings.jsx`, restando apenas Perfil, Aparência, Idioma, Lembretes e o gatilho `"Avançado"`.
2. **Imersão Total sem Abas:** 100% do shell global (`Sidebar`, `Header`, `BottomNav`, `AICopilotDrawer`) removido do DOM enquanto `advancedSettingsOpen === true`, com único retorno visual pela seta `←` no canto superior esquerdo.
3. **Zero Regressão Funcional:** Todas as 9 asserções empíricas de configuração de IA (`settingsEmpirical.test.jsx`) + FSRS + Backup/Reset mantidas 100% funcionais dentro do modo Avançado.
4. **Qualidade:** `npm run mapa:check` 100% íntegro, 0 erros no ESLint, `vite build` verde e 100% dos testes Vitest passando.

---

# Meta da Etapa E11 (PDCA) — Correções P0 de Persistência, Backup/Restore e Streaming Desktop

## Metas Mensuráveis
1. **Persistência Real em Arquivo no Desktop (`AUD-01`, `ADR-0008`):** 100% das gravações no Electron persistidas em `nexomente-vault.sqlite` via `vault:load`/`vault:save`/`vault:purge` com escrita atômica e rotação `.bak1..3`.
2. **Backup/Restore Seguro ≥ 10 MB (`AUD-04`):** Exportação lê bytes do engine ativo (`getDB().export()`) e restauração valida cabeçalho `"SQLite format 3"` sem depender de `localStorage`, passando em teste com payload ≥ 10 MB e zero `QuotaExceededError`.
3. **Streaming Token-a-Token no Desktop (`AUD-02`):** `electron/preload.js` expõe `on(channel, cb)` restrito por allowlist (`ai:stream:*`) com cleanup funcional, validado em teste de contrato IPC cobrindo 100% das chamadas `window.electronAPI.*` de `app/src/`.
4. **Paridade SRS Documentada (`AUD-03`):** Teste automatizado valida `ankiSrsEngine` como fonte canônica do renderer e documenta remoção de `sm2.js` legado na `E13`.
5. **Qualidade:** `npm run mapa:check` 100% íntegro, `eslint --quiet` com 0 erros, `vite build` verde e 100% dos testes Vitest passando.
