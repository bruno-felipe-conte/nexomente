# ADR-0020 — Padrões shadcn.io portados nativamente (Dashboard & Copiloto) — E24

## Contexto
Inspeção autenticada (conta Free) em shadcn.io mostrou que `/ui/*` usa Tailwind v4 (`h-(--var)`, `--spacing()`, `data-open:`), `radix-ui`/`@ui-sdk/react` e `tailwind-variants`, e que `/charts/*` instala o Chart Kit (775 arquivos, `@tanstack/charts`, `@base-ui/react`, `d3-*`). O NexoMente usa React 18 + Tailwind 3.4 + Framer Motion 11 + tokens `nx-*`. Licença Free do shadcn.io cobre apenas uso pessoal/open-source.

## Opções
1. Instalar via CLI do shadcn.io (peso alto, Tailwind v4, token de conta no fluxo).
2. **Portar apenas os padrões de UX/arquitetura nativamente (escolhida).**

## Decisão
Implementar nativamente, sem dependências novas e sem copiar código de terceiros:
- `charts/heatmap` → evolução de `ActivityHeatmap.jsx` (tokens nx-*, tooltip, sync legenda↔células, teclado).
- `charts/ring` → `GoalRingsCard.jsx` (SVG, centro dinâmico).
- `ui/context` → evolução de `AIMemoryIndicator.jsx`.
- `ui/reasoning` → `CopilotReasoning.jsx` (`open ?? running`).
- `ui/sources` + `ui/inline-citation` → `CopilotSources.jsx`.
- `ui/prompt-input` → proteção IME no compositor.
Lógica pura em `app/src/lib/dashboardMetrics.js` e `app/src/lib/ai/copilotInsights.js`.

## Consequências
- Zero dependências novas; paridade i18n pt-BR/en-US/es-ES.
- `copilotThreads.sanitizeMessage` preserva aditivamente `sources` e `reasoning` (retrocompatível).
- Nenhum token do shadcn.io entra no repositório.
- Rollback: `git revert --no-commit e23-fechada..e24-fechada`.
