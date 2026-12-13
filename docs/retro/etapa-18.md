# Retrospectiva — Etapa E18 (Hardening de Runtime Electron/Vite, Electron Fuses, Backup Cifrado & `execFileSync`)

- **Etapa:** `E18`
- **Data de fechamento:** 2026-12-13
- **Tag de fechamento:** `e18-fechada`
- **ADR de referência:** [ADR-0014](../adr/0014-hardening-runtime-electron-fuses-e18.md)
- **Itens de dívida encerrados:** `BUR-27` (`SEC-03`), `BUR-28` (`SEC-12`, `SEC-13`)

---

## 1. Metas vs. Resultados

| Meta (`docs/goal.md`) | Resultado Observado | Status |
|---|---|---|
| `RF-E18-01`: Upgrade `electron`, `vite`, `electron-builder` e transitivas dev zerando `high`/`critical` em `electron` & `vite` | `electron@45.7.0`, `vite@8.4.2`, `electron-builder@26.18.1`, `@electron/fuses@2.1.3` + `npm audit fix --legacy-peer-deps`; `0` CVEs `high`/`critical` em `electron` e `vite` | ✅ Atingida |
| `RF-E18-02`: Gate SCA dedicado no CI para `electron` e `vite` | Step `SCA Audit (Electron & Vite High/Critical)` adicionado ao `.github/workflows/ci.yml`; saída local `ELECTRON_VITE_SCA_OK` (exit `0`) | ✅ Atingida |
| `RF-E18-03`: `@electron/fuses` via `afterPack` | `scripts/afterPack-fuses.js` configurado com `RunAsNode=false`, `EnableNodeCliInspectArguments=false`, `OnlyLoadAppFromAsar=true`, `EnableCookieEncryption=true` | ✅ Atingida |
| `RF-E18-04`: Backup cifrado opt-in por senha + retrocompatibilidade | `app/src/lib/storage/backupCrypto.js` (`nexomente-enc-v1`, AES-256-GCM + PBKDF2-SHA256 `250000` iterações) + UI em `DataBackupSettings.jsx` + i18n `pt-BR`/`en-US`/`es-ES` | ✅ Atingida |
| `RF-E18-05`: `hardwareDetector.js` sem `execSync` | Migrado para `execFileSync` (`shell: false`, args array) com `--format=csv,noheader` | ✅ Atingida |
| `RNF-E18-01`: Checks estáticos, testes, build e browser ao vivo | `mapa:check` 100%, `eslint` 0/0, `node --check` 17/17, `vitest` (`securityE18` 4/4 + regressão 29/29), `vite build` (`323K`), browser ao vivo 0 erros | ✅ Atingida |

---

## 2. Evidências do `/check`

- **SCA (`npm audit`):**
  - `npm audit --omit=dev --audit-level=critical` → exit `0` (`5` itens upstream de `BUR-26` permanecem fora de `critical`: `2 low` `katex`, `2 moderate` `vosk-browser -> uuid`, `1 high` `tar`).
  - Gate `electron`/`vite` (`high`/`critical`) → `ELECTRON_VITE_SCA_OK` (exit `0`).
- **Mapa & Qualidade Estática:**
  - `npm run mapa:check` → exit `0` (`93` arquivos, `21` canais IPC 100% sincronizados).
  - `npx eslint app/src/ electron/ --max-warnings 0` → exit `0` (`0` erros, `0` warnings).
  - `node --check` → `17/17 OK` (`electron/main.js`, `electron/preload.js`, `electron/logger.js`, `electron/ai/hardwareDetector.js`, `electron/ipc/*.js`, `electron/ipc/utils/*.js`, `scripts/afterPack-fuses.js`).
- **Testes Automatizados (`vitest` `--environment node --no-isolate --maxWorkers=1`):**
  - `app/src/test/securityE18.test.js` → `4/4` passaram (`backupCrypto` AES-256-GCM + PBKDF2, detecção legado/cifrado, `afterPack-fuses.js`, `hardwareDetector.js` `execFileSync`).
  - Suítes de regressão (`i18nParity`, `securityE17`, `cytoscapeLifecycleE17`, `preloadContract`, `diagnosticsStorage`, `performanceAndFixesE16`, `srsParity`) → `29/29` passaram.
  - *Nota de ambiente:* suíte integral em `jsdom` sobre `/mnt/c` (WSL2 9p) excede `START_TIMEOUT` de 60s do Vitest e será validada no runner Linux do GitHub Actions após o push aprovado.
- **Build & Navegador ao Vivo (`http://localhost:5174/`, `1280×800`):**
  - `npx vite build` (`vite 8.4.2`) → exit `0`, bundle principal `dist/assets/index-CWY4b56x.js` com `323K` (`< 600 kB`).
  - Navegação verificada em `Dashboard`, `Notas` (editor TipTap ativo), `Grafo` (`20 nós • 107 conexões`) e `Configurações → Avançado → Dados & Backup` (`[data-testid="backup-encrypt-toggle"]` e `[data-testid="backup-encrypt-password"]` visíveis e funcionais): `0` erros de console, `0` `pageerror`, `0` violações de CSP, `0` falhas de rede.

---

## 3. Análise 5 Porquês (Causa Raiz dos Riscos Fechados)

1. **Por que `electron@41` e `vite@8.0.10` acumulavam `high`/`critical` sem bloqueio no CI?** Porque o gate anterior usava `--omit=dev`, ocultando `devDependencies` críticas para o empacotamento e servidor de desenvolvimento.
2. **Por que o upgrade não foi feito na E17?** Para isolar o risco de breaking change de major do Electron/Vite em uma onda própria (`E18`), mantendo `E17` cirúrgica.
3. **Por que havia risco de abuso de `ELECTRON_RUN_AS_NODE` / `--inspect` no pacote Windows?** Porque os Electron Fuses padrão vinham habilitados e não havia hook `afterPack` travando os bits no binário empacotado.
4. **Por que backups JSON ficavam em texto claro?** Porque não havia envelope criptográfico autenticado no navegador (`WebCrypto` AES-256-GCM) para usuários que desejam proteger notas sensíveis em disco/nuvem.
5. **Por que `hardwareDetector.js` usava `execSync` com `--format:csv,noheader`?** Por herança de comando shell string; além do risco de subshell, o flag correto do `nvidia-smi` usa `=` (`--format=csv,noheader`).

---

## 4. Plano de Reversão

- **Código/Dependências:** `git revert` dos commits da `E18` ou checkout na tag anterior `v1.1.2` (`e17-fechada`), seguido de `npm ci` para restaurar o `package-lock.json` anterior.
- **Backups do usuário:** formato `nexomente-enc-v1` é opt-in; backups legados em JSON continuam sendo restaurados normalmente sem migração destrutiva.
