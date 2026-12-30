# Retrospectiva da Etapa E27 — Sincronização Multi-Dispositivo Opt-In E2EE (`BUR-30`)

- **Data:** 2026-12-30
- **Tag:** `e27-fechada`
- **ADR:** [0023-sync-e2ee-user-owned-e27.md](../adr/0023-sync-e2ee-user-owned-e27.md)
- **Origem:** Roadmap pós-MiroFish (`BUR-30`)

## O que foi entregue
1. **Motor E2EE (`app/src/lib/storage/syncEngine.js`)**:
   - Envelope `nexomente-sync-v1` cifrado obrigatoriamente com AES-256-GCM + PBKDF2-SHA256 (reutilizando `backupCrypto.js`).
   - Verificação de integridade SHA-256 antes do merge transacional (`mergeSqliteDatabases` + `mergeCopilotThreads`), preservando registros mais recentes.
   - `saveSyncMeta` sanitiza e remove qualquer campo de senha antes de persistir metadados.
   - 3 transportes *user-owned*: **Arquivo Cifrado** (`nexomente-sync.json`), **Pasta Sincronizada** (Electron IPC confinado / Web `showDirectoryPicker`) e **WebDAV** (`https://` remoto obrigatório; `http://` permitido apenas para loopback).
2. **IPC Desktop confinado (`electron/ipc/syncHandlers.js`)**:
   - Canais `sync:readFile` e `sync:writeFile` com `assertTrustedIpcSender`, allowlist estrita de `nexomente-sync.json`, confinamento via `fs.realpathSync()`, limite `512 MB` e escrita atômica (`.tmp` + `renameSync`).
   - Chave `syncFolder` adicionada a `ALLOWED_CONFIG_KEYS` em `electron/ipc/windowHandlers.js`; exposto em `electron/preload.js` e registrado em `electron/main.js`.
3. **UI Integrada (`app/src/components/settings/SyncSettings.jsx`)**:
   - Integrada ao slot `ADVANCED_SECTIONS` (`id: 'sync'`) em `AdvancedSettingsFocusView.jsx`.
   - 3 modos com alternância fluida, senha E2EE não persistida (`type="password"`), segredo WebDAV armazenado via `secureStorage.setSecret`, e +28 chaves `i18n` com paridade `pt-BR`/`en-US`/`es-ES`.
4. **Cobertura de Testes**:
   - `app/src/test/syncEngineE27.test.js` (`6/6`): `deviceId`, sanitização de metadados, round-trip E2EE SQLite + threads, rejeição de senha incorreta / checksum adulterado, WebDAV HTTPS/loopback + push/pull mockado, `dirHandle` Web e confinamento/atomicidade de `syncHandlers.js`.
   - `app/src/test/syncSettingsE27.test.jsx` (`3/3`): 3 modos, input `password`, validação mínima de 6 caracteres e presença/expansão do slot `sync` em `AdvancedSettingsFocusView`.

## Análise de 5 Porquês (Desvio observado)
- **Por que `docs/discovery.md` citava `.nxmsync.json` enquanto o código adotou `nexomente-sync.json`?**
  1. Porque no `/build` o nome canônico único facilitou o confinamento estrito (`ALLOWED_SYNC_FILENAME`) no IPC e no WebDAV.
  2. Porque `nexomente-sync.json` evita conflitos de MIME type em provedores WebDAV e serviços de nuvem.
  3. **Ação corretiva:** `docs/discovery.md` atualizado para refletir exatamente `nexomente-sync.json`.

## Plano de Reversão
- Reverter via `git revert <commit-e27>` (nenhuma migration destrutiva foi realizada; schema SQLite inalterado; apenas novos arquivos + extensão aditiva em `ADVANCED_SECTIONS`, `ALLOWED_CONFIG_KEYS`, `preload.js` e `i18n.js`).

## Evidências de Verificação
- `npm run mapa:check`: **112 arquivos**, **24 canais IPC** (exit 0).
- `node --check`: `main.js`, `preload.js`, `syncHandlers.js`, `windowHandlers.js` (exit 0).
- `npx eslint app/src/ electron/ --max-warnings 0`: **0 erros, 0 warnings**.
- `npx vitest run --maxWorkers=2`: **75/75 suítes, 593/593 testes verdes** (`92.23s`).
- `npx vite build`: `index` **387,61 kB** (gzip `123,95 kB`, `< 600 kB`).
- Browser ao vivo (`1280×800`, `http://127.0.0.1:5175/`): E26 (`btn-export-markdown-zip`, `apkg-file-input`) e E27 (`sync-settings-card`, 3 modos, inputs mascarados) validados com **0 erros** de console/CSP/rede.
