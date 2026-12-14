# ADR-0018: Animação Adaptativa no Chat & Tour Guiado Breve/Completo (`E22`)

- **Data:** 2026-12-13
- **Status:** Aceita
- **Etapa:** `E22`

## Contexto
Usuários elogiaram a velocidade do Copiloto Neural (`AICopilotDrawer`), mas sugeriram uma animação visual durante a reprodução das respostas e um tour guiado breve no primeiro acesso para evitar desorientação, com opção de tour completo acessível em Configurações caso o usuário queira relembrar todos os recursos.

## Decisão
1. **Animação adaptativa na camada de apresentação (`useAnimatedStreamText` + `AnimatedCopilotText`):**
   - Aplicar a revelação progressiva via `requestAnimationFrame` exclusivamente em mensagens recém-criadas (`animate: true`) no `AICopilotDrawer`, mantendo o histórico salvo nas threads e o `aiProvider` intactos.
   - `computeAdaptiveStep` acelera proporcionalmente quando o buffer pendente é grande (ex.: respostas rápidas em bloco) e desacelera suavemente próximo ao fim; `findSafeSliceIndex` evita quebrar `[[WikiLinks]]` e fórmulas `$...$` no meio do quadro.
   - Respeitar automaticamente `prefers-reduced-motion: reduce`, oferecer toggle persistente em `BasicSettingsView.jsx` (`nexomente_chat_animation`) e botão **"Mostrar tudo"** no balão.
2. **Tour em dois níveis (`tourSteps.js` + `AppTourOverlay.jsx` carregado via `React.lazy`):**
   - **Tour Breve (6 passos):** spotlight automático no 1º acesso (`nexomente_tour_v1_status === 'pending'` e `!onboardingCompleted`), cobrindo Dashboard, Notas, Flashcards/Forja, Grafo, Copiloto (`Ctrl+J`) e Configurações, com convite opcional para o Tour Completo ao final.
   - **Tour Completo (11 passos):** disparado sob demanda no card **"Guia & Tour do App"** em Configurações Básicas (`BasicSettingsView.jsx`), navegando automaticamente pelas abas reais do app e destaques do Header/Sidebar.
   - **Posicionamento anti-sobreposição:** `computeTooltipPosition` testa `right → bottom → left → top` com verificação geométrica de não interseção e fallback centralizado quando não houver espaço livre.

## Consequências
- **Positivas:** zero impacto no tamanho do bundle inicial (`AppTourOverlay` lazy), compatibilidade integral com `nexomente_onboarding_done` e UX mais fluida para novos usuários sem sacrificar quem prefere velocidade instantânea.
- **Negativas / Trade-off:** durante respostas animadas rápidas, há re-renders progressivos controlados apenas dentro do balão ativo (`AnimatedCopilotText`) até completar o texto ou clicar em "Mostrar tudo".

## Plano de Rollback
Reverter a etapa via `git revert --no-commit e21-fechada..e22-fechada` (sem alterações de schema SQLite).
