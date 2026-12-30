# Discovery do Ciclo 10: Configurações Básicas (Visão Limpa) & Modo Foco Total (Avançado)

## Decisões Aprovadas (Modo `/auto-process` com opções ⭐ recomendadas 1A, 2A, 3A, 4A)
- **1A (Básico vs. Avançado):** Tela principal limpa com Perfil, Aparência (Tema), Idioma, Lembretes de Revisão e botão `"Avançado"`. Itens técnicos (IA Local/Nuvem, FSRS, Dados & Backup / Reset e Atalhos) movidos para o Modo Avançado.
- **2A (Organização Interna sem Abas):** Blocos expansíveis/acordeões independentes em coluna única (`max-w-3xl mx-auto`), sem barra de abas; seção Inteligência Artificial aberta por padrão.
- **3A (Topo 100% Puro no Modo Avançado):** Ao clicar em `"Avançado"`, `Sidebar`, `Header`, `BottomNav`, `AICopilotDrawer` e abas somem; resta apenas barra superior fixa (`WebkitAppRegion: 'drag'`) com botão único de seta para a esquerda (`←`) no canto superior esquerdo.
- **4A (`Escape` como Saída Secundária):** Pressionar `Escape` fecha o Modo Avançado, exceto quando o modal crítico `CONFIRMAR` estiver aberto (fecha o modal primeiro).

## Requisitos & Matriz de Rastreabilidade
| ID | Requisito | Etapa | Teste / Evidência | Status |
| :--- | :--- | :---: | :--- | :---: |
| **RF-01** | Visão básica limpa sem abas nem campos técnicos expostos | Ciclo 10 | `settingsFocusMode.test.jsx` | ✅ Concluído |
| **RF-02** | Entrada em Modo Foco Total oculta `Sidebar`, `Header`, `BottomNav` e `AICopilotDrawer` | Ciclo 10 | `settingsFocusMode.test.jsx` | ✅ Concluído |
| **RF-03** | Saída exclusiva pela seta `←` no canto superior esquerdo (e `Esc`) restaura shell e Básico | Ciclo 10 | `settingsFocusMode.test.jsx` | ✅ Concluído |
| **RF-04** | Isolamento de atalhos globais (`Ctrl+1..0`, `Ctrl+B`, `Alt+←/→`) durante Foco Total | Ciclo 10 | `settingsFocusMode.test.jsx` + `useUIStore.test.js` | ✅ Concluído |
| **RF-05** | Preservação integral de IA, FSRS, Backup/Restore e Reset `CONFIRMAR` no Avançado | Ciclo 10 | `settingsEmpirical.test.jsx` + `settingsFocusMode.test.jsx` | ✅ Concluído |
| **RNF-01** | API Key reseta para mascarada (`type="password"`) ao sair do Modo Avançado | Ciclo 10 | `settingsFocusMode.test.jsx` | ✅ Concluído |
| **RNF-02** | Mapa sincronizado, 0 erros ESLint, `vite build` verde e 100% suíte Vitest + README com prints reais | Ciclo 10 | `mapa:check`, `eslint`, `vite build`, `vitest`, 4 prints reais | ✅ Concluído |

---

# Discovery da Etapa E11 — Correções P0 (Persistência Desktop, Backup/Restore, Streaming IPC & Paridade SRS)

## Decisões Aplicadas (`/auto-process` com ajuste técnico documentado de D-01)
- **D-01 (Ajustada conforme `ADR-0008`):** Repositórios síncronos mantidos em `sql.js`; persistência real desktop via snapshot atômico `nexomente-vault.sqlite` em `userData` (`vault:load`, `vault:save`, `vault:purge`) com migração aditiva de IndexedDB/localStorage.
- **D-06 (`⭐A`):** Working tree Kora fechada previamente na tag `e10.1-fechada`.

## Requisitos & Matriz de Rastreabilidade (E11)
| ID | Requisito | Etapa | Teste / Evidência | Status |
|---|---|---|---|---|
| **RF-E11-01** | Canais `vault:load`, `vault:save`, `vault:purge` com escrita atômica e rotação `.bak1..3` | `E11` | `vaultPersistence.test.js` + `preloadContract.test.js` | ✅ Concluído |
| **RF-E11-02** | `wasmEngine` carrega `vault → IDB → localStorage`, migra IDB→vault sem apagar origem e trata `QuotaExceededError` | `E11` | `vaultPersistence.test.js` | ✅ Concluído |
| **RF-E11-03** | Backup/Restore em `DataBackupSettings` suporta ≥10MB sem `localStorage` e valida cabeçalho SQLite | `E11` | `vaultPersistence.test.js` | ✅ Concluído |
| **RF-E11-04** | `preload.js` expõe `on(channel, cb)` com allowlist `ai:stream:` e cleanup | `E11` | `preloadContract.test.js` | ✅ Concluído |
| **RF-E11-05** | Contrato IPC preload ↔ renderer 100% validado e paridade SRS (`ankiSrsEngine`) testada | `E11` | `preloadContract.test.js` + `srsParity.test.js` | ✅ Concluído |

---

# Discovery da Etapa E14 — Tratamento Global de Erros, Histórico Persistente e Exportação para Diagnóstico

