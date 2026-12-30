# Meta do Ciclo 10 (PDCA) — Configurações Básicas & Modo Foco Avançado

## Metas Mensuráveis
1. **Visão Básica Limpa:** 100% dos controles técnicos ocultos por padrão em `Settings.jsx`, restando apenas Perfil, Aparência, Idioma, Lembretes e o gatilho `"Avançado"`.
2. **Imersão Total sem Abas:** 100% do shell global (`Sidebar`, `Header`, `BottomNav`, `AICopilotDrawer`) removido do DOM enquanto `advancedSettingsOpen === true`, com único retorno visual pela seta `←` no canto superior esquerdo.
3. **Zero Regressão Funcional:** Todas as 9 asserções empíricas de configuração de IA (`settingsEmpirical.test.jsx`) + FSRS + Backup/Reset mantidas 100% funcionais dentro do modo Avançado.
4. **Qualidade:** `npm run mapa:check` 100% íntegro, 0 erros no ESLint, `vite build` verde e 100% dos testes Vitest passando.

---

# Meta da Etapa E11 (PDCA) — Correções P0 de Persistência, Backup/Restore e Streaming Desktop

## Metas Mensuráveis
1. **Persistência Real em Arquivo no Desktop (`AUD-01`, `ADR-0008`):** 100% das gravações no Electron persistidas em `nexomente-vault.sqlite` via `vault:load`/`vault:save`/`vault:purge` com escrita atômica e rotação `.bak1..3`.
2. **Backup/Restore Seguro ≥ 10 MB (`AUD-04`):** Exportação lê bytes do engine ativo (`getDB().export()`) e restauração valida cabeçalho `"SQLite format 3"` sem depender de `localStorage`, passando em teste com payload ≥ 10 MB e zero `QuotaExceededError`.
3. **Streaming Token-a-Token no Desktop (`AUD-02`):** `electron/preload.js` expõe `on(channel, cb)` restrito por allowlist (`ai:stream:*`) com cleanup funcional, validado em teste de contrato IPC cobrindo 100% das chamadas `window.electronAPI.*` de `app/src/`.
4. **Paridade SRS Documentada (`AUD-03`):** Teste automatizado valida `ankiSrsEngine` como fonte canônica do renderer e documenta remoção de `sm2.js` legado na `E13`.
5. **Qualidade:** `npm run mapa:check` 100% íntegro, `eslint --quiet` com 0 erros, `vite build` verde e 100% dos testes Vitest passando.

---

# Meta da Etapa E14 (PDCA) — Tratamento Global de Erros, Histórico Persistente e Exportação

## Metas Mensuráveis
1. **Rastreabilidade de Ponta a Ponta (`RF-E14-01`, `RF-E14-02`, `RF-E14-03`):** 100% das exceções não capturadas, rejeições de promise, falhas de renderização (`ErrorBoundary`), logs `warn`/`error` e falhas críticas de DB/IA/Parser/IPC registrados em formato estruturado com causa, consequência, módulo, breadcrumbs (≤ 15) e contexto de ambiente.
2. **Persistência Resiliente Independente do SQLite (`RF-E14-04`):** Ring-buffer de até `500` registros / `30 dias` funcional no Web (`localStorage` com proteção de cota) e no Desktop (`errors.jsonl` + rotação `.bak.jsonl`), sobrevivendo inclusive a falhas de abertura do banco principal.
3. **Investigação & Exportação em 1 Clique (`RF-E14-05`, `RF-E14-06`):** Seção dedicada em `Configurações → Avançado` com filtros, busca, exportação JSON (`schemaVersion: 1.0.0`), exportação Markdown (`.md`), cópia imediata, badge discreto de erros e toasts deduplicados (cooldown `15s`).
4. **Privacidade & Qualidade (`RNF-E14-01`, `RNF-E14-02`):** 100% de redação de chaves/tokens/caminhos de usuário testada, paridade nos 3 idiomas, `mapa:check` 100%, `eslint --quiet` 0 erros, `vite build` verde, Vitest verde e validação visual ao vivo em `1280×800` e `862×746`.

---

