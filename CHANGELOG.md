# Changelog — NexoMente

Todas as mudanças relevantes do projeto são documentadas aqui.
Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/).

---

## [Unreleased]

---

## [1.4.0] — 2026-12-30

### Adicionado & Melhorado (`E24`..`E27` — tags `e24-fechada`..`e27-fechada`)
- **Padrões shadcn.io Nativos no Dashboard e Copiloto (`E24`, `ADR-0020`, `e24-fechada`):** `ActivityHeatmap` em tokens `--nx-*` com tooltip e sincronização legenda↔células, `GoalRingsCard` SVG com centro dinâmico (`dashboardMetrics.js`), `AIMemoryIndicator` (% contexto + popover), `CopilotReasoning` (`open ?? running` + `<think>`), `CopilotSources` clicável para abrir nota no TipTap e proteção IME no compositor.
- **Confiança, UX & Onboarding pós-MiroFish (`E25`, `ADR-0021`, `e25-fechada`) e Ajuste Mobile (`E25.1`, `e25.1-fechada`):**
  - Lembretes locais reais via `Notification API` com horário configurável + exportação `.ics` RFC 5545 (`studyReminders.js`).
  - Merge SQLite transacional não-destrutivo como padrão na restauração de backup + snapshot automático prévio (`backupMerge.js`).
  - Card de boas-vindas no Dashboard vazio (*"Carregar 20 Filósofos"* / *"Começar do zero"*), `AIOnboardingCard` no Copiloto e diagnóstico de porta/CORS/401 sem expor chaves (`aiDiagnostics.js`).
  - `BottomNav` com 5 abas (`≥ 11px`) + atalho `Kora` integrado no popover `Menu`, remoção do botão redundante `Abrir Menu Lateral` no `Header.jsx` mobile (`Sidebar` exclusiva para `lg+`), e toggles opt-in `showDojo`/`showKora`.
  - `MermaidViewer` e `MiniTimerWidget` migrados para tokens `--nx-*` nos temas `vanilla` e `roasted`, e paridade `i18n` em `pt-BR`/`en-US`/`es-ES`.
- **Portabilidade Real (`E26`, `ADR-0022`, `e26-fechada`, `BUR-29`):** codec ZIP zero-dependência com limites anti-zip-bomb/traversal (`zipCodec.js`), exportação do Vault em lote para `.md`/`.zip` preservando `[[wikilinks]]` (`markdownExport.js`) e importador de baralhos Anki `.apkg` Basic/Cloze via `sql.js` com sanitização HTML e aviso `.anki21b` (`ankiApkgImporter.js`), integrados em `DataBackupSettings.jsx` e `ImporterModal.jsx`.
- **Sincronização Multi-Dispositivo Opt-In E2EE (`E27`, `ADR-0023`, `e27-fechada`, `BUR-30`):**
  - `syncEngine.js` (envelope `nexomente-sync-v1` com AES-256-GCM + PBKDF2-SHA256, checksum `SHA-256`, merge SQLite + `copilotThreads`, sem persistir senha E2EE).
  - `SyncSettings.jsx` no slot `ADVANCED_SECTIONS` (`id: 'sync'`) com 3 modos (*Arquivo Cifrado*, *Pasta Sincronizada* e *WebDAV HTTPS/loopback* via `secureStorage`).
  - `electron/ipc/syncHandlers.js` registrando os canais `sync:readFile` e `sync:writeFile` (`24` canais IPC totais) com `assertTrustedIpcSender`, allowlist `nexomente-sync.json`, `fs.realpathSync()` e escrita atômica.
- **Qualidade & testes (`593/593`):** **593 testes verdes em 75 suítes**, `112` arquivos / `24` canais IPC sincronizados no mapa, `0` erros/warnings ESLint e build de produção `< 600 kB`.

---

## [1.3.2] — 2026-12-16

