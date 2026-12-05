# Relatório de Fechamento — Etapa E12 (Segurança, Consistência UI/UX, Atalhos & i18n)

- **Data:** 2026-12-05
- **Branch:** `master`
- **Tag de fechamento:** `e12-fechada`
- **ADR relacionado:** `docs/adr/0009-seguranca-atalhos-e-i18n-e12.md`

## 1. Achados P1 Resolvidos (`BUR-06`..`BUR-14`)
- **`BUR-06` (`AUD-05`):** `electron/main.js` passa a usar `sandbox: true`, `setWindowOpenHandler` negando popups (encaminhando `http(s)://` para `shell.openExternal`) e bloqueio de navegação externa (`will-navigate`).
- **`BUR-07` (`AUD-06`):** CSP endurecida sem `https://unpkg.com`, sem Google Fonts (fontes 100% locais), com `'wasm-unsafe-eval'` substituindo `'unsafe-eval'` e `connect-src` liberado para `https:` (provedores LLM em nuvem).
- **`BUR-08` (`AUD-07`):** `nexomente_ai_http_api_key` e `nexomente_gemini_key` migradas para `secureStorage` (`enc:v1:...` AES-GCM + cache em memória sincronizado com `raw` do `localStorage`), eliminando texto puro em repouso.
- **`BUR-09` (`AUD-08`):** `electron/ipc/windowHandlers.js` aplica `ALLOWED_CONFIG_KEYS` + teto de 64 KB em `config:get`/`config:set` e `ALLOWED_APP_PATHS` (`userData`, `documents`, `downloads`) em `app:getPath`.
- **`BUR-10` (`AUD-09`):** `nexomente_embedded_path` inicia vazio (`""`) e `resolveEmbeddedModelPath` confina caminhos personalizados a `resourcesPath/models`, `electron/models` ou `userData`.
- **`BUR-11` (`AUD-10`):** Ofensiva removida do corpo de `Dashboard.jsx`; `Header.jsx` (Topbar) é a fonte única de verdade.
- **`BUR-12` (`AUD-11`):** `App.jsx` mapeia `Ctrl+1..6` às 6 páginas canônicas e `ShortcutsReference.jsx` foi atualizado.
- **`BUR-13` (`AUD-12`, D-05C):** Shell e telas principais (`App`, `Header`, `BottomNav`, `FlashcardViewer`, `Flashcards`, `BasicSettingsView`, `AdvancedSettingsFocusView`, `KoraProfileModal`, `ShortcutsReference`) migrados para chaves `pt-BR`/`en-US`/`es-ES` com paridade testada (`i18nParity.test.js`); componentes secundários seguem registrados em `BUR-24`.
- **`BUR-14` (`AUD-13`):** Fallback pessoal `'Bruno'` removido de `Header.jsx` (substituído por `t('header.guest', 'Visitante')`).

## 2. Validação Executada
- `npm run mapa:check` — 70 arquivos e 42 canais IPC sincronizados ✅
- `npx eslint app/src/ electron/ --quiet` — 0 erros ✅
- `npx vitest run --maxWorkers=2` — **51 arquivos / 487 testes verdes** ✅
- `npx vite build` — concluído em 3,54 s ✅
