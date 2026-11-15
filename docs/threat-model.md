# Threat Model — Ciclo 6: Fontes Locais com `font-display: swap`

Análise de ameaças STRIDE para a substituição de fontes remotas por arquivos locais WOFF2.

## Matriz STRIDE

| Ameaça | Categoria | Risco | Mitigação |
| :--- | :--- | :---: | :--- |
| **Injeção de fontes maliciosas ou corrompidas** | Tampering | Baixo | Arquivos WOFF2 são baixados exclusivamente das fontes oficiais do Google Fonts via hashes verificados e armazenados como ativos estáticos imutáveis na pasta `public/fonts/`. |
| **Vazamento de privacidade de IP / Operador via Google Fonts** | Information Disclosure | Médio | **Eliminada**: Ao servir as fontes localmente a partir de `public/fonts/`, nenhuma requisição ou telemetria é enviada para os servidores da Alphabet/Google durante a inicialização do app. |
| **Bloqueio de renderização em redes offline / restritivas (DoS)** | Denial of Service | Médio | **Eliminada**: Fontes locais são resolvidas imediatamente no filesystem local ou no servidor web estático do bundle, eliminando falhas de conexão. |
| **Deslocamento cumulativo de layout (CLS) durante o swap** | Visual Degradation | Baixo | Utilização de famílias de fallback métrico-compatíveis (`system-ui`, `Georgia`, `monospace`) com `font-display: swap`. |
| **Violação de Content-Security-Policy (CSP)** | Security Bypass | Baixo | A diretiva `font-src 'self' data:` e `style-src 'self' 'unsafe-inline'` é suficiente; referências a `fonts.gstatic.com` são removidas da CSP. |