### Corrigido (`E23` — Blindagem Pós-Destroy do Cytoscape & Higiene HMR Dev)
- **Eliminação definitiva de `TypeError: Cannot read properties of null (reading 'notify')` no Grafo Clássico (`Cytoscape`):** `forceLayout` em `app/src/pages/Graph.jsx` agora utiliza `animate: animate ? 'end' : false` (evitando o loop `requestAnimationFrame` não-cancelável do layout `cose` interno durante transições rápidas de abas, como no Tour Completo), rastreia layouts de `dragfree` em `layoutRunRef` e guarda todos os handlers com `isCyDestroyed(cy)`; adicionalmente, `safeDestroyCy` em `app/src/components/graph/cyLifecycle.js` executa `neutralizeDestroyedCy(cy)`, zerando `batchCount`/`batchNotifications` e injetando `NOOP_RENDERER` congelado (`ADR-0019`, `RF-E23-01`).
- **Filtro cirúrgico de ruído transitório do WebSocket HMR (`/@vite/client`) em desenvolvimento:** `isTransientViteHmrNoise` em `app/src/core/errorCenter.js` ignora exclusivamente rejeições de reconexão dev do `/@vite/client` (`send was called before connect` e `Cannot read properties of undefined (reading 'send')`), impedindo poluição do histórico diagnóstico em `localStorage` sem jamais mascarar erros reais da aplicação (`RF-E23-02`).
- **Qualidade & testes (`543/543`):** novos testes de regressão em `cytoscapeLifecycleE17.test.js` (`4/4`) e `errorCenter.test.js` (`6/6`), totalizando **543 testes verdes em 63 suítes**.

---

## [1.3.1] — 2026-12-14

### Corrigido (`E22.1` — Resiliência de Erro no Copiloto & CI `541/541`)
- **Exibição imediata de mensagens de erro/fallback no Copiloto:** o bloco `catch` de `executeSend` em `app/src/components/ai/AICopilotDrawer.jsx` define `animate: false` para que mensagens de aquecimento/erro do motor local apareçam sincronamente sem atraso de `requestAnimationFrame`, mantendo `63/63` suítes (`541/541` testes) 100% verdes no GitHub Actions CI.
- **Documentação & métricas:** atualizada a tabela de métricas do `README.md` para **`541 testes` *(63 suítes)*** e removidos instaladores obsoletos (`1.2.1`/`1.2.2`) de `dist-electron/`.

---

## [1.3.0] — 2026-12-13

### Adicionado (`E22` — Animação de Resposta no Chat & Sistema de Tour Guiado)
- **Animação adaptativa na reprodução de respostas no chat (`AICopilotDrawer`):** novo hook `useAnimatedStreamText` + componente `AnimatedCopilotText` com efeito typewriter suave em 60fps (`requestAnimationFrame`), tanto em streaming quanto em respostas rápidas devolvidas em bloco, com fatiamento seguro para `[[WikiLinks]]` e fórmulas KaTeX `$...$`, indicador pré-token (3 pontinhos), cursor `.nx-chat-cursor`, botão **"Mostrar tudo"** para conclusão instantânea, respeito automático a `prefers-reduced-motion: reduce` e toggle persistente **"Animação das Respostas no Chat"** em Configurações Básicas (`nexomente_chat_animation`).
- **Tour Breve automático no 1º acesso (`6` passos):** spotlight interativo (`AppTourOverlay` carregado sob demanda via `React.lazy` + `tourSteps.js`) destacando Dashboard, Notas, Flashcards/Forja, Grafo, Copiloto (`Ctrl+J`) e Configurações, com navegação por botões/teclado (`Esc`/setas), persistência em `nexomente_tour_v1_status` e convite ao Tour Completo ao final (`ADR-0018`).
- **Tour Completo em Configurações (`11` passos):** novo card **"Guia & Tour do App"** em `BasicSettingsView.jsx` com os botões **"Rever Tour Breve (6 passos)"** e **"Iniciar Tour Completo (11 passos)"**, navegando automaticamente pelas abas reais (`Dashboard`, `Notas`, `Flashcards`, `Poemas`, `Grafo`, Pomodoro, Copiloto, Tema, Kora e Configurações Básicas/Avançadas) com posicionamento anti-sobreposição geométrica (`computeTooltipPosition`) e paridade 100% em `pt-BR`, `en-US` e `es-ES`.

