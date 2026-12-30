# Threat Model — Ciclo 10: Configurações Básicas & Modo Foco Avançado

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Usuário preso no modo fullscreen sem navegação** | Denial of Service | Médio | `advancedSettingsOpen` nunca é persistido em `localStorage`, reseta no unmount de `Settings` e em `setActiveTab(tab !== 'settings')`; retorno via seta `←` fixa (`sticky top-0 z-40`) + `Escape`. |
| **Janela Electron (`frame: false`) sem área de arraste** | Denial of Service | Baixo | Barra superior minimalista em `AdvancedSettingsFocusView.jsx` aplica `WebkitAppRegion: 'drag'` na faixa e `no-drag` no botão `←`. |
| **Exposição residual da chave de API em texto claro** | Information Disclosure | Médio | `showApiKey` sempre inicia `false` em `AIProviderSettings.jsx`; desmontar ao sair pela seta `←` garante remascaramento imediato. |
| **Fechamento acidental durante confirmação destrutiva** | Tampering / Safety | Baixo | Listener de `Escape` em `DataBackupSettings.jsx` fecha o modal `CONFIRMAR` primeiro (`stopPropagation`) antes de permitir sair do modo Avançado. |

---

# Threat Model — Etapa E11: Ponte Vault IPC & Streaming Allowlist

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Gravação arbitrária ou corrupção do arquivo de banco via IPC (`vault:save`)** | Tampering | Alto | Validar entrada `Uint8Array`/Buffer, limite máximo de 512 MB, assinatura mágica obrigatória `"SQLite format 3"`, escrita em `.tmp` seguida de `renameSync` e rotação `.bak1..3`. |
| **Exposição de eventos internos IPC no renderer (`electronAPI.on`)** | Elevation of Privilege / Info Disclosure | Médio | `preload.js` restringe `on(channel, cb)` por allowlist estrita (`channel.startsWith('ai:stream:')`) e devolve função de cleanup (`removeListener`). |
| **Restauração de backup JSON/SQLite corrompido ou malformado** | Tampering / DoS | Alto | Validar cabeçalho `"SQLite format 3"` antes de gravar no IndexedDB/vault e rejeitar arquivo inválido sem sobrescrever base existente. |
| **Perda de dados por `QuotaExceededError` no `localStorage`** | Availability / DoS | Alto | Export/Restore removem dependência obrigatória do `localStorage`; `saveDB` trata `QuotaExceededError` e delega a IndexedDB + vault. |

---

# Threat Model — Etapa E12: Sandbox Electron, CSP, Chaves Cifradas & Allowlists IPC

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Abertura de janelas ou navegação para origem externa no Electron** | Elevation of Privilege / Spoofing | Alto | `sandbox: true` ativo em `webPreferences`, `setWindowOpenHandler` nega popups e encaminha apenas `http(s)://` ao `shell.openExternal`, e `will-navigate` bloqueia origens externas. |
| **Execução de código remoto ou CDN na CSP (`unpkg.com` / `unsafe-eval`)** | Tampering / XSS | Alto | Removidos `unpkg.com`, Google Fonts e `'unsafe-eval'` (substituído por `'wasm-unsafe-eval'` para `sql.js`/`vosk`); `connect-src` liberado para `https:` de provedores LLM em nuvem. |
| **Leitura de chaves de API em texto puro no `localStorage`** | Information Disclosure | Médio | `nexomente_ai_http_api_key` e `nexomente_gemini_key` cifrados via `secureStorage` (`enc:v1:` AES-GCM) com migração automática do legado. |
| **Adulteração de `config.json`, divulgação de caminhos ou Path Traversal de modelo GGUF** | Tampering / Info Disclosure | Médio | `config:get/set` restritos a `ALLOWED_CONFIG_KEYS` (<= 64 KB), `app:getPath` restrito a `['userData','documents','downloads']`, e `resolveEmbeddedModelPath` confinado a diretórios permitidos. |

---

