<div align="center">

<img src="./public/logo.png" alt="NexoMente" width="210" />

<h1>NexoMente</h1>

<p><strong>Seu Segundo Cérebro Local-First — Notas, Flashcards FSRS, Grafo Cósmico, Dojo de Voz e IA Híbrida em um único ecossistema.</strong></p>

<p>
  <img src="https://img.shields.io/badge/Vers%C3%A3o-v1.2.0-B85D3B?style=for-the-badge" alt="Versão v1.2.0" />
  <img src="https://img.shields.io/badge/Electron-45-1E293B?style=for-the-badge&logo=electron&logoColor=white" alt="Electron 45" />
  <img src="https://img.shields.io/badge/React_18_+_Vite_8-4F46E5?style=for-the-badge&logo=vite&logoColor=white" alt="React 18 + Vite 8" />
  <img src="https://img.shields.io/badge/SQLite-Dual_Engine-5E7863?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite Dual Engine" />
  <img src="https://img.shields.io/badge/IA-Local_GGUF_%2B_Cloud-B88A2E?style=for-the-badge" alt="LLM Local GGUF + Cloud" />
  <img src="https://img.shields.io/badge/Testes-516_Verdes-16A34A?style=for-the-badge&logo=vitest&logoColor=white" alt="516 Testes Verdes" />
  <img src="https://img.shields.io/badge/Licen%C3%A7a-MIT-334155?style=for-the-badge" alt="Licença MIT" />
</p>

<p>
  <a href="#-visão-geral">Visão Geral</a> •
  <a href="#-os-6-pilares-do-ecossistema">Pilares</a> •
  <a href="#-motor-de-ia-híbrido--resiliente">IA Híbrida</a> •
  <a href="#-arquitetura-do-sistema">Arquitetura</a> •
  <a href="#-stack-técnica--métricas-de-engenharia">Stack &amp; Qualidade</a> •
  <a href="#-instalação--como-rodar-localmente">Instalação</a> •
  <a href="#-manifesto-de-privacidade--local-first">Privacidade</a>
</p>

<br />

> *"Um santuário digital onde suas notas, revisões espaçadas, oratória e raciocínio assistido por IA convergem no seu próprio hardware — rápido, elegante e inteiramente seu."*

<br />

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/assets/screen-dashboard.png" alt="Dashboard Editorial do NexoMente" width="100%" /><br />
      <sub><strong>Dashboard Editorial</strong> — Telemetria, revisões e consistência</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/assets/screen-notes-copilot.png" alt="Editor TipTap com Copiloto Neural" width="100%" /><br />
      <sub><strong>Notas TipTap + Copiloto Neural</strong> — Streaming SSE, Voz HD e Tutor Socrático</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/assets/screen-graph.png" alt="Grafo de Conhecimento Cósmico 2D" width="100%" /><br />
      <sub><strong>Grafo de Conhecimento Cósmico</strong> — Canvas 2D nativo e clusters</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/assets/screen-settings.png" alt="Configurações Simplificadas com acesso ao Modo Foco Avançado" width="100%" /><br />
      <sub><strong>Configurações Limpas</strong> — Essencial no dia a dia + Modo Foco Avançado</sub>
    </td>
  </tr>
</table>

</div>

---

## ◈ Visão Geral

O **NexoMente** é uma plataforma híbrida (**Web SPA + Desktop Electron**) de **Gestão do Conhecimento Pessoal (PKM)** e aprendizagem ativa, desenhada com arquitetura **local-first**.

Em vez de espalhar seu estudo entre editores desconectados, apps de flashcards e chats de nuvem efêmeros, o NexoMente une **anotações em grafo**, **repetição espaçada FSRS**, **tutoria socrática com streaming**, **treino de oratória offline por voz** e **gamificação orgânica** sobre um núcleo SQLite sincronizado entre navegador e desktop.

---