---

## [1.2.2] — 2026-12-13

### Corrigido (`E21` — Boot Desktop Electron)
- **SQLite WASM offline em `file://` (`app.asar`):** novo canal IPC `vault:loadWasm` (`electron/ipc/vaultHandlers.js` + `electron/preload.js`, protegido por `assertTrustedIpcSender`), `app/src/lib/db/wasmEngine.js` agora injeta `wasmBinary` via IPC no Electron, usa `resolveSqlWasmUrl` relativa (`new URL('./' + file, window.location.href).href`), remove `unpkg.com` e protege `dbPromise.catch(() => {})` (`ADR-0017`).
- **Warmup GGUF condicional:** `warmupEmbeddedModel()` em `electron/ipc/aiHandlers.js` verifica `resolveEmbeddedModelPath(requestedModelPath)` antes de inicializar `node-llama-cpp` e registra `electronLog.info` (sem `[WARN]`) quando nenhum `.gguf` local está configurado.
- **Detecção assíncrona de GPU (`HardwareDetector`):** `electron/ai/hardwareDetector.js` migra o branch `win32` para `execFileAsync` (`nvidia-smi` 3s → fallback `powershell.exe` 15s com `windowsHide: true`, `shell: false` e `electronLog.info`), evitando bloqueio de startup e `ETIMEDOUT`.
- **CSP e higiene de build:** adicionados `http://127.0.0.1:1234` e `http://127.0.0.1:11434` em `connect-src` (`electron/main.js` e `index.html`) e removidos 6 artefatos obsoletos de `dist-electron/` (`9,1 GB -> 793 MB`).

---

## [1.2.1] — 2026-12-13

### 📦 Empacotamento & Release (`E20`, `ADR-0016`, tag `e20-fechada`)
- **Instalador Windows NSIS Leve (`< 2 GB`):** removido `electron/models/gemma-4-E2B-it-GGUF/gemma-4-E2B-it-Q4_K_M.gguf` (`~3,4 GB`) de `build.extraResources` em `package.json` para eliminar a falha `failed creating mmap` no `makensis.exe` (limite de `2 GB` em 32 bits) e respeitar o limite de anexos do GitHub Releases. O modelo local permanece configurável em **Configurações → Avançado → Inteligência Artificial**.
- **Script `scripts/build-release-win.ps1` & Contrato:** removida a obrigatoriedade do `.gguf` no build, reduzido requisito de disco para `4 GB`, filtrado `SHA256SUMS.txt` para a versão atual (`$PkgVersion`), adicionada validação de tamanho (`10 MB < Setup.exe < 2 GB`) e criado o teste `app/src/test/packagingContract.test.js`.

### 🐛 Corrigido (`E19.1` — `7258c06`, `6cb76aa`)
- **Copiloto Threads (`AICopilotDrawer.jsx`):** persistência imediata da pergunta do usuário no histórico em `localStorage` mesmo enquanto a resposta está em streaming.
- **Motor Local (`embeddedService.js`):** adicionado timeout de `90s` via `AbortSignal.timeout` nas requisições `/api/embedded/chat` e suporte a `127.0.0.1` em endpoints locais.
- **Provedores HTTP Remotos:** omissão dos parâmetros locais `min_p`, `repeat_penalty` e `num_predict` para provedores HTTP externos (evitando erros `HTTP 400` no Gemini/OpenAI).

---

## [1.2.0] — 2026-12-13

