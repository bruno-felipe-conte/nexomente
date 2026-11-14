# Plano Técnico de Engenharia (PDCA) — Ciclo 4: Streaming de Tokens do Copiloto IA

## 1. Arquitetura do Streaming

```mermaid
sequenceDiagram
    autonumber
    actor User as Usuário
    participant Drawer as AICopilotDrawer.jsx
    participant AIProvider as aiProvider.js
    participant Service as embeddedService / httpProvider
    participant Backend as Electron IPC / Vite / Ollama

    User->>Drawer: Digita pergunta e envia
    Drawer->>Drawer: Cria mensagem { id: "a-123", text: "", isStreaming: true }
    Drawer->>AIProvider: chat(messages, { onToken: (chunk) => append(chunk) })
    AIProvider->>Service: chat(messages, options)
    
    loop Streaming de Tokens
        Backend-->>Service: Chunk de texto ("Olá", " como", " posso...")
        Service-->>AIProvider: onToken(chunk)
        AIProvider-->>Drawer: onToken(chunk)
        Drawer->>Drawer: Atualiza mensagem a-123 ("Olá como posso...")
    end

    Backend-->>Service: Conclusão do Stream
    Service-->>AIProvider: Resposta Completa + Métricas (durationMs)
    AIProvider-->>Drawer: { success: true, text, durationMs }
    Drawer->>Drawer: Finaliza isStreaming: false, dispara TTS e Auto-Forja FSRS
```

---

## 2. Contratos de API e Protocolo de Streaming

### 2.1 Contrato da Função `chat` e `askAI` em `aiProvider.js`
A função `chat` e o helper `askAI` continuam retornando uma `Promise<{ success, response, text, durationMs }>`, mas aceitam o callback opcional `onToken`:

```typescript
interface ChatOptions {
  temperature?: number;
  max_tokens?: number;
  onToken?: (chunk: string) => void;
  withMetrics?: boolean;
  // ...demais opções existentes
}
```

### 2.2 Protocolo de Streaming no Provedor HTTP (`httpProvider.js`)
Quando `options.onToken` estiver presente:
1. Envia `stream: true` no payload do `/chat/completions`.
2. Lê a resposta via `res.body.getReader()`.
3. Processa linhas iniciadas por `data: ` (Server-Sent Events).
4. Extrai `chunk = json.choices[0]?.delta?.content || ''`.
5. Aciona `options.onToken(chunk)`.
6. Ao receber `data: [DONE]`, retorna o texto completo acumulado.

### 2.3 Protocolo de Streaming no Provedor Embutido (`embeddedService.js` / Vite)
1. **Ambiente Electron**:
   - Gera um canal temporário `const channel = "ai:stream:" + Date.now() + Math.random().toString(36).slice(2)`.
   - Adiciona `options.streamChannel = channel`.
   - Registra ouvinte: `window.electronAPI.on(channel, (_, { chunk }) => onToken(chunk))`.
   - Remove o ouvinte no término da chamada IPC.
2. **Ambiente Web / Vite Dev Server**:
   - `vite.config.js` no endpoint `/api/embedded/chat` configura `res.setHeader('Content-Type', 'text/event-stream')` e `res.setHeader('Transfer-Encoding', 'chunked')`.
   - `runEmbeddedInference` aciona `options.onChunk = (chunk) => res.write("data: " + JSON.stringify({ chunk }) + "\n\n")`.
   - O frontend consome via `ReadableStream` idêntico ao `httpProvider`.

---

## 3. Decomposição em Tarefas Atômicas (Task List)

### Tarefa 1: Streaming no Provedor HTTP (`httpProvider.js`)
- **O que fazer**: Implementar suporte a `stream: true` com decodificador de Server-Sent Events (`res.body.getReader()`) quando `options.onToken` estiver definido.
- **Arquivos**: `app/src/lib/ai/httpProvider.js`.
- **Critério de Aceite**: `chat()` emite fragmentos via `onToken` e retorna o resultado acumulado no final. Preserva fallback síncrono quando `onToken` não é informado.
- **Verificação**: Testes unitários com mock SSE.

### Tarefa 2: Streaming no Provedor Embutido & Vite Dev Server (`embeddedService.js` & `vite.config.js`)
- **O que fazer**: Implementar suporte ao canal de streaming IPC no Electron e resposta em chunks no middleware `/api/embedded/chat` do Vite.
- **Arquivos**: `app/src/lib/ai/embeddedService.js`, `vite.config.js`.
- **Critério de Aceite**: Invocação de inferência local emite tokens progressivamente tanto no Electron quanto no Vite.
- **Verificação**: Teste de conexão local.

### Tarefa 3: Integração no Roteador Central (`aiProvider.js`)
- **O que fazer**: Propagar `options.onToken` nas funções `chat()` e `askAI()`, garantindo que o fallback automático (de HTTP para Embedded) preserve o streaming de ponta a ponta.
- **Arquivos**: `app/src/lib/ai/aiProvider.js`.
- **Critério de Aceite**: Chamadas a `aiChat(messages, { onToken })` entregam tokens em tempo real independente do provedor ativo.
- **Verificação**: `npm run mapa:check` + testes unitários.

### Tarefa 4: Renderização Reativa no Copiloto (`AICopilotDrawer.jsx`)
- **O que fazer**: Atualizar `executeSend` no drawer para:
  1. Criar a mensagem do assistente vazia imediatamente.
  2. Adicionar chunks recebidos em tempo real.
  3. Deslocar o scroll suavemente conforme o texto cresce.
  4. Executar auto-forja FSRS e TTS somente após a conclusão do stream.
- **Arquivos**: `app/src/components/ai/AICopilotDrawer.jsx`.
- **Critério de Aceite**: Digitação visual fluida sem bloqueio de interface, TTFT < 400ms.
- **Verificação**: Simulação interativa no navegador.

### Tarefa 5: Verificação, Testes & Mapa de Conexões
- **O que fazer**: Atualizar `docs/MAPA.md` e `docs/mapa.json` se novos canais ou assinaturas foram tocados; executar a suíte completa de testes e build de produção.
- **Arquivos**: `docs/MAPA.md`, `docs/mapa.json`.
- **Critério de Aceite**: `npm run mapa:check` 100%, ESLint sem erros, Vitest verde e `npx vite build` concluído.
- **Verificação**: `npx vite build && npm run mapa:check && npx vitest run`.
