# MAPA DE CONEXÕES DO NEXOMENTE

> **Visão Geral**  
> O NexoMente é uma aplicação híbrida (Web SPA + Desktop Electron) voltada para estudos, gestão de conhecimento e raciocínio com IA.  
> O núcleo de persistência opera via SQLite compilado em WebAssembly (`SQL.js`) no navegador e `better-sqlite3` no processo principal do Electron, exposto por barramento IPC.  
> O estado de interface e os subsistemas de gamificação (Tamagotchi de 30 níveis) e timer de estudos são orquestrados por stores reativas Zustand.  
> As inteligências artificiais operam sob uma camada de abstração com suporte a LM Studio, Google Gemini e LLM embutida nativa (`node-llama-cpp`).  
> O mapa a seguir cataloga todos os hubs centrais, nós funcionais, canais IPC e matrizes de impacto validados estritamente no código-fonte.

---

## 1. HUBS (Recursos Compartilhados)

### HUB: i18n-engine (Internacionalização Desacoplada PT-BR / EN-US / ES-ES)
- **Arquivo**: `app/src/lib/i18n.js:1`
- **Implementação**: Store Zustand `useI18nStore` + hook `useTranslation()` persistido em `localStorage('nexomente_locale')`.
- **Descrição**: Arquitetura de internacionalização baseada em chaves e dicionários (`pt-BR`, `en-US`, `es-ES`) para eliminar textos hardcoded nas telas principais, subcomponentes e navegação.
- **Usado por**:
  - `layout: Sidebar` (`app/src/components/layout/Sidebar.jsx`)
  - `layout: Header` (`app/src/components/layout/Header.jsx`)
  - `página: Dashboard` (`app/src/pages/Dashboard.jsx`)
  - `página: Notas` (`app/src/pages/Notas.jsx`)
  - `página: Poemas` (`app/src/pages/Poemas.jsx`)
  - `página: Flashcards` (`app/src/pages/Flashcards.jsx`)
  - `página: Graph` (`app/src/pages/Graph.jsx`)
  - `componente: Editor & Notas` (`NotaLista.jsx`, `EditorToolbar.jsx`, `EditorContextMenus.jsx`, `AIBar.jsx`, `BibliotecaPanel.jsx`, `NoteMetadata.jsx`, `TagPickerModal.jsx`, `CategoriaSelector.jsx`)
  - `componente: Flashcards & Forja IA` (`FlashcardViewer.jsx`, `GeradorForjaTab.jsx`, `GeradorBancoTab.jsx`, `GeradorStatsTab.jsx`, `GeradorGestaoTab.jsx`, `ImporterModal.jsx`)
  - `componente: Copiloto Neural` (`AICopilotDrawer.jsx`, `CopilotMessageContent.jsx`, `AIMemoryIndicator.jsx`, `CopilotReasoning.jsx`, `CopilotSources.jsx`, `AIOnboardingCard.jsx`, `MermaidViewer.jsx`, `NoteAttachPopover.jsx`, `ModelSelectorPopover.jsx`, `AIFallbackModal.jsx`, `AIPerformancePanel.jsx`)
  - `componente: Timer` (`MiniTimerWidget.jsx`)
  - `componente: Gamificação & Dashboard` (`ActivityHeatmap.jsx`, `GoalRingsCard.jsx`)
  - `componente: Dojo de Poemas` (`PoemaRecitacao.jsx`, `PoemasGerenciador.jsx`, `PoemasListaTab.jsx`, `PoemaLeitura.jsx`)
  - `componente: Configurações` (`BasicSettingsView.jsx`, `AdvancedSettingsFocusView.jsx`, `AIProviderSettings.jsx`, `DataBackupSettings.jsx`, `SyncSettings.jsx`, `FSRSSettings.jsx`)
- **Se quebrar**: As chaves de tradução não são resolvidas na interface e o seletor de idiomas deixa de atualizar os textos.

### HUB: db-store (WASM Engine, DatabaseAdapter & Repositórios Zustand)
- **Arquivo**: `app/src/store/useDBStore.js:13`
- **Implementação**: `app/src/lib/db/wasmEngine.js:19`, `app/src/infra/db/DatabaseAdapter.js:1`, `app/src/lib/db/philosophySeed.js:1`, repositórios em `app/src/lib/db/repositories/`
- **Descrição**: Motor central de persistência híbrida SQLite (WASM in-memory + espelhamento em IndexedDB snapshot com fallback em Base64 `localStorage('nexomente_db')`, reconciliação de notas pré-boot e purga completa `purgeAllStorage()`). Expõe repositórios para Notas, Pastas, Matérias, Sessões de Estudo, Flashcards, XP e Poemas.
- **Usado por**:
  - `hook: useNotes` (`app/src/hooks/useNotes.js`)
  - `hook: useMaterias` (`app/src/hooks/useMaterias.js`)
  - `hook: useFlashcards` (`app/src/hooks/useFlashcards.js`)
  - `store: useStudyTimerStore` (`app/src/store/useStudyTimerStore.js`)
  - `página: Study` (`app/src/pages/Study.jsx`)
  - `página: Statistics` (`app/src/pages/Statistics.jsx`)
- **Se quebrar**: Toda a leitura e gravação de notas, cards, matérias, poemas e histórico de estudo falha e o app entra em modo de erro.

### HUB: ai-provider (Motor Híbrido de IA GGUF & HTTP com Fallback Resiliente)
- **Arquivo**: `app/src/lib/ai/aiProvider.js:29`
- **Implementação**: `app/src/lib/ai/embeddedService.js`, `app/src/lib/ai/httpProvider.js`, `app/src/lib/ai/socraticPrompts.js`, `app/src/lib/ai/aiDiagnostics.js`, `electron/ipc/aiHandlers.js`, `vite.config.js`
- **Descrição**: Roteador do motor de inteligência artificial híbrido, unificado e resiliente. Suporta inferência local embutida (`node-llama-cpp@3.22.1` nativo apontando para `electron/models/gemma-4-E2B-it-GGUF/gemma-4-E2B-it-Q4_K_M.gguf` via IPC `ai:embeddedChat` no Electron ou middleware `/api/embedded/chat` no Vite) e provedores remotos HTTP compatíveis com OpenAI/OpenRouter (`httpProvider.js`) com autenticação Bearer, chaveamento transparente e fallback automático para a LLM local embutida em caso de falha de conexão ou erro HTTP. Contém a máquina pedagógica socrática (`socraticPrompts.js`) para aprendizado dedutivo.
- **Usado por**:
  - `store: useAIStore` (`app/src/store/useAIStore.js`)
  - `hook: useAIModel` (`app/src/hooks/useAIModel.js`)
  - `parser: gerarQuestoesComIA` (`app/src/lib/parser.js`)
  - `componente: AICopilotDrawer` (`app/src/components/ai/AICopilotDrawer.jsx`)
  - `página: AIChat` (`app/src/pages/AIChat.jsx`)
  - `página: Graph` (`app/src/pages/Graph.jsx`)
  - `página: Settings` (`app/src/pages/Settings.jsx`)
- **Se quebrar**: Chat neural, geração de questões da forja, resumos e sugestão de tags deixam de responder.