### 🧠 Copiloto IA & Produtividade (Etapa E19 — `ADR-0015`, tag `e19-fechada`)
- **Histórico Persistente em Múltiplas Threads (`copilotThreads.js` + `AICopilotDrawer.jsx`):** conversas agora são salvas localmente (`nexomente_copilot_threads_v1`, até `50` sessões FIFO) com título automático, modo, nota de origem, busca, `+ Nova Conversa`, troca e exclusão dentro do próprio Drawer.
- **Exportação de Conversa como Nota (`1` clique):** novo botão no cabeçalho do Drawer exporta toda a sessão em Markdown estruturado com `[[WikiLinks]]` direto para o Vault.
- **Citações Clicáveis `[[Nota]]` & Menção `@nota`:** `CopilotMessageContent.jsx` renderiza `[[Título da Nota]]` como botão seguro que abre a nota no Vault mantendo o Drawer aberto; autocomplete `@nota` permite cruzar múltiplas notas no contexto.
- **Compactação Inteligente de Contexto:** `compactMessagesForContext()` preserva todo o histórico na UI enquanto envia ao motor local Gemma 4 um resumo extrativo determinístico dos turnos antigos + os últimos `6` turnos íntegros.
- **Inserção Direta no Cursor TipTap & Backup:** `useNotaEditor.js` registra inserção segura por nós ProseMirror no cursor ativo quando o editor está aberto (com fallback para anexar ao final); `DataBackupSettings.jsx` inclui `copilotThreads` no backup JSON/cifrado (`nexomente-enc-v1`).

---

## [1.1.3] — 2026-12-13

### 🔒 Segurança & Hardening (Etapa E18 — `ADR-0014`, tag `e18-fechada`)
- **Upgrade de Runtime & Toolchain (`BUR-27` / `SEC-03`):** atualizado `electron` (`41.3.0` → `45.7.0`), `vite` (`8.0.10` → `8.4.2`), `electron-builder` (`26.8.1` → `26.18.1`) e transitivas vulneráveis (`shell-quote`, `undici`, `zod`, `@xmldom/xmldom`), zerando vulnerabilidades `high`/`critical` em `electron` e `vite` mantendo `katex@0.16.x` + TipTap v2 (`BUR-26`).
- **Gate SCA dedicado no CI:** adicionado step `SCA Audit (Electron & Vite High/Critical)` em `.github/workflows/ci.yml` validando ausência de CVEs altos/críticos em `electron` e `vite`.
- **Electron Fuses (`BUR-28` / `SEC-12`):** adicionado `@electron/fuses` (`2.1.3`) e hook `scripts/afterPack-fuses.js` (`afterPack` no `electron-builder`) com `RunAsNode=false`, `EnableNodeCliInspectArguments=false`, `OnlyLoadAppFromAsar=true` e `EnableCookieEncryption=true`.
- **Backup Cifrado Opt-In (`SEC-12`):** novo módulo `app/src/lib/storage/backupCrypto.js` (`nexomente-enc-v1`, AES-256-GCM + PBKDF2-SHA256 `250000` iterações) integrado em `app/src/components/settings/DataBackupSettings.jsx` com paridade i18n (`pt-BR`, `en-US`, `es-ES`) e retrocompatibilidade total com backups JSON legados.
- **Detecção de Hardware sem Shell (`SEC-13`):** `electron/ai/hardwareDetector.js` migrado de `execSync` para `execFileSync` (`shell: false`, argumentos em array) corrigindo `--format=csv,noheader` no `nvidia-smi`.

---

## [1.1.2] — 2026-12-09

### 🐛 Corrigido
- **Grafo Clássico (Cytoscape) — `Cannot read properties of null (reading 'notify')`:** layouts/animações assíncronos continuavam rodando após `cy.destroy()` ao trocar de aba/motor/filtro. Novo `app/src/components/graph/cyLifecycle.js` (`safeDestroyCy`) interrompe o layout ativo e as animações antes de destruir e guarda os callbacks `layoutstop`, `dragfree`, `MutationObserver` e `ResizeObserver` com `cy.destroyed()`; teste de regressão `cytoscapeLifecycleE17.test.js`.

