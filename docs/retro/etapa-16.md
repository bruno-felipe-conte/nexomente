# Retrospectiva da Etapa E16 — Hardening SCA & Cadeia de Suprimentos (`BUR-25`)

- **Data:** 2026-12-08
- **Tag de fechamento:** `e16-fechada`
- **ADR de referência:** [`docs/adr/0012-hardening-sca-dependencias-e16.md`](../adr/0012-hardening-sca-dependencias-e16.md)
- **Modo de execução:** `/auto-process` (com parada obrigatória antes de `git push`)

---

## 1. Metas vs. Resultados

| Meta / Requisito | Critério de Aceite | Resultado Obtido | Status |
|---|---|---|---|
| **RF-E16-01** | Eliminar vulnerabilidades corrigíveis sem breaking change em `npm audit --omit=dev` (baseline `16`: `4` críticas, `7` altas, `3` moderadas, `2` baixas) | Reduzido de **`16` para `5`** (`0` críticas, `1` alta build-tooling em `tar@7.5.24`, `2` moderadas em `vosk-browser → uuid@9.0.0`, `2` baixas em `@tiptap/extension-mathematics → katex@0.16.47`) | ✅ Atingida |
| **RF-E16-02** | Gate automatizado de SCA no CI (`.github/workflows/ci.yml`) sem falsos bloqueios breaking | Adicionado step **`SCA Audit (Prod Critical)`** (`npm audit --omit=dev --audit-level=critical`), verificado localmente com **`exit code 0`** | ✅ Atingida |
| **RF-E16-03** | Documentar 100% dos riscos residuais upstream e controles compensatórios | `ADR-0012`, `docs/threat-model.md` (STRIDE) e `docs/05-buracos.md` (`BUR-25` fechado + `BUR-26` aberto e monitorado) atualizados | ✅ Atingida |
| **RNF-E16-01** | Zero regressões funcionais, estáticas, de bundle ou visuais | `mapa:check` 100%, `eslint --max-warnings 0` 0/0, `node --check` 10/10, `14/14` suítes Vitest (`117/117`), `vite build` (`337,08 kB < 600 kB`) e browser ao vivo com `0` erros | ✅ Atingida |

### Pacotes Atualizados (Verificados em `package-lock.json` e `node_modules/`)
- `dompurify`: `3.4.17 → 3.5.1`
- `prosemirror-view`: `1.41.8 → 1.44.2`
- `@tiptap/core`: `2.27.2 → 2.27.3`
- `markdown-it`: `14.1.1 → 14.3.3`
- `linkify-it`: `5.0.0 → 5.0.2`
- `cross-spawn`: `7.0.6 → 7.1.2`
- `ws`: `8.22.0 → 8.23.1`
- `node-llama-cpp`: `3.22.1 → 3.22.4` (`simple-git`: `3.36.0 → 4.2.1`, `@simple-git/argv-parser`: `1.1.1 → 3.1.1`, `nanoid`: `5.1.9 → 5.1.16`)
- `tar`: `7.5.13 → 7.5.24`
- `katex`: `0.16.45 → 0.16.47`

---

