# Retrospectiva da Etapa E24 — Padrões shadcn.io Nativos (Dashboard & Copiloto)

- **Data:** 2026-12-30
- **ADR:** [0020-padroes-shadcn-nativos-dashboard-e-copiloto-e24.md](../adr/0020-padroes-shadcn-nativos-dashboard-e-copiloto-e24.md)
- **Baseline anterior:** `e23-fechada` / `v1.3.2`

## O que foi entregue
1. **Dashboard (`ActivityHeatmap.jsx`, `GoalRingsCard.jsx`, `dashboardMetrics.js`):** heatmap em tokens `nx-*` com tooltip posicionado, sincronização hover/teclado entre legenda e células, e anéis concêntricos SVG com centro dinâmico.
2. **Copiloto (`AIMemoryIndicator.jsx`, `CopilotReasoning.jsx`, `CopilotSources.jsx`, `copilotInsights.js`, `copilotThreads.js`, `AICopilotDrawer.jsx`):** indicador de contexto com estimativa de tokens (`>= 80%` alerta + popover), extração de `<think>...</think>` com estado `open ?? running`, citações/fontes clicáveis abrindo a nota no TipTap e proteção IME no compositor.
3. **i18n & Mapa:** chaves adicionadas nos 3 idiomas (`pt-BR`/`en-US`/`es-ES`), `docs/MAPA.md` e `docs/mapa.json` atualizados.

## 5 Porquês (desvio de paralelismo observado)
1. **Por que houve colisão de numeração `E24`?** Duas frentes (`ADR-0020` shadcn e discovery pós-MiroFish) foram iniciadas no mesmo número de etapa.
2. **Por que ocorreu?** O trabalho shadcn já estava em working tree enquanto o discovery pós-MiroFish propôs `E24`.
3. **Como foi resolvido?** O usuário aprovou opção ⭐ a: fechar `E24` (shadcn) com tag `e24-fechada` e renumerar o escopo pós-MiroFish para `E25`.
4. **Causa raiz de processo:** ausência de verificação prévia de `docs/adr/` e `git status` antes de atribuir ID da próxima etapa.
5. **Ação preventiva:** checar sempre `git status`, tags e `docs/adr/` antes de nomear qualquer nova etapa `En`.

## Rollback
`git revert --no-commit e23-fechada..e24-fechada`
