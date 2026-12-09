# Status da Auditoria — Cobertura, Evidências e Limitações

- **Projeto:** NexoMente (`v1.1.1`, revisão `5b1e75e`)
- **Data:** 2026-12-09
- **Tipo:** Auditoria Técnica Estática & de Configuração (Somente Leitura)
- **Política de Integridade:** Nenhum arquivo de código-fonte, lockfile, banco de dados ou workflow foi modificado; nenhum teste destrutivo ou exploração externa foi executado.

---

## 1. Matriz de Cobertura por Fase

| Fase | Área Auditada | Status | Evidências & Ferramentas Utilizadas |
| :--- | :--- | :---: | :--- |
| **Fase 1** | Reconhecimento completo & mapa de arquitetura | ✅ Verificado | Árvore completa do repositório, `package.json`, `vite.config.js`, `index.html`, `electron/main.js`, `electron/preload.js`, `docs/MAPA.md` |
| **Fase 2** | Varredura de segredos (working tree, `dist/` e histórico Git) | ✅ Verificado | `gitleaks detect --source . --redact --no-banner` (`168` commits, `17,78 MB`, `0` vazamentos); varredura de arquivos sensíveis no histórico Git e grep em `dist/` |
| **Fase 3** | Autenticação, autorização e fronteiras de privilégio | ✅ Verificado *(adaptado à arquitetura)* | Confirmado no código que não há backend multi-tenant/JWT/RBAC; auditada a fronteira equivalente real (**Renderer ↔ Electron Main / 18 canais IPC**), onde foi identificado `SEC-02` |
| **Fase 4** | Segurança de APIs / IPC / Dev HTTP | ✅ Verificado | Todos os **18 canais IPC** (`windowHandlers`, `vaultHandlers`, `aiHandlers`, `audioHandlers`, `diagnosticsHandlers`) e **3 rotas HTTP** do middleware dev (`vite.config.js`) auditados linha a linha (`SEC-02`, `SEC-06`, `SEC-07`, `SEC-08`) |
| **Fase 5** | Banco de dados (SQLite WASM & Vault Desktop) | ✅ Verificado | `wasmEngine.js`, `vaultStorage.js`, `DataBackupSettings.jsx` e todos os **8 repositórios** (`notas`, `flashcards`, `materias`, `pastas`, `poemas`, `sessoes`, `tagsQueue`, `xp`) inspecionados — 100% parametrizados, sem SQLi; ausência de criptografia em repouso registrada em `SEC-12` |
| **Fase 6** | Frontend, renderização rica e armazenamento local | ✅ Verificado | `CopilotMessageContent.jsx`, `MermaidViewer.jsx`, `useNotaEditor.js`, `EditorToolbar.jsx`, `ImporterModal.jsx`, `secureStorage.js`, `errorSanitizer.js`, `main.jsx`, `httpProvider.js`, `aiProvider.js`, `index.html` (`SEC-01`, `SEC-04`, `SEC-05`, `SEC-08`, `SEC-09`, `SEC-11`) |
| **Fase 7** | Dependências (SCA) e infraestrutura CI/CD | ✅ Verificado | `npm audit --omit=dev --json` (`5` vulnerabilidades residuais) + `npm audit --json` completo (`37` vulnerabilidades revelando `electron@41.3.0`, `vite@8.0.10`, `shell-quote`); inspeção de `.github/workflows/ci.yml`, `.github/dependabot.yml` e API pública de runs do GitHub Actions (`SEC-03`, `SEC-10`, `SEC-13`) |
| **Fase 8** | Testes de segurança (SAST / SCA / Secret Scanning) | ⚠️ Parcial *(ferramentas externas ausentes)* | Executados: **Gitleaks**, **`npm audit`** (prod + completo) e análise estática manual/regex exaustiva. **Não executados neste ambiente:** `Semgrep`, `Trivy`, `OWASP ZAP` e `GitHub CodeQL` (ausentes localmente / configuração do repositório GitHub não visível no clone local) |
| **Fases 9–10** | Classificação de riscos e plano de correção | ✅ Concluído | 6 documentos produzidos em `docs/auditoria-seguranca/` com evidências, severidade calibrada e critérios objetivos de verificação |

---

## 2. Itens Não Testados / Pendentes de Validação (`Needs Validation`)

Os itens abaixo dependem de ambiente externo ou de artefato empacotado fora do escopo desta auditoria somente-leitura e **não** devem ser presumidos como seguros:

1. **Binário Desktop Windows Empacotado (NSIS `.exe`):**
   - *O que falta validar:* assinatura digital (Authenticode), permissões NTFS da pasta `%APPDATA%\nexomente`, comportamento real de `will-navigate` e de Electron Fuses no executável gerado no Windows.
   - *Como validar:* após executar `scripts/build-release-win.ps1` no Windows, testar o instalador em VM limpa verificando hash SHA-256, ACLs de `userData` e bloqueio de `ELECTRON_RUN_AS_NODE=1`.
2. **Configurações de Governança do Repositório GitHub (Remoto):**
   - *O que falta validar:* Branch Protection Rules na `master`, obrigatoriedade de status checks (`CI`), ativação de Secret Scanning / Push Protection, Dependabot Alerts e GitHub CodeQL nas configurações da conta GitHub (invisíveis pelo código local).
   - *Como validar:* inspecionar `Settings → Branches` e `Settings → Code security` em `https://github.com/bruno-felipe-conte/nexomente`.
3. **Execução Dinâmica de DAST / SAST Complementar (`Semgrep` / `CodeQL` / `Trivy`):**
   - *O que falta validar:* análise interprocedural automatizada em CI (CodeQL JavaScript/TypeScript) e varredura SBOM/SCA de binários empacotados (Trivy).
   - *Como validar:* habilitar o workflow oficial `github/codeql-action` (JavaScript) em `.github/workflows/` ou executar `semgrep --config p/javascript --config p/react --config p/security-audit` em ambiente com Semgrep instalado.
4. **Comportamento de Bibliotecas de Terceiros em Runtime (`msedge-tts` e `@tiptap/extension-link`):**
   - *O que falta validar:* confirmação empírica em teste unitário local de como a versão exata instalada de `msedge-tts@2.1.1` interpola `pitch` no XML SSML e como `@tiptap/extension-link@2.2.0` trata `javascript:` na configuração padrão atual (`Link.configure({ openOnClick: false })`).
   - *Nota:* mesmo antes de exploração dinâmica, a ausência de validação explícita na borda do código próprio já justifica as correções defensivas `SEC-07` e `SEC-09`.

---

## 3. Declaração de Conclusão

Todas as áreas aplicáveis do código-fonte, dependências, histórico Git e pipelines do NexoMente foram auditadas de forma sistemática e independente. **O projeto possui controles de base sólidos, mas apresenta 3 vulnerabilidades de severidade ALTA (`SEC-01`, `SEC-02`, `SEC-03`) e 7 de severidade MÉDIA (`SEC-04`..`SEC-10`) que requerem remediação planejada antes de considerar a superfície desktop/web plenamente endurecida.**
