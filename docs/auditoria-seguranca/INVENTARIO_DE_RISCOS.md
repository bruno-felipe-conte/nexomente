# Inventário de Riscos — Auditoria Master de Segurança (NexoMente)

> Todos os achados abaixo foram verificados diretamente no código-fonte, lockfile ou histórico Git do NexoMente (`v1.1.1`, revisão `5b1e75e`). Nenhuma credencial real foi exposta; vulnerabilidades confirmadas estão separadas de itens pendentes de validação em [`STATUS_DA_AUDITORIA.md`](./STATUS_DA_AUDITORIA.md).

---

## `SEC-01` — XSS no Renderizador KaTeX do Copiloto (Ausência de `DOMPurify` + Fallback HTML Bruto)

- **Identificador:** `SEC-01`
- **Status:** Confirmada
- **Severidade:** **ALTO**
- **Descrição:** A função `renderLatex()` injeta o HTML gerado pelo KaTeX diretamente via `dangerouslySetInnerHTML` sem sanitização posterior com `DOMPurify`, sem `trust: false` explícito nem limites de expansão (`maxExpand`/`maxSize`). No bloco `catch`, caso `katex.renderToString()` lance exceção, a função retorna a string `formula` **sem escape HTML**, entregue diretamente a `dangerouslySetInnerHTML`.
- **Evidência Técnica:**
  ```js
  // app/src/components/ai/CopilotMessageContent.jsx:19-29
  function renderLatex(formula, displayMode = false) {
    try {
      return katex.renderToString(formula, {
        displayMode,
        throwOnError: false,
        output: 'htmlAndMathml',
      });
    } catch {
      return displayMode ? `\n$$ ${formula} $$\n` : `$${formula}$`;
    }
  }
  ```
  Retorno consumido em `dangerouslySetInnerHTML={{ __html: html }}` (linha 285) e `dangerouslySetInnerHTML={{ __html: mathHtml }}` (linha 411). Além disso, `katex@0.16.47` permanece afetado por `GHSA-238p-pmpm-9mq7` (`BUR-26`).
- **Arquivo e Localização:** `app/src/components/ai/CopilotMessageContent.jsx:19-29, 280-286, 404-413`
- **Cenário de Exploração:** Um provedor de IA remoto comprometido (ou uma nota/documento importado contendo prompt injection indireto que induz o LLM a responder com bloco `$$...$$` malformado que dispare exceção no KaTeX junto de markup HTML) faz o Copiloto renderizar HTML não sanitizado no DOM do aplicativo.
- **Impacto Potencial:** Execução de JavaScript no contexto do Renderer (roubo de chaves de API em `localStorage`, leitura/adulteração do banco SQLite WASM e invocação de `window.electronAPI` no Desktop).
- **Probabilidade:** Média (exige resposta manipulada de LLM ou conteúdo externo processado pelo Copiloto + condição de exceção ou bypass KaTeX).
- **Correção Recomendada:**
  1. Passar explicitamente `trust: false`, `strict: 'ignore'`, `maxSize: 10`, `maxExpand: 100` em `katex.renderToString`.
  2. Sanitizar toda saída de `renderLatex()` com `DOMPurify.sanitize(rendered, { USE_PROFILES: { html: true, mathMl: true } })`.
  3. No `catch`, escapar `& < > " '` ou retornar `null` e renderizar o fallback como texto React (nunca via `dangerouslySetInnerHTML`).
- **Como Verificar a Correção:** Teste unitário em `CopilotMessageContent` injetando fórmula que force exceção no `katex.renderToString` contendo tags HTML/handlers e validando que nenhum elemento `<script>`, `<img onerror>` ou `<svg onload>` é inserido no DOM.

---

## `SEC-02` — Bypass de Origem por Prefixo (`startsWith`), CORS Global com Credenciais e `will-navigate` Permissivo no Electron Main

- **Identificador:** `SEC-02`
- **Status:** Confirmada
- **Severidade:** **ALTO**
- **Descrição:** Três fragilidades combinadas na camada de isolamento do processo principal do Electron enfraquecem a fronteira entre o Renderer confiável e origens externas/locais:
  1. `isAllowedOrigin(origin)` usa `origin.startsWith(allowed)` em vez de igualdade exata de origem.
  2. `session.defaultSession.webRequest.onHeadersReceived` injeta `Access-Control-Allow-Origin: <origin>` e `Access-Control-Allow-Credentials: true` em **todas** as respostas HTTP/HTTPS da sessão.
  3. `will-navigate` em produção libera qualquer URL iniciada por `file://` (não restringe ao `dist/index.html` da aplicação), e nenhum dos 18 handlers `ipcMain.handle` verifica `event.senderFrame.url`.
