# ADR 0006: Eliminação de Cascading Renders e Refatoração de Efeitos React

## Status
Proposto (Ciclo 2 PDCA)

## Contexto
O linter do projeto acusava 4 violações críticas da regra `react-hooks/set-state-in-effect` em componentes centrais (`AICopilotDrawer.jsx`, `Flashcards.jsx`, `Poemas.jsx`), além de dependências incompletas em hooks (`exhaustive-deps`).
A documentação oficial do React ("You Might Not Need an Effect") desaconselha fortemente disparar `setState` síncrono dentro do corpo de um efeito para sincronizar estados que podem ser derivados diretamente durante a renderização ou tratados no momento do evento, pois isso força renderizações em cascata (*cascading renders*), degrada a fluidez da UI e causa comportamentos imprevisíveis.

## Decisão
1. **Derivação de Estado vs. Efeito**:
   - Em `Flashcards.jsx`, calcular o card ativo efetivo via derivação a partir da lista de revisão atual e manipular o avanço exclusivamente via handlers de interação.
   - Em `Poemas.jsx`, derivar o índice de verso válido diretamente durante o render em vez de forçar o reset via `useLayoutEffect`.
   - Em `AICopilotDrawer.jsx`, gerenciar o cronômetro com cleanup sem disparar `setState(0)` síncrono na entrada de render inativo e sincronizar provedor/modelo sem efeito reentrante.
2. **Dependências Estritas**:
   - Incluir todas as dependências funcionais (`t`, etc.) nos arrays de `useMemo` e `useCallback` sem criar recriações desnecessárias.
3. **Preservação de Integridade**:
   - Manter 100% dos testes comportamentais e E2E intactos e verdes.

## Consequências
- Eliminação completa de renderizações em cascata e alertas de `set-state-in-effect`.
- Melhoria na responsividade das transições de tela e abertura de gavetas.
- Código mais limpo, previsível e alinhado com os padrões do React 18+.
