# Discovery do Ciclo 8: Respostas Extensas com Balões Vinculados e Exportação Unificada

## Decisões Aprovadas (Modo `/auto-process` com opções ⭐ recomendadas)
- **C1 (Gatilho Curta vs. Longa)**: Quando a resposta atingir/ultrapassar `MAX_COPILOT_CHARS` (1500 chars) ou apresentar truncamento, o chat pergunta ao usuário se prefere **Curta** (manter resumo) ou **Longa** (continuar em balões).
- **C2 (Continuação Automática)**: Ao escolher **Longa**, o chat continua automaticamente para o balão seguinte sempre que atingir o limite de caracteres, com botão **Parar** disponível.
- **C3 (Teto de Segurança)**: Máximo de **5 balões** encadeados (`MAX_CHAIN_BUBBLES = 5`, ~7.500 chars) por resposta longa.
- **C4 (Escopo)**: Implementação concentrada no `AICopilotDrawer.jsx` (chat ativo global).
- **G1 (Vínculo Visual)**: Linha conectora lateral + badge `Parte X/Y` nos balões do mesmo `groupId`.
- **G2 (Exportação Unificada)**: Clicar em **Nova Nota** ou **Anexar** em qualquer balão do grupo exporta todas as partes vinculadas juntas na ordem `1 → N`.

## Requisitos & Matriz de Rastreabilidade
| ID | Requisito | Etapa | Teste Previsto | Status |
| :--- | :--- | :---: | :--- | :---: |
| **RF-01** | Pergunta Curta vs. Longa quando resposta extensa atinge limite | Ciclo 8 | `copilotLongResponse.test.jsx` | Em andamento |
| **RF-02** | Continuação automática em novos balões ao atingir limite (até 5 balões) + Parar | Ciclo 8 | `copilotLongResponse.test.jsx` | Em andamento |
| **RF-03** | Vínculo lógico (`groupId`, `partIndex`) e visual (`Parte X/Y` + conector) | Ciclo 8 | `copilotLongResponse.test.jsx` | Em andamento |
| **RF-04** | Exportação unificada (`Nova Nota` / `Anexar`) juntando todos os balões do grupo | Ciclo 8 | `copilotLongResponse.test.jsx` | Em andamento |
| **RNF-01** | Retrocompatibilidade de `aiProvider.js`, 0 erros ESLint e 100% testes verdes | Ciclo 8 | `vitest run` + `eslint` | Em andamento |
