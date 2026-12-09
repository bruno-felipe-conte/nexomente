# Checklist & Plano de Release — NexoMente `v1.1.1`

- **Data:** 2026-12-09
- **Baseline de código:** tags fechadas `e16.1-fechada` (`fc784df`) + `e16-fechada` (`7e69287`), branch `master`
- **Versão SemVer:** `1.1.1` (`package.json`, `package-lock.json`, `errorCenter.js`, `errorExport.js`, `diagnosticsStorage.js`, `README.md`)
- **Escopo consolidado:** Fluidez 60 FPS no Grafo ("Atlas NexoMente"), Transições GPU, Tokens CSS RGB (`269` classes restauradas), Correções de Reatividade/SQLite (`E16.1`) + Hardening SCA de Dependências (`BUR-25`: `16 → 5`, `0` críticas), Gate SCA no CI e Gestão de Riscos Residuais (`BUR-26` / `E16`).

---

## 1. Pré-voo da Release `v1.1.1` (`2026-12-09`)

| Item | Evidência / Artefato | Status |
|---|---|---|
| **Etapas fechadas (`/check` + `/act`)** | Tags `e16.1-fechada` (`fc784df`, `docs/retro/etapa-16.1-fluidez-60fps.md`) e `e16-fechada` (`7e69287`, `docs/retro/etapa-16.md`) | ✅ Validado |
| **Versão SemVer** | `package.json`, `package-lock.json`, metadados de diagnóstico (`errorCenter.js`, `errorExport.js`, `diagnosticsStorage.js`) e `README.md` em `1.1.1` | ✅ Validado |
| **Changelog** | `CHANGELOG.md` consolidando `[1.1.1] — 2026-12-09` (`E16.1` + `E16` + `scripts/build-release-win.ps1`) | ✅ Validado |
| **Gate SCA (`npm audit --omit=dev --audit-level=critical`)** | `exit code 0` — `0` críticas (`5` residuais upstream sem patch não-breaking: `1` high build-tooling em `tar@7.5.24`, `2` moderate em `vosk-browser → uuid@9.0.0`, `2` low em `katex@0.16.47`, documentadas em `BUR-26` e `docs/threat-model.md`) | ✅ Validado |
| **Integridade do Mapa (`npm run mapa:check`)** | `89` arquivos e `18` canais IPC `100%` sincronizados (`exit code 0`) | ✅ Validado |
| **Linter (`npx eslint app/src/ electron/ --max-warnings 0`)** | `0` erros e `0` warnings (`exit code 0`) | ✅ Validado |
| **Sintaxe Electron Main/Preload (`node --check`)** | `10/10` arquivos (`main.js`, `preload.js`, `logger.js`, `electron/ipc/*.js`) válidos (`exit code 0`) | ✅ Validado |
| **Auditoria de Segredos / Binários (`origin/master..HEAD`)** | Zero arquivos `.env`, `.sqlite`, `.db`, `.pem`, `.key`, `.gguf` ou `.exe` no diff (`ZERO_SECRETS_OR_BINARIES`) | ✅ Validado |
| **Testes Vitest (Pré-voo + E16/E16.1)** | Pré-voo: `5/5` arquivos / `17/17` testes (`preloadContract`, `diagnosticsStorage`, `i18nParity`, `performanceAndFixesE16`, `srsParity`); fechamento `E16`: `14/14` arquivos / `117/117` testes (`node`); suíte integral `56` arquivos (`jsdom` + `node`) executada no runner Linux do GitHub Actions CI | ✅ Validado |
| **Build de Produção (`npx vite build`)** | `dist/assets/index-C4M3fUJV.js` = `337,08 kB` (`gzip: 109,68 kB`, meta `< 600 kB`), concluído com `exit code 0` | ✅ Validado |
| **Validação Ao Vivo no Navegador (`1280×800`)** | `Dashboard`, `Notas` (TipTap/ProseMirror), `Grafo` (60fps + hover + cache), `Flashcards`, `Copiloto IA`, `Dojo` (`Poemas`/Vosk) e `Configurações` em `vanilla` e `roasted` com `0` erros de console/CSP/rede (`final_step_130.png`, `final_step_153.png`) | ✅ Validado |

---

## 2. Feature Flags & Migrations Aditivas

### Feature Flags Ativas
- **`FEATURE_ADVANCED_FOCUS_MODE = true`** (`app/src/pages/Settings.jsx`): isola o Modo Foco Avançado + Central de Diagnóstico (`E14`), desligável sem afetar a visão básica.

