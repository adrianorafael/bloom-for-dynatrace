# ADR-003 — Registro de detectores com fonte heterogênea

**Status:** aceito · 2026-07-29

## Contexto
O spec propõe uma interface única `Detector { id, layer, pillar, window, weight, run(ctx) }`, todos
num array — adicionar detector = adicionar um arquivo. A Fase 0 descobriu que **D09 não usa DQL**:
SLOs não são consultáveis em Grail e vêm de `serviceLevelObjectivesClient` do SDK.

## Decisão
Manter a interface única. **O contrato do detector é `run(ctx) → DetectorResult`, não "executa
DQL".** O `dql-runner` é uma *ferramenta* que o detector pode usar via `ctx`, nunca o caminho
obrigatório.

```ts
interface Detector {
  id: string; layer: Layer; pillar: Pillar;
  window: Duration; weight: number;
  run(ctx: ScanContext): Promise<DetectorResult>;
}
```

D09 chama o SDK dentro do seu `run`, devolve `DetectorResult` igual aos outros, e preenche
`evidenceDql` com a referência textual da chamada (DEC-020).

## Alternativa rejeitada: `Detector` com campo `dql: string`
Tornaria o runner o executor universal e o registry mais declarativo — mas **exclui D09 por
construção** e engessa D03, que precisa de pós-processamento por extração de padrão.

## Consequências
- O registry aceita qualquer fonte: DQL, SDK, ou combinação.
- `scannedBytes` é obrigatório em `DetectorResult`; detector não-DQL reporta `0`.
- `evidenceDql` deixa de ser literalmente DQL em 1 dos 14 — exceção documentada, contrato intacto.
- O array de registro tem **14 entradas**. `D06` não existe como arquivo; o slot fica reservado para
  não renumerar D07–D15 e invalidar fingerprints históricos.
