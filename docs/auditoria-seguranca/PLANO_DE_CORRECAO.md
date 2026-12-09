# Plano de Correção Priorizado — Auditoria Master de Segurança (NexoMente)

> **Regra de Governança:** Nenhuma alteração de código, dependência ou configuração foi executada nesta auditoria. Este plano deve ser aprovado antes de iniciar a implementação via ciclo PDCA (`/plan` → `/build` → `/check` → `/act`).

---

## P0 — Contenção Imediata (Sem Achados Críticos Confirmados)

Não foram confirmadas vulnerabilidades **CRÍTICAS** (execução remota não-autenticada, vazamento de credencial privilegiada no Git ou comprometimento direto de dados remotos). **Ação P0 imediata recomendada:** priorizar a onda **P1** abaixo antes da próxima release pública desktop.

---

## P1 — Vulnerabilidades Altas (Correção Prioritária na Próxima Etapa)

### 1. Corrigir XSS no Renderizador KaTeX do Copiloto (`SEC-01`)
- **Arquivos afetados:** `app/src/components/ai/CopilotMessageContent.jsx`
- **Alterações necessárias:**
  - Importar `DOMPurify` e sanitizar a saída de `katex.renderToString()` com `{ USE_PROFILES: { html: true, mathMl: true } }`.
  - Passar `trust: false`, `strict: 'ignore'`, `maxSize: 10`, `maxExpand: 100` nas opções do KaTeX.
  - No bloco `catch`, retornar `null` (ou texto escapado) e renderizar fallback como texto React puro (`<code>`), nunca via `dangerouslySetInnerHTML`.
- **Possíveis efeitos colaterais:** Macros LaTeX recursivas (>100 expansões) ou comandos KaTeX não confiáveis (`\href`, `\htmlClass`) deixarão de renderizar — comportamento desejado para segurança.
- **Testes de regressão:** Novo teste em `app/src/test/` validando renderização normal de fórmulas (`E = mc^2`, Bhaskara) + bloqueio de `<img onerror=...>` / `<script>` quando `katex.renderToString` lança erro ou recebe payload malicioso.
- **Critérios de aceitação:** `0` nós `<script>` ou atributos `on*` inseridos no DOM em testes adversariais; renderização visual de fórmulas no Copiloto preservada.

### 2. Endurecer Origens, CORS, `will-navigate` e Origem IPC no Electron Main (`SEC-02`)
- **Arquivos afetados:** `electron/main.js`, `electron/ipc/utils/ipcSecurity.js` (novo), `electron/ipc/windowHandlers.js`, `electron/ipc/vaultHandlers.js`, `electron/ipc/aiHandlers.js`, `electron/ipc/audioHandlers.js`, `electron/ipc/diagnosticsHandlers.js`, `docs/MAPA.md`, `docs/mapa.json`
- **Alterações necessárias:**
  - Substituir `origin.startsWith(allowed)` em `electron/main.js` por comparação exata via `new URL(origin).origin` contra um `Set` estrito.
  - Restringir `onHeadersReceived` com filtro de URL para o app e remover `'Access-Control-Allow-Credentials': ['true']` global.
  - Restringir `will-navigate` em produção exatamente à URL canônica `pathToFileURL(distIndexPath).href`.
  - Criar `assertTrustedSender(event)` validando `event.senderFrame?.url` e aplicá-lo nos 18 handlers IPC.
- **Possíveis efeitos colaterais:** Requisições `fetch` do Renderer para provedores de IA externos precisam continuar funcionando sem o header CORS global sobrescrito — validar no navegador/Electron contra LM Studio/OpenRouter/Gemini.
- **Testes de regressão:** Expandir `app/src/test/securityE12.test.js` e `preloadContract.test.js` testando rejeição de `http://localhost:5174.evil.com`, `file:///etc/hosts` e `senderFrame` externo.
- **Critérios de aceitação:** Bypass por prefixo bloqueado 100%; todos os 18 canais IPC continuam operando normalmente na janela principal e rejeitam origens externas; `npm run mapa:check` verde.

