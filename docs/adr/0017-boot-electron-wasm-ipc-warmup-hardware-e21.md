# ADR-0017: Boot Electron Sem Erros — `sql-wasm.wasm` via IPC, Warmup Condicional & `HardwareDetector` Assíncrono (`E21`)

- **Data:** 2026-12-13
- **Status:** Aceita
- **Etapa:** `E21`

## Contexto
No teste canário do instalador `NexoMente Setup 1.2.1.exe` (Electron empacotado carregando `dist/index.html` via `file://`), o painel de Diagnóstico reportou 5 entradas no boot:
1. **`ERR_DB_INIT` + 2× `ERR_UNHANDLED_REJECTION` (`both async and sync fetching of the wasm failed`):** `app/src/lib/db/wasmEngine.js` resolvia `locateFile: (file) => \`/${file}\``, que em `file:///C:/.../app.asar/dist/index.html` apontava para `file:///C:/sql-wasm.wasm` (inexistente), além de `dbPromise` rejeitar sem listener próprio.
2. **`ERR_ELECTRON_MAIN` (`[AI ENGINE] Warmup em background falhou`):** após a `E20` remover o `.gguf` de 3,4 GB do instalador, `warmupEmbeddedModel()` ainda disparava carregamento do motor no boot sem verificar se o `.gguf` existia.
3. **`ERR_ELECTRON_MAIN` (`[HardwareDetector] PowerShell GPU detection failed: spawnSync powershell.exe ETIMEDOUT`):** `electron/ai/hardwareDetector.js` executava `execFileSync('powershell.exe', ...)` com timeout curto (`5000ms`), bloqueando o event loop do Main e emitindo `warn` capturado como erro de diagnóstico.

## Decisão
1. **Carregamento binário de `sql-wasm.wasm` via IPC (`vault:loadWasm`) + URL relativa segura (`resolveSqlWasmUrl`):**
   - `electron/ipc/vaultHandlers.js` expõe `vault:loadWasm` (protegido por `assertTrustedIpcSender`) lendo exclusivamente dos caminhos fixos `dist/sql-wasm.wasm` ou `public/sql-wasm.wasm` e retornando `Uint8Array`.
   - `electron/preload.js` expõe `vaultLoadWasm`.
   - `wasmEngine.js` usa `{ wasmBinary }` no Electron quando `vaultLoadWasm` retorna os bytes (evitando `fetch`/`XHR` em `file://`), usa `resolveSqlWasmUrl` (`new URL('./' + file, window.location.href).href`, removendo `/${file}` e `unpkg.com`) como fallback/Web SPA, e adiciona `dbPromise.catch(() => {})`.
2. **Warmup condicional de modelo GGUF (`electron/ipc/aiHandlers.js`):**
   - `warmupEmbeddedModel()` consulta `resolveEmbeddedModelPath(requestedModelPath)` antes de iniciar `ensureEmbeddedEngineReady`; se `!resolved?.modelPath`, registra apenas `electronLog.info` e retorna `Promise.resolve(null)`.
3. **`HardwareDetector` assíncrono no Windows (`electron/ai/hardwareDetector.js`):**
   - No `win32`, tenta `nvidia-smi` assíncrono (`execFileAsync`, `timeout: 3000`, `windowsHide: true`, `shell: false`) e depois `powershell.exe` assíncrono (`timeout: 15000`, `windowsHide: true`, `shell: false`), rebaixando indisponibilidade de GPU para `electronLog.info` (mantendo `execFileSync` com `--format=csv,noheader` em `darwin`/`linux` para compatibilidade com `RF-E18-05`).
4. **Paridade CSP (`electron/main.js` & `index.html`):**
   - Incluir `http://127.0.0.1:1234` e `http://127.0.0.1:11434` em `connect-src`.

## Consequências
- **Positivas:** elimina 100% dos erros críticos e avisos falsos no boot do Electron empacotado, sem bloquear o event loop no Windows.
- **Negativas / Trade-off:** adiciona 1 canal IPC somente-leitura (`vault:loadWasm`) devidamente mapeado e protegido por `assertTrustedIpcSender`.

## Plano de Rollback
Reverter o commit da `E21` (`git revert --no-commit v1.2.1..e21-fechada`).
