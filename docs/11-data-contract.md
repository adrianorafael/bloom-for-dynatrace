# 11 — Contrato de dados

**Este documento é o centro do sistema.** O tipo `Finding` está **congelado**: mudá-lo depois da
Fase 1 invalida fingerprints históricos e quebra a comparação entre scans.

---

## 1. Tipos

```ts
type Severity       = 'critical' | 'high' | 'medium' | 'low';
type FindingStatus  = 'NEW' | 'PERSISTING' | 'RESOLVED' | 'UNKNOWN';
type DetectorHealth = 'OK' | 'NO_DATA' | 'PARTIAL' | 'ERROR';
type Pillar         = 'reliability' | 'efficiency' | 'hygiene';
type Layer          = 'User Experience' | 'Applications' | 'Data' | 'Network' | 'Infrastructure';

interface Finding {
  fingerprint: string;      // sha256 — ver §2
  detectorId: string;       // 'D04'
  layer: Layer;
  pillar: Pillar;
  severity: Severity;
  title: string;            // "orders-db p95 em 1.840 ms"
  entity: { id: string; name: string; type: string };
  metric: { value: number; unit: string; threshold?: number };
  impact: string;           // efeito quantificado, uma frase
  evidenceDql: string;      // DQL que reproduz o finding — exceção em §6
  deeplink: string;
  firstSeen: string;        // ISO — herdado do snapshot anterior se PERSISTING
  lastSeen: string;
  ageHours: number;
  status: FindingStatus;
  penalty: number;          // ver 12-scoring
}

interface DetectorResult {
  detectorId: string;
  health: DetectorHealth;
  findings: Finding[];
  error?: string;
  scannedBytes: number;     // custo medido, obrigatório
  durationMs: number;
}
```

> `FindingStatus` inclui **`UNKNOWN`**, que não estava no enum do spec. É exigido pelo Anexo C
> regra 3: fingerprint cujo detector ficou cego não pode virar `RESOLVED`. Sem esse valor, a regra
> é inexprimível.

---

## 2. Regra do fingerprint

```
fingerprint = sha256( len:detectorId | len:entity.id | len:discriminator )
```

> ⚠️ **Desvio deliberado do spec, aplicado no Slice 0.** A fórmula original do §1.6 é
> `sha256(detectorId + '|' + entity.id + '|' + discriminator)` — **ambígua**:
> `('D01', 'a|b', 'c')` e `('D01', 'a', 'b|c')` geram a mesma string e o mesmo hash, fundindo dois
> findings distintos em um. Não é hipotético: o discriminator do D03 é um padrão de log extraído,
> que pode conter `|` livremente.
> Prefixar cada componente com seu comprimento torna a codificação injetiva para qualquer conteúdo.
> Corrigido **antes** do primeiro scan em produção — depois, mudar isto invalidaria todo o histórico.
> Coberto por teste (`fingerprint.test.ts` → "não colide por concatenação ambígua").

**Proibido no fingerprint:** timestamp, valor de métrica, contagem, severidade, idade. Qualquer um
deles faz todo item virar `NEW` a cada scan e mata a comparação.

### Discriminator por detector

| ID | `entity.id` | `discriminator` | Por quê |
|---|---|---|---|
| **D01** | `ALERT_PATTERN-<sha1(event.name)>` | `event.name` | A entidade flagrada é o *padrão de alerta*, não um host. Nome estável entre scans |
| **D02** | entidade afetada (`smartscape.affected_entity.ids[0]`) | `event.name` | ⚠️ **Não usar `event.id`.** Cada reincidência gera `event.id` novo — usar isso faria todo item nascer `NEW`, que é exatamente o que D02 tenta detectar |
| **D03** | serviço/origem do log | `pattern_id` (hash do padrão normalizado) | Mensagem crua tem timestamp e id embutidos. Só o padrão é estável |
| **D04** | `HOST-xxxx` | `metric.key` (+ `device` para disco) | Um host pode violar CPU e disco ao mesmo tempo — são dois findings |
| **D05** | entidade afetada | `event.id` | Confirmado estável na tenant (sufixo `V2`), 1 registro por problem |
| **D07** | `affected_entity.id` | `vulnerability.id` | Mesma CVE em 2 entidades = 2 findings. Confirmado pelo `dedup {vulnerability.display_id, affected_entity.id}` |
| **D08** | id do workflow | `'failure_rate'` | Um finding por workflow |
| **D09** | id do SLO | `'error_budget'` | Um finding por SLO |
| **D10** | `frontend.name` + `view.name` | `'view_duration'` | View é a entidade; a métrica é a duração |
| **D11** | `HOST-xxxx` | `metric.key` + `nic` | Uma NIC por finding |
| **D12** | `k8s.cluster.name/k8s.workload.name` | `'container_restarts'` | Workload é a entidade |
| **D13** | destino externo (host:port) | `'external_latency'` | Um finding por destino |
| **D14** | serviço de banco | `'db_latency'` | Um finding por serviço |
| **D15** | `SYNTHETIC_TEST-xxxx` | `'availability'` ou `'duration'` | Dois findings possíveis por teste |

