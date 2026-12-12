# Checklist & Plano de Release — NexoMente `v1.1.2` (Release de Segurança)

- **Data:** 2026-12-09 (atualizado em 2026-12-12 com `E17.1`)
- **Baseline de código:** tag fechada `e17-fechada` (`c5a4a09`) + hotfix `E17.1` (`bd9a1e3`), branch `master`
- **Versão SemVer:** `1.1.2` (`package.json`, `package-lock.json`, `errorCenter.js`, `errorExport.js`, `diagnosticsStorage.js`, `README.md`)
- **Escopo consolidado:** Fechamento de **10 achados da Auditoria Master de Segurança** (`SEC-01`, `SEC-02`, `SEC-04`, `SEC-05`, `SEC-06`, `SEC-07`, `SEC-08`, `SEC-09`, `SEC-10`, `SEC-11`, `ADR-0013`) + 6 relatórios formais em `docs/auditoria-seguranca/` + **hotfix `E17.1`** (destruição segura do Cytoscape em `app/src/components/graph/cyLifecycle.js`, commit `bd9a1e3`).

---

## 1. Pré-voo da Release `v1.1.2` (`2026-12-09`)

| Item | Evidência / Artefato | Status |
|---|---|---|
| **Etapa fechada (`/check` + `/act`)** | Tag `e17-fechada` (`c5a4a09`), `ADR-0013` e retrospectiva em `docs/retro/etapa-17.md` | ✅ Validado |
| **Versão SemVer** | `package.json`, `package-lock.json`, metadados diagnósticos (`errorCenter.js`, `errorExport.js`, `diagnosticsStorage.js`) e `README.md` em `1.1.2` | ✅ Validado |
| **Changelog** | `CHANGELOG.md` atualizado com seção `[1.1.2] — 2026-12-09` | ✅ Validado |
| **Gate SCA (`npm audit --omit=dev --audit-level=critical`)** | `exit code 0` — `0` críticas (`5` residuais upstream em `BUR-26`; upgrade `electron`/`vite` isolado em `BUR-27` / `E18`) | ✅ Validado |
| **Integridade do Mapa (`npm run mapa:check`)** | `93` arquivos (`cyLifecycle.js` incluso) e `21` canais IPC (`secrets:get/set/delete` inclusos) `100%` sincronizados (`exit code 0`) | ✅ Validado |
| **Linter (`npx eslint app/src/ electron/ --max-warnings 0`)** | `0` erros e `0` warnings (`exit code 0`) | ✅ Validado |
| **Sintaxe Electron Main/Preload (`node --check`)** | `15/15` arquivos (`main.js`, `preload.js`, `logger.js`, `electron/ipc/*.js`, `electron/ipc/utils/*.js`) válidos (`exit code 0`) | ✅ Validado |
| **Auditoria de Segredos / Binários (`origin/master..HEAD`)** | Zero arquivos `.env`, `.sqlite`, `.db`, `.pem`, `.key`, `.gguf` ou `.exe` no diff (`ZERO_SECRETS_OR_BINARIES`) | ✅ Validado |
| **Testes Vitest (Pré-voo + E17 + E17.1)** | Pré-voo: `5/5` suítes / `22/22` testes (`securityE17` 8, `preloadContract` 7, `diagnosticsStorage` 2, `i18nParity` 2, `performanceAndFixesE16` 3); hotfix `E17.1`: `3/3` suítes / `18/18` testes (`cytoscapeLifecycleE17` 3, `securityE17` 8, `preloadContract` 7); fechamento `E17`: `8/8` suítes / `66/66` testes (`node`); suíte integral `57` arquivos (`516` testes, `jsdom` + `node`) executada no GitHub Actions CI | ✅ Validado |
| **Build de Produção (`npx vite build`)** | `dist/assets/index-CBTrIVYJ.js` = `339,12 kB` (`gzip: 110,28 kB`, meta `< 600 kB`), concluído em `58,65s` (`exit code 0`); `dist/index.html` sem scripts inline nem `'unsafe-eval'` | ✅ Validado |
| **Validação Ao Vivo no Navegador (`1280×800`)** | `Dashboard`, `Notas`/TipTap, `Copiloto IA` (`GET /api/embedded/status` HTTP 200 sem `modelPath`), `Dojo` (`worker-src 'self' blob:`) e `Configurações → Avançado` com `0` erros de console/CSP/rede (`final_step_170.png`) | ✅ Validado |

---

## 2. Feature Flags, Cofre Nativo & Migrations (100% Aditivas)
- **`FEATURE_ADVANCED_FOCUS_MODE = true`** (`app/src/pages/Settings.jsx`): preservada.
- **Cofre Nativo Desktop (`E17`, `SEC-04`):** `secrets:get/set/delete` persiste API keys cifradas via `electron.safeStorage` em `<userData>/secrets.json` (`0o600`, escrita atômica `.tmp` + rename) com migração aditiva automática de chaves legadas do `localStorage` na primeira hidratação.
- **Nenhuma migration destrutiva de banco SQLite.**

---

## 3. Comandos de Publicação (PowerShell Autenticado)

```powershell
cd C:\Users\bruno\Documents\nexomente
git push origin master e17-fechada v1.1.2
```

*(Opcional — empacotamento Windows NSIS com auto-sync de bindings win32 e geração de `SHA256SUMS.txt`:)*
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1
```

---

## 4. Plano de Rollout & Rollback Validado
- **Rollout:**
  1. Publicar `master`, `e17-fechada` e `v1.1.2` em `origin` e confirmar GitHub Actions CI (`permissions: contents: read`, SHAs fixados, suíte integral `57` arquivos / `516` testes + Dependabot corrigido na raiz `/`).
  2. Gerar e testar instalador Windows `v1.1.2` em máquina piloto (validando migração de API key para `safeStorage` e CSP em produção).
- **Rollback:**
  - Retornar à release anterior estável (`v1.1.1`): `git checkout v1.1.1` (ou `git revert --no-commit v1.1.1..v1.1.2`) + `npm ci --legacy-peer-deps`.
  - Nenhum dado SQLite é alterado de forma destrutiva; abrir `/act` em caso de regressão.