# Meta da Etapa E16 (PDCA) — Hardening SCA & Cadeia de Suprimentos (`BUR-25`)

## Metas Mensuráveis
1. **Redução Efetiva de Vulnerabilidades (`RF-E16-01`):** Eliminar 100% das vulnerabilidades corrigíveis sem breaking change em `npm audit --omit=dev` (atualizando `@tiptap/core`, `dompurify`, `prosemirror-view`, `markdown-it`, `linkify-it`, `cross-spawn`, `ws`, `nanoid`, `node-llama-cpp`/`simple-git`, `tar`, `katex@0.16.x`), reduzindo de `16` (`4` críticas, `7` altas, `3` moderadas, `2` baixas) ao mínimo residual sem patch upstream.
2. **Gate Contínuo no CI (`RF-E16-02`):** `.github/workflows/ci.yml` executa auditoria SCA automatizada (`npm audit --omit=dev`) alinhada ao nível sem falsos positivos breaking.
3. **Rastreabilidade de Riscos Residuais (`RF-E16-03`):** `ADR-0012`, `docs/threat-model.md` (STRIDE) e `docs/05-buracos.md` documentam 100% dos riscos residuais upstream e controles compensatórios.
4. **Zero Regressão Funcional & Visual (`RNF-E16-01`):** `npm run mapa:check` 100%, `eslint --max-warnings 0` 0 erros/warnings, `node --check` em `electron/`, `9/9` suítes críticas Vitest verdes, `vite build` com chunk `index < 600 kB` e validação ao vivo em `http://localhost:5174/` (Dashboard, Notas, Copiloto, Dojo) com `0` erros de console/CSP.

---

# Meta da Etapa E17 (PDCA) — Hardening de Segurança Pós-Auditoria Master (`SEC-01`, `SEC-02`, `SEC-04..SEC-11`)

## Metas Mensuráveis
1. **Fechamento Integral dos 10 Achados Cirúrgicos (`RF-E17-01..05`):** 100% das 10 vulnerabilidades no escopo (`SEC-01`, `SEC-02`, `SEC-04`, `SEC-05`, `SEC-06`, `SEC-07`, `SEC-08`, `SEC-09`, `SEC-10`, `SEC-11`) mitigadas no código com testes automatizados de regressão em `app/src/test/securityE17.test.js`.
2. **Contrato IPC & Mapa 100% Íntegro (`RNF-E17-01`):** `21` canais IPC sincronizados entre `electron/ipc/*`, `electron/preload.js`, `docs/MAPA.md` e `docs/mapa.json` (`npm run mapa:check` = `exit code 0`).
3. **Qualidade & Regressão Zero (`RNF-E17-01`):** `eslint --max-warnings 0` (`0/0`), `node --check` em todos os módulos `electron/`, suíte Vitest `node` integral verde (incluindo `securityE17.test.js` e `preloadContract.test.js`), `vite build` com `index < 600 kB` e validação ao vivo no navegador (`Dashboard`, `Notas`, `Copiloto`, `Dojo`, `Configurações`) com `0` erros de console/CSP/rede.
4. **Rastreabilidade de Onda Futura (`E18`):** `SEC-03` (upgrade Electron/Vite/SCA dev) e `SEC-12` (Electron Fuses / criptografia opt-in de backups) registrados em `docs/05-buracos.md` (`BUR-27`, `BUR-28`).

---

# Meta da Etapa E18 (PDCA) — Hardening de Runtime Electron/Vite, Fuses & Backup Cifrado (`BUR-27` / `BUR-28`)

