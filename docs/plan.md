# Plano de Implementação — Ciclo 9: Higienização Segura & Novo README

## Tarefas Atômicas
1. **Showcase & Pacote 1:**
   - Mover `prototypes/preview-all-screens.png` para `docs/assets/preview-all-screens.png` e atualizar referência no `README.md`.
   - Remover `prototypes/`, `public/models/vosk/temp/`, `electron/models/llama-3.2-1b.gguf`, `electron-builder.yml` e `scripts/__pycache__/`.
2. **Pacote 2 & Sincronia do Mapa:**
   - Remover os 13 scripts mortos em `scripts/` (preservando `scripts/verificar-mapa.js`).
   - Remover código órfão com 0 imports e 0 testes (`app/src/lib/db.js`, `app/src/components/settings/RecitacaoSettings.jsx`).
   - Remover ADRs duplicados (`0001-ai-local-offline.md`, `0002-estado-global-zustand.md`) e docs obsoletos (preservando `docs/especificacoes/`).
   - Limpar `pontos_orfaos` em `docs/mapa.json` e `docs/MAPA.md`.
3. **Pacotes 3 & 4:**
   - Remover `.github/skills/`, `.github/agents/`, `.github/hooks/` (preservando `ci.yml` e `dependabot.yml`).
   - Remover diretórios locais ignorados (`.agent`, `.agents`, `.claude`, `.codex`, `.cursor`, `.gemini`, `graphify-out`, `dist-electron`, `dist`, `coverage`).
4. **Verificação & Selamento (`/check` + `/act`):**
   - Validar Zona Protegida, `npm run mapa:check`, `npx eslint app/src/ electron/ --quiet`, `npx vite build` e `npx vitest run --maxWorkers=2`.
   - Gerar `docs/retro/ciclo-9.md`, consolidar commit e selar tag `e9-fechada` (sem `git push`).
