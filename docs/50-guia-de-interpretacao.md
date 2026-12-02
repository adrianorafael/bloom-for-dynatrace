# BLOOM — Guia de interpretação

Como ler o que o app mostra: o que cada número significa, de onde vem, e o que ele **não** diz.

Escrito a partir do código, não da intenção. Se um limiar aqui divergir da tela, o código é a
verdade e este documento está errado — reporte.

---

## 1. Em 30 segundos

O BLOOM roda **14 detectores** sobre o seu ambiente, cada um devolvendo no máximo **5 itens** — os
piores segundo o critério do próprio detector. Cada item vira um *finding* com uma **penalidade**.
As penalidades somam por pilar, e o **Bloom Score** (0–100) é a média ponderada dos três pilares.

**Score alto é bom.** 100 significa "medi tudo e não achei nada".

O número que mais importa não é o score, é o **delta**: o que mudou desde o scan anterior.

---

## 2. O Bloom Score

```
Bloom = round( 0.50 × Reliability + 0.30 × Efficiency + 0.20 × Hygiene )
```

| Pilar | Peso | Pergunta que responde | Detectores |
|---|---:|---|---|
| **Reliability** | 50 % | O ambiente está entregando o que promete? | D02, D03, D05, D09, D10, D11, D13, D14, D15 |
| **Efficiency** | 30 % | Estou desperdiçando ou saturando recurso? | D04, D12 |
| **Hygiene** | 20 % | O processo está deixando dívida acumular? | D01, D07, D08 |

### Como cada pilar é calculado

```
score_pilar = 100 × exp( − Σ penalidades ÷ (60 × detectores_saudáveis) )
```

A curva é exponencial: os primeiros pontos de penalidade custam caro, os seguintes custam cada vez
menos. Isso é proposital — a diferença entre 0 e 3 problemas críticos importa muito mais que a
diferença entre 40 e 43.

**`K` é por detector.** Um pilar com 9 detectores tem denominador 540; um com 2 tem 120. Sem isso o
pilar com mais sensores pareceria sempre o pior, só por ter mais gente somando penalidade.

**Pilar sem nenhum detector saudável não vira zero — vira `not measured`**, sai da conta, e os pesos
dos outros dois são renormalizados.

### Faixas de leitura

Não há corte oficial; use como referência de conversa:

| Score | Leitura |
|---|---|
| 90–100 | Ambiente limpo. O que existe é pontual |
| 70–89 | Saudável com dívida conhecida |
| 40–69 | Há trabalho real acumulado |
| < 40 | Vários problemas críticos simultâneos |

---

## 3. Como um problema vira pontos perdidos

```
penalidade = S(severidade) × W(detector) × A(idade) × I(impacto)
```

| Fator | Faixa | O que representa |
|---|---|---|
| **S** severidade | `critical` 10 · `high` 6 · `medium` 3 · `low` 1 | Quão grave é |
| **W** peso do detector | 0.7 – 1.5 | Quanto aquele tipo de problema importa (tabela §5) |
| **A** idade | 1.0 – 1.5 | `1 + min(0.5 ; 0.05 × dias)`. Satura aos **10 dias** |
| **I** impacto | 0.5 – 1.5 | Quão intenso dentro do próprio detector |

**Exemplo real.** `sqs-demo` com 681 restarts em 24 h:

```
S = 10   (critical: ≥ 100 restarts)
W = 1.0  (peso do D12)
A = 1.0  (finding novo)
I = 1.47 (681 numa escala que satura em 700)
                                    → penalidade 14.7
```

O fator `A` satura aos 10 dias de propósito: um problem aberto há 30 dias e outro há 10 doem igual.
Acima disso a diferença não muda a prioridade do seu dia.

---

## 4. O delta — o número que importa

Cada finding tem um **fingerprint** estável, que é o mesmo entre scans mesmo quando o valor da
métrica muda. É isso que permite dizer o que mudou.

| Status | Significa | Card no dashboard |
|---|---|---|
| **NEW** | Fingerprint não existia no scan anterior | *New findings* |
| **PERSISTING** | Estava lá antes e continua | *Still open* |
| **RESOLVED** | Estava lá, sumiu, **e o detector rodou com sucesso** | *Bottlenecks removed* |
| **UNKNOWN** | Estava lá, sumiu, **mas o detector ficou cego** | contado à parte |

### A regra que impede o produto de mentir

`RESOLVED` exige as **três** condições ao mesmo tempo: existia antes, o detector rodou OK agora, e o
fingerprint não voltou.