### HUB: tamagotchi-engine (Gamificação, Níveis e HP)
- **Arquivo**: `app/src/store/useTamagotchiStore.js:84`
- **Implementação**: Estado Zustand persistido em `localStorage` (`tamagotchi_storage`).
- **Descrição**: Controla ciclo de vida do pet virtual (30 níveis, estágios de evolução, HP de 0 a 150, penalidade por dias ausentes, proteção e preservação de streak com escudos de gelo `streak_freezes`, multiplicadores de XP e recompensas).
- **Usado por**:
  - `componente: TamagotchiWidget` (`app/src/components/gamification/TamagotchiWidget.jsx`)
  - `componente: KoraProfileModal` (`app/src/components/gamification/KoraProfileModal.jsx`)
  - `componente: Sidebar` (`app/src/components/layout/Sidebar.jsx`)
  - `componente: Header` (`app/src/components/layout/Header.jsx`)
  - `store: useStudyTimerStore` (`app/src/store/useStudyTimerStore.js`)
  - `página: Dashboard` (`app/src/pages/Dashboard.jsx`)
  - `página: Poemas` (`app/src/pages/Poemas.jsx`)
  - `página: Statistics` (`app/src/pages/Statistics.jsx`)
- **Se quebrar**: Progressão de níveis congela, XP de estudos e cards não é computado na evolução do avatar e widgets do pet somem ou quebram o layout.

### HUB: study-timer-engine (Timer de Estudos & MiniTimer PiP)
- **Arquivo**: `app/src/store/useStudyTimerStore.js:39`
- **Implementação**: Timer persistente global com suporte a Pomodoro (25m), Foco Profundo (50m) e Descanso (5m) com guarda de monotonicidade temporal (< 3000ms delta).
- **Descrição**: Gerencia contagem regressiva imune a trocas de aba e suspensão de SO, registro atômico de sessões em `SessoesEstudo`, entrega de XP com confetti e controle do widget miniaturizado (`MiniTimerWidget`).
- **Usado por**:
  - `página: Study` (`app/src/pages/Study.jsx`)
  - `componente: MiniTimerWidget` (`app/src/components/study/MiniTimerWidget.jsx`)
  - `componente: CircularTimer` (`app/src/components/study/CircularTimer.jsx`)
  - `raiz: App` (`app/src/App.jsx`)
- **Se quebrar**: O cronômetro de estudo para de contar, sessões não são salvas no banco e o PiP não abre ao trocar de tela.

### HUB: ui-store (Navegação Global, Modo Foco & Ações Cruzadas)
- **Arquivo**: `app/src/store/useUIStore.jsx:8`
- **Implementação**: Estado Zustand com persistência de preferências de interface (`nexomente_user_name`, `nexomente_sidebar_open`, `nexomente_onboarding_done`) e estado em memória `advancedSettingsOpen` (resetado ao sair da aba `settings`).
- **Descrição**: Controla aba ativa do aplicativo, visibilidade da barra lateral, nome do usuário, modo foco total das Configurações Avançadas (`openAdvancedSettings` / `closeAdvancedSettings`) e despacho de deep links de notas (`pendingNoteAction`).
- **Usado por**:
  - `hook: useAnimatedStreamText` (`app/src/hooks/useAnimatedStreamText.js`)
  - `componente: AnimatedCopilotText` (`app/src/components/ai/AnimatedCopilotText.jsx`)
  - `componente: AppTourOverlay` (`app/src/components/tour/AppTourOverlay.jsx`)
  - `raiz: App` (`app/src/App.jsx`)
  - `layout: Sidebar` (`app/src/components/layout/Sidebar.jsx`)
  - `layout: Header` (`app/src/components/layout/Header.jsx`)
  - `layout: BottomNav` (`app/src/components/layout/BottomNav.jsx`)
  - `página: Dashboard` (`app/src/pages/Dashboard.jsx`)
  - `página: Notas` (`app/src/pages/Notas.jsx`)
  - `página: Graph` (`app/src/pages/Graph.jsx`)
  - `página: Statistics` (`app/src/pages/Statistics.jsx`)
  - `página: Settings` (`app/src/pages/Settings.jsx`)
  - `componente: BasicSettingsView` (`app/src/components/settings/BasicSettingsView.jsx`)
  - `componente: AdvancedSettingsFocusView` (`app/src/components/settings/AdvancedSettingsFocusView.jsx`)
  - `componente: AICopilotDrawer` (`app/src/components/ai/AICopilotDrawer.jsx`)
  - `página: Onboarding` (`app/src/pages/Onboarding.jsx`)
- **Se quebrar**: O roteamento do app para de responder, atalhos de navegação não funcionam e deep links entre Dashboard/Grafo e Editor falham.

### HUB: fsrs-config-engine (Parâmetros FSRS & Repetição Espaçada)
- **Arquivo**: `app/src/store/useFSRSConfigStore.js:34`
- **Implementação**: Estado Zustand com middleware `persist` em `localStorage('nexomente_fsrs_config')`.
- **Descrição**: Controla a taxa de retenção desejada (0.80 a 0.97), passos de aprendizado e reaprendizado, intervalos de graduação/fácil, multiplicadores de facilidade e limite de sanguessugas (leech).
- **Usado por**:
  - `algoritmo: sm2` (`app/src/hooks/sm2.js`)
  - `componente: FSRSSettings` (`app/src/components/settings/FSRSSettings.jsx`)
  - `página: Settings` (`app/src/pages/Settings.jsx`)
- **Se quebrar**: O agendador Anki SRS volta para intervalos estáticos padrão e as preferências de retenção não são respeitadas.

### HUB: audio-decoder-engine (Decodificador Acústico, DSP Vocal, Motor Híbrido STT & Alinhamento PT-BR)
- **Arquivo**: `app/src/lib/audio/audioDecoder.js:1`
- **Implementação**: Cadeia DSP transparente (`Highpass 70Hz + Lowpass 7600Hz + Gain 1.25 + Compressor leve`), reamostragem 16kHz adaptativa sem hard-gate destrutivo (`prepareAudioFrameForASR`), proteção anti-fase, analisador de prosódia, decodificador fonético PT-BR corrigido, alinhamento tolerante com lookahead/fusão (`alinharTranscricaoVerso`) e hook híbrido `useVosk.js` (Web Speech PT-BR com fallback automático para Vosk Offline + seleção de microfone).
- **Descrição**: Central de processamento e decodificação acústica de áudio local. Transforma a voz captada do microfone em sinal limpo de 16.000 Hz nativo do Vosk Kaldi, extrai vocabulário para gramáticas dinâmicas contextuais e calcula cadência física e dicção sonoras.
- **Usado por**:
  - `hook: useVosk` (`app/src/hooks/useVosk.js`)
  - `página: Poemas` (`app/src/pages/Poemas.jsx`)
  - `componente: PoemaRecitacao` (`app/src/components/poemas/PoemaRecitacao.jsx`)
  - `componente: AICopilotDrawer` (`app/src/components/ai/AICopilotDrawer.jsx`)
- **Se quebrar**: O microfone volta a captar sinal bruto de 48kHz com ruído e cancelamento de fase estéreo em notebooks, e o reconhecimento fonético poético e do Copiloto perdem tolerância e cadência física.

