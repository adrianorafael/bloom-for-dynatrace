# 12 — Modelo de score

Determinístico, monotônico, reprodutível. **Nada de LLM decidindo número.** Todo ponto perdido
rastreia até um finding, que rastreia até uma DQL executável.

---

## 1. Penalidade por finding

```
penalty = S(severity) × W(detector) × A(idade) × I(impacto)

S:  critical = 10 · high = 6 · medium = 3 · low = 1
W:  peso do detector, 0.5–1.5 (tabela §2)
A:  1 + min(0.5, 0.05 × dias_aberto)        // teto em 1.5 aos 10 dias
I:  0.5–1.5, normalizado pela métrica do detector (tabela §3)
```

O fator `A` satura aos **10 dias** (`0.05 × 10 = 0.5`). Um problem aberto há 30 dias e outro há 10
doem igual. É intencional: acima de 10 dias a diferença já não muda a prioridade do dia.

---

## 2. Pesos por detector (`W`)

Calibrados na Fase 1 conforme o spec. Critério: **quanto o finding representa dano direto** ao
usuário final, contra ser sinal indireto ou meta-sinal.

| ID | Detector | Pilar | `W` | Justificativa |
|---|---|---|---:|---|
| D05 | Problems abertos > 24 h | reliability | **1.5** | Dano confirmado pelo Davis, ainda aberto. O sinal mais direto que existe |
| D09 | SLOs mais afetados | reliability | **1.5** | Compromisso explícito sendo queimado |
| D07 | Vulns críticas > 7 d | hygiene | **1.4** | Risco material e negligência mensurável (> 7 d sem ação) |
| D02 | Alertas repetitivos | reliability | **1.2** | Falha recorrente = causa raiz não tratada |
| D04 | Infra > 90 % | efficiency | **1.2** | Saturação com risco de queda iminente |
| D14 | Desempenho de banco | reliability | **1.2** | Latência de banco propaga para tudo acima |
| D13 | APIs externas lentas | reliability | **1.1** | Real, mas frequentemente fora do controle do time |
| D03 | Erros recorrentes em logs | reliability | **1.0** | Volume alto, sinal/ruído variável |
| D12 | Pods com restarts | efficiency | **1.0** | Sintoma claro, causa ambígua |
| D15 | Testes sintéticos | reliability | **1.0** | Jornada controlada — bom proxy, não é usuário real |
| D11 | Rede degradada | reliability | **0.9** | Métrica **proxy**: pacotes descartados/erros, não retransmissão TCP (§7) |
| D01 | Fadiga de alertas | hygiene | **0.8** | Meta-sinal: dói no processo, não na produção |
| D10 | Views móveis com pior UX | reliability | **0.8** | Amostra pequena na tenant (55 e 8 eventos/7 d) |
| D08 | Workflows que falham | hygiene | **0.7** | Automação interna, raramente afeta o usuário final |

---

## 3. Fator de impacto (`I`)

Normaliza a intensidade dentro do próprio detector. Sempre em `[0.5, 1.5]`, com **clamp explícito**.

| ID | Base de normalização | `I = 0.5` | `I = 1.5` |
|---|---|---|---|
| D01 | entidades distintas afetadas | 1 entidade | ≥ 20 entidades |
| D02 | reincidências em 7 d | 2 | ≥ 10 |
| D03 | volume de erros/dia | < 100 | ≥ 10.000 |
| D04 | % do tempo acima de 90 % | 5 % | ≥ 50 % |
| D05 | entidades afetadas | 1 | ≥ 10 |
| D07 | `vulnerability.risk.score` | 7.0 | 10.0 |
| D08 | taxa de falha | 5 % | ≥ 50 % |
| D09 | error budget consumido | 50 % | ≥ 100 % |
| D10 | p75 acima do limiar | 1× | ≥ 4× |
| D11 | % de pacotes descartados | 0,1 % | ≥ 5 % |
| D12 | restarts em 24 h | 5 | ≥ 200 |
| D13 | p95 acima do limiar | 1× | ≥ 4× |
| D14 | p95 acima do limiar | 1× | ≥ 4× |
| D15 | disponibilidade abaixo do alvo | 1 pp | ≥ 20 pp |

Interpolação linear entre os extremos, com clamp. Fora da faixa, satura — nunca extrapola.

**Regra de amostra mínima (DEC-019):** detector com **< 30 amostras** na janela tem a severidade
rebaixada em um nível (`critical`→`high`, `high`→`medium`, …) e `I` fixado em `0.5`. Percentil sobre
amostra pequena é ruído, e ruído não pode custar pontos.

---

## 4. Sub-score por pilar

```
K_base = 60          // POR DETECTOR, não por pilar

K_eff(pilar)  = K_base × detectores_saudáveis_no_pilar
raw(pilar)    = 100 × exp( − Σ penalty_pilar / K_eff(pilar) )

score(pilar)  = min( raw, score_anterior(pilar) )   se o pilar tem detector cego E existe baseline
              = raw                                  caso contrário
              = null                                 se TODOS os detectores do pilar estão cegos
```