# Threat Model — Etapa E14: Tratamento Global de Erros & Exportação Diagnóstica

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Vazamento de chaves de API, tokens Bearer ou caminhos/PII em logs exportados** | Information Disclosure | Alto | `errorSanitizer.js` e `diagnosticsStorage.js` aplicam redação determinística (`sk-*`, `AIza*`, `gsk_*`, `Bearer`, `apiKey/token/secret/password`, `/home/*`, `/Users/*`, `C:\Users\*`) antes de persistir e antes de exportar JSON/Markdown; conteúdo de notas e cards nunca é serializado. |
| **DoS por tempestade/loop de erros ou estouro de cota/disco** | Denial of Service | Médio | Cooldown de deduplicação (`15s` por `fingerprint`), guarda anti-recursão entre `log.error` e `errorCenter`, teto estrito de `500` registros / `30 dias`, truncamento de `message`/`stack`, fallback de cota no `localStorage` e rotação `errors.bak.jsonl` acima de `2 MB`. |
| **Exposição de canais IPC arbitrários fora da allowlist no `preload.js`** | Elevation of Privilege | Alto | `on(channel, cb)` mantém allowlist estrita `ai:stream:*`; diagnóstico expõe apenas API fechada (`diagnosticsList`, `diagnosticsRecord`, `diagnosticsClear`, `onDiagnosticError`) com validação de schema e sanitização no Main. |

---

# Threat Model — Etapa E16: Cadeia de Suprimentos (SCA) & Dependências de Produção

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **XSS / Bypass de sanitização em renderização rica (`dompurify`, `prosemirror-view`, `@tiptap/core`)** | Tampering / Elevation of Privilege | Alto | Atualizar `dompurify` (`3.4.17 → 3.5.1+`), `prosemirror-view` (`1.41.8 → 1.44.2+`) e `@tiptap/core` (`2.27.2 → 2.27.3+`); manter `MermaidViewer.jsx` com `securityLevel: 'strict'` + `DOMPurify` (`USE_PROFILES: { svg: true }`) e `sandbox: true` + CSP no Electron. |
| **Command Injection / Parsing inseguro em subprocessos locais (`cross-spawn`, `@simple-git/argv-parser` via `node-llama-cpp`)** | Elevation of Privilege / Tampering | Crítico | Atualizar `cross-spawn` (`7.0.6 → 7.1.2+`) e `node-llama-cpp` (`3.22.1 → 3.22.4+`, puxando `simple-git@4.2.1` e `@simple-git/argv-parser@3.1.1+`), mantendo confinamento de caminhos em `resolveEmbeddedModelPath`. |
| **DoS algorítmico ou de memória em parsing/rede (`markdown-it`, `linkify-it`, `ws`, `nanoid`)** | Denial of Service | Alto | Atualizar `markdown-it` (`14.1.1 → 14.3.3+`), `linkify-it` (`5.0.0 → 5.0.2+`), `ws` (`8.22.0 → 8.23.1+`) e `nanoid` (`5.1.9 → 5.1.16+`). |
| **Extração maliciosa em tooling de build (`tar`)** | Tampering / DoS | Crítico | Atualizar `tar` (`7.5.13 → 7.5.24+`); escopo restrito a build-time (`cmake-js`/`electron-builder`), nunca exposto a arquivos não confiáveis em runtime do app. |
| **Riscos residuais sem patch não-breaking upstream (`vosk-browser → uuid@9.0.0`, `katex@0.16.x`)** | Tampering / Information Disclosure | Moderado / Alto | Manter `katex` atualizado na linha `0.16.47+` (sem `trust: true` para comandos perigosos) até futura migração coordenada do TipTap v3; em `vosk-browser`, `uuid` é usado sem entradas `v3/v5/v6` com buffer externo; monitorar em `BUR-26` e validar via gate SCA no CI. |

---

