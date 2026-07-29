# 10 — PRD

**Produto:** BLOOM — Continuous Optimization para Dynatrace AppEngine
**Fase:** 1 (especificação) · **Base factual:** `00-discovery.md`, Gate 0 aprovado em 2026-07-29

---

## 1. A pergunta que o produto responde

> *"O que eu tenho que priorizar hoje neste ambiente?"*

Não é mais um dashboard de observabilidade — a tenant já tem isso. O BLOOM responde à pergunta que
sobra depois do dashboard: **de tudo que está aceso, o que merece o meu dia?**

Três coisas o diferenciam de um dashboard:

1. **Prioriza, não inventaria.** Top 5 por detector, ordenado por impacto. Nunca lista completa.
2. **Compara com ontem.** Todo scan é comparado ao anterior: o que foi resolvido, o que persiste, o
   que é novo. Sem isso é um retrato; com isso é uma trajetória.
3. **Admite cegueira.** Detector sem dado é declarado, não silenciado. "Não medi" nunca vira "tudo ok".

---

## 2. Personas

### P1 — SRE de plantão (usuário primário)
Abre o BLOOM às 9h com o café. Tem 20 minutos antes da daily. Precisa sair da tela sabendo **as três
coisas** que vai atacar hoje, com entidade nomeada e efeito quantificado — não com uma lista de 200
problems para triar.

**Frustração atual:** o console mostra tudo que está aceso, com igual destaque. Fadiga de alerta é o
estado normal. Ele não sabe se hoje está melhor ou pior que ontem.

**Sucesso:** consegue dizer em uma frase o que mudou desde ontem e por quê.

### P2 — Líder de operação (usuário secundário)
Não abre diariamente. Quer saber se a curva sobe ou desce ao longo de semanas, e quer levar um
número defensável para a reunião de status.

**Frustração atual:** não tem métrica de saúde do ambiente que sobreviva a uma pergunta cética
("esse número veio de onde?").

**Sucesso:** o Bloom Score tem procedência auditável — cada ponto perdido rastreia até um finding,
que rastreia até uma DQL que ele pode colar num notebook e rodar.

### Não-persona
**Desenvolvedor de aplicação** não é público. O BLOOM opera no nível de ambiente, não de código.

---

## 3. A jornada do primeiro café

1. **Abre o app.** Dashboard carrega **instantaneamente** com o último scan (app state como cache),
   com um "Updated 14h ago" honesto. Nunca uma tela vazia esperando DQL.
2. **Vê o número.** Bloom Score com o delta em relação ao scan anterior — `72 (+4)`. O delta é a
   informação, não o número absoluto.
3. **Entende de onde veio.** Três sub-scores (reliability, efficiency, hygiene) e o Layer View
   mostrando em qual das 5 camadas está a dor.
4. **Roda um scan novo** se quiser dado fresco. 15 linhas resolvendo uma a uma, com a bulb
   respirando. Vê quais detectores voltaram `NO_DATA`.
5. **Ataca a lista.** Opportunities priorizadas. Cada linha nomeia entidade e quantifica efeito.
6. **Abre um finding.** Drawer com evidência, a DQL que reproduz, deeplink para o app nativo, e o
   histórico daquele fingerprint entre scans.
7. **Sai.** Sabe o que fazer.

---

## 4. Casos de uso

| # | Caso | Persona | Critério de pronto |
|---|---|---|---|
| UC-01 | Ver o estado atual sem esperar | P1 | Dashboard pinta em < 1 s a partir do app state |
| UC-02 | Rodar scan sob demanda | P1 | Progresso por detector; falha isolada não derruba o scan |
| UC-03 | Entender o que mudou desde o último scan | P1 | `resolved` / `new` / `persisting` / `unknown` visíveis e somando ao total |
| UC-04 | Priorizar o dia | P1 | Lista ordenada por penalidade, entidade nomeada, efeito quantificado |
| UC-05 | Investigar um finding | P1 | Drawer com DQL reproduzível + deeplink que abre a entidade certa |
| UC-06 | Saber onde estou cego | P1, P2 | Detectores `NO_DATA`/`ERROR` contados e explicados; efeito no score explícito |
| UC-07 | Ver a evolução do score | P2 | Série histórica a partir dos bizevents |
| UC-08 | Defender o número | P2 | Todo ponto perdido rastreia até finding → DQL |

---

## 5. Escopo

### Dentro
- Scan sob demanda dos **14 detectores** (D01–D15 menos D06).
- Bloom Score determinístico com 3 sub-scores.
- Delta entre scans por fingerprint estável.
- Persistência em bizevents (system of record) + app state (cache).
- Dashboard, drawer de finding, tela de scan, histórico.
- Light e dark mode.