Se o detector ficou cego, o item vira `UNKNOWN`, **não** `RESOLVED`. E o pilar afetado fica travado
no valor do scan anterior: **cegueira nunca faz o score subir**.

Sem essa trava, desligar metade dos detectores daria score 100.

---

## 5. Os 14 detectores

`W` = peso · Top 5 por detector · D06 é lacuna intencional do requisito original (a lista pula do
5 para o 7), por isso são 14 e não 15.

### Reliability

| ID | Detector | Janela | W | Como decide a severidade |
|---|---|---|---:|---|
| **D02** | Alertas repetitivos | 7 d | 1.2 | ≥ 10 reincidências `high` · ≥ 5 `medium` · resto `low` |
| **D03** | Erros recorrentes em logs | 24 h | 1.0 | ≥ 5.000 erros/dia `high` · ≥ 1.000 `medium` · resto `low` |
| **D05** | Problems abertos > 24 h | 7 d | **1.5** | ≥ 7 dias `critical` · ≥ 3 dias `high` · resto `medium` |
| **D09** | SLOs mais afetados | 7 d | **1.5** | Target furado `critical` · ≥ 90 % do budget `high` · resto `medium` |
| **D10** | Views móveis com pior UX | 7 d | 0.8 | ≥ 3× o alvo `critical` · ≥ 2× `high` · resto `medium` |
| **D11** | Conexões de rede degradadas | 24 h | 0.9 | ≥ 25 % `critical` · ≥ 10 % `high` · ≥ 2 % `medium` |
| **D13** | APIs externas mais lentas | 3 h | 1.1 | ≥ 4× o alvo `critical` · ≥ 2× `high` · resto `medium` |
| **D14** | Pior desempenho de banco | 3 h | 1.2 | ≥ 4× o alvo `critical` · ≥ 2× `high` · resto `medium` |
| **D15** | Piores testes sintéticos | 24 h | 1.0 | < 50 % disp. `critical` · < 90 % `high` · < 99 % `medium` |

### Efficiency

| ID | Detector | Janela | W | Como decide a severidade |
|---|---|---|---:|---|
| **D04** | Infra acima de 90 % | 24 h | 1.2 | ≥ 99 % `critical` · ≥ 95 % `high` · resto `medium` |
| **D12** | Pods com mais restarts | 24 h | 1.0 | ≥ 100 restarts `critical` · ≥ 50 `high` · ≥ 10 `medium` |

### Hygiene

| ID | Detector | Janela | W | Como decide a severidade |
|---|---|---|---:|---|
| **D01** | Fadiga de alertas | 7 d | 0.8 | ≥ 200 disparos `high` · ≥ 50 `medium` · resto `low` |
| **D07** | Vulns críticas abertas > 7 d | 6 h¹ | 1.4 | CVSS ≥ 9 `critical` · resto `high` |
| **D08** | Workflows que mais falham | 7 d | 0.7 | ≥ 50 % de falha `high` · ≥ 20 % `medium` · resto `low` |

¹ A janela de 6 h é de *leitura*, não do critério. O estado de cada vulnerabilidade é re-reportado a
cada ~6 h, então 6 h basta para ter o retrato atual. O critério "aberta há mais de 7 dias" usa a data
de primeira detecção.

---

## 6. Limiares e alvos usados

O que conta como "ruim" em cada detector:

| Detector | Alvo / limiar | Escala do fator `I` (0.5 → 1.5) |
|---|---|---|
| D01 | ≥ 5 disparos para entrar na lista | 1 → 20 entidades distintas |
| D02 | ≥ 2 ocorrências, com pelo menos 1 hoje | 2 → 10 reincidências |
| D03 | — (ranqueia por volume) | 100 → 10.000 erros/dia |
| D04 | **90 %** de uso | 90 % → 100 % |
| D05 | **24 h** aberto | 1 → 10 dias |
| D07 | **7 dias** desde a detecção | CVSS 7.0 → 10.0 |
| D08 | ≥ 10 execuções e ≥ 1 falha | 5 % → 50 % de falha |
| D09 | 50 % do error budget consumido | 50 % → 100 % consumido |
| D10 | **2.500 ms** no p75 | 1× → 4× o alvo |
| D11 | 1 % de erro DNS ou 0,1 % de pacotes | 1 % → 30 % (DNS) |
| D12 | ≥ 10 restarts em 24 h | 5 → 700 restarts |
| D13 | **500 ms** no p95 | 1× → 4× o alvo |
| D14 | **50 ms** no p95 | 1× → 4× o alvo |
| D15 | 99,5 % de disponibilidade | 1 → 20 pontos abaixo |

