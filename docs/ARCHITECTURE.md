# Arquitetura do NexoMente (v1.1.0 — Pós-E13)

> Aplicação híbrida **Web SPA (React 18 + Vite 8 + Tailwind CSS 3 + Zustand) + Desktop Electron 41**, construída em arquitetura **offline-first** com IA híbrida local/remota.

## Visão Geral em Camadas

```mermaid
graph TD
    subgraph Electron["⚡ Processo Principal (Electron — Sandbox + CSP)"]
        MAIN["electron/main.js\n(BrowserWindow, sandbox: true, CSP)"]
        IPC["electron/preload.js\n(contextBridge + allowlist ai:stream:*)"]
        VAULT["electron/ipc/vaultHandlers.js + vaultStorage.js\n(nexomente-vault.sqlite atômico + .bak1..3)"]
        AI_IPC["electron/ipc/aiHandlers.js\n(node-llama-cpp GGUF + AsyncMutex + SmartContext + TurboQuant)"]
        AUDIO_IPC["electron/ipc/audioHandlers.js\n(MsEdgeTTS pt-BR)"]
        WIN_IPC["electron/ipc/windowHandlers.js\n(Janela + config:* & app:getPath com allowlist)"]
        MAIN --> IPC
        MAIN --> VAULT
        MAIN --> AI_IPC
        MAIN --> AUDIO_IPC
        MAIN --> WIN_IPC
    end

    subgraph React["⚛️ Renderer (React 18 + Vite 8)"]
        APP["App.jsx\n(6 páginas canônicas + LEGACY_ROUTES + Atalhos Ctrl+1..6)"]

        subgraph Pages["Páginas Canônicas (Code-Split Lazy)"]
            P1["Dashboard\n(Central única de telemetria & Anual)"]
            P2["Notas\n(Vault Markdown + TipTap + KaTeX + WikiLinks)"]
            P3["Flashcards\n(FSRS-5 + Forja IA + Importador)"]
            P4["Poemas\n(Dojo & Oratória Vosk)"]
            P5["Graph\n(Grafo Cósmico 2D Canvas + Cytoscape)"]
            P6["Settings\n(Básico limpo + Modo Foco Avançado)"]
        end

        subgraph Shell["Shell Global & Utilitários Integrados"]
            S1["Sidebar (Kora Pet/XP + KoraProfileModal)"]
            S2["Header (Busca Ctrl+K + Pomodoro Popover + Ofensiva única)"]
            S3["AICopilotDrawer (Ctrl+J — Assistente & Tutor Socrático + Mermaid)"]
            S4["MiniTimerWidget (PiP)"]
        end

        subgraph State["🏪 Estado & Domínio"]
            ST1["useDBStore (sql.js síncrono + 8 repositórios)"]
            ST2["DatabaseAdapter (Desktop Vault IPC + Web IndexedDB)"]
            ST3["useTamagotchiStore / useStudyTimerStore / useUIStore / useAIStore"]
            ST4["secureStorage (AES-GCM para chaves API)"]
            ST5["ankiSrsEngine (FSRS/Anki canônico)"]
        end

        APP --> Pages
        APP --> Shell
        Pages --> State
        Shell --> State
    end

    IPC <-->|"window.electronAPI"| ST2
    IPC <-->|"window.electronAPI"| AI_IPC
    IPC <-->|"window.electronAPI"| AUDIO_IPC
```

## Persistência & Segurança
- **Renderer (`sql.js`):** todos os 8 repositórios (`Notas`, `Pastas`, `Materias`, `SessoesEstudo`, `Flashcards`, `XP`, `Poemas`, `TagsQueue`) operam de forma síncrona em memória.
- **Desktop (`nexomente-vault.sqlite`):** `DatabaseAdapter` persiste o snapshot exportado via `vault:save` com escrita atômica (`.tmp` → rename), validação de cabeçalho SQLite, limite de 512 MB, rotação `.bak1..3` e quarentena reversível (`vault:purge`).
- **Web SPA:** snapshots binários em IndexedDB com migração de fallback `localStorage` protegida contra `QuotaExceededError`.
- **Segurança:** Electron `sandbox: true`, bloqueio de popups/navegação externa (`setWindowOpenHandler`, `will-navigate`), CSP sem CDNs externas (`'wasm-unsafe-eval'`), chaves de API cifradas em `secureStorage` (`enc:v1:...`), allowlists em IPC e confinamento de diretórios de modelos GGUF.

## Suíte de Verificação
- `npm run mapa:check` — paridade de arquivos e canais IPC (`docs/MAPA.md` ↔ `docs/mapa.json` ↔ `electron/ipc/`).
- `npx vitest run --maxWorkers=2` — suíte automatizada completa (~51 arquivos / ~480+ testes).
- `npx eslint app/src/ electron/` — 0 erros.
- `npx vite build` — bundle de produção com fontes locais `.woff2` e lazy loading de páginas, Mermaid e Vosk.
