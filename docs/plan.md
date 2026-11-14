# Plano de Implementação — Ciclo 5: Code Splitting e Lazy Loading do Vosk

## Visão Geral
Isolar completamente o motor Kaldi/WASM do `vosk-browser` (chunk de 5.78 MB) e o modelo acústico local (`model.zip` de 31 MB) para que sejam transferidos exclusivamente quando o usuário clicar no botão do microfone, exibindo feedback de carregamento amigável e desabilitando múltiplos cliques.

---

## Tarefas Atômicas Propostas

- [ ] **Tarefa 1: Refatoração do Hook `useVosk.js`**
  - Fixar `autoLoad: false` como padrão inegociável.
  - Expor indicador explícito de carregamento do modelo (`isLoadingModel` ou `status === 'loading'`) com tratamento seguro de promessa singleton.
  - Garantir que `startListening()` gerencie o estado de loading de forma transparente e resiliente.

- [ ] **Tarefa 2: Atualização de `PoemaRecitacao.jsx` & `Poemas.jsx`**
  - Remover `autoLoad: true` em `PoemaRecitacao.jsx`.
  - Integrar feedback visual no botão de microfone: spinner e texto *"Preparando modelo de voz..."* durante o `status === 'loading'`.
  - Desabilitar o botão enquanto o download e inicialização do modelo estiverem em andamento (`disabled={status === 'loading'}`).

- [ ] **Tarefa 3: Atualização do `AICopilotDrawer.jsx`**
  - Manter compatibilidade com `autoLoad: false`.
  - Exibir spinner sutil no ícone de microfone do Copiloto caso o operador clique para falar e o Vosk precise ser baixado pela primeira vez.

- [ ] **Tarefa 4: Teste Unitário Automatizado (`useVoskLazy.test.js`)**
  - Criar teste demonstrando que a montagem de componentes com `useVosk` não dispara `import('vosk-browser')` nem requisição de rede para `model.zip`.
  - Validar transição de status (`idle` -> `loading` -> `ready` -> `listening`) quando `startListening()` é executado.

- [ ] **Tarefa 5: Validação de Governança, Linter e Build**
  - Executar `node scripts/verificar-mapa.js`.
  - Executar suíte `vitest run`.
  - Validar linter `npx eslint`.
  - Validar `npx vite build` garantindo isolamento de chunks.
