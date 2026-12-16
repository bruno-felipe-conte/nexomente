# Checklist & Plano de Release — NexoMente `v1.3.2` (Etapa `E23` — Blindagem Cytoscape & Filtro HMR Dev)

- **Data:** 2026-12-16
- **Baseline de código:** tag fechada `e23-fechada` (`9d40df3`), sobre `v1.3.1` (`d31db8b`), branch `master`
- **Versão SemVer:** `1.3.2` (`package.json`, `package-lock.json`, `errorCenter.js`, `errorExport.js`, `README.md`, `docs/mapa.json`)
- **Escopo consolidado (`E23` — tag `e23-fechada`):**
  - **Eliminação definitiva de `Cannot read properties of null (reading 'notify')` no Cytoscape (`RF-E23-01`, `ADR-0019`):** `forceLayout` em `app/src/pages/Graph.jsx` migrado para `animate: animate ? 'end' : false`, rastreamento de `dragfree` em `layoutRunRef` e neutralização pós-`destroy()` (`neutralizeDestroyedCy` + `NOOP_RENDERER`) em `app/src/components/graph/cyLifecycle.js`.
  - **Filtro estrito de ruído HMR de desenvolvimento (`RF-E23-02`):** `isTransientViteHmrNoise` em `app/src/core/errorCenter.js` descarta exclusivamente rejeições transitórias do WebSocket `/@vite/client` (`send was called before connect` e `Cannot read properties of undefined (reading 'send')`) sem suprimir erros reais da aplicação.
  - **Qualidade & testes (`RNF-E23-01`):** novos testes unitários em `cytoscapeLifecycleE17.test.js` (`4/4`) e `errorCenter.test.js` (`6/6`), totalizando **543 testes verdes em 63 suítes**.

---

## 1. Pré-voo da Release `v1.3.2` (`2026-12-16`)

| Item | Evidência / Artefato | Status |
|---|---|---|
| **Etapa fechada (`/check` + `/act`)** | Tag `e23-fechada` (`9d40df3`) e relatório `docs/retro/etapa-23.md` | ✅ Validado |
| **Versão SemVer** | `package.json`, `package-lock.json` (`1.3.2`), `errorCenter.js`, `errorExport.js` e `README.md` validados via Node (`exit code 0`) | ✅ Validado |
| **Changelog** | `CHANGELOG.md` atualizado com seção `[1.3.2] — 2026-12-16` | ✅ Validado |
| **Integridade do Mapa (`npm run mapa:check`)** | `96` arquivos e `22` canais IPC `100%` sincronizados (`exit code 0`) | ✅ Validado |
| **Linter (`eslint app/src/ electron/ --max-warnings 0`)** | `0` erros e `0` warnings em todo o projeto (`exit code 0`) | ✅ Validado |
| **Suíte Completa de Testes (`vitest run`)** | `63 passed (63)` suítes / `543 passed (543)` testes em `35.68s` (`exit code 0`) | ✅ Validado |
| **Build de Produção (`vite build`)** | Bundle de produção gerado sem erros (`exit code 0`) | ✅ Validado |

---

## 2. Plano de Rollback

- **Migrations:** nenhuma alteração de schema SQLite nem de canais IPC.
- **Rollback validado:** `git checkout v1.3.1` ou `git revert --no-commit v1.3.1..v1.3.2`.

---

## 3. Empacotamento Windows (Opcional para gerar instalador `1.3.2`) & GitHub Release

1. **Gerar `NexoMente Setup 1.3.2.exe` + `SHA256SUMS.txt`:**
   ```powershell
   cd "C:\Users\bruno\Documents\nexomente"
   powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1
   ```
2. **Anexar na GitHub Release `v1.3.2`:**
   - https://github.com/bruno-felipe-conte/nexomente/releases/new?tag=v1.3.2