## Decisões Aprovadas (`/auto-process` com opções ⭐ recomendadas)
- **A1 (`⭐b`):** Capturar níveis `critical`, `error` e `warn` relevantes de degradação/fallback (sem `info`/`debug`).
- **C1 (`⭐b`):** Cobertura unificada Renderer (`window.error`, `unhandledrejection`, `ErrorBoundary`, `log.*`, DB/IA/Áudio/Parser) + Processo Principal do Electron (`uncaughtException`, `unhandledRejection`, `render-process-gone` e falhas IPC).
- **C2 (`⭐b`):** Registro estruturado respondendo *o quê, quando, onde, por quê (causa), quais consequências*, trilha recente (`breadcrumbs` ≤ 15), ambiente e `stack`/`componentStack`.
- **E1 (`⭐b`):** Persistência independente do SQLite em ring-buffer (`500` registros ou `30 dias`) no `localStorage('nexomente_error_history_v1')` + `<userData>/diagnostics/errors.jsonl` no Electron com rotação `.bak.jsonl`, além de redação automática de API keys, tokens Bearer, caminhos de usuário e zero conteúdo privado de notas/flashcards.
- **G1 (`⭐a`):** Nova seção expansível **"Diagnóstico & Histórico de Erros"** em **Configurações → Avançado** (slot `ADVANCED_SECTIONS`), com filtros, busca, expansão de detalhes e selo discreto de contagem no botão `"Avançado"`.
- **C3 (`⭐b`):** Exportação em **JSON estruturado** (`.json`), **Relatório legível** (`.md`) e **Copiar diagnóstico** em 1 clique.
- **G2 (`⭐b`):** Toast amigável com impacto e botão `"Ver detalhes"` com cooldown de deduplicação (`15s` por `fingerprint`) + botões de cópia/abertura de diagnóstico no `ErrorBoundary`.
- **K1 (`⭐b`):** Todas as ferramentas locais habilitadas em `/auto-process` até fechamento com tag `e14-fechada`.

## Requisitos & Matriz de Rastreabilidade (E14)
| ID | Requisito | Etapa | Teste / Evidência | Status |
|---|---|---|---|---|
| **RF-E14-01** | Captura global unificada no Renderer (`window.error`, `unhandledrejection`, `ErrorBoundary`, `log.error`/`log.warn`, DB/IA/Parser) para `critical`, `error`, `warn` | `E14` | `errorCenter.test.js` + `diagnosticsSettings.test.jsx` | ✅ Concluído |
| **RF-E14-02** | Captura no Electron Main (`uncaughtException`, `unhandledRejection`, `render-process-gone` e handlers IPC) integrada via `diagnostics:*` | `E14` | `diagnosticsStorage.test.js` + `preloadContract.test.js` | ✅ Concluído |
| **RF-E14-03** | Modelo diagnóstico completo (ID, timestamp, source, severity, module, code, title, message, cause, consequence, breadcrumbs ≤ 15, environment, deduplicação) | `E14` | `errorCenter.test.js` | ✅ Concluído |
| **RF-E14-04** | Persistência independente do SQLite em ring-buffer (`500` itens / `30 dias`) Web (`localStorage`) + Electron (`errors.jsonl` + rotação) | `E14` | `errorCenter.test.js` + `diagnosticsStorage.test.js` | ✅ Concluído |
| **RF-E14-05** | Painel **"Diagnóstico & Histórico de Erros"** em `Configurações → Avançado` com filtros, detalhes, exportar JSON/MD, copiar e limpar + badge em `"Avançado"` | `E14` | `diagnosticsSettings.test.jsx` + `settingsFocusMode.test.jsx` + browser | ✅ Concluído |
| **RF-E14-06** | Toast amigável com deduplicação (`15s`) + ação `"Ver detalhes"` e `ErrorBoundary` com cópia/abertura do diagnóstico | `E14` | `diagnosticsSettings.test.jsx` + `errorCenter.test.js` | ✅ Concluído |
| **RNF-E14-01** | Redação automática de API keys/tokens/senhas e caminhos pessoais; zero conteúdo privado de notas/cards nos logs exportados | `E14` | `errorCenter.test.js` + `diagnosticsStorage.test.js` | ✅ Concluído |
| **RNF-E14-02** | Paridade i18n (`pt-BR`, `en-US`, `es-ES`), `mapa:check` 100%, ESLint 0 erros, `vite build` verde e verificação ao vivo (`1280×800` e `862×746`) | `E14` | `i18nParity.test.js`, `mapa:check`, `eslint`, `vite build`, browser | ✅ Concluído |

---

# Discovery da Etapa E16 — Hardening SCA & Segurança da Cadeia de Suprimentos (`BUR-25`)

## Decisões Aprovadas (`/auto-process` com opções ⭐ recomendadas)
- **E16-D1 (`⭐A`):** Aplicar exclusivamente correções SCA não-breaking nas dependências de produção via `npm audit fix --omit=dev --legacy-peer-deps`, preservando `@tiptap/extension-mathematics@3.22.4` + `katex@0.16.x` e evitando `--force` (`katex@0.19.1` seria breaking).
- **E16-D2 (`⭐A`):** Adicionar gate automatizado de auditoria SCA no CI (`.github/workflows/ci.yml`) após `npm ci --legacy-peer-deps` para impedir regressão de vulnerabilidades críticas/altas resolvidas em produção.
- **E16-D3 (`⭐A`):** Documentar formalmente em `docs/05-buracos.md` (`BUR-26`) quaisquer vulnerabilidades residuais sem patch não-breaking upstream (como `vosk-browser → uuid` e/ou tooling transitivo), mantendo controles compensatórios no código.