### 🔒 Segurança (`E17`, `ADR-0013`, `e17-fechada`)
- **Proteção contra XSS no Copiloto & Editor TipTap (`SEC-01`, `SEC-09`):** `CopilotMessageContent.jsx` agora aplica `DOMPurify`, `trust: false`, `maxExpand: 100`, `maxSize: 10` e escape HTML no fallback de erro do KaTeX; `EditorToolbar.jsx`, `useNotaEditor.js` e `ImporterModal.jsx` impõem allowlist de protocolos (`http:`, `https:`, `mailto:`), sanitização na entrada (`setContent` e importação `.md`) e inserção estruturada ProseMirror sem interpolação de HTML cru.
- **Isolamento Electron Main & Origem IPC (`SEC-02`, `SEC-07`):** criado `electron/ipc/utils/ipcSecurity.js` com validação exata de origens via `new URL()`, restrição de `will-navigate` em produção exatamente para `dist/index.html`, remoção de `Access-Control-Allow-Credentials: true` global de `onHeadersReceived`, verificação `assertTrustedIpcSender` nos `21` canais IPC, proteção contra escape por symlink via `fs.realpathSync()` em `aiHandlers.js`, limites rígidos de tokens/mensagens/TTS/cache e escrita atômica em `config.json`.
- **Cofre Nativo de Segredos Desktop (`SEC-04`):** adicionados `electron/ipc/secretsStorage.js`, `electron/ipc/secretsHandlers.js` e canais `secrets:get/set/delete` respaldados por `electron.safeStorage` (DPAPI/Keychain/libsecret) com migração aditiva do `localStorage`; modo Web agora falha fechado sem gravar texto plano quando `crypto.subtle` não está disponível.
- **CSP, Transporte HTTPS, Middleware Dev, CI/Dependabot & Sentry (`SEC-05`, `SEC-06`, `SEC-08`, `SEC-10`, `SEC-11`):** removidos `'unsafe-eval'`, `data:` em `script-src` e `http:`/`ws:` irrestritos em `index.html`; `httpProvider.js` exige `https:` para hosts remotos e compara `hostname` exato; `vite.config.js` valida `Origin`/`Host`/`Content-Type: application/json`, limita body a `256 KB` e omite `modelPath`; `.github/dependabot.yml` corrigido para `directory: "/"` + `github-actions`; `.github/workflows/ci.yml` com `permissions: { contents: read }` e Actions fixadas por SHA; `main.jsx` aplica `sendDefaultPii: false`, `beforeSend`/`beforeBreadcrumb` com `sanitizeDiagnosticData()` e replay apenas via opt-in.
- **Relatórios da Auditoria Master:** adicionados os 6 documentos completos em `docs/auditoria-seguranca/`.

---

## [1.1.1] — 2026-12-09

### ⚡ Performance, Fluidez 60 FPS & UI (`E16.1`, `e16.1-fechada`)
- **Tokens CSS RGB & Design System Íntegro (`index.css`, `tailwind.config.js`):** adicionados os 20 canais `--nx-*-rgb` nos temas `vanilla` e `roasted` com suporte a modificadores de opacidade `rgb(var(--nx-*-rgb) / <alpha-value>)`, além do registro de `nx-primary-bg`, `nx-secondary-bg`, `nx-accent-bg`, `nx-success-bg`, `nx-error-bg`, `nx-warning-bg`, `nx-info-bg` e `shadow-xs` — corrigindo `269` classes de opacidade/badges antes descartadas no CSS compilado.
- **Transições GPU & Menor Custo de Compositor:** removido `background-attachment: fixed` em `.nx-app-bg`, reduzido `backdrop-filter` de `.nx-glass`/`.nx-glass-strong` para `blur(8px)` e adicionadas animações GPU puras `.nx-page-enter` e `.nx-stagger-1/2/3` com suporte a `@media (prefers-reduced-motion: reduce)`.
- **Grafo 60 FPS ("Atlas NexoMente"):** cache persistente de layout entre visitas (`persistedLayoutCache`), lookup `O(1)` (`nodeByIdMap`), cache de Convex Hulls (`clusterHullsCacheRef`), grade pontilhada em `CanvasPattern`, eliminação de gradientes ociosos por aresta e repintura imediata ao selecionar/filtrar nós em `CosmicGraphCanvas.jsx` e `Graph.jsx`.
- **Troca de Abas & Editor sem Travamentos:** pré-carregamento lazy de páginas via `PAGE_LOADERS`/`prefetchPage` (idle + hover/focus na Sidebar), seletores granulares do Zustand (`App`, `Sidebar`, `Header`, `Dashboard`, `Settings`, `Graph`), memoização de queries SQLite WASM em `useNotes.js` e `useFlashcards.js`, e retirada de `DOMPurify`/`setNotaSelecionada` por tecla em `useNotaEditor.js` (executado no debounce de `600ms` e ao salvar).

