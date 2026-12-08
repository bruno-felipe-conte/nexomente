# Checklist & Plano de Release — NexoMente `v1.1.0`

- **Data:** 2026-12-07
- **Baseline de código:** commit `79dec10` (tag `v1.1.0`, baseado em `e9759d6` / tag `e15-fechada`), branch `master` sincronizada com `origin/master`
- **Versão SemVer:** `1.1.0` (`package.json`)
- **Status:** ✅ Código e tags publicados em `origin` (`CI - passing` + página GitHub Release `v1.1.0` HTTP 200); empacotamento Windows NSIS pronto via `scripts/build-release-win.ps1` para execução no Windows PowerShell e anexo do `.exe` na GitHub Release `v1.1.0`.

---

## 1. Pré-voo da Release `v1.1.0`

| Item | Evidência / Artefato | Status |
|---|---|---|
| **Etapa fechada (`/check` + `/act`)** | Tag `e15-fechada` (`e9759d6`), retrospectiva em `docs/retro/etapa-15.md` | ✅ Validado |
| **Versão SemVer** | `package.json` = `1.1.0`, tag local `v1.1.0` | ✅ Validado |
| **Changelog** | `CHANGELOG.md` atualizado com seção `[1.1.0] — 2026-12-07` e `[0.2.0]` histórico | ✅ Validado |
| **Documentação (`README.md`)** | Métricas (`504` testes / `55` suítes, `18` canais IPC, `0` warnings ESLint, Vault atômico + `sandbox: true`) sincronizadas | ✅ Validado |
| **CI/CD (`.github/workflows/ci.yml`)** | Node `22`, `npm run mapa:check` e `npx eslint app/src/ electron/ --max-warnings 0` | ✅ Validado |
| **Integridade do Mapa (`npm run mapa:check`)** | `89` arquivos e `18` canais IPC `100%` sincronizados (`exit code 0`) | ✅ Validado |
| **Linter (`npx eslint app/src/ electron/ --max-warnings 0`)** | `0` erros e `0` warnings (`exit code 0`) | ✅ Validado |
| **Sintaxe Electron Main/Preload (`node --check`)** | `main.js`, `preload.js`, `logger.js` e `electron/ipc/*.js` válidos (`NODE_CHECK_OK`, `exit code 0`) | ✅ Validado |
| **Testes de Contrato/i18n/Smoke + Suíte `E15`** | Pré-voo: `3/3` arquivos / `19/19` testes (`preloadContract` 6, `i18nParity` 2, `smoke` 11); suíte `E15`: `55/55` arquivos / `504/504` testes | ✅ Validado |
| **Build de Produção (`npx vite build`)** | `dist/assets/index-Dlb2ZHAb.js` = `335.89 kB` (`gzip: 109.29 kB`), `< 600 kB`, `0` avisos `INEFFECTIVE_DYNAMIC_IMPORT`, concluído em `2m` (`exit code 0`) | ✅ Validado |
| **Auditoria de Segredos / Binários nos Commits** | Zero `.env`, `.sqlite`, `.pem`, `.key` nos commits à frente; `llama-3.2-1b.gguf` apenas removido em `010b0ba` (`e9-fechada`); `electron/models/` e `*.gguf` no `.gitignore` | ✅ Validado |
| **Auditoria SCA (`npm audit --omit=dev`)** | `16` vulnerabilidades em dependências de produção (`4` críticas, `7` altas, `3` moderadas, `2` baixas) registradas em `docs/05-buracos.md` como **`BUR-25`** para `E16` (sem alterar lockfile pós-`e15-fechada`) | ⚠️ Registrado (`BUR-25`) |

---

## 2. Feature Flags & Migrations Aditivas

### Feature Flags Ativas
- **`FEATURE_ADVANCED_FOCUS_MODE = true`** (`app/src/pages/Settings.jsx`): isola o Modo Foco Avançado (acordeões técnicos + seção de Diagnóstico `E14`). Em caso de regressão de interface nas configurações avançadas, pode ser desligada isoladamente (`false`) restaurando somente a visão básica.

### Migrations & Persistência (100% Aditivas)
1. **Vault SQLite Desktop (`E11`, `ADR-0008`):** `nexomente-vault.sqlite` em `app.getPath('userData')` via `vault:load`/`vault:save`/`vault:purge` com escrita atômica (`.tmp` → `renameSync`), rotação de 3 backups (`.bak1`, `.bak2`, `.bak3`) e migração aditiva de IndexedDB/`localStorage` na 1ª execução desktop sem apagar a origem.
2. **Histórico de Erros Independente (`E14`, `ADR-0011`):** `<userData>/diagnostics/errors.jsonl` (rotação `.bak.jsonl` acima de `2 MB`) e `localStorage('nexomente_error_history_v1')` (ring-buffer `500` itens / `30 dias`), desacoplados do SQLite para sobreviver a falhas de abertura do banco principal.
3. **Chaves Cifradas (`E12`, `ADR-0009`):** `secureStorage` (`enc:v1:` AES-GCM) com migração automática das chaves legadas em texto claro no `localStorage`.

---

## 3. Empacotamento Desktop Windows (NSIS)

O ambiente atual (WSL2 Linux) não possui `wine` instalado e o modelo local `electron/models/gemma-4-E2B-it-GGUF/gemma-4-E2B-it-Q4_K_M.gguf` (`3.427.880.384` bytes / ~3,4 GB) encontra-se em `/mnt/c`. Portanto, o empacotamento Windows deve ser gerado nativamente no **Windows PowerShell** na raiz do repositório usando o script idempotente [`scripts/build-release-win.ps1`](../scripts/build-release-win.ps1), que valida Node.js/npm, `build/icon.png`, o modelo GGUF local e ≥ 10 GB livres antes de gerar os artefatos e o arquivo `dist-electron/SHA256SUMS.txt`:

