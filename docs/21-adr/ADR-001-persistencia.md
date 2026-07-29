# ADR-001 — Persistência: bizevents como system of record, app state como cache

**Status:** aceito · 2026-07-29

## Contexto
O BLOOM precisa comparar cada scan com o anterior e mostrar evolução histórica. Duas opções de
armazenamento existem no AppEngine, com limites diferentes.

## Decisão
**Bizevents no Grail são o system of record. App state é cache/ponteiro.**

- 1 `bloom.scan.completed` + N `bloom.finding.state` por scan, schema plano
- App state (`bloom.lastScan`): `scanId`, timestamp, scores, contadores e **top 20 findings**

## Por que não só app state
- **10 MB por chave, 50 MB por app.** 14 detectores × top 5 = ~70 findings/scan. Cabe hoje, mas não
  guarda série histórica — o app state é um valor, não um log.
- Sem consultabilidade: o usuário não pode auditar o número com DQL, o que mata o critério S-08
  ("defender o número").

## Por que não só bizevents
- Cold start: o dashboard esperaria uma DQL para pintar. O critério S-02 exige **< 1 s**.
- A leitura de 30 d custa varredura a cada abertura do app, sem necessidade.

## Consequências
- Dashboard abre instantâneo pelo cache e declara "Updated X ago" — honestidade sobre frescura.
- **Retenção do bucket `default_bizevents` é 45 d** (medido). O histórico morre aos 45 dias; a tela
  de histórico declara o horizonte, e o runbook registra.
- App state pode ficar dessincronizado: o Grail vence sempre, e `get-last-scan` tem fallback.
- Objetos aninhados viram string no Grail — `smartscape.affected_entities` é achatado na ingestão.
