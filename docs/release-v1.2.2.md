# Checklist & Plano de Release — NexoMente `v1.2.2` (Resiliência de Boot Electron — `E21`)

- **Data:** 2026-12-13
- **Baseline de código:** tag fechada `e21-fechada` (`ee6a974`), sobre `v1.2.1` (`1aac61e`), branch `master`
- **Versão SemVer:** `1.2.2` (`package.json`, `package-lock.json`, `errorCenter.js`, `errorExport.js`, `README.md`)
- **Escopo consolidado (`E21` — [ADR-0017](adr/0017-boot-electron-wasm-ipc-warmup-hardware-e21.md), tag `e21-fechada`):**
  - **SQLite WASM offline em `file://` (`app.asar`):** novo canal IPC `vault:loadWasm` (`electron/ipc/vaultHandlers.js` + `electron/preload.js`, protegido por `assertTrustedIpcSender`), `app/src/lib/db/wasmEngine.js` injeta `wasmBinary` via IPC no Electron, usa `resolveSqlWasmUrl` relativa (`new URL('./' + file, window.location.href).href`), remove fallback `unpkg.com` e protege `dbPromise.catch(() => {})` contra `ERR_UNHANDLED_REJECTION`.
  - **Warmup GGUF condicional:** `warmupEmbeddedModel()` em `electron/ipc/aiHandlers.js` verifica `resolveEmbeddedModelPath(requestedModelPath)` antes de inicializar `node-llama-cpp` e registra `electronLog.info` (sem `[WARN]`) quando nenhum `.gguf` local existe.
  - **HardwareDetector assíncrono (`win32`):** `electron/ai/hardwareDetector.js` migra a detecção GPU no Windows para `execFileAsync` (`nvidia-smi` 3s → fallback `powershell.exe` 15s com `windowsHide: true`, `shell: false` e `electronLog.info`), evitando bloqueio do Main e `ETIMEDOUT`.
  - **CSP alinhada e higiene de artefatos:** adicionados `http://127.0.0.1:1234` e `http://127.0.0.1:11434` em `connect-src` (`electron/main.js` e `index.html`) e removidos 6 arquivos obsoletos em `dist-electron/` (`9,1 GB -> 793 MB`).

---

## 1. Pré-voo da Release `v1.2.2` (`2026-12-13`)

| Item | Evidência / Artefato | Status |
|---|---|---|
| **Etapa fechada (`/check` + `/act`)** | Tag `e21-fechada` (`ee6a974`), `ADR-0017` e retrospectiva em `docs/retro/etapa-21.md` | ✅ Validado |
| **Versão SemVer** | `package.json`, `package-lock.json` (`1.2.2`), `errorCenter.js`, `errorExport.js` e `README.md` validados via Node (`exit code 0`) | ✅ Validado |
| **Changelog** | `CHANGELOG.md` atualizado com seção `[1.2.2] — 2026-12-13` | ✅ Validado |
| **Integridade do Mapa (`npm run mapa:check`)** | `94` arquivos e `22` canais IPC `100%` sincronizados (`exit code 0`) | ✅ Validado |
| **Linter (`eslint --max-warnings 0`)** | `0` erros e `0` warnings nos arquivos da `E21`, `errorCenter.js` e `errorExport.js` (`exit code 0`) | ✅ Validado |
| **Testes Automatizados (`vitest`)** | `4/4` suítes / `19/19` testes verdes (`desktopBootE21` `5/5`, `preloadContract` `7/7`, `securityE18` `4/4`, `packagingContract` `3/3`) em `42.45s` | ✅ Validado |

---

## 2. Feature Flags, Migrations & Plano de Rollback

- **Migrations:** nenhuma alteração de schema SQLite nem migrations destrutivas.
- **Feature Flags:** `FEATURE_ADVANCED_FOCUS_MODE = true` em `app/src/pages/Settings.jsx` (reversível isoladamente).
- **Empacotamento Windows (NSIS leve):** `extraResources` mantém apenas `assets/models` (sem `.gguf`), mantendo o instalador `< 2 GB`.
- **Rollback validado:**
  - Código: `git checkout v1.2.1` ou `git revert --no-commit v1.2.1..v1.2.2`
  - Vault desktop: restaurar `nexomente-vault.sqlite.bak1..3` em `app.getPath('userData')`.

---

## 3. Comandos no Windows PowerShell (Empacotamento & Publicação)

1. **Gerar o instalador NSIS (`NexoMente Setup 1.2.2.exe`) e `SHA256SUMS.txt`:**
   ```powershell
   cd "C:\Users\bruno\Documents\nexomente"
   powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1
   ```
2. **Publicar `master`, `e21-fechada` e `v1.2.2` no GitHub (após conferir `NexoMente Setup 1.2.2.exe`):**
   ```powershell
   git push origin master e21-fechada v1.2.2
   ```
3. **Criar/anexar na GitHub Release `v1.2.2`:**
   - Abrir https://github.com/bruno-felipe-conte/nexomente/releases/new?tag=v1.2.2 e anexar `dist-electron\NexoMente Setup 1.2.2.exe` e `dist-electron\SHA256SUMS.txt`.
