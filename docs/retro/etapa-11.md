# Relatório de Fechamento — Etapa E11 (Correções P0)

**Tema:** Persistência real em arquivo no desktop, backup/restore ≥ 10 MB, streaming de tokens via IPC e paridade do motor SRS.
**Data:** 2026-12-04
**Branch:** `master`
**Baseline:** `075bc1d` — `feat(kora): modal de apresentacao da Kora na Sidebar (E10.1)`
**Tag de fechamento:** `e11-fechada` (aplicada ao commit que contém este relatório)
**Versão:** `1.1.0`

---

## 1. Resumo Executivo

A Etapa E11 fechou os 4 achados P0 da Auditoria 360° (`AUD-01`..`AUD-04`, registrados como `BUR-01`..`BUR-04`). O desktop deixou de depender exclusivamente de IndexedDB/localStorage: o snapshot do `sql.js` agora é materializado de forma atômica em `nexomente-vault.sqlite` dentro de `app.getPath('userData')`, com rotação de até 3 backups (`.bak1..3`) e migração aditiva automática do armazenamento antigo, sem apagar a origem.

Também foram corrigidos o listener de streaming de IA no preload (antes inexistente), o fluxo de backup/restore (antes em Base64 no `localStorage`, sujeito a `QuotaExceededError`) e a divergência do algoritmo SRS entre renderer e código nativo legado (agora há uma única fonte canônica, o `ankiSrsEngine`).

O fechamento foi validado com mapa de canais IPC 100% sincronizado, ESLint sem erros, 49 arquivos / 480 testes verdes e build de produção concluído.

---

## 2. Decisões Registradas

| ID | Decisão | Situação |
|---|---|---|
| D-01 | Manter `sql.js` síncrono no renderer e persistir o snapshot em arquivo real via IPC `vault:load`/`vault:save`/`vault:purge`, com escrita atômica, backups `.bak1..3` e migração aditiva. Código legado `better-sqlite3`/`db-*` documentado na E11 e removido na E13. | Implementada (ADR-0008) |
| D-02 | Remover páginas legadas e módulos órfãos na E13, após tag de segurança `pre-e13-limpeza`. | Adiada para E13 |
| D-03 | Endurecer CSP removendo `unpkg.com`/Google Fonts e avaliando `'unsafe-eval'`. | Adiada para E12 (`BUR-07`) |
| D-04 | Ofensiva com fonte única exclusivamente na Topbar. | Adiada para E12 (`BUR-11`) |
| D-05 | Migrar shell e telas principais para i18n. | Adiada para E12 (`BUR-13`) |
| D-06 | Fechar a árvore da Kora como `E10.1` antes da E11. | Concluída (`e10.1-fechada`) |

---

## 3. Achados P0 Resolvidos

| Buraco | Origem | Problema | Solução aplicada | Evidência |
|---|---|---|---|---|
| `BUR-01` | `AUD-01` | `DatabaseAdapter` detectava `window.electronAPI?.db`, que nunca existiu no preload; desktop caía em IndexedDB. | Ponte de arquivo `vault:load`/`vault:save`/`vault:purge` + storage atômico e migração aditiva. | `vaultPersistence.test.js`, `preloadContract.test.js` |
| `BUR-02` | `AUD-02` | Streaming local usava `window.electronAPI.on`, ausente no preload. | `on(channel, cb)` com allowlist estrita `ai:stream:*` e cleanup de listener; validação também no main. | `preloadContract.test.js` |
| `BUR-03` | `AUD-03` | `sm2.js` (legado) e `ankiSrsEngine.js` (renderer) divergiam. | `calculateNextReview` passou a delegar ao `ankiSrsEngine`, preservando o alias legado `step_index`. | `srsParity.test.js` |
| `BUR-04` | `AUD-04` | Backup/restore em Base64 no `localStorage` estourava cota acima de ~5 MB. | Exportação lê bytes do engine/vault/IDB e grava no vault/IDB; restauração valida cabeçalho SQLite antes de persistir. | `vaultPersistence.test.js` (payload de 10 MB) |

---

