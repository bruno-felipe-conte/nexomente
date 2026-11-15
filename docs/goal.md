# Meta do Ciclo 6 (PDCA) — Fontes Locais com `font-display: swap` (Item 08)

## 1. Problema & Justificativa
O NexoMente depende atualmente de requisições externas para `fonts.googleapis.com` e `fonts.gstatic.com` via `<link>` no `index.html` e `@import` síncrono no `app/src/index.css`.
Isso introduz:
- Bloqueio da árvore de renderização (CSSOM) aguardando resposta HTTP externa.
- Risco de FOIT (Flash of Invisible Text) ou quebra visual completa em ambientes offline (avião, sem rede, locais com firewall restritivo).
- Requisições para famílias não utilizadas (`DM Sans`, `Inter`, `Syne`) desperdiçando recursos de rede.

## 2. Meta Mensurável (SMART)
- **Requisições Externas no Boot**: Redução de **3 requisições externas para 0 requisições externas** para fontes.
- **Formato Moderno & Compacto**: 100% dos arquivos de fontes locais servidos em formato **WOFF2** com compressão Brotli nativa a partir de `public/fonts/`.
- **Prevenção de FOIT**: Todas as declarações `@font-face` com `font-display: swap;`, garantindo renderização imediata do texto com fallback nativo do sistema antes da hidratação do glifo personalizado.
- **Saneamento do CSSOM**: Remoção do `@import` externo em `index.css` e remoção dos `<link rel="preconnect">` e `<link href="...">` externos em `index.html`.
- **Governança & Qualidade**:
  - `npm run mapa:check` 100% íntegro (63 arquivos, 39 canais IPC).
  - Testes automatizados verdes (`npx vitest run`).
  - Linter ESLint com 0 erros.
  - Build de produção `npx vite build` concluído com sucesso.