## Requisitos & Matriz de Rastreabilidade (E16)
| ID | Requisito | Etapa | Teste / Evidência | Status |
|---|---|---|---|---|
| **RF-E16-01** | Reduzir vulnerabilidades SCA de produção (`BUR-25`) via patches não-breaking em `package-lock.json` mantendo compatibilidade com TipTap/KaTeX/Mermaid/Vosk/`node-llama-cpp` | `E16` | `npm audit --omit=dev` (`16 → 5`, `0` críticas) + smoke Node (`katex`/`markdown-it`/`linkify-it`) + browser ao vivo | ✅ Concluído |
| **RF-E16-02** | Configurar gate SCA em `.github/workflows/ci.yml` (`--omit=dev`) coerente com os patches disponíveis sem falsos bloqueios breaking | `E16` | `.github/workflows/ci.yml` + `npm audit --omit=dev --audit-level=critical` (`exit code 0`) | ✅ Concluído |
| **RF-E16-03** | Registrar riscos residuais sem correção não-breaking upstream e seus controles compensatórios (ex.: `DOMPurify`, `Mermaid strict`, `KaTeX trust: false`, `vosk-browser`) | `E16` | `docs/threat-model.md`, `docs/adr/0012-hardening-sca-dependencias-e16.md`, `docs/05-buracos.md` (`BUR-25`/`BUR-26`) | ✅ Concluído |
| **RNF-E16-01** | Zero regressões pós-upgrade: `mapa:check`, `eslint --max-warnings 0`, `node --check`, suítes Vitest críticas, `vite build` (`index < 600 kB`) e validação visual ao vivo sem erros de console/CSP | `E16` | `mapa:check` (89/18), `eslint` (0/0), `node --check` (10/10), `14/14` suítes Vitest (`117/117`), `vite build` (`337,08 kB`), browser ao vivo (`0` erros) | ✅ Concluído |

---

# Discovery da Etapa E17 — Hardening de Segurança Pós-Auditoria Master (`SEC-01`, `SEC-02`, `SEC-04..SEC-11`)

## Decisões Aprovadas (Opção A ⭐ + `/auto-process`)
- **E17-D1 (`⭐A`):** Fechar na `E17` os 10 achados cirúrgicos sem breaking change (`SEC-01`, `SEC-02`, `SEC-04`, `SEC-05`, `SEC-06`, `SEC-07`, `SEC-08`, `SEC-09`, `SEC-10`, `SEC-11`), mantendo o upgrade major do Electron (`SEC-03`) e Electron Fuses (`SEC-12`) isolados para a etapa **`E18`**.
- **E17-D2 (`⭐A`):** No Desktop, proteger API keys com `electron.safeStorage` (DPAPI/Keychain/libsecret) via novos canais IPC (`secrets:get`, `secrets:set`, `secrets:delete`) com migração aditiva de chaves legadas do `localStorage`.
- **E17-D3 (`⭐A`):** Validar origem IPC (`assertTrustedIpcSender`) em todos os 21 canais do Electron Main e impor HTTPS obrigatório para hosts de IA remotos em `httpProvider.js` (mantendo `http://` permitido apenas para loopback `localhost`/`127.0.0.1`/`[::1]`).

## Requisitos & Matriz de Rastreabilidade (E17)
| ID | Requisito | Etapa | Teste / Evidência | Status |
|---|---|---|---|---|
| **RF-E17-01** | Eliminar XSS no KaTeX do Copiloto (`DOMPurify` + `trust: false` + fallback escapado) e entradas HTML no TipTap (`EditorToolbar`, `useNotaEditor`, `ImporterModal`) (`SEC-01`, `SEC-09`) | `E17` | `securityE17.test.js` + browser ao vivo | ✅ Concluído |
| **RF-E17-02** | Endurecer isolamento Electron Main: igualdade exata de origem, remoção de CORS credenciado global, `will-navigate` restrito ao `dist/index.html`, `assertTrustedIpcSender` em todos os 21 canais IPC (`SEC-02`) | `E17` | `securityE17.test.js` + `preloadContract.test.js` | ✅ Concluído |
| **RF-E17-03** | Cofre nativo Desktop `electron.safeStorage` (`secrets:get/set/delete`) + eliminação do fallback plaintext em `secureStorage.js` (`SEC-04`) | `E17` | `securityE17.test.js` + `preloadContract.test.js` | ✅ Concluído |
| **RF-E17-04** | Endurecer CSP (`index.html` e `electron/main.js`), middleware dev `vite.config.js` (CSRF/DoS/`modelPath`), limites/realpath em `aiHandlers`/`audioHandlers`/`windowHandlers` e HTTPS obrigatório remoto em `httpProvider.js` (`SEC-05..SEC-08`) | `E17` | `securityE17.test.js` + browser ao vivo (`0` erros CSP) | ✅ Concluído |
| **RF-E17-05** | Corrigir `.github/dependabot.yml` (`directory: "/"`), endurecer `.github/workflows/ci.yml` (`permissions: contents: read` + SHAs fixados) e sanitizar `Sentry.init` (`beforeSend`, `sendDefaultPii: false`) (`SEC-10`, `SEC-11`) | `E17` | `securityE17.test.js` + inspeção YAML | ✅ Concluído |
| **RNF-E17-01** | `mapa:check` 100% (`21` canais IPC), `eslint --max-warnings 0` (0/0), `node --check` em `electron/`, suítes Vitest verdes, `vite build` (`index < 600 kB`) e validação ao vivo no browser (`0` erros console/CSP) | `E17` | `mapa:check` (92/21), `eslint` (0/0), `node --check` (15/15), `8/8` Vitest (`66/66`), `vite build` (`339,12 kB`), browser (`0` erros) | ✅ Concluído |

---