## Metas Mensuráveis
1. **Zero CVEs High/Critical no Runtime Electron e Vite (`RF-E18-01`, `RF-E18-02`):** `npm audit --json` reporta `0` vulnerabilidades `high`/`critical` para `electron`, `vite`, `electron-builder`, `shell-quote`, `undici`, `zod` e `@xmldom/xmldom`; gate automatizado no CI bloqueia regressões futuras.
2. **Hardening de Binário Desktop & Subprocessos (`RF-E18-03`, `RF-E18-05`):** `scripts/afterPack-fuses.js` configurado no `electron-builder` com os 4 fuses críticos; `hardwareDetector.js` 100% livre de `execSync`.
3. **Backup Cifrado Opt-In + Paridade i18n (`RF-E18-04`):** Exportação/restauração com senha (`AES-256-GCM` + `PBKDF2` `250.000` iterações) funcional e testada com senha correta, senha errada e JSON legado; paridade `100%` nos 3 idiomas (`pt-BR`/`en-US`/`es-ES`).
4. **Qualidade & Regressão Zero (`RNF-E18-01`):** `mapa:check` 100%, `eslint --max-warnings 0`, `node --check`, suítes Vitest (`securityE18.test.js` + regressão) verdes, `vite build` `< 600 kB` e validação ao vivo no browser (`0` erros console/CSP/rede).

---

# Meta da Etapa E19 (PDCA) — Copiloto IA: Threads Persistentes, Exportação, `[[WikiLinks]]`/`@nota`, Compactação & TipTap

## Metas Mensuráveis
1. **Continuidade de Sessões (`RF-E19-01`, `RF-E19-06`):** Threads persistidas em `nexomente_copilot_threads_v1` (até `50` threads), restauradas automaticamente ao reabrir o app, pesquisáveis dentro do `AICopilotDrawer` e incluídas no Backup JSON/Cifrado.
2. **Integração Bidirecional com o Vault (`RF-E19-02`, `RF-E19-03`, `RF-E19-05`):** Exportação de conversa completa em 1 clique, `[[WikiLinks]]` clicáveis nas respostas (mantendo o Drawer aberto), menção `@nota` no input e inserção direta no cursor ativo do TipTap (com fallback seguro).
3. **Eficiência no Motor Local (`RF-E19-04`):** `compactMessagesForContext` mantém histórico completo na UI e limita o envio ao modelo aos últimos `6` turnos + resumo determinístico dos turnos anteriores.
4. **Qualidade & Regressão Zero (`RNF-E19-01`):** `mapa:check` 100%, `eslint --max-warnings 0`, `copilotE19.test.js` + regressão + `i18nParity.test.js` verdes, `vite build` `< 600 kB` e browser ao vivo com `0` erros.


---

# Meta da Etapa E22 (PDCA) — Animação de Resposta no Chat & Sistema de Tour Guiado

## Metas Mensuráveis
1. **Fluidez Visual na Reprodução de Respostas (`RF-E22-01`, `RF-E22-02`):** Novas respostas do assistente no `AICopilotDrawer` exibem animação typewriter adaptativa a ~60fps sem quebrar `[[WikiLinks]]` ou fórmulas KaTeX, com botão "Mostrar tudo" para pular e toggle persistente em Configurações + respeito a `prefers-reduced-motion`.
2. **Onboarding Breve + Tour Completo (`RF-E22-03`, `RF-E22-04`, `RF-E22-05`):** Usuários de 1º acesso recebem um Tour Breve em 6 passos com spotlight real (fácil de pular e salvo em `nexomente_tour_v1_status`); em Configurações Básicas há um card dedicado permitindo rever o Tour Breve ou iniciar o Tour Completo (11 passos por todas as abas e ferramentas).
3. **Acessibilidade, Anti-Sobreposição e i18n (`RF-E22-06`):** `computeTooltipPosition` garante zero colisão geométrica com o alvo destacado (com fallback centralizado), contraste WCAG 2.2 AA nos temas `vanilla`/`roasted` e 100% de paridade nos 3 idiomas (`pt-BR`, `en-US`, `es-ES`).
4. **Qualidade & Regressão Zero (`RNF-E22-01`):** `mapa:check` 100%, `eslint --max-warnings 0` (`0/0`), suítes Vitest (`tourAndChatAnimationE22.test.js`, `i18nParity.test.js`, `copilotE19.test.js`, `useUIStore.test.js`, `settingsFocusMode.test.jsx`) verdes e validação visual ao vivo sem erros de console/CSP.

## Contrato da Etapa E22
- **Entrada (`e21-fechada`):** App desktop/web estável com `AICopilotDrawer` (`E19`), `BasicSettingsView` (`E10.1`) e `useUIStore` (`nexomente_onboarding_done`).
- **Saída (`e22-fechada`):** Motor desacoplado `useAnimatedStreamText` + `AnimatedCopilotText`, dados/geometria em `tourSteps.js`, overlay lazy `AppTourOverlay`, âncoras `data-tour`, card em `BasicSettingsView`, traduções 100% pareadas e testes automatizados + visuais passando.