### Por que `K` é por detector — recalibração de 2026-07-29

A versão original usava `K = 60` fixo por pilar. Medido na tenant com os 14 detectores ligados:

| Pilar | Detectores | Findings | Σ penalty | Score com `K=60` fixo |
|---|---:|---:|---:|---:|
| reliability | 9 | 28 | 301,2 | **0,7** |
| efficiency | 2 | 7 | 90,9 | 22,0 |
| hygiene | 3 | 13 | 97,1 | 19,8 |

`reliability` tem 4,5× mais detectores que `efficiency` e pontuava **31× pior**. Com `K` constante,
**quanto mais sensores um pilar tem, pior ele parece** — o score media tamanho de pilar, não saúde
do ambiente. Um pilar de 9 detectores × top 5 acumula facilmente Σ > 250, e `exp(−250/60) ≈ 0,01`
satura em zero.

Escalar `K` pelos detectores **saudáveis** corrige isso e subsume a normalização de cegueira: menos
sensores saudáveis → `K` menor → score menor, que é exatamente o efeito desejado.

Resultado no mesmo ambiente: **57,2 / 46,9 / 58,3**, Bloom **11 → 54**.

> Isto **reverte** a alternativa que o §6 desta spec havia rejeitado. A justificativa da rejeição
> ("tornaria o score insensível a pilares pequenos") olhava só um lado; o dado real mostrou que a
> falha oposta é pior e estrutural.

### Por que a trava continua necessária

Normalizar `K` sozinho **não basta**. Quando o detector cego era o *único* com findings,
`Σ penalty = 0` e `exp(0) = 1` devolve **100 independentemente de `K`**.

Isso é exatamente o "subir score por cegueira" que a Regra 1.3.2 proíbe. Daí a **trava**: com
detector cego no pilar, o score não pode superar o do scan anterior. Cegueira congela o pilar, nunca
o promove. É a trava que torna o critério S-08 testável.

### Pilar totalmente cego
`score(pilar) = null`, e os pesos do Bloom Score são **renormalizados** entre os pilares restantes.
A UI mostra o pilar como "não medido", nunca como 100.

---

## 5. Bloom Score

```
Bloom = round( 0.50 × reliability + 0.30 × efficiency + 0.20 × hygiene )
```

Com pilar `null`, renormalizar: `peso_i / Σ(pesos dos pilares não-nulos)`.

**Exposto na UI (Anexo C, regra 5):** `score` · `scoreDelta` · `resolvedCount` · `newCount` ·
`persistingCount` · `unknownCount` · `detectorsHealthy/14`.

---

## 6. Assimetria conhecida dos pilares

| Pilar | Detectores | Peso |
|---|---:|---:|
| reliability | 9 | 50 % |
| hygiene | 3 | 20 % |
| **efficiency** | **2** | **30 %** |

`efficiency` carrega 30 % do score com apenas **D04 e D12**, contra 9 detectores em `reliability`
com 50 %. Cada finding de eficiência pesa mais no Bloom Score que um de confiabilidade — isso
permanece, e é intencional: com poucos sensores, um disparo é sinal proporcionalmente mais forte.

O que **não** era intencional era o pilar grande ser punido pelo próprio tamanho. Com `K` fixo por
pilar, `reliability` saturava em 0,7 enquanto `efficiency` marcava 22 — não por estar pior, mas por
ter 4,5× mais sensores somando penalidade contra o mesmo denominador. Corrigido no §4: `K` passou a
escalar por detector saudável.

O que sobra da assimetria, e é desejado:
- Pesos `W` de D04 (1.2) e D12 (1.0) moderados, para conter a amplificação de um pilar pequeno.
- **Se ambos ficarem cegos, o pilar vira `null`** e os 30 % são redistribuídos — cenário 7.

---

## 7. Honestidade declarada na UI

Dois detectores medem **proxy**, não a grandeza nominal. A UI precisa dizer isso no drawer:

- **D11** — não há métrica de retransmissão TCP na tenant. Usa pacotes descartados e erros de NIC,
  mais erros de DNS. Correlaciona com degradação, não é medida direta dela.
- **D15** — jornada sintética de local fixo. Mede se a página responde no SLA, não a experiência de
  usuário real.

---

## 8. Tabela-verdade

10 cenários. **Estes viram testes unitários na Fase 4** (critério S-07). Todos com
`K_base = 60`, `I = 1.0` salvo indicação, e demais pilares em 100 salvo indicação.

