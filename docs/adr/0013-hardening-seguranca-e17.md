# ADR-0013: Hardening de Segurança P1/P2 Pós-Auditoria Master (`E17`)

- **Data:** 2026-12-09
- **Status:** Aceita
- **Etapa:** `E17` (origens: Auditoria Master `docs/auditoria-seguranca/INVENTARIO_DE_RISCOS.md`)

## Contexto
A Auditoria Master de Segurança sobre a release `v1.1.1` confirmou **10 achados cirúrgicos** sem breaking change (`SEC-01`, `SEC-02`, `SEC-04`, `SEC-05`, `SEC-06`, `SEC-07`, `SEC-08`, `SEC-09`, `SEC-10`, `SEC-11`), além do upgrade major de `electron@41.3.0` (`SEC-03`), isolado para a etapa dedicada **`E18`** para evitar riscos de regressão no binário nativo/GGUF nesta onda.

## Decisão
1. **XSS & Renderização Segura (`SEC-01`, `SEC-09`):** sanitizar toda saída HTML do KaTeX com `DOMPurify`, configurar `trust: false` + `maxExpand: 100` + `maxSize: 10`, escapar totalmente o fallback `catch`, aplicar `DOMPurify` na entrada de `ImporterModal` e `useNotaEditor.setContent`, validar protocolos (`http:`, `https:`, `mailto:`) em `EditorToolbar`/`TipTap Link` e usar inserção estruturada ProseMirror sem interpolação de HTML cru.
2. **Fronteira Electron Main ↔ IPC (`SEC-02`, `SEC-07`):** criar módulo central `electron/ipc/utils/ipcSecurity.js` validando origens por igualdade exata via `new URL()`, restringindo `will-navigate` em produção exatamente ao `dist/index.html`, removendo `Access-Control-Allow-Credentials: true` global de `onHeadersReceived`, aplicando `assertTrustedIpcSender(event)` em todos os canais IPC, usando `fs.realpathSync()` em `isInsideAllowedDir()`, impondo limites em `aiHandlers.js`/`audioHandlers.js` e escrita atômica em `config.json`.
3. **Segredos Desktop com Cofre Nativo do SO (`SEC-04`):** introduzir `electron/ipc/secretsStorage.js` e `electron/ipc/secretsHandlers.js` (canais `secrets:get`, `secrets:set`, `secrets:delete` usando `electron.safeStorage` — DPAPI/Keychain/libsecret) e remover o fallback silencioso para texto plano em `secureStorage.js` no modo Web.
4. **CSP, Transporte HTTP, Middleware Dev & CI (`SEC-05`, `SEC-06`, `SEC-08`, `SEC-10`, `SEC-11`):** alinhar `index.html` removendo `'unsafe-eval'` e `http:`/`ws:` irrestritos; exigir `https:` para hosts remotos e `hostname` exato em `httpProvider.js`; proteger rotas `/api/*` do `vite.config.js` contra CSRF (`Origin`/`Host`/`Content-Type: application/json`) e DoS (`256 KB`); corrigir `.github/dependabot.yml` (`directory: "/"`) e adicionar `permissions: { contents: read }` + SHAs fixados no `ci.yml`; adicionar `sendDefaultPii: false` e `beforeSend` com `sanitizeDiagnosticData()` em `app/src/main.jsx`.

## Consequências
- **Positivas:** Fecha 10 vulnerabilidades reais (2 Altas, 7 Médias, 1 Baixa) sem alterar o layout visual, sem quebrar APIs existentes e mantendo 100% de retrocompatibilidade dos dados locais.
- **Trade-offs / Contratos:** O barramento IPC cresce de `18` para `21` canais (`secrets:get`, `secrets:set`, `secrets:delete`), refletidos em `electron/preload.js`, `docs/MAPA.md`, `docs/mapa.json` e `preloadContract.test.js`. O upgrade de `electron` (`SEC-03`) e Electron Fuses (`SEC-12`) ficam agendados em `docs/05-buracos.md` para a etapa dedicada **`E18`**.