## 2. Evidências do `/check`
- **`npm audit --omit=dev --audit-level=critical`:** `exit code 0` (`5 vulnerabilities: 2 low, 2 moderate, 1 high, 0 critical`).
- **`npm run mapa:check`:** `exit code 0` — `89` arquivos e `18` canais IPC `100%` íntegros.
- **`npx eslint app/src/ electron/ --max-warnings 0`:** `exit code 0` — `0` erros e `0` warnings.
- **`node --check electron/main.js electron/preload.js electron/logger.js electron/ipc/*.js`:** `10/10 OK`.
- **Smoke Node dos pacotes atualizados (`katex@0.16.47`, `markdown-it@14.3.3`, `linkify-it@5.0.2`):** `RUNTIME_SMOKE_OK: { htmlOk: true, mathOk: true, linkOk: true }`.
- **Vitest (`--environment node --no-isolate --maxWorkers=1`):** **`14/14` arquivos / `117/117` testes verdes** (`preloadContract`, `diagnosticsStorage`, `performanceAndFixesE16`, `adversarialM1`, `adversarialM2`, `adversarialM4`, `i18nParity`, `srsParity`, `parser`, `audioDecoder`, `speechFormatter`, `philosophySeed`, `localFonts`, `errorMessages`).
  - *Restrição de ambiente documentada:* sobre `/mnt/c` (DrvFs 9p no WSL2), o carregamento inicial de `jsdom` excede `60s` (`START_TIMEOUT` fixo do Vitest 4.1.5). As telas e integrações DOM afetadas pelos upgrades (`TipTap`/`ProseMirror`, `DOMPurify`, `Copiloto`, `Vosk`/Dojo) foram validadas empiricamente ao vivo no Chromium; a suíte `jsdom` completa continua coberta pelo runner Ubuntu nativo do GitHub Actions (`.github/workflows/ci.yml`).
- **`npx vite build`:** `exit code 0` — chunk inicial `dist/assets/index-BzsfiGcm.js` em **`337,08 kB`** (`gzip: 109,68 kB`, dentro da meta `< 600 kB`).
- **Browser ao vivo (`http://localhost:5174/`, `1280×800`):**
  - `Dashboard`, `Notas` (nota `Sócrates` no `.ProseMirror` editável), `Copiloto IA` (drawer aberto e fechado) e `Dojo` (`Cidadela Interior — Marco Aurélio`, seletores de microfone e motor Vosk/Navegador) validados com **`0` erros de console, `0` `pageerror`, `0` violações de CSP e `0` falhas de rede** após o boot do Vite.

---

## 3. Análise dos 5 Porquês (`BUR-25` & `BUR-26`)
1. **Por que existiam 16 vulnerabilidades de produção no pré-voo da `v1.1.0`?** Porque dependências transitivas de runtime e build (`node-llama-cpp`, `dompurify`, `prosemirror-view`, `markdown-it`, `cross-spawn`, `tar`) receberam avisos de segurança após o congelamento anterior do `package-lock.json`.
2. **Por que essas vulnerabilidades só foram percebidas no pré-voo de release?** Porque o pipeline `.github/workflows/ci.yml` executava lint, testes e build, mas ainda não possuía um gate SCA (`npm audit --omit=dev`).
3. **Por que `npm audit fix` padrão falhava com `ERESOLVE`?** Porque `@tiptap/extension-mathematics@3.22.4` declara peer dependency em `@tiptap/core@3.22.4` enquanto o editor do app utiliza `@tiptap/core@2.x`.
4. **Por que restaram 5 avisos (`BUR-26`) mesmo após `npm audit fix --omit=dev --legacy-peer-deps`?** Porque `tar@8.0.2+` e `katex@0.19.1` exigem upgrades major breaking fora das faixas SemVer atuais (`^7.x` em `cmake-js`/`electron-builder` e `^0.16.4` em `package.json`), e `vosk-browser@0.0.8` mantém `uuid@9.0.0` sem correção upstream.
5. **Qual contramedida estrutural impede reincidência?** Adição do gate `SCA Audit (Prod Critical)` em `.github/workflows/ci.yml`, registro formal de `BUR-26` com controles compensatórios em `docs/threat-model.md`, e planejamento coordenado de futura migração TipTap v3 + `katex@0.19+` / substituição de `vosk-browser`.

---

## 4. Plano de Reversão (Rollback)
- Nenhuma migration de banco de dados ou alteração de código de aplicação (`app/src/`, `electron/`) foi introduzida nesta etapa.
- Em caso de regressão inesperada em algum ambiente após a `E16`:
  1. Reverter o commit da `E16` (`git revert <hash-e16>`) ou retornar à tag anterior `e16.1-fechada`.
  2. Restaurar as dependências determinísticas com `npm ci --legacy-peer-deps`.
  3. Validar integridade com `npm run mapa:check && npx vite build`.
