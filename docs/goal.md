# Meta do Ciclo 10 (PDCA) — Configurações Básicas & Modo Foco Avançado

## Metas Mensuráveis
1. **Visão Básica Limpa:** 100% dos controles técnicos ocultos por padrão em `Settings.jsx`, restando apenas Perfil, Aparência, Idioma, Lembretes e o gatilho `"Avançado"`.
2. **Imersão Total sem Abas:** 100% do shell global (`Sidebar`, `Header`, `BottomNav`, `AICopilotDrawer`) removido do DOM enquanto `advancedSettingsOpen === true`, com único retorno visual pela seta `←` no canto superior esquerdo.
3. **Zero Regressão Funcional:** Todas as 9 asserções empíricas de configuração de IA (`settingsEmpirical.test.jsx`) + FSRS + Backup/Reset mantidas 100% funcionais dentro do modo Avançado.
4. **Qualidade:** `npm run mapa:check` 100% íntegro, 0 erros no ESLint, `vite build` verde e 100% dos testes Vitest passando.