**Teste obrigatório (S-06):** rodar dois scans consecutivos sem mudança de ambiente. Todo finding
do segundo scan deve vir `PERSISTING`. Qualquer `NEW` é bug de fingerprint.

---

## 3. Janelas temporais

Da descoberta, não do palpite. Retenções que limitam: **spans 10 d**, **bizevents 45 d**.

| ID | Janela | Custo estimado | Nota |
|---|---|---|---|
| D01 | 7 d | compartilhado¹ | |
| D02 | 1 d comparado a 7 d | compartilhado¹ | Usa a mesma janela de 7 d, particiona no cliente |
| D03 | 7 d | a medir | Janela cheia sem amostragem — o mais caro depois de problems |
| D04 | 24 h | ~0 GB | Métrica |
| D05 | 7 d | compartilhado¹ | |
| D07 | atual (snapshot) | a medir | `dedup` pelo mais recente |
| D08 | 7 d | **0 GB** | `dt.system.events` não consome orçamento |
| D09 | 7 d | 0 GB Grail | SDK |
| D10 | 7 d | ~0 GB | ⚠️ Anexo B pedia 24 h; **7 d é necessário** — em 24 h a amostra fica abaixo do mínimo de 30 |
| D11 | 24 h | ~0 GB | Métrica |
| D12 | 24 h | ~0 GB | Métrica |
| D13 | 1 d | a medir | Retenção 10 d limita |
| D14 | 1 d | a medir | Retenção 10 d limita |
| D15 | 24 h | ~0 GB | Métrica |

¹ **Uma única query de `dt.davis.problems` de 7 d serve D01, D02 e D05** — 0,67 GB no total, não
3 × 0,67 GB. O orquestrador busca uma vez e passa o resultado aos três (DEC-009).

**Teto por scan: 2 GB.** Estouro é erro, não aviso.

---

## 4. Política de `NO_DATA`

A regra que impede o produto de mentir.

| Situação | `health` | Findings anteriores viram | Efeito no score |
|---|---|---|---|
| Detector rodou, achou coisas | `OK` | comparação normal | penalidades contam |
| Detector rodou, achou nada | `OK` | `RESOLVED` | melhora legítima |
| Detector sem fonte de dado | `NO_DATA` | **`UNKNOWN`** | **excluído do denominador** |
| Detector com dado parcial | `PARTIAL` | `UNKNOWN` | excluído do denominador |
| Detector estourou / erro | `ERROR` | **`UNKNOWN`** | **excluído do denominador** |

**A distinção que importa:** `OK` com zero findings significa *"medi e está limpo"* → o score sobe.
`NO_DATA` significa *"não medi"* → o score **não** sobe. Um detector cego nunca gera crédito.

Consequências obrigatórias:
1. Fingerprints do snapshot anterior cujo detector agora está cego viram `UNKNOWN`, **nunca**
   `RESOLVED`.
2. O pilar é recalculado excluindo o detector — normalização em `12-scoring.md` §4.
3. A UI declara quantos e quais detectores estão cegos, e o efeito no score.

---

## 5. Schema dos bizevents

Objetos JSON aninhados **viram string no Grail**. Schema plano, obrigatoriamente. Isso afeta
`smartscape.affected_entities`, que vem como array de objetos e precisa ser achatado.

