# Threat Model (STRIDE) — Ciclo 3: Otimizações de Performance

## 1. Fronteiras de Confiança e Escopo
As alterações de performance deste ciclo atuam nas seguintes fronteiras:
- **Fronteira 1: Entrada do Usuário → Input de Busca (Debounce)**
- **Fronteira 2: Motor de Persistência SQLite WASM (Índices & Queries)**
- **Fronteira 3: Bootstrapping do Navegador / Fontes / Scripts Externos**

```mermaid
flowchart LR
    subgraph Browser ["Navegador / Cliente"]
        User(["Usuário"]) -->|"Digitação com Debounce"| SearchInput["Input de Busca"]
        SearchInput -->|"Query Parametrizada"| WASMEngine["SQLite WASM Engine"]
        WASMEngine -->|"Índices & Snapshots"| IDB["IndexedDB"]
    end
    subgraph Network ["Rede Externa"]
        CDN["CDN Externa (Removida)"] -.->|"Eliminação de Vetor"| Browser
    end
```

## 2. Análise STRIDE

| Ameaça (STRIDE) | Vetor / Cenário | Impacto | Mitigação Proposta |
| :--- | :--- | :--- | :--- |
| **Spoofing** | Falsificação de dados de inicialização | Médio | Carregamento de scripts e binários estritamente locais do pacote do app; eliminação de CDNs de terceiros no `<head>`. |
| **Tampering** | Injeção SQL na busca rápida de notas | Crítico | Todas as consultas do repositório (`notasRepo.js`) utilizam parâmetros vinculados (`?`, `[`%${query}%`, `%${query}%`]`) e nunca interpolação de strings. |
| **Repudiation** | Perda de transações ou corrupção de índices | Baixo | Índices são criados com `IF NOT EXISTS` na inicialização do schema e reconstruídos automaticamente pela engine WASM em memória. |
| **Information Disclosure** | Exposição de metadados em listagens | Baixo | A seleção explícita de colunas restringe os campos trafegados para apenas o necessário na visualização. |
| **Denial of Service** | DoS de renderização por digitação rápida sem debounce | Médio | Implementação de debounce de 250ms com cancelamento de buscas anteriores via microtasks / timers controlados. |
| **Elevation of Privilege** | Execução remota de script malicioso via CDN comprometida | Alto | Remoção do `<script src="https://unpkg.com...">` do HTML, encerrando o vetor de supply chain attack. |

## 3. Checklist OWASP ASVS Aplicável
- **V5.1.1 (Validação de Entrada)**: Sanitização e tratamento estrito de tipos em buscas.
- **V5.3.4 (Consultas Parametrizadas)**: Todas as instruções SQLite utilizam prepared statements (`db.exec(query, params)`).
- **V14.2.1 (Dependências de Terceiros)**: Eliminação de dependência de runtime em CDNs externas não confiáveis para operações offline.
