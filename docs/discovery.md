# Discovery do Ciclo 10: Configurações Básicas (Visão Limpa) & Modo Foco Total (Avançado)

## Decisões Aprovadas (Modo `/auto-process` com opções ⭐ recomendadas 1A, 2A, 3A, 4A)
- **1A (Básico vs. Avançado):** Tela principal limpa com Perfil, Aparência (Tema), Idioma, Lembretes de Revisão e botão `"Avançado"`. Itens técnicos (IA Local/Nuvem, FSRS, Dados & Backup / Reset e Atalhos) movidos para o Modo Avançado.
- **2A (Organização Interna sem Abas):** Blocos expansíveis/acordeões independentes em coluna única (`max-w-3xl mx-auto`), sem barra de abas; seção Inteligência Artificial aberta por padrão.
- **3A (Topo 100% Puro no Modo Avançado):** Ao clicar em `"Avançado"`, `Sidebar`, `Header`, `BottomNav`, `AICopilotDrawer` e abas somem; resta apenas barra superior fixa (`WebkitAppRegion: 'drag'`) com botão único de seta para a esquerda (`←`) no canto superior esquerdo.
- **4A (`Escape` como Saída Secundária):** Pressionar `Escape` fecha o Modo Avançado, exceto quando o modal crítico `CONFIRMAR` estiver aberto (fecha o modal primeiro).

## Requisitos & Matriz de Rastreabilidade
| ID | Requisito | Etapa | Teste / Evidência | Status |
| :--- | :--- | :---: | :--- | :---: |
| **RF-01** | Visão básica limpa sem abas nem campos técnicos expostos | Ciclo 10 | `settingsFocusMode.test.jsx` | ✅ Concluído |
| **RF-02** | Entrada em Modo Foco Total oculta `Sidebar`, `Header`, `BottomNav` e `AICopilotDrawer` | Ciclo 10 | `settingsFocusMode.test.jsx` | ✅ Concluído |
| **RF-03** | Saída exclusiva pela seta `←` no canto superior esquerdo (e `Esc`) restaura shell e Básico | Ciclo 10 | `settingsFocusMode.test.jsx` | ✅ Concluído |
| **RF-04** | Isolamento de atalhos globais (`Ctrl+1..0`, `Ctrl+B`, `Alt+←/→`) durante Foco Total | Ciclo 10 | `settingsFocusMode.test.jsx` + `useUIStore.test.js` | ✅ Concluído |
| **RF-05** | Preservação integral de IA, FSRS, Backup/Restore e Reset `CONFIRMAR` no Avançado | Ciclo 10 | `settingsEmpirical.test.jsx` + `settingsFocusMode.test.jsx` | ✅ Concluído |
| **RNF-01** | API Key reseta para mascarada (`type="password"`) ao sair do Modo Avançado | Ciclo 10 | `settingsFocusMode.test.jsx` | ✅ Concluído |
| **RNF-02** | Mapa sincronizado, 0 erros ESLint, `vite build` verde e 100% suíte Vitest + README com prints reais | Ciclo 10 | `mapa:check`, `eslint`, `vite build`, `vitest`, 4 prints reais | ✅ Concluído |

---

# Discovery da Etapa E11 — Correções P0 (Persistência Desktop, Backup/Restore, Streaming IPC & Paridade SRS)

## Decisões Aplicadas (`/auto-process` com ajuste técnico documentado de D-01)
- **D-01 (Ajustada conforme `ADR-0008`):** Repositórios síncronos mantidos em `sql.js`; persistência real desktop via snapshot atômico `nexomente-vault.sqlite` em `userData` (`vault:load`, `vault:save`, `vault:purge`) com migração aditiva de IndexedDB/localStorage.
- **D-06 (`⭐A`):** Working tree Kora fechada previamente na tag `e10.1-fechada`.

## Requisitos & Matriz de Rastreabilidade (E11)
| ID | Requisito | Etapa | Teste / Evidência | Status |
|---|---|---|---|---|
| **RF-E11-01** | Canais `vault:load`, `vault:save`, `vault:purge` com escrita atômica e rotação `.bak1..3` | `E11` | `vaultPersistence.test.js` + `preloadContract.test.js` | ✅ Concluído |
| **RF-E11-02** | `wasmEngine` carrega `vault → IDB → localStorage`, migra IDB→vault sem apagar origem e trata `QuotaExceededError` | `E11` | `vaultPersistence.test.js` | ✅ Concluído |
| **RF-E11-03** | Backup/Restore em `DataBackupSettings` suporta ≥10MB sem `localStorage` e valida cabeçalho SQLite | `E11` | `vaultPersistence.test.js` | ✅ Concluído |
| **RF-E11-04** | `preload.js` expõe `on(channel, cb)` com allowlist `ai:stream:` e cleanup | `E11` | `preloadContract.test.js` | ✅ Concluído |
| **RF-E11-05** | Contrato IPC preload ↔ renderer 100% validado e paridade SRS (`ankiSrsEngine`) testada | `E11` | `preloadContract.test.js` + `srsParity.test.js` | ✅ Concluído |
