# Plano Técnico de Engenharia (PDCA) — Ciclo 3: Performance & Offline-First

## 1. Arquitetura do Sistema e Fluxo de Otimização

```mermaid
flowchart TD
    subgraph UI ["Camada de Apresentação (React)"]
        VaultView["Notas.jsx (Vault)"]
        SearchBar["NotaLista.jsx (Input com Debounce 250ms)"]
        SuspenseLoader["App.jsx (PageSkeleton Estruturado)"]
    end

    subgraph Hooks ["Camada de Orquestração Reativa"]
        useNotesHook["useNotes.js"]
        useDBStoreHook["useDBStore.js"]
    end

    subgraph Repos ["Camada de Repositórios & Engine Local"]
        notasRepo["notasRepo.js (getAllSummaries & search otimizado)"]
        flashcardsRepo["flashcardsRepo.js (getParaRevisao com índice)"]
        wasmEngine["wasmEngine.js (Índices SQLite)"]
    end

    subgraph Storage ["Camada de Armazenamento"]
        SQLiteMemory[("SQLite WASM em Memória")]
        IDBStorage[("IndexedDB Snapshot")]
    end

    SearchBar -->|"Valor após Debounce"| VaultView
    VaultView -->|"Busca Filtrada"| useNotesHook
    useNotesHook -->|"Chama Método Resumido"| notasRepo
    notasRepo -->|"Query Acelerada por Índice"| wasmEngine
    wasmEngine --> SQLiteMemory
    wasmEngine -.->|"Persistência em Background"| IDBStorage
    SuspenseLoader -.->|"Exibido durante carga de chunk"| UI
```

---

## 2. Modelo de Dados & Novos Índices SQLite

### 2.1 Índices Estruturais a Adicionar em `createTables(db)` (`wasmEngine.js`)

```sql
-- 1. Otimização da listagem de notas ordenadas por data de atualização (elimina TEMP B-TREE)
CREATE INDEX IF NOT EXISTS idx_notas_status_atualizado 
ON notas (status, atualizado_em DESC);

-- 2. Otimização da filtragem de notas por pasta/categoria (elimina SCAN TABLE)
CREATE INDEX IF NOT EXISTS idx_notas_pasta_id 
ON notas (pasta_id);

-- 3. Otimização da consulta de flashcards vencidos para revisão diária FSRS
CREATE INDEX IF NOT EXISTS idx_flashcards_next_review 
ON flashcards (next_review);
```

### 2.2 Estrutura de Retorno Resumido para Listagem (`getAllSummaries`)
Para evitar transferir megabytes do campo `conteudo` desnecessariamente na sidebar:

```javascript
// Retorno leve apenas com metadados de renderização da lista
{
  id: string,
  pasta_id: string,
  tipo: string,
  titulo: string,
  tags: string[],
  criado_em: string,
  atualizado_em: string,
  status: string,
  preview: string // Primeiros 120 caracteres gerados na borda ou extraídos sem transferir texto bruto
}
```

---

## 3. Design & Estados de Interface (Skeletons)

### 3.1 Substituição do Loader Simples por `PageSkeleton`
- **Antes**: Um spinner circular `<div className="w-10 h-10 border-2 border-nx-primary animate-spin" />` centralizado em tela preta.
- **Depois**: Um skeleton SVG/CSS estrutural baseado nos tokens do NexoMente (`bg-nx-surface`, `border-nx-border`, pulsando suavemente via `animate-pulse`), reproduzindo:
  - Sidebar lateral (largura 64px recolhida).
  - Coluna de lista (largura 280px com 5 placeholders de cards).
  - Workspace central (placeholder de título e linhas de parágrafos).

---

## 4. Orçamentos de Desempenho (Performance Budgets)

| Indicador / Operação | Antes | Meta Orçamentária |
| :--- | :---: | :---: |
| **Digitação na Busca (Tempo de Bloqueio da Thread Principal)** | > 50 ms por tecla (SQL síncrono a cada caractere) | **< 5 ms** (debounce 250ms) |
| **Execução de `getAll` com 1.000 notas** | ~120 ms (carrega textos completos e faz JSON.parse) | **< 20 ms** (colunas enxutas + índice) |
| **Requisições de Rede no Boot Offline** | 1 (unpkg.com) + Google Fonts | **0 requisições de CDN para código executável** |
| **Cumulative Layout Shift (CLS)** | 0.08 (transição abrupta de spinner para UI cheia) | **< 0.02** com skeletons proporcionais |

---

## 5. Decomposição em Tarefas Atômicas (Task List)

### Tarefa 1: Criação de Índices Estruturais no SQLite WASM (Item 17)
- **O que fazer**: Adicionar `idx_notas_status_atualizado`, `idx_notas_pasta_id` e `idx_flashcards_next_review` em `wasmEngine.js`.
- **Arquivos**: `app/src/lib/db/wasmEngine.js`.
- **Critério de Aceite**: Banco inicializa sem erros e os 3 índices constam no `sqlite_master`.
- **Verificação**: `npm run mapa:check` + testes Vitest.

### Tarefa 2: Implementação de Debounce na Busca de Notas (Item 04)
- **O que fazer**: Criar hook reutilizável `useDebounce` ou aplicar debounce controlado no estado de busca de `Notas.jsx` e `NotaLista.jsx`.
- **Arquivos**: `app/src/pages/Notas.jsx`, `app/src/components/editor/NotaLista.jsx`, `app/src/hooks/useDebounce.js`.
- **Critério de Aceite**: Digitação rápida agrupa consultas; busca executa 250ms após a última tecla.
- **Verificação**: Testes unitários do hook + teste E2E de digitação.

### Tarefa 3: Otimização de Colunas na Listagem de Notas (Item 24)
- **O que fazer**: Adicionar método `getAllSummaries` em `notasRepo.js` com query selecionando apenas colunas necessárias para a lista, preservando `getAll` para compatibilidade total.
- **Arquivos**: `app/src/lib/db/repositories/notasRepo.js`, `app/src/hooks/useNotes.js`.
- **Critério de Aceite**: Listagem de notas usa sumário leve sem quebrar abertura de nota completa.
- **Verificação**: `npm run mapa:check` + `npx vitest run`.

### Tarefa 4: Saneamento do `index.html` e Desacoplamento de CDN Externa (Item 21 & 29)
- **O que fazer**: Assegurar carregamento local de `sql.js` via Vite sem depender de `<script src="https://unpkg.com...">` e remover tags de fontes duplicadas.
- **Arquivos**: `index.html`, `app/src/lib/db/wasmEngine.js`.
- **Critério de Aceite**: O app inicializa em modo offline sem emitir requisições de script para a unpkg.
- **Verificação**: Build estático `npx vite build` + verificação de rede.

### Tarefa 5: Skeleton Estrutural para o PageLoader (Item 01)
- **O que fazer**: Criar componente `PageSkeleton.jsx` com os tokens editoriais e substituir o spinner circular isolado em `App.jsx`.
- **Arquivos**: `app/src/components/ui/PageSkeleton.jsx`, `app/src/App.jsx`.
- **Critério de Aceite**: Transição de páginas via Suspense exibe layout estruturado com `animate-pulse`.
- **Verificação**: Testes smoke + verificação visual.