### 3. Atualizar Runtime Electron, Vite e Corrigir Ponto Cego do Gate SCA no CI (`SEC-03`)
- **Arquivos afetados:** `package.json`, `package-lock.json`, `.github/workflows/ci.yml`
- **Alterações necessárias:**
  - Atualizar `electron` para versão livre dos advisories (`>=42.11.16` ou linha suportada corrigida), `vite` (`>=8.1.6`), `electron-builder` (versão corrigida) e transitivas (`shell-quote`, `undici`, `zod`, `extract-zip`, `@xmldom/xmldom`).
  - Adicionar no `.github/workflows/ci.yml` verificação SCA cobrindo também o runtime `electron` (não apenas `--omit=dev`).
- **Possíveis efeitos colaterais:** Upgrade major de `electron` (`41 → 42+`) pode exigir rebuild de módulos nativos (`node-llama-cpp`) e validação do empacotamento Windows NSIS (`scripts/build-release-win.ps1`).
- **Testes de regressão:** Suíte integral Vitest (`56` suítes), `npx vite build`, boot completo `npm run dev:electron` e teste de smoke do instalador Windows NSIS.
- **Critérios de aceitação:** `0` vulnerabilidades críticas/altas em `electron` e `vite` no `npm audit --json`; app desktop e inferência GGUF operando sem regressão.

---

## P2 — Vulnerabilidades Médias (Hardening Estrutural)

### 4. Migrar API Keys Desktop para `electron.safeStorage` e Eliminar Fallback Plaintext (`SEC-04`)
- **Arquivos afetados:** `electron/ipc/secretsHandlers.js` (novo), `electron/preload.js`, `electron/main.js`, `app/src/lib/storage/secureStorage.js`, `docs/MAPA.md`, `docs/mapa.json`
- **Alterações necessárias:**
  - No Desktop, usar `electron.safeStorage.encryptString` / `decryptString` (Windows DPAPI / macOS Keychain / Linux libsecret) armazenando blob em `userData` fora do `localStorage`.
  - No Web, falhar fechado se `!window.crypto?.subtle` (remover retorno em texto plano nas linhas 51 e 68 de `secureStorage.js`) e oferecer modo de chave em `sessionStorage`.
- **Possíveis efeitos colaterais:** Migração aditiva única das chaves existentes no `localStorage` ao abrir o Desktop atualizado (sem exigir redigitação).
- **Testes de regressão:** `app/src/test/securityE12.test.js` + `preloadContract.test.js` + teste unitário do novo handler `secrets:*`.
- **Critérios de aceitação:** `localStorage` no Electron nunca armazena API keys; `encryptSensitiveData` nunca retorna texto puro silenciosamente; `mapa:check` atualizado.

### 5. Endurecer CSP em `index.html` e `electron/main.js` (`SEC-05`)
- **Arquivos afetados:** `index.html`, `electron/main.js`
- **Alterações necessárias:**
  - Em `index.html:6`, trocar `'unsafe-eval'` por `'wasm-unsafe-eval'`, remover `data:` de `script-src` e restringir `http:`/`ws:` em `connect-src` apenas a `localhost`/`127.0.0.1`.
  - Em `electron/main.js:79`, remover `data:` (e avaliar remoção de `'unsafe-inline'` em produção validando Vite/sql.js/KaTeX/Mermaid).
- **Possíveis efeitos colaterais:** Testar cuidadosamente carregamento de `sql-wasm.js`, `vosk-browser` (Web Worker) e `Mermaid` para evitar bloqueios CSP.
- **Testes de regressão:** Teste automatizado verificando ausência de `'unsafe-eval'` em `index.html` + smoke ao vivo no navegador e Electron com `0` violações CSP.
- **Critérios de aceitação:** `0` erros/warnings CSP no console em todas as abas (`Dashboard`, `Notas`, `Grafo`, `Flashcards`, `Dojo`, `Copiloto`, `Configurações`).

