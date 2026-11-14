# Meta do Ciclo 5 (PDCA) — Code Splitting e Lazy Loading do Vosk (5.7 MB)

## 1. Problema & Justificativa
O pacote `vosk-browser` (reconhecimento de fala offline baseado em Kaldi WASM) gera um chunk assíncrono de **5.78 MB** minificado e requer um modelo acústico (`public/models/vosk/model.zip`) de **31 MB**.
Atualmente, componentes como `PoemaRecitacao.jsx` utilizam `autoLoad: true`, forçando o download antecipado desses 36.78 MB assim que a tela abre, degradando a largura de banda, a memória heap do navegador e a experiência do usuário em redes móveis ou limitadas.

## 2. Meta Mensurável (SMART)
- **Transferência Inicial de Rede na Rota de Poemas**: Redução de **36.78 MB para 0 MB** ao navegar na tela de poemas e recitação quando o microfone não é acionado.
- **Carregamento 100% Sob Demanda (Just-In-Time)**: O chunk de 5.78 MB e o `model.zip` são baixados **apenas** quando o operador clica no botão do microfone pela primeira vez.
- **Feedback de Carregamento Transparente**: Exibir estado visual claro de *"Preparando modelo de voz..."* com spinner no botão/área de captura de áudio enquanto o Vosk inicializa, desativando cliques repetidos.
- **Tempo de Resposta em Recitações Posteriores**: Cache singleton do modelo em memória mantido (`sharedVoskModel`), com tempo de inicialização em cliques subsequentes < 50ms.
- **Qualidade & Zero Regressões**:
  - `npm run mapa:check` 100% íntegro (63 arquivos, 39 canais IPC).
  - 100% de testes verdes (`npx vitest run`).
  - Linter ESLint sem novos erros (`--max-warnings 999`).
  - Build de produção `npx vite build` concluído com sucesso.