---

# Meta da Etapa E23 (PDCA) — Blindagem Definitiva do Cytoscape & Higiene Diagnóstica Dev HMR

## Metas Mensuráveis
1. **Zero Exceções `reading 'notify'` no Desmonte Rápido do Grafo (`RF-E23-01`):** Mesmo desmontando `Graph.jsx` em `< 50ms` após montar o motor Clássico (Cytoscape) ou invocando `cy.endBatch()` em frame residual pós-`safeDestroyCy`, nenhuma exceção é lançada.
2. **Zero Flood de HMR no Histórico Diagnóstico (`RF-E23-02`):** Reconexões de WebSocket do `/@vite/client` em ambiente dev são descartadas por `isTransientViteHmrNoise`, enquanto erros reais com qualquer mensagem fora de `/@vite/client` continuam 100% capturados.
3. **Qualidade & CI 100% Verde (`RNF-E23-01`):** `mapa:check` (`96`/`22`), `eslint` (`0/0`), todas as `63` suítes Vitest verdes, `vite build` limpo e workflow GitHub Actions `passing` na release `v1.3.2`.

---

# Meta da Etapa E24 (PDCA) — Padrões shadcn.io Nativos (Dashboard & Copiloto, `ADR-0020`)

## Metas Mensuráveis
1. **Dashboard Analítico Nativo:** `ActivityHeatmap.jsx` com tokens `nx-*`, tooltip e sincronização legenda↔células + `GoalRingsCard.jsx` SVG com centro dinâmico (`dashboardMetrics.js`).
2. **Copiloto com Contexto, Raciocínio e Fontes:** `AIMemoryIndicator.jsx` com breakdown de tokens (`>= 80%` alerta), `CopilotReasoning.jsx` (`open ?? running`), `CopilotSources.jsx` clicável para abrir nota no TipTap e proteção IME no compositor (`copilotInsights.js`, `copilotThreads.js`).
3. **Zero Dependências Novas & Qualidade:** paridade `i18n` nos 3 idiomas, `mapa:check` 100%, `eslint --max-warnings 0`, suítes `dashboardShadcnE24` + `copilotShadcnE24` verdes e rollback `git revert --no-commit e23-fechada..e24-fechada`.

---

# Meta da Etapa E25 (PDCA) — Confiança, UX & Onboarding (pós-MiroFish)

## Metas Mensuráveis
1. **Lembretes Reais + Agenda `.ics` (`RF-E25-01`):** 100% livre do comportamento placebo de `nexomente_notif_study`; disparo real via `Notification API` com horário configurável + download `.ics` (RFC 5545 sanitizado).
2. **1º Acesso Acolhedor (`RF-E25-02`):** Vault vazio exibe card de boas-vindas (*"Carregar 20 Filósofos"* / *"Começar do zero"*); Tour Breve dispara somente após a escolha.
3. **IA Híbrida Guiada (`RF-E25-03`):** Default por ambiente (`http` Web SPA / `embedded` Electron com aviso de modelo ausente) + card `AIOnboardingCard` no Copiloto + diagnóstico de porta/CORS em `AIProviderSettings`.
4. **Backup Não-Destrutivo (`RF-E25-04`, `RNF-E25-02`):** Modo **Mesclar** como padrão (preserva mais recentes por `atualizado_em`/`updated_at` e `copilotThreads`) + **Substituir tudo** com snapshot automático prévio; compatível com backups JSON e cifrados AES-256-GCM.
5. **Ergonomia Mobile & Toggles Opt-In (`RF-E25-05`, `RF-E25-06`):** `BottomNav` com 5 abas (`≥ 11px`) + menu (`Dojo`/`Config`), `Sidebar` adaptada a touch e toggles `showDojo`/`showKora` (ativos por padrão).
6. **Tema Claro & `i18n` (`RF-E25-07`, `RF-E25-08`):** `MermaidViewer` e `MiniTimerWidget` em tokens `--nx-*` nos 2 temas (WCAG 2.2 AA) e 100% dos toasts/strings PT residuais migrados para `i18n.js` (`pt-BR`/`en-US`/`es-ES`).
7. **Qualidade & Regressão Zero (`RNF-E25-01`):** `mapa:check` 100%, `eslint --max-warnings 0` (`0/0`), Vitest completo verde, `vite build` (`index < 600 kB`) e browser ao vivo `1280×800` + `390×844` nos 2 temas com `0` erros de console/CSP.

