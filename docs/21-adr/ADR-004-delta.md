# ADR-004 — Algoritmo de delta e o tratamento da cegueira

**Status:** aceito · 2026-07-29

## Contexto
O valor do produto é a comparação entre scans. Ela depende de fingerprint estável e de uma regra
correta para quando um detector para de enxergar.

## Decisão

### Comparação
```
para cada fingerprint do snapshot ATUAL:
  existia antes?  →  PERSISTING, herda firstSeen        (alimenta o fator A)
  não existia     →  NEW, firstSeen = now

para cada fingerprint do snapshot ANTERIOR ausente do atual:
  detector rodou OK agora?  →  RESOLVED
  detector cego agora?      →  UNKNOWN                  ⬅ nunca RESOLVED
```

`RESOLVED` exige **três** condições simultâneas: existia antes, o detector rodou com sucesso agora,
e o fingerprint não voltou. Faltando qualquer uma, não é resolvido.

### Cegueira
Detector em `NO_DATA` / `PARTIAL` / `ERROR`:
1. Fingerprints anteriores viram **`UNKNOWN`**
2. O pilar usa `K_eff = K × (saudáveis/total)`
3. **Trava:** o score do pilar não pode superar o do scan anterior

## Por que a trava, se já normalizamos K
Descoberto ao montar a tabela-verdade: a normalização de `K` **sozinha não resolve**. Quando o
detector cego era o único com findings, `Σ penalty = 0` e `exp(0) = 1` devolve **100 qualquer que
seja `K`**. O produto declararia ambiente perfeito por ter parado de olhar — exatamente o que a
Regra 1.3.2 proíbe.

A trava é o que torna o critério S-08 testável. É o cenário 5 da tabela-verdade.

## Consequências
- Cegueira **congela** o pilar; nunca o promove.
- Invariante testável: `resolved + persisting + unknown` = total do snapshot anterior.
- `UNKNOWN` precisou entrar no enum `FindingStatus` (DEC-021) — sem ele a regra é inexprimível.
- Pilar totalmente cego vira `null` e os pesos do Bloom Score são renormalizados (DEC-026).
- Primeiro scan: `scoreDelta = null`, não `+0`.