- **Evidência Técnica:**
  - `electron/main.js:59-61`: `ALLOWED_ORIGINS.some(allowed => origin.startsWith(allowed))` — aceita `http://localhost:5174.attacker.tld` e `file:///qualquer/arquivo.html`.
  - `electron/main.js:68-105`: `onHeadersReceived` sem filtro `urls` aplica `'Access-Control-Allow-Credentials': ['true']` e sobrescreve headers de respostas de terceiros.
  - `electron/main.js:151-158`: `: url.startsWith('file://')` sem comparar com o caminho canônico do `dist/index.html`.
  - `electron/ipc/*.js`: nenhum `ipcMain.handle` valida `event.senderFrame`.
- **Arquivo e Localização:** `electron/main.js:50-105, 151-158`; `electron/ipc/*.js` (todos os 18 canais)
- **Cenário de Exploração:** Se a janela principal for induzida a navegar para outro arquivo `file://` local ou para um host com prefixo coincidente em desenvolvimento, o documento carregado recebe o `preload.js` intacto (`window.electronAPI`) e pode invocar livremente `vault:load`, `vault:save`, `vault:purge`, `config:set`, `ai:embeddedChat` e `diagnostics:*`.
- **Impacto Potencial:** Acesso total ao cofre SQLite local, sobrescrita/exclusão de dados, abuso do motor LLM local e manipulação de configurações persistidas.
- **Probabilidade:** Baixa a Média (depende de vetor de navegação interna ou XSS combinado; impacto estrutural alto na fronteira Electron).
- **Correção Recomendada:**
  1. Validar origens por igualdade estrita de `new URL(origin).origin` em um `Set` exato.
  2. Restringir `will-navigate` em produção exatamente à URL `pathToFileURL(path.join(__dirname, '../dist/index.html')).href` (permitindo apenas query/hash no mesmo arquivo).
  3. Aplicar filtro de URL no `onHeadersReceived` apenas para a origem do app e remover `Access-Control-Allow-Credentials: true` global.
  4. Criar helper central `assertTrustedIpcSender(event)` verificando `event.senderFrame?.url` e aplicá-lo em todos os 18 handlers IPC.
- **Como Verificar a Correção:** Testes unitários em `securityE12.test.js` / `preloadContract.test.js` validando rejeição de `http://localhost:5174.evil.com`, `file:///etc/passwd` e chamadas IPC vindas de `senderFrame` não confiável.

---

## `SEC-03` — Runtime Electron (`41.3.0`) e Tooling de Build com CVEs Altos/Críticos Ocultados do Gate SCA do CI

- **Identificador:** `SEC-03`
- **Status:** Confirmada
- **Severidade:** **ALTO**
- **Descrição:** Embora o `electron@41.3.0` seja empacotado e distribuído em produção como runtime do aplicativo desktop, ele está listado em `devDependencies` (padrão do `electron-builder`). Consequentemente, o gate `npm audit --omit=dev --audit-level=critical` em `.github/workflows/ci.yml` **não audita o runtime Electron**. A execução de `npm audit` completo revelou **37 vulnerabilidades** (`1` crítica, `20` altas, `13` moderadas, `3` baixas), incluindo **16 advisories diretamente no `electron@41.3.0`** (corrigíveis com upgrade).
- **Evidência Técnica:**
  - `package.json:70`: `"electron": "^41.3.0"` em `devDependencies` (instalado: `41.3.0`).
  - `.github/workflows/ci.yml:28`: `run: npm audit --omit=dev --audit-level=critical`.
  - Saída de `npm audit --json`:
    - `electron <=42.11.15` (**high**, fix disponível): inclui `GHSA-hq2x-r82h-9wj4` e `GHSA-gr2m-v5gq-v685` (perda de restrições de sandbox em janelas/popups), `GHSA-j84w-jfhq-vhvj` (leitura cross-origin em handlers `file:`/`http:`), `GHSA-9qh4-3jw8-366w` (`<webview>`), `GHSA-jr5w-w6x2-84p9` (certificados intermediários eMudhra) e `extract-zip` (`GHSA-jmr9-qjv8-65gv`).
    - `shell-quote <=1.8.4` (**critical**, dev/build transitive, `GHSA-w7jw-789q-3m8p`).
    - `vite@8.0.10` (`8.0.0 - 8.1.5`, **high**, bypass `server.fs.deny` no Windows `GHSA-fx2h-pf6j-xcff`, `launch-editor` `GHSA-587h-7wmj-h5pm`).
    - `electron-builder@26.8.1` (**high**), `undici` (**high**), `zod` (**high**), `@xmldom/xmldom` (**high**).