### 🐛 Corrigido (`E16.1`)
- **Schema & Leitura de Flashcards (`wasmEngine.js`, `flashcardsRepo.js`):** migration 100% aditiva da coluna `updated_at` em `flashcards` e `FLASHCARD_SELECT` nominal em `getAll()`/`getParaRevisao()`, eliminando desalinhamento de colunas pós-`ALTER TABLE` e registrando `updated_at` em `revisar()`/`update()`.
- **Reatividade do Dashboard & Guarda em Flashcards:** corrigida atualização de `sessoes` (`[SessoesEstudo, dbVersion]`) e `stats.paraRevisar` no `Dashboard.jsx`, além de guarda `null`-safe em `Flashcards.jsx`.

### 🔒 Segurança (`E16`, `ADR-0012`, `e16-fechada`)
- **Hardening SCA de Dependências de Produção (`BUR-25`):** atualização não-breaking via `npm audit fix --omit=dev --legacy-peer-deps` (`@tiptap/core@2.27.3`, `dompurify@3.5.1`, `prosemirror-view@1.44.2`, `markdown-it@14.3.3`, `linkify-it@5.0.2`, `cross-spawn@7.1.2`, `ws@8.23.1`, `node-llama-cpp@3.22.4` / `simple-git@4.2.1` / `@simple-git/argv-parser@3.1.1` / `nanoid@5.1.16`, `tar@7.5.24`, `katex@0.16.47`), reduzindo vulnerabilidades em produção de `16` (`4` críticas, `7` altas) para `5` (`0` críticas, `1` high build-tooling em `tar`, `2` moderate em `vosk-browser → uuid`, `2` low em `katex` — registradas em `BUR-26` com controles compensatórios).
- **Gate SCA no CI:** adicionado step `SCA Audit (Prod Critical)` (`npm audit --omit=dev --audit-level=critical`) em `.github/workflows/ci.yml`.

### 📦 Empacotamento & Release
- **Script Windows NSIS Idempotente:** adicionado `scripts/build-release-win.ps1` com leitura dinâmica da versão em `package.json`, validação de ativos/espaço em disco e geração automática de `dist-electron/SHA256SUMS.txt`.

---

## [1.1.0] — 2026-12-07

### ✅ Adicionado
- **Central Global de Erros & Diagnóstico Exportável (`E14`, `ADR-0011`):** `errorCenter`, `errorSanitizer` e `errorExport` no Renderer, persistência independente do SQLite (`localStorage` + `<userData>/diagnostics/errors.jsonl` com rotação `.bak.jsonl`), painel `DiagnosticsSettings` em **Configurações → Avançado** com filtros, busca, exportação JSON (`schemaVersion: 1.0.0`), relatório Markdown (`.md`) e cópia em 1 clique.
- **Persistência Desktop Atômica (`E11`, `ADR-0008`):** canais `vault:load`, `vault:save` e `vault:purge` gravando `nexomente-vault.sqlite` em `userData` via escrita atômica (`.tmp` + `renameSync`), rotação `.bak1..3`, migração aditiva de IndexedDB/`localStorage` e backup/restore ≥ 10 MB sem depender do `localStorage`.
- **Streaming IPC Seguro (`E11`):** `electronAPI.on(channel, cb)` restrito por allowlist estrita (`ai:stream:*`) com função de cleanup.
- **Configurações Básicas Limpas & Modo Foco Avançado (`Ciclo 10`, `ADR-0007`):** visão diária enxuta com entrada imersiva no Avançado controlada por feature flag (`FEATURE_ADVANCED_FOCUS_MODE`) e modal de apresentação da **Kora** na Sidebar (`E10.1`).
- **Copiloto Neural, Grafo & Dojo (`Ciclos 7–8`, `e131054`):** respostas extensas em balões vinculados (`Parte X/Y`), consolidação do seed filosófico, decodificador/áudio Vosk e Grafo Cósmico.
- **Internacionalização 100% (`E12` + `E15`):** `851` chaves por idioma (`pt-BR`, `en-US`, `es-ES`) em `app/src/lib/i18n.js` com 100% de paridade validada por teste automatizado e inspeção ao vivo no navegador.

