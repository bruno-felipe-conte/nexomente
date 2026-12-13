# Checklist & Plano de Release — NexoMente `v1.2.0` (Copiloto Threads, `[[WikiLinks]]` & Hardening E18)

- **Data:** 2026-12-13
- **Baseline de código:** tag fechada `e19-fechada` (`146e61e`), sobre `e18-fechada` (`v1.1.3`), branch `master`
- **Versão SemVer:** `1.2.0` (`package.json`, `package-lock.json`, `errorCenter.js`, `errorExport.js`, `README.md`)
- **Escopo consolidado:**
  - **Etapa `E19` ([ADR-0015](adr/0015-copiloto-threads-contexto-e19.md)):** Histórico persistente de conversas (`copilotThreads.js`), exportar conversa como Nota Markdown, citações clicáveis `[[Nota]]`, menção cruzada `@nota`, compactação determinística de contexto para o Gemma 4 local, inserção direta no cursor ativo do TipTap e inclusão no backup JSON/cifrado.
  - **Etapa `E18` ([ADR-0014](adr/0014-hardening-runtime-electron-fuses-e18.md)):** Upgrade `electron@45.7.0` / `vite@8.4.2` / `electron-builder@26.18.1`, gate SCA no CI, Electron Fuses (`afterPack-fuses.js`), backup cifrado opt-in (`AES-256-GCM`) e `execFileSync` em `hardwareDetector.js`.

---

## 1. Pré-voo da Release `v1.2.0` (`2026-12-13`)

| Item | Evidência / Artefato | Status |
|---|---|---|
| **Etapa fechada (`/check` + `/act`)** | Tag `e19-fechada` (`146e61e`), `ADR-0015` e retrospectiva em `docs/retro/etapa-19.md` | ✅ Validado |
| **Versão SemVer** | `package.json`, `package-lock.json`, `errorCenter.js`, `errorExport.js` e `README.md` em `1.2.0` | ✅ Validado |
| **Changelog** | `CHANGELOG.md` atualizado com seção `[1.2.0] — 2026-12-13` | ✅ Validado |
| **Integridade do Mapa (`npm run mapa:check`)** | `94` arquivos e `21` canais IPC `100%` sincronizados (`exit code 0`) | ✅ Validado |
| **Linter (`npx eslint ... --max-warnings 0`)** | `0` erros e `0` warnings (`exit code 0`) | ✅ Validado |
| **Testes Vitest** | `5/5` suítes / `25/25` testes (`copilotE19`, `i18nParity`, `securityE18`, `securityE17`, `preloadContract`); suíte integral `jsdom` executada no runner Linux do GitHub Actions | ✅ Validado |
| **Build & Browser ao Vivo** | `npx vite build` (`dist/assets/index-BJo39yea.js` = `331.84 kB`, `< 600 kB`) + revalidação visual (`final_step_214.png`) com `0` erros de console/CSP/rede | ✅ Validado |

---

## 2. Comandos de Publicação (PowerShell Autenticado)

```powershell
cd C:\Users\bruno\Documents\nexomente
git push origin master e18-fechada v1.1.3 e19-fechada v1.2.0
```

Para gerar o instalador Windows Desktop já com os Electron Fuses gravados pelo `afterPack`:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1
```