- **Arquivo e Localização:** `package.json:59-86`, `package-lock.json`, `.github/workflows/ci.yml:27-28`
- **Cenário de Exploração:** Vulnerabilidades conhecidas do Chromium/Electron (como bypass de sandbox em popups ou leitura cross-origin em `file://`) permanecem ativas nos instaladores Windows distribuídos sem qualquer alerta no CI.
- **Impacto Potencial:** Quebra de isolamento de sandbox no desktop ou comprometimento do ambiente de desenvolvimento (via `vite` dev server no Windows).
- **Probabilidade:** Média (advisories públicos conhecidos com correção upstream disponível).
- **Correção Recomendada:**
  1. Planejar etapa dedicada de atualização coordenada de `electron` (para linha corrigida `>=42.11.16` ou patch de segurança compatível), `vite` (`>=8.1.6`), `electron-builder` e dependências transitivas corrigíveis.
  2. Adicionar no CI um step específico que audite `electron` e pacotes de runtime empacotado (não apenas `--omit=dev`), mantendo bloqueio para críticas/altas corrigíveis.
- **Como Verificar a Correção:** Executar `npm audit --json` verificando `0` vulnerabilidades críticas/altas em `electron` e `vite`, além de validar o CI verde e testes E2E no app Electron.

---

## `SEC-04` — Criptografia Fraca/Previsível de API Keys no `localStorage` e Fallback Silencioso em Texto Plano

- **Identificador:** `SEC-04`
- **Status:** Confirmada
- **Severidade:** **MÉDIO**
- **Descrição:** O módulo `secureStorage.js` cifra API keys (`nexomente_ai_http_api_key`, `nexomente_gemini_key`) com AES-256-GCM usando uma chave derivada por `PBKDF2` a partir de dados públicos do navegador (`navigator.userAgent`, `screen.width`, `screen.height`) e um salt estático hardcoded (`"nexomente_secure"`). Além disso, se `window.crypto.subtle` não estiver disponível ou lançar exceção, a função grava o segredo **em texto plano** sem falhar. No Electron Desktop, a API segura do sistema operacional (`electron.safeStorage` — DPAPI/Keychain/libsecret) não é utilizada.
- **Evidência Técnica:**
  ```js
  // app/src/lib/storage/secureStorage.js:8, 19, 51, 68
  const SALT = new Uint8Array([110, 101, 120, 111, 109, 101, 110, 116, 101, 95, 115, 101, 99, 117, 114, 101]);
  const rawId = `${navigator.userAgent || "default"}_${screen.width || 1920}x${screen.height || 1080}_nexomente`;
  ...
  if (!key) return plainText;
  ```
- **Arquivo e Localização:** `app/src/lib/storage/secureStorage.js:8-69, 134-182`
- **Cenário de Exploração:** Um ator com acesso aos arquivos de perfil do Chromium/Electron (ex.: malware infostealer local ou backup do perfil) ou um script via XSS lê `localStorage`, recompõe trivialmente `rawId` + `SALT` e decifra todas as chaves de API pagas do usuário offline. Em origens HTTP não-localhost, `crypto.subtle` fica indefinido e a chave é salva literalmente em texto puro.
- **Impacto Potencial:** Comprometimento e abuso financeiro das chaves de API externas (OpenAI, Gemini, OpenRouter, Groq) pertencentes ao usuário.
- **Probabilidade:** Média (técnica trivial de reversão offline; depende de acesso local ao perfil ou XSS).
- **Correção Recomendada:**
  1. **Desktop (Electron):** criar canais IPC dedicados (`secrets:set`, `secrets:get`, `secrets:delete`) respaldados por `electron.safeStorage.encryptString/decryptString` (armazenando apenas o blob protegido pelo DPAPI/Keychain fora do `localStorage`).
  2. **Web SPA:** remover fallback silencioso para texto plano (falhar fechado se `!crypto.subtle`), oferecer opção de manter a chave apenas em memória/`sessionStorage` e documentar explicitamente a limitação inerente ao `localStorage` no navegador.
- **Como Verificar a Correção:** Inspecionar `localStorage` no Electron após salvar uma API key (não deve conter a chave nem blob derivável de UA/tela) e testar `encryptSensitiveData` com `crypto.subtle = undefined` garantindo rejeição em vez de retorno em texto claro.

---

## `SEC-05` — CSP Permissiva em `index.html` (`'unsafe-eval'`, `'unsafe-inline'`, `http:`, `ws:`) e `'unsafe-inline'`/`data:` no Electron

