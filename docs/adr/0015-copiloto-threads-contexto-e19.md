# ADR-0015 — Copiloto IA: Threads Persistentes, Exportação para Nota, `[[WikiLinks]]`/`@nota`, Compactação & Inserção no TipTap (`E19`)

- **Status:** Aceita (`/auto-process` aprovado pelo usuário)
- **Data:** 2026-12-13
- **Etapa:** `E19`

## Contexto
O Copiloto Neural (`AICopilotDrawer.jsx`) mantinha `messages` apenas em memória (`useState`), perdendo toda a conversa ao recarregar ou fechar o app. Além disso:
1. Não havia histórico navegável de sessões anteriores nem exportação da conversa completa como nota do Vault.
2. Citações `[[Título da Nota]]` nas respostas da IA não eram clicáveis e o contexto rápido só suportava anexo via botão de clipe (sem menção `@nota` no input).
3. Conversas longas podiam exceder a janela de contexto do Gemma 4 local por falta de compactação dos turnos antigos.
4. "Inserir na nota" anexava apenas ao fim do markdown via `updateNote`, sem inserir na posição do cursor quando o editor TipTap estava ativo.

## Decisão
1. **Armazenamento local versionado (`app/src/lib/ai/copilotThreads.js`):** persistir até `50` threads em `localStorage` (`nexomente_copilot_threads_v1`) com leitura síncrona, busca por título/conteúdo, modo (`assistant`/`socratic`), nota de origem e sincronização com o backup JSON/cifrado (`DataBackupSettings.jsx`).
2. **Compactação determinística (`compactMessagesForContext`):** manter histórico íntegro na UI e no `localStorage`, mas enviar ao LLM um resumo extrativo determinístico dos turnos antigos + os últimos `6` turnos (`3` pares usuário/IA) íntegros — evitando latência adicional no Gemma 4 local.
3. **Navegação e Menções (`CopilotMessageContent.jsx` + `AICopilotDrawer.jsx`):**
   - `[[Título da Nota]]` renderizado como `<button type="button">` seguro (sem HTML cru) abrindo a nota no Vault via `setActiveTab('notes')` + `setPendingNoteAction({ noteId })` mantendo o Drawer aberto.
   - Autocomplete `@nota` no input adiciona a nota escolhida em `attachedNotes` (sem duplicatas).
4. **Exportação & Inserção no TipTap:**
   - Exportação de thread inteira (`formatThreadAsMarkdown`) gera nota permanente no Vault com `[[WikiLinks]]`.
   - `useUIStore` mantém referência efêmera do handler de inserção no cursor do TipTap ativo, com fallback automático para anexar ao final via `updateNote` quando o editor não está montado.

## Consequências
- **Positivas:** zero migration destrutiva de SQLite, funcionamento idêntico em Web e Electron, zero latência extra na compactação e 100% compatível com as 5 Diretrizes UI/UX (tudo dentro do `AICopilotDrawer` sem páginas isoladas).
- **Trade-offs:** limite de `50` threads FIFO no `localStorage` para respeitar a cota de `~5 MB` do navegador.
