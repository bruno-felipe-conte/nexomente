# ADR-0022 — Portabilidade Real: Exportação Vault `.md`/`.zip` e Importação `.apkg` (`E26`)

## Contexto
O diagnóstico MiroFish (`BUR-29` em `docs/05-buracos.md`) identificou lock-in de formato como barreira crítica de migração para usuários de Obsidian, Logseq e Anki: notas vivem como HTML no SQLite sem exportação em lote para Markdown plano, e baralhos Anki (`.apkg`) não podiam ser importados diretamente.

## Decisão
Implementar portabilidade **100% client-side e zero-dependência**:
1. **`app/src/lib/storage/zipCodec.js`:** leitor/escritor ZIP minimalista com `CRC32`, modo `STORED` para empacotamento rápido e leitura `STORED` + `DEFLATE` via `DecompressionStream('deflate-raw')` (suportado nativamente em Chromium/Electron 45 e Node 20+). Aplica limites defensivos anti-zip-bomb (`MAX_ZIP_ENTRIES = 200`, `MAX_ENTRY_BYTES = 100 MB`, rejeição de path traversal `..` e nomes absolutos).
2. **`app/src/lib/storage/markdownExport.js`:** converte HTML do TipTap para Markdown limpo preservando `[[wikilinks]]`, títulos, listas, citações, blocos de código, negrito/itálico e links, com frontmatter YAML seguro (`titulo`, `tipo`, `pasta`, `tags`, `criado_em`, `atualizado_em`) e empacotamento em `.zip` único (`nexomente-vault-YYYY-MM-DD.zip`) + proteção contra nomes de arquivo inválidos/colisões.
3. **`app/src/lib/storage/ankiApkgImporter.js`:** descompacta `.apkg` priorizando `collection.anki21` sobre `collection.anki2` (ignorando `.anki21b` zstd com aviso claro), abre o SQLite em memória via `sql.js`, lê `col.decks`, `col.models`, `notes` e `cards`, sanitiza HTML via `DOMPurify` (ou escape seguro em ambiente sem DOM), mapeia campos de frente/verso (suportando notas *Basic* e *Cloze*) e devolve cards prontos para importação em lote com limite seguro (`MAX_APKG_CARDS = 5000`).

## Consequências
- Zero novas dependências npm; zero impacto no bundle inicial (carregamento sob demanda em `ImporterModal` / `DataBackupSettings`).
- Compatível com Obsidian, Logseq e Anki sem lock-in.
- Rollback: `git revert --no-commit e25.1-fechada..e26-fechada`.
