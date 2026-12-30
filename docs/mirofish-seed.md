# Reality Seed — NexoMente `v1.3.2` (MiroFish)

> **Propósito:** documento-semente (*Reality Seed*) neutro, factual e sem viés promocional, baseado exclusivamente em evidências reais auditadas no código-fonte e na documentação do **NexoMente `v1.3.2`** (`e23-fechada`). Destina-se à simulação multi-agente **360°** no motor **`666ghj/MiroFish`** cobrindo produto, retenção (`D1 → D7 → D30`), UX/coerência de design e comparação honesta com **Obsidian, Anki, Notion e RemNote/Logseq**.

---

## 1. Identidade, Distribuição e Arquitetura

- **Nome:** NexoMente (`v1.3.2`, marco técnico `e23-fechada`).
- **Categoria:** Plataforma híbrida de Gestão do Conhecimento Pessoal (PKM), repetição espaçada (FSRS), tutoria socrática com IA e treino de oratória offline por voz (*local-first*).
- **Licença e Modelo de Negócio:** Licença MIT, totalmente gratuito, zero anúncios, zero paywall e zero telemetria obrigatória.
- **Plataformas:**
  - **Web SPA** (React 18.2 + Vite 8.4 + Tailwind CSS 3.4 + Zustand 4.5).
  - **Desktop Electron 45** com empacotamento NSIS configurado para **Windows** (`electron-builder`).
  - **Não possui** instaladores assinados para macOS/Linux nem aplicativo mobile nativo (iOS/Android); uso em celular ocorre apenas via Web SPA responsivo no navegador.
- **Persistência e Segurança (*local-first*):**
  - Navegador (Web SPA): `sql.js` (SQLite WASM + snapshot binário em IndexedDB).
  - Desktop (Electron): Vault SQLite atômico (`nexomente-vault.sqlite` com rotação `.bak1..3` e quarentena reversível) via **22 canais IPC** tipados, `sandbox: true`, Electron Fuses (`@electron/fuses`), CSP endurecida sem CDNs externas e chaves de API protegidas por `safeStorage` / AES-GCM (`secureStorage`).
- **Qualidade Técnica e Acabamento Atual:**
  - **543 testes verdes** em **63 suítes** (Vitest) e **0 erros / 0 warnings ESLint**.
  - **851 chaves de internacionalização (`i18n`)** em `pt-BR`, `en-US` e `es-ES`.
  - Fontes **100% locais `.woff2`** (`Plus Jakarta Sans`, `Lora`, `JetBrains Mono`) e 2 temas editoriais: **Papel & Café** (claro) e **Café Torrado** (escuro).

---

## 2. Os 6 Pilares e Funcionalidades Reais (`v1.3.2`)

1. **Dashboard (`Dashboard.jsx`, 707 linhas):**
   - Central única de telemetria e revisões pendentes.
   - Seção colapsável **"Consistência Anual & Metas"** (heatmap de atividade), evitando duplicar KPIs já exibidos na Sidebar/Topbar.
2. **Vault de Notas (`Notas.jsx`, 517 linhas):**
   - Editor rico **TipTap 2.2** com `[[wikilinks]]` bidirecionais, equações **LaTeX/KaTeX**, blocos de código, listas de tarefas e modo foco.
   - Bibliotecas nativas: *Inbox*, *Livros*, *Projetos*, *Ideias*, *Estudo* e *Referências*.
   - Importação em lote de arquivos `.md` (convertidos para HTML e armazenados dentro do SQLite) e fila inteligente de auto-tagging offline (`tags_queue` drenada via `AsyncMutex`).
3. **Flashcards FSRS + Forja IA (`Flashcards.jsx`, 1.023 linhas):**
   - Agendador **FSRS** configurável (retenção desejada de 80% a 97%), passos de aprendizado/reaprendizado, *Cloze Deletion* (`{{c1::...}}`), detecção de *leech*, barra flutuante de *Desfazer* com zero layout shift e atalhos de teclado (`Espaço`/`Enter`, `1–4`, `Z`).
   - **Forja IA:** leitura de textos e PDFs com chunking + busca **BM25** e ancoragem literal (`citacao_base`) para reduzir alucinações.
   - Importação em lote `frente;verso`.
