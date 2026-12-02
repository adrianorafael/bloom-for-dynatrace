# 20 — Arquitetura

**Base:** Gate 0 e Gate 1 aprovados. Stack fixa pelo spec §1.7.
**ADRs:** `docs/21-adr/ADR-001..005`.

---

## 1. Stack

```bash
npx dt-app@latest create --environment-url https://YOUR-ENVIRONMENT.apps.dynatrace.com
```

| Camada | Pacote |
|---|---|
| UI | React + `@dynatrace/strato-components` + `@dynatrace/strato-components-preview` |
| Query DQL | `@dynatrace-sdk/client-query`, `useDql` de `@dynatrace-sdk/react-hooks` |
| Estado do app | `@dynatrace-sdk/client-state` (`stateClient`) — 10 MB/chave, 50 MB/app |
| Ingest | `businessEventsClient.ingest` de `@dynatrace-sdk/client-classic-environment-v2` |
| **SLO (D09)** | **`@dynatrace-sdk/client-service-level-objectives`** — fora do Grail |
| Orquestração | App function (`dt-app generate function`), **não no browser** |

Node 24+. Config em `app.config.json` com `app.id`, `app.name`, `version`, `scopes`.

---

## 2. Estrutura

```
app.config.json
ui/app/
  pages/          Dashboard.tsx · History.tsx
  components/     ScoreGauge · LayerView · OpportunityList · FindingDrawer · BloomLoader
  theme/          bloom-tokens.ts · useBloomTheme.ts
api/
  run-scan.ts               orquestrador
  get-last-scan.ts          leitura rápida (app state → Grail)
  detectors/                D01..D15 (sem D06)
  core/
    registry.ts             array único de detectores
    source-cache.ts         ⬅ fetch compartilhado por scan
    budget.ts               ⬅ teto de 2 GB
    fingerprint.ts
    delta.ts
    scoring.ts
    dql-runner.ts
    persistence.ts
docs/  tests/
```

Dois módulos não previstos no spec — `source-cache.ts` e `budget.ts` — existem por causa de fatos
medidos na Fase 0. Justificados em ADR-002 e ADR-006.

---

## 3. Fluxo do scan

```
run-scan (app function)
  │
  ├─ 1. carrega snapshot anterior      persistence.readLastScan()
  │                                    app state → fallback Grail
  ├─ 2. cria ScanContext               { scanId, now, sources, budget }
  │
  ├─ 3. executa 14 detectores          concorrência 4 · timeout 20 s cada
  │      │                             falha isolada não derruba o scan
  │      └─ ctx.sources.davisProblems7d()   ← D01, D02, D05 compartilham
  │
  ├─ 4. delta por fingerprint          NEW · PERSISTING · RESOLVED · UNKNOWN
  ├─ 5. score                          penalidade → pilar → Bloom
  ├─ 6. persiste                       1 bizevent de scan + N de finding
  └─ 7. atualiza app state             ponteiro + resumo compacto
```

### Tipos centrais

```ts
interface ScanContext {
  scanId: string;
  now: Date;
  sources: SourceCache;      // memoizado por scan
  budget: BudgetTracker;     // aborta acima de 2 GB
}

interface Detector {
  id: string;
  layer: Layer;
  pillar: Pillar;
  window: Duration;
  weight: number;            // W de 12-scoring §2
  run(ctx: ScanContext): Promise<DetectorResult>;
}
```

Adicionar detector = adicionar um arquivo e uma linha no `registry.ts`. Nada mais.

---

## 4. O `SourceCache` — a peça que o spec não previu

Fato medido: `dt.davis.problems` custa **0,67 GB por janela de 7 d**, e filtro e `limit` **não
reduzem a varredura**. D01, D02 e D05 usam a mesma fonte.

```ts
// memoização com dedup de chamada em voo:
// as 3 chamadas concorrentes compartilham UMA promise
sources.davisProblems7d()   →  0,67 GB uma vez, não 3 ×
```

