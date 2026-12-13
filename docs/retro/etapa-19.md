# Retrospectiva — Etapa E19 (Copiloto IA: Threads Persistentes, Exportação, `[[WikiLinks]]`/`@nota`, Compactação & TipTap)

- **Etapa:** `E19`
- **Data de fechamento:** 2026-12-13
- **Tag de fechamento:** `e19-fechada`
- **ADR de referência:** [ADR-0015](../adr/0015-copiloto-threads-contexto-e19.md)

---

## 1. Metas vs. Resultados

| Meta (`docs/goal.md`) | Resultado Observado | Status |
|---|---|---|
| `RF-E19-01`: Threads persistentes com busca, `+ Nova Conversa`, troca e exclusão no `AICopilotDrawer` | `app/src/lib/ai/copilotThreads.js` (`nexomente_copilot_threads_v1`, cap `50` FIFO) + painel expansível no Drawer | ✅ Atingida |
| `RF-E19-02`: Exportar conversa inteira como Nota Markdown | `formatThreadAsMarkdown` + botão `copilot-export-thread` no cabeçalho do Drawer | ✅ Atingida |
| `RF-E19-03`: Citações `[[Nota]]` clicáveis + menção `@nota` | `CopilotMessageContent.jsx` (`copilot-wikilink-btn` sem HTML cru) abrindo a nota mantendo o Drawer aberto + popover `@nota` validado | ✅ Atingida |
| `RF-E19-04`: Compactação determinística de contexto | `compactMessagesForContext` mantém últimos `6` turnos íntegros + resumo extrativo dos antigos | ✅ Atingida |
| `RF-E19-05`: Inserção direta no cursor TipTap (com fallback) | `useNotaEditor.js` registra `setCopilotInsertHandler` via nós `paragraph` ProseMirror + fallback `updateNote` | ✅ Atingida |
| `RF-E19-06`: Backup de threads + paridade i18n | `DataBackupSettings.jsx` exporta/faz merge de `copilotThreads`; `i18nParity.test.js` verde nos 3 idiomas | ✅ Atingida |

---

## 2. Evidências do `/check`

- **Mapa & Linter:** `npm run mapa:check` (`94` arquivos, `21` canais IPC 100% sincronizados) e `npx eslint ... --max-warnings 0` (`0` erros, `0` warnings).
- **Testes Automatizados (`vitest` `--environment node --no-isolate --maxWorkers=1`):** `5/5` suítes / `25/25` testes verdes (`copilotE19.test.js` 4/4, `i18nParity.test.js` 2/2, `securityE18.test.js` 4/4, `securityE17.test.js` 8/8, `preloadContract.test.js` 7/7).
- **Build de Produção:** `npx vite build` → `dist/assets/index-BJo39yea.js` = `331.84 kB` (`gzip: 107.38 kB`, `< 600 kB`).
- **Browser ao Vivo (`http://localhost:5174/`, `1280×800`):**
  - Primeira passagem detectou overflow horizontal nos novos botões do cabeçalho (`420px`) por estarem na mesma linha do título e do badge do modelo.
  - Correção aplicada (cabeçalho compacto em 2 linhas) e revalidada em `final_step_214.png`: todos os botões enquadrados (`<= 1264px`), painel de histórico funcional, popover `@Sóc` funcional e **`0` erros de console, `0` `pageerror`, `0` violações de CSP e `0` falhas de rede**.

---

## 3. Análise 5 Porquês (Desvio Detectado no `/check`)

1. **Por que os botões novos extrapolaram o Drawer na primeira passagem do browser?** Porque o cabeçalho de `420px` já acomodava título, badge de modelo e 5 botões na mesma linha horizontal.
2. **Por que isso não apareceu nos testes unitários?** Porque testes em `node` validam contratos e lógica pura, não geometria de viewport (`1280×800`).
3. **Como foi resolvido?** Cabeçalho reorganizado em 2 linhas (título + Fechar/Expandir na linha 1; controles de voz + Histórico/Nova Conversa/Exportar/Limpar na linha 2) e revalidado visualmente no Playwright.

---

## 4. Plano de Reversão

- `git revert` dos commits da `E19` ou retorno à tag `v1.1.3` (`e18-fechada`). A chave `nexomente_copilot_threads_v1` no `localStorage` é aditiva e não afeta o banco SQLite.
