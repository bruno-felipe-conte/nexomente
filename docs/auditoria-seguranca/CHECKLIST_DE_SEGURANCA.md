# Checklist de Segurança — NexoMente (Auditorias Futuras & Pré-Release)

> Lista prática e reutilizável para validar todas as fronteiras de confiança do NexoMente antes de cada fechamento de etapa (`/check`) e release (`/release`).

---

## 1. Segredos, Credenciais & Privacidade
- [ ] Rodar `gitleaks detect --source . --redact --no-banner` com **`0` vazamentos** em todo o histórico Git e working tree.
- [ ] Confirmar ausência de `.env`, `.pem`, `.key`, `.sqlite`, `.db`, `.gguf` no `git status` e no diff `origin/master..HEAD`.
- [ ] Confirmar ausência de API keys ou tokens reais no bundle compilado `dist/`.
- [ ] Verificar que `errorSanitizer.js` continua redigindo `sk-*`, `AIza*`, `gsk_*`, `Bearer`, JWT e caminhos `/home/*`, `/Users/*`, `C:\Users\*` antes de persistir ou exportar diagnósticos.
- [ ] Confirmar que `secureStorage` usa `electron.safeStorage` no Desktop e **nunca** faz fallback silencioso para texto plano no Web.
- [ ] Se `VITE_SENTRY_DSN` for habilitado, confirmar `sendDefaultPii: false`, `beforeSend` com `sanitizeDiagnosticData()` e consentimento explícito.

## 2. Isolamento Electron (Main ↔ Preload ↔ Renderer)
- [ ] `BrowserWindow.webPreferences`: confirmar `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- [ ] `setWindowOpenHandler`: confirmar bloqueio de novos popups (`{ action: 'deny' }`) e validação via `new URL(url)` permitindo somente `https:` (e `http:` se estritamente necessário) em `shell.openExternal`.
- [ ] `will-navigate`: confirmar bloqueio de qualquer navegação fora do `dist/index.html` exato em produção (nunca `url.startsWith('file://')` genérico) e origem exata em dev.
- [ ] `onHeadersReceived` / CORS: confirmar comparação exata de `new URL(origin).origin` (nunca `.startsWith()`), escopo restrito ao app e ausência de `Access-Control-Allow-Credentials: true` global.
- [ ] Todos os canais `ipcMain.handle(...)` validam `event.senderFrame?.url` (origem confiável).
- [ ] `preload.js`: expor apenas API fechada via `contextBridge` (nunca expor `ipcRenderer` bruto); manter allowlist `ai:stream:*` para listeners.
- [ ] Electron Fuses configurados no empacotamento (`RunAsNode=false`, `EnableNodeCliInspectArguments=false`, `OnlyLoadAppFromAsar=true`).

## 3. Validação de Entrada & Limites nos Handlers IPC e Middleware Dev
- [ ] `config:get` / `config:set` / `app:getPath`: manter allowlists estritas e limite de 64 KB + escrita atômica (`.tmp` + rename).
- [ ] `vault:save`: validar tipo binário, magic header `SQLite format 3\0`, teto de tamanho e escrita atômica com rotação `.bak1..3`.
- [ ] `ai:embeddedChat`: confinamento de modelo usando `fs.realpathSync()` (imune a symlinks), limites rígidos em `maxTokens` e tamanho de `messages`, rate limit por `event.frameId`.
- [ ] `audio:synthesizeSpeech`: allowlist de vozes, regex estrita para `pitch` (`/^[+-]?\d{1,3}Hz$/`), clamp em `rate`, limite em `text.length` e limite de memória no `audioCache`.
- [ ] `vite.config.js` (dev middleware): validar `Origin`/`Host`, exigir `Content-Type: application/json`, limitar body (≤ `256 KB`) e não expor caminhos absolutos do disco.

## 4. XSS, HTML/SVG/LaTeX & CSP
- [ ] Todo uso de `dangerouslySetInnerHTML` (`CopilotMessageContent.jsx`, `MermaidViewer.jsx` e quaisquer futuros componentes) passa obrigatoriamente por `DOMPurify.sanitize(...)`.
- [ ] KaTeX configurado com `trust: false`, `maxExpand`, `maxSize` e fallback de erro renderizado como texto puro (jamais HTML cru).
- [ ] Mermaid configurado com `securityLevel: 'strict'` + `DOMPurify({ USE_PROFILES: { svg: true } })`.
- [ ] TipTap (`EditorToolbar`, `useNotaEditor`, `ImporterModal`): allowlist de protocolos (`http:`, `https:`, `mailto:`), sanitização na entrada (`setContent` / importação `.md`) e inserção estruturada (sem concatenação de string HTML).
- [ ] CSP alinhada em **`index.html`** e **`electron/main.js`**: sem `'unsafe-eval'`, sem `data:` em `script-src`, `object-src 'none'`, `frame-ancestors 'none'`, `http:`/`ws:` restritos a loopback em `connect-src`.

## 5. Banco de Dados Local (SQLite WASM)
- [ ] 100% das queries em `app/src/lib/db/repositories/*.js` usam placeholders `?` e nomes de colunas fixos em allowlist (zero interpolação de entrada do usuário em SQL).
- [ ] Backup/Restore valida header SQLite e rejeita arquivos corrompidos ou inválidos antes de sobrescrever IndexedDB/Vault.

## 6. Integrações Externas & Transporte
- [ ] `httpProvider.js`: exigir `https:` para qualquer host remoto; permitir `http:` somente para `localhost`/`127.0.0.1`/`[::1]`.
- [ ] Detecção de provedor específico (`generativelanguage.googleapis.com`, `openrouter.ai`) feita por `new URL(url).hostname` exato (nunca `.includes()`).

## 7. Dependências (SCA) & DevSecOps (CI/CD)
- [ ] `npm audit --omit=dev` **e** verificação específica do runtime `electron` + `vite` + `electron-builder` no CI (não ocultar `electron` sob `--omit=dev`).
- [ ] `.github/dependabot.yml` apontando para `directory: "/"` (e `github-actions`) executando com sucesso.
- [ ] `.github/workflows/ci.yml` com `permissions: { contents: read }` explícito e Actions fixadas por commit SHA.
- [ ] `npm run mapa:check`, `npx eslint app/src/ electron/ --max-warnings 0`, `node --check electron/**/*.js`, suíte integral Vitest e `npx vite build` 100% verdes.
