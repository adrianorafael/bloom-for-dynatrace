# ADR-006 — Orçamento de custo como componente de runtime

**Status:** aceito · 2026-07-29
**Nota:** ADR não previsto no spec. Existe porque a Fase 0 mediu custo real e ele se mostrou
estruturante, não um detalhe de tuning.

## Contexto
A Regra 1.3.5 trata custo como requisito não-funcional. O stakeholder aprovou o teto de **2 GB por
scan**. A Fase 0 mediu que uma única fonte (`dt.davis.problems`) consome **0,67 GB** e que
**filtro e `limit` não reduzem a varredura** — só a janela reduz.

Sem controle em runtime, o custo é uma intenção escrita na doc; um detector novo com janela errada
estoura o orçamento em produção sem aviso.

## Decisão
Um `BudgetTracker` no `ScanContext` acumula `scannedBytes` de toda query:

| Limiar | Ação |
|---|---|
| 80 % (1,6 GB) | alerta no log e no bizevent do scan |
| 100 % (2 GB) | **aborta os detectores restantes**, marca-os `ERROR`, scan termina parcial |

`scannedBytes` é campo **obrigatório** em `DetectorResult`, e `scan.scanned_bytes` foi acrescentado
ao bizevent de scan (DEC-024) — o custo fica auditável por DQL, como o score.

## Por que abortar em vez de só avisar
Um scan que estoura silenciosamente vira custo recorrente invisível. Abortar transforma o problema
em **cegueira declarada**: os detectores cortados viram `ERROR`, a trava anti-cegueira do ADR-004
impede o score de subir, e a UI mostra o estado degradado. O produto fica honesto sobre ter parado
no meio.

## Consequências
- A ordem de execução importa: os **7 detectores de custo zero rodam primeiro**, garantindo que uma
  eventual poda por orçamento atinja só os caros.
- Detector novo sem `scannedBytes` não passa no code review.
- O runbook publica o custo medido por scan (Fase 4).
- Risco aceito: em ambientes muito maiores, 2 GB pode ser apertado. O teto é
  configurável; o comportamento de aborto, não.
