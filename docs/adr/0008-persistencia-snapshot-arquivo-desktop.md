# ADR-0008: Persistência de Snapshot em Arquivo Real no Desktop (`nexomente-vault.sqlite`)

- **Data:** 2026-12-04
- **Status:** Aceito (Etapa E11)
- **Contexto:** Na auditoria 360° (`AUD-01`, `AUD-04`), verificou-se que `DatabaseAdapter.isElectronNativeDBAvailable()` checava `window.electronAPI?.db`, ausente em `electron/preload.js`. Como todos os repositórios (`app/src/lib/db/repositories/*` e `useDBStore.js`) executam SQL de forma síncrona sobre `sql.js`, migrar o renderer inteiro para chamadas IPC assíncronas exigiria reescrever todos os repositórios, hooks e componentes do app.
- **Decisão (Ajuste de D-01A):**
  1. Manter `sql.js` como motor SQL síncrono no renderer (Web + Desktop).
  2. No Electron Desktop, persistir e carregar o snapshot binário SQLite em arquivo real `nexomente-vault.sqlite` dentro de `app.getPath('userData')` via novos canais IPC (`vault:load`, `vault:save`, `vault:purge`), com escrita atômica (`.tmp` + `fs.renameSync`) e rotação de 3 cópias de segurança (`.bak1`, `.bak2`, `.bak3`).
  3. Na primeira execução Desktop sem `nexomente-vault.sqlite`, migrar aditivamente eventual snapshot existente em IndexedDB ou `localStorage` para o arquivo sem apagar a origem.
  4. Eliminar dependência de `localStorage('nexomente_db')` no backup/restore e proteger `saveDB()` contra `QuotaExceededError`.
  5. Documentar o legado `better-sqlite3` (`electron/db/*`, `electron/ipc/db/*`, canais `db-*`) como não utilizado na E11 e removê-lo na E13 sem tocar em arquivos `.db` do usuário em disco.
- **Consequências:** Zero risco de quebra dos repositórios síncronos, persistência real em arquivo no SO (imune à limpeza de cache do Chromium) e proteção contra corrupção via escrita atômica + backups rotativos.
