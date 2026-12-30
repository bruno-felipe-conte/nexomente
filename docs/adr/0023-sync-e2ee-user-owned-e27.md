# ADR-0023 — Sincronização Multi-Dispositivo Incremental Opt-In E2EE (`E27`)

## Contexto
A ausência de sincronização automática entre Desktop Electron e Web SPA mobile (`BUR-30` em `docs/05-buracos.md`) foi apontada unanimemente no MiroFish como o maior risco de churn `D7 → D30`. O NexoMente é *local-first* sem backend próprio, sem conta obrigatória e com privacidade total.

## Decisão
Implementar sincronização **opt-in, E2EE e *user-owned*** reutilizando `backupCrypto.js` (AES-256-GCM + PBKDF2 SHA-256 250k iterações) e `backupMerge.js` (merge SQLite transacional por `atualizado_em`/`updated_at`):
1. **`app/src/lib/storage/syncEngine.js`:**
   - Gera envelopes portáveis `nexomente-sync-v1` (contendo `deviceId`, `exportedAt`, `checksumSha256`, `sqliteBase64` e `copilotThreads`) sempre cifrados com senha E2EE antes de sair do dispositivo.
   - `applySyncEnvelope` verifica integridade (`SHA-256`), descriptografa com senha do usuário, abre SQLite em memória (`sql.js`), executa `mergeSqliteDatabases` + `mergeCopilotThreads` e salva metadados de sincronização (`nexomente_sync_meta_v1`).
   - Suporta **3 modos *user-owned*** sem servidor próprio:
     1. **Arquivo de Sync Cifrado (`.nxmsync.json`)** — compatível com qualquer pasta de nuvem pessoal (Google Drive, OneDrive, iCloud, Syncthing).
     2. **Pasta Local Sincronizada** — via File System Access API (`showDirectoryPicker`) no navegador ou via novos canais IPC `sync:writeFile` / `sync:readFile` (restritos ao caminho explicitamente escolhido pelo usuário em `config.json`) no Desktop Electron.
     3. **WebDAV (opt-in)** — exige `https://` para hosts remotos (`http://` apenas loopback), com credencial armazenada exclusivamente via `secureStorage` (`safeStorage`/AES-GCM, nunca plaintext nem logs).
2. **`app/src/components/settings/SyncSettings.jsx`:** nova seção em `ADVANCED_SECTIONS` de `AdvancedSettingsFocusView.jsx` com escolha do modo, senha E2EE (nunca persistida em texto claro), botões **Enviar Alterações (Push)**, **Puxar e Mesclar (Pull)** e status da última sincronização.

## Consequências
- Mantém soberania *local-first* (SQLite local é sempre a fonte de verdade).
- Zero telemetria, zero servidor proprietário e zero custo externo.
- Novos canais IPC `sync:readFile` e `sync:writeFile` protegidos por `assertTrustedIpcSender`, confinamento de diretório configurado pelo usuário e limite de tamanho (`512 MB`).
- Rollback: `git revert --no-commit e26-fechada..e27-fechada`.
