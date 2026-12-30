# Retrospectiva da Etapa E25 — Confiança, UX & Onboarding (pós-MiroFish)

- **Data:** 2026-12-30
- **ADR:** [0021-confianca-ux-onboarding-e25.md](../adr/0021-confianca-ux-onboarding-e25.md)
- **Origem:** [analise-mirofish.md](../analise-mirofish.md) (simulação 360° real no MiroFish)
- **Baseline anterior:** `e24-fechada` (`bd5a144`)

## O que foi entregue
1. **Lembretes Reais + Agenda `.ics` (`RF-E25-01`):** `studyReminders.js` (RFC 5545 sanitizado contra CRLF, deduplicação diária via `nexomente_notif_last_sent`, `Notification API`), seletor de horário e botão **"Adicionar rotina à Agenda (`.ics`)"** em `BasicSettingsView.jsx`, agendador leve de 60s em `App.jsx`.
2. **Backup Não-Destrutivo (`RF-E25-04`, `RNF-E25-02`):** `backupMerge.js` com transação `BEGIN`/`COMMIT`/`ROLLBACK` mesclando ausentes e resolvendo conflitos por `atualizado_em`/`updated_at` mais recente; modo **Mesclar** como padrão e **Substituir tudo** com snapshot automático prévio em `DataBackupSettings.jsx`.
3. **1º Acesso Acolhedor (`RF-E25-02`):** card de boas-vindas no Dashboard vazio (*"Carregar 20 Filósofos"* / *"Começar do zero"*) e disparo do Tour Breve apenas após a escolha.
4. **IA Híbrida Guiada (`RF-E25-03`):** `getDefaultAIProvider()` por ambiente (`http` Web SPA / `embedded` Electron via `window.electronAPI?.embeddedChat`), `aiDiagnostics.js` (diagnóstico CORS/porta/401 sem expor chaves), `AIOnboardingCard.jsx` no `AICopilotDrawer.jsx` e card de diagnóstico em `AIProviderSettings.jsx`.
5. **Ergonomia Mobile & Módulos Opcionais (`RF-E25-05`, `RF-E25-06`):** `BottomNav.jsx` reduzido de 6 para **5 abas (`text-[11px]`)** com popover `Menu` (`Dojo`/`Configurações`), `Sidebar.jsx` touch-safe (`hover: none / pointer: coarse`) e toggles `showDojo`/`showKora` em `BasicSettingsView.jsx`.
6. **Tema Claro & `i18n` (`RF-E25-07`, `RF-E25-08`):** `MermaidViewer.jsx` e `MiniTimerWidget.jsx` migrados para tokens `--nx-*` nos temas `vanilla` (*Papel & Café*) e `roasted` (*Café Torrado*), e `+83` chaves adicionadas em `pt-BR`/`en-US`/`es-ES`.

## Evidências de Verificação (`/check`)
- `npm run mapa:check`: **exit 0** (`106` arquivos / `22` canais IPC).
- `npx eslint app/src/ electron/ --max-warnings 0`: **0 erros / 0 warnings**.
- `npx vitest run --maxWorkers=2` (Windows): `68/71` verdes na rodada inicial; corrigidos os 3 pontos abaixo e re-executados (`5/5` suítes / `33/33` testes verdes).
- `npx vite build`: **exit 0** (`dist/assets/index-BcIwfHc3.js` = `379,66 kB` < `600 kB`).
- Browser ao vivo (`http://127.0.0.1:5175/`): Desktop `1280×800` (`vanilla` e `roasted`, Configurações + `.ics` + toggles Dojo/Kora + `AIOnboardingCard`) e Mobile `390×844` (`BottomNav` 5 abas sem sobreposição + popover `Menu`), `0` erros console/CSP/rede (`final_step_24.png`).

## 5 Porquês (falhas detectadas no `/check` e corrigidas)
1. **Por que `preloadContract.test.js` falhou?** O helper novo usava `window.electronAPI?.ai`, propriedade inexistente no `preload.js`.
2. **Por que foi escrito `?.ai`?** Suposição de namespace agrupado em vez de checar `electron/preload.js` antes.
3. **Como foi corrigido?** Trocado para `typeof window.electronAPI?.embeddedChat === 'function'` em `appDefaults.js`, `aiDiagnostics.js` e `aiOnboardingE25.test.jsx`.
4. **Por que `navigationE25.test.jsx` e `mermaidViewer.test.jsx` falharam?** O `AnimatePresence` mantém o popover montado brevemente até o `exit` terminar (faltou `await waitFor`), e o teste antigo `mermaidViewer.test.jsx` ainda travava o contrato antigo `#0f172a` pré-migração `--nx-*`.
5. **Ação preventiva:** sempre conferir o contrato de `preload.js` ao referenciar `window.electronAPI.*` e atualizar testes de contrato visual quando tokens de tema são migrados intencionalmente.

## Rollback
`git revert --no-commit e24-fechada..e25-fechada`