## Contrato da Etapa E25
- **Entrada (`e24-fechada`):** App com Dashboard/Copiloto `E24`, `philosophySeed.js`, `DataBackupSettings.jsx`, `BasicSettingsView.jsx`, `BottomNav.jsx`, `Sidebar.jsx`, `MermaidViewer.jsx` e `MiniTimerWidget.jsx`.
- **Saída (`e25-fechada`):** `studyReminders.js`, `backupMerge.js`, `aiDiagnostics.js`, `AIOnboardingCard.jsx`, testes `*E25.test.*`, `docs/adr/0021-confianca-ux-onboarding-e25.md`, `docs/MAPA.md`/`docs/mapa.json` atualizados e tag `e25-fechada`.

---

# Meta da Etapa E26 (PDCA) — Portabilidade Real (`.md`/`.zip` & `.apkg`, `BUR-29`)

## Metas Mensuráveis
1. **Exportação do Vault para Markdown (`RF-E26-01`, `RF-E26-02`):** 100% das notas ativas exportáveis em `.zip` com frontmatter YAML e `[[wikilinks]]` preservados, sem dependências npm externas e sem path traversal.
2. **Importação de Decks Anki (`RF-E26-03`, `RF-E26-04`):** arquivos `.apkg` (`collection.anki21`/`collection.anki2`) lidos com `sql.js`, sanitizados contra XSS e importados na aba Flashcards de `ImporterModal`.
3. **Qualidade (`RNF-E26-01`):** `mapa:check` 100%, `eslint --max-warnings 0`, Vitest completo verde e `vite build` (`index < 600 kB`).

## Contrato da Etapa E26
- **Entrada (`e25.1-fechada`):** `DataBackupSettings.jsx`, `ImporterModal.jsx`, `sql.js`, `DOMPurify`.
- **Saída (`e26-fechada`):** `zipCodec.js`, `markdownExport.js`, `ankiApkgImporter.js`, testes `portabilityE26.test.js` + `apkgImporterE26.test.js`, `ADR-0022` e tag `e26-fechada`.

---

# Meta da Etapa E27 (PDCA) — Sync Multi-Dispositivo Incremental Opt-In E2EE (`BUR-30`)

## Metas Mensuráveis
1. **Envelope E2EE com Integridade (`RF-E27-01`):** criptografia `AES-256-GCM` (`backupCrypto.js`) + checksum `SHA-256` + merge SQLite não-destrutivo (`backupMerge.js`) preservando `copilotThreads`.
2. **3 Transportes *User-Owned* (`RF-E27-02`, `RF-E27-03`):** arquivo `.nxmsync.json`, pasta sincronizada (Web + IPC Desktop confinado) e WebDAV (`https://` remoto, credencial em `secureStorage`).
3. **UI Integrada & Qualidade (`RF-E27-04`, `RNF-E27-01`):** `SyncSettings.jsx` no slot `ADVANCED_SECTIONS`, `mapa:check` 100%, `eslint --max-warnings 0`, Vitest completo verde, `vite build` (`index < 600 kB`) e browser ao vivo sem erros.

## Contrato da Etapa E27
- **Entrada (`e26-fechada`):** `backupCrypto.js`, `backupMerge.js`, `secureStorage.js`, `AdvancedSettingsFocusView.jsx`, `electron/ipc/*`.
- **Saída (`e27-fechada`):** `syncEngine.js`, `syncHandlers.js`, `SyncSettings.jsx`, testes `syncEngineE27.test.js` + `syncSettingsE27.test.jsx`, `ADR-0023` e tag `e27-fechada`.
