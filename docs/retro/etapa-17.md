# Retrospectiva da Etapa E17 — Hardening de Segurança Pós-Auditoria Master (`SEC-01`, `SEC-02`, `SEC-04..SEC-11`)

- **Data:** 2026-12-09
- **Tag de fechamento:** `e17-fechada`
- **ADR de referência:** [`docs/adr/0013-hardening-seguranca-e17.md`](../adr/0013-hardening-seguranca-e17.md)
- **Auditoria de origem:** [`docs/auditoria-seguranca/INVENTARIO_DE_RISCOS.md`](../auditoria-seguranca/INVENTARIO_DE_RISCOS.md)
- **Modo de execução:** `/auto-process` (com parada obrigatória antes de `git push`)

---

## 1. Metas vs. Resultados

| Achados / Requisitos | Escopo Implementado | Evidência de Verificação | Status |
|---|---|---|---|
| **RF-E17-01 (`SEC-01`, `SEC-09`)** | `CopilotMessageContent.jsx` (`DOMPurify`, `trust: false`, `maxExpand: 100`, `maxSize: 10`, fallback escapado), `urlSecurity.js`, `EditorToolbar.jsx`, `useNotaEditor.js` e `ImporterModal.jsx` | `securityE17.test.js` (`SEC-01`, `SEC-09`) + browser ao vivo | ✅ Concluído |
| **RF-E17-02 (`SEC-02`)** | `electron/ipc/utils/ipcSecurity.js`, `electron/main.js` (origens exatas, `onHeadersReceived` filtrado sem CORS credenciado global, `will-navigate` estrito para `dist/index.html`) e `assertTrustedIpcSender` nos 21 canais IPC | `securityE17.test.js` (`SEC-02`) + `preloadContract.test.js` | ✅ Concluído |
| **RF-E17-03 (`SEC-04`)** | `electron/ipc/secretsStorage.js`, `electron/ipc/secretsHandlers.js`, canais `secrets:get/set/delete` (`electron.safeStorage`) e fail-closed em `secureStorage.js` | `securityE17.test.js` (`SEC-04`) + `preloadContract.test.js` | ✅ Concluído |
| **RF-E17-04 (`SEC-05..SEC-08`)** | CSP endurecida em `index.html` e `electron/main.js`; guarda CSRF/DoS/`256 KB` e remoção de `modelPath` em `vite.config.js`; `fs.realpathSync()` + limites em `aiHandlers.js`/`audioHandlers.js`/`windowHandlers.js`; HTTPS remoto obrigatório + hostname exato em `httpProvider.js` | `securityE17.test.js` (`SEC-05..SEC-08`) + browser ao vivo (`0` erros CSP, `/api/embedded/status` HTTP 200 sem `modelPath`) | ✅ Concluído |
| **RF-E17-05 (`SEC-10`, `SEC-11`)** | `.github/dependabot.yml` (`directory: "/"` + `github-actions`), `.github/workflows/ci.yml` (`permissions: contents: read` + SHAs fixados) e `main.jsx` (`sendDefaultPii: false`, `beforeSend`/`beforeBreadcrumb` sanitizados, replay opt-in) | `securityE17.test.js` (`SEC-10`, `SEC-11`) | ✅ Concluído |
| **RNF-E17-01** | Integridade do mapa (`92` arquivos / `21` canais IPC), ESLint `0/0`, `node --check` `15/15`, Vitest verde, `vite build` `< 600 kB` e browser ao vivo limpo | `mapa:check`, `eslint`, `node --check`, `8/8` suítes (`66/66`), `vite build` (`339,12 kB`), `final_step_170.png` | ✅ Concluído |

---

## 2. Evidências do `/check`
- **`npm run mapa:check`:** `exit code 0` — `92` arquivos e `21` canais IPC `100%` sincronizados.
- **`node --check` (`electron/**/*.js`):** `15/15 OK`.
- **`npx eslint app/src/ electron/ --max-warnings 0`:** `exit code 0` — `0` erros e `0` warnings.
- **Vitest (`--environment node --no-isolate --maxWorkers=1`):** **`8/8` arquivos / `66/66` testes aprovados** (`securityE17.test.js` 8/8, `preloadContract.test.js` 7/7, `diagnosticsStorage.test.js` 2/2, `performanceAndFixesE16.test.js` 3/3, `i18nParity.test.js` 2/2, `srsParity.test.js` 4/4, `adversarialM1.test.js` 10/10, `adversarialM4.test.js` 30/30).
- **`npx vite build`:** `exit code 0` — `dist/assets/index-C770OFlp.js` = `339,12 kB` (`gzip: 110,27 kB`); `dist/index.html` validado sem scripts inline e sem `'unsafe-eval'`.
- **Browser ao vivo (`http://localhost:5174/`, `1280×800`):** `Dashboard`, `Notas`/TipTap, `Copiloto IA` (`GET /api/embedded/status` HTTP 200 sem `modelPath`), `Dojo` (`worker-src 'self' blob:`) e `Configurações → Avançado` validados com **`0` erros de console, `0` `pageerror`, `0` violações CSP e `0` falhas de rede**.

---

## 3. Análise dos 5 Porquês (Principais Descobertas)
1. **Por que a `E12` deixou lacunas como `index.html` com `'unsafe-eval'` e `origin.startsWith()` no `main.js`?** Porque o foco inicial endureceu o `BrowserWindow` sem validar simetricamente o modo Web SPA (`index.html`), o parsing canônico de URLs (`new URL()`) e a fronteira `senderFrame` nos handlers IPC.
2. **Por que o Dependabot estava falhando silenciosamente?** Porque o repositório foi unificado de `/nexomente` para a raiz `/` em abril de 2026 sem atualizar `directory: "/nexomente"` em `.github/dependabot.yml`.
3. **Por que o `CopilotMessageContent.jsx` tinha risco de XSS no `catch` do KaTeX?** Porque a sanitização `DOMPurify` foi aplicada ao `MermaidViewer.jsx` e ao `useNotaEditor.js`, mas o renderizador KaTeX do Copiloto confiou diretamente no retorno e no fallback de string crua.
4. **Por que `secureStorage.js` fazia fallback em texto plano?** Para evitar erro quando `crypto.subtle` estivesse ausente, mascarando a perda silenciosa de confidencialidade e adiando a adoção de `electron.safeStorage`.
5. **Qual contramedida estrutural impede reincidência?** Nova suíte permanente `app/src/test/securityE17.test.js` executada no CI + `docs/auditoria-seguranca/CHECKLIST_DE_SEGURANCA.md` + registro formal de `BUR-27` (`SEC-03` upgrade Electron/Vite) e `BUR-28` (`SEC-12` Electron Fuses) para a próxima onda **`E18`**.

---

## 4. Plano de Reversão (`Rollback`)
- Nenhuma migration destrutiva de banco de dados foi introduzida.
- Em caso de regressão inesperada:
  1. Reverter atomicamente o commit da `E17` (`git revert <hash-e17>`) ou retornar à tag `v1.1.1` / `e16-fechada`.
  2. No Desktop, `secrets.json` (se criado) é ignorado pela versão anterior; caso necessário, o usuário apenas reinforma a API key em Configurações.