### 🔒 Segurança (`E12`, `ADR-0009`)
- `sandbox: true` ativado no Electron, `setWindowOpenHandler` seguro e guarda `will-navigate` contra origens externas.
- CSP endurecida: remoção de `unpkg.com`, Google Fonts e `'unsafe-eval'`, adotando `'wasm-unsafe-eval'` e `connect-src` `https:`.
- Criptografia AES-GCM (`enc:v1:`) para API keys no `localStorage` via `secureStorage` com migração automática.
- Allowlists e validação de entrada em `config:get/set`, `app:getPath` e confinamento de diretórios em `resolveEmbeddedModelPath`.
- Redação determinística de segredos, tokens Bearer e caminhos de usuário nos relatórios diagnósticos (`E14`).

### 🔧 Modificado & Otimizado (`E13` + `E15`, `ADR-0010`)
- Remoção de páginas legadas (`AIChat`, `Study`, `Gerador`, `Statistics`), código morto, `better-sqlite3` legado e dependências não utilizadas.
- Bundle inicial `dist/assets/index-*.js` reduzido de `809,52 kB` para `335,89 kB` (`109,29 kB` gzip; meta `< 600 kB`) via `manualChunks` + lazy loading de `AICopilotDrawer`/`LevelUpOverlay` e `0` avisos `INEFFECTIVE_DYNAMIC_IMPORT`.
- Qualidade zerada: `0` erros e `0` warnings no ESLint (`app/src/` e `electron/`), `55/55` suítes / `504/504` testes Vitest com `0` avisos `act(...)`, `89` arquivos e `18` canais IPC 100% sincronizados em `docs/MAPA.md`.

---

## [0.2.0] — Sprint de Profissionalização (Histórico — Abril 2026)

### ✅ Adicionado

#### Arquitetura & Qualidade de Código
- **Code Splitting completo** (`React.lazy` + `Suspense`) em todas as 10 rotas — bundle principal caiu de ~800KB para **171KB**
- **Hook `useNotaEditor`** (135L) extraído de `Notas.jsx` — encapsula TipTap + ações de IA
- **Componente `NotaLista`** (118L) extraído de `Notas.jsx` — lista de notas com busca
- **Componentes `GerarIAModal` + `QuestaoCard`** extraídos de `Gerador.jsx`
- **Componente `ChatMessage`** extraído de `AIChat.jsx`
- **Componente `FlashcardViewer`** extraído de `Flashcards.jsx` — revisão SM-2 isolada
- **`utils/dateUtils.js`** — centraliza manipulação de datas com `date-fns` (ptBR)
- **`utils/toast.js`** — wrappers semânticos de `react-hot-toast` (`toastSucesso`, `toastErro`, `toastDesfazer`, `toastPromise`)
- **`constants/errorMessages.js`** — mensagens de erro humanizadas em português
- **`components/ui/EmptyState.jsx`** — estado vazio reutilizável
- **`components/ui/ConfirmDialog.jsx`** — confirmação de ações destrutivas com cancelar autofocado
- **Convenção de nomenclatura documentada**: PT para domínio (`criar`, `salvar`) + EN para React (`handle*`, `use*`, `on*`)