## ◈ Os 6 Pilares do Ecossistema

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🧠 Copiloto Neural &amp; Tutor Socrático (<code>Ctrl+J</code>)</h3>
      <ul>
        <li><strong>Streaming SSE reativo:</strong> emissão progressiva de tokens no drawer lateral com vínculo por menção <code>@</code> ou clipe de notas.</li>
        <li><strong>Modo Tutor Socrático:</strong> máquina pedagógica de 5 fases (<em>LearnHarness</em>) com renderização de diagramas <strong>Mermaid</strong> interativos (zoom/pan + sanitização DOMPurify).</li>
        <li><strong>Respostas Extensas em Balões Vinculados:</strong> escolha <em>Curta vs. Longa</em>, encadeamento automático (<code>Parte X/Y</code>, limite seguro de 5 partes), interrupção instantânea e exportação unificada para Notas.</li>
        <li><strong>Voz Neural HD:</strong> síntese com vozes brasileiras (<em>Francisca</em>, <em>Antonio</em>, <em>Thalita</em>) e leitor fonético de fórmulas LaTeX.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>📝 Vault de Notas TipTap + Auto-Tagging</h3>
      <ul>
        <li><strong>Editor Rico TipTap:</strong> suporte completo a <code>[[wikilinks]]</code> bidirecionais, equações <strong>LaTeX (KaTeX)</strong>, blocos de código, listas de tarefas e modo foco.</li>
        <li><strong>Organização por Bibliotecas:</strong> fluxos nativos para <em>Inbox</em>, <em>Livros</em>, <em>Projetos</em>, <em>Ideias</em>, <em>Estudo</em> e <em>Referências</em>, além de importação em lote de arquivos <code>.md</code>.</li>
        <li><strong>Fila Inteligente de Auto-Tagging:</strong> se houver conexão online, aplica tags contextuais em background; se offline, enfileira em <code>tags_queue</code> no SQLite e drena automaticamente via <code>AsyncMutex</code> ao reconectar.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>⚡ Flashcards Anki FSRS + Forja IA</h3>
      <ul>
        <li><strong>Agendador FSRS Configurável:</strong> controle de retenção desejada (80% a 97%), passos de aprendizado/reaprendizado, <em>Cloze Deletion</em> (<code>{{c1::...}}</code>), detecção de <em>leech</em> e barra flutuante de <em>Desfazer</em> com zero layout shift.</li>
        <li><strong>Forja de Questões com IA:</strong> leitura de textos e PDFs com pipeline de chunking inteligente + busca <strong>BM25</strong> e ancoragem literal (<code>citacao_base</code>) para evitar alucinações.</li>
        <li><strong>Importação em Lote:</strong> criação instantânea de baralhos a partir de pares <code>frente;verso</code>.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🌌 Grafo de Conhecimento Duplo</h3>
      <ul>
        <li><strong>Motor Cósmico 2D Canvas:</strong> renderização estelar nativa orientada a <em>dirty-flag</em> (<strong>0% de CPU ociosa</strong>) com suporte Retina/DPR e zoom centrado no cursor.</li>
        <li><strong>Geometria de Clusters:</strong> agrupamento visual por envoltória convexa com matizes estáveis, estrelas douradas para nós socráticos e <em>zoom-gated labels</em>.</li>
        <li><strong>Modo Clássico &amp; Deep Link:</strong> alternância em 1 clique para <strong>Cytoscape.js</strong> e abertura imediata de qualquer nó diretamente no Editor de Notas.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🎙️ Dojo de Poesia &amp; Oratória Offline</h3>
      <ul>
        <li><strong>Reconhecimento Local 100% Offline:</strong> motor <strong>Vosk WASM</strong> carregado sob demanda (<em>lazy-loading</em> / <em>code splitting</em>) para não pesar no boot inicial.</li>
        <li><strong>Pipeline Acústico DSP (16kHz):</strong> filtros Highpass (85Hz), Boost Vocal (2.8kHz), Lowpass (7.2kHz), Silence Gate (-50dBFS), proteção anti-cancelamento de fase e decodificador fonético <strong>Metaphone PT-BR</strong>.</li>
        <li><strong>Feedback em Tempo Real:</strong> espectrograma RMS de 36 barras e validação palavra a palavra para declamação e memória ativa.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🐾 Tamagotchi Cognitivo &amp; Foco</h3>
      <ul>
        <li><strong>Evolução em 30 Níveis:</strong> seu companheiro virtual cresce com suas revisões FSRS, notas, sessões de foco e recitações no Dojo.</li>
        <li><strong>Economia de Consistência:</strong> sistema de HP, multiplicadores de XP e escudos de gelo (<em>streak freezes</em>) para proteger sua ofensiva.</li>
        <li><strong>Foco Integrado:</strong> cronômetro Pomodoro / Foco Profundo direto na Topbar com widget PiP (<em>MiniTimer</em>) e Dashboard unificado com Consistência Anual.</li>
      </ul>
    </td>
  </tr>
