# Checklist & Plano de Release — NexoMente `v1.2.1` (Instalador NSIS Leve & Correções `E19.1`)

- **Data:** 2026-12-13
- **Baseline de código:** tag fechada `e20-fechada` (`c31d65d`) + hotfix `e19.1` (`6cb76aa`), sobre `v1.2.0` (`498048b`), branch `master`
- **Versão SemVer:** `1.2.1` (`package.json`, `package-lock.json`, `errorCenter.js`, `errorExport.js`, `README.md`)
- **Escopo consolidado:**
  - **Etapa `E20` ([ADR-0016](adr/0016-instalador-nsis-leve-sem-gguf-e20.md), tag `e20-fechada`):** Remoção de `gemma-4-E2B-it-Q4_K_M.gguf` (`~3,4 GB`) de `build.extraResources` em `package.json` para eliminar `failed creating mmap` no `makensis.exe` 32-bit e respeitar o teto de `2 GB` do GitHub Releases; hardening de `scripts/build-release-win.ps1` (`4 GB` livres, filtro `$PkgVersion`, validação `10 MB < Setup.exe < 2 GB`) e teste `app/src/test/packagingContract.test.js`.
  - **Hotfixes `E19.1` (`7258c06`, `6cb76aa`):** Persistência imediata de pergunta do usuário em `AICopilotDrawer.jsx`, timeout `90s` em `embeddedService.js` e omissão de `min_p`/`repeat_penalty`/`num_predict` em provedores HTTP remotos (`HTTP 400` Gemini/OpenAI).

---

## 1. Pré-voo da Release `v1.2.1` (`2026-12-13`)

| Item | Evidência / Artefato | Status |
|---|---|---|
| **Etapa fechada (`/check` + `/act`)** | Tag `e20-fechada` (`c31d65d`), `ADR-0016` e retrospectiva em `docs/retro/etapa-20.md` | ✅ Validado |
| **Versão SemVer** | `package.json`, `package-lock.json` (`1.2.1`), `errorCenter.js`, `errorExport.js` e `README.md` validados via Node (`exit code 0`) | ✅ Validado |
| **Changelog** | `CHANGELOG.md` atualizado com seção `[1.2.1] — 2026-12-13` e novo `[Unreleased]` | ✅ Validado |
| **Integridade do Mapa (`npm run mapa:check`)** | `94` arquivos e `21` canais IPC `100%` sincronizados (`exit code 0`) | ✅ Validado |
| **Linter (`eslint --max-warnings 0`)** | `0` erros e `0` warnings em `errorCenter.js`, `errorExport.js` e `packagingContract.test.js` (`ESLINT_RELEASE_OK`) | ✅ Validado |
| **Testes de Contrato (`vitest`)** | `2/2` arquivos / `10/10` testes verdes (`preloadContract` `7/7`, `packagingContract` `3/3`) em `73.95s` | ✅ Validado |

---

## 2. Feature Flags, Migrations & Plano de Rollback

- **Migrations:** nenhuma alteração de schema SQLite nem migrations destrutivas (mantidas as migrations aditivas de `nexomente-vault.sqlite`, `errors.jsonl` e `enc:v1:`).
- **Feature Flags:** `FEATURE_ADVANCED_FOCUS_MODE = true` em `app/src/pages/Settings.jsx` (reversível isoladamente).
- **Empacotamento Windows (NSIS leve):** `extraResources` contém apenas `assets/models`; o modelo GGUF local é opcional e configurável em **Configurações → Avançado → Inteligência Artificial**.
- **Rollback validado:**
  - Código: `git checkout v1.2.0` ou `git revert --no-commit v1.2.0..v1.2.1`
  - Vault desktop: restaurar `nexomente-vault.sqlite.bak1..3` em `app.getPath('userData')`.

---

## 3. Comandos no Windows PowerShell (Empacotamento & Publicação)

1. **Gerar o instalador NSIS leve (`< 2 GB`) e `SHA256SUMS.txt`:**
   ```powershell
   cd "C:\Users\bruno\Documents\nexomente"
   powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1
   ```
2. **Publicar `master`, `e20-fechada` e `v1.2.1` no GitHub (após conferir `NexoMente Setup 1.2.1.exe`):**
   ```powershell
   git push origin master e20-fechada v1.2.1
   ```
3. **Criar/anexar na GitHub Release `v1.2.1`:**
   - Abrir https://github.com/bruno-felipe-conte/nexomente/releases/new?tag=v1.2.1 e anexar `dist-electron\NexoMente Setup 1.2.1.exe` e `dist-electron\SHA256SUMS.txt`.

---

## 4. Evidências Objetivas Pós-Bump (`2026-12-13`)

1. **Consistência SemVer (`node -e`):** `pkg: '1.2.1'`, `lock: '1.2.1'`, `lockRoot: '1.2.1'`, `extraResources: [{ from: 'assets/models', to: 'models', filter: ['**/*'] }]` (`exit code 0`).
2. **`npm run mapa:check`:** `exit code 0` — `94` arquivos e `21` canais IPC `100%` sincronizados.
3. **`./node_modules/.bin/eslint app/src/core/errorCenter.js app/src/core/errorExport.js app/src/test/packagingContract.test.js --max-warnings 0`:** `exit code 0` (`ESLINT_RELEASE_OK`, `0` erros e `0` warnings).
4. **`CI=true ./node_modules/.bin/vitest run app/src/test/packagingContract.test.js app/src/test/preloadContract.test.js --environment node --no-isolate --maxWorkers=1`:** `exit code 0` — `2 passed (2)` / `10 passed (10)` em `73.95s` (`preloadContract` `7/7`, `packagingContract` `3/3`).