### `bloom.scan.completed` — 1 por scan
```
event.type = "bloom.scan.completed" · event.provider = "bloom.app"
scan.id (uuid) · scan.trigger (manual|scheduled) · scan.duration_ms · scan.previous_id
environment.id · app.version
score.total · score.reliability · score.efficiency · score.hygiene · score.delta
findings.total · findings.new · findings.resolved · findings.persisting · findings.unknown
detectors.total · detectors.ok · detectors.no_data · detectors.error
scan.scanned_bytes                                    ← acrescentado: exigido pela Regra 1.3.5
```

### `bloom.finding.state` — 1 por finding
```
event.type = "bloom.finding.state" · event.provider = "bloom.app"
scan.id
finding.fingerprint · finding.detector_id · finding.layer · finding.pillar
finding.severity · finding.status · finding.title
finding.entity_id · finding.entity_name · finding.entity_type
finding.metric_value · finding.metric_unit · finding.threshold
finding.first_seen · finding.last_seen · finding.age_hours
finding.penalty · finding.impact
```

### Leitura do último snapshot
```dql
fetch bizevents, from: now() - 30d
| filter event.type == "bloom.scan.completed" and event.provider == "bloom.app"
| sort timestamp desc
| limit 1
```
Depois, os findings por `scan.id`. Retenção real do bucket: **45 d** — a janela de 30 d cabe, com
15 d de folga. Acima de 45 d o histórico se perde: declarar no runbook e na tela de histórico.

---

## 6. Duas exceções assumidas

### 6.1 `evidenceDql` do D09 não é DQL
SLO não é consultável em Grail. D09 preenche `evidenceDql` com a referência da chamada de SDK:

```
serviceLevelObjectivesClient.getSlos({ pageSize: 100, timeFrame: 'GTF' })
```

O campo mantém seu propósito — reproduzir o finding — apenas não é DQL neste detector. **O contrato
não muda** (DEC-020). O registry precisa aceitar detector cuja fonte não é DQL (ADR-003).

### 6.2 `duration` nunca vira `double` para comparar
Verificado na tenant: `duration / número` devolve `duration`, e comparar com número cru **falha em
silêncio** — `p75 = 7.394 ms` foi classificado como `"good"` contra um limiar de 5 s.

```
❌ if(p75 / 1000000 > 5000, ...)     → "good"   (errado)
✅ if(p75 > 5s, ...)                 → "poor"   (correto)
✅ if(p75 > duration(5, unit:"s"), ...) → "poor"
```

**Regra:** todo limiar de tempo é literal de duração (`5s`, `250ms`). A conversão para escalar
acontece **só na serialização** do bizevent — `finding.metric_value` + `finding.metric_unit` —
nunca no caminho de decisão. Teste unitário obrigatório: um valor acima e um abaixo do limiar,
verificando que a classificação vira (DEC-018).

---

## 7. Mapa detector → camada → pilar

| ID | Detector | Camada | Pilar |
|---|---|---|---|
| D01 | Fadiga de alertas | Applications | hygiene |
| D02 | Alertas repetitivos | Applications | reliability |
| D03 | Erros recorrentes em logs | Applications | reliability |
| D04 | Consumo de infra > 90 % | Infrastructure | efficiency |
| D05 | Problems abertos > 24 h | Applications | reliability |
| D07 | Vulns críticas > 7 d | Applications | hygiene |
| D08 | Workflows que mais falham | Applications | hygiene |
| D09 | SLOs mais afetados | Applications | reliability |
| D10 | Views móveis com pior UX | User Experience | reliability |
| D11 | Conexões de rede degradadas | Network | reliability |
| D12 | Pods com mais restarts | Infrastructure | efficiency |
| D13 | APIs externas mais lentas | Applications | reliability |
| D14 | Pior desempenho de banco | Data | reliability |
| D15 | Piores testes sintéticos | User Experience | reliability |

**Distribuição:** reliability 9 · hygiene 3 · efficiency 2. Assimetria tratada em
`12-scoring.md` §6.

**Cobertura por camada:** Applications 7 · Infrastructure 2 · User Experience 2 · Network 1 ·
**Data 1**. A camada `Data` depende de um único detector `PARTIAL` (D14) — se ele cair, a camada
fica cega inteira. Registrado como risco.