# Discovery da Etapa E18 — Upgrade de Runtime Electron/Vite, Electron Fuses & Backup Cifrado (`BUR-27` / `BUR-28`)

## Decisões Aprovadas (`/auto-process` com opções ⭐ recomendadas)
- **E18-D1 (`⭐A1: a`):** Focar a `E18` no fechamento integral de `BUR-27` (`SEC-03`) e `BUR-28` (`SEC-12`, `SEC-13`).
- **E18-D2 (`⭐D1: a`):** Atualizar `electron`, `vite`, `electron-builder` e devDeps/transitivas vulneráveis preservando `katex@0.16.x` + TipTap v2 (`BUR-26`) sem quebra de editor.
- **E18-D3 (`⭐E1: a`):** Implementar exportação/restauração de backup cifrado com senha (**opt-in** via AES-256-GCM + PBKDF2) mantendo 100% de compatibilidade com backups JSON legados.
- **E18-D4 (`⭐F1: a`):** Ativar Electron Fuses (`RunAsNode=false`, `EnableNodeCliInspectArguments=false`, `OnlyLoadAppFromAsar=true`, `EnableCookieEncryption=true`) via `afterPack` (`scripts/afterPack-fuses.js`).
- **E18-D5 (`⭐I1: a`):** Manter gate `npm audit --omit=dev --audit-level=critical` e adicionar gate SCA dedicado verificando `0` CVEs `high`/`critical` em `electron` e `vite` no CI.

## Requisitos & Matriz de Rastreabilidade (E18)
| ID | Requisito | Etapa | Teste / Evidência | Status |
|---|---|---|---|---|
| **RF-E18-01** | Atualizar `electron`, `vite`, `electron-builder` e devDeps vulneráveis zerando CVEs altos/críticos em `electron`, `vite`, `shell-quote`, `undici`, `zod`, `@xmldom/xmldom` (`BUR-27` / `SEC-03`) | `E18` | `npm audit --json` + `vite build` + browser ao vivo | ✅ Concluído |
| **RF-E18-02** | Adicionar gate SCA no `.github/workflows/ci.yml` validando `0` vulnerabilidades `high`/`critical` em `electron` e `vite` (`SEC-03`) | `E18` | `.github/workflows/ci.yml` + execução local do check | ✅ Concluído |
| **RF-E18-03** | Configurar `@electron/fuses` via `scripts/afterPack-fuses.js` (`RunAsNode=false`, `EnableNodeCliInspectArguments=false`, `OnlyLoadAppFromAsar=true`, `EnableCookieEncryption=true`) (`BUR-28` / `SEC-12`) | `E18` | `securityE18.test.js` + `node --check` | ✅ Concluído |
| **RF-E18-04** | Implementar criptografia opt-in por senha para backups (`backupCrypto.js` + `DataBackupSettings.jsx` + i18n `pt-BR`/`en-US`/`es-ES`) mantendo suporte a backups legados (`SEC-12`) | `E18` | `securityE18.test.js` + `i18nParity.test.js` + browser | ✅ Concluído |
| **RF-E18-05** | Migrar `electron/ai/hardwareDetector.js` para `execFileSync` (`shell: false`) corrigindo `--format=csv,noheader` (`SEC-13`) | `E18` | `securityE18.test.js` + `node --check` | ✅ Concluído |
| **RNF-E18-01** | `mapa:check` 100%, `eslint --max-warnings 0` (`0/0`), `node --check` em `electron/` e `scripts/`, Vitest verde, `vite build` (`index < 600 kB`) e browser ao vivo sem erros | `E18` | `mapa:check`, `eslint`, `node --check`, `vitest`, `vite build`, browser | ✅ Concluído |

---

## Requisitos & Matriz de Rastreabilidade (E19)
| ID | Requisito | Etapa | Teste / Evidência | Status |
|---|---|---|---|---|
| **RF-E19-01** | Persistência local de múltiplas sessões/threads (`copilotThreads.js`) com título automático, data, modo, nota de origem, busca, `+ Nova Conversa`, troca e exclusão dentro do `AICopilotDrawer` (`C1: a`) | `E19` | `copilotE19.test.js` + browser ao vivo | ✅ Concluído |
| **RF-E19-02** | Exportação de conversa inteira como Nota Markdown permanente no Vault com `[[WikiLinks]]` em 1 clique (`formatThreadAsMarkdown`) | `E19` | `copilotE19.test.js` + browser ao vivo | ✅ Concluído |
| **RF-E19-03** | Citações `[[Nota]]` clicáveis em `CopilotMessageContent.jsx` abrindo a nota no Vault mantendo o Drawer aberto (`C3: a`) + autocomplete `@nota` no input para anexar múltiplas notas em `attachedNotes` | `E19` | `copilotE19.test.js` + browser ao vivo | ✅ Concluído |
| **RF-E19-04** | Compactação determinística de contexto (`compactMessagesForContext`: resumo extrativo dos turnos antigos + últimos `6` turnos íntegros para o Gemma 4 local) (`C2: a`) | `E19` | `copilotE19.test.js` | ✅ Concluído |
| **RF-E19-05** | Inserção direta no cursor ativo do editor TipTap quando aberto, com fallback para anexar ao final via `updateNote` (`C4: a`) | `E19` | `copilotE19.test.js` + browser ao vivo | ✅ Concluído |
| **RF-E19-06** | Incluir threads do Copiloto na exportação/restauração de backup (`DataBackupSettings.jsx`, inclusive backup cifrado E18) + paridade i18n (`pt-BR`/`en-US`/`es-ES`) (`E1: a`) | `E19` | `copilotE19.test.js` + `i18nParity.test.js` | ✅ Concluído |
| **RNF-E19-01** | `mapa:check` 100%, `eslint --max-warnings 0` (`0/0`), Vitest verde (`copilotE19.test.js` + regressão), `vite build` (`index < 600 kB`) e browser ao vivo sem erros | `E19` | `mapa:check`, `eslint`, `vitest`, `vite build`, browser | ✅ Concluído |


