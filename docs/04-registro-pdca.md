# Registro PDCA — NexoMente

## Ativação do Modo Autônomo (`/auto-process`)
- **Data/Hora de ativação:** 2026-12-04T22:25:32-03:00
- **Etapa inicial:** `E10.1` (fechamento da working tree Kora) → `E11` (P0) → `E12` (P1) → `E13` (P2)
- **Baseline:** `master` (`v1.1.0`, tag anterior `e10-fechada`)

## Decisões Registradas (`/discover` + opções ⭐ recomendadas)
- **D-01 (Ajustada por inviabilidade técnica da escrita síncrona via IPC):** Como todos os repositórios (`app/src/lib/db/repositories/*` e `useDBStore.js`) operam de forma síncrona sobre `sql.js`, manteremos `sql.js` como motor ativo no renderer e implementaremos persistência real em arquivo no desktop (`nexomente-vault.sqlite` em `app.getPath('userData')`) via IPC (`vault:load`, `vault:save`, `vault:purge`), com escrita atômica (`.tmp` + rename), rotação de 3 backups `.bak1..3` e migração aditiva automática (IDB/localStorage → arquivo na 1ª execução desktop sem apagar a origem). O código legado `better-sqlite3` (`electron/db/*`, `electron/ipc/db/*`, canais `db-*`) é documentado na `E11` e removido na `E13` (sem apagar arquivos `.db` do usuário em disco).
- **D-02 (⭐A):** Remover páginas legadas (`AIChat`, `Study`, `Gerador`, `Statistics`) e módulos órfãos na `E13` após criar tag de segurança `pre-e13-limpeza`.
- **D-03 (⭐A):** Endurecer CSP no Electron removendo `https://unpkg.com`, Google Fonts e adicionando `https:` em `connect-src` para provedores de nuvem; testar remoção de `'unsafe-eval'` (se Vosk/Mermaid dependerem, manter e registrar em `docs/05-buracos.md`).
- **D-04 (⭐A):** Ofensiva com fonte única exclusivamente na Topbar (`Header.jsx`), removendo duplicação no corpo de `Dashboard.jsx`.
- **D-05 (⭐C):** Migrar shell e telas principais (`App`, `Header`, `BottomNav`, `FlashcardViewer`, `Flashcards`, `BasicSettingsView`, `AdvancedSettingsFocusView`, `KoraProfileModal`) para chaves i18n (`pt-BR`, `en-US`, `es-ES`) com teste de paridade; restante registrado em `docs/05-buracos.md`.
- **D-06 (⭐A):** Fechar a working tree da Kora como etapa `E10.1` com tag `e10.1-fechada` antes de abrir a `E11`.

