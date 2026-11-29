# Discovery do Ciclo 9: Higienização Segura do Repositório & Atualização do README

## Decisões Aprovadas (Modo `/auto-process` com opções ⭐ recomendadas 1A, 2A, 3A, 4A)
- **1A (Escopo Completo de Higienização):** Limpeza de artefatos obsoletos rastreados no Git (Pacotes 1, 2 e `.github/impeccable`) e builds/caches locais (`dist-electron/`, `dist/`, `coverage/`, pastas ocultas duplicadas), preservando 100% dos ativos funcionais (`gemma-4-E2B-it-GGUF/`, `model.zip`, `public/fonts/`, `verificar-mapa.js`, `.github/workflows/ci.yml`).
- **2A (Preservar `docs/especificacoes/`):** Remoção de logs históricos, referências antigas de Whisper e relatórios temporários (`PROJECT.md`, `TEST_INFRA.md`, `*LEARNHARNESS*`, `.planning/`), mantendo `docs/especificacoes/` como consulta técnica.
- **3A (Pastas Ocultas Locais):** Remoção das cópias locais duplicadas de ferramentas/plugins (`.agent`, `.agents`, `.claude`, `.codex`, `.cursor`, `.gemini`, `graphify-out`).
- **4A (Preservar Código Legado Coberto por Regressão):** Manutenção temporária de `Study.jsx`, `AIChat.jsx`, `Statistics.jsx`, `Onboarding.jsx`, `useWhisper.js`, `whisper.worker.js` e `assets/models/Xenova/whisper-small/` para garantir 100% dos 455 testes verdes sem alterar escopo funcional.

## Requisitos & Matriz de Rastreabilidade
| ID | Requisito | Etapa | Teste / Evidência | Status |
| :--- | :--- | :---: | :--- | :---: |
| **RF-01** | Atualizar `README.md` com design showcase e mover `preview-all-screens.png` para `docs/assets/` | Ciclo 9 | `test -f docs/assets/preview-all-screens.png` + `README.md` | ✅ Concluído |
| **RF-02** | Remover lixo óbvio, `vosk/temp`, `llama-3.2-1b.gguf`, `electron-builder.yml` e prints antigos | Ciclo 9 | Auditoria de árvore + `vite build` | ✅ Concluído |
| **RF-03** | Remover 13 scripts mortos, código órfão (`db.js`, `RecitacaoSettings.jsx`), ADRs duplicados e docs obsoletos | Ciclo 9 | `npm run mapa:check` + `vitest run` | ✅ Concluído |
| **RF-04** | Remover `.github/skills\|agents\|hooks` (`impeccable`), pastas ocultas locais e builds `dist-electron/` | Ciclo 9 | `.github/workflows/ci.yml` preservado | ✅ Concluído |
| **RNF-01** | Preservar 100% dos módulos vivos, modelos (`gemma-4`, `vosk/model.zip`), 0 erros ESLint e 455 testes verdes | Ciclo 9 | `eslint` (0 erros) + `vitest run` (44/44, 455/455) | ✅ Concluído |