</table>

---

## ◈ Motor de IA Híbrido & Resiliente

O NexoMente opera um **roteador unificado de IA** que garante soberania offline sem abrir mão da velocidade da nuvem quando você quiser conectá-la:

| Aspecto | 🔒 Motor Local Embutido (Offline) | ☁️ Provedores Externos (OpenAI-Compatíveis) |
| :--- | :--- | :--- |
| **Tecnologia** | `node-llama-cpp@3.22.1` nativo (GGUF) | API HTTP com Streaming **SSE** e autenticação Bearer |
| **Modelos / Presets** | **Gemma 4 E2B** (`Q4_K_M.gguf`) / Llama 3.2 com aceleração GPU | Presets de 1 clique: **Google Gemini**, **OpenRouter**, **Groq**, **Ollama** e **LM Studio** |
| **Perfis de Hardware** | Presets adaptativos (`Qualidade Máxima 8k`, `Equilibrado 4k`, `Desempenho 2k`) | Detecção automática de incompatibilidade de chave (ex.: Gemini/Groq vs. endpoint) |
| **Resiliência** | 100% soberano sem internet ou custos de API | **Fallback automático e silencioso** para o motor local se a rede cair ou falhar |

---

## ◈ Arquitetura do Sistema

```mermaid
flowchart TD
    subgraph UI["Camada de Interface (React 18 + Tailwind + Framer Motion)"]
        PAGES["Dashboard • Notas (TipTap) • Flashcards • Grafo • Dojo • Configurações (Básico + Foco Avançado)"]
        SHELL["Header (Omnibar Ctrl+K + Pomodoro) • Sidebar • BottomNav • Copiloto (Ctrl+J)"]
        THEME["Temas Papel e Café / Café Torrado • Fontes Locais WOFF2 • i18n (PT/EN/ES)"]
    end

    subgraph STATE["Camada de Estado Reativo (Zustand Stores)"]
        STORES["useUIStore • useDBStore • useAIStore • useFSRSConfigStore • useStudyTimerStore • useTamagotchiStore"]
    end

    subgraph ENGINES["Motores Cognitivos, Voz & Visualização"]
        AI["AI Provider Híbrido (Gemma 4 GGUF + HTTP SSE + Balões Vinculados)"]
        PED["Tutor Socrático + MermaidViewer (DOMPurify) + Forja BM25"]
        VOICE["Vosk WASM + DSP 16kHz / Metaphone + Edge TTS Neural (Fallback Web Speech)"]
        GRAPH["CosmicGraphCanvas 2D + Cytoscape Clássico"]
    end

    subgraph DATA["Persistência Dual-Engine (Offline-First)"]
        WEB["Web SPA: SQL.js WASM + Snapshot IndexedDB + LocalStorage"]
        DESK["Electron 41 Desktop: Vault SQLite Atômico (.bak1..3) + 18 Canais IPC (Sandbox)"]
    end

    UI --> STATE
    STATE --> ENGINES
    STATE --> DATA
    ENGINES --> DATA
```

---

## ◈ Identidade Editorial, Gamificação & Atalhos

- **Duplo Tema Editorial:** Alterne instantaneamente entre **Papel & Café** (*Vanilla-Reader* diurno, pensado para longas sessões de leitura) e **Café Torrado** (modo noturno aconchegante), usando tokens semânticos `--nx-*`.
- **Tipografia Local (Zero Chamadas Externas):** Fontes **Plus Jakarta Sans**, **Lora** e **JetBrains Mono** servidas localmente em `.woff2` com `font-display: swap` para carregamento imediato e privacidade total.
- **Internacionalização Nativa (i18n):** Dicionários completos em **Português (`pt-BR`)**, **English (`en-US`)** e **Español (`es-ES`)**.
- **Configurações Simplificadas & Modo Foco Total:** Visão principal limpa apenas com o essencial (*Perfil*, *Tema*, *Idioma* e *Lembretes*); ao clicar em **Avançado**, toda a interface auxiliar e abas desaparecem para foco absoluto em acordeões técnicos (IA, FSRS, Backup/Reset e Atalhos), com retorno único pela seta `←` no canto superior esquerdo ou `Esc`.

### 🧬 Evolução do Companheiro Tamagotchi (30 Níveis)

