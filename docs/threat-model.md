# Threat Model — Ciclo 10: Configurações Básicas & Modo Foco Avançado

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Usuário preso no modo fullscreen sem navegação** | Denial of Service | Médio | `advancedSettingsOpen` nunca é persistido em `localStorage`, reseta no unmount de `Settings` e em `setActiveTab(tab !== 'settings')`; retorno via seta `←` fixa (`sticky top-0 z-40`) + `Escape`. |
| **Janela Electron (`frame: false`) sem área de arraste** | Denial of Service | Baixo | Barra superior minimalista em `AdvancedSettingsFocusView.jsx` aplica `WebkitAppRegion: 'drag'` na faixa e `no-drag` no botão `←`. |
| **Exposição residual da chave de API em texto claro** | Information Disclosure | Médio | `showApiKey` sempre inicia `false` em `AIProviderSettings.jsx`; desmontar ao sair pela seta `←` garante remascaramento imediato. |
| **Fechamento acidental durante confirmação destrutiva** | Tampering / Safety | Baixo | Listener de `Escape` em `DataBackupSettings.jsx` fecha o modal `CONFIRMAR` primeiro (`stopPropagation`) antes de permitir sair do modo Avançado. |
