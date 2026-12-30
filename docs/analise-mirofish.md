# Análise Multi-Agente 360° (MiroFish Real) — NexoMente `v1.3.2`

**Data:** 2026-12-30  
**Motor:** `666ghj/MiroFish` local (`/home/bruno/tools/MiroFish`), `gemini-2.5-flash` + **Zep Cloud** + simulação paralela **OASIS** (Twitter + Reddit) + **`ReportAgent`**  
**Semente utilizada:** [mirofish-seed.md](file:///mnt/c/Users/bruno/Documents/nexomente/docs/mirofish-seed.md) *(copiada para `/home/bruno/tools/MiroFish/nexomente-seed-dossier.md`)*  
**Escopo aprovado:** Visão **360°** (Produto + Retenção `D1 → D7 → D30` + UX/Coerência de Design + Concorrentes: **Obsidian, Anki, Notion e RemNote/Logseq**), apenas diagnóstico em `docs/` (sem alteração em código de produção).

---

## 1. Rastreabilidade da Execução Real

| Etapa / Artefato | Identificador / Métrica Exata | Status |
|---|---|---|
| **Projeto (Ontologia)** | `proj_c06d4d5d2fcf` (`10` tipos de entidade: 8 perfis-alvo + `Person` + `Organization`) | ✅ Concluído |
| **Grafo de Conhecimento (Zep)** | `mirofish_fbeb5a8ea53e4fd9` — **`130` nós** (`14` `Organization` + `116` sem rótulo formal) e **`168` arestas** | ✅ Concluído |
| **Simulação Paralela (OASIS)** | `sim_060c6d1be24c` — **`8` rodadas** (truncadas de `72` → `8`, `max_rounds=8`), `30,2 s` de loop | ✅ Concluído |
| **Twitter (`twitter_simulation.db`)** | `14` usuários · `2` posts (`1` post original + `1` `quote_post`) · `0` comentários · `14` ações no loop (`17` registros em `trace`) | ✅ Coletado |
| **Reddit (`reddit_simulation.db`)** | `14` usuários · `12` posts · `1` comentário · `25` ações no loop (`28` registros em `trace`) | ✅ Coletado |
| **Relatório (`ReportAgent`)** | `report_0c0302c67e26` — **`4/4` seções gravadas**, `progress=100%`, `full_report.md` (`6.391` chars, idioma original chinês) | ✅ Concluído |
| **Backend MiroFish** | Encerrado automaticamente após coleta (`PID=49554`, porta `5001` liberada) | ✅ Encerrado |

> **Transparência Metodológica (3 observações críticas):**
> 1. **Granularidade das entidades no Zep:** embora a ontologia tenha definido as 8 classes de personas (`MedicalStudent`, `CivilServantCandidate`, `ObsidianPowerUser`, `NotionCasualUser`, `RemNoteUser`, `Uxdesigner`, `Aienthusiast`, `ProductManager`), o extrator automático do Zep tipou formalmente apenas as **14 organizações/plataformas** (`NexoMente`, `NexoMente v1.3.2`, `Obsidian`, `Anki`, `AnkiWeb`, `Notion`, `RemNote`, `Logseq`, `SQLite`, `Ollama`, `LM Studio`, `Groq`, `OpenRouter`, `Google Gemini`). Assim, os debates emergiram sob contas dessas organizações (`nexomente_v132_880` publicando os 12 posts iniciais do Reddit e o post do Twitter, e `ankiweb_503` reagindo em `quote_post` e comentário).
> 2. **Sem percentuais inventados:** esta execução do MiroFish gerou **evidência qualitativa estruturada + contagens objetivas dos bancos OASIS/Zep**. Por isso, a seção de retenção separa estritamente as contagens reais do banco da avaliação qualitativa de risco de churn (`D1 → D7 → D30`).
> 3. **Correção factual sobre o `ReportAgent`:** na seção 1 do `full_report.md` (`report_0c0302c67e26`), o `ReportAgent` afirmou erroneamente que o pacote `philosophySeed.js` (*"20 Filósofos"*) estaria acessível *logo no primeiro dia* para iniciantes. **Fato auditado no código e na semente:** o vault nasce vazio no 1º acesso e esse pacote fica **oculto** em *Configurações → Avançado → Backup & Dados* (o que inclusive foi apontado corretamente no post `[RD post 6]` do próprio enxame).
> 4. **Nota operacional:** após encerrar as 8 rodadas em `30,2 s`, o processo OASIS permaneceu em espera interativa (`interview/batch_interview`) até o timeout de segurança de `600 s` do script orquestrador, sendo encerrado normalmente com `SIGTERM` antes da execução do `ReportAgent`.

---

## 2. Diagnóstico Executivo (Veredito em 5 Linhas)

1. **Força real de atração (`D1`):** A `v1.3.2` entrega uma rara convergência **MIT, gratuita, zero anúncios e *local-first*** com **FSRS configurável (80–97%)**, **Forja IA com chunking + BM25 + ancoragem literal (`citacao_base`)**, **Grafo Cósmico 2D**, **Tutor Socrático em 5 fases** e **Dojo offline (Vosk WASM)** — combinação destacada pelo `ReportAgent` como alto poder de encantamento inicial para concurseiros, estudantes de medicina e entusiastas de IA local.
2. **Gargalo crítico de confiança e retenção (`D7 → D30`):** A ausência de **sincronização automática multi-dispositivo**, o **restore JSON que sobrescreve o SQLite inteiro sem merge**, a falta de **app mobile nativo (iOS/Android)** e o **interruptor placebo de lembretes (`nexomente_notif_study`)** quebram a continuidade exatamente onde **Anki (AnkiWeb)** e **Notion** dominam.
3. **Barreira de IA local vs. nuvem:** O default `embedded` sem os **~3,2–4,2 GB de modelo GGUF** no instalador, somado ao **Web SPA dependente de BYOK**, confunde usuários comuns e quebra a percepção de *"local-first pronto para uso"*.
4. **Dívida visível de UX, coerência visual e portabilidade:** `BottomNav` mobile com **6 abas de `9px`**, `Sidebar` auto-hide por hover, **72 ocorrências de cores/estilos hardcoded** + **34 `rounded-[...]`** quebrando o tema claro **Papel & Café** (`MermaidViewer`, `MiniTimerWidget`), strings residuais em PT fora do `i18n`, e **lock-in HTML/SQLite** (sem exportação em lote `.md` nem importação `.apkg`).
5. **Tensão estratégica de identidade:** Misturar **PKM sério + SRS** com **Dojo de Poesia/Oratória** e **Tamagotchi Kora com perda de HP** polariza a base — a síntese do `ReportAgent` aponta que `v1.4` deve estancar vazamentos de dados/UX/confiança e `v2.0` deve modularizar/ocultar extras via arquitetura de plugins para acolher tanto minimalistas quanto exploradores.

---

## 3. Métricas Reais do Enxame & Leitura de Retenção (`D1 → D7 → D30`)

### 3.1 Contagens Objetivas (Zep + SQLite OASIS)

| Plataforma / Camada | Entidades / Usuários | Posts | Comentários / Quotes | Ações no Loop (trace total) | Recomendações (`rec`) |
|---|---:|---:|---:|---:|---:|
| **Grafo Zep (`mirofish_fbeb5a8ea53e4fd9`)** | `130` nós (`14` `Organization`) | — | — | `168` arestas | — |
| **Twitter (`twitter_simulation.db`)** | `14` contas | `2` (`1` orig. + `1` quote) | `0` comments (`1` `quote_post`) | `14` loop (`17` `trace`: `14 sign_up`, `1 create_post`, `1 refresh`, `1 quote_post`) | `14` |
| **Reddit (`reddit_simulation.db`)** | `14` contas | `12` | `1` comment | `25` loop (`28` `trace`: `14 sign_up`, `12 create_post`, `1 refresh`, `1 create_comment`) | `168` |

*Distribuição temática dos 12 posts do Reddit + 1 post/quote do Twitter:*
- **IA híbrida, GGUF 4,2 GB, Ollama/LM Studio/Groq/Gemini/OpenRouter e BYOK:** 6 posts (`RD-2`, `RD-7`, `RD-8`, `RD-9`, `RD-10`, `RD-11`).
- **Sync, SQLite, perda de dados e ausência de mobile nativo:** 2 posts (`RD-1`, `RD-4`) + 1 comentário (`RD-C1`, `ankiweb_503`).
- **UX mobile, tema quebrado, polimento e onboarding:** 2 posts (`RD-3`, `RD-6`).
- **Portabilidade / concorrência (`.md`, `.apkg`, outliner vs. Notion/RemNote/Logseq):** 1 post (`RD-5`) + 1 post (`RD-6`).
- **Identidade (Dojo + Tamagotchi Kora vs. foco minimalista):** 1 post (`RD-12` / `TW-1`) + 1 `quote_post` (`TW-2`, `ankiweb_503`).

### 3.2 Risco Qualitativo de Churn (`D1 → D7 → D30`) por Perfil

> Projeção qualitativa baseada nas evidências do código, nas postagens reais da simulação e nas 4 seções do `ReportAgent` (`report_0c0302c67e26`). **Não representa telemetria empírica nem percentuais medidos.**

| Perfil | Encantamento Inicial (`D1`) | Maior Atrito (`D1 → D7`) | Risco Estrutural (`D7 → D30`) | Risco de Churn |
|---|---|---|---|:-:|
| **Concurseiros & Estudantes de Medicina** | FSRS (80–97%), Cloze, leech, Desfazer zero-CLS e Dojo offline Vosk (`RD-4`) | Sem app mobile nativo (iOS/Android) para revisar no trânsito; push ausente (`RD-4`) | Falta de sync automático e de importação `.apkg` do Anki (`RD-1`, `RD-C1`) | **Alto** |
| **Power Users Obsidian / Anki** | Arquitetura SQLite atômica, `[[wikilinks]]`, KaTeX, BM25 + `citacao_base`, Cytoscape blindado | Vault em HTML/SQLite sem export `.md` em lote e sem `.apkg` (`RD-5`) | Restore sobrescreve SQLite; desconfiança com Dojo/Kora como "distração" (`TW-2`, `RD-1`, `RD-12`) | **Alto** |
| **Usuários Notion (Casuais)** | Visual editorial (*Papel & Café*), zero paywall, Copiloto Socrático com Mermaid | Vault nasce vazio (`20 Filósofos` escondido em Avançado) + tour aos 650 ms (`RD-6`) | Fricção de BYOK / portas locais e zero nuvem transparente multi-dispositivo (`RD-5`, `RD-8`) | **Alto** |
| **Usuários RemNote / Logseq** | Integração nativa Notas + FSRS + Grafo Cósmico 2D | Falta de fluidez estilo *outliner* e exportação limitada (`RD-5`, `RD-6`) | Falta de portabilidade e ausência de ecossistema de plugins (`RD-5`) | **Médio-Alto** |
| **Designers UX / Acessibilidade** | Fontes locais `.woff2`, temas editoriais e `BasicSettingsView` limpa | `BottomNav` com 6 abas em `9px`, `Sidebar` auto-hide por hover (`RD-3`) | 72 estilos/cores hardcoded quebrando tema claro (`MermaidViewer`, `MiniTimerWidget`) + strings PT fora do `i18n` (`RD-3`, `RD-6`) | **Médio-Alto** |
| **Devs / Entusiastas IA Local (GGUF/Ollama)** | `node-llama-cpp`, presets Groq/OpenRouter/Gemini/Ollama/LM Studio (`RD-7`–`RD-11`) | Modelo GGUF (~4,2 GB) fora do instalador; CORS/portas no LM Studio (`RD-2`, `RD-11`) | Promessa de *local-first* puro enfraquecida no Web SPA dependente de BYOK (`RD-2`) | **Médio** |
| **Product Managers (Retenção)** | Proposta diferenciada sem anúncios, 543 testes verdes e 0 warnings ESLint | Switch `nexomente_notif_study` placebo e onboarding sem conteúdo de exemplo | Queda entre D7 e D30 por falta de sync, backup seguro e foco claro de posicionamento | **Alto (no estado atual)** |

---

## 4. Top 7 Atritos Emergentes (Ranqueados por Impacto em Retenção e Confiança)

| # | Atrito | Severidade | Evidência Real no Código (`v1.3.2`) | Evidência na Simulação MiroFish |
|---:|---|:-:|---|---|
| **1** | **Zero sync automático + restore JSON destrutivo** | **Crítica** | `DataBackupSettings.jsx` importa JSON sobrescrevendo o SQLite inteiro (apenas `copilotThreads` faz merge). | `RD-1`: *"a falta de sincronização automática e o problema no restore que sobrescreve o SQLite assustam na retenção D7."* `ReportAgent` Seção 2 classifica como causa raiz do abismo D7→D30. |
| **2** | **Ausência de app mobile nativo e push real** | **Crítica** | Mobile depende apenas de Web SPA no navegador, sem sync nem notificações push; `nexomente_notif_study` (`BasicSettingsView.jsx:30,56`) é **placebo** (apenas `localStorage`). | `RD-4`: *"a ausência de um app mobile nativo (iOS/Android) gera abandono rápido após o D1."* `ReportAgent` Seção 2 aponta o toggle placebo como quebra direta de confiança entre D14 e D30. |
| **3** | **Atrito de configuração da IA Híbrida (4,2 GB GGUF ausente + BYOK/CORS)** | **Alta** | `appDefaults.js` inicia com `provider: "embedded"` e `path: ""`; `!electron/models/**/*` exclui o modelo do instalador; Web SPA exige chave API ou Ollama/LM Studio local. | `RD-2`, `RD-7`, `RD-8`, `RD-10`, `RD-11`: *"o pacote GGUF de ~4,2 GB não vem no instalador e o Web SPA exige BYOK na nuvem"*; *"sofre com a complexidade de configuração de portas e CORS."* |
| **4** | **Lock-in de formato (HTML/SQLite) sem export `.md` nem import `.apkg`** | **Alta** | Notas gravadas como HTML no SQLite; importa `.md`, mas **não** exporta o Vault em lote para `.md` nem importa decks `.apkg` do Anki. | `RD-5` e `RD-C1`: *"exportação limitada (vault HTML/SQLite sem export nativo .md/.apkg) trava usuários avançados"*; `ankiweb_503` destaca a força de `.apkg` + sync seguro. |
| **5** | **UX mobile frágil & quebra do tema claro (`Papel & Café`)** | **Média-Alta** | `BottomNav.jsx` com 6 abas em `9px` uppercase; `Sidebar.jsx` auto-hide por hover; **72** cores/estilos hardcoded + **34** `rounded-[...]`, incluindo `MermaidViewer.jsx` (`#0f172a`) e `MiniTimerWidget.jsx` (`#0b0e14/95`). | `RD-3`: *"BottomNav com 6 abas em 9px, Sidebar auto-hide por hover terrível em telas touch e 72 cores hardcoded que quebram o tema claro."* Destaque inteiro da Seção 3 do `ReportAgent`. |
| **6** | **Primeiro acesso frio + acabamento `i18n` incompleto** | **Média** | Vault nasce vazio; `philosophySeed.js` (*"20 Filósofos"*) escondido em *Config → Avançado → Backup & Dados*; tour automático aos `650 ms`; toasts PT hardcoded em `BasicSettingsView.jsx:45,57`, `Notas.jsx:500`, `Flashcards.jsx:467`. | `RD-6`: *"pacote de 20 Filósofos escondido no Avançado e strings PT residuais mostram que o produto ainda precisa de polimento para v1.4."* |
| **7** | **Tensão de identidade (Dojo + Tamagotchi Kora na vitrine principal)** | **Média** | `Dojo` ocupa aba fixa na navegação principal (badge `AI`) e Kora perde HP (0–150) se o usuário parar de estudar; páginas monolíticas (`Graph.jsx` 1.060L, `Flashcards.jsx` 1.023L, `Poemas.jsx` 980L). | `TW-1` / `RD-12` / `TW-2`: *"essa mistura de PKM sério com elementos gamificados divide opiniões entre o foco minimalista e o entretenimento."* |

---

## 5. Matriz Comparativa Honesta

| Dimensão | NexoMente `v1.3.2` | Obsidian | Anki | Notion | RemNote / Logseq |
|---|---|---|---|---|---|
| **Custo / Privacidade / Ads** | **🏆 Vence** (MIT, 0 ads, 0 paywall, local-first) | Empate (grátis pessoal; Sync/Publish pagos) | Empate (desktop/Android grátis; iOS pago) | Perde (nuvem proprietária + plano pago) | Empate/Perde (RemNote freemium; Logseq OSS) |
| **Integração Notas + FSRS + IA** | **🏆 Vence** (FSRS + Forja BM25 + Copiloto Socrático + Grafo) | Perde (exige plugins manuais) | Perde (sem editor PKM/IA nativo) | Perde (sem FSRS nativo) | Empate (forte em Notas+SRS, sem Tutor Socrático/BM25/Dojo) |
| **Oratória / Voz Offline** | **🏆 Diferencial único** (Vosk WASM + DSP + Metaphone) | Não possui | Não possui | Não possui | Não possui |
| **Sincronização Multi-Dispositivo** | **Perde** (JSON manual sem merge) | **Vence** (Sync / iCloud / Syncthing / Git) | **Vence** (AnkiWeb gratuito e maduro) | **Vence** (nuvem transparente em tempo real) | **Vence** (RemNote cloud / Logseq arquivos locais) |
| **App Mobile Nativo & Push** | **Perde** (apenas Web SPA; lembrete placebo) | **Vence** | **Vence** | **Vence** | **Vence** (RemNote) / Empate (Logseq) |
| **Portabilidade & Anti-Lock-In** | **Perde** (HTML/SQLite; sem export `.md` ou import `.apkg`) | **Vence** (`.md` plano no disco) | **Vence** (`.apkg` universal) | Empate/Perde (markdown exportável, DB proprietário) | **Vence** (Logseq `.md`/`.org`) |
| **Ergonomia & Coerência Visual** | Empate/Perde (boa base editorial, mas 6 abas/9px + 72 cores fixas) | Bom (consistente e customizável) | Perde (UI datada) | **Vence** (polimento referência) | Empate (RemNote denso; Logseq técnico) |
| **Foco & Simplicidade Técnica** | Polariza (Dojo + Kora + GGUF 4,2 GB vs. BYOK) | **Vence** (core enxuto + plugins opt-in) | **Vence** (foco radical no SRS — `TW-2`) | **Vence** na entrada casual | Empate |

---

## 6. Consensos vs. Polarizações do Debate

### 6.1 Consensos Emergentes
1. **O valor central é genuíno:** FSRS configurável + Forja IA (BM25 + `citacao_base`) + Grafo Cósmico 2D + Copiloto Socrático + zero anúncios formam uma base rara e respeitada mesmo pelos concorrentes (`RD-1`, `RD-4`, `RD-7`, `RD-C1`).
2. **Continuidade multi-dispositivo é o calcanhar de Aquiles:** nenhum ganho de algoritmo compensa perder dados em restore destrutivo ou ficar preso a um único aparelho sem sync nem mobile nativo (`RD-1`, `RD-4`, `ReportAgent`).
3. **Polimento de UX/UI não é cosmética — é confiança:** `BottomNav` com 6 abas de `9px`, `Sidebar` auto-hide por hover no touch, 72 cores fixas quebrando o tema claro e toggle placebo de lembretes corroem a percepção de produto acabado (`RD-3`, `RD-6`).
4. **Portabilidade (`.md` e `.apkg`) é condição de migração:** usuários maduros de Obsidian/Anki/RemNote não transferem anos de estudo para um cofre fechado em HTML/SQLite (`RD-5`, `RD-C1`).

### 6.2 Polarizações (Tensões de Estratégia)

| Eixo de Tensão | Polo A | Polo B | Recomendação de Síntese |
|---|---|---|---|
| **1. Identidade: Dojo + Tamagotchi Kora vs. Minimalismo PKM+SRS** | Atraem engajamento lúdico, memória ativa por voz e diferenciam o app do "Anki cinza" (`RD-4`, `RD-12`). | Afastam usuários sérios/minimalistas e concurseiros que buscam *"simplicidade técnica sem distrações"* (`TW-2`, `ankiweb_503`). | **Módulos opcionais (feature flags / plugins internos):** manter núcleo enxuto (`Início`, `Notas`, `Cards`, `Grafo`, `Config`) e Dojo/Kora ativáveis por perfil. |
| **2. IA Local (`~4,2 GB` GGUF) vs. BYOK em Nuvem** | Entusiastas valorizam privacidade total, Ollama, LM Studio e zero custo por token (`RD-2`, `RD-11`). | Usuários comuns travam em download de 4,2 GB, portas, CORS e chaves API no Web SPA (`RD-2`, `RD-7`, `RD-8`). | **Assistente guiado de 1º uso + status claro:** oferecer escolha transparente entre *Sem IA (só PKM+SRS)*, *Nuvem rápida (1 clique + guia BYOK)* e *Local/GGUF/Ollama* com diagnóstico de CORS. |
| **3. Local-first Puro vs. Sync em Nuvem** | Soberania SQLite atômica, zero servidor e zero telemetria (`RD-7`, `RD-9`). | Retenção D7/D30 exige continuidade desktop ↔ celular (`RD-1`, `RD-4`, `RD-C1`). | **Sync *user-owned* opt-in + E2EE:** pasta sincronizada (Drive/OneDrive/Syncthing), WebDAV ou relay cifrado com merge incremental (sem abrir mão do local-first). |

---

## 7. Roadmap Sugerido (`v1.4` → `v2.0`) — Ranqueado por ROI

### 7.1 `v1.4` — Quick Wins de Confiança e Polimento (alto ROI, baixo/médio esforço)
1. **Desarmar o toggle placebo de lembretes (`BasicSettingsView.jsx`):** implementar notificação real (Desktop `Notification` + Web/Service Worker ou aviso honesto + export `.ics` de rotina diária).
2. **Merge seguro no import/backup JSON (`DataBackupSettings.jsx`):** trocar sobrescrita total por modo *Mesclar (padrão)* + *Substituir com backup automático prévio*.
3. **Saneamento de UX/Tema/`i18n`:**
   - Reduzir `BottomNav.jsx` de 6 para **4–5 abas** ergonômicas (mínimo `11px`, movendo `Dojo`/`Config` para menu/perfil conforme arquitetura modular).
   - Tornar `Sidebar.jsx` fixada ou adaptada sem depender de hover em touch/tablet.
   - Eliminar cores fixas escuras em `MermaidViewer.jsx` e `MiniTimerWidget.jsx` (usar tokens `--nx-*` nos 2 temas).
   - Migrar strings PT hardcoded restantes (`BasicSettingsView.jsx`, `Notas.jsx`, `Flashcards.jsx`) para `i18n.js`.
4. **Onboarding acolhedor:** oferecer o pacote **"20 Filósofos"** (`philosophySeed.js`) em 1 clique opcional quando o vault estiver vazio (em vez de escondê-lo em *Avançado*) e atrasar/contextualizar o Tour automático em vez de disparar aos `650 ms` sobre a tela vazia.
5. **Guia claro de IA no 1º uso:** separar explicitamente *Modo Sem IA*, *Nuvem BYOK (Gemini/OpenRouter/Groq)* e *Local (GGUF/Ollama/LM Studio)* com detector de erro CORS/porta e download assistido.

### 7.2 `v1.5` — Estruturais (destravar migração e retenção `D7 → D30`)
6. **Portabilidade real:** exportação em lote do Vault para `.md` (com `[[wikilinks]]` preservados) e **importação de baralhos `.apkg` do Anki** + CSV/Markdown.
7. **Sincronização *local-first* opt-in (E2EE / *user-owned*):** sync incremental por delta/CRDT simples via pasta sincronizada (Syncthing/OneDrive/Drive), WebDAV ou Google Drive AppData, mantendo o cofre SQLite local como fonte de verdade.

### 7.3 `v2.0` — Apostas Estratégicas (escala e posicionamento)
8. **Arquitetura modular de plugins/módulos opcionais:** permitir ligar/desligar **Dojo de Poesia**, **Tamagotchi Kora** e futuros módulos (ex.: *outliner* leve) + decompor páginas monolíticas (`Graph.jsx`, `Flashcards.jsx`, `Poemas.jsx`).
9. **Empacotamento multiplataforma:** avaliar **PWA instalável robusto** + app mobile complementar (ex.: Capacitor) ou instaladores assinados macOS/Linux.

---

## 8. Amostra Verbatim do Feed Real da Simulação (`OASIS`)

### Twitter (`twitter_simulation.db`)
- **`nexomente_v132_880` (`TW post 1`):**  
  > *"O RemNote tem um ecossistema de notas estruturadas muito forte. O NexoMente tenta replicar isso com o Dojo e o Tamagotchi Kora, mas essa mistura de PKM sério com elementos gamificados divide opiniões entre o foco minimalista e o entretenimento."*
- **`ankiweb_503` (`TW post 2` — `quote_post` sobre `TW post 1`):**  
  > *"O AnkiWeb reconhece a força de ecossistemas como o RemNote em notas estruturadas. Nossa prioridade, contudo, permanece inalterada: fornecer o motor de repetição espaçada e sincronização mais robusto, confiável e focado do mercado, sem distrações. A simplicidade técnica é o alicerce da retenção de longo prazo."*

### Reddit (`reddit_simulation.db`)
- **`nexomente_v132_880` (`RD post 1`):**  
  > *"O NexoMente v1.3.2 trouxe uma proposta fantástica com FSRS integrado e Forja IA com BM25, totalmente open source e sem anúncios. Mas a falta de sincronização automática e o problema no restore que sobrescreve o SQLite assustam na retenção D7."*
- **`ankiweb_503` (`RD comment 1` em `RD post 1`):**  
  > *"O AnkiWeb mantém seu foco na robustez do motor de repetição espaçada e sincronização segura de arquivos .apkg. Reconhecemos a importância de ferramentas de PKM como NexoMente, RemNote e Obsidian, mas nossa prioridade continua sendo a excelência e a estabilidade do algoritmo FSRS e da infraestrutura de nuvem para milhões de estudantes e profissionais em todo o mundo."*
- **`nexomente_v132_880` (`RD post 2`):**  
  > *"Como entusiasta de IA local, adoro o fato de o NexoMente trazer suporte a Ollama, LM Studio e motor embutido, mas o pacote GGUF de ~4,2 GB não vem no instalador e o Web SPA exige BYOK na nuvem, quebrando a promessa de local-first puro."*
- **`nexomente_v132_880` (`RD post 3`):**  
  > *"Comparado ao Obsidian e Notion, o NexoMente peca muito na UX mobile: BottomNav com 6 abas em 9px, Sidebar auto-hide por hover terrível em telas touch e 72 cores hardcoded que quebram o tema claro."*
- **`nexomente_v132_880` (`RD post 4`):**  
  > *"Para concurseiros e estudantes de medicina, a repetição espaçada com FSRS e o Dojo offline com Vosk são um diferencial enorme de encantamento real, mas a ausência de um app mobile nativo (iOS/Android) gera abandono rápido após o D1."*
- **`nexomente_v132_880` (`RD post 5`):**  
  > *"O Notion continua imbatível na casualidade, mas o NexoMente tenta competir com o Vault de notas e TipTap. No entanto, a exportação limitada (vault HTML/SQLite sem export nativo .md/.apkg) trava usuários avançados do RemNote e Logseq."*
- **`nexomente_v132_880` (`RD post 6`):**  
  > *"Usuários de RemNote e Logseq sentem falta de um outliner mais fluido. O NexoMente é promissor com seus wikilinks e KaTeX, mas o pacote de 20 Filósofos escondido no Avançado e strings PT residuais mostram que o produto ainda precisa de polimento para v1.4."*
- **`nexomente_v132_880` (`RD post 11`):**  
  > *"Testar modelos no LM Studio e integrá-los via endpoint local no NexoMente é o sonho dos power users, mas o público geral ainda sofre com a complexidade de configuração de portas e CORS."*

---

## 9. Artefatos Locais da Simulação (Fora do Git do NexoMente)

- **Projeto / Grafo / Simulação / Relatório MiroFish:** `/home/bruno/tools/MiroFish/backend/uploads/` (`proj_c06d4d5d2fcf`, `sim_060c6d1be24c`, `report_0c0302c67e26`).
- **Relatório bruto do `ReportAgent` (chinês):** `/home/bruno/tools/MiroFish/backend/uploads/reports/report_0c0302c67e26/full_report.md`.
- **Dump estruturado da execução:** `/home/bruno/.gemini/antigravity/brain/cd70f7f8-221e-4ad9-a482-984f4faf94c8/scratch/mirofish_nexomente_dump.json`.