### HUB: error-diagnostics-engine (Tratamento Global de Erros, Histórico Persistente & Exportação Diagnóstica)
- **Arquivo**: `app/src/core/errorCenter.js:1`
- **Implementação**: `app/src/core/errorSanitizer.js`, `app/src/core/errorExport.js`, `app/src/core/log.js`, `electron/ipc/diagnosticsStorage.js`, `electron/ipc/diagnosticsHandlers.js`
- **Descrição**: Central unificada de captura de erros e avisos do Renderer (`window.error`, `unhandledrejection`, `ErrorBoundary`, `log.*`, DB, IA, Parser) e do Electron Main (`uncaughtException`, `unhandledRejection`, `render-process-gone` e falhas IPC), com modelo estruturado (causa, consequência, módulo, breadcrumbs ≤ 15), redação automática de segredos/caminhos, deduplicação (`15s`), ring-buffer fora do SQLite (`500` itens / `30 dias` + JSONL no Electron) e exportação JSON/Markdown.
- **Usado por**:
  - `raiz: main` (`app/src/main.jsx`)
  - `raiz: App` (`app/src/App.jsx`)
  - `componente: ErrorBoundary` (`app/src/components/ErrorBoundary.jsx`)
  - `store: useUIStore` (`app/src/store/useUIStore.jsx`)
  - `store: useDBStore` (`app/src/store/useDBStore.js`)
  - `motor: wasmEngine` (`app/src/lib/db/wasmEngine.js`)
  - `motor: aiProvider` (`app/src/lib/ai/aiProvider.js`)
  - `componente: DiagnosticsSettings` (`app/src/components/settings/DiagnosticsSettings.jsx`)
  - `componente: BasicSettingsView` (`app/src/components/settings/BasicSettingsView.jsx`)
- **Se quebrar**: Falhas silenciosas, crashes de renderização e exceções IPC deixam de gerar histórico investigável ou relatórios exportáveis.

---

## 2. NÓS (Funcionalidades por Tela)

### NÓ: Dashboard - Edição de Nome do Jogador
- **Arquivo**: `app/src/pages/Dashboard.jsx:48`
- **Fluxo**: Clique no nome (`startEditName`) → input inline → `Enter` / clique em Check (`saveEditName`) → `useUIStore.setUserName(nome)` → gravação em `localStorage('nexomente_user_name')` → toast de sucesso.
- **Usa**: `ui-store`
- **Afeta**: Cabeçalho do Dashboard, Profile Popover no `Header.jsx`, saudação e `Settings.jsx`.

### NÓ: Dashboard - Balão de Fala do Pet
- **Arquivo**: `app/src/components/gamification/TamagotchiWidget.jsx:52`
- **Fluxo**: Clique no avatar do pet (`handlePetClick`) → sorteio de fala situacional baseada em HP e streak (`FALAS_PET`) → renderização com Framer Motion → auto-dismiss após 4000ms.
- **Usa**: `tamagotchi-engine`
- **Afeta**: Feedback visual imediato e engajamento do usuário.

### NÓ: Sidebar - Apresentação e Funções da Kora (`KoraProfileModal`)
- **Arquivo**: `app/src/components/gamification/KoraProfileModal.jsx` (acionado por `Sidebar.jsx`)
- **Fluxo**: Clique no card da Kora na barra lateral → abre modal explicando quem é a Kora, seu status atual (XP, HP, nível/30, ofensiva e escudos) e suas 4 mecânicas principais, com atalho direto para Flashcards.
- **Usa**: `tamagotchi-engine`, `ui-store`
- **Afeta**: Clareza de onboarding da gamificação e acesso rápido à revisão.

### NÓ: Dashboard - Botão Rápido Criar Nota
- **Arquivo**: `app/src/pages/Dashboard.jsx:134`
- **Fluxo**: Clique em "NOTA" → `setPendingNoteAction({ action: 'create' })` → `setActiveTab('notes')` → `Notas.jsx:126` captura ação pendente → dispara `criarNota('nota')` → foca novo documento em modo de edição.
- **Usa**: `ui-store`, `db-store` (repositório `Notas`)
- **Afeta**: Navega para o Editor de Notas e cria novo registro instantaneamente.

### NÓ: Dashboard - Deep Link de Notas Recentes
- **Arquivo**: `app/src/pages/Dashboard.jsx:217`
- **Fluxo**: Clique no card da nota recente → `setPendingNoteAction({ noteId })` → `setActiveTab('notes')` → `Notas.jsx:126` busca nota por ID no `useNotes` → define `notaSelecionada` e `setEditando(true)` → exibe no TipTap pronto para edição.
- **Usa**: `ui-store`, `hook: useNotes`
- **Afeta**: Transição de tela e seleção determinística no editor.

### NÓ: Dashboard - Curadoria Poética & Modal Dojo
- **Arquivo**: `app/src/pages/Dashboard.jsx:282`
- **Fluxo**: Clique em "Recitar no Dojo" → `setModalDojoAberto(true)` → renderiza overlay modal de `PoemaRecitacao.jsx` com `onClose` e `onFinish` conectados → inicializa reconhecimento de voz Vosk (`useVosk`) e credita `+25 XP` ao concluir.
- **Usa**: `db-store` (repositório `Poemas`), `tamagotchi-engine`, Vosk Browser
- **Afeta**: Executa sessão de oratória poética diretamente da home e concede XP.

### NÓ: Timer Global - Conclusão de Sessão & Crédito de XP
- **Arquivo**: `app/src/store/useStudyTimerStore.js:139`
- **Fluxo**: Timer atinge `0s` → `concluirSessao()` → `SessoesEstudo.completar(sessaoId)` → `XP.add(xpGanho)` → `useTamagotchiStore.addBonusXp(xpGanho)` → `playCompletionChime()` emite áudio Web Audio API → disparo de confetti na tela.
- **Usa**: `study-timer-engine`, `db-store`, `tamagotchi-engine`
- **Afeta**: XP do usuário, cura proporcional do pet virtual, histórico de sessões em `Statistics.jsx`.

### NÓ: Sala de Estudos - MiniTimer PiP Flutuante
- **Arquivo**: `app/src/components/study/MiniTimerWidget.jsx:59`
- **Fluxo**: Usuário navega para qualquer outra aba enquanto timer roda → `App.jsx:55` detecta saída da aba `study` com sessão ativa e seta `isMiniaturized(true)` → widget flutuante renderiza no canto inferior direito → botões Play/Pause/Abandonar operam a store → clique no widget chama `setActiveTab('study')` restaurando a tela cheia.
- **Usa**: `study-timer-engine`, `ui-store`
- **Afeta**: Continuidade visual dos estudos durante multitarefa.

### NÓ: Editor de Notas - Autosalvamento com Debounce & Status
- **Arquivo**: `app/src/hooks/useNotaEditor.js:77`
- **Fluxo**: Digitação no TipTap ou alteração do título → `onUpdate` sincroniza imediatamente `notaSelecionada.conteudo` em memória e aciona `setSaveStatus('saving')` → temporizador de debounce de 600ms (ou clique no botão `Salvar` / `Ctrl+S`) grava `NotasRepo.update(id, { conteudo, titulo })` no SQLite WASM → `setSaveStatus('saved')`. Ao criar nota em uma Biblioteca (`Livros`, `Projetos`, `Ideias`, `Estudo`, `Bíblia`, `Inbox`), a nota herda o `tipo` e `pasta_id` da categoria ativa.
- **Usa**: `db-store` (repositório `Notas`)
- **Afeta**: Persistência do conteúdo, título, categoria da biblioteca e metadados das notas (`inbox`, `processado`, `referencia`, `arquivado`, `ativo`).

### NÓ: Editor de Notas - Barra de Formatação (`EditorToolbar`)
- **Arquivo**: `app/src/components/editor/EditorToolbar.jsx:32`
- **Fluxo**: Clique nos botões de formatação → `editor.chain().focus()...run()` (Negrito, Itálico, Sublinhado, Tachado, Marca-texto, Código, H1/H2/H3, Lista com Marcadores, Lista Numerada com `.ProseMirror ol`, Lista de Tarefas, Citação, Bloco de Código, Fórmula LaTeX via prompt `$formula$`, Linha Divisória, Inserir/Remover Link via `setLink`/`unsetLink`, Desfazer/Refazer e Modo Foco).
- **Usa**: TipTap Editor, `index.css` (`.ProseMirror`)
- **Afeta**: Formatação visual em tempo real do documento e persistência HTML.

