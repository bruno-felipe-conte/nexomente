# Retrospectiva da Etapa E21 (`/act`) — Resiliência de Boot Electron (`sql.js` WASM, Warmup GGUF e HardwareDetector)

- **Data:** 2026-12-13
- **Modo:** `/auto-process` (`P → D → C → A`, Opções recomendadas aprovadas)
- **Tag de fechamento:** `e21-fechada`

---

## 1. Comparação com a Meta
| Meta / Objetivo | Antes (`v1.2.1`) | Depois (`E21`) | Status |
|---|---|---|---|
| **Eliminar `ERR_DB_INIT` / `ERR_UNHANDLED_REJECTION` no Electron** | `wasmEngine.js` montava `/${file}` (`file:///C:/sql-wasm.wasm` no protocolo `file://` de `app.asar`) com fallback externo (`unpkg.com`) e `dbPromise` sem `.catch()` | Novo canal IPC `vault:loadWasm` (`vaultHandlers.js` + `preload.js` com `assertTrustedIpcSender`), `wasmEngine.js` injeta `wasmBinary` via IPC, usa `resolveSqlWasmUrl` relativa (`new URL('./' + file, window.location.href).href`), remove `unpkg.com` e protege `dbPromise.catch(() => {})` | ✅ Atendida |
| **Eliminar `[WARN] Warmup em background falhou` sem `.gguf`** | Após a `E20` remover o `.gguf` de `extraResources`, `warmupEmbeddedModel()` tentava iniciar `node-llama-cpp` no boot e emitia `electronLog.warn` | `warmupEmbeddedModel()` verifica `resolveEmbeddedModelPath(requestedModelPath)` antes de inicializar e retorna `Promise.resolve(null)` com `electronLog.info` quando nenhum modelo local existe | ✅ Atendida |
| **Eliminar `spawnSync powershell.exe ETIMEDOUT` e travamento no Main** | `hardwareDetector.js` executava `execFileSync('powershell.exe', ...)` com timeout de `5s`, bloqueando o processo Main e registrando `electronLog.warn` | Detecção GPU no `win32` migrada para `execFileAsync` (`nvidia-smi` 3s → fallback `powershell.exe` 15s com `windowsHide: true`, `shell: false` e `electronLog.info`), preservando `darwin`/`linux` | ✅ Atendida |
| **Alinhar CSP para provedores locais (`LM Studio` / `Ollama`)** | CSP no processo Main sem `127.0.0.1:1234` / `127.0.0.1:11434` em `connect-src` | `electron/main.js` e `index.html` alinhados com `http://127.0.0.1:1234` e `http://127.0.0.1:11434` em `connect-src` | ✅ Atendida |
| **Blindagem contra regressão (`desktopBootE21`)** | Sem cobertura automatizada do boot `file://` / IPC `vault:loadWasm` / `warmupEmbeddedModel` / `hardwareDetector` | Novo `app/src/test/desktopBootE21.test.js` com `5/5` asserções | ✅ Atendida |

---

## 2. Evidências Objetivas de Verificação (`/check`)
- **Sintaxe Node (`node --check` em `vaultHandlers.js`, `preload.js`, `main.js`, `aiHandlers.js`, `hardwareDetector.js`):** `exit code 0`.
- **Mapa de Conexões (`npm run mapa:check`):** `exit code 0` — `94` arquivos e `22` canais IPC `100%` sincronizados (adicionado `vault:loadWasm`).
- **Linter (`./node_modules/.bin/eslint ... --max-warnings 0` nos 7 arquivos alterados da `E21`):** `exit code 0` — `0` erros e `0` warnings.
- **Testes Automatizados (`CI=true ./node_modules/.bin/vitest run app/src/test/desktopBootE21.test.js app/src/test/preloadContract.test.js app/src/test/securityE18.test.js app/src/test/packagingContract.test.js --environment node --no-isolate --maxWorkers=1`):** `exit code 0` — `4 passed (4)` suítes / `19 passed (19)` testes (`desktopBootE21.test.js` `5/5`, `preloadContract.test.js` `7/7`, `securityE18.test.js` `4/4`, `packagingContract.test.js` `3/3`) em `42.45s`.

---

## 3. Análise de Desvios (5 Porquês)
1. **Por que o SQLite WASM falhou na `v1.2.1` instalada no Windows?** Porque `locateFile` retornou `/sql-wasm.wasm`, que sob `file:///C:/.../app.asar/dist/index.html` resolve para `file:///C:/sql-wasm.wasm`, e a falha gerou duas `ERR_UNHANDLED_REJECTION` por falta de `.catch()` em `dbPromise`.
2. **Por que o `warmupEmbeddedModel` disparava erro de modelo ausente?** Porque na `E20` removemos o `.gguf` empacotado do instalador (`< 2 GB`), mas o warmup de boot ainda assumia presença obrigatória do arquivo.
3. **Por que o `HardwareDetector` deu `ETIMEDOUT` no `win32`?** Porque usava `execFileSync('powershell.exe', ...)` com apenas `5s` de timeout, sujeito a cold start do PowerShell/WMI no boot do Windows e bloqueando o event loop do Main.
4. **Por que o erro de origem IPC do `vaultHandlers` não tinha sido pego antes?** Porque testes de unidade anteriores cobriam Web/http, mas não simulavam `file:///.../app.asar/dist/index.html` nem a chamada ao canal IPC de WASM.
5. **Solução definitiva (`ADR-0017`):** Carregar `sql-wasm.wasm` diretamente pelo processo Main via canal seguro `vault:loadWasm` (`wasmBinary`), resolver URLs relativas via `new URL`, tornar o warmup condicional com log informativo e tornar a detecção GPU `win32` assíncrona (`nvidia-smi` rápido + `powershell.exe` 15s oculto).

---

## 4. Plano de Reversão (`Rollback`)
- Reversão não destrutiva da `E21`:
  ```bash
  git revert --no-commit e20-fechada..e21-fechada
  ```
- Não houve alteração destrutiva de schema SQLite nem modificação de `node_modules`.