## Histórico de Execução
| Etapa | Fase | Data | Status | Evidência / Tag |
|---|---|---|---|---|
| `E10.1` | Build/Check/Act | 2026-12-04 | ✅ Concluída | `e10.1-fechada` (Kora Sidebar Modal + docs PDCA) |
| `E11` | P → D → C → A | 2026-12-04 | ✅ Concluída | `e11-fechada` (relatório: `docs/retro/etapa-11.md`) |
| `E12` | P → D → C → A | 2026-12-05 | ✅ Concluída | `e12-fechada` (relatório: `docs/retro/etapa-12.md`) |
| `E13` | P → D → C → A | 2026-12-05 | ✅ Concluída | `e13-fechada` (relatório: `docs/retro/etapa-13.md`) |
| `E14` | P → D → C → A | 2026-12-05 | ✅ Concluída | `e14-fechada` (relatório: `docs/retro/etapa-14.md`) |
| `E15` | P → D → C → A | 2026-12-06 | ✅ Concluída | `e15-fechada` (relatório: `docs/retro/etapa-15.md`) |
| `Release v1.1.0` | `/release` (Pós-Release) | 2026-12-07 | ✅ Publicada (CI passing; script NSIS pronto) | Tag remota `v1.1.0` (`79dec10`), `CI - passing`, `scripts/build-release-win.ps1` e `docs/release-v1.1.0.md` |
| `E16.1` | P → D → C → A | 2026-12-08 | ✅ Concluída | `e16.1-fechada` (`fc784df`; relatório: `docs/retro/etapa-16.1-fluidez-60fps.md`) |
| `E16` | P → D → C → A | 2026-12-08 | ✅ Concluída | `e16-fechada` (Hardening SCA `BUR-25`, `ADR-0012`, gate CI; relatório: `docs/retro/etapa-16.md`) |
| `Release v1.1.1` | `/release` (Pós-Release) | 2026-12-09 | ✅ Publicada (`CI - passing`) | Tag remota `v1.1.1` (`08427d6`), tags `e16.1-fechada`/`e16-fechada`, GitHub Actions run `#48401322559` 100% verde (`docs/release-v1.1.1.md`) |
| `E17` | P → D → C → A (`/auto-process`) | 2026-12-09 | ✅ Concluída | `e17-fechada` (10 achados da Auditoria Master fechados: `SEC-01`, `SEC-02`, `SEC-04..SEC-11`, `ADR-0013`; relatório: `docs/retro/etapa-17.md`) |
| `E17.1` | P → D → C → A (`/auto-process`) | 2026-12-12 | ✅ Concluída | `bd9a1e3` + sincronização do Mapa (`cyLifecycle.js`, teste `cytoscapeLifecycleE17.test.js`), incorporado à tag local `v1.1.2` |
| `Release v1.1.2` | `/release` (Publicada) | 2026-12-12 | ✅ Publicada (`CI - passing`) | Tag remota `v1.1.2` (`614eedb`), tag `e17-fechada`, GitHub Actions run `#49041898864` e Dependabot verde (`docs/release-v1.1.2.md`) |
| `E18` | `/auto-process` (`P → D → C → A`) | 2026-12-13 | ✅ Concluída | `e18-fechada` — Upgrade `electron@45.7.0` / `vite@8.4.2` / `electron-builder@26.18.1`, gate SCA no CI, Electron Fuses (`afterPack-fuses.js`), backup cifrado opt-in (`backupCrypto.js`, AES-256-GCM + PBKDF2) e `execFileSync` em `hardwareDetector.js` (`BUR-27`, `BUR-28`, `ADR-0014`). `/check`: `mapa:check` 100%, `eslint` 0/0, `node --check` 17/17, Vitest (`securityE18` 4/4 + regressão 29/29), `vite build` (`323K`), browser ao vivo 0 erros |
| `E19` | `/auto-process` (`P → D → C → A`) | 2026-12-13 | ✅ Concluída | `e19-fechada` — Copiloto IA: threads persistentes (`copilotThreads.js`), exportar conversa como nota, `[[WikiLinks]]` clicáveis, `@nota`, compactação de contexto (`6` turnos + resumo), inserção no cursor TipTap e backup (`ADR-0015`). `/check`: `mapa:check` 100% (`94` arquivos), `eslint` 0/0, Vitest (`5` suítes / `25` testes), `vite build` (`331.84 kB`), browser ao vivo 0 erros |
| `E20` | `/auto-process` (`P → D → C → A`) | 2026-12-13 | ✅ Concluída | `e20-fechada` — Instalador NSIS leve `< 2 GB`: removido `.gguf` (`3,4 GB`) de `build.extraResources` (`package.json`, `ADR-0016`), ajustado `scripts/build-release-win.ps1` (sem `.gguf` obrigatório, `4 GB` livres, filtro `$PkgVersion` e validação `10 MB < Setup < 2 GB`) e criado `packagingContract.test.js`. `/check`: `mapa:check` (`94`/`21`), `eslint` 0/0, Vitest (`2/2` suítes / `10/10` testes) |
| `Release v1.2.1` | `/release` (Pré-voo) | 2026-12-13 | ✅ Publicada (`e20-fechada`) | Bump SemVer `1.2.1`, tag `v1.2.1`, `docs/release-v1.2.1.md` (instalador NSIS `791,3 MB` gerado e validado no Windows) |
| `E21` | `/auto-process` (`P → D → C → A`) | 2026-12-13 | ✅ Concluída | `e21-fechada` — Limpeza de lixo em `dist-electron/` (`9,1 GB -> 793 MB`) + correção dos 3 achados de boot da `v1.2.1`: `vault:loadWasm` IPC + `resolveSqlWasmUrl` + `dbPromise.catch` (`ADR-0017`), warmup GGUF condicional em `aiHandlers.js`, `HardwareDetector` assíncrono (`nvidia-smi` 3s → `powershell.exe` 15s oculto) e CSP `127.0.0.1:1234/11434`. `/check`: `mapa:check` (`94`/`22`), `eslint` 0/0, `node --check` ok, Vitest (`4/4` suítes / `19/19` testes) |
| `Release v1.2.2` | `/release` (Pré-voo) | 2026-12-13 | ⏳ Aguardando build Windows e push | Bump SemVer `1.2.2`, tag local `v1.2.2`, `docs/release-v1.2.2.md` (correção de boot SQLite WASM via IPC, warmup GGUF condicional e `HardwareDetector` assíncrono) |
| `E22` | `/auto-process` (`P → D → C → A`) | 2026-12-13 | ✅ Concluída | `e22-fechada` — Animação adaptativa 60fps nas respostas do chat (`useAnimatedStreamText` + `AnimatedCopilotText` + toggle `nexomente_chat_animation` + `Mostrar tudo`) e Tour Guiado Breve (`6` passos no 1º acesso) & Tour Completo (`11` passos em `BasicSettingsView.jsx` + `AppTourOverlay` lazy com `computeTooltipPosition` anti-colisão, `ADR-0018`). `/check`: `mapa:check` (`96`/`22`), `eslint` `0/0`, Vitest (`6/6` suítes / `30/30` testes em `5.01s`), browser ao vivo (`0` erros console/CSP, `overlaps: false` nos 2 temas) |
| `Release v1.3.0` | `/release` (Pré-voo) | 2026-12-13 | ✅ Tag publicada (`dab010a`) | Bump SemVer `1.3.0`, instalador `791,34 MB` gerado no Windows; CI identificou 1 regressão de timing em erro do Copiloto (`empiricalCopilotMode.test.jsx`) |
| `E22.1` | `/auto-process` (`P → D → C → A`) | 2026-12-14 | ✅ Concluída | `e22.1-fechada` — Micro-hotfix `animate: false` para mensagens de erro no `catch` de `AICopilotDrawer.jsx` + contrato em `tourAndChatAnimationE22.test.js` + limpeza de `dist-electron/` (`2,4 GB -> 793 MB`). `/check`: `mapa:check` (`96`/`22`), `eslint app/src/ electron/` (`0/0`), Vitest completo (`63/63` suítes / `541/541` testes em `32.44s`) |
| `Release v1.3.1` | `/release` (Publicada) | 2026-12-14 | ✅ Publicada (`e22.1-fechada`) | Bump SemVer `1.3.1`, métricas `README.md` (`541 testes / 63 suítes`), tag `v1.3.1` e `docs/release-v1.3.1.md` com CI `63/63` verde |
| `E23` | `/auto-process` (`P → D → C → A`) | 2026-12-15 | ✅ Concluída | `e23-fechada` — Blindagem pós-`destroy()` do Cytoscape (`neutralizeDestroyedCy` + `NOOP_RENDERER` em `cyLifecycle.js` + `animate: 'end'` e rastreamento de `dragfree` em `Graph.jsx`) + filtro estrito `isTransientViteHmrNoise` (`/@vite/client`) em `errorCenter.js` (`ADR-0019`; relatório: `docs/retro/etapa-23.md`). `/check`: `mapa:check` (`96`/`22`), `eslint app/src/ electron/` (`0/0`), Vitest completo (`63/63` suítes / `543/543` testes em `35.68s`) |
| `Release v1.3.2` | `/release` (Publicada) | 2026-12-16 | ✅ Publicada (`e23-fechada`) | Bump SemVer `1.3.2`, métricas `README.md` (`543 testes / 63 suítes`), tag `v1.3.2` e `docs/release-v1.3.2.md` |
| `E24` | `/auto-process` (`C → A`) | 2026-12-30 | ✅ Concluída | `e24-fechada` (`bd5a144`) — Padrões shadcn.io nativos no Dashboard e Copiloto (`ADR-0020`; relatório: `docs/retro/etapa-24.md`). `/check`: `mapa:check` (`102`/`22`), Vitest (`dashboardShadcnE24` 7/7, `copilotShadcnE24` 9/9, `i18nParity` 2/2), `vite build` (`index` `352,84 kB`) |
| `E25` | `/auto-process` (`P → D → C → A`) | 2026-12-30 | ✅ Concluída | `e25-fechada` — Confiança, UX & Onboarding pós-MiroFish (`ADR-0021`; relatório: `docs/retro/etapa-25.md`): lembretes reais + `.ics`, merge SQLite não-destrutivo, card *"20 Filósofos"* no vault vazio, `AIOnboardingCard` + diagnóstico CORS, `BottomNav` 5 abas (`≥ 11px`) + toggles Dojo/Kora, `MermaidViewer`/`MiniTimerWidget` em tokens `--nx-*` e `+83` chaves `i18n`/idioma. `/check`: `mapa:check` (`106`/`22`), `eslint` (`0/0`), Vitest completo (`68/71` + re-execução `5/5` = `33/33` nos 3 arquivos corrigidos → `574/574`), `vite build` (`index` `379,66 kB`), browser ao vivo `1280×800` + `390×844` (`0` erros console/CSP/rede) |
| `E25.1` | Build/Check/Act | 2026-12-30 | ✅ Concluída | `e25.1-fechada` — Remoção do botão redundante `Abrir Menu Lateral` no `Header.jsx`, `Sidebar.jsx` exclusiva para desktop (`hidden lg:flex`) e atalho `Kora` movido para o popover `Menu` da `BottomNav.jsx` (respeitando `showKora`). `/check`: `mapa:check` (`106`/`22`), `eslint` (`0/0`), Vitest (`navigationE25` 3/3, `modulesToggleE25` 2/2, `settingsFocusMode` 4/4), `vite build` (`index` `379,67 kB`) |
| `E26` | `/auto-process` (`P → D → C → A`) | 2026-12-30 | ✅ Concluída | `e26-fechada` — Portabilidade real (`BUR-29`, `ADR-0022`; relatório: `docs/retro/etapa-26.md`): `zipCodec.js` (zero-dep, anti-zip-bomb/traversal), `markdownExport.js` (Vault `.md`/`.zip` preservando `[[wikilinks]]`), `ankiApkgImporter.js` (Basic/Cloze via `sql.js`, sanitização XSS, aviso `.anki21b`), UI em `DataBackupSettings.jsx`/`ImporterModal.jsx` e `+11` chaves `i18n`/idioma. `/check`: `mapa:check` (`109`/`22`), `eslint` (`0/0`), Vitest (`3/3` / `11/11`), `vite build` (`index` `381,87 kB`) |
| `E27` | `/auto-process` (`P → D → C → A`) | 2026-12-30 | ✅ Concluída | `e27-fechada` — Sincronização multi-dispositivo incremental opt-in E2EE (`BUR-30`, `ADR-0023`; relatório: `docs/retro/etapa-27.md`): `syncEngine.js` (AES-256-GCM + SHA-256 + merge SQLite/threads), `SyncSettings.jsx` (3 modos: arquivo/pasta/WebDAV sem persistir senha E2EE), `electron/ipc/syncHandlers.js` (`sync:readFile`/`sync:writeFile` confinados + escrita atômica) e `+28` chaves `i18n`/idioma. `/check`: `mapa:check` (`112`/`24`), `node --check`, `eslint` (`0/0`), Vitest completo (`75/75` suítes / `593/593` testes), `vite build` (`index` `387,61 kB`), browser ao vivo (`1280×800`, `0` erros console/CSP/rede) |
| `Release v1.4.0` | `/auto-process` (`/release` Pós-Release) | 2026-12-30 | ✅ Publicada (`CI - passing`) | Tag remota `v1.4.0` (`742f500`), tags `e24-fechada..e27-fechada`, CI run [`#52809256198`](https://github.com/bruno-felipe-conte/nexomente/actions/runs/52809256198) (`1m52s`), `NexoMente Setup 1.4.0.exe` (`791,33 MB`) e GitHub Release [`v1.4.0`](https://github.com/bruno-felipe-conte/nexomente/releases/tag/v1.4.0) |

## Evidências Pós-Release — `Release v1.4.0` (2026-12-30)
- `origin/master` em `742f500` e tags remotas confirmadas via `git ls-remote --tags origin`: `e24-fechada`, `e25-fechada`, `e25.1-fechada`, `e26-fechada`, `e27-fechada` e `v1.4.0`.
- GitHub Actions CI ([`run #52809256198`](https://github.com/bruno-felipe-conte/nexomente/actions/runs/52809256198)): **`completed / success`** em `1m52s` (`SCA Audit Prod Critical`, `SCA Audit Electron & Vite`, `Mapa Check`, `Lint`, `Test`, `Build`, `Coverage report`).
- Instalador Windows (`scripts/build-release-win.ps1`): `NexoMente Setup 1.4.0.exe` (`791,33 MB`, SHA-256 `ada766faa4fe6e5c167b1ac615f7606a57471a69aa081778c442878e05303a5e`) + `SHA256SUMS.txt`.
- GitHub Release publicada com anexos: [`https://github.com/bruno-felipe-conte/nexomente/releases/tag/v1.4.0`](https://github.com/bruno-felipe-conte/nexomente/releases/tag/v1.4.0).

## Evidências de Pré-voo — `Release v1.4.0` (2026-12-30)
- Paridade SemVer `1.4.0`: `OK` em `package.json`, `package-lock.json`, `errorCenter.js`, `errorExport.js`, `docs/mapa.json` e `README.md`.
- `npm run mapa:check`: `exit code 0` — `112` arquivos e `24` canais IPC `100%` sincronizados.
- `npx eslint app/src/ electron/ --max-warnings 0`: `exit code 0` — `0` erros e `0` warnings.
- `npm audit --omit=dev --audit-level=critical`: `exit code 0` — `0` críticas (`7` residuais: `1` high, `4` moderate, `2` low).
- `npx vitest run --maxWorkers=2`: `exit code 0` — `75 passed (75)` suítes / `593 passed (593)` testes em `85.60s`.
- `npx vite build`: `exit code 0` — `dist/assets/index-DvV1vpZs.js` = `387.61 kB` (`gzip: 123.95 kB`, `5.90s`).

## Evidências de Check — `E27` (2026-12-30)
- `npm run mapa:check`: `exit code 0` — `112` arquivos e `24` canais IPC (`sync:readFile`, `sync:writeFile` adicionados) `100%` sincronizados (`docs/MAPA.md` e `docs/mapa.json`).
- `node --check electron/main.js electron/preload.js electron/ipc/syncHandlers.js electron/ipc/windowHandlers.js`: `exit code 0`.
- `npx eslint app/src/ electron/ --max-warnings 0`: `exit code 0` — `0` erros e `0` warnings.
- `npx vitest run --maxWorkers=2`: `exit code 0` — `75 passed (75)` suítes / `593 passed (593)` testes em `92.23s` (inclui `syncEngineE27.test.js` `6/6`, `syncSettingsE27.test.jsx` `3/3`, `preloadContract.test.js`, `i18nParity.test.js`, `portabilityE26.test.js`, `apkgImporterE26.test.jsx`).
- `npx vite build`: `exit code 0` — `dist/assets/index-DnnS80gt.js` = `387.61 kB` (`gzip: 123.95 kB`, meta `< 600 kB`), construído em `3.54s`.
- Browser ao vivo (`http://127.0.0.1:5175/`, `1280×800`, `final_step_20.png`): `Dados & Backup` (`btn-export-markdown-zip`), `Sincronização E2EE` (`sync-settings-card`, 3 modos, inputs `type="password"`), e `Flashcards` importer (`apkg-file-input`) validados com `0` erros de console, `0` erros de página/CSP e `0` falhas de rede (50 requisições).

## Evidências de Check — `E23` (2026-12-15)
- `npm run mapa:check`: `exit code 0` — `96` arquivos e `22` canais IPC `100%` sincronizados (`docs/MAPA.md` e `docs/mapa.json`).
- `eslint app/src/ electron/ --max-warnings 0`: `exit code 0` — `0` erros e `0` warnings.
- `vitest run` (suíte integral `CI=true`): `exit code 0` — `63 passed (63)` suítes / `543 passed (543)` testes em `35.68s` (novos testes `RF-E23-01` em `cytoscapeLifecycleE17.test.js` e `RF-E23-02` em `errorCenter.test.js`).

## Evidências de Check — `E22.1` (2026-12-14)
- `npm run mapa:check`: `exit code 0` — `96` arquivos e `22` canais IPC `100%` sincronizados.
- `eslint app/src/ electron/ --max-warnings 0`: `exit code 0` — `0` erros e `0` warnings.
- `vitest run` (suíte integral): `exit code 0` — `63 passed (63)` suítes / `541 passed (541)` testes em `32.44s`.

## Evidências de Check — `E22` (2026-12-13)
- `npm run mapa:check`: `exit code 0` — `96` arquivos e `22` canais IPC `100%` sincronizados.
- `./node_modules/.bin/eslint ... --max-warnings 0` (11 arquivos novos/alterados na `E22`): `exit code 0` — `0` erros e `0` warnings.
- `vitest` (`tourAndChatAnimationE22.test.js` `6/6`, `i18nParity.test.js` `2/2`, `copilotE19.test.js` `4/4`, `preloadContract.test.js` `7/7`, `useUIStore.test.js` `7/7`, `settingsFocusMode.test.jsx` `4/4`): `exit code 0` — `6 passed (6)` suítes / `30 passed (30)` testes em `5.01s`.
- Browser ao vivo (`http://localhost:5174`, `1280x800`): `0` erros console/CSP, Tour Breve automático, Tour Completo trocando abas, temas `vanilla`/`roasted` e Copiloto Neural com animação e botão `Mostrar tudo`, `overlaps: false`.

## Evidências de Check — `E21` (2026-12-13)
- `node --check` em `vaultHandlers.js`, `preload.js`, `main.js`, `aiHandlers.js`, `hardwareDetector.js`: `exit code 0`.
- `npm run mapa:check`: `exit code 0` — `94` arquivos e `22` canais IPC `100%` sincronizados (canal `vault:loadWasm` adicionado).
- `./node_modules/.bin/eslint ... --max-warnings 0` (7 arquivos alterados na `E21`): `exit code 0` — `0` erros e `0` warnings.
- `CI=true ./node_modules/.bin/vitest run app/src/test/desktopBootE21.test.js app/src/test/preloadContract.test.js app/src/test/securityE18.test.js app/src/test/packagingContract.test.js --environment node --no-isolate --maxWorkers=1`: `exit code 0` — `4 passed (4)` suítes / `19 passed (19)` testes (`42.45s`).

## Evidências de Check — `E20` (2026-12-13)
- Validação `package.json`: `version: 1.2.0`, `extraResources: [{"from":"assets/models","to":"models","filter":["**/*"]}]` (`exit code 0`).
- `npm run mapa:check`: `exit code 0` — `94` arquivos e `21` canais IPC `100%` sincronizados.
- `./node_modules/.bin/eslint app/src/test/packagingContract.test.js --max-warnings 0` e `./node_modules/.bin/eslint app/src/ electron/ --max-warnings 0`: `exit code 0` (`ESLINT_OK`, `0` erros e `0` warnings).
- `CI=true ./node_modules/.bin/vitest run app/src/test/packagingContract.test.js app/src/test/preloadContract.test.js --environment node --no-isolate --maxWorkers=1`: `exit code 0` — `2 passed (2)` / `10 passed (10)` em `54.17s`.
- Relatório completo: `docs/retro/etapa-20.md`.

## Evidências de Check — `E17.1` (`2026-12-12`, `/auto-process` retomado de `326f444a`)
- **Retomada do Modo Autônomo (`/auto-process`):** 2026-12-12T20:32:26-03:00 — fechamento do Mapa de Conexões e evidências após o commit `bd9a1e3`.
- `node scripts/verificar-mapa.js`: **exit code 0** — **`93` arquivos e `21` canais IPC** (`cyLifecycle.js` registrado em `docs/MAPA.md` e `docs/mapa.json`) `100%` sincronizados.
- `npx eslint app/src/ electron/ --max-warnings 0` (WSL2): **exit code 0** — `0` erros e `0` warnings.
- Vitest (`--environment node --no-isolate --maxWorkers=1`, WSL2): **`3/3` suítes / `18/18` testes verdes** (`preloadContract.test.js` 7/7, `securityE17.test.js` 8/8, `cytoscapeLifecycleE17.test.js` 3/3).

## Evidências de Check — `E17` (`2026-12-09`, `/auto-process`)
- `npm run mapa:check`: **exit code 0** — `92` arquivos e `21` canais IPC (`secrets:get/set/delete` adicionados) `100%` sincronizados.
- `npx eslint app/src/ electron/ --max-warnings 0`: **exit code 0** — `0` erros e `0` warnings.
- `node --check` em `electron/` (`15` arquivos incluindo `ipcSecurity.js`, `secretsStorage.js`, `secretsHandlers.js`): **15/15 OK**.
- Vitest (`--environment node --no-isolate --maxWorkers=1`): **`securityE17.test.js` (8/8) + `preloadContract.test.js` (7/7) + `diagnosticsStorage`, `performanceAndFixesE16`, `i18nParity`, `srsParity`, `adversarialM1`, `adversarialM4` = `8/8` suítes / `66/66` testes verdes**.
- `npx vite build`: **exit code 0** — chunk inicial `dist/assets/index-C770OFlp.js` = `339,12 kB` (`gzip: 110,27 kB`, meta `< 600 kB`); `dist/index.html` confirmado sem scripts inline e sem `'unsafe-eval'`.
- Browser ao vivo (`http://localhost:5174/`, `1280×800`, `final_step_170.png`): `Dashboard`, `Notas`/TipTap, `Copiloto IA` (`GET /api/embedded/status` HTTP 200 sem `modelPath`), `Dojo` (`worker-src 'self' blob:`) e `Configurações → Avançado` validados com **0 erros de console, `pageerror`, CSP ou rede**.

## Evidências Pós-Release — `Release v1.1.1` (`2026-12-09`, `/release`)
- `origin/master` em `08427d6` e tags remotas (`v1.1.1`, `e16-fechada`, `e16.1-fechada`) publicadas em `origin`.
- GitHub Actions CI ([`run #48401322559`](https://github.com/bruno-felipe-conte/nexomente/actions/runs/48401322559)): **`completed / success`** em todas as etapas (`Install dependencies`, `SCA Audit (Prod Critical)`, `Mapa Check`, `Lint`, `Test` completo com `jsdom` em Linux, `Build` e `Coverage report`).
- Script `scripts/build-release-win.ps1` atualizado com verificação/auto-sincronização de bindings nativos `win32-x64-msvc` quando `node_modules/` tiver sido instalado previamente via WSL2 Linux.

## Evidências de Check — `E16` (`2026-12-08`, `/auto-process`)
- `npm audit --omit=dev`: reduzido de `16` (`4` critical, `7` high, `3` moderate, `2` low) para `5` (`0` critical, `1` high build-tooling em `tar@7.5.24`, `2` moderate em `vosk-browser → uuid@9.0.0`, `2` low em `@tiptap/extension-mathematics → katex@0.16.47`, migrados para `BUR-26`).
- Gate CI (`npm audit --omit=dev --audit-level=critical` em `.github/workflows/ci.yml`): **exit code 0**.
- `npm run mapa:check`: **exit code 0** — `89` arquivos e `18` canais IPC `100%` sincronizados.
- `npx eslint app/src/ electron/ --max-warnings 0`: **exit code 0** — `0` erros e `0` warnings.
- `node --check` (`electron/main.js`, `electron/preload.js`, `electron/logger.js`, `electron/ipc/*.js`): **10/10 OK**.
- Vitest (`--environment node --no-isolate --maxWorkers=1`): **14/14 arquivos / 117/117 testes verdes** (`preloadContract`, `diagnosticsStorage`, `performanceAndFixesE16`, `adversarialM1`, `adversarialM2`, `adversarialM4`, `i18nParity`, `srsParity`, `parser`, `audioDecoder`, `speechFormatter`, `philosophySeed`, `localFonts`, `errorMessages`) + smoke Node dos módulos atualizados (`katex@0.16.47`, `markdown-it@14.3.3`, `linkify-it@5.0.2`). *(Nota de ambiente: suítes `jsdom` atingem `START_TIMEOUT` de `60s` do Vitest sobre DrvFs 9p em `/mnt/c` no WSL2; cobertura DOM/TipTap/Copiloto/Dojo validada ao vivo em Chromium e executada integralmente no runner Linux do GitHub Actions.)*
- `npx vite build`: **exit code 0** — chunk inicial `dist/assets/index-BzsfiGcm.js` = `337,08 kB` (`gzip: 109,68 kB`, meta `< 600 kB`).
- Browser ao vivo (`http://localhost:5174/`, `1280×800`, `final_step_153.png`): `Dashboard`, `Notas` (editor TipTap/ProseMirror), `Copiloto IA` (drawer) e `Dojo` (`Poemas`/Vosk) validados com **0 erros de console, `pageerror`, CSP ou rede**.

## Evidências Pós-Release — `Release v1.1.0` (`2026-12-07T22:01:32-03:00`, `/auto-process`)
- `origin/master` em `79dec10` e tags remotas (`v1.1.0`, `e8-fechada..e15-fechada`, `pre-e13-limpeza`) confirmadas em `origin`.
- GitHub Actions (`ci.yml`): **`CI - passing`** (`chore(release)` `completed`); GitHub Release `v1.1.0` responde `HTTP 200`.
- Validação local pós-release: `npm run mapa:check` (`89` arquivos / `18` canais IPC), `npx eslint app/src/ electron/ --max-warnings 0` (`0` erros/warnings) e `node --check` em `electron/` aprovados (`exit code 0`).
- Smoke check ao vivo em `http://localhost:5174/?tab=settings` (`1280×800`): painel `Configurações → Avançado → Diagnóstico & Histórico de Erros` validado com `0` erros de console e rede (`final_step_107.png`).
- Script idempotente [`scripts/build-release-win.ps1`](../scripts/build-release-win.ps1) criado para empacotamento NSIS/Desktop no Windows PowerShell com geração de `dist-electron/SHA256SUMS.txt`.

## Evidências de Pré-voo — `Release v1.1.0` (2026-12-07)
- `npm run mapa:check`: exit code 0 — `89` arquivos e `18` canais IPC `100%` sincronizados.
- `npx eslint app/src/ electron/ --max-warnings 0`: exit code 0 — `0` erros e `0` warnings.
- `node --check` (`electron/main.js`, `electron/preload.js`, `electron/logger.js`, `electron/ipc/*.js`): exit code 0 (`NODE_CHECK_OK`).
- `CI=true npx vitest run app/src/test/preloadContract.test.js app/src/test/i18nParity.test.js app/src/test/smoke.test.jsx --maxWorkers=2`: exit code 0 — `3 passed (3)` / `19 passed (19)` em `244.66s`.
- `npx vite build`: exit code 0 (`2m`) — `dist/assets/index-Dlb2ZHAb.js` = `335.89 kB` (`gzip: 109.29 kB`), `0` ocorrências de `INEFFECTIVE_DYNAMIC_IMPORT`.
- `npm audit --omit=dev --audit-level=high`: `16` vulnerabilidades registradas como `BUR-25` para `E16` (não-bloqueante; lockfile preservado da `e15-fechada`).

## Evidências de Check — `E15` (2026-12-06)
- `npm run mapa:check`: 89 arquivos e 18 canais IPC 100% sincronizados.
- `npx eslint app/src/ electron/`: exit code 0 — **0 erros e 0 warnings**.
- `CI=true npx vitest run --maxWorkers=2`: exit code 0 — **55/55 arquivos, 504/504 testes verdes e 0 avisos `act(...)`**.
- `npx vite build`: exit code 0 — chunk inicial `dist/assets/index-Dlb2ZHAb.js` em **335,89 kB** (`109,29 kB` gzip; meta `< 600 kB`) e **0 avisos `INEFFECTIVE_DYNAMIC_IMPORT`**.
- Browser ao vivo (`http://localhost:5174/`): 0 erros de CSP/console (`sql.js`, Copiloto/`MermaidViewer`, Poemas/`Vosk`), temas `vanilla`/`roasted` e viewports `1440×900`, `1280×800` e `460×844` (`BottomNav` sem overflow) validados, troca ao vivo `pt-BR ↔ en-US ↔ es-ES` sem mistura visível (`851` chaves por idioma).

## Evidências de Check — `E14` (2026-12-05)
- `npm run mapa:check`: 72 arquivos e 18 canais IPC sincronizados.
- `npx eslint app/src/ electron/ --quiet`: 0 erros.
- `npx vitest run ... --maxWorkers=2`: 8 arquivos / 38 testes verdes (`errorCenter`, `diagnosticsStorage`, `diagnosticsSettings`, `preloadContract`, `i18nParity`, `settingsFocusMode`, `settingsEmpirical`, `useUIStore`).
- `npx vite build`: concluído em 2m 40s (exit code 0).
- Browser ao vivo (`1280×800` e `862×746`): painel `DiagnosticsSettings` validado sem cortes e com 0 erros de console.

## Evidências de Check — `E12` (2026-12-05)
- `npm run mapa:check`: 70 arquivos e 42 canais IPC sincronizados.
- `npx eslint app/src/ electron/ --quiet`: 0 erros.
- `npx vitest run --maxWorkers=2`: 51 arquivos / 487 testes verdes (novos: `i18nParity.test.js`, `securityE12.test.js`).
- `npx vite build`: concluído em 3,54 s.

## Evidências de Check — `E11` (2026-12-04)
- `npm run mapa:check`: 70 arquivos e 42 canais IPC (inclui `vault:load|save|purge`) sincronizados com `docs/MAPA.md`.
- `npx eslint app/src/ electron/`: 0 erros (148 warnings pré-existentes, majoritariamente `no-console`, mapeados em `BUR-21`).
- `npx vitest run --maxWorkers=2`: 49 arquivos / 480 testes (novos: `preloadContract.test.js`, `vaultPersistence.test.js`, `srsParity.test.js`).
- `npx vite build`: build de produção (~3,4 s; mesmos chunks e aviso de import dinâmico de `useDBStore` mapeados em `BUR-20`).
- Relatório completo: `docs/retro/etapa-11.md`.
