# Relatório Executivo — Auditoria Master de Segurança (NexoMente)

- **Projeto:** NexoMente (`v1.1.1`, revisão revisada: `5b1e75e` / release `v1.1.1` em `08427d6`)
- **Data da Auditoria:** 2026-12-09
- **Tipo de Arquitetura:** Aplicação Híbrida Local-First (**Web SPA React 18 + Vite 8** e **Desktop Electron 41**) com **SQLite WASM (`sql.js`)**, **LLM Local (`node-llama-cpp`)** e integrações opcionais de nuvem (OpenAI-compatível, MsEdgeTTS, Sentry).
- **Escopo:** Código-fonte completo (`app/src/`, `electron/`, `vite.config.js`, `index.html`), dependências (`package.json`, `package-lock.json`), pipelines (`.github/workflows/ci.yml`, `.github/dependabot.yml`), histórico Git (`168` commits via Gitleaks) e bundle `dist/`.
- **Postura:** Auditoria somente-leitura e baseada em evidências verificáveis (nenhum arquivo de código, dependência ou configuração foi alterado).

---

## 1. Resumo da Situação Atual

O NexoMente já apresenta controles relevantes de hardening (como `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` no Electron, queries SQLite parametrizadas em todos os repositórios, `DOMPurify` no `MermaidViewer`, sanitização determinística de logs diagnósticos e **zero credenciais vazadas em 168 commits do histórico Git**).

Contudo, a inspeção profunda linha a linha identificou **falhas reais que violam fronteiras de confiança** — especialmente na fronteira **Conteúdo Externo/LLM → Renderer → Electron Main (IPC)**, no armazenamento local de chaves de API, na política CSP do modo Web e em pontos cegos do pipeline SCA/Dependabot. **O projeto não deve ser considerado totalmente endurecido antes da remediação dos itens P0/P1.**

---

## 2. Sumário Quantitativo de Achados Confirmados

| Severidade | Quantidade | Identificadores |
| :--- | :---: | :--- |
| **CRÍTICO** | **0** | *(Nenhum comprometimento remoto não-autenticado ou vazamento de credencial privilegiada confirmado no repositório)* |
| **ALTO** | **3** | `SEC-01`, `SEC-02`, `SEC-03` |
| **MÉDIO** | **7** | `SEC-04`, `SEC-05`, `SEC-06`, `SEC-07`, `SEC-08`, `SEC-09`, `SEC-10` |
| **BAIXO** | **2** | `SEC-11`, `SEC-12` |
| **INFORMATIVO** | **1** | `SEC-13` |
| **Total** | **13** | **13 achados confirmados** + limitações registradas em `STATUS_DA_AUDITORIA.md` |

---

## 3. Principais Riscos (Top 5 Prioridades)

1. **`SEC-01` (ALTO — XSS no Copiloto IA):** `CopilotMessageContent.jsx` injeta a saída de `katex.renderToString()` em `dangerouslySetInnerHTML` **sem `DOMPurify`** e, em caso de exceção no `catch`, devolve a **string bruta não escapada** da fórmula direto ao DOM. Uma resposta maliciosa de API externa ou prompt injection indireto pode executar script no renderer.
2. **`SEC-02` (ALTO — Quebra de Isolamento de Origem e CORS no Electron Main):** `electron/main.js` valida origens por prefixo (`origin.startsWith(...)`), aplica `Access-Control-Allow-Credentials: true` globalmente via `onHeadersReceived`, permite `will-navigate` para qualquer URL `file://` em produção e não valida `event.senderFrame.url` nos 18 handlers IPC.
3. **`SEC-03` (ALTO — Ponto Cego no Gate SCA para o Runtime Electron):** `electron@41.3.0` está em `devDependencies` apesar de ser o **runtime de produção empacotado**. Por isso, `npm audit --omit=dev` no CI oculta **16 advisories no `electron`** (vários `high`, incluindo bypass de sandbox em popups e leitura cross-origin em protocolos `file:`/`http:`) e mais vulnerabilidades em `vite`, `electron-builder` e `shell-quote` (`37` vulnerabilidades no `npm audit` total).
4. **`SEC-04` (MÉDIO — Proteção Fraca de API Keys em `localStorage`):** `secureStorage.js` deriva a chave AES-256-GCM de `navigator.userAgent` + resolução de tela + salt fixo hardcoded (`"nexomente_secure"`), além de cair silenciosamente em **texto plano** se `crypto.subtle` não estiver disponível, sem usar `electron.safeStorage` (DPAPI/Keychain/libsecret) no Desktop.
5. **`SEC-10` (MÉDIO — Dependabot Inoperante e CI sem `permissions:`):** `.github/dependabot.yml` aponta para `directory: "/nexomente"` em vez de `"/"` (confirmado falhando no GitHub Actions), e `.github/workflows/ci.yml` não declara `permissions: { contents: read }` nem Actions fixadas por SHA.

---

## 4. Pontos Positivos Confirmados (Controles Eficazes)

- **Varredura de Segredos (`Gitleaks`):** `168` commits (`17,78 MB`) auditados com **`0` vazamentos**; zero `.env`, `.pem`, `.key`, `.sqlite` ou credenciais no código ou no bundle `dist/`.
- **SQL Injection (SQLite):** todos os 8 repositórios (`notasRepo`, `flashcardsRepo`, `materiasRepo`, `pastasRepo`, `poemasRepo`, `sessoesRepo`, `tagsQueueRepo`, `xpRepo`) utilizam consultas parametrizadas (`?`) e colunas fixas em allowlist.
- **Isolamento Base do BrowserWindow & Preload:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` ativos e `preload.js` com allowlist estrita `ai:stream:*` para listeners.
- **Sanitização de Diagnósticos (`E14`):** `errorSanitizer.js` remove padrões `sk-*`, `AIza*`, `gsk_*`, `Bearer`, JWT e caminhos pessoais antes de persistir/exportar logs.
- **Mermaid (`MermaidViewer.jsx`):** usa `securityLevel: 'strict'` + `DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true } })`.

---

## 5. Recomendação de Execução

Recomenda-se executar o plano estruturado em [`PLANO_DE_CORRECAO.md`](./PLANO_DE_CORRECAO.md) em ondas controladas pelo ciclo PDCA (`/discover` → `/plan` → `/build` → `/check` → `/act`):
- **Onda Imediata (P0/P1):** corrigir `SEC-01`, `SEC-02`, `SEC-05`, `SEC-09` e `SEC-10` (correções cirúrgicas de baixo risco de regressão) + planejar upgrade coordenado de `SEC-03` (`electron` / `vite` / `electron-builder`).
- **Onda Subsequente (P2):** migrar segredos desktop para `electron.safeStorage` (`SEC-04`), endurecer `vite.config.js` (`SEC-06`), `aiHandlers.js`/`audioHandlers.js` (`SEC-07`) e `httpProvider.js` (`SEC-08`).
- **Onda Preventiva (P3):** blindar `Sentry.init` (`SEC-11`), ativar Electron Fuses e avaliar criptografia opt-in de backup (`SEC-12`) e acompanhar `BUR-26` (`SEC-13`).