---

## 7. O que o produto declara que **não** sabe

Três casos em que o BLOOM avisa em vez de fingir precisão.

### Proxies
- **D11** não mede retransmissão TCP — essa métrica não existe no ambiente. Usa **erros de DNS** e
  pacotes descartados/com erro. Correlaciona com degradação de rede, não é medida direta dela.
- **D15** mede jornada **sintética**, de robô, a partir de locais fixos. Diz se a página responde
  dentro do SLA, não a experiência de usuário real.

### Amostragem
- **D03**, **D13** e **D14** leem uma amostra de 1 em 100 e extrapolam. Os números aparecem como
  estimativa (`~3.100 errors`), não contagem exata. É a troca para manter o custo sob controle.

### Amostra pequena
- **D10** exige **30 amostras** na janela. Abaixo disso a severidade é rebaixada um nível e o fator
  `I` é fixado em 0.5, porque percentil sobre poucos eventos é ruído. O finding diz isso na descrição.

---

## 8. Lendo as telas (a partir da 0.5.1)

**Hoje** responde "o que priorizar e quanto confiar", de cima para baixo:

| Bloco | O que mostra |
|---|---|
| **Avisos** | Detectores que não mediram, linha de base, dados com mais de 24 h, análise que falhou |
| **Bloom Score** | Gauge 0–100, variação desde a última análise e uma barra por pilar. Pilar sem dados aparece como **Sem medição**, nunca 0 |
| **Desde o último scan** | Novos · Resolvidos · Persistentes · **Sem medição** |
| **Prioridades** | Achados abertos ordenados pela penalidade. Selecionar um achado abre o painel com a evidência, a DQL e o link para o app nativo |
| **Onde dói** | Participação de cada camada na penalidade **total**, com link para a tela da camada |
| **Cobertura** | Estado de cada detector: Mediu · Parcial · Sem dados · Falhou |

A **tela da camada** lista os detectores da camada (`D08 · Eventos de sistema`), cada um com seu estado de medição, e os achados da camada.

**"Sem medição" e "mediu e não achou nada" são coisas opostas.** A interface sempre diz qual das duas em texto, não só por cor ou borda.

---

## 9. Persistência e histórico

O estado é gravado no **app state** do Dynatrace, o mesmo mecanismo do app Command Center:

- `bloom.lastScan` — último scan completo, base da comparação
- `bloom.scoreHistory` — série do score, até 500 scans

A gravação em Grail como bizevents é **tentada a cada scan** e é opcional: se a permissão
`storage:events:write` for concedida, o arquivamento auditável por DQL passa a funcionar sozinho.
O rodapé mostra `saved to app state` ou `app state + Grail`.

Limitação do histórico atual: **não é consultável por DQL** e some se o app state for limpo.

---

## 10. Limitações conhecidas do modelo

**A soma não distingue distribuição.** 20 findings `low` e 1 `critical` que somem a mesma penalidade
produzem o mesmo score. O score mede carga agregada; a **lista** é que mede prioridade — e ela ordena
por penalidade individual, então o crítico aparece no topo.

**Top 5 por detector, não lista completa.** Se um detector tem 40 workloads com restart, você vê os
5 piores. O BLOOM prioriza, não inventaria.

**O score não é comparável entre ambientes.** Os pesos e limiares foram calibrados contra um ambiente real. Em outro ambiente, os mesmos limiares podem ser frouxos ou apertados demais.

**Comparar scores através de uma mudança de calibração não significa nada.** Se os pesos ou limiares
mudarem, o primeiro delta depois disso é ruído — ignore e compare do próximo em diante.

---

## 11. Custo

Cada scan declara quanto varreu, e o rodapé mostra o total. Teto: **2 GB por scan**; acima disso o
BLOOM interrompe os detectores restantes e os marca como cegos, em vez de gastar em silêncio.

| Classe | Detectores | Custo |
|---|---|---|
| Grátis | D04, D08, D09, D11, D12, D15 | 0 GB — métricas e eventos de sistema |
| Amostrado | D03, D13, D14, D10 | ~0,02 GB cada |
| Caro | D01, D02, D05 | 0,62 GB — **uma query compartilhada pelos três** |
| Médio | D07 | ~0,12 GB |

Scan típico medido: **~0,79 GB em 1,8 s**.
