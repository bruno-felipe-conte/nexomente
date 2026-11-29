# ADR 0007: Configurações Básicas (Visão Limpa) & Modo Foco Total (Avançado)

## Data
2026-11-28

## Status
Aceito (Ciclo 10 — `/auto-process`)

## Contexto
A tela `app/src/pages/Settings.jsx` acumulou 822 linhas com uma barra lateral fixa de 5 abas e abria diretamente na aba técnica de Inteligência Artificial (endpoints HTTP, Bearer tokens, caminho GGUF e presets de KV cache). Isso gerava ruído visual para ajustes cotidianos (perfil, tema, idioma e notificações), além de expor controles sensíveis (como Reset Total) no fluxo principal.

## Decisão
1. **Separação em duas visões dentro da rota `settings`:**
   - **Básico (`BasicSettingsView`):** layout limpo em coluna única centralizada sem abas, exibindo apenas Perfil, Aparência (Tema), Idioma, Lembretes de Revisão e um gatilho discreto **"Avançado"**.
   - **Avançado em Foco Total (`AdvancedSettingsFocusView`):** ao clicar em **"Avançado"**, o shell global (`Sidebar`, `Header`, `BottomNav`, `AICopilotDrawer`) e todas as abas desaparecem. Fica visível apenas uma barra superior minimalista (`WebkitAppRegion: 'drag'`) com **uma seta para a esquerda (`←`) no canto superior esquerdo** para voltar (além da tecla `Escape`, quando não houver modal crítico aberto).
   - **Organização interna sem abas:** 4 blocos expansíveis/acordeões independentes (`Inteligência Artificial` aberta por padrão, `Flashcards & FSRS`, `Dados & Backup` e `Atalhos de Teclado`).
2. **Contrato de Estado (`useUIStore`):**
   - `advancedSettingsOpen` inicia `false` e não é persistido em `localStorage`.
   - `setActiveTab(tab)` reseta automaticamente `advancedSettingsOpen = false` sempre que `tab !== 'settings'`, garantindo que nenhum evento ou deep link deixe o usuário preso sem navegação.
3. **Adaptação Controlada de Testes Existentes:**
   - `app/src/test/settingsEmpirical.test.jsx` passa a utilizar um helper `renderAdvancedSettings()` que aciona o botão `"Avançado"` antes de validar os campos técnicos de IA, preservando integralmente todas as 9 asserções originais.

## Consequências
- **Positivas:** Conformidade com as 5 Diretrizes UI/UX (sem criar rota isolada em `PAGES`), redução de carga cognitiva, proteção de ações destrutivas e isolamento modular de `Settings.jsx`.
- **Negativas / Atenção:** Como `Header.jsx` é ocultado no Electron (`frame: false`) durante o modo Avançado, a barra minimalista superior mantém `WebkitAppRegion: 'drag'` para permitir mover a janela enquanto os botões `– □ ×` ficam ocultos até o retorno pela seta `←`.
