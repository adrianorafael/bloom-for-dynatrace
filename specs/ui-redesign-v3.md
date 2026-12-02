# Spec — Redesign v3: os pilares como uma sequência de cenários

**Status:** implementado em `0.7.0` (MINOR: UI apenas, sem scope, sem mudança de API nem de score)
**Data:** 2026-12-02
**Origem:** feedback do dono sobre a 0.6.1 — "gostei do ícone, não gostei da cebola dentro do app; não conseguiu agrupar pelos pilares. Os pilares contam uma sequência de cenários (pode reajustar e reordenar), mas precisa ser intuitivo."
**Substitui:** a tela inicial de `specs/ui-redesign-v2.md` (§3–§9). Ficam da v2: o ícone/marca (§10), o vocabulário (§2.4), o filtro de status com contagens e o painel do achado (sem a mini-cebola).

## 1. Decisão central

A tela conta **uma história em três cenários**, lida de cima para baixo. Cada cenário é um pilar do score, e a ordem é a urgência de **quando o problema dói**:

| # | Cenário (título) | Pergunta | Quando dói | Pilar do score | Detectores (registry) |
|---|---|---|---|---|---|
| 1 | **Entrega** | O ambiente está entregando o que promete? | **Agora** — usuários e serviços já sentem | Confiabilidade | D02, D03, D05, D09, D10, D11, D13, D14, D15 (9) |
| 2 | **Capacidade** | Os recursos estão aguentando? | **Em breve** — saturação vira falha | Eficiência | D04, D12 (2) |
| 3 | **Dívida** | O processo está acumulando pendências? | **Com o tempo** — risco e ruído crescem | Higiene | D01, D07, D08 (3) |

- "Reajustar" = **apresentação** (ordem, nome, pergunta, horizonte). O mapa detector→pilar é o contrato do score (`api/core/registry.ts`) e **não muda**: mudar alteraria o Bloom Score e quebraria a comparação com o histórico.
- A ordem é **fixa** (uma sequência que se reordena todo dia não é sequência). O cenário que mais puxa o score para baixo ganha o selo **"Mais impacto no score"**.
- Sem legenda: cada seção lê **pergunta → veredito de uma linha → achados**.

## 2. Tela "Hoje"

```
┌ O que priorizar hoje                                          [▷ Rodar análise] ┐
│ Última análise há 2 h                                                           │
├ Resumo ─────────────────────────────────────────────────────────────────────────┤
│ 76 de 100  ▲+4      │ ① Entrega ──→ ② Capacidade ──→ ③ Dívida   │ Desde a última │
│ ⚠ 12 de 14 mediram  │   57,7 · 4 achados   93,3 · 2      95,0 · 1│ Novos 2 …      │
├ Mostrar: [Abertos 7|Novos 2|Persistentes 5|Resolvidos 2|Não reavaliados 1] [⌕]  ┤
├ ① ENTREGA · Agora ──────────────────────────────── [Mais impacto no score] ─────┤
│ O ambiente está entregando o que promete?        Confiabilidade 57,7 ▓▓▓▓▓░░░   │
│ Veredito: 4 achados abertos, 1 crítico · 8 de 9 detectores mediram              │
│ Onde: Experiência do usuário 1 · Aplicações 2 · Dados 1                         │
│ [tabela de achados do cenário]                                                  │
│ ▸ Detectores deste cenário (9)                                                  │
├ ② CAPACIDADE · Em breve ────────────────────────────────────────────────────────┤
│ …                                                                               │
├ ③ DÍVIDA · Com o tempo ─────────────────────────────────────────────────────────┤
│ …                                                                               │
└ ▸ Detalhes da análise ──────────────────────────────────────────────────────────┘
```

- **Resumo**: score + delta + confiança; o **roteiro** (3 passos numerados com seta, cada um com valor do pilar e nº de achados; clicar rola até a seção); "Desde a última análise" (cada rótulo aplica o filtro de status).
- **Filtro global** (status com contagens + busca) vale para as três seções; resumo e detalhe na mesma tela.
- **Seção de cenário**: número + título + horizonte; pergunta; valor do pilar + barra; veredito de uma linha (achados abertos, críticos, cobertura); "Onde" = contagem por camada em ordem fixa (camada vira faceta, sem sub-score); tabela com Severidade · Achado · Camada · Status · Aberto há · Penalidade; acordeão recolhido com os detectores do cenário agrupados (com achados / não mediu / mediram e não acharam nada).
- **Pilar nulo** → "Sem medição" + mensagem "nenhum detector deste cenário mediu; isso não é 'tudo bem'".
- **Achado sem pilar** (snapshot antigo/reconstruído sem catálogo) → seção "Sem cenário" ao final. Nenhum achado some (teste: soma das seções = total).

## 3. O que sai
Toda a cebola **dentro do app**: mapa, cartão "Camadas", mini-cebola e "Onde está na cebola" no painel, legenda, rotas `/camadas/*` (redirecionam para `/`), botões ← / →, filtro e coluna de pilar, links "ver". **Fica** a marca (ícone que o dono aprovou) no header do app, no estado vazio e no loader pequeno de análise.

## 4. Painel do achado
Bloco "Classificação": **Cenário n · título** (pilar), camada, detector, penalidade — no lugar da mini-cebola.

## 5. Dados
Nenhum campo novo. `pillar` do achado (API) com fallback no `catalog`. Seletores puros em `ui/app/state/selectors.ts` com testes.
