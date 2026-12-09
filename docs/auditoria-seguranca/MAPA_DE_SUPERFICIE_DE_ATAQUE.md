# Mapa de Arquitetura e Superfície de Ataque — NexoMente

- **Versão Analisada:** `v1.1.1` (commit `5b1e75e`)
- **Modelo de Execução:** Aplicação **Single-User Local-First** em dois modos:
  1. **Desktop (Electron 41.3.0):** Processo Principal Node.js (`electron/main.js`) + Preload isolado (`electron/preload.js`) + Renderer Chromium (`dist/index.html`).
  2. **Web SPA (Vite 8.0.10):** Servido localmente em `http://localhost:5174` (desenvolvimento) ou estaticamente via `dist/`.

---

## 1. Diagrama de Arquitetura e Fronteiras de Confiança

```mermaid
flowchart LR
  subgraph Untrusted["Entradas Não Confiáveis / Externas"]
    U1["Arquivos .md / Backups .json"]
    U2["APIs LLM Externas (OpenAI/Gemini/OpenRouter/Groq)"]
    U3["MsEdgeTTS Cloud & Sentry (opcional)"]
    U4["Sites Externos no Browser (apenas modo Dev Vite)"]
  end

  subgraph Renderer["Renderer (React 18 + TipTap + KaTeX + Mermaid + sql.js WASM)"]
    R1["UI / Editor / Copiloto / Dojo / Grafo"]
    R2["SQLite WASM em Memória + IndexedDB + localStorage"]
    R3["secureStorage.js (AES-GCM derivado de UA+tela)"]
  end

  subgraph Bridge["Fronteira IPC / Dev HTTP"]
    B1["electron/preload.js (contextBridge: 18 canais IPC)"]
    B2["vite.config.js Dev Middleware (/api/embedded/*, /api/tts/*)"]
  end

  subgraph Main["Electron Main Process (Node.js — Privilégio Local do SO)"]
    M1["windowHandlers / vaultHandlers / diagnosticsHandlers"]
    M2["aiHandlers (node-llama-cpp GGUF local)"]
    M3["audioHandlers (msedge-tts)"]
    M4["Sistema de Arquivos (userData: vault.sqlite, config.json, errors.jsonl)"]
  end

  U1 -->|"F1: Import/Restore"| R1
  U2 -->|"F2: HTTPS/HTTP SSE"| R1
  R1 <--> R2
  R1 <--> R3
  R1 -->|"F3: IPC Invoke/On"| B1 --> M1
  B1 --> M2
  B1 --> M3
  M1 <--> M4
  M3 -->|"F4: Outbound WSS/HTTPS"| U3
  U4 -.->|"F5: CSRF cross-site (Dev)"| B2 --> M2
  B2 --> U3
```

---

## 2. Stack, Componentes e Mecanismos de Armazenamento

| Camada | Tecnologia / Versão Real | Localização | Armazenamento / Estado |
| :--- | :--- | :--- | :--- |
| **Frontend SPA** | React `18.2`, Vite `8.0.10`, Tailwind `3.4`, Zustand `4.5` | `app/src/` | Memória + `localStorage` + `sessionStorage` + IndexedDB |
| **Editor & Renderização Rica** | TipTap `2.27.3`, ProseMirror `1.44.2`, KaTeX `0.16.47`, Mermaid `12.2`, DOMPurify `3.5.1` | `app/src/hooks/useNotaEditor.js`, `CopilotMessageContent.jsx`, `MermaidViewer.jsx` | HTML sanitizado no SQLite |
| **Banco de Dados** | `sql.js` (`1.10.0` WASM) | `app/src/lib/db/wasmEngine.js`, `repositories/*.js` (8 repos) | `IndexedDB` (Web) · `userData/nexomente-vault.sqlite` + `.bak1..3` (Desktop) |
| **Desktop Runtime** | Electron `41.3.0`, `electron-builder` `26.8.1` | `electron/main.js`, `electron/preload.js`, `electron/ipc/*.js` | `userData/config.json`, `userData/diagnostics/errors.jsonl` |
| **IA Local** | `node-llama-cpp` `3.22.4` (GGUF Gemma 4 local) | `electron/ipc/aiHandlers.js`, `electron/ai/` | `electron/models/` ou `resources/models/` |
| **Áudio / Voz** | `vosk-browser` `0.0.8` (WASM offline) + `msedge-tts` `2.1.1` | `electron/ipc/audioHandlers.js`, `app/src/lib/audio/` | Cache em memória (50 frases MP3) |
| **CI/CD** | GitHub Actions (`ubuntu-latest`, Node `22`) + Dependabot | `.github/workflows/ci.yml`, `.github/dependabot.yml` | Sem deploy automático; artefatos NSIS manuais via `scripts/build-release-win.ps1` |

---

## 3. Inventário de Canais IPC do Electron (Superfície Principal Desktop)

Todos os 18 canais expostos via `contextBridge.exposeInMainWorld('electronAPI', ...)` em `electron/preload.js`:

