# Retrospectiva da Etapa E26 — Portabilidade Real (`.md`/`.zip` & `.apkg`, `BUR-29`)

- **Data:** 2026-12-30
- **ADR:** [0022-portabilidade-md-apkg-e26.md](../adr/0022-portabilidade-md-apkg-e26.md)
- **Baseline anterior:** `e25.1-fechada` (`9f160c3`)

## O que foi entregue
1. **`app/src/lib/storage/zipCodec.js` (`RF-E26-01`):** codec ZIP zero-dependência com `CRC32`, escrita `STORED` UTF-8 e leitura `STORED`/`DEFLATE` via `DecompressionStream('deflate-raw')` com limites anti-zip-bomb (`MAX_ZIP_ENTRIES = 200`, `MAX_ENTRY_BYTES = 100 MB`) e bloqueio de path traversal.
2. **`app/src/lib/storage/markdownExport.js` (`RF-E26-02`):** conversão HTML TipTap → Markdown preservando `[[wikilinks]]`, títulos, listas, citações, blocos de código e links, com frontmatter YAML seguro (`JSON.stringify`), subpastas sanitizadas, resolução de colisões e `README.md` índice.
3. **`app/src/lib/storage/ankiApkgImporter.js` (`RF-E26-03`):** leitura local de `.apkg` (`collection.anki21` / `collection.anki2`) via `sql.js`, suporte a *Basic* e *Cloze*, sanitização XSS/remoção de `[sound:...]`, limite `MAX_APKG_CARDS = 5000` e aviso claro para `.anki21b` (zstd).
4. **UI & `i18n` (`RF-E26-04`):** botão **"Exportar Vault (.md / .zip)"** em `DataBackupSettings.jsx`, input `.apkg` com prévia em `ImporterModal.jsx` e `+11` chaves `i18n` nos 3 idiomas (`pt-BR`/`en-US`/`es-ES`).

## Evidências (`/check`)
- `npm run mapa:check`: **exit 0** (`109` arquivos / `22` canais IPC).
- `npx eslint app/src/ electron/ --max-warnings 0`: **0 erros / 0 warnings**.
- `npx vitest run portabilityE26 apkgImporterE26 i18nParity`: **`3/3` suítes / `11/11` testes verdes**.
- `npx vite build`: **exit 0** (`dist/assets/index-9SCsT3w3.js` = `381,87 kB` < `600 kB`).

## 5 Porquês
Nenhum desvio estrutural ou falha no `/check` — apenas renomeação preventiva de `apkgImporterE26.test.js` para `.jsx` (sintaxe JSX) e remoção preventiva de control-regex em `sanitizeFileSegment`.

## Rollback
`git revert --no-commit e25.1-fechada..e26-fechada`