- **Identificador:** `SEC-05`
- **Status:** Confirmada
- **Severidade:** **MÉDIO**
- **Descrição:** Enquanto `electron/main.js` endureceu parcialmente a CSP na `E12` (removendo `'unsafe-eval'`), o `index.html` manteve uma meta-tag CSP altamente permissiva com `'unsafe-eval'`, `'unsafe-inline'`, `data:`, `blob:`, `http:` e `ws:`. No modo Web SPA, essa é a única política CSP aplicada. Mesmo no Electron (`electron/main.js:79`), `script-src` ainda permite `'unsafe-inline'`, `blob:` e `data:`.
- **Evidência Técnica:**
  - `index.html:6`: `default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: https: http:; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data:; ... connect-src 'self' https: http: ws: wss: data: blob:;`
  - `electron/main.js:79`: `"script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: data:"`
- **Arquivo e Localização:** `index.html:6`; `electron/main.js:77-90`
- **Cenário de Exploração:** Em combinação com qualquer vetor XSS (como `SEC-01`), `'unsafe-inline'`, `'unsafe-eval'` e `data:` permitem execução direta de payloads inline e exfiltração de dados para servidores `http:` ou `ws:` arbitrários no modo Web.
- **Impacto Potencial:** Redução severa da defesa em profundidade contra XSS e exfiltração de dados locais.
- **Probabilidade:** Média (encadeada com XSS).
- **Correção Recomendada:**
  1. Atualizar `index.html` removendo `'unsafe-eval'` (substituindo por `'wasm-unsafe-eval'`), removendo `data:` de `script-src` e restringindo `http:`/`ws:` em `connect-src` apenas a `http://localhost:*` e `http://127.0.0.1:*`.
  2. Em produção no `electron/main.js`, remover `'unsafe-inline'` e `data:` de `script-src` (validando compatibilidade com Vite/sql.js/Vosk).
- **Como Verificar a Correção:** Inspecionar headers de resposta no DevTools (Electron e Web), validar zero violações CSP nos fluxos de `sql.js`, `Vosk`, `Mermaid` e `KaTeX`, e confirmar bloqueio de `<script>inline</script>` e `eval()`.

---

## `SEC-06` — Middleware Dev (`vite.config.js`) Vulnerável a CSRF Cross-Site, DoS de Memória sem Limite de Body e Vazamento de Caminho Local

- **Identificador:** `SEC-06`
- **Status:** Confirmada
- **Severidade:** **MÉDIO**
- **Descrição:** O plugin `embeddedAiDevPlugin()` em `vite.config.js` expõe 3 endpoints HTTP locais (`/api/embedded/status`, `/api/embedded/chat`, `/api/tts/synthesize`) sem validação de `Origin`/`Host`/`Sec-Fetch-Site`, sem exigir `Content-Type: application/json` (permitindo `POST` cross-origin via `text/plain` sem preflight CORS) e sem limite de tamanho do corpo da requisição (`body += chunk`). Além disso, `/api/embedded/status` retorna `modelPath` com o caminho absoluto da máquina do desenvolvedor.
- **Evidência Técnica:**
  - `vite.config.js:25`: `modelPath: info.modelPath` retornado no JSON público de `/api/embedded/status`.
  - `vite.config.js:40-45` e `77-82`: `req.on('data', chunk => { body += chunk; })` sem limite de bytes nem validação de `Origin`/`Content-Type`.
  - Adicionalmente, `vite@8.0.10` possui `GHSA-9jrq-w75r-8gcw` (execução cross-origin em middleware customizado).
- **Arquivo e Localização:** `vite.config.js:9-129`
- **Cenário de Exploração:** Enquanto o desenvolvedor executa `npm run dev:vite` na porta `5174`, qualquer página web maliciosa aberta no navegador pode enviar requisições `POST` (`Content-Type: text/plain`) para `http://localhost:5174/api/embedded/chat` ou `/api/tts/synthesize`, disparando inferência local na GPU/CPU (trava de máquina/OOM) ou abuso do serviço TTS externo sem consentimento.
- **Impacto Potencial:** Abuso de recursos locais (GPU/RAM/CPU), travamento do processo Node de desenvolvimento e vazamento de caminhos do sistema de arquivos.
- **Probabilidade:** Baixa a Média (restrito ao período em que `vite` dev server está rodando localmente).
- **Correção Recomendada:**
  1. Validar `req.headers.origin` (quando presente) e `req.headers.host` estritamente contra `localhost:5174` / `127.0.0.1:5174`.
  2. Exigir `Content-Type: application/json` em rotas `POST` (forçando preflight CORS).
  3. Impor limite rígido de tamanho do body (ex.: `256 KB`, destruindo o stream e retornando `413 Payload Too Large`).
  4. Omitir `modelPath` absoluto em `/api/embedded/status` (retornar apenas `modelName`).
- **Como Verificar a Correção:** Enviar requisição `POST` com `Origin: https://evil.example` ou `Content-Type: text/plain` e body > `256 KB` contra `http://localhost:5174/api/embedded/chat` em ambiente local e confirmar respostas `403`/`415`/`413`.

---