### NÓ: Editor de Notas - Botão AI Tag#
- **Arquivo**: `app/src/components/editor/AIBar.jsx:22`
- **Fluxo**: Clique em `Tag#` → `useNotaEditor.handleTagsOpen()` → `lmStudioService.suggestTags(nota)` → extração de palavras-chave com IA → abertura do modal `TagPickerModal` → confirmação adiciona tags via `useNotes.addTag()`.
- **Usa**: `ai-provider`, `hook: useNotes`, `db-store`
- **Afeta**: Metadados da nota, arestas semânticas no Grafo (`Graph.jsx`) e filtros por tags.

### NÓ: Editor de Notas - Botão AI Resumir
- **Arquivo**: `app/src/components/editor/AIBar.jsx:32`
- **Fluxo**: Clique em `Resumir` → `useNotaEditor.handleResumoOpen()` → `lmStudioService.summarizeContent(conteudo)` → prompt com resumo gerado → confirmação insere bloco `<blockquote class="ai-resumo">` no topo do editor TipTap e salva imediatamente.
- **Usa**: `ai-provider`, TipTap Editor, `db-store`
- **Afeta**: Corpo HTML da nota e resumo executivo do documento (`resumo_ia`).

### NÓ: Editor de Notas - Botão Forjar Cards & Ponte para Forja IA
- **Arquivo**: `app/src/hooks/useNotaEditor.js:227`
- **Fluxo**: Clique em `Forjar Cards` → `useNotaEditor.handleCardsOpen()` salva a nota imediatamente (`salvarImediato()`), armazena o conteúdo em `sessionStorage('nexomente_forja_texto')`, define `sessionStorage('nexomente_flashcards_tab', 'forja')` e navega para Flashcards (`window.dispatchEvent('navigate', 'flashcards')`) com a aba Forja IA aberta e pré-preenchida com o texto da nota ativa.
- **Usa**: `ui-store`, `hook: useNotaEditor`, `db-store`
- **Afeta**: Conexão direta e sem atrito entre o Editor de Notas e a Forja de Flashcards com IA.

### NÓ: Editor de Notas - Abertura Direta do Copiloto & Menu Flutuante
- **Arquivo**: `app/src/pages/Notas.jsx:260` e `app/src/components/editor/EditorContextMenus.jsx:45`
- **Fluxo**: Clique em `💬 Copiloto` na barra superior da nota ou seleção de texto seguida de clique em `Copiloto` no menu flutuante (`BubbleMenu`) → despacha evento `toggle-copilot` com payload `{ open: true, note, selectedSnippet }` → Copiloto Neural abre instantaneamente anexando a nota ou trecho selecionado como contexto de estudo adaptativo.
- **Usa**: `TipTap Editor`, `EditorContextMenus.jsx`, `Notas.jsx`, `AICopilotDrawer.jsx`
- **Afeta**: Transição bidirecional fluida entre anotações ativas e estudo com IA.

### NÓ: Central de Flashcards - Avaliação Anki SRS, Intervalos Preditivos & Empty State
- **Arquivo**: `app/src/components/flashcards/FlashcardViewer.jsx:131`
- **Fluxo**: Usuário clica no card ou pressiona `Space`/`Enter` → `setMostrandoFrente(!mostrandoFrente)` (animação Flip 3D com renderização Cloze Deletion `{{c1::...}}`). Na face frontal, botões e atalhos 1-4 são bloqueados com prompt `[Espaço] Revelar Resposta`. Após o flip, surgem os 4 botões de classificação com intervalos preditivos FSRS (`previewIntervalo(card, q)`: `<10m`, `1d`, `4d`, `9d`). Ao concluir a fila diária (`paraRevisao.length === 0`), exibe `EmptyState.jsx` comemorativo ("Baralho em dia! 🎉").
- **Usa**: `hook: useFlashcards`, `db-store` (repositório `Flashcards`), `sm2.js` (`ankiSRS`, `parseCloze`, `previewIntervalo`), `EmptyState`
- **Afeta**: Prevenção de avaliações prematuras acidentais, transparência algorítmica Anki/FSRS e experiência de conclusão diária.

### NÓ: Central de Flashcards - Desfazer Imediato (Zero-CLS Floating Bar)
- **Arquivo**: `app/src/pages/Flashcards.jsx:47`
- **Fluxo**: Avaliação recente aciona contagem regressiva de 5 segundos de undo exibida em barra flutuante inferior fixa (`fixed bottom-8 left-1/2 -translate-x-1/2 z-40`), eliminando o layout shift (0 CLS) → clique em "Desfazer" ou tecla `Z` dispara `handleUndo()` → `update(undoCard.id, ...)` restaura o estado SM-2 exato anterior do card no banco.
- **Usa**: `hook: useFlashcards`, `db-store`
- **Afeta**: Previne classificações incorretas acidentais com estabilidade visual absoluta (0 CLS).

### NÓ: Importador Unificado de Conteúdo (Notas `.md` & Flashcards em Lote `frente;verso`)
- **Arquivo**: `app/src/components/common/ImporterModal.jsx:1`
- **Fluxo**: Acionado na barra superior de `Flashcards.jsx` ("Importar em Lote") ou no cabeçalho de `NotaLista.jsx` / `Notas.jsx` → aba **Importar Notas (.md)** lê arquivos locais `.md`/`.markdown` via `FileReader`, extrai o nome como título, converte Markdown para HTML compatível com TipTap (`markdownToTipTapHtml`) e persiste via `useNotes.create()` → aba **Importar Flashcards (frente;verso)** faz parsing linha a linha tolerante a múltiplos `;` no verso (`trimmed.indexOf(';')`), valida em tempo real (`cardStats.valid`/`invalid`) e cria cartões em lote via `useFlashcards.create()`.
- **Usa**: `hook: useNotes`, `hook: useFlashcards`, `db-store`
- **Afeta**: População rápida do Vault de Notas, do Grafo de Conhecimento, da fila FSRS e das curvas de retenção de Ebbinghaus.

### NÓ: Biblioteca Poética - Favoritar Poema
- **Arquivo**: `app/src/components/poemas/PoemasListaTab.jsx:119`
- **Fluxo**: Clique no ícone de estrela de um poema → alternância do ID no array de favoritos salvo em `localStorage('nexomente_poemas_favs')` → atualização reativa do filtro de favoritos no acervo.
- **Usa**: Armazenamento local, acervo de poemas
- **Afeta**: Listagem filtrada de poemas na aba de leitura e no gerenciador.

### NÓ: Biblioteca Poética - Estúdio de Recitação & Oratória com IA de Voz
- **Arquivo**: `app/src/components/poemas/PoemaRecitacao.jsx:67`
- **Fluxo**: Clique em "Iniciar Microfone" / "Iniciar Escuta" (em `Poemas.jsx` ou `PoemaRecitacao.jsx`) → `useVosk.startListening()` carrega singleton WASM offline do Vosk (`/models/vosk/model.zip`), aplica downsampling nativo a 16kHz e mede amplitude RMS real (`audioLevel`) para o espectro de 36 barras → eventos `partialresult` pintam palavras corretas de verde em tempo real sem corromper o ponteiro → eventos `result` consolidam acertos sem avançar erroneamente → transição entre versos utiliza `retrieveFinalResult` sem reiniciar instâncias WASM → término chama `onFinish(poema.id)` que registra recitação, concede `+25 XP` / `+45 XP` ao jogador (`useTamagotchiStore` e `XP.add`) e atualiza `streak_recitacao`.
- **Usa**: Vosk Browser (modelo de fala local WASM singleton com downsample a 16kHz + RMS `audioLevel`), `tamagotchi-engine`, `db-store`
- **Afeta**: Streak de declamação do poema (`streak_recitacao`), ganho de XP e evolução do pet.