---

# Discovery da Etapa E22 — Animação de Resposta no Chat & Sistema de Tour Guiado

- **Data:** 2026-12-13
- **Modo:** `/auto-process` (com opções ⭐ recomendadas aprovadas pelo usuário)

## Decisões Aprovadas (Opções ⭐ Recomendadas)
- **C1 (`⭐ a` — Typewriter Suave Adaptativo):** Revelação progressiva em 60fps (`requestAnimationFrame`) para novas respostas do assistente no `AICopilotDrawer`, tanto em streaming quanto quando o provedor responde de forma quase instantânea/em bloco, com fatiamento seguro para Markdown/`[[WikiLinks]]`/KaTeX, indicador de digitação pré-token, cursor sutil e botão "Mostrar tudo".
- **C2 (`⭐ a` — Controle + Acessibilidade):** Respeito automático a `prefers-reduced-motion: reduce` + toggle persistente **"Animação das Respostas no Chat"** em Configurações Básicas (`nexomente_chat_animation`) + botão de conclusão instantânea no balão.
- **C3 (`⭐ a` — Tour Breve com Spotlight no 1º Acesso):** Spotlight interativo de 6 passos destacando as áreas reais da tela (Dashboard, Notas, Flashcards/Forja, Grafo, Copiloto `Ctrl+J` e Configurações), disparado automaticamente uma única vez no 1º acesso (após estabilização do boot, nunca em URL `?tab=` nem no modo Avançado), com `Voltar / Próximo / Pular`, atalho `Esc`/setas e opção de iniciar o Tour Completo ao concluir.
- **C4 (`⭐ a` — Tour Completo em Configurações):** Card **"Guia & Tour do App"** em `BasicSettingsView.jsx` com 2 gatilhos: **"Rever Tour Breve"** e **"Iniciar Tour Completo"** (11 passos navegando automaticamente pelas abas: Dashboard, Notas, Flashcards, Poemas, Grafo, Pomodoro, Copiloto, Tema, Kora e Configurações Básicas/Avançadas).
- **E1 (`⭐ a` — Persistência em `localStorage`):** Chave versionada `nexomente_tour_v1_status` (`pending | completed | skipped`) sincronizada com `nexomente_onboarding_done`, sem necessidade de migration SQLite.
- **G1 (`⭐ a` — i18n + Temas):** Paridade 100% em `pt-BR`, `en-US` e `es-ES` validada por `i18nParity.test.js`, com tokens semânticos `nx-*` nos temas `vanilla` e `roasted` e foco/ARIA WCAG 2.2 AA.
- **K1 (`⭐ /auto-process`):** Execução contínua `P → D → C → A → /release` com Terminal e Browser até `e22-fechada` e preparo local da release `v1.3.0`.

## Requisitos & Matriz de Rastreabilidade (E22)
| ID | Requisito | Etapa | Teste / Evidência | Status |
|---|---|---|---|---|
| **RF-E22-01** | Animação typewriter suave adaptativa (`useAnimatedStreamText` + `AnimatedCopilotText`) em novas respostas do `AICopilotDrawer` (streaming e resposta em bloco), com fatiamento seguro de `[[WikiLinks]]`/KaTeX, indicador de digitação pré-token, cursor e botão "Mostrar tudo" (`C1: a`) | `E22` | `tourAndChatAnimationE22.test.js` (`6/6`) + browser ao vivo | ✅ Concluído |
| **RF-E22-02** | Respeito automático a `prefers-reduced-motion: reduce` + toggle persistente "Animação das Respostas no Chat" em `BasicSettingsView.jsx` (`nexomente_chat_animation`) (`C2: a`) | `E22` | `tourAndChatAnimationE22.test.js` + `settingsFocusMode.test.jsx` (`4/4`) + browser | ✅ Concluído |
| **RF-E22-03** | Tour Breve interativo com spotlight em 6 passos disparado apenas no 1º acesso após estabilização, com navegação por botões/teclado (`Esc`/setas), `Voltar / Próximo / Pular` e convite ao Tour Completo no último passo (`C3: a`) | `E22` | `tourAndChatAnimationE22.test.js` + `useUIStore.test.js` (`7/7`) + browser | ✅ Concluído |
| **RF-E22-04** | Card "Guia & Tour do App" em `BasicSettingsView.jsx` com gatilhos para "Rever Tour Breve" e "Iniciar Tour Completo" (11 passos navegando automaticamente pelas abas e recursos globais) (`C4: a`) | `E22` | `tourAndChatAnimationE22.test.js` + `settingsFocusMode.test.jsx` + browser | ✅ Concluído |
| **RF-E22-05** | Persistência em `localStorage` via `nexomente_tour_v1_status` sincronizada com `nexomente_onboarding_done` sem regressão em testes existentes (`E1: a`) | `E22` | `tourAndChatAnimationE22.test.js` + `useUIStore.test.js` (`7/7`) | ✅ Concluído |
| **RF-E22-06** | Paridade i18n 100% (`pt-BR`, `en-US`, `es-ES`), design tokens `nx-*` (`vanilla`/`roasted`), WCAG 2.2 AA e posicionamento anti-sobreposição geométrica (`computeTooltipPosition`) (`G1: a`) | `E22` | `i18nParity.test.js` (`2/2`) + `tourAndChatAnimationE22.test.js` + browser | ✅ Concluído |
| **RNF-E22-01** | `AppTourOverlay` carregado via `React.lazy`, `mapa:check` 100%, `eslint --max-warnings 0` (0/0), Vitest verde e validação visual ao vivo (`0` erros console/CSP + zero colisões nos 2 temas) | `E22` | `mapa:check` (`96`/`22`), `eslint` (`0/0`), `vitest` (`6/6` suítes / `30/30`), browser (`0` erros) | ✅ Concluído |


