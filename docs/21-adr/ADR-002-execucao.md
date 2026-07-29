# ADR-002 — Execução: concorrência limitada com fonte compartilhada

**Status:** aceito · 2026-07-29

## Contexto
14 detectores, meta de scan < 45 s p95, teto de custo de 2 GB. A Fase 0 mediu que
`dt.davis.problems` custa **0,67 GB por janela de 7 d** e que **filtro e `limit` não reduzem a
varredura** — só a janela reduz. D01, D02 e D05 consomem essa mesma fonte.

## Decisão
1. **Concorrência limitada a 4**, timeout de **20 s por detector**, **falha isolada** — detector que
   quebra vira `ERROR` e o scan continua.
2. **`SourceCache` memoizado por scan**, com dedup de chamada em voo: chamadas concorrentes à mesma
   fonte compartilham uma única promise.

## Alternativa rejeitada: 14 detectores independentes
É o desenho que o spec sugere e custa **2,01 GB** só em problems — acima do teto de 2 GB **no
caminho feliz**. O produto violaria seu próprio requisito não-funcional antes de qualquer anomalia.

## Alternativa rejeitada: fundir D01/D02/D05 num detector só
Resolveria o custo, mas quebra o registry (ADR-003), o mapa camada/pilar e a granularidade do
`detectorsHealthy/14`. O compartilhamento pertence à **camada de dados**, não à de detecção.

## Consequências
- Custo de problems por scan: **0,67 GB em vez de 2,01 GB** (−67 %).
- Os três detectores continuam independentes: pilares distintos (D01 hygiene, D02/D05 reliability),
  vereditos de saúde distintos, e um pode falhar sem os outros.
- Se a fonte compartilhada falha, os três vão a `ERROR` juntos — corretamente, é a mesma cegueira.
- Teste obrigatório: 3 chamadas concorrentes disparam **1** query.