4. **Grafo de Conhecimento Duplo (`Graph.jsx`, 1.060 linhas):**
   - Motor **Cósmico 2D Canvas** orientado a *dirty-flag* (**0% de CPU ociosa**), suporte Retina/DPR, zoom centrado no cursor, envoltória convexa por cluster e estrelas douradas para nós socráticos.
   - Alternância em 1 clique para **Cytoscape.js** clássico (blindado contra crashes pós-`destroy()` na `v1.3.2`) e deep link direto para o Editor de Notas.
5. **Dojo de Poesia & Oratória Offline (`Poemas.jsx`, 980 linhas):**
   - Reconhecimento de fala **100% offline** via **Vosk WASM** (*lazy-loaded*).
   - Pipeline acústico DSP 16kHz (Highpass 85Hz, Boost Vocal 2.8kHz, Lowpass 7.2kHz, Silence Gate -50dBFS) + decodificador fonético **Metaphone PT-BR** + espectrograma RMS de 36 barras para recitação e memória ativa palavra-a-palavra.
6. **Copiloto Neural (`Ctrl+J`), Tutor Socrático, Foco & Tamagotchi Kora:**
   - Drawer lateral com streaming SSE, menção `@nota` / clipe de notas, **Tutor Socrático** de 5 fases (*LearnHarness*) com diagramas **Mermaid 12** interativos (zoom/pan + DOMPurify).
   - Respostas longas em balões vinculados (*Curta vs. Longa*, até 5 partes) e exportação da conversa para Notas.
   - **Voz Neural HD** (`msedge-tts` com vozes brasileiras *Francisca*, *Antonio*, *Thalita* + fallback Web Speech) e leitor fonético de fórmulas LaTeX.
   - Cronômetro **Pomodoro / Foco Profundo** na Topbar + widget PiP (`MiniTimerWidget`).
   - **Tamagotchi Kora:** companheiro virtual de 30 níveis com **HP (0–150)** que cai com períodos sem estudar, recuperado por revisões/notas/recitações e protegido por *streak freezes*.
7. **IA Híbrida (`node-llama-cpp` + HTTP OpenAI-compatível):**
   - Motor embutido local via `node-llama-cpp@3.22.1` (GGUF, ex.: **Gemma 4 E2B `Q4_K_M`**, 3,2 GB + `mmproj` 942 MB = ~4,2 GB) com presets de hardware (`8k`, `4k`, `2k`).
   - Provedores externos HTTP SSE com presets de 1 clique (**Google Gemini**, **OpenRouter**, **Groq**, **Ollama**, **LM Studio**) e fallback automático para o motor local.
8. **Onboarding & Configurações:**
   - **Tour Breve automático** de 6 passos disparado **650 ms** após o primeiro acesso + **Tour Completo** sob demanda em Configurações.
   - `BasicSettingsView` limpa (*Perfil*, *Tema*, *Idioma*, *Lembretes*) e `AdvancedSettingsFocusView` em modo foco imersivo (retorna com `←` ou `Esc`).

---

## 3. Restrições, Limitações e Fricções Reais (Evidências do Código-Fonte)

