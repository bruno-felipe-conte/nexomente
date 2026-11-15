# Plano de Implementação — Ciclo 6: Fontes Locais com `font-display: swap`

## Visão Geral
Substituir as dependências remotas do Google Fonts por arquivos locais WOFF2 das 3 famílias tipográficas oficiais do NexoMente (`Plus Jakarta Sans`, `Lora` e `JetBrains Mono`), salvos em `public/fonts/`, com CSS `@font-face` dedicado e `font-display: swap;`.

---

## Metas & Orçamentos de Desempenho

| Métrica | Antes (Ciclos 1-5) | Meta Após Ciclo 6 | Ganho Direto |
| :--- | :---: | :---: | :--- |
| **Requisições Externas no Boot** | 3 requisições externas para Google Fonts | **0 requisições externas** | Privacidade total e arranque 100% offline |
| **Bloqueio de CSSOM (`@import`)** | Presente no topo de `index.css` | **Eliminado** | FCP antecipado e renderização limpa |
| **Comportamento em Falha de Rede** | Risco de FOIT (texto invisível) | **`font-display: swap` com fallback instantâneo** | Zero texto invisível ao abrir o app |
| **Peso dos Subsets Locais** | N/A (remoto) | **~15 a 25 kB por arquivo WOFF2** | Arquivos altamente comprimidos em Brotli |

---

## Tarefas Atômicas Propostas

- [ ] **Tarefa 1: Download e Organização dos Arquivos WOFF2 em `public/fonts/`**
  - Baixar os arquivos `.woff2` dos subsets `latin`/`latin-ext` oficiais para `Plus Jakarta Sans` (400, 500, 600, 700), `Lora` (400, 600, 400 italic) e `JetBrains Mono` (400, 500).
- [ ] **Tarefa 2: Criação do CSS de Fontes Locais (`public/fonts/fonts.css` ou `app/src/styles/fonts.css`)**
  - Declarar as regras `@font-face` com caminhos relativos locais e `font-display: swap;`.
- [ ] **Tarefa 3: Saneamento do `index.html` e `app/src/index.css`**
  - Remover o `@import url('https://fonts.googleapis.com/...')` de `index.css`.
  - Remover as tags `<link rel="preconnect">` e `<link href="https://fonts.googleapis.com/...">` de `index.html`.
  - Importar as fontes locais.
  - Ajustar a Content-Security-Policy (CSP) em `index.html`.
- [ ] **Tarefa 4: Teste Automatizado de Verificação de Fontes Locais (`app/src/test/localFonts.test.js`)**
  - Validar que todos os arquivos de fontes referenciados no CSS existem localmente no filesystem.
  - Validar que `index.html` e `index.css` não possuem referências ativas a `fonts.googleapis.com`.
- [ ] **Tarefa 5: Validação de Governança, Linter e Build**
  - Executar `node scripts/verificar-mapa.js`.
  - Executar `npx vitest run`.
  - Executar `npx eslint`.
  - Executar `npx vite build`.