## 4. Arquitetura da Persistência

### Desktop (Electron)

```text
sql.js (renderer, síncrono)
   └─ saveDB()/persist
        └─ scheduleBackgroundPersist(exportFn)  [debounce 300 ms]
             ├─ IndexedDB.saveSnapshot(bytes)      (sempre)
             └─ vault:save(bytes)                  (somente desktop)
                   └─ nexomente-vault.sqlite
                        ├─ escrita atômica: .tmp → rename
                        ├─ rotação: .bak1 / .bak2 / .bak3
                        └─ validação: tipo, magic "SQLite format 3\0", teto 512 MB
```

### Inicialização

```text
Desktop: vault (arquivo) → IndexedDB → localStorage
Web:     IndexedDB → localStorage (com tratamento de quota)
```

Quando o desktop abre sem vault e consegue carregar IDB/localStorage, o snapshot é migrado uma única vez para o arquivo. A origem **não** é removida, permitindo rollback seguro.

### Purga

`purgeAllStorage()` limpa localStorage + IndexedDB e também chama `vault:purge`, que move o vault, os backups e o `.tmp` para `userData/purged/<ISO-stamp>/` em vez de apagar permanentemente.

---

## 5. Arquivos

### Criados

| Arquivo | Papel |
|---|---|
| `electron/ipc/vaultStorage.js` | Storage binário atômico, validação de magic/tipo/tamanho, rotação `.bak1..3`, fallback de leitura e purga em quarentena. Sem dependência de Electron (testável). |
| `electron/ipc/vaultHandlers.js` | Registro dos canais `vault:load`, `vault:save`, `vault:purge`. |
| `app/src/test/preloadContract.test.js` | Contrato `preload ↔ renderer`: cobertura de todos os `window.electronAPI.*` usados em `app/src`, canais `vault:*`, allowlist/cleanup do `on()`. |
| `app/src/test/vaultPersistence.test.js` | Roundtrip, rotação, magic inválido, fallback `.bak1`, purga, 10 MB e ponte do `DatabaseAdapter`. |
| `app/src/test/srsParity.test.js` | Matriz cartão × nota comparando `calculateNextReview` com `ankiSrsEngine`, normalização legada e alias `step_index`. |
| `docs/adr/0008-persistencia-snapshot-arquivo-desktop.md` | Registro da decisão de persistência em arquivo. |

### Modificados

| Arquivo | Mudança |
|---|---|
| `electron/main.js` | Registra `registerVaultHandlers()` antes de criar a janela. |
| `electron/preload.js` | Expõe `vaultLoad`/`vaultSave`/`vaultPurge` e `on()` com allowlist `ai:stream:` + cleanup. |
| `electron/ipc/aiHandlers.js` | Valida `streamChannel.startsWith("ai:stream:")` antes de `event.sender.send`. |
| `app/src/infra/db/DatabaseAdapter.js` | API de vault, coerção de bytes, persistência IDB+vault (300 ms) e purga integrada. |
| `app/src/lib/db/wasmEngine.js` | Prioridade vault → IDB → localStorage, migração aditiva, espelho de localStorage seguro contra quota e `saveDB()` reorganizado. |
| `app/src/components/settings/DataBackupSettings.jsx` | Backup/restore sem Base64 no localStorage, com validação de cabeçalho SQLite. |
| `app/src/hooks/sm2.js` | `calculateNextReview` delega ao motor canônico e mantém compatibilidade (`step_index`). |
| `app/src/test/criticalE2E.test.js` | Ajuste de 1 asserção (`repeticoes` 1 → 2) para alinhar ao comportamento canônico já exigido por `integration.test.js`. |
| `docs/MAPA.md`, `docs/mapa.json` | 42 canais IPC (antes 39), incluindo `vault:*`, e hub com `vaultHandlers.js`/`vaultStorage.js`. |
| `docs/04-registro-pdca.md`, `docs/05-buracos.md`, `docs/discovery.md` | Status da E11, evidências e baixa dos `BUR-01..04`. |
| `docs/goal.md`, `docs/plan.md`, `docs/threat-model.md` | Artefatos de planejamento/análise da E11. |