| # | Cenário | Σ penalidade | Sub-scores (rel/eff/hyg) | **Bloom** | Delta | Contadores |
|---:|---|---|---|---:|---|---|
| 1 | **Tudo limpo**, 14 detectores `OK` | 0 · 0 · 0 | 100 / 100 / 100 | **100** | 0 | new 0 · res 0 · pers 0 · unk 0 · 14/14 |
| 2 | **1 crítico novo** (D05, `A`=1.0) · `K`=60×9=540 | 15 · 0 · 0 | 97.26 / 100 / 100 | **99** | −1 | new 1 · unk 0 · 14/14 |
| 3 | **1 crítico persistente há 30 d** (`A`=1.5) | 22.5 · 0 · 0 | 95.92 / 100 / 100 | **98** | −1 | pers 1 · 14/14 |
| 4 | **3 resolvidos e 1 novo**<br>anterior: 3 críticos (Σ 45 → rel 92.00 → Bloom 96) | 15 · 0 · 0 | 97.26 / 100 / 100 | **99** | **+3** | new 1 · res 3 · 14/14 |
| 5 | **Detector `NO_DATA`** — D05 cego, tinha 1 crítico<br>`K`=60×8=480 · raw = 100 · **trava** min(100, 97.26) | 0 · 0 · 0 | **97.26** / 100 / 100 | **99** | **0** | res **0** · **unk 1** · **13/14** |
| 6 | **Primeiro scan, sem baseline** — 2 `high` (D03) | 12 · 0 · 0 | 97.80 / 100 / 100 | **99** | **null** | new 2 · 14/14 |
| 7 | **Pilar inteiro cego** — D04 e D12 `NO_DATA`<br>pesos renormalizados: rel 0.7143 · hyg 0.2857 | 15 · **null** · 0 | 97.26 / **null** / 100 | **98** | — | **12/14** |
| 8 | **Misto com `ERROR`** — D05 crít. 10 d (`I`=1.2) + D03 high novo · D04 medium 3 d · D07 `ERROR`<br>hyg: `K`=60×2=120, raw 100, trava min(100, 95) | 33 · 4.14 · 0 | 94.07 / 96.61 / **95** | **95** | — | pers 2 · new 1 · **13/14** |
| 9 | **20 `low` ≡ 1 `critical`** — D08 20×`1×0.7` vs D07 1×`10×1.4`, `K`=60×3=180 | ambos hyg = 14 | 100 / 100 / **92.52** | **98** | — | ver §9 |
| 10 | **Degradação extrema** — Σ 300 vs Σ 600 no mesmo pilar | 300 / 600 | rel **57.38** vs **32.92** | **79** vs **66** | — | ver §9 |

### Verificação do cenário 5 (o mais importante)
Um detector ficou cego e o finding dele sumiu da soma. Sem a trava, `exp(0) = 1` daria **Bloom 100**
— o produto declararia ambiente perfeito por ter parado de olhar. Com a trava, **Bloom fica 89 e
delta 0**. O finding vira `UNKNOWN`, **não** `RESOLVED`, e `detectorsHealthy` cai para 13/14.

---

## 9. Duas limitações do modelo

Documentadas porque são consequências reais das fórmulas do Anexo C, não defeitos de implementação.

### 9.1 A soma não distingue distribuição (cenário 9)
20 findings `low` e 1 `critical` que somem a mesma penalidade produzem **o mesmo score**. O modelo
mede carga agregada, não a forma dela. Um crítico único e vinte irritações pequenas são coisas
operacionalmente diferentes.

**Mitigação:** a *lista* de Opportunities ordena por penalidade individual, então o crítico aparece
no topo mesmo quando o score não os distingue. O score mede carga; a lista mede prioridade.

### 9.2 O arredondamento esconde a cauda (cenário 10)
O Anexo C afirma que a curva exponencial "nunca satura em zero — dois ambientes ruins ainda se
distinguem". **Verdade no sub-score, falso no Bloom Score arredondado:** `Σ=300` dá rel `0.67` e
`Σ=600` dá rel `0.0045`, mas ambos produzem **Bloom 50** quando os outros pilares estão em 100.

**Mitigação:** a UI mostra sub-scores com **uma casa decimal** no tooltip do gauge. Um ambiente com
`reliability 0.7` e outro com `0.0` são visivelmente distintos, mesmo com o Bloom Score idêntico.

---

## 10. Regras de comparação entre scans

1. **Herdar `firstSeen`** de findings `PERSISTING` — é o que alimenta o fator `A`.
2. **`RESOLVED`** exige as três condições: o fingerprint existia antes **e** o detector rodou com
   sucesso agora **e** o fingerprint não voltou. Faltando qualquer uma, não é resolvido.
3. **Detector cego** (`NO_DATA`/`PARTIAL`/`ERROR`): fingerprints anteriores viram **`UNKNOWN`**, o
   pilar aplica `K_eff` + trava do §4. Nunca creditar melhoria.
4. **Primeiro scan:** `scoreDelta = null`, UI mostra "linha de base estabelecida". Não mostrar
   `+0` nem `100 %` de itens novos como se fosse deterioração.
5. **Invariante testável (S-05):** `resolved + persisting + unknown` = total de fingerprints do
   snapshot anterior; `persisting + new` = total do snapshot atual.
