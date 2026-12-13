# ADR-0014: Upgrade de Runtime Electron/Vite, Electron Fuses, Gate SCA Estendido & Backup Cifrado (`E18`)

- **Data:** 2026-12-13
- **Status:** Aceita
- **Etapa:** `E18` (`BUR-27` / `BUR-28` / `SEC-03`, `SEC-12`, `SEC-13`)

## Contexto
A Auditoria Master de Segurança (`docs/auditoria-seguranca/INVENTARIO_DE_RISCOS.md`) registrou dois blocos remanescentes para onda dedicada após o fechamento da `E17`:
1. **`BUR-27` (`SEC-03`):** `electron@41.3.0` (16 advisories, incluindo bypass de sandbox em popups e leitura cross-origin), `vite@8.0.10`, `electron-builder@26.8.1` e transitivas dev (`shell-quote`, `undici`, `zod`, `extract-zip`, `@xmldom/xmldom`) estavam ocultos do gate `--omit=dev` no CI.
2. **`BUR-28` (`SEC-12` / `SEC-13`):** ausência de **Electron Fuses** no empacotamento desktop, ausência de criptografia opt-in para backups `.json` portáteis e uso de `execSync` com flag malformada (`--format:csv,noheader`) em `electron/ai/hardwareDetector.js`.

## Decisão
1. **Upgrade coordenado de Runtime & Build (`BUR-27`):** atualizar `electron` (`^45.7.0`), `vite` (`^8.4.2`), `electron-builder` (`^26.18.0`) e aplicar `npm audit fix --legacy-peer-deps` controlado para zerar advisories altos/críticos em `electron`, `vite`, `electron-builder`, `shell-quote`, `undici`, `zod` e `@xmldom/xmldom`, preservando `katex@0.16.x` + `@tiptap/extension-mathematics@3.x` (`BUR-26`) sem quebra de API.
2. **Gate SCA Estendido no CI (`.github/workflows/ci.yml`):** além de `npm audit --omit=dev --audit-level=critical`, executar passo dedicado validando via `npm audit --json` que `electron` e `vite` possuem `0` vulnerabilidades `high` ou `critical`.
3. **Electron Fuses no Empacotamento (`BUR-28` / `SEC-12`):** instalar `@electron/fuses` e configurar hook `afterPack` (`scripts/afterPack-fuses.js`) no `package.json` desativando `RunAsNode`, `EnableNodeCliInspectArguments` e ativando `OnlyLoadAppFromAsar` + `EnableCookieEncryption`.
4. **Backup Cifrado Opt-In (`SEC-12`) & `execFileSync` (`SEC-13`):** implementar `app/src/lib/storage/backupCrypto.js` (AES-256-GCM + PBKDF2 SHA-256 `250.000` iterações com salt e IV aleatórios) integrado a `DataBackupSettings.jsx` mantendo 100% de retrocompatibilidade com backups `.json` legados; migrar `hardwareDetector.js` para `execFileSync` (`shell: false`) corrigindo `--format=csv,noheader`.

## Consequências
- **Positivas:** Fecha 100% dos achados acionáveis da Auditoria Master (`SEC-01..SEC-13`, restando apenas `BUR-26` upstream monitorado para futura migração TipTap v3 / STT).
- **Trade-offs:** O upgrade major de `electron` (`41 → 45`) exige rebuild dos bindings nativos no Windows (`npm ci --legacy-peer-deps` já automatizado em `scripts/build-release-win.ps1`) antes do empacotamento NSIS.