---

# Discovery da Etapa E23 — Blindagem Definitiva do Cytoscape (`reading 'notify'`) & Filtro Dev HMR (`@vite/client`)

- **Data:** 2026-12-15
- **Modo:** `/auto-process` (Opção A ⭐ recomendada aprovada pelo usuário)

## Decisões Aprovadas (Opção A ⭐)
- **E23-D1 (`⭐ A` — Dupla blindagem no Cytoscape):**
  1. Em `Graph.jsx`, alterar `forceLayout` para `animate: animate ? 'end' : false` (evitando o loop `requestAnimationFrame(_frame)` não-cancelável do layout `cose` interno do Cytoscape que chama `done() -> refreshPositions() -> cy.endBatch()` mesmo após `layout.stop()`) e rastrear layouts disparados em `dragfree` via `layoutRunRef`.
  2. Em `cyLifecycle.js` (`safeDestroyCy`), neutralizar `cy.endBatch`, `cy.startBatch`, `cy.fit`, `cy.animate` e substituir `cy._private.renderer === null` pós-`destroy()` por um stub inerte congelado (`{ notify: () => {}, destroy: () => {} }`), limpando `batchNotifications` para zero retenção de memória.
- **E23-D2 (`⭐ A` — Filtro estrito de ruído HMR de desenvolvimento do `@vite/client`):**
  - Em `errorCenter.js`, exportar `isTransientViteHmrNoise` para descartar exclusivamente erros transitórios de reconexão WebSocket originados em `/@vite/client` (`send was called before connect` e `Cannot read properties of undefined (reading 'send')`), sem jamais suprimir erros da aplicação ou de produção.

## Requisitos & Matriz de Rastreabilidade (E23)
| ID | Requisito | Etapa | Teste / Evidência | Status |
|---|---|---|---|---|
| **RF-E23-01** | Eliminar `TypeError: Cannot read properties of null (reading 'notify')` ao desmontar `Graph.jsx` durante layout ativo (ex.: navegação rápida no Tour Completo) via `animate: 'end'` em `forceLayout`, rastreamento de `dragfree` e neutralização pós-`destroy()` em `safeDestroyCy` | `E23` | `cytoscapeLifecycleE17.test.js` (`4/4`) | ✅ Concluído |
| **RF-E23-02** | Filtrar em `errorCenter.js` (`isTransientViteHmrNoise`) rejeições transitórias exclusivas do `/@vite/client` (`send was called before connect` / `reading 'send'`) preservando 100% da captura de erros reais da aplicação | `E23` | `errorCenter.test.js` (`6/6`) | ✅ Concluído |
| **RNF-E23-01** | `mapa:check` 100%, `eslint app/src/ electron/ --max-warnings 0` (`0/0`), suíte Vitest completa verde (`63/63` suítes / `543/543` testes), `vite build` limpo e GitHub Actions CI `passing` na `v1.3.2` | `E23` | `mapa:check` (`96`/`22`), `eslint` (`0/0`), `vitest` (`63/63` suítes / `543/543` testes em `35.68s`) | ✅ Concluído |

---

# Discovery da Etapa E25 — Confiança, UX & Onboarding (pós-MiroFish)

- **Data:** 2026-12-30
- **Origem:** [analise-mirofish.md](analise-mirofish.md) (simulação 360° real no MiroFish sobre a `v1.3.2` / `e23-fechada`)
- **Modo:** `/discover` (Rodada 1 — todas as opções ⭐ recomendadas aprovadas pelo usuário)
- **Sequência:** abre somente após `e24-fechada` (E24 = padrões shadcn no Dashboard e Copiloto, `ADR-0020`), conforme decisão do usuário (opção ⭐ a).

