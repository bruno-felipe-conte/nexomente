# ADR-0021 — Confiança, UX & Onboarding pós-MiroFish (`E25`)

## Contexto
A análise 360° real no MiroFish sobre a `v1.3.2` (`docs/analise-mirofish.md`) apontou cinco frentes de alto ROI antes de portabilidade (`E26`) e sync (`E27`): lembrete placebo (`nexomente_notif_study`), restore JSON destrutivo, vault vazio com pacote *"20 Filósofos"* oculto, atrito da IA híbrida (default `embedded` sem `.gguf` no instalador e Web SPA sem guia BYOK/CORS), ergonomia mobile (`BottomNav` com 6 abas/9px, `Sidebar` auto-hide por hover), polarização Dojo/Kora e quebras do tema claro em `MermaidViewer.jsx` e `MiniTimerWidget.jsx`.

## Decisão
1. **Lembretes (`studyReminders.js`):** combinar `Notification API` (app aberto, deduplicação diária via `nexomente_notif_last_sent`) com download de rotina `.ics` (RFC 5545 sanitizado) para calendários nativos no mobile/desktop.
2. **Backup não-destrutivo (`backupMerge.js`):** adotar **Mesclar** como modo padrão (`INSERT OR IGNORE` em tabelas auxiliares; resolução por `atualizado_em`/`updated_at` mais recente em `notas`, `flashcards` e `poemas`; transação atômica com `ROLLBACK`). O modo **Substituir tudo** cria snapshot de segurança prévio.
3. **1º acesso acolhedor:** exibir card de boas-vindas no Dashboard vazio (*"Carregar 20 Filósofos"* / *"Começar do zero"*) e disparar o Tour Breve apenas após a escolha.
4. **IA por ambiente + diagnóstico:** `getDefaultAIProvider()` usa `'embedded'` apenas quando `window.electronAPI?.ai` existe e `'http'` no Web SPA; `AIOnboardingCard` orienta os 3 caminhos (*Sem IA*, *Nuvem 1-clique*, *Local GGUF/Ollama/LM Studio*); `diagnoseLocalEndpointError` traduz erros de CORS/porta sem expor chaves.
5. **Navegação & modularidade:** `BottomNav` passa para 5 abas (`Início`, `Notas`, `Cards`, `Grafo`, `Menu` com `Dojo`/`Config`) em `text-[11px]`; `Sidebar` respeita `hover: none / pointer: coarse`; toggles `showDojo` e `showKora` (ativos por padrão) ocultam módulos opcionais respeitando a Diretriz 1.
6. **Tema & `i18n`:** migrar `MermaidViewer.jsx` e `MiniTimerWidget.jsx` para tokens `--nx-*` nos temas `vanilla` e `roasted`, e mover strings residuais PT para `i18n.js` (`pt-BR`/`en-US`/`es-ES`).

## Consequências
- Zero dependências novas; zero migration de schema SQLite; retrocompatível com backups JSON e cifrados AES-256-GCM.
- Rollback: `git revert --no-commit e24-fechada..e25-fechada`.
