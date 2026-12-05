# ADR-0011: Tratamento Global de Erros, Histórico Persistente Independente e Exportação Diagnóstica (E14)

- **Status:** Aceito (`/auto-process`)
- **Data:** 2026-12-05
- **Etapa:** `E14`

## Contexto
O NexoMente possuía apenas logs voláteis no console (`app/src/core/log.js` e `electron/logger.js`) e captura isolada de crashes React em `ErrorBoundary.jsx`. Erros de rede, falhas silenciosas de fallback (IA nuvem → IA local, vault → IndexedDB → localStorage), rejeições assíncronas e exceções no processo principal do Electron não geravam histórico consultável nem exportável para investigação assertiva de *o quê, quando, onde, por quê e com quais consequências*.

## Decisões
1. **Persistência fora do SQLite principal:**
   - **Web / Renderer:** Ring-buffer persistido em `localStorage('nexomente_error_history_v1')` (máximo de `500` registros ou `30 dias`, com redução automática em caso de `QuotaExceededError` e fallback em memória).
   - **Desktop Electron:** Persistência adicional no processo principal em `<userData>/diagnostics/errors.jsonl` com rotação automática para `errors.bak.jsonl` acima de `2 MB` e sincronização via IPC (`diagnostics:list`, `diagnostics:record`, `diagnostics:clear`, evento `diagnostics:error`).
   - **Justificativa:** Se o motor SQLite/WASM ou o arquivo `nexomente-vault.sqlite` falhar no boot, o sistema de diagnóstico continua registrando e permitindo exportação.
2. **Modelo Diagnóstico com Causa e Consequência (`schemaVersion: 1.0.0`):**
   - Cada entrada armazena `id`, `timestamp`, `lastSeenAt`, `occurrences`, `fingerprint`, `source`, `severity` (`critical` | `error` | `warn`), `module`, `code`, `title`, `message`, `cause`, `consequence`, `action`, `route`, `stack`, `componentStack`, `breadcrumbs` (≤ 15) e `environment`.
3. **Privacidade e Redação Automática (LGPD & Segredos):**
   - Toda entrada passa por sanitização determinística (`errorSanitizer.js` e `diagnosticsStorage.js`) antes de persistir e antes de exportar, removendo chaves de API, tokens Bearer, senhas e caminhos de usuário (`/home/*`, `/Users/*`, `C:\Users\*`), sem jamais capturar o conteúdo de notas ou flashcards.
4. **UX Limpa e Sem Poluição:**
   - Painel **"Diagnóstico & Histórico de Erros"** inserido no slot `ADVANCED_SECTIONS` de `AdvancedSettingsFocusView.jsx` (mantendo `BasicSettingsView.jsx` limpa, apenas com selo discreto quando `errorCount > 0`), além de toasts com deduplicação (`15s`) e ação direta `"Ver detalhes"`.
   - `electron/preload.js` expõe API fechada (`diagnosticsList`, `diagnosticsRecord`, `diagnosticsClear`, `onDiagnosticError`), mantendo intacta a allowlist `ai:stream:*` de `on()`.

## Consequências
- Qualquer erro ou degradação relevante passa a ser rastreável em ambiente Web e Desktop e exportável em JSON ou Markdown em 1 clique.
- A redação determinística protege usuários caso compartilhem o relatório em issues ou suporte.