- **Sem sincronização automática multi-dispositivo (nuvem / P2P / pasta sincronizada):** trocar entre Desktop Electron e Web SPA mobile exige exportar/importar JSON manualmente (`DataBackupSettings.jsx`, com criptografia opcional AES-256-GCM). O restore **sobrescreve o banco SQLite inteiro** sem merge incremental de notas ou histórico FSRS (apenas `copilotThreads` faz merge).
- **Sem app mobile nativo (iOS/Android):** revisar flashcards no ônibus ou consultar notas no celular depende do Web SPA no navegador, sem sincronização automática nem notificações push nativas.
- **Barreira inicial de IA local vs. nuvem:** `appDefaults.js` define `nexomente_ai_provider: "embedded"` com `nexomente_embedded_path: ""`, porém os binários `.gguf` (**~3,2 a 4,2 GB**) ficam **fora do instalador** (`!electron/models/**/*` em `package.json`). No Web SPA o motor embutido não existe, exigindo configuração BYOK de chave API ou servidor local (Ollama/LM Studio).
- **Vault nasce vazio e conteúdo de exemplo fica escondido:** o pacote rico de *"20 Filósofos"* (`philosophySeed.js` com notas interligadas por `[[wikilinks]]`, flashcards e poemas) **não** é oferecido no onboarding — fica oculto em *Configurações → Avançado → Backup & Dados*.
- **Toggle "placebo" de lembretes (`BasicSettingsView.jsx:30,56`):** o interruptor `nexomente_notif_study` apenas salva um booleano em `localStorage` (e é removido no reset em `DataBackupSettings.jsx:263`), sem nenhum agendador ou disparo real de notificação no app.
- **Lock-in de formato vs. Obsidian/Anki:** notas são armazenadas como **HTML dentro do SQLite**, e não arquivos `.md` planos no disco como no Obsidian. O app importa `.md`, mas **não** exporta o Vault em lote para Markdown nem importa baralhos `.apkg` do Anki.
- **Tensão de identidade / amplitude de escopo:** reúne PKM sério, SRS estilo Anki, Tutor Socrático, **Dojo de Poesia/Oratória** (exibido na barra principal com badge `AI`) e **Tamagotchi Kora com perda de HP**. Existe risco de usuários minimalistas ou corporativos perceberem o produto como "carregado demais", "sem foco" ou "infantilizado".
- **Atritos concretos de UX e coerência de design auditados:**
  - `BottomNav.jsx` (mobile) possui **6 abas** (`Início`, `Notas`, `Dojo`, `Cards`, `Grafo`, `Config`) com rótulos `9px` uppercase — acima da recomendação ergonômica de 4–5 itens.
  - `Sidebar.jsx` (desktop) adota auto-hide por hover (`w-16` → `w-64`) por padrão quando não fixada, ocultando rótulos de navegação até o mouse passar ou o usuário fixar (pin).
  - **72 ocorrências** de cores/estilos inline hardcoded (`bg-[#...]` / `text-[#...]` / `style={{...}}`) e **34 ocorrências** de `rounded-[...]`, quebrando o tema claro **Papel & Café** em componentes escuros fixos como `MermaidViewer.jsx` (`bg-[#0f172a]`) e `MiniTimerWidget.jsx` (`bg-[#0b0e14]/95`), além de sub-temas paralelos em `PoemaLeitura.jsx`.
  - Strings residuais hardcoded em português fora do `i18n` em toasts (`BasicSettingsView.jsx:45,57`, `Notas.jsx:500`, `Flashcards.jsx:467`).
  - Páginas monolíticas (`Graph.jsx` 1.060L, `Flashcards.jsx` 1.023L, `Poemas.jsx` 980L).
  - Ausência de ecossistema de plugins de terceiros e ausência de colaboração/compartilhamento.

---

## 4. Concorrentes de Referência

- **Obsidian:** referência de PKM *local-first* com arquivos `.md` planos (propriedade real dos dados), sincronização flexível e ecossistema massivo de plugins; criticado por não ter SRS FSRS robusto nativo, não ter tutor socrático/IA integrada e exigir configuração manual pesada.
- **Anki:** referência máxima de repetição espaçada (FSRS oficial, otimizador de parâmetros, `.apkg`, add-ons) e sync gratuito (AnkiWeb) entre desktop e mobile; criticado por UI datada e desconexão com anotações/escrita.
- **Notion:** referência de UX moderna, organização visual, nuvem multi-dispositivo transparente e colaboração; criticado por lock-in proprietário em nuvem, fraqueza offline e ausência de SRS/FSRS nativo.
- **RemNote / Logseq:** referências diretas de unificação **Notas + Flashcards**; criticadas respectivamente por modelo pago/nuvem denso (RemNote) e desempenho/curva técnica de outliner (Logseq).

---

## 5. Pergunta Central da Simulação (360°)

> *Como diferentes perfis brasileiros (estudantes/concurseiros, estudantes de medicina, power users de Obsidian + Anki, usuários casuais de Notion, usuários de RemNote/Logseq, designers de produto/UX focados em coerência visual e acessibilidade, devs/entusiastas de IA local GGUF/Ollama e PMs focados em retenção `D1/D7/D30`) reagem ao **NexoMente `v1.3.2`** nos dias **D1, D7 e D30**? Quais atritos de produto, arquitetura *local-first* sem sync, UX e coerência de design derrubam retenção? Como ele se compara honestamente com **Obsidian, Anki, Notion e RemNote/Logseq**? O que gera polarização entre os perfis (ex.: Dojo + Tamagotchi Kora vs. minimalismo PKM+SRS; IA local 4,2 GB vs. BYOK nuvem)? E quais mudanças para `v1.4 / v2.0` têm o maior retorno sobre retenção e confiança?*
