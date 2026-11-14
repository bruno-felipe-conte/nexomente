# Meta do Ciclo 4 (PDCA): Streaming de Tokens do Copiloto Neural (Item 13)

## 1. Objetivo do Ciclo
Habilitar a transmissão e renderização progressiva de tokens em tempo real (*token-by-token streaming*) no Copiloto Neural e Tutor Socrático (`AICopilotDrawer.jsx`), integrando a pipeline de streaming ponta a ponta no `aiProvider.js`, no motor embutido (`node-llama-cpp` / Electron IPC), no middleware de desenvolvimento do Vite e no cliente HTTP (compatível com Ollama / LM Studio).

## 2. Resultados Mensuráveis
| Métrica | Valor Atual | Valor-Alvo | Como Medir |
| :--- | :---: | :---: | :--- |
| **Time to First Token (TTFT)** | 3.500 ms – 10.000 ms (espera a resposta inteira) | **< 400 ms** | Medição via `performance.now()` do primeiro chunk renderizado no drawer |
| **Feedback Visual de Digitação** | Spinner estático de "Digitando..." por vários segundos | **Texto fluindo token a token em tempo real** | Inspeção visual no drawer do Copiloto |
| **Suporte Multi-Provedor** | Somente resposta em bloco único em todos os provedores | **Streaming funcional em Embedded (IPC), Vite Bridge e HTTP (Ollama/LM Studio)** | Testes com provedor Embedded e HTTP |
| **Preservação de Pós-Processamento** | Análise e Auto-Forja FSRS após resposta completa | **Auto-Forja FSRS e TTS disparados perfeitamente após conclusão do stream** | Validação funcional pós-stream |
| **Testes Vitest Passando** | 23 (100%) | **>= 23 (100%)** | `npx vitest run` |
| **Integridade do Mapa de Conexões** | 100% | **100%** | `npm run mapa:check` |
| **Build de Produção** | Sucesso | **Sucesso** | `npx vite build` |

## 3. Escopo
### Escopo Dentro:
- **Camada de Apresentação**: `AICopilotDrawer.jsx` cria a mensagem do assistente imediatamente e atualiza o texto incrementalmente a cada fragmento recebido via callback `onToken`.
- **Camada de Orquestração**: `aiProvider.js` propaga `options.onToken` para os provedores ativos (`embedded` e `http`), mantendo a sanitização de caracteres e formatação LaTeX/plots.
- **Camada de Transporte HTTP**: `httpProvider.js` envia `stream: true` e decodifica chunks SSE (`data: {...}`) com `ReadableStream` (`res.body.getReader()`).
- **Camada de Transporte Embedded**: `embeddedService.js` conecta-se ao canal IPC de stream no Electron ou consome streaming do middleware `/api/embedded/chat` no Vite.
- **Middleware Vite**: `/api/embedded/chat` em `vite.config.js` suporta streaming HTTP via `Transfer-Encoding: chunked` / SSE.
- **Testes**: Criação de testes unitários para a pipeline de streaming.
- **Governança**: `docs/MAPA.md` e `docs/mapa.json` atualizados com validação via `npm run mapa:check`.

### Escopo Fora:
- Modificação na arquitetura de pesos ou quantização dos modelos GGUF.
- Alteração no banco de dados SQLite.
- Streaming de áudio/voz no TTS (o TTS permanece sintetizando após o parágrafo ou resposta completa para clareza da fala).

## 4. Riscos Principais & Mitigações
- **Risco 1**: Renderização excessiva no React a cada token causar engasgos de interface (*UI stuttering*).
  - *Mitigação*: Agrupamento de tokens via `requestAnimationFrame` ou microtasks se o throughput de tokens for superior a 60 tokens/segundo.
- **Risco 2**: Auto-forja de Flashcards FSRS tentar extrair blocos de perguntas antes da mensagem terminar de ser gerada.
  - *Mitigação*: Disparar a extração e verificação de flashcards estritamente no encerramento do stream (*onDone*).
- **Risco 3**: Erro de conexão no meio do stream deixar a interface travada em estado de carregamento.
  - *Mitigação*: Bloco `try/catch/finally` garantindo encerramento de `loading` e fallback resiliente caso o stream seja abortado.

## 5. Restrições
- Nenhuma alteração sem prévia consulta a `docs/MAPA.md` (hub: `ai-provider`).
- Compatibilidade retroativa: se `onToken` não for fornecido, `chat()` deve continuar retornando a Promise com o texto completo normalmente.
- Manter o padrão de código limpo, sem warnings e com 100% dos testes verdes.

## 6. Definição de Pronto (DoD)
- [ ] `httpProvider.js` implementando streaming compatível com OpenAI/Ollama SSE.
- [ ] `embeddedService.js` e `vite.config.js` implementando streaming do motor GGUF local.
- [ ] `aiProvider.js` propagando `onToken` e mantendo fallback transparente.
- [ ] `AICopilotDrawer.jsx` renderizando resposta progressiva em tempo real.
- [ ] Auto-forja e TTS operando de forma íntegra após a conclusão do stream.
- [ ] 100% dos testes passando no Vitest.
- [ ] `npm run mapa:check` 100% sincronizado.
- [ ] `npx vite build` executado com êxito.
