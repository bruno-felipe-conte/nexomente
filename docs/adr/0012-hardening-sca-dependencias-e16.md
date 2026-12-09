# ADR-0012: Hardening SCA Não-Breaking & Gate de Auditoria no CI (`E16` / `BUR-25`)

- **Data:** 2026-12-08
- **Status:** Aceita
- **Etapa:** `E16` (`BUR-25`)

## Contexto
No pré-voo da release `v1.1.0`, `npm audit --omit=dev` identificou **16 vulnerabilidades** em dependências de produção (`2` low, `3` moderate, `7` high, `4` critical), registradas em `docs/05-buracos.md` como **`BUR-25`**.

Ao testar `npm audit fix --omit=dev --dry-run`, o `npm` falhou com `ERESOLVE` porque `@tiptap/extension-mathematics@3.22.4` declara `peerDependencies: { "@tiptap/core": "3.22.4" }`, enquanto o editor principal do NexoMente opera na linha `@tiptap/core@^2.2.0` (`2.27.2`). Além disso, `katex@0.19.1` exigiria `--force` (breaking change incompatível com `^0.16.4`), e `vosk-browser@0.0.8` depende de `uuid@9.0.0` sem patch upstream disponível.

## Decisão
1. **Aplicar correções exclusivamente não-breaking** via `npm audit fix --omit=dev --legacy-peer-deps` (sem `--force`), atualizando o `package-lock.json` para versões corrigidas dentro das faixas compatíveis e removendo resíduos órfãos da árvore.
2. **Preservar compatibilidade de runtime**: não forçar upgrade major de `katex` (`0.19.1`) nem migração abrupta de `@tiptap/*` para v3 nesta etapa de hardening.
3. **Instalar gate SCA contínuo no CI** (`.github/workflows/ci.yml`) executando `npm audit --omit=dev` com `--audit-level` calibrado exatamente para o patamar livre de bloqueios upstream.
4. **Registrar eventuais riscos residuais sem patch não-breaking** como `BUR-26` em `docs/05-buracos.md`, com controles compensatórios documentados em `docs/threat-model.md`.

## Consequências
- **Positivas:** Elimina vulnerabilidades críticas e altas corrigíveis em runtime (`dompurify`, `prosemirror-view`, `@tiptap/core`, `markdown-it`, `linkify-it`, `cross-spawn`, `ws`, `nanoid`, `node-llama-cpp`/`@simple-git/argv-parser`, `tar`) mantendo 100% da compatibilidade funcional e do orçamento de bundle (`< 600 kB`).
- **Negativas / Trade-off:** `katex` (se permanecer sinalizado na faixa `0.16.x`) e `vosk-browser → uuid` ficam dependentes de futura etapa dedicada (`BUR-26`) quando houver upgrade coordenado do TipTap v3 / substituto do `vosk-browser`.