### NÓ: Forja de Questões - Geração de Simulado por IA & Conclusão de Lote
- **Arquivo**: `app/src/components/gerador/GeradorForjaTab.jsx:201`
- **Fluxo**: Depósito de material/arquivo (`.txt`, `.md`, `.pdf` ou pré-carregado via `sessionStorage('nexomente_forja_texto')`) no Passo 1 → seleção de disciplina (`materia`), banca, foco BM25 (`topico`), rigor/dificuldade, tipo (múltipla escolha, V/F ou discursiva) e provider no Passo 2 → clique em "Forjar Agora" → `useGerador.gerarComIA(texto, config)` → pipeline de Chunking Inteligente + BM25 (`selecionarChunksRelevantes`) + Micro-Lotes de até 5 questões com ancoragem literal (`citacao_base`) e `QUESTOES_JSON_SCHEMA` → botão "Concluir e Salvar" despacha `setAba('revisar')` com toast de sucesso, eliminando becos sem saída e levando direto para a revisão ativa FSRS.
- **Usa**: `ai-provider`, `hook: useGerador`, `services/exportService`, `serviço: embeddedService`
- **Afeta**: Banco de questões ativas, geração de simulados sem alucinação e retorno imediato ao baralho de repetição espaçada.

### NÓ: Copiloto Neural - Conversação Bidirecional por Áudio (STT + TTS) & Tutor Socrático
- **Arquivo**: `app/src/components/ai/AICopilotDrawer.jsx:195`
- **Fluxo**: Alternador de modo no cabeçalho `[ Assistente | 🎓 Tutor Socrático ]` persistido em `localStorage('nexomente_copilot_mode')` → no modo Socrático injeta `socraticPrompts.js` (`SOCRATIC_SYSTEM_PROMPT` com 5 fases LearnHarness: Sondagem, Árvore Mínima, Passo Único, Checagem Obrigatória e Reparo Imediato) via `aiProvider.chat()` → no modo Assistente despacha para `aiProvider.askAI()` → clique no ícone de Microfone captura fala em tempo real com `useVosk.startListening()` → resposta gerada é formatada e sintetizada em áudio de alta fidelidade pelo motor neural (`neuralTTS.js`) com preservação estrita de todos os estados de áudio e barge-in imediato → suporte a anexação de notas por menção `@` e clipe 📎, com balanceamento adaptativo de tokens (nuvem integral vs. local compacto), botão rápido `🗺️ Mapa & Prática` para geração de diagramas Mermaid + exercícios, escolha Curta vs. Longa com continuação automática em balões vinculados (`groupId`, `partIndex`, `MAX_CHAIN_BUBBLES = 5`), e ações de retorno `📝 Nova Nota` e `📌 Anexar à Nota Ativa` exportando todas as partes vinculadas juntas (`getLinkedGroupText`).
- **Usa**: `ai-provider`, `ui-store`, Vosk Browser (modelo de fala local WASM), `neuralTTS`, `hook: useNotes`, `hook: useFlashcards`, canal IPC `audio:synthesizeSpeech`
- **Afeta**: Entrada de voz, diálogo socrático adaptativo, vinculação bidirecional com notas do Vault e reprodução sonora acessível em qualquer tela via gaveta Copiloto (`Ctrl+J`).

### NÓ: Grafo de Conhecimento - Visualizador Duplo (Cósmico 2D Canvas & Cytoscape Clássico)
- **Arquivo**: `app/src/pages/Graph.jsx:210`
- **Fluxo**: Alternador de visualização na barra superior `[ 🌌 Cósmico | 🕸️ Clássico ]` persistido em `localStorage('nexomente_graph_view_engine')` (padrão Cósmico) → sob motor cósmico ativa `CosmicGraphCanvas.jsx` e destrói Cytoscape com segurança via `safeDestroyCy` (`cyLifecycle.js`); sob clássico inicializa Cytoscape em `containerRef` → ambos os motores compartilham a extração memoizada de nós e arestas de notas, tags e `[[wikilinks]]` → clique em um nó seleciona a nota → clique em "Abrir no Editor" dispara `setPendingNoteAction({ noteId })` e `setActiveTab('notes')` → redireciona diretamente para a edição da nota.
- **Usa**: `CosmicGraphCanvas.jsx`, `clusterGeometry.js`, `cyLifecycle.js`, Cytoscape.js, `hook: useNotes`, `ui-store`
- **Afeta**: Navegação relacional entre notas interligadas e renderização estelar 2D de alta fidelidade com 0% de CPU ociosa.

### NÓ: Fila Inteligente de Auto-Tagging de Notas (Offline vs. Online)
- **Arquivo**: `app/src/lib/ai/tagQueueService.js:1`
- **Fluxo**: Ao criar ou salvar nota → se provedor online (Gemini/Groq/OpenRouter) estiver conectado e ativo, gera tags contextuais em background e anexa silenciosamente com toast; se offline ou motor local ativo, enfileira nota na tabela `tags_queue` do SQLite WASM sem consumir ciclos pesados de CPU/GPU → ao reconectar ou chavear para provedor online, dispara dreno automático via mutex assíncrono processando os itens pendentes em lote.
- **Usa**: `tagsQueueRepo.js`, `wasmEngine.js`, `aiProvider.js`, `httpProvider.js`, `useNotes.js`
- **Afeta**: `Notas.jsx`, `useNotaEditor.js`, metadados de tags de notas.

### NÓ: Repositório de Fila Persistente de Tags (`tags_queue`)
- **Arquivo**: `app/src/lib/db/repositories/tagsQueueRepo.js:1`
- **Fluxo**: Opera o ciclo de vida CRUD dos registros de fila no SQLite WASM (`enqueue`, `peek`, `markProcessing`, `markDone`, `markFailed`, `countPending`).
- **Usa**: `db-store` (`wasmEngine.js`)
- **Afeta**: `tagQueueService.js`.