## Decisões Aprovadas (opções ⭐ recomendadas)
- **E25-D1 (`A1: a` ⭐ — Escopo):** Confiança, UX & Onboarding: lembretes reais, merge seguro no backup, saneamento UX/tema/`i18n`, oferta dos *"20 Filósofos"* no 1º acesso e guia inicial de IA. *(Portabilidade fica para `E26` e Sync para `E27`.)*
- **E25-D2 (`C1: a` ⭐ — Lembretes `nexomente_notif_study`):** Notificação local real (horário configurável + `Notification API` com app aberto) + botão **"Adicionar rotina à Agenda (`.ics`)"** (eliminando o interruptor placebo em `BasicSettingsView.jsx`).
- **E25-D3 (`C2: a` ⭐ — 1º Acesso & *"20 Filósofos"*):** Card discreto de boas-vindas no Dashboard vazio com *"Carregar 20 Filósofos"* ou *"Começar do zero"*, disparando o Tour Breve só após a escolha.
- **E25-D4 (`C3: c` ⭐ — IA Híbrida no 1º Uso):** Combinar default por ambiente (`http` no Web SPA, `embedded` no Electron com aviso claro de modelo ausente) + assistente guiado na 1ª abertura do Copiloto/Forja (*Sem IA* · *Nuvem 1-clique* · *IA Local GGUF/Ollama/LM Studio* com diagnóstico de porta/CORS).
- **E25-D5 (`E1: a` ⭐ — Backup/Restore JSON):** **Mesclar (não destrutivo)** como padrão (insere ausentes, resolve conflitos por `updated_at` mais recente, mantém merge de `copilotThreads`) + opção *Substituir tudo* com snapshot automático de segurança prévio.
- **E25-D6 (`G1: a` ⭐ — `BottomNav` Mobile, `Sidebar` & Dojo/Kora):** `BottomNav` com **5 abas (`≥ 11px`)** (`Início`, `Notas`, `Cards`, `Grafo`, `Menu` com `Dojo`/`Config`) + `Sidebar` desktop sem depender de hover em touch + **toggles opt-in** em Configurações para mostrar/ocultar **Dojo** e **Tamagotchi Kora** (ativos por padrão).
- **E25-D7 (`G2: a` ⭐ — Tema Claro & `i18n`):** Corrigir os componentes que quebram o tema claro (`MermaidViewer.jsx`, `MiniTimerWidget.jsx` → tokens `--nx-*` nos 2 temas, WCAG 2.2 AA) + migrar 100% dos toasts/strings PT residuais (`BasicSettingsView`, `Notas`, `Flashcards` e afins) para `i18n.js` (`pt-BR`/`en-US`/`es-ES`).
- **E25-D8 (`K1: a` ⭐ — Modo de Trabalho & Ferramentas):** Todas as ferramentas locais (terminal + **Browser** ao vivo para prints/validação visual + Research), com portões manuais em cada fase (`/discover` → `/goal` → `/plan` → `/build` → `/check` → `/act` → `/release`).

## Requisitos & Matriz de Rastreabilidade (E25)
| ID | Requisito | Etapa | Teste / Evidência | Status |
|---|---|---|---|---|
| **RF-E25-01** | Lembretes reais: horário configurável + `Notification API` (app aberto, desktop/web) + botão **"Adicionar rotina à Agenda (`.ics`)"**; remove comportamento placebo de `nexomente_notif_study` em `BasicSettingsView.jsx` | `E25` | `remindersE25.test.js` (`4/4`) + browser ao vivo | ✅ Concluído |
| **RF-E25-02** | 1º acesso acolhedor: card de boas-vindas no Dashboard vazio (*"Carregar 20 Filósofos"* via `philosophySeed.js` / *"Começar do zero"*); Tour Breve dispara somente após a escolha | `E25` | `onboardingE25.test.jsx` (`2/2`) | ✅ Concluído |
| **RF-E25-03** | IA no 1º uso: default por ambiente (Web SPA → `http`; Electron → `embedded` com aviso de modelo ausente) + assistente guiado (*Sem IA* / *Nuvem 1-clique* / *Local GGUF-Ollama-LM Studio* com diagnóstico de porta/CORS) | `E25` | `aiOnboardingE25.test.jsx` (`3/3`) + browser ao vivo | ✅ Concluído |
| **RF-E25-04** | Backup não destrutivo: import **"Mesclar"** como padrão (insere ausentes, conflito por `updated_at` mais recente, merge de `copilotThreads` mantido) + **"Substituir tudo"** com snapshot automático prévio | `E25` | `backupMergeE25.test.js` (`2/2`) | ✅ Concluído |
| **RF-E25-05** | `BottomNav` mobile com **5 abas** (`Início`, `Notas`, `Cards`, `Grafo`, `Menu` com `Dojo`/`Config`), rótulos `≥ 11px`; `Sidebar` desktop sem depender de hover em touch | `E25` | `navigationE25.test.jsx` (`2/2`) + browser `390×844` (screenshot `final_step_24.png`) | ✅ Concluído |
| **RF-E25-06** | Toggles opt-in em Configurações para mostrar/ocultar **Dojo** e **Tamagotchi Kora** (ativos por padrão), respeitando Diretriz 1 (Fonte Única de Verdade) | `E25` | `modulesToggleE25.test.jsx` (`2/2`) + browser ao vivo | ✅ Concluído |
| **RF-E25-07** | Tema claro (`Papel & Café`): `MermaidViewer.jsx` e `MiniTimerWidget.jsx` migrados para tokens `--nx-*` nos 2 temas com contraste WCAG 2.2 AA | `E25` | `mermaidViewer.test.jsx` (`19/19`) + browser (`vanilla`/`roasted`) | ✅ Concluído |
| **RF-E25-08** | `i18n`: toasts/strings PT residuais (`BasicSettingsView.jsx:45,57`, `Notas.jsx:500`, `Flashcards.jsx:467` e afins) migrados para `i18n.js` com paridade `pt-BR`/`en-US`/`es-ES` | `E25` | `i18nParity.test.js` (`2/2`) | ✅ Concluído |
| **RNF-E25-01** | Qualidade: `mapa:check` 100%, `eslint --max-warnings 0` (`0/0`), Vitest completo verde (`≥ 543` testes), `vite build` (`index < 600 kB`), browser ao vivo desktop `1280×800` e mobile `390×844` em ambos os temas com `0` erros console/CSP | `E25` | `mapa:check` (`106`/`22`), `eslint` (`0/0`), `vitest` (`71/71` suítes / `574/574` testes pós-fix), `vite build` (`index` `379,66 kB`), browser (`0` erros) | ✅ Concluído |
| **RNF-E25-02** | Zero perda de dados: backups legados (JSON e cifrado AES-256-GCM) continuam restauráveis; migração exclusivamente aditiva | `E25` | `backupMergeE25.test.js` (`2/2`) + `securityE18.test.js` | ✅ Concluído |