| Faixa de Nível | Estágio | Progressão | Dinâmica Cognitiva |
| :---: | :--- | :---: | :--- |
| **01 – 05** | Recém-Nascido | 🥚 ➔ 🐣 | Primeiras sessões de foco e criação de notas |
| **06 – 15** | Aprendiz Ativo | 🐥 ➔ 🦊 | Revisões diárias FSRS e constância no Dojo |
| **16 – 25** | Guardião do Saber | 🐺 ➔ 🦁 | Domínio sustentado de baralhos e conexões no Grafo |
| **26 – 30** | Entidade Cósmica | 🦅 ➔ ✴️ | Maestria plena com proteção via *Streak Freezes* |

> **Mecânica de Sobrevivência:** O pet possui **HP (0 a 150)**. Períodos prolongados sem estudar reduzem sua vitalidade; sessões de foco, revisões FSRS e recitações recuperam HP e concedem bônus de XP.

<details>
<summary>⌨️ Ver Mapa Completo de Atalhos de Teclado</summary>

| Atalho | Ação | Contexto |
| :--- | :--- | :--- |
| `Ctrl + K` / `Cmd + K` | Abrir **Omnibar de Busca Global** (Notas e Flashcards) | Global |
| `Ctrl + J` / `Cmd + J` | Abrir / Fechar **Copiloto Neural** | Global |
| `Ctrl + Shift + N` | Criar **Nova Nota** instantaneamente no Editor | Global |
| `Ctrl + B` / `Cmd + B` | Recolher ou expandir **Sidebar** | Global |
| `Ctrl + 1..0` | Navegação rápida entre seções do aplicativo | Global |
| `Alt + ←` / `Alt + →` | Alternar entre páginas principais | Global |
| `Esc` | Voltar do **Modo Foco Avançado** (ou fechar modal crítico ativo) | Configurações |
| `Espaço` / `Enter` | Virar cartão (Frente ↔ Verso) | Flashcards FSRS |
| `1`, `2`, `3`, `4` | Classificar revisão (*Errei*, *Difícil*, *Bom*, *Fácil*) | Flashcards FSRS |
| `Z` | **Desfazer** última avaliação de flashcard (barra zero-CLS) | Flashcards FSRS |

</details>

---

## ◈ Stack Técnica & Métricas de Engenharia

<div align="center">

| Versão | Cobertura de Testes | Linter | Barramento Nativo | Fontes | Arquitetura |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **`v1.2.0`** | **516 testes** *(57 suítes)* | **0 erros / 0 warnings ESLint** | **21 canais IPC** | **100% locais WOFF2** | **Offline-First** |

</div>

| Camada | Tecnologias Utilizadas |
| :--- | :--- |
| **Frontend & UI** | `React 18.2`, `Vite 8`, `Tailwind CSS 3.4`, `Framer Motion 11`, `Lucide React`, `React Hot Toast` |
| **Estado & Roteamento** | `Zustand 4.5`, estado desacoplado por domínio + redirecionamento resiliente de rotas legadas |
| **Editor & Matemática** | `TipTap 2.2` (*StarterKit, Link, Highlight, TaskList, Underline, Placeholder*), `KaTeX`, `DOMPurify` |
| **Desktop & IPC** | `Electron 41`, `electron-builder`, janela frameless customizada, 21 canais IPC tipados com validação de origem (`senderFrame`), `safeStorage`, `sandbox: true` e CSP endurecida |
| **Persistência** | `sql.js` (SQLite WASM + IndexedDB) no browser · Vault SQLite atômico (`nexomente-vault.sqlite` + `.bak1..3`) via IPC no Electron + diagnóstico JSONL independente |
| **IA, Grafo & Diagramas** | `node-llama-cpp 3.22.4` (GGUF local), Fetch SSE (OpenAI-compatível), `Cytoscape 3.28`, `Canvas 2D`, `Mermaid 12` |
| **Áudio & Voz** | `vosk-browser` (lazy-loaded STT offline), Web Audio API (DSP 16kHz), `msedge-tts` + Web Speech Fallback |
| **Qualidade & CI** | `Vitest 4.1`, `Testing Library`, `MSW 2.13`, `ESLint 10`, `Husky` + `lint-staged`, `scripts/verificar-mapa.js` |

---

## ◈ Instalação & Como Rodar Localmente

### Pré-requisitos
- **Node.js 20.19+ ou 22.13+** e **npm**
- **Git**

### Passo a Passo