## `SEC-07` — Bypass Lexical de Symlink no Confinamento de Modelos (`aiHandlers.js`) e Falta de Validação/Limites em `aiHandlers.js` e `audioHandlers.js`

- **Identificador:** `SEC-07`
- **Status:** Confirmada
- **Severidade:** **MÉDIO**
- **Descrição:**
  1. `isInsideAllowedDir()` em `aiHandlers.js` valida apenas `path.resolve()` (análise lexical), sem resolver symlinks via `fs.realpathSync()`.
  2. `audioHandlers.js` aceita `pitch` como string arbitrária sem validação, repassada diretamente às opções SSML do `msedge-tts`, não aplica clamp em `rate` e não limita o tamanho de `text` (nem o volume em bytes armazenado no `audioCache`).
  3. `aiHandlers.js` não aplica limites superiores a `maxTokens` nem ao tamanho de `messages`, e referencia `event.senderFrameId` (inexistente no `IpcMainInvokeEvent` do Electron, caindo sempre no bucket `"default"`).
- **Evidência Técnica:**
  - `electron/ipc/aiHandlers.js:119-127`: `path.resolve(targetPath)` + `path.relative(...)` sem `fs.realpathSync()`.
  - `electron/ipc/aiHandlers.js:342`: `const maxTokens = Number(options.max_tokens || options.num_predict) || 800;` (sem `Math.min`).
  - `electron/ipc/aiHandlers.js:481`: `const key = event.senderFrameId || "default";`.
  - `electron/ipc/audioHandlers.js:22-26`: `if (typeof pitch === 'string') return pitch;` e linha `50-55` sem limite de `text.length`.
- **Arquivo e Localização:** `electron/ipc/aiHandlers.js:119-151, 342-353, 480-491`; `electron/ipc/audioHandlers.js:13-26, 50-65, 129-133`
- **Cenário de Exploração:** (a) Um link simbólico dentro de `userData` apontando para fora do diretório permitido passa por `isInsideAllowedDir`; (b) via IPC comprometido ou entrada malformada, `pitch` injeta atributos/tags SSML na chamada `msedge-tts`, ou um `text` gigante / `maxTokens: 1000000` bloqueia o processo principal do Electron por consumo excessivo de RAM/CPU.
- **Impacto Potencial:** Escape de confinamento de diretório via symlink, injeção de SSML na síntese de voz e negação de serviço local (OOM/travamento do processo Main).
- **Probabilidade:** Baixa a Média (requer acesso ao renderer/IPC ou criação prévia de symlink local).
- **Correção Recomendada:**
  1. Em `isInsideAllowedDir()`, canonicalizar base e alvo com `fs.realpathSync()` (falhando fechado em caso de erro).
  2. Em `audioHandlers.js`, restringir `pitch` a regex `/^[+-]?\d{1,3}Hz$/`, aplicar clamp em `rate` (`0.5` a `2.0`), limitar `cleanText.length <= 4000` e impor teto de bytes ao `audioCache`.
  3. Em `aiHandlers.js`, limitar `maxTokens` (`1..4096`), limitar quantidade/tamanho total de `messages` e usar `event.frameId ?? event.sender?.id ?? "default"`.
- **Como Verificar a Correção:** Testes unitários em `node` cobrindo symlink apontando para fora de `userData`, `pitch` malicioso (`"+0Hz\"><break/>"`), `text` > `4000` chars e `maxTokens: 999999`.

---

## `SEC-08` — Envio de Credenciais de IA sobre `http://` Remoto e Validação de Host por Substring em `httpProvider.js`

- **Identificador:** `SEC-08`
- **Status:** Confirmada
- **Severidade:** **MÉDIO**
- **Descrição:** O `httpProvider.js` envia o cabeçalho `Authorization: Bearer <apiKey>` para qualquer URL configurada, inclusive `http://` em hosts remotos (não-loopback), sem impor HTTPS. Além disso, decide anexar `x-goog-api-key` e `HTTP-Referer` com base em `.includes('generativelanguage.googleapis.com')` e `.includes('openrouter')`, vulnerável a URLs com essas palavras no path/query/subdomínio.
- **Evidência Técnica:**
  ```js
  // app/src/lib/ai/httpProvider.js:38-49
  const targetUrl = (baseUrl || this.getBaseUrl() || '').toLowerCase();
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
    if (targetUrl.includes('generativelanguage.googleapis.com')) {
      headers['x-goog-api-key'] = apiKey;
    }
  }
  if (targetUrl.includes('openrouter')) { ... }
  ```
