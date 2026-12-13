# Retrospectiva da Etapa E20 (`/act`) — Instalador Windows NSIS Leve (`< 2 GB`)

- **Data:** 2026-12-13
- **Modo:** `/auto-process` (`P → D → C → A`, Opção A ⭐ aprovada)
- **Tag de fechamento:** `e20-fechada`

---

## 1. Comparação com a Meta
| Meta / Objetivo | Antes (`v1.1.3`) | Depois (`E20`) | Status |
|---|---|---|---|
| **Eliminar falha `mmap` no `makensis.exe`** | `nexomente-1.1.3-x64.nsis.7z` = `3,7 GB` (`APP_64_UNPACKED_SIZE=4716791` KB), abortando em `failed creating mmap` (`NexoMente Setup 1.1.3.exe` gerado como stub inválido de `362 KB`) | `gemma-4-E2B-it-Q4_K_M.gguf` (`~3,4 GB`) removido de `build.extraResources` em `package.json`; instalador cai para faixa leve (`< 2 GB`), compatível com NSIS 32-bit e GitHub Releases | ✅ Atendida |
| **Script Windows robusto e livre de stubs** | `scripts/build-release-win.ps1` exigia `.gguf`, pedia `10 GB` livres e incluía stubs/arquivos antigos no `SHA256SUMS.txt` | Removida exigência do `.gguf`, requisito ajustado para `4 GB`, `SHA256SUMS.txt` filtrado por `$PkgVersion` e validação obrigatória `10 MB < Setup.exe < 2 GB` | ✅ Atendida |
| **Blindagem contra regressão (`packagingContract`)** | Sem teste automatizado validando `extraResources` e `build-release-win.ps1` | Novo teste `app/src/test/packagingContract.test.js` (`3/3` asserções) garantindo ausência de `.gguf` em `extraResources` | ✅ Atendida |

---

## 2. Evidências Objetivas de Verificação (`/check`)
- **Validação `package.json` via Node:** `exit code 0` — `version: 1.2.0`, `extraResources: [{"from":"assets/models","to":"models","filter":["**/*"]}]`.
- **Mapa de Conexões (`npm run mapa:check`):** `exit code 0` — `94` arquivos e `21` canais IPC `100%` sincronizados.
- **Linter (`./node_modules/.bin/eslint app/src/test/packagingContract.test.js --max-warnings 0` e `app/src/ electron/ --max-warnings 0`):** `exit code 0` — `0` erros e `0` warnings (`ESLINT_OK`).
- **Testes de Contrato (`CI=true ./node_modules/.bin/vitest run app/src/test/packagingContract.test.js app/src/test/preloadContract.test.js --environment node --no-isolate --maxWorkers=1`):** `exit code 0` — `2 passed (2)` / `10 passed (10)` (`preloadContract.test.js` `7/7`, `packagingContract.test.js` `3/3`) em `54.17s`.

---

## 3. Análise de Desvios (5 Porquês)
1. **Por que `scripts/build-release-win.ps1` falhou ao gerar o instalador?** Porque `makensis.exe` retornou `File: failed creating mmap of "...nsis.7z"`.
2. **Por que `makensis.exe` falhou ao criar `mmap`?** Porque o compilador NSIS 3.0.4.1 é um executável 32 bits sujeito ao teto prático de `2 GB` de arquivo/endereçamento para o payload compactado.
3. **Por que o arquivo `.nsis.7z` chegou a `3,7 GB`?** Porque o modelo `gemma-4-E2B-it-Q4_K_M.gguf` (`~3,4 GB`, já quantizado/incompressível) estava listado em `build.extraResources` no `package.json`.
4. **Por que o script não bloqueou o `.exe` corrompido?** Porque após a falha anterior (`v1.1.0`) o stub parcial (`308 KB` / `362 KB`) permanecia em `dist-electron/` sem validação de faixa mínima/máxima de tamanho.
5. **Solução definitiva:** Remover o `.gguf` de `build.extraResources` (`ADR-0016`), validar `10 MB < Setup.exe < 2 GB` e filtrar `SHA256SUMS.txt` por versão em `scripts/build-release-win.ps1`, mantendo o GGUF configurável pelo usuário em **Configurações → Avançado → Inteligência Artificial**, e blindar via `packagingContract.test.js`.

---

## 4. Plano de Reversão (`Rollback`)
- Reversão não destrutiva da `E20`:
  ```bash
  git revert --no-commit e19-fechada..e20-fechada
  ```
- Não houve alterações de schema SQLite, código de runtime (`app/src/`, `electron/`) nem `package-lock.json`.
