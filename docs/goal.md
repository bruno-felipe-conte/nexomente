# Meta do Ciclo 8 (PDCA) — Respostas Extensas em Balões Vinculados

## Metas Mensuráveis
1. **Detecção & Escolha Curta/Longa**: 100% das respostas que atingirem/excederem `MAX_COPILOT_CHARS` (1500) exibem escolha `[Curta]` vs `[Longa (continuar)]`.
2. **Continuação Automática Encadeada**: Ao escolher **Longa**, o Copiloto gera balões sequenciais vinculados (`groupId`, `partIndex`) automaticamente até concluir ou atingir `MAX_CHAIN_BUBBLES = 5`.
3. **Exportação Unificada**: `getLinkedGroupText` concatena 100% dos balões vinculados na ordem `1 → N` ao clicar em **Nova Nota** ou **Anexar** em qualquer balão do grupo.
4. **Qualidade**: 0 erros no ESLint, `npm run mapa:check` íntegro, novos testes em `copilotLongResponse.test.jsx` passando junto com toda a suíte, e `vite build` verde.