- **Arquivo e Localização:** `app/src/lib/ai/httpProvider.js:10-29, 35-51, 58, 104`; `app/src/components/settings/AIProviderSettings.jsx:73-95`
- **Cenário de Exploração:** Um usuário (ou configuração adulterada em `localStorage`) configura um endpoint remoto com `http://` em vez de `https://`, transmitindo sua chave de API e o conteúdo privado de suas notas em texto claro pela rede.
- **Impacto Potencial:** Interceptação de credenciais de API e conteúdo de notas em trânsito (MitM).
- **Probabilidade:** Baixa a Média (depende de erro de configuração do usuário ou adulteração de `localStorage`).
- **Correção Recomendada:**
  1. Validar `baseUrl` via `new URL()`: permitir `http:` **somente** quando `hostname` for `localhost`, `127.0.0.1` ou `[::1]`; rejeitar qualquer host remoto sem `https:`.
  2. Substituir `.includes(...)` por comparação exata de `parsed.hostname` (`=== 'generativelanguage.googleapis.com'`, `=== 'openrouter.ai'`).
- **Como Verificar a Correção:** Testes unitários em `aiService.test.js` verificando rejeição de `http://api.example.com/v1` com API key e não-envio de `x-goog-api-key` para `https://evil.tld/?generativelanguage.googleapis.com`.

---

## `SEC-09` — Lacunas de Sanitização na Entrada de HTML no Editor TipTap (`EditorToolbar`, `useNotaEditor`, `ImporterModal`)

- **Identificador:** `SEC-09`
- **Status:** Confirmada
- **Severidade:** **MÉDIO**
- **Descrição:** Embora `useNotaEditor.js` sanitize o HTML com `DOMPurify` ao salvar (`onUpdate` com debounce e `salvarNota`), três caminhos de **entrada** inserem ou carregam HTML sem sanitização prévia:
  1. `EditorToolbar.jsx:203` interpola `cleanUrl` sem escape nem validação de protocolo em `<a href="${cleanUrl}" ...>`.
  2. `useNotaEditor.js:242-245` escapa apenas `"` (e não `<`, `>`, `&`) ao inserir o resumo da IA com `insertContentAt(0, '<blockquote ...>')`.
  3. `ImporterModal.jsx:13-15` ignora o escape de Markdown quando um arquivo `.md` começa com `<p|div|h1..6|ul|ol|blockquote|pre>`, e `useNotaEditor.js:166, 173` passa `notaSelecionada.conteudo` direto a `editor.commands.setContent(...)` sem `sanitizeHtml()`.
  *(Nota: o schema do ProseMirror mitiga parcialmente a execução de `<script>` e atributos desconhecidos, mas não valida protocolos de link como `javascript:` por si só em todas as combinações e não substitui sanitização explícita na borda.)*
- **Evidência Técnica:**
  - `app/src/components/editor/EditorToolbar.jsx:200-206`
  - `app/src/hooks/useNotaEditor.js:89, 166, 173, 242-245`
  - `app/src/components/common/ImporterModal.jsx:13-15`
- **Arquivo e Localização:** `app/src/components/editor/EditorToolbar.jsx:200-206`; `app/src/hooks/useNotaEditor.js:89, 166, 173, 242-245`; `app/src/components/common/ImporterModal.jsx:13-15`
- **Cenário de Exploração:** Importação de um arquivo `.md` de terceiros contendo HTML ou link `javascript:`, restauração de um backup JSON adulterado ou resposta manipulada de IA em `handleResumoOpen` injeta links perigosos ou marcação inesperada no editor.
- **Impacto Potencial:** Execução de esquema `javascript:` ao clicar em links no modo Web ou corrupção de marcação/injeção de HTML no editor.
- **Probabilidade:** Baixa a Média (requer importação de arquivo não confiável ou resposta de IA maliciosa).
- **Correção Recomendada:**
  1. Validar URLs em `EditorToolbar.jsx` e configurar `Link.configure({ openOnClick: false, protocols: ['http', 'https', 'mailto'], validate: (href) => /^https?:\/\/|^mailto:/i.test(href) })`; usar API estruturada TipTap (`insertContent({ type: 'text', text: cleanUrl, marks: [{ type: 'link', attrs: { href: cleanUrl } }] })`) em vez de concatenação de string HTML.
  2. Sanitizar com `DOMPurify` no retorno de `markdownToTipTapHtml()` e antes de `editor.commands.setContent()`.
  3. Em `handleResumoOpen()`, escapar `& < > " '` ou inserir nó ProseMirror estruturado (`{ type: 'blockquote', content: [{ type: 'paragraph', content: [{ type: 'text', text: resumo }] }] }`).
- **Como Verificar a Correção:** Testes unitários em `useNotaEditor.test.jsx` e `ImporterModal` validando bloqueio de `javascript:alert(1)`, `<img src=x onerror=alert(1)>` e `<script>` tanto na importação `.md` quanto no resumo IA e botão de link.

---

