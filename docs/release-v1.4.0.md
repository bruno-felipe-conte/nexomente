# Checklist & Plano de Release — NexoMente `v1.4.0` (Etapas `E24`..`E27`)

- **Data:** 2026-12-30
- **Baseline de código:** tag fechada `e27-fechada` (`08f201f`), sobre `v1.3.2`, branch `master`
- **Versão SemVer:** `1.4.0` (`package.json`, `package-lock.json`, `errorCenter.js`, `errorExport.js`, `README.md`, `docs/mapa.json`)
- **Escopo consolidado (`E24`, `E25`, `E25.1`, `E26`, `E27`):**
  - **`E24` (`ADR-0020`, `e24-fechada`):** padrões shadcn.io nativos no Dashboard (`ActivityHeatmap`, `GoalRingsCard`) e Copiloto (`AIMemoryIndicator`, `CopilotReasoning`, `CopilotSources`, proteção IME).
  - **`E25` (`ADR-0021`, `e25-fechada`) & `E25.1` (`e25.1-fechada`):** lembretes locais reais + `.ics`, merge SQLite não-destrutivo no backup + snapshot prévio, card *"20 Filósofos"* no 1º acesso, `AIOnboardingCard` + diagnóstico CORS/porta, `BottomNav` 5 abas (`≥ 11px`) + atalho `Kora` no popover `Menu` sem botão redundante no Header mobile, toggles opt-in Dojo/Kora, `MermaidViewer`/`MiniTimerWidget` em tokens `--nx-*` e paridade `i18n`.
  - **`E26` (`ADR-0022`, `e26-fechada`, `BUR-29`):** exportação do Vault em Markdown (`.md`/`.zip` via `zipCodec.js` zero-dep) e importação de baralhos Anki (`.apkg` Basic/Cloze via `sql.js`).
  - **`E27` (`ADR-0023`, `e27-fechada`, `BUR-30`):** sincronização multi-dispositivo opt-in E2EE (`syncEngine.js`, `SyncSettings.jsx`, `electron/ipc/syncHandlers.js` com `sync:readFile`/`sync:writeFile` confinados e 3 transportes: arquivo cifrado, pasta sincronizada e WebDAV HTTPS/loopback).

---

## 1. Pré-voo da Release `v1.4.0` (`2026-12-30`)

| Item | Evidência / Artefato | Status |
|---|---|---|
| **Etapas fechadas (`/check` + `/act`)** | Tags `e24-fechada`, `e25-fechada`, `e25.1-fechada`, `e26-fechada`, `e27-fechada` | ✅ Validado |
| **Versão SemVer** | `package.json`, `package-lock.json` (`1.4.0`), `errorCenter.js`, `errorExport.js`, `docs/mapa.json` e `README.md` | ✅ Validado |
| **Changelog** | `CHANGELOG.md` atualizado com seção `[1.4.0] — 2026-12-30` | ✅ Validado |
| **Integridade do Mapa (`npm run mapa:check`)** | `112` arquivos e `24` canais IPC `100%` sincronizados (`exit code 0`) | ✅ Validado |
| **Linter (`eslint app/src/ electron/ --max-warnings 0`)** | `0` erros e `0` warnings em todo o projeto (`exit code 0`) | ✅ Validado |
| **SCA Crítico (`npm audit --omit=dev --audit-level=critical`)** | `0` críticas (`exit code 0`; `7` residuais: `1` high, `4` moderate, `2` low — `axios`/`semver` não-críticas + `BUR-26`) | ✅ Validado |
| **Suíte Completa de Testes (`vitest run --maxWorkers=2`)** | `75 passed (75)` suítes / `593 passed (593)` testes em `85.60s` (`exit code 0`) | ✅ Validado |
| **Build de Produção (`vite build`)** | `dist/assets/index-DvV1vpZs.js` = `387.61 kB` (`gzip: 123.95 kB`, `< 600 kB`, `5.90s`, `exit code 0`) | ✅ Validado |

---

## 2. Plano de Rollback

- **Migrations:** nenhuma migration destrutiva de schema SQLite; todas as evoluções (`E24`..`E27`) são aditivas e compatíveis com backups JSON e cifrados AES-256-GCM legados.
- **Canais IPC:** apenas 2 canais aditivos (`sync:readFile`, `sync:writeFile`), isolados em `electron/ipc/syncHandlers.js` e `ALLOWED_CONFIG_KEYS` (`syncFolder`).
- **Rollback validado:** `git checkout v1.3.2` ou `git revert --no-commit v1.3.2..v1.4.0`.

---

## 3. Empacotamento Windows (Opcional para gerar instalador `1.4.0`) & GitHub Release

1. **Gerar `NexoMente Setup 1.4.0.exe` + `SHA256SUMS.txt`:**
   ```powershell
   cd "C:\Users\bruno\Documents\nexomente"
   powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1
   ```
2. **Publicar tag e anexar na GitHub Release `v1.4.0`:**
   - Após aprovação explícita: `git push origin master --tags`
   - https://github.com/bruno-felipe-conte/nexomente/releases/new?tag=v1.4.0