---

## 6. Detalhes de Implementação

### 6.1 `vaultStorage.js`
- `createVaultStorage({ userDataDir })` → `{ vaultPath, load, save, purge }`.
- `save()` serializa gravações em fila (`writeQueue`) para evitar corrida no `.tmp`.
- Rejeita payload não binário (`VAULT_INVALID_TYPE`), sem magic (`VAULT_INVALID_MAGIC`) e acima de 512 MB (`VAULT_TOO_LARGE`).
- `load()` tenta `vault` e depois `.bak1..3`, retornando também `source` e `updatedAt`.
- `purge()` move arquivos para `userData/purged/<stamp>` e reporta `moved`/`directory`.

### 6.2 `preload.js`
- `on(channel, cb)` lança erro se o canal não começar com `ai:stream:` ou se o callback não for função.
- Retorna função de cleanup que chama `ipcRenderer.removeListener` com o mesmo listener.

### 6.3 `DatabaseAdapter.js`
- `isDesktopVaultAvailable()` detecta `window.electronAPI.vaultLoad`; `isElectronNativeDBAvailable()` permanece como alias depreciado.
- `loadSnapshotFromVault`, `saveSnapshotToVault`, `purgeVault` normalizam a resposta IPC e bytes.
- `scheduleBackgroundPersist(exportFn)` grava IndexedDB sempre e vault quando desktop, mantendo debounce de 300 ms.

### 6.4 `wasmEngine.js`
- Carrega vault primeiro no desktop; IDB/localStorage permanecem como fallback.
- Migração aditiva após `createTables()` quando há desktop, ainda não há vault e o banco carregou.
- `mirrorSnapshotToLocalStorage()` mantém compatibilidade web e, em `QuotaExceededError`, remove o Base64 legado e marca `nexomente_storage_mode = 'indexeddb'`.

### 6.5 `DataBackupSettings.jsx`
- Exportação: bytes do engine → vault → IDB (nunca localStorage).
- Restauração: valida `"SQLite format 3"` antes de escrever no IDB e no vault; caminho legado `parsed.notas` foi preservado.

### 6.6 `hooks/sm2.js`
- `calculateNextReview(card, qualidade)`:
  ```js
  const result = ankiSRS(card, qualidade);
  return { ...result, step_index: result.stepIndex };
  ```
- Elimina a duplicação de algoritmo no renderer e mantém o campo legado consumido por `criticalE2E` e pelo handler nativo.

---

## 7. Segurança e Robustez

- **Allowlist de canais:** somente prefixo `ai:stream:` chega ao renderer via `on()`; o main revalida antes de enviar.
- **Validação de payload do vault:** tipo binário, cabeçalho SQLite e teto de 512 MB.
- **Atomicidade:** escrita em `.tmp` seguida de `rename`, com rotação de 3 backups.
- **Purga reversível:** arquivos vão para quarentena, não são destruídos.
- **Sem segredo em log:** nenhuma chave de API foi adicionada a logs ou ao relatório.
- **Fora do escopo desta etapa:** CSP, sandbox do Electron e criptografia de chaves permanecem em `BUR-06`/`BUR-07`/`BUR-08` (E12). O vault não é criptografado; fica sob o diretório do usuário.

---

## 8. Testes

### Novos

| Arquivo | Testes | Cobertura |
|---|---:|---|
| `preloadContract.test.js` | 5 | Métodos `electronAPI` usados em `app/src`, canais vault, allowlist/cleanup e rejeições do `on()`. |
| `vaultPersistence.test.js` | 9 | Roundtrip, rotação, magic/tipo inválido, fallback `.bak1`, 10 MB, purga e ponte do `DatabaseAdapter`. |
| `srsParity.test.js` | 4 | Paridade na matriz de cartões/notas, notas legadas 0..5, alias `step_index` e ausência de algoritmo duplicado. |

**Total novo:** 18 testes.

### Regressão sensível validada
`useDBStore`, `resilienceEdgeCases` (semântica de quota/localStorage), `adversarialM1`, `sm2`, `aiStreaming`, `settingsFocusMode`, `integration` e `criticalE2E`.

