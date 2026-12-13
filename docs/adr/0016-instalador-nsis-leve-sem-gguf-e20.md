# ADR-0016: Instalador Windows NSIS Leve Sem Modelo GGUF Embutido (`E20`)

- **Data:** 2026-12-13
- **Status:** Aceita
- **Etapa:** `E20`

## Contexto
Durante o empacotamento Windows com `scripts/build-release-win.ps1` (`npm run build:win`), o `electron-builder` concluiu o `vite build` e montou `dist-electron\win-unpacked\NexoMente.exe`, porém o compilador NSIS (`makensis.exe` 3.0.4.1, arquitetura 32 bits) abortou com:

```text
File: failed creating mmap of "C:\Users\bruno\Documents\nexomente\dist-electron\nexomente-1.1.3-x64.nsis.7z"
```

A causa raiz foi a inclusão do arquivo `electron/models/gemma-4-E2B-it-GGUF/gemma-4-E2B-it-Q4_K_M.gguf` (**~3,4 GB**, já quantizado e pouco compressível) em `build.extraResources` no `package.json`. O pacote compactado `*.nsis.7z` atingiu **3,7 GB** (`APP_64_UNPACKED_SIZE=4716791` KB ≈ `4,7 GB`), ultrapassando o teto rígido de **2 GB** para `mmap` em executáveis 32 bits do NSIS — além de exceder o limite de **2 GB por arquivo anexo** no GitHub Releases.

## Decisão (Opção A ⭐)
1. Remover o bloco `electron/models/gemma-4-E2B-it-GGUF` / `gemma-4-E2B-it-Q4_K_M.gguf` de `build.extraResources` em `package.json`, mantendo apenas `assets/models` nos recursos embutidos e preservando `!electron/models/**/*` em `build.files`.
2. Atualizar `scripts/build-release-win.ps1`:
   - Remover a exigência obrigatória do arquivo `.gguf` em `$requiredFiles` (manter `package.json` e `build\icon.png`) e ajustar o espaço mínimo em disco para `4 GB`.
   - Filtrar o inventário de `SHA256SUMS.txt` para considerar apenas artefatos da versão atual (`$PkgVersion`), ignorando `SHA256SUMS.txt`, `*.__uninstaller.exe` e `builder-*.yml`.
   - No modo `installer`, validar explicitamente que `NexoMente Setup ${PkgVersion}.exe` exista e possua tamanho estritamente entre `10 MB` e `2 GB` (impedindo publicação acidental de stub abortado).
3. Manter o carregamento do modelo GGUF local 100% configurável em runtime pelo usuário em **Configurações → Avançado → Inteligência Artificial** (ou por cópia manual externa se desejado).
4. Adicionar teste automatizado de contrato (`app/src/test/packagingContract.test.js`) impedindo regressões no `package.json` e em `scripts/build-release-win.ps1`.

## Consequências
- **Positivas:** o instalador `NexoMente Setup <versao>.exe` reduz de >3,7 GB (inviável) para ~150–250 MB, compilando com segurança no NSIS 32-bit e cabendo com folga no limite de 2 GB do GitHub Releases.
- **Negativas / Trade-off:** o modelo GGUF de 3,4 GB não vem pré-empacotado no `.exe` único; usuários offline que quiserem o LLM embarcado configuram o caminho do `.gguf` na tela Avançada de IA ou usam o modo portátil caso empacotem localmente com o modelo externo.

## Plano de Rollback
Reverter o commit da `E20` (`git revert <commit-e20>`) caso se deseje voltar à geração exclusiva de pacote portátil (`-Mode desktop`) com o GGUF embarcado.
