# Threat Model (STRIDE) — Ciclo 4: Streaming de Tokens da IA

## 1. Fronteiras de Confiança e Escopo

```mermaid
flowchart LR
    subgraph UI ["Interface do Usuário"]
        Drawer["AICopilotDrawer.jsx"]
    end

    subgraph Router ["Roteador de IA"]
        Provider["aiProvider.js (Higienização de Chunks)"]
    end

    subgraph Engine ["Motores de Inferência"]
        LocalEngine["Electron IPC / Vite Dev Server (node-llama-cpp)"]
        RemoteEngine["HTTP Provider (Ollama / LM Studio / OpenAI)"]
    end

    Drawer -->|"Envia Mensagem + Registra Callback"| Provider
    Provider -->|"Transmite Chunks Sanitizados"| Drawer
    Provider -->|"IPC Stream / SSE"| LocalEngine
    Provider -->|"HTTP Chunked SSE"| RemoteEngine
```

## 2. Análise STRIDE

| Ameaça (STRIDE) | Vetor / Cenário | Impacto | Mitigação Proposta |
| :--- | :--- | :--- | :--- |
| **Spoofing** | Injeção de canal IPC forjado para interceptação de tokens | Médio | Identificadores de canal de streaming gerados dinamicamente com IDs únicos (`stream-${Date.now()}-${uuid}`) com guarda no processo principal do Electron. |
| **Tampering** | Injeção de caracteres corrompidos ou maliciosos em chunks intermediários | Médio | Filtro de sanitização (`enforceCharLimit` / remoção de caracteres corrompidos fora do alfabeto ocidental) aplicado no buffer final e verificação de integridade de tags KaTeX e Markdown. |
| **Repudiation** | Desconexão do stream no meio da transmissão sem registro de encerramento | Baixo | Sinalização explícita de `streamEnded: true` no protocolo com fallback para timeout caso o stream trave. |
| **Information Disclosure** | Vazamento de tokens ou chave de API em logs de streaming | Médio | Chunks de tokens e cabeçalhos de autenticação não são logados no console em produção. |
| **Denial of Service** | Ataque de flooding por geração infinita de tokens (loop degenerado da LLM) | Alto | Preservada a guarda existente em `electron/ipc/aiHandlers.js:360-370` que detecta repetição degenerada de sílabas/palavras e cancela imediatamente via `AbortController`. Limite estrito de tokens (`max_tokens`) mantido. |
| **Elevation of Privilege** | Execução de comandos arbitrários via chunks de texto no Drawer | Alto | O texto renderizado passa por sanitização estrita e renderizadores seguros (KaTeX e React DOM puro, sem `dangerouslySetInnerHTML` não-sanitizado). |

## 3. Checklist OWASP ASVS Aplicável
- **V5.1.2**: Sanitização contínua de streams textuais recebidos de fontes locais e remotas.
- **V11.1.1**: Rate limiting preservado no IPC e proteção contra DoS por sobrecarga de renderização.