| # | Canal IPC | Handler | Validação de Entrada | Validação de Origem (`senderFrame`) | Risco / Observação |
| :---: | :--- | :--- | :--- | :---: | :--- |
| 1–4 | `window:minimize`, `maximize`, `close`, `isMaximized` | `windowHandlers.js:23-45` | Sem payload | ❌ Ausente | Baixo (controle de janela) |
| 5 | `config:get` | `windowHandlers.js:48-70` | Allowlist `ALLOWED_CONFIG_KEYS` (8 chaves) | ❌ Ausente | Bom controle de chaves |
| 6 | `config:set` | `windowHandlers.js:72-99` | Allowlist + limite `64 KB` + JSON serializável | ❌ Ausente | Escrita não-atômica (`writeFileSync`) |
| 7 | `dialog:selectFolder` | `windowHandlers.js:102-109` | Diálogo nativo do SO | ❌ Ausente | Requer interação do usuário |
| 8 | `app:getPath` | `windowHandlers.js:112-117` | Allowlist `['userData','documents','downloads']` | ❌ Ausente | Bom controle |
| 9 | `vault:load` | `vaultHandlers.js:17-34` | Valida magic header SQLite | ❌ Ausente | Lê todo o cofre sem criptografia (`SEC-12`) |
| 10 | `vault:save` | `vaultHandlers.js:36-43` | Tipo Buffer/Uint8Array, magic SQLite, limite `512 MB`, escrita atômica | ❌ Ausente | Protegido contra corrupção; vulnerável se XSS/origem quebrada (`SEC-02`) |
| 11 | `vault:purge` | `vaultHandlers.js:45-52` | Move para `userData/purged/<ts>/` | ❌ Ausente | Quarentena recuperável, mas sem token de confirmação no Main |
| 12 | `ai:embeddedChat` | `aiHandlers.js:479-502` | Rate limiter (bucket `"default"` por typo `senderFrameId`), allowlist `ai:stream:*`, confinamento lexical `isInsideAllowedDir` | ❌ Ausente | Bypass via symlink + `maxTokens`/mensagens sem teto (`SEC-07`) |
| 13 | `ai:getHardwareInfo` | `aiHandlers.js:504-513` | Sem payload (`execSync` fixo) | ❌ Ausente | Comandos estáticos (`SEC-13`) |
| 14 | `ai:getContextStats` | `aiHandlers.js:515-521` | Sem payload | ❌ Ausente | Somente leitura |
| 15 | `diagnostics:list` | `diagnosticsHandlers.js:43-50` | Sem payload | ❌ Ausente | Dados já sanitizados |
| 16 | `diagnostics:record` | `diagnosticsHandlers.js:52-62` | Objeto + sanitização + teto `500` itens / `2 MB` | ❌ Ausente | Bom controle de cota/redação |
| 17 | `diagnostics:clear` | `diagnosticsHandlers.js:64-70` | Sem payload | ❌ Ausente | Limpa `errors.jsonl` |
| 18 | `audio:synthesizeSpeech` | `audioHandlers.js:42-150` | Allowlist de vozes + timeout `6s` | ❌ Ausente | `pitch` string sem regex, `rate`/`text` sem limite (`SEC-07`) |

*(Eventos Main → Renderer: allowlist `ai:stream:*` via `electronAPI.on` e canal fixo `diagnostics:error` via `onDiagnosticError`.)*

---

## 4. Endpoints HTTP do Middleware de Desenvolvimento (`vite.config.js`)

| Rota | Método | Autenticação / CORS | Validação de Payload | Riscos Identificados |
| :--- | :---: | :--- | :--- | :--- |
| `/api/embedded/status` | `GET` | ❌ Nenhuma | N/A | Expõe caminho absoluto `modelPath` do host; dispara warmup de modelo (`SEC-06`) |
| `/api/embedded/chat` | `POST` | ❌ Nenhuma (aceita `text/plain` cross-site) | ❌ Sem limite de body / sem schema | CSRF cross-site acionando GPU/CPU local + DoS por memória (`SEC-06`) |
| `/api/tts/synthesize` | `POST` | ❌ Nenhuma (aceita `text/plain` cross-site) | Allowlist de voz apenas; `text`/`rate` sem limite | CSRF cross-site + DoS por memória + relay para serviço externo MsEdgeTTS (`SEC-06`) |

---

## 5. Integrações Externas e Fluxos de Dados Sensíveis

| Integração | Direção | Dados Trafegados | Transporte / Proteção | Risco Associado |
| :--- | :--- | :--- | :--- | :--- |
| **Provedores IA HTTP** (OpenAI, Gemini, OpenRouter, Groq, LM Studio, Ollama) | Saída (`fetch` no Renderer) | Conteúdo de notas/prompts + `Authorization: Bearer <apiKey>` / `x-goog-api-key` | Configurável pelo usuário (`https:` ou `http:`) | Permite `http://` remoto com API key + checagem por substring (`SEC-08`) |
| **Microsoft Edge TTS (`msedge-tts`)** | Saída (Electron Main ou Vite Dev) | Texto das respostas/poemas + parâmetros `voice`, `rate`, `pitch` | WSS/HTTPS Microsoft | `pitch` sem validação estrita e `text` sem teto (`SEC-07`) |
| **Sentry (`@sentry/react`)** | Saída (opcional via `VITE_SENTRY_DSN`) | Exceções, traces (`100%`) e session replays (`10%`/`100%` erro) | HTTPS Sentry | Sem `beforeSend` de redação / `sendDefaultPii: false` (`SEC-11`) |
| **GitHub Actions / Dependabot** | Pipeline CI/CD | Código-fonte, lockfile, `GITHUB_TOKEN` | GitHub Runners | Dependabot quebrado (`directory: "/nexomente"`), sem `permissions:` explícito (`SEC-10`) |

---

## 6. Superfícies Não Aplicáveis (Confirmado no Código)

- **Backend REST/GraphQL/NestJS próprio:** inexistente (app 100% cliente/desktop local-first).
- **Autenticação de usuários / JWT / OAuth / RBAC / Multi-tenancy / RLS:** inexistentes (single-user local).
- **Docker / Kubernetes / Terraform / Cloud Infra:** inexistentes no repositório.
- **Webhooks públicos:** inexistentes.