### Ajuste registrado
`criticalE2E` esperava `repeticoes = 1` após dois “Bom”, comportamento do `sm2.js` legado. O motor canônico (`ankiSrsEngine`) — já validado por `integration.test.js` — acumula `2`. A expectativa foi corrigida para refletir a fonte única.

---

## 9. Validação Executada

| Comando | Resultado |
|---|---|
| `npm run mapa:check` | 70 arquivos citados válidos; 42 canais IPC 100% sincronizados com o código e com `docs/MAPA.md`. |
| `npx eslint app/src/ electron/` | 0 erros; 148 warnings pré-existentes (majoritariamente `no-console`, mapeados em `BUR-21`). |
| `npx vitest run --maxWorkers=2` | 49 arquivos / 480 testes verdes. |
| `npx vite build` | Build de produção concluído (~3,4 s). Chunks principais: `index` 800,32 kB, `elk` 1.465,94 kB e `vosk` 5.785,94 kB; aviso `INEFFECTIVE_DYNAMIC_IMPORT` de `useDBStore.js` permanece mapeado em `BUR-20`. |

---

## 10. Compatibilidade, Migração e Rollback

- **Compatibilidade:** navegador continua em IndexedDB/localStorage; desktop ganha o arquivo real sem alterar a API síncrona dos repositórios.
- **Migração:** primeira execução desktop sem vault copia o snapshot carregado para `nexomente-vault.sqlite`; a origem permanece intacta.
- **Rollback:** `load()` cai para `.bak1..3`; a purga mantém cópia em `userData/purged/`; o código legado `db-*` permanece até a E13.
- **Dados do usuário:** nenhum arquivo `.db` legado do usuário é apagado nesta etapa.

---

## 11. Pendências e Riscos Remanescentes

| Item | Etapa | Observação |
|---|---|---|
| `BUR-06`..`BUR-14` | E12 | Sandbox/`will-navigate`, CSP, chaves em texto puro, allowlist de `config:*`, confinamento de caminho de modelo, ofensiva duplicada, atalhos legados, i18n e fallback de nome. |
| `BUR-15`..`BUR-23` | E13 | Páginas/hooks órfãos, `eventBus` duplicado, deps mortas, chunks, warnings ESLint, `ARCHITECTURE.md`, avisos `act(...)` e remoção física do shim `sm2.js` + legado `better-sqlite3`/`db-*`. |
| `codegraph sync` | — | CLI `codegraph` não está instalado neste ambiente; sincronização do grafo não executada. |
| Criptografia do vault | E12/E13 | O arquivo herda a proteção do diretório do usuário; não há criptografia em repouso nesta etapa. |
| Export em memória | — | O snapshot é integral (`db.export()`); sem WAL incremental. O teto de 512 MB protege contra payloads anormais. |

---

## 12. Checklist de Definition of Done

| Critério | Status |
|---|---|
| `AUD-01`/`BUR-01`: vault em arquivo real, atômico, com backups e migração aditiva | Concluído |
| `AUD-02`/`BUR-02`: `on()` com allowlist `ai:stream:` e cleanup | Concluído |
| `AUD-03`/`BUR-03`: paridade SRS com fonte canônica e teste automatizado | Concluído |
| `AUD-04`/`BUR-04`: backup/restore sem localStorage, ≥ 10 MB, com validação SQLite | Concluído |
| Contrato `preload ↔ renderer` coberto por teste | Concluído |
| `MAPA.md`/`mapa.json` sincronizados (42 canais) | Concluído |
| ESLint sem erros | Concluído |
| Suíte completa verde | Concluído (480/480) |
| Build de produção | Concluído |
| Relatório de fechamento | Este documento |

---

## 13. Referências Git

- **Baseline:** `075bc1d`
- **Tag de fechamento:** `e11-fechada`
- **Relatório:** `docs/retro/etapa-11.md`
- **ADR relacionado:** `docs/adr/0008-persistencia-snapshot-arquivo-desktop.md`