#### CI/CD & DevOps
- **`.github/workflows/ci.yml`** — pipeline GitHub Actions com lint + test a cada PR
- **`.github/dependabot.yml`** — atualizações semanais npm; Electron major bloqueado; `@tiptap/*` agrupado em 1 PR
- **`husky` + `lint-staged`** — pre-commit hook roda ESLint apenas nos arquivos staged

#### Testes
- **7 suites de teste, 83 testes** passando (0 falhas)
- **`sm2.test.js`** — 17 casos cobrindo todo o algoritmo SM-2
- **`errorMessages.test.js`** — 13 casos cobrindo todas as branches de erro
- **`dateUtils.test.js`** — 13 casos com boundary cases de formatação
- **`toast.test.js`** — 12 casos com mock de react-hot-toast
- **`smoke.test.js`** — 9 casos de fumaça CRUD + utilitários
- **`integration.test.js`** — 14 casos de integração cross-module (SM-2 end-to-end, pipeline erro→toast, etc.)
- **Cobertura 100% linhas** no escopo testável (utils, constants, sm2)
- **Coverage thresholds** configurados: 60% lines/functions/statements, 55% branches

### 🔧 Modificado

#### Redução de Tamanho de Arquivos (SRP)
| Arquivo | Antes | Depois | Redução |
|---|---|---|---|
| `Notas.jsx` | 456L | 248L | -46% |
| `Gerador.jsx` | 576L | 340L | -41% |
| `AIChat.jsx` | 353L | 218L | -38% |
| `Flashcards.jsx` | 370L | 237L | -36% |

#### Remoção de Código Morto
- `listModels` removido de `useAIModel.js` (nunca chamado)
- `GripVertical`, `Trash2`, `Edit3` removidos de `BibliotecaPanel.jsx`
- `editandoPasta`, `editandoNome` (dead state) removidos de `BibliotecaPanel.jsx`
- `handleEditar`, `handleSalvarEdicao`, `handleExportarTodos` removidos de `Gerador.jsx` (orphaned após extração de `QuestaoCard`)
- `criarTodosFlashcards`, `clearAll` removidos do destructuring de `Gerador.jsx`

#### Configurações
- `vitest.config.js` — coverage focado em arquivos testáveis; excluídos pages/services/stores (dependem de Electron API)
- `lmStudioService.js` — catch vazio marcado como intencional com comentário ESLint

### 🐛 Corrigido
- `no-undef` ESLint: zerado (era a principal categoria de erros)
- Import `useCallback` removido de onde não era usado
- Estados React não utilizados (`editandoPasta`, `editandoNome`) eliminados

### 📊 Métricas da Sprint

| Métrica | Antes | Depois |
|---|---|---|
| Bundle principal | ~800KB | **171KB** (-79%) |
| Testes | 0 | **83** |
| Cobertura (escopo testável) | — | **100% linhas** |
| Arquivos >300L | 5 | **0** |
| ESLint `no-undef` errors | 175 | **0** |
| Commits na sprint | — | **8 commits atômicos** |

---

## [0.1.0] — MVP Inicial

### ✅ Funcionalidades Core
- Editor de notas com TipTap (rich text, links wiki, suporte Markdown)
- Banco de Flashcards com algoritmo SM-2 (revisão espaçada)
- Gerador de questões (parsing de provas + geração via IA)
- Chat com IA local (LM Studio / Ollama)
- Grafo de conhecimento (vis.js)
- Modo Pomodoro integrado
- Gamificação (XP, badges, streaks)
- Suporte offline-first via Electron + SQLite
- Sincronização com Obsidian (pasta configurável)
- Importação de arquivos `.txt` e `.md`
- Exportação para `.doc`, `.txt`, `.json`
- Temas claro/escuro/sistema

---

*Mantido manualmente. Para mudanças automáticas via CI, consulte as GitHub Actions.*
