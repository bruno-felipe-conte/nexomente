# Discovery do Ciclo 2: Otimização de Performance e Higienização de Ciclo de Vida React

## Contexto e Diagnóstico
No Ciclo 1, alcançamos 100% de estabilidade funcional (440/440 testes verdes, mapa 100% íntegro, 0 anti-patterns visuais e 0 erros de compilação).
No entanto, a checagem estática revelou **89 warnings no ESLint**, com destaque para:
1. **Cascading Renders**: Chamadas síncronas de `setState` dentro do corpo de `useEffect` / `useLayoutEffect` nos componentes `AICopilotDrawer.jsx`, `Flashcards.jsx` e `Poemas.jsx`.
2. **Missing Dependencies**: Hooks `useCallback` e `useMemo` com dependências incompletas ou excessivas (ex.: `AICopilotDrawer.jsx`, `Dashboard.jsx`).
3. **Console Statements**: Múltiplos `console.log` e `console.error` dispersos pelo core sem abstração unificada.

## Decisões Técnicas
- **Efeitos React**: Substituir atribuições síncronas dentro de efeitos por inicialização derivada ou sincronização orientada a eventos/callbacks, eliminando warnings da regra `react-hooks/set-state-in-effect`.
- **Dependências de Hooks**: Corrigir os arrays de dependência de `useMemo` e `useCallback` sem disparar loops infinitos de render.
- **Console Warnings**: Tratar ou registrar exceções com justificativa inline ou canal dedicado, visando aproximar o linter de zero warnings.
- **Garantia de Regressão**: A suíte de 440 testes deve permanecer 100% verde em todo o processo.