### Migrations & Persistência (100% Aditivas)
1. **Coluna `updated_at` em `flashcards` (`E16.1`, `wasmEngine.js`):** `ALTER TABLE flashcards ADD COLUMN updated_at TEXT` executada de forma idempotente e aditiva; `flashcardsRepo.js` utiliza `FLASHCARD_SELECT` nominal imune à ordem física das colunas.
2. **Vault SQLite Desktop (`E11`, `ADR-0008`):** escrita atômica (`.tmp` → `renameSync`) com rotação `.bak1..3` preservada.
3. **Histórico de Erros Independente (`E14`, `ADR-0011`):** `<userData>/diagnostics/errors.jsonl` + `localStorage('nexomente_error_history_v1')` agora emitindo `appVersion: "1.1.1"`.

---

## 3. Empacotamento Desktop Windows (NSIS)

No Windows PowerShell (raiz do repositório), o script idempotente [`scripts/build-release-win.ps1`](../scripts/build-release-win.ps1) lê automaticamente `1.1.1` de `package.json`, valida Node/npm, `build/icon.png`, modelo GGUF e espaço em disco (≥ 10 GB) e gera o instalador `.exe` + `dist-electron/SHA256SUMS.txt`:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1
```

---

## 4. Plano de Rollout Gradual & Monitoramento Pós-Release
1. **Etapa 1 — Publicação do Código, Tags & CI Completo:** enviar `master` e as tags `e16.1-fechada`, `e16-fechada` e `v1.1.1` para `origin` e confirmar o workflow `.github/workflows/ci.yml` verde no GitHub Actions (incluindo `SCA Audit (Prod Critical)`, `mapa:check`, `eslint`, suíte integral `Vitest` com `jsdom` em Linux e `vite build`).
2. **Etapa 2 — Canário Desktop (Windows):** gerar o instalador `NexoMente Setup 1.1.1.exe` via `scripts/build-release-win.ps1`, validar upgrade aditivo sobre um vault `v1.1.0` (verificando `updated_at` em flashcards e abertura do Grafo 60 FPS) e anexar o `.exe` + `SHA256SUMS.txt` na GitHub Release `v1.1.1`.
3. **Etapa 3 — Monitoramento Contínuo:** acompanhar Sentry (`@sentry/react`), `<userData>/diagnostics/errors.jsonl` (`appVersion: 1.1.1`), alertas de `BUR-26` (Dependabot/SCA) e metas de `docs/goal.md`.

---

## 5. Plano de Rollback Validado
- **Reversão de código:**
  - Retornar à release estável anterior (`v1.1.0`): `git checkout v1.1.0` (ou reverter via `git revert --no-commit v1.1.0..v1.1.1`).
  - Restaurar lockfile exato da versão escolhida com `npm ci --legacy-peer-deps`.
- **Reversão de dados:** a coluna `updated_at` adicionada em `flashcards` é 100% aditiva e tolerada pela `v1.1.0`; backups `.bak1..3` do vault desktop permanecem intactos.
- **Pós-incidente:** abrir `/act` para 5 porquês e registro em `docs/05-buracos.md`.

---

## 6. Evidências Pós-Release (`2026-12-09`)
1. **Publicação em `origin`:** `master` avançado `79dec10..08427d6` com tags `e16.1-fechada`, `e16-fechada` e `v1.1.1` publicadas em `https://github.com/bruno-felipe-conte/nexomente.git`.
2. **GitHub Actions CI (`run #48401322559`):** **`completed / success`** em todas as etapas (`Install dependencies`, `SCA Audit (Prod Critical)`, `Mapa Check`, `Lint`, `Test` completo com `jsdom` no runner Linux, `Build` e `Coverage report`) — URL: `https://github.com/bruno-felipe-conte/nexomente/actions/runs/48401322559`.
3. **Empacotamento Windows NSIS (`build-release-win.ps1`):** identificado que, quando `node_modules/` foi instalado no WSL2 Linux, o PowerShell precisa sincronizar os bindings opcionais `win32-x64-msvc` (`@rolldown/binding-win32-x64-msvc`, `lightningcss-win32-x64-msvc`, `@node-llama-cpp/win-x64*`) via `npm ci --legacy-peer-deps` antes do `npm run build:win`; verificação automática adicionada ao script.