## `SEC-10` — Dependabot Inoperante (`directory: "/nexomente"`) e Workflow CI sem `permissions:` / Actions Não Fixadas por SHA

- **Identificador:** `SEC-10`
- **Status:** Confirmada
- **Severidade:** **MÉDIO**
- **Descrição:**
  1. `.github/dependabot.yml:5` especifica `directory: "/nexomente"`, caminho inexistente após a unificação do projeto na raiz `"/"`. A API do GitHub Actions confirmou falha na execução `#47788159624` (`npm_and_yarn in /nexomente` → `conclusion: 'failure'`).
  2. `.github/workflows/ci.yml` não define bloco `permissions:` explícito (menor privilégio para `GITHUB_TOKEN`) e referencia `actions/checkout@v4` e `actions/setup-node@v4` por tags mutáveis em vez de commit SHAs imutáveis.
- **Evidência Técnica:**
  - `.github/dependabot.yml:5`: `directory: "/nexomente"` (enquanto `package.json` está em `./package.json`).
  - `.github/workflows/ci.yml:1-23`: ausência de `permissions:` e uso de `@v4`.
  - GitHub Actions API: run `47788159624` (`npm_and_yarn in /nexomente - Update #1764386834`) = `failure`.
- **Arquivo e Localização:** `.github/dependabot.yml:5`; `.github/workflows/ci.yml:1-23`
- **Cenário de Exploração:** (a) Novas vulnerabilidades em dependências deixam de gerar PRs automáticos do Dependabot; (b) em um ataque de comprometimento de tag em action de terceiro, um `GITHUB_TOKEN` com permissões padrão amplas pode permitir escrita no repositório.
- **Impacto Potencial:** Atraso na detecção/correção de CVEs e ampliação de impacto em comprometimento de cadeia de suprimentos de CI/CD.
- **Probabilidade:** Alta para o Dependabot quebrado (já falhando); Baixa para comprometimento de action de terceiros.
- **Correção Recomendada:**
  1. Alterar `directory: "/"` em `.github/dependabot.yml` e adicionar ecossistema `github-actions`.
  2. Declarar `permissions: { contents: read }` no topo de `.github/workflows/ci.yml`.
  3. Fixar `actions/checkout` e `actions/setup-node` por SHA completo de 40 caracteres com comentário da versão.
- **Como Verificar a Correção:** Após push da correção, confirmar nova execução do Dependabot com `conclusion: success` na raiz `/` e validar `permissions` na aba Security/Actions do GitHub.

---

## `SEC-11` — Configuração Sentry (`main.jsx`) sem `beforeSend` de Redação e com Session Replay / Traces 100% Quando Habilitado

- **Identificador:** `SEC-11`
- **Status:** Confirmada
- **Severidade:** **BAIXO**
- **Descrição:** Quando `VITE_SENTRY_DSN` é definido, `app/src/main.jsx` inicializa `@sentry/react` com `tracesSampleRate: 1.0`, `replaysSessionSampleRate: 0.1` e `replaysOnErrorSampleRate: 1.0`, sem definir `sendDefaultPii: false`, sem hook `beforeSend` integrando `sanitizeDiagnosticData()` (de `errorSanitizer.js`) e sem consentimento opt-in explícito do usuário.
- **Evidência Técnica:** `app/src/main.jsx:11-22` (`Sentry.init` sem `beforeSend`, `beforeBreadcrumb` ou `sendDefaultPii: false`). Atualmente inativo por padrão pois `VITE_SENTRY_DSN` está vazio em `.env.example` e no CI.
- **Arquivo e Localização:** `app/src/main.jsx:11-22`
- **Cenário de Exploração:** Se uma build futura definir `VITE_SENTRY_DSN`, breadcrumbs, mensagens de erro ou dados de sessão podem enviar fragmentos de notas, caminhos locais ou headers para um servidor externo, contrariando a política local-first e minimização LGPD.
- **Impacto Potencial:** Vazamento involuntário de dados pessoais/acadêmicos de usuários caso a telemetria seja ativada.
- **Probabilidade:** Baixa (desabilitado por padrão hoje).
- **Correção Recomendada:** Adicionar `sendDefaultPii: false`, `beforeSend` e `beforeBreadcrumb` aplicando `sanitizeDiagnosticData()`, remover `replayIntegration()` por padrão (ou exigir opt-in explícito nas Configurações) e reduzir `tracesSampleRate` (ex.: `0.1`).
- **Como Verificar a Correção:** Teste unitário passando um evento Sentry sintético com `sk-proj-...` e `/home/usuario/` pelo `beforeSend` confirmando redação completa.

---

## `SEC-12` — Vault SQLite / Backups em Disco sem Criptografia em Repouso e Ausência de Electron Fuses