### NÓ: Renderizador Reativo de Diagramas Mermaid no Tutor Socrático
- **Arquivo**: `app/src/components/ai/MermaidViewer.jsx:1`
- **Fluxo**: Blocos de código ````mermaid emitidos pelo Tutor Socrático em `CopilotMessageContent.jsx` carregam dinamicamente a biblioteca Mermaid (`import('mermaid')`) → renderizam SVG sanitizado via DOMPurify sob tema escuro (#0f172a) com nós destacados "Você está aqui" → suporta zoom, pan, alternância visual/código e fallback tolerante a falhas de sintaxe.
- **Usa**: `DOMPurify`, `mermaid` (dynamic import), `CopilotMessageContent.jsx`
- **Afeta**: `AICopilotDrawer.jsx`, mensagens socráticas com fluxogramas e mapas mentais dedutivos.

### NÓ: Visualizador Cósmico 2D Canvas & Geometria de Clusters (LearnHarness)
- **Arquivo**: `app/src/components/graph/CosmicGraphCanvas.jsx:45` e `app/src/components/graph/clusterGeometry.js:18`
- **Fluxo**: Loop de renderização 2D Canvas nativo orientado a dirty-flag (0% CPU ocioso) com suporte a DPR/Retina e zoom centrado no cursor → nós socráticos destacados com halo âmbar e estrela radiante dourada (`#f59e0b`) → agrupamento estelar por matéria/tag via envoltória convexa (`computeClusterHull`) e matizes HSL estáveis por djb2 (`getClusterHue`) → rótulos com transição suave (zoom-gated labels: galáxias quando k < 1.0, notas individuais quando k >= 0.75).
- **Usa**: HTML5 2D Canvas, `clusterGeometry.js`
- **Afeta**: Desempenho e estética visual do Grafo de Conhecimento.

### NÓ: Ciclo de Vida Seguro do Cytoscape (`cyLifecycle`)
- **Arquivo**: `app/src/components/graph/cyLifecycle.js:11`
- **Fluxo**: `safeDestroyCy(cy, activeLayout)` interrompe o layout assíncrono ativo (`activeLayout.stop()`), cancela animações pendentes (`cy.stop(true, false)`), remove listeners (`cy.removeAllListeners()`), chama `cy.destroy()` de forma idempotente e neutraliza `cy.endBatch`/`cy.startBatch`/`cy._private.renderer` com `NOOP_RENDERER` congelado (além de `forceLayout` usar `animate: 'end'` em `Graph.jsx`), impedindo `Cannot read properties of null (reading 'notify')` em frames residuais ao trocar rápido de aba (ex.: durante o Tour Completo).
- **Usa**: API da instância Cytoscape (`destroyed`, `stop`, `removeAllListeners`, `destroy`, `endBatch`)
- **Afeta**: `Graph.jsx` (motor Clássico), estabilidade de desmontagem do Grafo; coberto por `cytoscapeLifecycleE17.test.js`.

### NÓ: Cabeçalho - Omnibar de Busca Global (`Ctrl+K`)
- **Arquivo**: `app/src/components/layout/Header.jsx:115`
- **Fluxo**: Pressionar `Ctrl+K` ou digitar no campo de busca no cabeçalho → filtra notas e flashcards em tempo real → clique no resultado despacha `setPendingNoteAction({ noteId })` + `onNavigate('notes')` (ou `onNavigate('flashcards')`).
- **Usa**: `ui-store`, `hook: useNotes`, `hook: useFlashcards`
- **Afeta**: Navegação rápida universal a partir de qualquer tela.

### NÓ: Cabeçalho - Central de Notificações e Alertas
- **Arquivo**: `app/src/components/layout/Header.jsx:206`
- **Fluxo**: Clique no ícone `Bell` → abre popover listando flashcards pendentes de revisão hoje (`getParaRevisao()`) e status de Streak/HP do Pet → clique redireciona para `flashcards` ou `study`.
- **Usa**: `hook: useFlashcards`, `tamagotchi-engine`
- **Afeta**: Engajamento diário e acesso imediato às revisões pendentes.

### NÓ: Configurações - Visão Básica Limpa & Modo Foco Total (Avançado)
- **Arquivo**: `app/src/pages/Settings.jsx` (`BasicSettingsView.jsx`, `AdvancedSettingsFocusView.jsx`)
- **Fluxo**: Abre por padrão em `BasicSettingsView.jsx` (Perfil, Aparência, Idioma, Lembretes, toggle `Animação das Respostas no Chat`, card `Guia & Tour do App` e botão `Avançado`). Ao clicar em `Avançado`, `useUIStore.openAdvancedSettings()` oculta `Sidebar`, `Header`, `BottomNav`, `AICopilotDrawer` e `AppTourOverlay` em `App.jsx` e renderiza `AdvancedSettingsFocusView.jsx` sem abas (com acordeões expansíveis e retorno exclusivo pela seta `←` no canto superior esquerdo ou `Escape`).
- **Usa**: `ui-store`, `i18n-engine`, `AIProviderSettings`, `FSRSSettings`, `DataBackupSettings`, `ShortcutsReference`
- **Afeta**: Isolamento visual e cognitivo das preferências essenciais vs. configurações avançadas.

### NÓ: Copiloto Neural - Animação Adaptativa de Resposta (`E22`)
- **Arquivo**: `app/src/components/ai/AnimatedCopilotText.jsx` (`app/src/hooks/useAnimatedStreamText.js`)
- **Fluxo**: Novas mensagens do assistente (`animate: true`) em `AICopilotDrawer.jsx` passam por `useAnimatedStreamText` (typewriter adaptativo em 60fps via `requestAnimationFrame`, indicador de digitação pré-token, fatiamento seguro de `[[WikiLinks]]` e KaTeX `$...$` via `findSafeSliceIndex`, botão `"Mostrar tudo"` e respeito automático a `prefers-reduced-motion` + toggle `nexomente_chat_animation`).
- **Usa**: `ui-store`, `i18n-engine`, `CopilotMessageContent.jsx`
- **Afeta**: `AICopilotDrawer.jsx`, fluidez visual de respostas em streaming ou bloco único.

### NÓ: Guia Interativo - Tour Breve (1º Acesso) & Tour Completo Sob Demanda (`E22`)
- **Arquivo**: `app/src/components/tour/AppTourOverlay.jsx` (`app/src/lib/tour/tourSteps.js`)
- **Fluxo**: Carregado sob demanda via `React.lazy` em `App.jsx`. No 1º acesso (`tourStatus === 'pending' && !onboardingCompleted`), inicia o Tour Breve (6 passos com spotlight e anti-sobreposição geométrica `computeTooltipPosition`), salvando conclusão/pulo em `localStorage('nexomente_tour_v1_status')`. Em Configurações Básicas (`BasicSettingsView.jsx`), o usuário pode rever o Tour Breve ou iniciar o Tour Completo (11 passos com navegação automática entre abas e âncoras `data-tour`).
- **Usa**: `ui-store`, `i18n-engine`, `Sidebar.jsx`, `Header.jsx`, `BasicSettingsView.jsx`
- **Afeta**: Descoberta guiada de funcionalidades sem bloquear a interface (`Esc` / Pular sempre disponíveis).

### NÓ: Dashboard - Heatmap Temático & Anéis de Metas (`E24`)
- **Arquivo**: `app/src/components/gamification/ActivityHeatmap.jsx` (`app/src/components/gamification/GoalRingsCard.jsx`, `app/src/lib/dashboardMetrics.js`)
- **Fluxo**: Seção colapsável "Consistência Anual & Metas" de `Dashboard.jsx` → `ActivityHeatmap` renderiza grade em tokens `--nx-secondary-rgb` / `--nx-primary-rgb` com tooltip posicionado, sincronização hover/teclado entre legenda e células; `GoalRingsCard` renderiza anéis concêntricos SVG com centro dinâmico (progresso geral em repouso, detalhe do anel no hover/foco).
- **Usa**: `i18n-engine`, `dashboardMetrics.js`
- **Afeta**: `Dashboard.jsx`, consistência visual nos temas `vanilla` e `roasted`.

### NÓ: Copiloto Neural - ContextMeter, Raciocínio Dobrável, Fontes RAG & IME (`E24`)
- **Arquivo**: `app/src/components/ai/AIMemoryIndicator.jsx` (`app/src/components/ai/CopilotReasoning.jsx`, `app/src/components/ai/CopilotSources.jsx`, `app/src/lib/ai/copilotInsights.js`)
- **Fluxo**: `AICopilotDrawer.jsx` calcula breakdown estimado de tokens (`computeContextBreakdown`) exibido em `AIMemoryIndicator` (alerta >= 80% + popover), extrai blocos `<think>...</think>` via `extractThinkBlock` para `CopilotReasoning` (`open ?? running`), persiste aditivamente `sources` e `reasoning` em `copilotThreads.js`, renderiza `CopilotSources` clicável para abrir a nota no Editor TipTap e protege o compositor contra submissão durante composição IME.
- **Usa**: `i18n-engine`, `ui-store`, `copilotInsights.js`, `copilotThreads.js`
- **Afeta**: `AICopilotDrawer.jsx`, `copilotThreads.js`, experiência de estudo assistido por IA/RAG.

### NÓ: Configurações - Motor Interno GGUF & Provedor IA
- **Arquivo**: `app/src/components/settings/AIProviderSettings.jsx`
- **Fluxo**: Acessível dentro do Modo Foco Avançado (`AdvancedSettingsFocusView.jsx`); configura provedor ativo (`embedded`/`http`), presets, endpoint, API key (sempre resetada para mascarada ao sair) e caminho `nexomente_embedded_path` (`gemma-4-E2B-it-GGUF`).
- **Usa**: `serviço: embeddedService`, `ai-provider`, `AIPerformancePanel`
- **Afeta**: Seleção do motor ativo e validação de modelos locais antes do uso nas ferramentas de IA.

### NÓ: Configurações - Dados, Backup & Reset com Confirmação Dupla
- **Arquivo**: `app/src/components/settings/DataBackupSettings.jsx`
- **Fluxo**: Acessível dentro do Modo Foco Avançado; exportar/restaurar backup JSON+SQLite ou acionar Zona de Perigo → modal crítico exige digitar `"CONFIRMAR"` (com prioridade de `Escape` sobre a saída do foco) → `purgeAllStorage()` → reload.
- **Usa**: `db-store`, `window.location.reload`
- **Afeta**: Purga total ou parcial de dados de notas, matérias, sessões e flashcards.

### NÓ: Configurações - Diagnóstico & Histórico de Erros (`DiagnosticsSettings`)
- **Arquivo**: `app/src/components/settings/DiagnosticsSettings.jsx`
- **Fluxo**: Acessível dentro do Modo Foco Avançado (seção `'diagnostics'` de `AdvancedSettingsFocusView.jsx` ou via botão `"Ver detalhes"` do toast de erro / `ErrorBoundary`); exibe resumo (`Total`, `Erros & Críticos`, `Avisos`), filtros por severidade/módulo/busca, detalhes expandidos com causa, consequência, breadcrumbs e stack trace, além de exportação JSON/Markdown, cópia e limpeza segura.
- **Usa**: `error-diagnostics-engine`, `i18n-engine`, `ui-store`
- **Afeta**: Investigação assertiva de falhas, exibição do selo discreto em `BasicSettingsView.jsx` e exportação sanitizada.

---

## 3. TABELA DE CANAIS IPC (Main ↔ Renderer)

| Canal IPC | Quem Chama (Renderer) | Quem Trata (Electron Main) | Retorno / Tipo |
|---|---|---|---|
| `secrets:get` | `electron/preload.js` (`secureStorage.js`) | `electron/ipc/secretsHandlers.js:20` | `{ success: boolean, value: string }` |
| `secrets:set` | `electron/preload.js` (`secureStorage.js`) | `electron/ipc/secretsHandlers.js:31` | `{ success: boolean, stored?: boolean }` |
| `secrets:delete` | `electron/preload.js` (`secureStorage.js`) | `electron/ipc/secretsHandlers.js:41` | `{ success: boolean }` |
| `diagnostics:list` | `electron/preload.js` (`errorCenter.js`) | `electron/ipc/diagnosticsHandlers.js:40` | `{ success: boolean, entries: DiagnosticEntry[] }` |
| `diagnostics:record` | `electron/preload.js` (`errorCenter.js`) | `electron/ipc/diagnosticsHandlers.js:49` | `{ success: boolean, entry?: DiagnosticEntry }` |
| `diagnostics:clear` | `electron/preload.js` (`errorCenter.js`) | `electron/ipc/diagnosticsHandlers.js:61` | `{ success: boolean }` |
| `ai:embeddedChat` | `embeddedService.js:38` | `electron/ipc/aiHandlers.js:306` | `{ success: boolean, response: string, tokens: number, modelFile: string }` |
| `ai:getHardwareInfo` | `electron/preload.js:64` *(Interface declarada)* | `electron/ipc/aiHandlers.js:311` | `{ cpu: string, ram: number, gpu: string, vram: number }` |
| `ai:getContextStats` | `electron/preload.js:65` *(Interface declarada)* | `electron/ipc/aiHandlers.js:323` | `{ activeTokens: number, maxTokens: number }` |
| `vault:load` | `electron/preload.js:66` *(Ponte vault)* | `electron/ipc/vaultHandlers.js:16` | `{ success: boolean, bytes: Uint8Array \| null, size: number, source: string \| null }` |
| `vault:save` | `electron/preload.js:67` *(Ponte vault)* | `electron/ipc/vaultHandlers.js:34` | `{ success: boolean, size: number }` |
| `vault:purge` | `electron/preload.js:68` *(Ponte vault)* | `electron/ipc/vaultHandlers.js:42` | `{ success: boolean, directory: string \| null, moved: string[] }` |
| `vault:loadWasm` | `electron/preload.js:29` *(WASM SQLite)* | `electron/ipc/vaultHandlers.js:58` | `{ success: boolean, bytes?: Uint8Array, error?: string }` |
| `audio:synthesizeSpeech` | `electron/preload.js:68` *(Interface nativa)* | `electron/ipc/audioHandlers.js:28` | `{ success: boolean, audioBase64?: string, error?: string }` |
| `window:minimize` | `Header.jsx:292` | `electron/ipc/windowHandlers.js:7` | `void` (janela minimizada) |
| `window:maximize` | `Header.jsx:293` | `electron/ipc/windowHandlers.js:11` | `void` (toggle maximizado) |
| `window:close` | `Header.jsx:294` | `electron/ipc/windowHandlers.js:20` | `void` (janela fechada) |
| `window:isMaximized` | `electron/preload.js:8` *(Interface nativa)* | `electron/ipc/windowHandlers.js:24` | `boolean` |
| `config:get` | `electron/preload.js:11` *(Interface nativa)* | `electron/ipc/windowHandlers.js:29` | `any` (dado gravado em `config.json`) |
| `config:set` | `electron/preload.js:12` *(Interface nativa)* | `electron/ipc/windowHandlers.js:42` | `boolean` |
| `dialog:selectFolder`| `electron/preload.js:15` *(Interface nativa)* | `electron/ipc/windowHandlers.js:59` | `string \| null` (caminho da pasta selecionada) |
| `app:getPath` | `electron/preload.js:58` *(Interface nativa)* | `electron/ipc/windowHandlers.js:73` | `string` (caminho especial do SO) |
| `sync:readFile` | `electron/preload.js` (`syncEngine.js`) | `electron/ipc/syncHandlers.js` | `{ success: boolean, data?: { content: string \| null, found: boolean }, error?: string }` |
| `sync:writeFile` | `electron/preload.js` (`syncEngine.js`) | `electron/ipc/syncHandlers.js` | `{ success: boolean, data?: { path: string, sizeBytes: number }, error?: string }` |

---

## 4. TABELA DE IMPACTO ("Se eu mudar X, verificar Y, Z")

| Se alterar... | Componentes e Arquivos Afetados que Devem Ser Verificados |
|---|---|
| **`wasmEngine.js` / `DatabaseAdapter.js`** *(Schema SQLite / IndexedDB / `saveDB`)* | `useDBStore.js`, todos os 7 repositórios em `app/src/lib/db/repositories/`, `useNotes.js`, `useFlashcards.js`, `useMaterias.js`, testes `resilienceEdgeCases.test.js`, `useDBStore.test.js`, `integration.test.js`, `smoke.test.jsx`. |
| **`aiProvider.js` / `copilotThreads.js` / `copilotInsights.js`** *(Contratos `chat`, `generate`, `getModel`, Threads E19 e Insights E24)* | `useAIStore.js`, `useAIModel.js`, `embeddedService.js`, `AICopilotDrawer.jsx`, `AIMemoryIndicator.jsx`, `CopilotReasoning.jsx`, `CopilotSources.jsx`, `DataBackupSettings.jsx`, `AIChat.jsx`, `parser.js`, `useGerador.js`, `AIBar.jsx`, `Notas.jsx`, testes `aiService.test.js`, `copilotE19.test.js`, `copilotShadcnE24.test.jsx`. |
### NOVOS MÓDULOS E25 — Confiança, UX & Onboarding (`ADR-0021`)
- **`app/src/lib/reminders/studyReminders.js`** *(Lembretes locais `Notification API` + `.ics` RFC 5545)* → usado por `App.jsx`, `BasicSettingsView.jsx`, teste `remindersE25.test.js`.
- **`app/src/lib/storage/backupMerge.js`** *(Merge SQLite transacional não-destrutivo + snapshot prévio)* → usado por `DataBackupSettings.jsx`, teste `backupMergeE25.test.js`.
- **`app/src/lib/ai/aiDiagnostics.js`** *(Diagnóstico CORS/porta/auth sem expor chaves)* → usado por `AIProviderSettings.jsx`, `AIOnboardingCard.jsx`, `AICopilotDrawer.jsx`, teste `aiOnboardingE25.test.jsx`.
- **`app/src/components/ai/AIOnboardingCard.jsx`** *(Assistente guiado de 1º uso da IA no Copiloto)* → usado por `AICopilotDrawer.jsx`, teste `aiOnboardingE25.test.jsx`.

### NOVOS MÓDULOS E26 — Portabilidade Real (`ADR-0022`)
- **`app/src/lib/storage/zipCodec.js`** *(Codec ZIP client-side zero-dependência com anti-zip-bomb e anti-traversal)* → usado por `markdownExport.js`, `ankiApkgImporter.js`, teste `portabilityE26.test.js`.
- **`app/src/lib/storage/markdownExport.js`** *(Exportação em lote do Vault para `.md` em `.zip` preservando `[[wikilinks]]` e YAML)* → usado por `DataBackupSettings.jsx`, teste `portabilityE26.test.js`.
- **`app/src/lib/storage/ankiApkgImporter.js`** *(Importação de baralhos Anki `.apkg` via `sql.js` com sanitização HTML)* → usado por `ImporterModal.jsx`, teste `apkgImporterE26.test.jsx`.

### NOVOS MÓDULOS E27 — Sincronização Multi-Dispositivo Opt-In E2EE (`ADR-0023`)
- **`app/src/lib/storage/syncEngine.js`** *(Envelope cifrado AES-256-GCM + SHA-256, merge SQLite/threads e transportes arquivo/pasta/WebDAV)* → usado por `SyncSettings.jsx`, teste `syncEngineE27.test.js`.
- **`app/src/components/settings/SyncSettings.jsx`** *(Painel de sync E2EE com 3 modos sem persistir senha E2EE)* → usado por `AdvancedSettingsFocusView.jsx`, teste `syncSettingsE27.test.jsx`.
- **`electron/ipc/syncHandlers.js`** *(Handlers IPC `sync:readFile`/`sync:writeFile` confinados à pasta configurada com escrita atômica)* → registrado em `electron/main.js`, exposto em `electron/preload.js`, teste `syncEngineE27.test.js`.

| **`dashboardMetrics.js`** *(Níveis do Heatmap e Geometria dos Anéis E24)* | `ActivityHeatmap.jsx`, `GoalRingsCard.jsx`, `Dashboard.jsx`, teste `dashboardShadcnE24.test.jsx`. |
| **`eventBus.js` (`@core/events`)** *(Eventos de Domínio)* | `useFlashcards.js`, `useTamagotchiStore.js`, teste `aiService.test.js`. |
| **`useTamagotchiStore.js`** *(Níveis, XP, HP e Passivas)* | `TamagotchiWidget.jsx`, `LevelCard.jsx`, `Header.jsx`, `Dashboard.jsx`, `Statistics.jsx`, `useStudyTimerStore.js`, `eventBus.js`, teste `resilienceEdgeCases.test.js`. |
| **`useStudyTimerStore.js`** *(Timer, Estados de Estudo e Sessões)* | `Study.jsx`, `MiniTimerWidget.jsx`, `CircularTimer.jsx`, `App.jsx`, `Statistics.jsx`, teste `resilienceEdgeCases.test.js`, `miniTimer.test.jsx`, `behavioralScreen.test.jsx`. |
| **`useUIStore.jsx`** *(Abas, Ações Pendentes, Categorias, Nome)* | `App.jsx`, `Sidebar.jsx`, `Header.jsx`, `Dashboard.jsx`, `Notas.jsx`, `Graph.jsx`, `Statistics.jsx`, `Settings.jsx`, `AIChat.jsx`, `Onboarding.jsx`, teste `useUIStore.test.js`. |
| **`useNotes.js`** *(CRUD de Notas e Tags)* | `Notas.jsx`, `NotaLista.jsx`, `CategoriaSelector.jsx`, `BibliotecaPanel.jsx`, `useNotaEditor.js`, `Graph.jsx`, `Statistics.jsx`, `Dashboard.jsx`, `Header.jsx`, teste `useNotes.test.js`, `smoke.test.jsx`. |
| **`useFlashcards.js`** / **`ankiSrsEngine.js`** / **`hooks/sm2.js`** *(Algoritmo Anki SRS — `calculateNextReview` delega ao motor canônico)* | `Flashcards.jsx`, `FlashcardViewer.jsx`, `useGerador.js`, `Statistics.jsx`, `Header.jsx`, `electron/ipc/db/flashcardsHandlers.js`, testes `resilienceEdgeCases.test.js`, `sm2.test.js`, `srsParity.test.js`. |
| **`CosmicGraphCanvas.jsx` / `clusterGeometry.js`** *(Grafo Cósmico LearnHarness)* | `Graph.jsx`, teste `socraticDLC.test.js`. |
| **`cyLifecycle.js`** *(Destruição segura do Cytoscape — `safeDestroyCy` / `isCyDestroyed`)* | `Graph.jsx`, teste `cytoscapeLifecycleE17.test.js`. |
| **`tagQueueService.js` / `tagsQueueRepo.js`** *(Fila de Auto-Tagging Offline/Online)* | `useNotes.js`, `useNotaEditor.js`, `wasmEngine.js`, `useDBStore.js`, teste `tagQueue.test.js`. |
| **`MermaidViewer.jsx`** *(Diagramas Mermaid Socráticos)* | `CopilotMessageContent.jsx`, `socraticPrompts.js`, teste `mermaidViewer.test.jsx`. |
| **`electron/preload.js`** / **Handlers IPC** | `electron/main.js`, `electron/ipc/dbHandlers.js`, `electron/ipc/aiHandlers.js` (`AsyncMutex`), `electron/ipc/vaultHandlers.js`, `electron/ipc/vaultStorage.js`, `electron/ipc/windowHandlers.js`, `Header.jsx`, `embeddedService.js`, `DatabaseAdapter.js`, `wasmEngine.js`, `DataBackupSettings.jsx`, testes `resilienceEdgeCases.test.js`, `preloadContract.test.js`, `vaultPersistence.test.js`. |

---

## 5. PONTOS ÓRFÃOS & CÓDIGO SEM CONEXÃO

> ✨ **Saneado no Ciclo 9:** Os itens órfãos catalogados anteriormente (`app/src/lib/db.js` e os scripts utilitários `scripts/*.py` da migração do `graphify-out/`) foram removidos com segurança após auditoria completa de referências. Não há pontos órfãos pendentes fora do escopo de regressão.
