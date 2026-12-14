# Checklist & Plano de Release — NexoMente `v1.3.1` (Hotfix `E22.1` — Copiloto & CI `541/541`)

- **Data:** 2026-12-14
- **Baseline de código:** tag fechada `e22.1-fechada` (`6f72f60`), sobre `v1.3.0` (`dab010a`), branch `master`
- **Versão SemVer:** `1.3.1` (`package.json`, `package-lock.json`, `errorCenter.js`, `errorExport.js`, `README.md`)
- **Escopo consolidado (`E22.1` — tag `e22.1-fechada`):**
  - **Exibição imediata de erros/fallback no Copiloto:** `animate: false` no `catch` de `executeSend` em `app/src/components/ai/AICopilotDrawer.jsx` + asserção contratual em `app/src/test/tourAndChatAnimationE22.test.js`, restaurando 100% de aprovação na suíte completa do CI (`63/63` suítes / `541/541` testes).
  - **Atualização de métricas & limpeza de build:** `README.md` atualizado para `v1.3.1` e **`541 testes` *(63 suítes)***; instaladores antigos `1.2.1`/`1.2.2` removidos de `dist-electron/`.

---

## 1. Pré-voo da Release `v1.3.1` (`2026-12-14`)

| Item | Evidência / Artefato | Status |
|---|---|---|
| **Etapa fechada (`/check` + `/act`)** | Tag `e22.1-fechada` (`6f72f60`) e adendo em `docs/retro/etapa-22.md` | ✅ Validado |
| **Versão SemVer** | `package.json`, `package-lock.json` (`1.3.1`), `errorCenter.js`, `errorExport.js` e `README.md` validados via Node (`exit code 0`) | ✅ Validado |
| **Changelog** | `CHANGELOG.md` atualizado com seção `[1.3.1] — 2026-12-14` | ✅ Validado |
| **Integridade do Mapa (`npm run mapa:check`)** | `96` arquivos e `22` canais IPC `100%` sincronizados (`exit code 0`) | ✅ Validado |
| **Linter (`eslint app/src/ electron/ --max-warnings 0`)** | `0` erros e `0` warnings em todo o projeto (`exit code 0`) | ✅ Validado |
| **Suíte Completa de Testes (`vitest run`)** | `63 passed (63)` suítes / `541 passed (541)` testes em `32.44s` (`exit code 0`) | ✅ Validado |

---

## 2. Plano de Rollback

- **Migrations:** nenhuma alteração de schema SQLite.
- **Rollback validado:** `git checkout v1.3.0` ou `git revert --no-commit v1.3.0..v1.3.1`.

---

## 3. Empacotamento Windows (Opcional para atualizar o número `1.3.1` no `.exe`) & GitHub Release

1. **Gerar `NexoMente Setup 1.3.1.exe` + `SHA256SUMS.txt`:**
   ```powershell
   cd "C:\Users\bruno\Documents\nexomente"
   powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1
   ```
2. **Anexar na GitHub Release `v1.3.1`:**
   - https://github.com/bruno-felipe-conte/nexomente/releases/new?tag=v1.3.1