- **Identificador:** `SEC-12`
- **Status:** Confirmada
- **Severidade:** **BAIXO**
- **Descrição:**
  1. `nexomente-vault.sqlite`, seus backups rotativos `.bak1..3`, a pasta `purged/` e os backups `.json` exportados ficam armazenados em texto plano no sistema de arquivos do usuário.
  2. O build Electron (`package.json` / `electron-builder`) não configura **Electron Fuses** (`RunAsNode=false`, `EnableNodeCliInspectArguments=false`, `OnlyLoadAppFromAsar=true`, `EnableCookieEncryption=true`).
- **Evidência Técnica:** `electron/ipc/vaultStorage.js:55-178`; `app/src/components/settings/DataBackupSettings.jsx:117-135`; `package.json:87-133` (sem script `afterPack` com `@electron/fuses`).
- **Arquivo e Localização:** `electron/ipc/vaultStorage.js:55-178`; `app/src/components/settings/DataBackupSettings.jsx:117-135`; `package.json:87-133`
- **Cenário de Exploração:** Em máquina compartilhada ou comprometida localmente, qualquer processo no contexto do usuário lê diretamente o SQLite/backup. Sem Electron Fuses, o executável assinado do app pode ser invocado com `ELECTRON_RUN_AS_NODE=1` ou `--inspect` para executar código Node arbitrário sob o binário do NexoMente.
- **Impacto Potencial:** Leitura local de notas/diários em máquina compartilhada ou abuso do executável Electron (Living-off-the-Land / bypass de allowlist de binários).
- **Probabilidade:** Baixa (exige acesso físico ou execução local prévia na conta do usuário).
- **Correção Recomendada:**
  1. Adicionar hook `afterPack` com `@electron/fuses` desabilitando `RunAsNode`, `EnableNodeCliInspectArguments`, `EnableEmbeddedAsarIntegrityValidation` (ou ativando integridade ASAR) e `OnlyLoadAppFromAsar`.
  2. Oferecer opção opt-in de exportação de backup cifrado com senha (AES-256-GCM + PBKDF2/Argon2id) e documentar a proteção em repouso recomendada do SO (BitLocker/FileVault).
- **Como Verificar a Correção:** Após empacotar com `electron-builder`, testar `ELECTRON_RUN_AS_NODE=1 NexoMente.exe -e "console.log(1)"` confirmando bloqueio pelo Electron Fuse.

---

## `SEC-13` — Riscos Residuais SCA Upstream (`BUR-26`) e Uso de `execSync` com Strings Fixas em `hardwareDetector.js`

- **Identificador:** `SEC-13`
- **Status:** Confirmada
- **Severidade:** **INFORMATIVO**
- **Descrição:**
  1. `npm audit --omit=dev` mantém `5` vulnerabilidades residuais sem patch não-breaking upstream (já documentadas em `BUR-26` / `ADR-0012`): `1` high build-time em `tar@7.5.24` (`cmake-js`/`electron-builder`, exige major `8.0.2+`), `2` moderate em `vosk-browser@0.0.8 → uuid@9.0.0` (sem fix upstream; `v3/v5/v6` com buffer externo não utilizado) e `2` low em `@tiptap/extension-mathematics → katex@0.16.47` (exige `katex@0.19.1` breaking).
  2. `electron/ai/hardwareDetector.js` usa `execSync` para invocar `powershell`, `system_profiler` e `nvidia-smi`. Todas as strings de comando são **estáticas** (sem entrada de usuário, portanto **sem Command Injection**), mas o uso de `execFileSync` (sem shell) evita resolução ambígua de shell e a flag `--format:csv,noheader` na linha 44 tem typo (`:` em vez de `=`).
- **Evidência Técnica:** `package-lock.json` (`npm audit --omit=dev`); `electron/ai/hardwareDetector.js:22-46`.
- **Arquivo e Localização:** `package-lock.json`; `docs/05-buracos.md` (`BUR-26`); `electron/ai/hardwareDetector.js:22-46`
- **Cenário de Exploração:** Risco residual dependente de futuras migrações major (`TipTap v3` + `katex@0.19+`, substituto/atualização de `vosk-browser` e `cmake-js` com `tar@8+`) ou hijacking local de `PATH` no Windows/Linux.
- **Impacto Potencial:** Mínimo em runtime atual com os controles compensatórios (`SEC-01` corrigido).
- **Probabilidade:** Baixa.
- **Correção Recomendada:** Acompanhar `BUR-26` no roadmap (`E17+`) e migrar `hardwareDetector.js` para `execFileSync` com argumentos em array (`shell: false`) e `--format=csv,noheader`.
- **Como Verificar a Correção:** `npm audit --omit=dev` pós-migração TipTap v3/STT e teste de detecção de GPU em Linux/Windows.
