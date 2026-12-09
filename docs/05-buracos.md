# Registro de Buracos & Dívidas Técnicas — NexoMente

> Todos os achados da Auditoria 360° (`AUD-01`..`AUD-23`) e dívidas não-bloqueantes adiadas entre etapas.

| ID | Origem | Descrição | Dono | Etapa-Alvo | Status |
|---|---|---|---|---|---|
| `BUR-01` | `AUD-01` | `DatabaseAdapter` verificava `window.electronAPI?.db` ausente no preload; implementar ponte de arquivo `vault:load`/`vault:save`/`vault:purge` no desktop | Agente PDCA | `E11` | ✅ Resolvido (E11) |
| `BUR-02` | `AUD-02` | Streaming IPC de IA local (`embeddedService.js`) usava `window.electronAPI.on` ausente no preload | Agente PDCA | `E11` | ✅ Resolvido (E11) |
| `BUR-03` | `AUD-03` | Divergência entre `sm2.js` (legado nativo) e `ankiSrsEngine.js` (renderer) — testar paridade/documentar na E11 e remover `sm2.js` legado na E13 | Agente PDCA | `E11`/`E13` | ✅ Paridade resolvida (E11); remoção física do shim na E13 |
| `BUR-04` | `AUD-04` | Fallback e backup/restore em Base64 no `localStorage` com risco de `QuotaExceededError` (>5MB) | Agente PDCA | `E11` | ✅ Resolvido (E11) |
| `BUR-05` | `AUD-14` | Working tree pendente da Kora (`Sidebar.jsx`, `BasicSettingsView.jsx`, `KoraProfileModal.jsx`) fora de tag fechada | Agente PDCA | `E10.1` | ✅ Fechado (`e10.1-fechada`) |
| `BUR-06` | `AUD-05` | Electron sem `sandbox: true`, `setWindowOpenHandler` e guarda `will-navigate` | Agente PDCA | `E12` | ✅ Resolvido (E12) |
| `BUR-07` | `AUD-06` | CSP com `unpkg.com`, Google Fonts e falta de `https:` em `connect-src`; avaliar remoção de `'unsafe-eval'` | Agente PDCA | `E12` | ✅ Resolvido (E12) |
| `BUR-08` | `AUD-07` | API keys (`nexomente_ai_http_api_key`, `nexomente_gemini_key`) em texto puro no `localStorage` | Agente PDCA | `E12` | ✅ Resolvido (E12) |
| `BUR-09` | `AUD-08` | `config:set/get` e `app:getPath` sem allowlist nem validação de tamanho/tipo | Agente PDCA | `E12` | ✅ Resolvido (E12) |
| `BUR-10` | `AUD-09` | Caminho padrão relativo em `nexomente_embedded_path` e falta de confinamento de diretórios em `resolveEmbeddedModelPath` | Agente PDCA | `E12` | ✅ Resolvido (E12) |
| `BUR-11` | `AUD-10` | Ofensiva duplicada no corpo do `Dashboard.jsx` vs `Header.jsx` (violação Diretriz 1) | Agente PDCA | `E12` | ✅ Resolvido (E12) |
| `BUR-12` | `AUD-11` | Atalhos globais `Ctrl+3/5/7/9` apontando para rotas legadas e `ShortcutsReference.jsx` desatualizado | Agente PDCA | `E12` | ✅ Resolvido (E12) |
| `BUR-13` | `AUD-12` | Textos hardcoded sem `useTranslation()` em shell e telas principais (demais telas secundárias ficam registradas para etapa futura pós-E13) | Agente PDCA | `E12` | ✅ Resolvido escopo D-05C (E12); telas secundárias → `BUR-24` |
| `BUR-14` | `AUD-13` | Fallback de nome de usuário hardcoded `'Bruno'` em `Header.jsx` | Agente PDCA | `E12` | ✅ Resolvido (E12) |
| `BUR-15` | `AUD-15` | Páginas legadas órfãs (`AIChat`, `Study`, `Gerador`, `Statistics`, etc.) e entradas obsoletas no mapa | Agente PDCA | `E13` | ✅ Resolvido (E13) |
| `BUR-16` | `AUD-16` | Hooks/workers/serviços órfãos (`useWhisper`, `whisper.worker`, `useSpeechRecognition`, `GeneralSettings`, `syncService`) | Agente PDCA | `E13` | ✅ Resolvido (E13; `turboQuant` mantido por uso ativo) |
| `BUR-17` | `AUD-17` | Dois `eventBus.js` e `pluginManager.js` desconectado | Agente PDCA | `E13` | ✅ Resolvido (E13) |
| `BUR-18` | `AUD-18` | `useKeyboardShortcuts.jsx` órfão importando `react-router-dom` | Agente PDCA | `E13` | ✅ Resolvido (E13) |
| `BUR-19` | `AUD-19` | `prop-types` implícito (usado em 45 arquivos sem estar em `dependencies`) + deps mortas (`react-router-dom`, `chokidar`, `@xenova/transformers`, `better-sqlite3`) | Agente PDCA | `E13` | ✅ Resolvido (E13) |
| `BUR-20` | `AUD-20` | Import misto estático+dinâmico de `useDBStore.js` e otimização de chunks (`index` < 600 kB) | Agente PDCA | `E13`/`E15` | ✅ Resolvido (E13: import unificado; E15: chunk `index` reduzido para `335,89 kB` < `600 kB` com `manualChunks` + lazy `AICopilotDrawer`/`LevelUpOverlay`) |
| `BUR-21` | `AUD-21` | 145 warnings ESLint (`no-console`) — criar logger central e reduzir para < 20 | Agente PDCA | `E13` | ✅ Resolvido (E13: 13 warnings → E15: 0 warnings em `app/src/` e `electron/`) |
| `BUR-22` | `AUD-22` | `docs/ARCHITECTURE.md` defasado | Agente PDCA | `E13` | ✅ Resolvido (E13) |
| `BUR-23` | `AUD-23` | Avisos `act(...)` em `settingsFocusMode.test.jsx` e suíte | Agente PDCA | `E13`/`E15` | ✅ Resolvido (E15: `0` avisos `not wrapped in act` em `55/55` arquivos / `504/504` testes; `cleanup()` antes de reset de stores) |
| `BUR-24` | `AUD-12` | Migrar textos residuais de subcomponentes secundários (`NotaLista`, `PoemaRecitacao`, `Gerador*`, modais) para `i18n.js` (fora do escopo D-05C) | Agente PDCA | `E15` | ✅ Resolvido (E15: `851` chaves/idioma em `pt-BR`/`en-US`/`es-ES` com paridade 100%, 23+ subcomponentes migrados e validação ao vivo no browser) |
| `BUR-25` | `Release v1.1.0 (npm audit --omit=dev)` | 16 vulnerabilidades SCA em dependências de produção (4 críticas, 7 altas, 3 moderadas, 2 baixas: `@simple-git/argv-parser` via `node-llama-cpp`, `cross-spawn`, `tar`, `dompurify`, `prosemirror-view`, `markdown-it`, `linkify-it`, `nanoid`, `ws`, `@tiptap/core` — maioria corrigível com `npm audit fix`; `katex` exige upgrade breaking `0.19.1`; `uuid` via `vosk-browser` sem fix upstream) | Agente PDCA | `E16` | ✅ Resolvido (E16: `16 → 5`, `0` críticas, patches não-breaking aplicados + gate CI `SCA Audit (Prod Critical)`; residuais upstream migrados para `BUR-26`) |
| `BUR-26` | `E16 (ADR-0012 / npm audit --omit=dev)` | 5 vulnerabilidades residuais sem fix não-breaking upstream: `1` high em `tar@7.5.24` (build-tooling via `cmake-js`/`electron-builder`, requer major `8.0.2+`), `2` moderate em `vosk-browser → uuid@9.0.0` (sem patch upstream; `v3/v5/v6` com buffer externo não utilizado) e `2` low em `@tiptap/extension-mathematics → katex@0.16.47` (requer `katex@0.19.1` breaking + coordenação com TipTap v3; `trust` restrito) | Agente PDCA | Pós-E16 (Upgrade TipTap v3 / STT) | Monitorado (controles compensatórios em `docs/threat-model.md` + gate CI) |
| `BUR-27` | `Auditoria Master (SEC-03)` | Runtime `electron@41.3.0` (`16` advisories), `vite@8.0.10`, `electron-builder@26.8.1` e transitivas dev (`shell-quote`, `undici`, `zod`, `extract-zip`, `@xmldom/xmldom`) ocultados do gate `--omit=dev` no CI; exige upgrade major coordenado + teste de binário nativo/GGUF | Agente PDCA | `E18` | Aberto (agendado para onda dedicada `E18`) |
| `BUR-28` | `Auditoria Master (SEC-12 / SEC-13)` | Ativar Electron Fuses (`@electron/fuses`: `RunAsNode=false`, `EnableNodeCliInspectArguments=false`, `OnlyLoadAppFromAsar=true`), avaliar criptografia opt-in de backup e migrar `hardwareDetector.js` para `execFileSync` | Agente PDCA | `E18` | Aberto (agendado para onda `E18`) |