```powershell
# Gerar instalador Windows NSIS (.exe) + dist-electron/SHA256SUMS.txt
powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1

# Opcional: gerar apenas diretório portátil win-unpacked/ em dist-electron/
powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1 -Mode desktop
```

Equivalentes diretos npm:
```powershell
npm run build:desktop
npm run build:win
```

---

## 4. Plano de Rollout Gradual & Monitoramento Pós-Release

1. **Etapa 1 — Publicação do Código & CI (`origin/master` + tags):**
   - Após `"aprovado"` explícito, publicar `master` e tags (`v1.1.0` e `e8-fechada..e15-fechada`) e confirmar workflow `CI` (`.github/workflows/ci.yml`) verde no GitHub Actions.
2. **Etapa 2 — Canário Desktop (Máquina Piloto):**
   - Gerar instalador via `npm run build:win`, criar GitHub Release `v1.1.0` em rascunho/pré-release e validar instalação limpa + migração aditiva de vault (`.sqlite` + `.bak1`) + abertura do painel `Configurações → Avançado → Diagnóstico & Histórico de Erros`.
3. **Etapa 3 — Liberação Geral & Monitoramento:**
   - Promover a release no GitHub.
   - Monitorar crash reporting (`@sentry/react`), logs em `<userData>/diagnostics/errors.jsonl`, exportações diagnósticas (`schemaVersion: 1.0.0`) e atendimento contínuo das metas de `docs/goal.md`.

---

## 5. Plano de Rollback Validado

- **Reversão de código:**
  - Retornar à etapa anterior estável (`e14-fechada`): `git checkout e14-fechada`
  - Ou reverter em nova revisão sem reescrever histórico: `git revert --no-commit e14-fechada..e15-fechada`
- **Reversão de dados Desktop:** restaurar `nexomente-vault.sqlite.bak1` (ou `.bak2`/`.bak3`) em `app.getPath('userData')`; o snapshot prévio no IndexedDB permanece preservado.
- **Reversão de UI Avançada:** alterar `FEATURE_ADVANCED_FOCUS_MODE = false` em `app/src/pages/Settings.jsx`.
- **Pós-incidente:** abrir `/act` para análise de 5 porquês e registro em `docs/05-buracos.md`.

---

## 6. Evidências Executadas no Pré-voo (`2026-12-07`)

1. **`npm run mapa:check`:** `exit code 0` — `89` arquivos e `18` canais IPC `100%` sincronizados.
2. **`npx eslint app/src/ electron/ --max-warnings 0`:** `exit code 0` — `0` erros e `0` warnings.
3. **`node --check` (`electron/main.js`, `electron/preload.js`, `electron/logger.js`, `electron/ipc/*.js`):** `exit code 0` (`NODE_CHECK_OK`).
4. **`CI=true npx vitest run app/src/test/preloadContract.test.js app/src/test/i18nParity.test.js app/src/test/smoke.test.jsx --maxWorkers=2`:** `exit code 0` — `3 passed (3)` / `19 passed (19)` em `244.66s` (complementando a suíte integral `55/55` / `504/504` executada no fechamento da `e15-fechada`).
5. **`npx vite build`:** `exit code 0` (concluído em `2m`) — `dist/assets/index-Dlb2ZHAb.js` = `335.89 kB` (`gzip: 109.29 kB`), `0` ocorrências de `INEFFECTIVE_DYNAMIC_IMPORT`.
6. **`npm audit --omit=dev --audit-level=high`:** `16` vulnerabilidades reportadas (`2` low, `3` moderate, `7` high, `4` critical), registradas em `docs/05-buracos.md` (`BUR-25`) para tratamento na `E16` sem alterar o lockfile congelado da `e15-fechada`.

---

## 7. Evidências Pós-Release (`2026-12-07` — `/auto-process`)

1. **Publicação em `origin`:** `master` em `79dec10` e tags remotas (`v1.1.0`, `e8-fechada..e15-fechada`, `pre-e13-limpeza`) verificadas via `git ls-remote --tags origin`.
2. **GitHub Actions CI:** badge oficial `https://github.com/bruno-felipe-conte/nexomente/actions/workflows/ci.yml/badge.svg` confirmado como **`CI - passing`** (`chore(release)` concluído).
3. **GitHub Release `v1.1.0`:** URL `https://github.com/bruno-felipe-conte/nexomente/releases/tag/v1.1.0` respondendo `HTTP 200`, pronta para receber o anexo `.exe` NSIS e `dist-electron/SHA256SUMS.txt` gerados via `scripts/build-release-win.ps1`.
4. **Validação Local Pós-Release:** `npm run mapa:check` (`89` arquivos / `18` IPC), `npx eslint app/src/ electron/ --max-warnings 0` (`0` erros / `0` warnings) e `node --check` em `electron/` aprovados (`exit code 0`).
5. **Monitoramento Ao Vivo (`E14`):** smoke check no navegador em `http://localhost:5174/?tab=settings` (`1280×800`) com **Configurações → Avançado → Diagnóstico & Histórico de Erros** aberto (`Total registrado: 13`, controles de exportação JSON/MD e filtros operacionais, sem cortes visuais e `0` erros de console/rede).

## 8. Comandos para Publicação do Instalador Windows

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1
```
Em seguida, anexar o instalador `.exe` gerado em `dist-electron/` e `dist-electron/SHA256SUMS.txt` em:
- https://github.com/bruno-felipe-conte/nexomente/releases/tag/v1.1.0