### 6. Proteger Middleware de Desenvolvimento contra CSRF/DoS (`SEC-06`)
- **Arquivos afetados:** `vite.config.js`
- **Alterações necessárias:**
  - Em `embeddedAiDevPlugin()`, validar `req.headers.origin` e `req.headers.host` estritamente contra `localhost:5174`/`127.0.0.1:5174`, exigir `Content-Type: application/json` nas rotas `POST`, impor teto de `256 KB` no acumulador de body (retornando `413`), e remover `modelPath` absoluto de `/api/embedded/status`.
- **Possíveis efeitos colaterais:** Nenhum para o frontend legítimo (que já envia JSON na mesma origem `localhost:5174`).
- **Testes de regressão:** Teste de contrato HTTP local rejeitando `Origin` externo (`403`), `Content-Type: text/plain` (`415`) e payload > `256 KB` (`413`).
- **Critérios de aceitação:** Copiloto e TTS continuam funcionando normalmente no modo dev; requisições cross-site ou gigantes são rejeitadas imediatamente.

### 7. Fechar Bypass de Symlink e Impor Limites em `aiHandlers.js` e `audioHandlers.js` (`SEC-07`)
- **Arquivos afetados:** `electron/ipc/aiHandlers.js`, `electron/ipc/audioHandlers.js`
- **Alterações necessárias:**
  - Usar `fs.realpathSync()` dentro de `isInsideAllowedDir()` (falhando fechado em erro).
  - Corrigir `event.senderFrameId` → `event.frameId ?? event.sender?.id ?? "default"` e limitar `maxTokens` (`1..4096`) e tamanho/quantidade de `messages`.
  - Em `audioHandlers.js`, validar `pitch` por regex `/^[+-]?\d{1,3}Hz$/`, limitar `rate` entre `0.5` e `2.0`, limitar `text.length <= 4000` e impor limite total de bytes ao `audioCache`.
- **Possíveis efeitos colaterais:** Nenhum para fluxos normais do usuário (fórmulas, poemas e chat operam muito abaixo desses limites).
- **Testes de regressão:** Novos testes unitários em ambiente `node` para symlink escape, `pitch` inválido, `text` > `4000` chars e `maxTokens` excessivo.
- **Critérios de aceitação:** Symlink fora da pasta permitida é rejeitado; parâmetros malformados retornam erro controlado sem crash ou consumo excessivo de RAM.

### 8. Exigir HTTPS em Hosts Remotos e Validar `hostname` Exato em `httpProvider.js` (`SEC-08`)
- **Arquivos afetados:** `app/src/lib/ai/httpProvider.js`, `app/src/components/settings/AIProviderSettings.jsx`
- **Alterações necessárias:**
  - Parsear `baseUrl` com `new URL()`: permitir `http:` somente para `localhost`, `127.0.0.1` ou `[::1]`; exigir `https:` para qualquer host remoto (exibindo alerta claro na UI de Configurações).
  - Comparar `parsed.hostname` exato ao decidir envio de `x-goog-api-key` e `HTTP-Referer`.
- **Possíveis efeitos colaterais:** Usuários conectando LM Studio/Ollama em outro IP de rede LAN (`http://192.168.x.x`) precisarão de HTTPS ou confirmação explícita de risco em LAN.
- **Testes de regressão:** Testes unitários em `aiService.test.js` cobrindo `http://localhost:1234`, `http://remote.tld` (bloqueado) e `https://evil.tld/?generativelanguage.googleapis.com` (sem `x-goog-api-key`).
- **Critérios de aceitação:** Nenhuma credencial enviada em `http://` remoto; headers específicos de provedor enviados apenas para o hostname oficial exato.

