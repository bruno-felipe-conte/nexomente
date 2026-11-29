# Threat Model — Ciclo 9: Higienização Segura do Repositório

| Ameaça / Risco | Categoria STRIDE | Impacto | Mitigação |
| :--- | :--- | :---: | :--- |
| **Exclusão acidental de modelo de IA/voz ou script de CI** | Denial of Service / Availability | Alto | Whitelist explícita de Zona Protegida verificada antes e depois da exclusão (`gemma-4-E2B-it-GGUF`, `vosk/model.zip`, `verificar-mapa.js`, `ci.yml`). |
| **Quebra silenciosa de testes ou build após remoção** | Integrity / Availability | Médio | Execução obrigatória de `npm run mapa:check`, `eslint`, `vite build` e toda a suíte `vitest run` (455 testes) após a limpeza. |
| **Link de imagem quebrado no `README.md`** | Integrity | Baixo | Migração prévia de `prototypes/preview-all-screens.png` para `docs/assets/preview-all-screens.png` com verificação `test -f`. |
| **Perda irreversível de arquivo histórico** | Repudiation / Availability | Baixo | Todo item rastreado no Git permanece recuperável via tag `e8-fechada` (`git checkout e8-fechada -- <caminho>`); `git push` não é executado automaticamente. |