# Threat Model — Etapa E17: Hardening Pós-Auditoria Master (`SEC-01`, `SEC-02`, `SEC-04..SEC-11`)

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **XSS no Copiloto via KaTeX / fallback HTML bruto (`SEC-01`)** | Tampering / Elevation of Privilege | Alto | `CopilotMessageContent.jsx` configura `trust: false`, `maxExpand: 100`, `maxSize: 10`, sanitiza toda saída HTML com `DOMPurify` (`html` + `mathMl`) e escapa HTML no `catch`. |
| **Bypass de origem por prefixo, CORS credenciado global e `will-navigate` irrestrito (`SEC-02`)** | Spoofing / Elevation of Privilege | Alto | `electron/ipc/utils/ipcSecurity.js` valida igualdade exata via `new URL()`, restringe `will-navigate` em produção exatamente a `dist/index.html`, limita `onHeadersReceived` às URLs do app sem `Access-Control-Allow-Credentials: true` e aplica `assertTrustedIpcSender(event)` nos 21 canais IPC. |
| **Comprometimento offline de API keys em `localStorage` ou fallback plaintext (`SEC-04`)** | Information Disclosure | Médio | Desktop usa `electron.safeStorage` (DPAPI/Keychain/libsecret) via `secrets:get/set/delete` em `<userData>/secrets.json` (escrita atômica + `0o600`); Web falha fechado sem gravar plaintext quando `!crypto.subtle`. |
| **CSP permissiva no Web SPA e CSRF/DoS no middleware Dev (`SEC-05`, `SEC-06`)** | Tampering / Denial of Service | Médio | `index.html` remove `'unsafe-eval'`, `data:` em `script-src` e `http:`/`ws:` remotos; `vite.config.js` exige `Origin`/`Host` loopback, `Content-Type: application/json`, limite `256 KB` e omite `modelPath`. |
| **Escape via symlink, SSML injection em TTS e exaustão de inferência (`SEC-07`)** | Elevation of Privilege / DoS | Médio | `aiHandlers.js` resolve caminhos com `fs.realpathSync()`, limita `maxTokens` (`<= 4096`) e `messages`, corrige `event.frameId`; `audioHandlers.js` restringe `pitch` a `/^[+-]?\d{1,3}Hz$/`, aplica clamp em `rate` e limita `text` (`<= 4000`) e cache (`<= 16 MB`). |
| **Vazamento de Bearer key em `http://` remoto e entradas HTML no TipTap (`SEC-08`, `SEC-09`)** | Information Disclosure / Tampering | Médio | `httpProvider.js` exige `https:` em hosts remotos e `hostname` exato; `EditorToolbar`/`useNotaEditor`/`ImporterModal` validam `http:/https:/mailto:`, sanitizam com `DOMPurify` e usam nós ProseMirror estruturados. |
| **Dependabot inoperante, CI amplo e telemetria Sentry sem redação (`SEC-10`, `SEC-11`)** | Supply Chain / Information Disclosure | Médio / Baixo | `.github/dependabot.yml` corrigido para `directory: "/"`; `.github/workflows/ci.yml` com `permissions: { contents: read }` e SHAs fixados; `main.jsx` com `sendDefaultPii: false` e `beforeSend` via `sanitizeDiagnosticData()`. |

---

# Threat Model — Etapa E18: Runtime Electron/Vite, Electron Fuses & Backup Cifrado (`BUR-27` / `BUR-28`)

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Vulnerabilidades conhecidas no runtime Electron (`41.3.0`) e Vite (`8.0.10`) (`SEC-03` / `BUR-27`)** | Elevation of Privilege / Information Disclosure | Alto | Upgrade para `electron@^45.7.0`, `vite@^8.4.2`, `electron-builder@^26.18.0` e patches transitivos; gate dedicado no CI valida `0` CVEs `high`/`critical` em `electron` e `vite`. |
| **Abuso do binário Electron empacotado como runtime Node (`ELECTRON_RUN_AS_NODE=1` / `--inspect`) (`SEC-12`)** | Elevation of Privilege / Tampering | Médio | `scripts/afterPack-fuses.js` aplica `@electron/fuses` no empacotamento (`RunAsNode=false`, `EnableNodeCliInspectArguments=false`, `OnlyLoadAppFromAsar=true`, `EnableCookieEncryption=true`). |
| **Exposição de backups `.json` exportados fora do dispositivo (`SEC-12`)** | Information Disclosure | Médio | `backupCrypto.js` oferece exportação opt-in cifrada por senha (`AES-256-GCM` + `PBKDF2-SHA256` `250.000` iterações, salt 128-bit e IV 96-bit aleatórios) e descriptografia autenticada na restauração. |
| **Spawn via shell no detector de hardware (`SEC-13`)** | Tampering | Baixo | `electron/ai/hardwareDetector.js` migrado para `execFileSync` com `shell: false`, argumentos em array e flag corrigida `--format=csv,noheader`. |

