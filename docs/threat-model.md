# Threat Model — Ciclo 8: Respostas Extensas em Balões Vinculados

| Ameaça / Risco | Categoria | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Loop infinito de continuação da LLM local** | Denial of Service | Médio | Teto rígido `MAX_CHAIN_BUBBLES = 5`, botão explícito de interrupção (`continuationAbortRef`) e detecção de resposta vazia/repetida. |
| **Quebra de contratos existentes de `aiProvider`** | Compatibility | Baixo | `wasTruncated` e `rawFullText` adicionados apenas como campos extras não-destrutivos nos objetos de retorno. |
| **Exportação parcial ou fora de ordem para Nota** | Integrity | Baixo | `getLinkedGroupMessages` ordena estritamente por `partIndex` dentro do mesmo `groupId` antes de unir com `\n\n`. |
