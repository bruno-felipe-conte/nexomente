# Threat Model — Ciclo 10: Configurações Básicas & Modo Foco Avançado

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Usuário preso no modo fullscreen sem navegação** | Denial of Service | Médio | `advancedSettingsOpen` nunca é persistido em `localStorage`, reseta no unmount de `Settings` e em `setActiveTab(tab !== 'settings')`; retorno via seta `←` fixa (`sticky top-0 z-40`) + `Escape`. |
| **Janela Electron (`frame: false`) sem área de arraste** | Denial of Service | Baixo | Barra superior minimalista em `AdvancedSettingsFocusView.jsx` aplica `WebkitAppRegion: 'drag'` na faixa e `no-drag` no botão `←`. |
| **Exposição residual da chave de API em texto claro** | Information Disclosure | Médio | `showApiKey` sempre inicia `false` em `AIProviderSettings.jsx`; desmontar ao sair pela seta `←` garante remascaramento imediato. |
| **Fechamento acidental durante confirmação destrutiva** | Tampering / Safety | Baixo | Listener de `Escape` em `DataBackupSettings.jsx` fecha o modal `CONFIRMAR` primeiro (`stopPropagation`) antes de permitir sair do modo Avançado. |

---

# Threat Model — Etapa E11: Ponte Vault IPC & Streaming Allowlist

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Gravação arbitrária ou corrupção do arquivo de banco via IPC (`vault:save`)** | Tampering | Alto | Validar entrada `Uint8Array`/Buffer, limite máximo de 512 MB, assinatura mágica obrigatória `"SQLite format 3"`, escrita em `.tmp` seguida de `renameSync` e rotação `.bak1..3`. |
| **Exposição de eventos internos IPC no renderer (`electronAPI.on`)** | Elevation of Privilege / Info Disclosure | Médio | `preload.js` restringe `on(channel, cb)` por allowlist estrita (`channel.startsWith('ai:stream:')`) e devolve função de cleanup (`removeListener`). |
| **Restauração de backup JSON/SQLite corrompido ou malformado** | Tampering / DoS | Alto | Validar cabeçalho `"SQLite format 3"` antes de gravar no IndexedDB/vault e rejeitar arquivo inválido sem sobrescrever base existente. |
| **Perda de dados por `QuotaExceededError` no `localStorage`** | Availability / DoS | Alto | Export/Restore removem dependência obrigatória do `localStorage`; `saveDB` trata `QuotaExceededError` e delega a IndexedDB + vault. |

---

# Threat Model — Etapa E12: Sandbox Electron, CSP, Chaves Cifradas & Allowlists IPC

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Abertura de janelas ou navegação para origem externa no Electron** | Elevation of Privilege / Spoofing | Alto | `sandbox: true` ativo em `webPreferences`, `setWindowOpenHandler` nega popups e encaminha apenas `http(s)://` ao `shell.openExternal`, e `will-navigate` bloqueia origens externas. |
| **Execução de código remoto ou CDN na CSP (`unpkg.com` / `unsafe-eval`)** | Tampering / XSS | Alto | Removidos `unpkg.com`, Google Fonts e `'unsafe-eval'` (substituído por `'wasm-unsafe-eval'` para `sql.js`/`vosk`); `connect-src` liberado para `https:` de provedores LLM em nuvem. |
| **Leitura de chaves de API em texto puro no `localStorage`** | Information Disclosure | Médio | `nexomente_ai_http_api_key` e `nexomente_gemini_key` cifrados via `secureStorage` (`enc:v1:` AES-GCM) com migração automática do legado. |
| **Adulteração de `config.json`, divulgação de caminhos ou Path Traversal de modelo GGUF** | Tampering / Info Disclosure | Médio | `config:get/set` restritos a `ALLOWED_CONFIG_KEYS` (<= 64 KB), `app:getPath` restrito a `['userData','documents','downloads']`, e `resolveEmbeddedModelPath` confinado a diretórios permitidos. |