---

# Threat Model — Etapa E19: Copiloto IA (Threads, `[[WikiLinks]]`, `@nota`, Exportação & TipTap)

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **XSS via citação `[[...]]` gerada pelo LLM ou texto malicioso em thread restaurada** | Tampering / XSS | Médio | `CopilotMessageContent.jsx` renderiza `[[Título]]` via nós React (`<button type="button">`) com texto escapado por padrão do React, sem `dangerouslySetInnerHTML` nem `href` dinâmico. |
| **Exaustão de cota `localStorage` ou corrupção de JSON por histórico extenso** | Denial of Service / Tampering | Baixo | `copilotThreads.js` impõe limite de `50` threads FIFO, truncamento defensivo de entradas corrompidas e `try/catch` em leitura/escrita sem derrubar o app. |
| **Injeção de prompt ao anexar múltiplas notas via `@nota`** | Tampering | Baixo | Conteúdo das notas anexadas é encapsulado com delimitadores claros de contexto (`[NOTA ANEXADA: título]`) e limite de caracteres por nota. |


---

# Threat Model — Etapa E22: Animação de Resposta no Chat & Sistema de Tour Guiado

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Quebra parcial de sintaxe Markdown/KaTeX/WikiLink gerar HTML inesperado durante animação** | Tampering | Baixo | `findSafeSliceIndex` evita fatiar dentro de `[[...]]` e `$...$` quando o fechamento está próximo; toda substring exibida continua passando integralmente por `CopilotMessageContent` + `DOMPurify` + `escapeHtmlText`. |
| **Bloqueio de interface por overlay de Tour (`trap` sem saída) em falha de seletor DOM** | Denial of Service (UX) | Médio | `AppTourOverlay` trata alvo inexistente com fallback centralizado (`centered: true`), oferece botão **Pular** sempre visível e fecha imediatamente com `Escape`, limpando `requestAnimationFrame` e timers no unmount. |
| **Corrupção de valores manuais em `localStorage` (`nexomente_tour_v1_status`, `nexomente_chat_animation`)** | Tampering | Baixo | Leitura com whitelist estrita (`'completed' | 'skipped'`, `'false'`), ignorando valores inválidos sem quebrar a inicialização da UI. |
| **Vazamento ou vazão de `rAF` infinito após fechar o Drawer do Copiloto** | Denial of Service | Baixo | `useAnimatedStreamText` cancela `cancelAnimationFrame` no cleanup de `useEffect` e finaliza o loop imediatamente ao atingir `text.length` ou ao clicar em **Mostrar tudo**. |


---

# Threat Model — Etapa E23: Blindagem Cytoscape & Filtro Dev HMR (`@vite/client`)

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Exaustão/flood de `localStorage` e mascaramento de erros reais por centenas de milhares de rejeições de HMR (`298k` ocorrências)** | Denial of Service (Diagnóstico) | Médio | `isTransientViteHmrNoise` descarta apenas eventos cuja stack/filename contenha explicitamente `/@vite/client` combinados às mensagens transitórias de WebSocket HMR (`send was called before connect` / `reading 'send'`). |
| **Falso-negativo suprimindo erros reais de rede ou WebSocket da aplicação** | Repudiation / Blind Spot | Médio | O filtro exige obrigatoriamente a assinatura de origem `/@vite/client` (inexistente em builds de produção Vite/Electron); teste unitário garante que a mesma mensagem sem `/@vite/client` continua registrada normalmente. |
| **Vazamento de memória ao colocar stub pós-`destroy()` na instância Cytoscape** | Denial of Service | Baixo | `NOOP_RENDERER` é um singleton `Object.freeze` sem closures sobre o DOM, e `batchNotifications` é limpo (`{}`) no momento da destruição. |


---

# Threat Model — Etapa E24: Padrões shadcn.io Nativos (Dashboard & Copiloto)

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **XSS via `<think>`, títulos ou trechos de notas em `CopilotReasoning`/`CopilotSources`** | Tampering / XSS | Médio | Renderização apenas como nós de texto React (sem `dangerouslySetInnerHTML`); `sanitizeMessage` valida tipos e limites. |
| **DoS de UI por histórico/resposta gigante** | Denial of Service | Baixo | Limite de 10 fontes por mensagem e 4000 chars de raciocínio; cálculo de tokens em `useMemo`. |
| **Vazamento de token pessoal do shadcn.io** | Information Disclosure | Médio | Implementação 100% nativa; nenhum token/URL autenticada em código, docs ou logs. |

