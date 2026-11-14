# ADR 0005: Estabilização de Resiliência de Armazenamento e Erradicação de AI Slop

## Status
Proposto (Aguardando Aprovação no /plan)

## Contexto
O aplicativo NexoMente foi submetido a uma auditoria completa combinando testes adversariais, testes ponta-a-ponta, verificação estrita do mapa de conexões e análise determinística do Impeccable (detector de anti-patterns de IA).
Foram detectados:
1. Anti-patterns estéticos de IA (bordas laterais grossas, gradientes roxos sem ligação com os tokens da marca, animações de bounce e fontes duplicadas).
2. Falhas no tratamento de payloads corrompidos de banco de dados SQLite no boot.
3. Desalinhamento na persistência de modos do Copiloto IA e reset do Estúdio de Oratória.

## Opções Consideradas
1. **Opção 1:** Apenas silenciar os testes quebrados ou ignorar os avisos visuais.
   - *Descarte:* Viola diretamente a Constituição de Engenharia e o princípio de código limpo e sem warnings.
2. **Opção 2 (Escolhida):** Padronização integral:
   - Validar bytes mágicos do cabeçalho SQLite na camada de persistência.
   - Harmonizar tokens visuais e remover qualquer tell de "AI slop" via Impeccable.
   - Sincronizar estados de UI com contratos determinísticos testados.

## Decisão
Implementar as correções divididas em 5 tarefas atômicas sequenciais com verificação automatizada contínua por testes e detector estático.

## Consequências
- Aumento da robustez contra dados corrompidos no `localStorage`/`IndexedDB`.
- Interface mais sóbria, elegante e alinhada ao design system do NexoMente.
- Suíte de testes 100% verde com documentação atualizada no `docs/MAPA.md`.
