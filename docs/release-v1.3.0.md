# Checklist & Plano de Release — NexoMente `v1.3.0` (Animação no Chat & Tour Guiado Breve/Completo — `E22`)

- **Data:** 2026-12-13
- **Baseline de código:** tag fechada `e22-fechada` (`fcebcb5`), sobre `v1.2.2` (`73fdacd`), branch `master`
- **Versão SemVer:** `1.3.0` (`package.json`, `package-lock.json`, `errorCenter.js`, `errorExport.js`, `README.md`)
- **Escopo consolidado (`E22` — [ADR-0018](adr/0018-animacao-chat-e-tour-guiado-e22.md), tag `e22-fechada`):**
  - **Animação adaptativa na reprodução de respostas do chat:** `app/src/hooks/useAnimatedStreamText.js` + `app/src/components/ai/AnimatedCopilotText.jsx` integrados ao `AICopilotDrawer.jsx`, com typewriter suave a ~60fps (`rAF`), fatiamento seguro de `[[WikiLinks]]` e KaTeX `$...$`, indicador pré-token, botão **"Mostrar tudo"**, respeito a `prefers-reduced-motion: reduce` e toggle persistente em Configurações (`nexomente_chat_animation`).
  - **Tour Breve (1º acesso — 6 passos) & Tour Completo em Configurações (11 passos):** `app/src/lib/tour/tourSteps.js` + `app/src/components/tour/AppTourOverlay.jsx` (`React.lazy` em `App.jsx`) + card **"Guia & Tour do App"** em `BasicSettingsView.jsx` + âncoras `data-tour` em `Sidebar.jsx` e `Header.jsx`, com navegação automática entre abas, algoritmo anti-sobreposição geométrica (`computeTooltipPosition`) e `69` chaves i18n pareadas em `pt-BR`/`en-US`/`es-ES`.

---

## 1. Pré-voo da Release `v1.3.0` (`2026-12-13`)

| Item | Evidência / Artefato | Status |
|---|---|---|
| **Etapa fechada (`/check` + `/act`)** | Tag `e22-fechada` (`fcebcb5`), `ADR-0018` e retrospectiva em `docs/retro/etapa-22.md` | ✅ Validado |
| **Versão SemVer** | `package.json`, `package-lock.json` (`1.3.0`), `errorCenter.js`, `errorExport.js` e `README.md` validados via Node (`exit code 0`) | ✅ Validado |
| **Changelog** | `CHANGELOG.md` atualizado com seção `[1.3.0] — 2026-12-13` | ✅ Validado |
| **Integridade do Mapa (`npm run mapa:check`)** | `96` arquivos e `22` canais IPC `100%` sincronizados (`exit code 0`) | ✅ Validado |
| **Linter (`eslint --max-warnings 0`)** | `0` erros e `0` warnings nos 11 arquivos da `E22`, `errorCenter.js` e `errorExport.js` (`exit code 0`) | ✅ Validado |
| **Testes Automatizados (`vitest`)** | `9/9` suítes / `53/53` testes verdes (`tourAndChatAnimationE22`, `i18nParity`, `copilotE19`, `preloadContract`, `useUIStore`, `settingsFocusMode`, `settingsEmpirical`, `copilotLongResponse`, `smoke`) | ✅ Validado |
| **Validação Visual ao Vivo (`browser`)** | `http://localhost:5174` (`1280x800`): `0` erros console/CSP, `overlaps: false` e `cardInsideViewport: true` nos temas `vanilla` e `roasted` | ✅ Validado |

---

## 2. Feature Flags, Migrations & Plano de Rollback

- **Migrations:** nenhuma alteração de schema SQLite nem migrations destrutivas (`nexomente_tour_v1_status` e `nexomente_chat_animation` salvos de forma aditiva em `localStorage`).
- **Feature Flags:** `FEATURE_ADVANCED_FOCUS_MODE = true` em `app/src/pages/Settings.jsx` e preferência `chatResponseAnimation` ajustável pelo usuário em Configurações Básicas.
- **Empacotamento Windows (NSIS leve):** `extraResources` mantém apenas `assets/models` (sem `.gguf`), preservando o instalador `< 2 GB` + correções de boot desktop da `E21` (`vault:loadWasm`, warmup GGUF condicional e `HardwareDetector` assíncrono).
- **Rollback validado:**
  - Código: `git checkout v1.2.2` ou `git revert --no-commit v1.2.2..v1.3.0`
  - Vault desktop: restaurar `nexomente-vault.sqlite.bak1..3` em `app.getPath('userData')`.

---

## 3. Comandos no Windows PowerShell (Empacotamento & Publicação)

1. **Gerar o instalador NSIS (`NexoMente Setup 1.3.0.exe`) e `SHA256SUMS.txt`:**
   ```powershell
   cd "C:\Users\bruno\Documents\nexomente"
   powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1
   ```
2. **Publicar `master` e todas as tags locais pendentes (`e21-fechada`, `v1.2.2`, `e22-fechada`, `v1.3.0`) no GitHub:**
   ```powershell
   git push origin master e21-fechada v1.2.2 e22-fechada v1.3.0
   ```
3. **Criar/anexar na GitHub Release `v1.3.0`:**
   - Abrir https://github.com/bruno-felipe-conte/nexomente/releases/new?tag=v1.3.0 e anexar `dist-electron\NexoMente Setup 1.3.0.exe` e `dist-electron\SHA256SUMS.txt`.