---

# Threat Model — Etapa E25: Confiança, UX & Onboarding (pós-MiroFish)

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Injeção CRLF/propriedade em arquivo de calendário `.ics` (`studyReminders.js`)** | Tampering | Baixo | `sanitizeIcsText` remove `\r`/`\n`/caracteres de controle e escapa `\`, `;`, `,` conforme RFC 5545; horário validado por regex estrita `/^([01]\d|2[0-3]):[0-5]\d$/`. |
| **Corrupção do SQLite local durante merge de backup malformado (`backupMerge.js`)** | Tampering / DoS | Alto | Validação de cabeçalho `"SQLite format 3"`, queries 100% parametrizadas, transação `BEGIN`/`COMMIT` com `ROLLBACK` automático em qualquer erro, e snapshot de segurança prévio antes de *Substituir tudo*. |
| **Vazamento de dados sensíveis em `Notification` do SO ou em diagnóstico CORS** | Information Disclosure | Médio | Notificação exibe apenas contagem agregada de flashcards pendentes (nunca conteúdo de notas/cards); `diagnoseLocalEndpointError` sanitiza URL/mensagem e nunca expõe chaves de API ou headers `Authorization`. |
| **Estado inválido em novas chaves de `localStorage` (`showDojo`, `showKora`, `onboardingChoice`)** | Tampering | Baixo | Whitelist estrita na leitura (`'philosophy' | 'scratch'`, booleanos `!== 'false'`), falhando de forma segura sem quebrar boot. |

---

# Threat Model — Etapa E26: Portabilidade (`.md`/`.zip` & `.apkg`)

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Zip bomb / exaustão de memória ao importar `.apkg` malicioso** | Denial of Service | Alto | `zipCodec.js` impõe `MAX_ZIP_ENTRIES = 200`, `MAX_ENTRY_BYTES = 100 MB` (validado tanto no header quanto durante leitura em streaming do `DecompressionStream`), rejeita caminhos absolutos/`..` e `ankiApkgImporter.js` limita `MAX_APKG_CARDS = 5000`. |
| **XSS armazenado via HTML de cartões `.apkg` de terceiros** | Tampering / XSS | Alto | `ankiApkgImporter.js` sanitiza/converte HTML de campos com `DOMPurify` (apenas tags seguras ou texto plano) antes de retornar os cartões para o Vault. |
| **Path traversal ou injeção YAML na exportação `.md`/`.zip`** | Tampering | Médio | `markdownExport.js` sanitiza nomes de pastas/arquivos removendo separadores/caracteres inválidos/reserved names e escapa strings do frontmatter YAML com `JSON.stringify`. |

---

# Threat Model — Etapa E27: Sincronização Incremental Opt-In E2EE (`BUR-30`)

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Exposição de dados de estudo em nuvem de terceiros (Drive/WebDAV)** | Information Disclosure | Alto | Todo payload sai obrigatoriamente cifrado (`AES-256-GCM` + `PBKDF2-SHA256` `250k` iterações via `backupCrypto.js`); checksum `SHA-256` valida integridade antes do merge. |
| **Vazamento de credencial WebDAV ou transmissão em texto claro** | Information Disclosure | Alto | URL WebDAV remota exige `https://` (`http://` permitido apenas para loopback `localhost`/`127.0.0.1`/`[::1]`); senha WebDAV cifrada em `secureStorage` (`safeStorage`/AES-GCM); senha E2EE nunca persistida em `localStorage`. |
| **Escrita/leitura arbitrária via IPC `sync:readFile` / `sync:writeFile`** | Elevation of Privilege / Tampering | Alto | `assertTrustedIpcSender(event)` obrigatório; nome de arquivo restrito a allowlist estrita (`nexomente-sync.json`); caminho confinado via `fs.realpathSync()` dentro de `syncFolder` configurado pelo usuário em `config.json`; limite de `512 MB`. |