Sem isso: **2,01 GB por scan**, acima do teto de 2 GB — o produto estouraria o orçamento no próprio
caminho feliz. Com isso: **0,67 GB**. Detalhe em ADR-002.

---

## 5. Orçamento de custo

`BudgetTracker` acumula `scannedBytes` de cada query e:

- **> 1,6 GB (80 %)** → alerta no log e no bizevent
- **> 2 GB** → aborta os detectores restantes, marca-os `ERROR`, o scan termina com resultado parcial

Um scan que estoura é **um scan degradado com cegueira declarada**, não um scan falho. A trava
anti-cegueira do `12-scoring.md` §4 já garante que isso não infle o score.

---

## 6. Classes de custo (da Fase 0)

| Classe | Fontes | Detectores |
|---|---|---|
| 🟢 0 GB | métricas, `dt.system.events`, SDK de SLO | D04, D08, D09, D10, D11, D12, D15 |
| 🟡 amostrado | `logs`, `spans` | D03, D13, D14 |
| 🔴 0,67 GB / 7 d | `dt.davis.problems` | D01, D02, D05 (compartilhado) |

**7 dos 14 detectores custam zero.** Isso reordena os vertical slices da Fase 3: começar pelos
gratuitos valida o ciclo completo sem consumir orçamento.

### Ordem de slices revisada

O spec sugeria `D02, D05, D01, D04, D03, D12, …`. Ordem revisada, por custo e solidez:

**Slice 0** — esqueleto ponta a ponta com **D12** (dados reais, custo 0, mapeamento trivial).
**Depois:** D04 → D15 → D08 → D11 → D10 → D09 *(gratuitos)* → D05 → D02 → D01 *(compartilham a fonte
cara; entram juntos)* → D07 → D03 → D13 → D14 *(os que faltam medir custo)*.

---

## 7. Leitura rápida (UC-01, critério S-02)

```
Dashboard monta
  └─ get-last-scan
       ├─ app state (chave bloom.lastScan)   →  < 1 s, pinta imediatamente
       └─ se ausente/corrompido → Grail       →  fallback, mostra bulb respirando
```

App state guarda **ponteiro + resumo compacto**: `scanId`, timestamp, scores, contadores, e os
**top 20 findings**. Nunca a lista completa — o limite é 10 MB/chave e o Grail é a verdade
(ADR-001).

---

## 8. Tema

Tokens BLOOM como CSS custom properties num escopo do app, **sincronizados** com o tema do Strato,
nunca sobrescrevendo tokens do Strato. O chrome continua sendo do Dynatrace (Regra 1.3.6).
Detalhe em ADR-005.

---

## 9. Segurança e escopos

Read-only por padrão. Único write: os bizevents do próprio BLOOM e o app state.

```
storage:events:read        storage:logs:read          storage:metrics:read
storage:entities:read      storage:bizevents:read     storage:events:write
storage:buckets:read       storage:security.events:read
storage:spans:read         storage:system:read
slo:slos:read                                          ← D09
state:app-states:read      state:app-states:write
app-engine:apps:run        app-engine:functions:run
```

`davis-copilot:nl2dql:execute` **fora** — nenhum detector usa CoPilot em runtime.

---

## 10. Testes (antecipa a Fase 4)

| Alvo | Tipo |
|---|---|
| Os 10 cenários de `12-scoring.md` §8 | unitário |
| Estabilidade de fingerprint — 2 scans, 0 `NEW` | integração |
| Invariante do delta — `resolved + persisting + unknown` = total anterior | unitário |
| **Limiar de `duration`** — valor acima e abaixo, classificação vira | unitário ⬅ DEC-018 |
| `SourceCache` chamado 3× dispara 1 query | unitário |
| `BudgetTracker` aborta acima de 2 GB | unitário |
| Scan completo < 45 s p95 | integração |
