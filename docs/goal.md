# Meta do Ciclo 3 (PDCA): Otimização de Performance e Arquitetura Offline-First (31 Melhorias)

## 1. Objetivo do Ciclo
Implementar as melhorias priorizadas de maior impacto do catálogo de 31 melhorias de performance no NexoMente, eliminando gargalos no banco de dados SQLite local, latência na busca, bloqueios de carregamento e dependências remotas no bootstrapping da aplicação, preservando 100% dos testes e a integridade do sistema.

## 2. Resultados Mensuráveis
| Métrica | Valor Atual | Valor-Alvo | Como Medir |
| :--- | :---: | :---: | :--- |
| **Índices no SQLite WASM** | Apenas `tags_queue` (2 índices) | **5 índices** (cobrindo `notas`, `flashcards`) | Inspeção em `wasmEngine.js` e schema SQLite |
| **Debounce na Busca de Notas** | 0 ms (executa SQL a cada tecla) | **250 ms** com cancelamento/agrupamento | Teste comportamental de digitação rápida no Vault |
| **Payload do `getAll()` de Notas** | `SELECT *` com `conteudo` completo | **Seleção explícita de colunas** para a listagem | Inspeção em `notasRepo.js` / heap de memória |
| **Dependência Externa de Script no Boot** | 1 script unpkg no `<head>` (`index.html`) | **0 scripts externos no `<head>`** | Inspeção em `index.html` / carregamento offline |
| **Skeletons de Carregamento** | Spinner circular isolado | **Skeletons estruturais** nas rotas | Inspeção visual no carregamento de Suspense |
| **Testes Vitest Passando** | 440 (100%) | **>= 440 (100%)** | `npx vitest run` |
| **Integridade do Mapa de Conexões** | 100% | **100%** | `npm run mapa:check` |
| **Build de Produção** | Sucesso | **Sucesso** | `npx vite build` |

## 3. Escopo
### Escopo Dentro:
- **Melhoria 17**: Criação de índices `idx_notas_status_atualizado`, `idx_notas_pasta_id` e `idx_flashcards_next_review` em `wasmEngine.js`.
- **Melhoria 04**: Implementação de debounce (~250ms) no input de busca de notas em `Notas.jsx` e `NotaLista.jsx`.
- **Melhoria 24**: Criação de método otimizado de listagem de notas em `notasRepo.js` sem transferir campos pesados (`conteudo`) desnecessariamente para a visualização resumida da sidebar.
- **Melhoria 21 & 29**: Otimização do `index.html`, removendo script unpkg síncrono e desduplicando links de fontes externas para resiliência offline.
- **Melhoria 01**: Criação de componentes de Skeleton estruturais para substituir o spinner genérico do `PageLoader` em `App.jsx`.
- Manutenção do Mapa de Conexões atualizado (`docs/MAPA.md` e `docs/mapa.json`).

### Escopo Fora:
- Migração de banco de dados para servidor externo (NexoMente permanece estritamente local-first).
- Alteração no modelo conceitual de notas ou quebra de contratos de sincronização.
- Refatoração de bibliotecas externas pesadas (Tiptap, Vosk, Cytoscape).

## 4. Riscos Principais & Mitigações
- **Risco 1**: Alterar a assinatura ou colunas de `getAll` em `notasRepo.js` quebrar componentes que esperavam `nota.conteudo` na lista.
  - *Mitigação*: Manter `getAll` compatível ou expor `getAllSummaries` preservando retrocompatibilidade total com testes existentes.
- **Risco 2**: Remover o script unpkg do `index.html` impedir o carregamento do `sql.js` no navegador.
  - *Mitigação*: Garantir que o dynamic import `import('sql.js')` do Vite resolva o binário local empacotado antes de retirar o script global.
- **Risco 3**: Debounce na busca introduzir atraso perceptível para o usuário.
  - *Mitigação*: Fixar o timeout em 250ms (intervalo ideal entre digitação fluida e resposta imediata).

## 5. Restrições
- Respeitar a regra de ouro do `docs/MAPA.md`: conferir antes e validar com `npm run mapa:check`.
- Preservar o design system do NexoMente (`bg-nx-surface`, `border-nx-border`, etc.).
- Todo código deve passar no ESLint sem novos warnings e no build de produção.

## 6. Definição de Pronto (DoD)
- [ ] Índices adicionados e verificados em `wasmEngine.js`.
- [ ] Debounce funcional em `Notas.jsx` e `NotaLista.jsx`.
- [ ] Método de sumário otimizado em `notasRepo.js`.
- [ ] `index.html` saneado e offline-resilient.
- [ ] Skeletons implementados e integrados ao `Suspense` em `App.jsx`.
- [ ] 100% dos testes Vitest verdes.
- [ ] `npm run mapa:check` com 100% de integridade.
- [ ] `npx vite build` executado com êxito.