## Fora de Escopo (Roadmap Futuro)
- **Portabilidade (`.md` em lote + import `.apkg`):** adiado para **`E26`** (`BUR-29`).
- **Sync incremental opt-in E2EE:** adiado para **`E27`** (`BUR-30`).
- **Refatoração total dos 72 estilos / 34 `rounded-[...]` restantes, modularização/plugins e mobile nativo:** adiado para **`v2.0`** (`BUR-31`).

## PENDENTES
- Nenhum `PENDENTE` bloqueante. Etapa `E25` concluída (`e25-fechada`).

---

# Discovery da Etapa E26 — Portabilidade Real: Exportação Vault `.md`/`.zip` & Importação `.apkg` (`BUR-29`)

- **Data:** 2026-12-30
- **Modo:** `/auto-process` (continuação aprovada pelo usuário para próximas etapas do roadmap)
- **Sequência:** abre após `e25.1-fechada` (`9f160c3`)

## Requisitos & Matriz de Rastreabilidade (E26)
| ID | Requisito | Etapa | Teste / Evidência | Status |
|---|---|---|---|---|
| **RF-E26-01** | Codec ZIP client-side zero-dependência (`zipCodec.js`): empacotamento `STORED` + descompactação `STORED`/`DEFLATE` (`DecompressionStream`), `CRC32` e limites anti-zip-bomb / path traversal | `E26` | `portabilityE26.test.js` (`5/5`) | ✅ Concluído |
| **RF-E26-02** | Exportação em lote do Vault para Markdown (`.md` em `.zip`, `markdownExport.js`): converte HTML TipTap para `.md` preservando `[[wikilinks]]`, frontmatter YAML e pastas sem colisão de nomes | `E26` | `portabilityE26.test.js` (`5/5`) | ✅ Concluído |
| **RF-E26-03** | Importação de baralhos Anki (`.apkg`, `ankiApkgImporter.js`): lê `collection.anki21`/`collection.anki2` via `sql.js`, mapeia baralhos/campos Basic & Cloze, sanitiza HTML e alerta sobre `.anki21b` não suportado | `E26` | `apkgImporterE26.test.jsx` (`4/4`) | ✅ Concluído |
| **RF-E26-04** | UI integrada em `DataBackupSettings.jsx` (botão Exportar Vault `.md`/`.zip`) e `ImporterModal.jsx` (seleção de `.apkg` na aba Flashcards) com paridade `i18n` nos 3 idiomas | `E26` | `apkgImporterE26.test.jsx` (`4/4`) + `i18nParity.test.js` (`2/2`) | ✅ Concluído |
| **RNF-E26-01** | Zero novas dependências npm; `mapa:check` 100%, `eslint --max-warnings 0`, Vitest completo verde e `vite build` (`index < 600 kB`) | `E26` | `mapa:check` (`109`/`22`), `eslint` (`0/0`), `vitest` (`11/11`), `vite build` (`381,87 kB`) | ✅ Concluído |

---

# Discovery da Etapa E27 — Sincronização Multi-Dispositivo Incremental Opt-In E2EE (`BUR-30`)

- **Data:** 2026-12-30
- **Modo:** `/auto-process`
- **Sequência:** abre somente após `e26-fechada`

## Requisitos & Matriz de Rastreabilidade (E27)
| ID | Requisito | Etapa | Teste / Evidência | Status |
|---|---|---|---|---|
| **RF-E27-01** | Motor `syncEngine.js`: gera e aplica envelopes cifrados `nexomente-sync-v1` (AES-256-GCM via `backupCrypto.js` + checksum `SHA-256` + merge SQLite via `backupMerge.js` + `copilotThreads`) | `E27` | `syncEngineE27.test.js` (`6/6`) | ✅ Concluído |
| **RF-E27-02** | Transporte 1 (*Arquivo Cifrado `nexomente-sync.json`*) + Transporte 2 (*Pasta Sincronizada* via `showDirectoryPicker` Web e IPC `sync:readFile`/`sync:writeFile` no Desktop confinado à pasta escolhida) | `E27` | `syncEngineE27.test.js` (`6/6`) + `preloadContract.test.js` | ✅ Concluído |
| **RF-E27-03** | Transporte 3 (*WebDAV opt-in*): exige `https://` remoto (`http://` apenas loopback), credencial protegida em `secureStorage`, push/pull de `nexomente-sync.json` | `E27` | `syncEngineE27.test.js` (`6/6`) | ✅ Concluído |
| **RF-E27-04** | Seção **"Sincronização E2EE"** (`SyncSettings.jsx`) no slot `ADVANCED_SECTIONS` com paridade `i18n` (`pt-BR`/`en-US`/`es-ES`), sem salvar senha E2EE em texto claro | `E27` | `syncSettingsE27.test.jsx` (`3/3`) + `i18nParity.test.js` (`2/2`) + browser | ✅ Concluído |
| **RNF-E27-01** | `mapa:check` 100%, `eslint --max-warnings 0`, Vitest completo verde, `vite build` (`index < 600 kB`) e browser ao vivo sem erros console/CSP | `E27` | `mapa:check` (`112`/`24`), `eslint` (`0/0`), `vitest` (`75/75` / `593/593`), `vite build` (`387,61 kB`), browser (`0` erros) | ✅ Concluído |
