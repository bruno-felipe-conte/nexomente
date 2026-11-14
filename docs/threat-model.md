# Threat Model — Ciclo 5: Code Splitting e Lazy Loading do Vosk

Análise de ameaças STRIDE para o carregamento sob demanda do modelo de voz offline WASM.

## Matriz STRIDE

| Ameaça | Categoria | Risco | Mitigação |
| :--- | :--- | :---: | :--- |
| **Download corrompido ou parcial de `model.zip` (31 MB)** | Tampering / DoS | Médio | Tratamento de erro resiliente em `useVosk.js`: se o download falhar, o status volta para `idle`/`error`, notificando o usuário com toast descritivo sem travar a interface e permitindo retentativa. |
| **Múltiplos cliques no microfone disparando downloads simultâneos** | Denial of Service (DoS) | Médio | Bloqueio do botão com estado `status === 'loading'`, reutilização de `sharedVoskPromise` singleton para impedir chamadas duplicadas a `import('vosk-browser')` e `createModel`. |
| **Injeção de caminho ou modelo não confiável** | Tampering | Baixo | O caminho do modelo acústico é estritamente fixo (`/models/vosk/model.zip`) servido da pasta estática pública local do app, sem aceitar URLs externas dinâmicas de terceiros. |
| **Vazamento de streams de microfone ou AudioContext órfão** | Information Disclosure / DoS | Médio | Cleanup rigoroso em `terminateAudio()` no desmonte do componente e antes de recriar a cadeia de áudio. |
| **Permissão de microfone negada pelo usuário durante o loading** | Denial of Service | Baixo | Captura de `NotAllowedError` e `NotFoundError` com exibição de mensagem clara de autorização de mídia. |
