# Plano de Implementação — Ciclo 8: Respostas Extensas em Balões Vinculados

## Tarefas Atômicas
1. **`app/src/lib/ai/aiProvider.js`**:
   - Preservar `wasTruncated` e `rawFullText` nos retornos de `chat()` e `askAI(..., { withMetrics: true })` sem quebrar contratos existentes.
2. **`app/src/components/ai/AICopilotDrawer.jsx`**:
   - Exportar `MAX_CHAIN_BUBBLES = 5`, `getLinkedGroupMessages` e `getLinkedGroupText`.
   - Adicionar metadados `groupId`, `partIndex`, `lengthChoicePending`, `remainingBuffer`, `originalPrompt` às mensagens do assistente.
   - Implementar `handleChooseResponseLength(msgId, choice)` com continuação automática encadeada e cancelamento via `continuationAbortRef`.
   - Renderizar linha conectora visual, badge `Parte X/Y`, prompt inline `[Curta]` / `[Longa (continuar)]` e botão `[Parar continuação]`.
   - Conectar `handleCriarNovaNota` e `handleInserirNaNotaAtiva` a `getLinkedGroupText(m.id, messages)`.
3. **Testes & Mapa**:
   - Criar `app/src/test/copilotLongResponse.test.jsx` cobrindo RF-01 a RF-04.
   - Atualizar `docs/MAPA.md` e `docs/mapa.json` e validar `npm run mapa:check`.