### 9. Fechar Lacunas de Sanitização de Entrada no Editor TipTap (`SEC-09`)
- **Arquivos afetados:** `app/src/components/editor/EditorToolbar.jsx`, `app/src/hooks/useNotaEditor.js`, `app/src/components/common/ImporterModal.jsx`
- **Alterações necessárias:**
  - Validar esquema de URL (`http:`, `https:`, `mailto:`) em `EditorToolbar.jsx` e em `Link.configure({ protocols: ['http', 'https', 'mailto'], validate: ... })`, usando nó estruturado do TipTap em vez de template string HTML.
  - Sanitizar com `DOMPurify` no retorno de `markdownToTipTapHtml()` e na entrada de `editor.commands.setContent()`.
  - Em `handleResumoOpen()`, inserir `blockquote` via estrutura JSON do TipTap (sem interpolar string HTML).
- **Possíveis efeitos colaterais:** Links com esquemas não-HTTP (ex.: `file://`, `javascript:`) passam a ser rejeitados no editor — comportamento esperado.
- **Testes de regressão:** Expandir `useNotaEditor.test.jsx` com casos de `.md` malicioso, resumo IA com tags HTML e link `javascript:`.
- **Critérios de aceitação:** `0` esquemas perigosos aceitos; edição, importação `.md` e resumo IA preservam formatação esperada.

### 10. Corrigir Dependabot e Endurecer GitHub Actions CI (`SEC-10`)
- **Arquivos afetados:** `.github/dependabot.yml`, `.github/workflows/ci.yml`
- **Alterações necessárias:**
  - Alterar `directory: "/nexomente"` → `directory: "/"` em `.github/dependabot.yml` e adicionar bloco `package-ecosystem: "github-actions"`.
  - Adicionar `permissions: { contents: read }` em `.github/workflows/ci.yml` e fixar `actions/checkout` e `actions/setup-node` por commit SHA completo.
- **Possíveis efeitos colaterais:** Nenhum (CI apenas lê código e executa lint/testes/build).
- **Testes de regressão:** Validar execução verde do workflow CI e primeira execução bem-sucedida do Dependabot na raiz `/`.
- **Critérios de aceitação:** Dependabot concluindo sem erro e job CI rodando com `permissions: { contents: read }`.

---

## P3 — Melhorias Preventivas (Baixo / Informativo)

### 11. Sanitizar Telemetria Sentry e Garantir Opt-in (`SEC-11`)
- **Arquivos afetados:** `app/src/main.jsx`
- **Alterações necessárias:** Configurar `sendDefaultPii: false`, integrar `beforeSend`/`beforeBreadcrumb` com `sanitizeDiagnosticData()`, remover `replayIntegration()` por padrão e condicionar envio externo a opt-in explícito.
- **Critérios de aceitação:** Evento sintético com `sk-*` e caminho pessoal sai 100% redigido pelo `beforeSend`.

### 12. Ativar Electron Fuses e Avaliar Criptografia Opt-in de Backups (`SEC-12`)
- **Arquivos afetados:** `package.json`, `scripts/afterPack-fuses.js` (novo), `app/src/components/settings/DataBackupSettings.jsx`
- **Alterações necessárias:** Integrar `@electron/fuses` no empacotamento desktop (`RunAsNode=false`, `EnableNodeCliInspectArguments=false`, `OnlyLoadAppFromAsar=true`, `EnableCookieEncryption=true`); opcionalmente oferecer exportação de backup cifrado por senha.
- **Critérios de aceitação:** Executável empacotado recusa `ELECTRON_RUN_AS_NODE=1` e `--inspect`.

### 13. Acompanhar `BUR-26` e Migrar `hardwareDetector.js` para `execFileSync` (`SEC-13`)
- **Arquivos afetados:** `electron/ai/hardwareDetector.js`, `package.json` (etapa futura TipTap v3 / STT)
- **Alterações necessárias:** Trocar `execSync` por `execFileSync` (com args em array e `shell: false`) e corrigir `--format:csv,noheader` → `--format=csv,noheader`; planejar atualização futura de `katex@0.19+` / `vosk-browser` / `tar@8+`.
- **Critérios de aceitação:** Detecção de GPU funcionando em Windows/Linux/macOS sem spawn de shell.
