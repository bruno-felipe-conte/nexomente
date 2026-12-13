# Checklist & Plano de Release — NexoMente `v1.1.3` (Hardening Runtime, Fuses & Backup Cifrado)

- **Data:** 2026-12-13
- **Baseline de código:** tag fechada `e18-fechada` (`2fbc2c7`), branch `master`
- **Versão SemVer:** `1.1.3` (`package.json`, `package-lock.json`, `errorCenter.js`, `errorExport.js`, `README.md`)
- **Escopo consolidado:** Fechamento de `BUR-27` (`SEC-03`) e `BUR-28` (`SEC-12` / `SEC-13`) conforme [ADR-0014](adr/0014-hardening-runtime-electron-fuses-e18.md).

---

## 1. Pré-voo da Release `v1.1.3` (`2026-12-13`)

| Item | Evidência / Artefato | Status |
|---|---|---|
| **Etapa fechada (`/check` + `/act`)** | Tag `e18-fechada` (`2fbc2c7`), `ADR-0014` e retrospectiva em `docs/retro/etapa-18.md` | ✅ Validado |
| **Versão SemVer** | `package.json`, `package-lock.json`, `errorCenter.js`, `errorExport.js` e `README.md` em `1.1.3` | ✅ Validado |
| **Changelog** | `CHANGELOG.md` atualizado com seção `[1.1.3] — 2026-12-13` | ✅ Validado |
| **Gate SCA (`npm audit`)** | `npm audit --omit=dev --audit-level=critical` (`exit 0`) + novo gate dedicado `SCA Audit (Electron & Vite High/Critical)` em `.github/workflows/ci.yml` (`ELECTRON_VITE_SCA_OK`, `exit 0`) | ✅ Validado |
| **Integridade do Mapa (`npm run mapa:check`)** | `93` arquivos e `21` canais IPC `100%` sincronizados (`exit 0`) | ✅ Validado |
| **Linter & Sintaxe** | `npx eslint app/src/ electron/ --max-warnings 0` (`0/0`) + `node --check` (`17/17 OK` incluindo `scripts/afterPack-fuses.js` e `electron/ai/hardwareDetector.js`) | ✅ Validado |
| **Testes Vitest** | `securityE18.test.js` (`4/4`) + suítes de regressão (`29/29`) em `--environment node --no-isolate --maxWorkers=1`; suíte integral `jsdom` executada no runner Linux do GitHub Actions | ✅ Validado |
| **Build & Browser ao Vivo** | `npx vite build` (`vite 8.4.2`, `dist/assets/index-CWY4b56x.js` = `323K`) + navegação em `Dashboard`, `Notas`, `Grafo` e `Configurações → Avançado → Dados & Backup` com `0` erros de console/CSP/rede | ✅ Validado |

---

## 2. Feature Flags, Fuses & Compatibilidade (100% Aditivos)
- **Electron Fuses (`scripts/afterPack-fuses.js`):** aplicados no `afterPack` do `electron-builder` (`RunAsNode=false`, `EnableNodeCliInspectArguments=false`, `OnlyLoadAppFromAsar=true`, `EnableCookieEncryption=true`).
- **Backup Cifrado Opt-In (`app/src/lib/storage/backupCrypto.js`):** formato `nexomente-enc-v1` (AES-256-GCM + PBKDF2-SHA256 `250000` iterações) com restauração retrocompatível de backups JSON não cifrados.
- **Nenhuma migration destrutiva de banco SQLite.**

---

## 3. Comandos de Publicação (PowerShell Autenticado)

```powershell
cd C:\Users\bruno\Documents\nexomente
git push origin master e18-fechada v1.1.3
```

Para gerar o instalador Windows Desktop já com os Electron Fuses gravados pelo `afterPack`:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1
```