### Fora — explicitamente
| Não faz | Por quê |
|---|---|
| **Ação corretiva** — fechar problem, silenciar alerta, mudar config | Regra 1.3.7: read-only. Único write é o próprio snapshot |
| **Scan agendado** | v1 é sob demanda. O schema de bizevent já reserva `scan.trigger = scheduled` |
| **Alertas / notificação** | O Dynatrace já faz. BLOOM não compete com Davis |
| **Recomendação gerada por LLM** | Anexo C: nada de LLM decidindo número. O impacto é calculado, não redigido |
| **Multi-tenant** | Um app, um ambiente |
| **Navegação de plataforma, tema próprio** | Regra 1.3.6: o app é só a área de conteúdo |
| **D06** | Lacuna intencional da lista original. Slot reservado, não inventado |
| **Core Web Vitals / Apdex por página** | Não existem páginas na tenant — ver §7 |

---

## 6. Critérios de sucesso mensuráveis

| # | Critério | Medida | Verificação |
|---|---|---|---|
| S-01 | Scan completo rápido | **< 45 s p95** | Teste de integração com asserção de duração |
| S-02 | Dashboard abre instantâneo | **< 1 s** para primeira pintura via app state | Medição no smoke test |
| S-03 | Custo por scan sob controle | **≤ 2 GB** varridos | Soma dos custos por detector, registrada no bizevent |
| S-04 | Toda linha é acionável | **100 %** das linhas com entidade nomeada **e** efeito quantificado | Revisão da lista + teste de mapeamento |
| S-05 | Delta correto | `resolved + persisting + new` **=** total de fingerprints comparados | Teste de regressão de dois scans |
| S-06 | Fingerprint estável | Dois scans sem mudança de ambiente → **0 findings `NEW`** | Teste de estabilidade |
| S-07 | Score reproduzível | Bate **exatamente** a tabela-verdade de `12-scoring.md` | Testes unitários |
| S-08 | Cegueira visível | Detector `NO_DATA` **nunca** aumenta o score | Cenário 5 e 8 da tabela-verdade |
| S-09 | Acessibilidade | Contraste **AA** nos dois modos; gauge com `aria-label`; navegação por teclado | Auditoria na Fase 4 |
| S-10 | Sem dado sintético em produção | Fixtures só atrás de `BLOOM_FIXTURES=1` | Inspeção de build |

---

## 7. Ajustes de escopo vindos da descoberta

Quatro mudanças em relação ao Anexo B, todas justificadas por dado da tenant. Detalhes em
`00-discovery.md`.

| Detector | Mudança | Razão factual |
|---|---|---|
| **D03** | Filtra `status == "ERROR"`, não `loglevel` | `loglevel` é o valor cru do emissor; `status` é o semântico normalizado. Com `loglevel`: 0 erros. Com `status`: ~16 mil/dia |
| **D09** | Fonte é o SDK (`serviceLevelObjectivesClient`), não DQL | SLOs existem, mas não são consultáveis em Grail |
| **D10** | "Páginas" → **"views móveis"** com pior experiência | Não há páginas na tenant: `page.url` e `user_action.duration` 100 % nulos. O tráfego real é um app Android. Chamar Activity de "página" violaria a voz do produto |
| **D01** | Ranqueia por volume × entidades distintas, sem `dt.davis.is_frequent_event` | O campo é `false` em 100 % dos 1578 problems — inutilizável nesta tenant |

### D06 — lacuna intencional
A lista de requisitos original pula do item 5 para o 7. **Não foi inventado detector para preencher.**
O stakeholder foi consultado em 2026-07-29 e confirmou que a lacuna permanece.

Consequências: o slot `D06` fica **reservado** (D07–D15 não são renumerados, para não invalidar
fingerprints históricos se o detector aparecer depois), e o denominador do score é **14**.

---

## 8. Riscos conhecidos

| # | Risco | Mitigação |
|---|---|---|
| R-01 | `dt.davis.problems` custa 0,67 GB por janela de 7 d e alimenta 3 detectores | Query compartilhada por scan (DEC-009). Sozinha, isso é ~1/3 do orçamento |
| R-02 | D10 tem 55 e 8 eventos em 7 d — p90 sobre amostra pequena é ruído | Mínimo de 30 amostras; abaixo disso, severidade rebaixada (DEC-019) |
| R-03 | Retenção de bizevents é 45 d — histórico do score se perde depois disso | Documentar no runbook; a tela de histórico declara o horizonte |
| R-04 | D13/D14 ainda `PARTIAL` — atributos de span não confirmados | Validar no início do slice, antes de escrever mapeamento |
| R-05 | Comparação de `duration` com número cru falha em silêncio e classifica ambiente ruim como saudável | Comparar sempre contra literal (`5s`) + teste unitário de limiar (DEC-018) |
| R-06 | Pilar `efficiency` tem só 2 detectores e pesa 30 % do score | Ver `12-scoring.md` §6 — assimetria conhecida e calibrada nos pesos |