```bash
# 1. Clone o repositório
git clone https://github.com/bruno-felipe-conte/nexomente.git
cd nexomente

# 2. Instale as dependências
npm install

# 3. Rode como Web SPA (http://localhost:5174)
npm run dev:vite

# OU rode o aplicativo Desktop completo (Vite + Electron 41)
npm run dev
```

> 💡 **Dica de Modelos Locais:** Para usar o motor GGUF embarcado offline, posicione seu arquivo `.gguf` (padrão esperado em `electron/models/gemma-4-E2B-it-GGUF/gemma-4-E2B-it-Q4_K_M.gguf`) ou configure o caminho desejado diretamente em **Configurações → Avançado → Inteligência Artificial**.

<details>
<summary>🧪 Scripts de Testes, Qualidade e Build Desktop</summary>

```bash
# Executar toda a suíte de testes (55 arquivos / 504 testes)
npm run test:run

# Verificar integridade do mapa arquitetural (89 arquivos + 18 canais IPC)
npm run mapa:check

# Rodar análise estática ESLint
npm run lint

# Gerar build web de produção + empacotamento Windows portátil (dist-electron)
npm run build:desktop

# Gerar instalador Windows (NSIS)
npm run build:win
```

</details>

<details>
<summary>🗂️ Estrutura do Repositório</summary>

```text
nexomente/
├── app/src/
│   ├── components/       # UI reutilizável, Copiloto Neural, Editor, Dojo, Flashcards, Configurações
│   ├── hooks/            # Regras reativas (useNotes, useFlashcards, useVosk, useNotaEditor, etc.)
│   ├── lib/              # Motores de IA (aiProvider, SSE, socraticPrompts), Áudio (DSP, neuralTTS), DB e i18n
│   ├── pages/            # Dashboard, Notas, Flashcards, Poemas (Dojo), Graph, Settings
│   ├── store/            # Stores Zustand (UI, DB, AI, FSRS, StudyTimer, Tamagotchi)
│   └── test/             # Suítes unitárias, integração, contratos e E2E (Tiers 1–4)
├── electron/             # Processo principal Electron 41, preload e handlers IPC (vault, ai, audio, diagnostics, window)
├── public/fonts/         # Fontes locais WOFF2 (Plus Jakarta Sans, Lora, JetBrains Mono)
├── docs/                 # MAPA.md, mapa.json, assets/, especificacoes/, ADRs, threat-model e retrospectivas PDCA
└── scripts/              # verificar-mapa.js (validador de integridade do mapa e canais IPC)
```

</details>

---

## ◈ Manifesto de Privacidade & Local-First

No **NexoMente**, privacidade não é uma configuração escondida — é a base da arquitetura:

- **Sem Servidor Central Obrigatório:** Suas notas, flashcards, histórico de sessões e grafo existem primeiro na sua máquina.
- **Zero Chamadas Ocultas:** Até mesmo as fontes tipográficas e o reconhecimento de fala do Dojo operam localmente sem dependência externa.
- **Seus Dados São Portáveis:** Exporte e restaure backups completos em JSON + SQLite diretamente em **Configurações → Avançado → Dados & Backup** sempre que desejar.
- **Arquitetura Transparente:** Todas as fronteiras de módulos, canais IPC e decisões técnicas estão auditadas e sincronizadas em [`docs/MAPA.md`](./docs/MAPA.md) e [`docs/adr/`](./docs/adr/).

<br />

<div align="center">

<img src="./nexomente_hero_banner.png" alt="NexoMente Conceito Neural e Companheiro Virtual" width="420" />

<br /><br />

### *“The mind is for having ideas, not holding them.”*
**Deixe o NexoMente conectar, revisar e evoluir o seu conhecimento — no seu próprio ritmo e no seu próprio hardware.**

<br />

Desenvolvido por **[Bruno Felipe Conte](https://github.com/bruno-felipe-conte)**

[![Follow](https://img.shields.io/github/followers/bruno-felipe-conte?label=Follow&style=social)](https://github.com/bruno-felipe-conte)
[![Stars](https://img.shields.io/github/stars/bruno-felipe-conte/nexomente?style=social)](https://github.com/bruno-felipe-conte/nexomente)
[![Issues](https://img.shields.io/github/issues/bruno-felipe-conte/nexomente?style=social)](https://github.com/bruno-felipe-conte/nexomente/issues)

</div>
