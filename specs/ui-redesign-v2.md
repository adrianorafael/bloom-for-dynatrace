# Spec — Redesign v2: a cebola como espinha da interface e da marca

**Status:** superada na tela pela v3 (`specs/ui-redesign-v3.md`, 0.7.0). Continua valendo para o ícone/marca (§10) e o vocabulário (§2.4).
**Data:** 2026-12-02
**App:** `BLOOM for Dynatrace`
**Entra na versão:** `0.6.0`, bump `MINOR`. Muda a arquitetura de informação e a marca, sem scope novo e sem mudança no contrato das app functions. As rotas atuais continuam válidas.
**Substitui:** `specs/ui-redesign.md` (v1, implementada em 0.5.1/0.5.2) nas seções de arquitetura de informação, telas e marca. O que a v1 acertou e continua valendo está listado em §1.3.
**Figma:** https://www.figma.com/design/E7RUNCZrvHiXqHIN32E0QV — páginas novas `v2 · Ícone cebola` (`node-id=9-2`) e `v2 · Telas` (`node-id=9-3`); quadros e limites em §12.
**Pacotes verificados:** `@dynatrace/strato-components@3.10.0` · `@dynatrace/strato-design-tokens` · `@dynatrace/strato-icons` (os instalados em `node_modules`). Caminhos `.d.ts` são relativos a `node_modules/@dynatrace/`.

> **Como ler.** "Verificado" = li o arquivo nesta sessão e o caminho está no log de evidências (§13). "Proposta" = desenho meu, ainda não executado em runtime. Nada aqui foi testado em tenant: os mocks usam dados fictícios coerentes com `api/core/registry.ts`.

---

## Objetivo

Quem abre o BLOOM vê **a cebola** — as 5 camadas, de fora para dentro — e, sem rolar, responde três perguntas: *quão bem está o ambiente*, *em qual camada dói* e *o que atacar primeiro*. Cada informação da tela passa a morar junto do grupo a que pertence: o que é do ambiente fica com o score, o que é da camada fica com a camada, o que é do achado fica com o achado.

## Não-objetivos

- Nenhuma DQL nova, nenhum detector novo, nenhuma mudança de score (`docs/12-scoring.md` intocado).
- Nenhum scope novo em `app.config.json`.
- Nenhuma mudança nas app functions. Tudo que exigiria API está separado em §11 e **não** faz parte do build de 0.6.0.
- O Histórico não é redesenhado (só herda a marca nova). Ver §6.4.

## Dados

**Nenhuma query nova.** As telas consomem o `ScanSnapshot` que `get-last-scan` e `run-scan` já devolvem (`api/core/types.ts:125-197`).

| Verificação | Resultado |
|---|---|
| DQL executada em tenant | n/a — esta spec não cria DQL |
| Escopos novos | nenhum |
| Campos usados existem no contrato | ✅ lidos em `api/core/types.ts` e `api/run-scan.function.ts` (ver §8) |
| Resposta real inspecionada | ❌ não — só leitura de código e do harness de mock |

## Escopos

Sem mudança.

---

## 1. O que a v1 errou nos agrupamentos

O dono disse que os agrupamentos não estão certos. Auditando a 0.5.2 contra o modelo do produto (ambiente → camada → detector → achado, com pilar como faceta do detector), encontrei sete erros. Todos são de **agrupamento**, não de componente.

### 1.1 Os sete erros

| # | Erro | Onde (arquivo:linha) | Princípio violado |
|---|---|---|---|
| 1 | **A camada, que é o modelo mental do produto, virou rodapé.** O bloco "Onde dói" e os links de camada ficam *depois* da tabela, na terceira dobra. | `ui/app/pages/Today.tsx:198-201` | Hierarquia; Nielsen #2 (correspondência com o modelo do usuário) |
| 2 | **A ordem "de fora para dentro" é destruída.** O `TopList` reordena as camadas por participação e **remove** as que têm 0% — uma camada sem medição simplesmente some do gráfico. | `ui/app/components/WhereItHurts.tsx:26-31` (`.filter((d) => d.share > 0)` em `:30`, `.sort` em `:31`) | Gestalt (continuidade); regra do produto "não medi ≠ limpo" |
| 3 | **Cobertura é uma lista plana de 14 detectores**, sem agrupar por camada nem por pilar, longe do aviso que aponta para ela (o banner rola a página até a âncora). | `ui/app/components/Coverage.tsx:19-20,30` · `ui/app/pages/Today.tsx:157-174` | Gestalt (proximidade) |
| 4 | **As contagens por status são quatro números gigantes soltos**, com o mesmo peso do score, e **não levam a lugar nenhum**: a tabela só recebe achados abertos, então os "5 resolvidos" e o "1 sem medição" anunciados não podem ser listados em nenhuma tela. | `ui/app/components/ChangeSummary.tsx:31-34` · `ui/app/pages/Today.tsx:187-189` (colunas iguais) · `Today.tsx:193` e `ui/app/pages/LayerPage.tsx:43` (`filter(isOpen)`) | Nielsen #1 e #6; Gestalt (região comum: resumo e detalhe do mesmo dado em regiões diferentes) |
| 5 | **Os pilares são um beco.** Score, pilares e os achados que os penalizam estão em três superfícies sem ligação. O achado nem carrega o pilar na UI, embora a API mande. | `ui/app/components/ScorePanel.tsx:68-88` · `ui/app/state/types.ts:49-64` (`FindingRow` sem `pillar`) × `api/core/types.ts:32` · `ui/app/components/PrioritiesTable.tsx:71-113` (sem coluna de pilar) | Gestalt (proximidade entre causa e efeito) |
| 6 | **A tela de camada mostra a mesma coisa duas vezes**: um acordeão de detectores (fechado) com o texto dos achados e, logo abaixo, a tabela dos mesmos achados. E não há como ir para a camada vizinha — só voltar para "Hoje". | `ui/app/pages/LayerPage.tsx:76-109` e `:112-117` · breadcrumb em `:50-54` | Nielsen #8 (minimalismo), #3 (controle) |
| 7 | **"Sem medição" nomeia duas coisas diferentes na mesma tela**: detectores que não mediram (banner: "2 de 14") e achados cujo status é `UNKNOWN` (card: "1"). Os números não batem e o rótulo é o mesmo. No detalhe do achado, a classificação aparece truncada como "D14 · Data", sem pilar e sem nome do detector. | `ui/app/i18n/messages.ts:40,65,100` · `ui/app/components/FindingDetails.tsx:94` | Nielsen #4 (consistência) |

### 1.2 A causa comum

A v1 organizou a tela pela **pergunta** ("o que priorizar?") e distribuiu as dimensões do dado em cartões independentes. Faltou decidir **qual dimensão é a espinha**. O produto já tinha decidido: são as camadas (o design system original se chama "Slicing onions"). A v2 parte daí.

### 1.3 O que a v1 acertou e fica

`PageLayout` + `AppHeader` + painel lateral de achado (`PageLayout.Details`); `DataTable` de achados ordenada por penalidade com linha interativa; tokens Strato para status e `useCurrentTheme()`; i18n pt-BR/en; erro de scan visível com "Tentar de novo"; regra "vazio ≠ limpo" nas mensagens de lista vazia.

---

## 2. Nova arquitetura de informação

### 2.1 O modelo (verificado no contrato de dados)

```
Ambiente ─── score total · delta · cobertura           (1)
  └─ Camada ×5, ordem fixa de fora para dentro          (LAYER_ORDER)
       └─ Detector ×14 ── cada um pertence a 1 camada e a 1 pilar; tem saúde (mediu / não mediu)
            └─ Achado ×n ── severidade · status · penalidade · entidade · prova
Pilar ×3 = faceta do detector (corta as camadas na transversal); cada pilar tem um sub-score
```

Distribuição real, lida de `api/core/registry.ts:52-68`:

| Camada (fora → dentro) | Detectores | Pilares presentes |
|---|---|---|
| 1 · User Experience | D10, D15 | Confiabilidade |
| 2 · Applications | D01, D02, D03, D05, D07, D08, D09, D13 | Confiabilidade (5), Higiene (3) |
| 3 · Data | D14 | Confiabilidade |
| 4 · Network | D11 | Confiabilidade |
| 5 · Infrastructure | D04, D12 | Eficiência |

Duas consequências de design: (a) as camadas são **muito desiguais** (8 detectores numa, 1 em duas) — por isso os anéis da cebola têm largura **igual** e nunca proporcional; (b) a matriz camada × pilar tem só 6 de 15 células ocupadas — uma matriz seria quase toda vazia, então pilar entra como **filtro e rótulo**, não como eixo.

### 2.2 As quatro dimensões e o papel de cada uma (decisão)

| Dimensão | Papel na v2 | Por quê |
|---|---|---|
| **Camada** | **Espinha.** Navegação principal e visualização principal (a cebola). Define o *escopo* de tudo à direita. | É o modelo mental do produto e a única dimensão com ordem fixa e significado espacial. |
| **Pilar** | **Explica o score.** Mora na região do score; cada pilar mostra quantos achados e quanta penalidade o puxam, e é um filtro da lista. | O pilar só existe para compor o número. Longe do número ele não significa nada. |
| **Status** | **Lente temporal da lista.** As contagens viram as abas/segmentos do filtro da própria tabela (Abertos · Novos · Persistentes · Resolvidos · Não reavaliados). | Status é atributo do achado em relação à análise anterior. O resumo (contagem) e o detalhe (linhas) têm de estar na mesma região. |
| **Detector** | **Subgrupo dentro da camada.** Aparece só no escopo de camada: quais regras rodaram ali, em que pilar pesam, se mediram e o que acharam. | Detector é o "porquê/como mediu". No nível do ambiente, 14 detectores são ruído; dentro da camada (1 a 8) são o conteúdo. |

### 2.3 Resumo × detalhe

| Nível | Pergunta | Onde | Rota |
|---|---|---|---|
| 0 · Cebola | "Onde dói, de fora para dentro?" | Coluna esquerda, **persistente** em todo o fluxo Hoje | — |
| 1 · Ambiente | "Quão bem está e o que ataco primeiro?" | Coluna direita: Score + Prioridades | `/` |
| 2 · Camada | "O que foi analisado nesta camada e o que apareceu?" | Coluna direita: Detectores da camada + Achados da camada | `/camadas/:slug` (mantida) |
| 3 · Achado | "Qual é a prova e onde eu ajo?" | Painel lateral `PageLayout.Details` | sem rota (como hoje) |
| Lateral · Histórico | "A curva sobe ou desce?" | `/historico` | mantida |

`/` e `/camadas/:slug` passam a ser **a mesma página** com um escopo diferente. A cebola não some ao entrar numa camada — ela é o mapa, e a seleção nela é o "você está aqui". Isso elimina o erro #6 (ida e volta para trocar de camada).

### 2.4 Vocabulário (corrige o erro #7)

| Objeto | Estados | pt-BR | en |
|---|---|---|---|
| Detector | `OK` / `NO_DATA`·`ERROR`·`PARTIAL` | **Mediu** / **Não mediu** (com o motivo: sem dados · falhou · parcial) | Measured / Did not measure |
| Camada | todos mediram / parte mediu / nenhum mediu | **Medida** / **Parcial: n de m detectores** / **Sem medição** | Measured / Partial / Not measured |
| Achado (`UNKNOWN`) | estava aberto e o detector não mediu agora | **Não reavaliado** (antes: "Sem medição") | Not re-checked |

"Sem medição" passa a ser exclusivo de **camada** (e de pilar nulo). O achado `UNKNOWN` ganha nome próprio.

---

## 3. Layout geral (todas as telas do fluxo Hoje)

```
┌ AppHeader ── [ícone cebola] BLOOM    Hoje | Histórico ──────────────────────────────────────┐
├ TitleBar ── <título do escopo>                                         [▷ Rodar análise] ──┤
│             <subtítulo do escopo>                                                           │
├ (mensagens: análise em andamento · falha · dados antigos · snapshot reconstruído) ─────────┤
├──────────────────────────┬──────────────────────────────────────────────┬──────────────────┤
│ CAMADAS  (300 px, fixa)  │ CONTEÚDO DO ESCOPO  (flexível)               │ ACHADO           │
│                          │                                              │ (PageLayout.     │
│        cebola            │  escopo = ambiente → §4                      │  Details, só     │
│      (5 camadas)         │  escopo = camada   → §5                      │  com seleção)    │
│                          │                                              │  → §6.3          │
│ ◉ Ambiente inteiro       │                                              │                  │
│ 1 Experiência do usuário │                                              │                  │
│ 2 Aplicações             │                                              │                  │
│ 3 Dados                  │                                              │                  │
│ 4 Rede                   │                                              │                  │
│ 5 Infraestrutura         │                                              │                  │
└──────────────────────────┴──────────────────────────────────────────────┴──────────────────┘
```

- **Gestalt, região comum:** três regiões, três perguntas (onde · o quê · prova). Cada `Surface` contém um único grupo.
- **Gestalt, proximidade:** a lista de camadas fica colada na cebola e na mesma ordem; a contagem de cada camada fica na linha da camada e no próprio anel.
- **Leitura em F:** canto superior esquerdo = a cebola (a marca e o mapa); topo direito = o veredito; abaixo = a lista de trabalho.
- **Responsivo:** contêiner `Flex flexWrap="wrap"`; coluna Camadas `flex: 0 0 300px` (a cebola de 264 px cabe em 300 − 2×16 de padding); conteúdo `flex: 1 1 480px; minWidth: 0`. A quebra para uma coluna só acontece abaixo de ~850 px de largura útil (300 + 16 + 480 + 48 de padding).
- **Abrir um achado não pode reorganizar a tela.** Em 1440 px, com o painel em 34%, sobram ~900 px: as duas colunas continuam lado a lado e a linha ativa não sai do lugar. O que cede é a tabela, que perde as colunas Camada e Pilar (§4.2). Em janelas menores o `PageLayout.Details` já passa a sobrepor em vez de dividir (`breakpoint`, `details-layout/slots.d.ts:43-46`), então a lista também não se move.
- **Alternativa rejeitada — `PageLayout.Sidebar`** (existe, `layouts/page-layout/PageLayout.d.ts:21`): ele colapsa em gaveta abaixo de 960 px (`sidebar-layout/slots.d.ts:23-26`) e pode ser recolhido pelo usuário. A cebola é a peça principal; não pode ficar atrás de um botão.

---

## 4. Tela 1 — Ambiente inteiro (`/`)

```
┌ O que priorizar hoje                                                    [▷ Rodar análise] ┐
│ Última análise há 2 h                                                                     │
├──────────────────────────┬────────────────────────────────────────────────────────────────┤
│ Camadas                  │ ┌ Bloom Score ────────────────────────────────────────────────┐│
│ De fora para dentro.     │ │ 76 de 100         │ Pilares — o que compõe o score │ Desde a ││
│ Selecione para descascar.│ │ ▲ +4 desde a      │ Confiabilidade  4 achados ·    │ última  ││
│                          │ │   última análise  │   penalidade 5,5 · ver   57,7  │ análise ││
│        ╭──╮              │ │                   │ ▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░           │ novos  2││
│      ╭─╯▏▕╰─╮            │ │ ⚠ 12 de 14        │ Eficiência      2 · 5,1 · ver  │ resolv.5││
│    ╭(( ( ▏▕ ) ))╮  ← 5   │ │   detectores      │ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓░   93,3    │ persis.5││
│    │(( ( ❷▕?①③①│  cascas │ │   mediram         │ Higiene         1 · 0,8 · ver  │ não     ││
│    ╰(( ( ▏▕ ) ))╯        │ │ O score não sobe  │ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓   95,0    │ reaval.1││
│       ╰─┬┬┬─╯            │ │ enquanto um       │                                │         ││
│                          │ │ detector não mede.│                                │         ││
│ ◉ Ambiente inteiro  7 ach│ └─────────────────────────────────────────────────────────────┘│
│ ▫ 1 Exp. do usuário 1·6% │ ┌ Prioridades · ambiente inteiro ─────────────────── 7 achados┐│
│ ▪ 2 Aplicações    3·26%  │ │ [Abertos 7|Novos 2|Persistentes 5|Resolvidos 5|Não reav. 1] ││
│   ⚠ 7 de 8 detectores    │ │ [Todos os pilares|Confiabilidade|Eficiência|Higiene] [⌕ …]  ││
│ ▪ 3 Dados         1·23%  │ ├─────────────────────────────────────────────────────────────┤│
│ ▨ 4 Rede     Sem medição │ │ Severid. Achado                Camada  Pilar  Status há Pen.││
│ ■ 5 Infraestrutura       │ │ Crítico  CPU em 99% em pay…    Infra.  Efic.  Novo  6 h 4,2 ││
│   1 crítico       2·45%  │ │ Alto     orders-db: consulta…  Dados   Conf.  Pers. 3 d 2,6 ││
│                          │ │ …                                                           ││
│ legenda: cor = partici-  │ └─────────────────────────────────────────────────────────────┘│
│ pação · ▨ sem medição    │ ▸ Detalhes da análise  (Accordion recolhido, como hoje)        │
└──────────────────────────┴────────────────────────────────────────────────────────────────┘
```

### 4.1 Região "Bloom Score" — um cartão, três subgrupos

É **uma** `Surface` porque é **uma** pergunta ("quão bem está, e por quê?"). Os subgrupos são separados por `Divider` vertical, não por cartões.

| Subgrupo | Conteúdo | Dado | Comportamento |
|---|---|---|---|
| **Veredito** | Número grande `76` + "de 100"; linha de delta ("▲ +4 desde a última análise" / "Sem mudança" / "Linha de base"); linha de **confiança** ("⚠ 12 de 14 detectores mediram" + "O score não sobe enquanto um detector não mede.") | `score.total`, `score.delta`, `detectors.ok/total` | A confiança só aparece quando `ok < total`. Substitui o banner amarelo permanente da v1: o aviso fica colado no número que ele qualifica (proximidade) e deixa de empurrar a tela para baixo todos os dias. |
| **Pilares** | 3 linhas: nome · "n achados · penalidade Σ" · link **ver** · valor com 1 casa · `MeterBarChart` | `score.reliability/efficiency/hygiene`; contagem e Σ derivadas de `findings` abertos por `pillar` | **ver** aplica o filtro de pilar na lista de Prioridades logo abaixo e move o foco para o título dela. Pilar `null` → "Sem medição", sem barra e sem link. Pilar com detector que não mediu → sufixo "· n de m detectores" (derivado de `catalog`). |
| **Desde a última análise** | 4 linhas compactas: novos · resolvidos · persistentes · não reavaliados (rótulo-link + número) | `counts.new/resolved/persisting/unknown` | Cada rótulo aplica o filtro de status correspondente na lista. O subgrupo inteiro some quando `score.delta === null` (linha de base) ou no snapshot reconstruído (§7). |

O score deixa de ser `GaugeChart`: é **um número**, e a tela já tem uma figura circular dominante (a cebola). Duas figuras redondas competiriam pelo papel de figura (Gestalt figura-fundo). O `MeterBarChart` dos pilares continua (comparação de 3 valores na mesma escala).

**Rótulo honesto:** a soma mostrada por pilar é **penalidade**, não "pontos perdidos". O sub-score é `100·exp(−Σ/K_eff)` e pode estar congelado no valor anterior (`docs/12-scoring.md` §4), então penalidade não converte linearmente em pontos.

### 4.2 Região "Prioridades"

Um cartão: título do escopo, barra de filtros, tabela. As contagens por status **são** os rótulos do filtro — resumo e detalhe na mesma região (corrige o erro #4).

- **Filtro de status** (`ToggleButtonGroup`): `Abertos n` (padrão; NEW + PERSISTING) · `Novos n` · `Persistentes n` · `Resolvidos n` · `Não reavaliados n`. As contagens são das linhas **do escopo atual**.
- **Filtro de pilar** (`ToggleButtonGroup`): `Todos os pilares` · `Confiabilidade` · `Eficiência` · `Higiene`. Só no escopo ambiente.
- **Busca** (`SearchInput`), como hoje.
- Saem: o `ToggleButtonGroup` de severidade e o `Switch` "Só novos" (`PrioritiesTable.tsx:158-171`). "Só novos" virou o segmento "Novos"; severidade continua como coluna ordenável — com no máximo 5 achados por detector, um filtro de severidade custa mais atenção do que economiza (Nielsen #8).
- **Colunas (escopo ambiente):** Severidade · Achado (título + `Dnn · impacto`) · **Camada** · **Pilar** · Status · Aberto há · Penalidade. Ordenação padrão: penalidade ↓. Em "Resolvidos" e "Não reavaliados" a penalidade é sempre 0 (`api/core/delta.ts:81,85`): esconder a coluna Penalidade e ordenar por "Aberto há" ↓.
- **Com o painel de achado aberto:** remover as colunas Camada e Pilar (as duas estão no bloco "Onde está na cebola" do painel), pelo mesmo mecanismo que a v1 usa em `hideLayer` (`PrioritiesTable.tsx:122`). O cartão do score continua visível; seus três subgrupos quebram linha.
- Filtros **persistem** ao trocar de escopo (o usuário mantém a mesma lente enquanto descasca); "Limpar filtros" no estado vazio.

---

## 5. Tela 2 — Camada (`/camadas/:slug`)

```
┌ Hoje › Camada 2 de 5, de fora para dentro                               [▷ Rodar análise] ┐
│ Aplicações                                                                                │
│ 3 achados abertos · 26% da penalidade aberta · 7 de 8 detectores mediram                  │
├──────────────────────────┬────────────────────────────────────────────────────────────────┤
│ Camadas                  │ ┌ Detectores desta camada ──── [← Experiência do usuário][Dados →]┐
│   (a mesma cebola, com   │ │ O que foi analisado aqui, em qual pilar pesa e o que achou.  ││
│    a casca 2 destacada)  │ │ Com achados (3)                                              ││
│                          │ │ ● D03 · Erros recorrentes em logs   [Confiabilidade] 1 · 1,9 ││
│ ○ Ambiente inteiro       │ │ ● D07 · Vulnerabilidades críticas…  [Higiene]        1 · 0,8 ││
│   1 Experiência do usuário│ │ ● D09 · SLOs mais afetados          [Confiabilidade] 1 · 0,3 ││
│ ▶ 2 Aplicações  ← aria-  │ │ Não mediu (1)                                                ││
│     current="page"       │ │ ● D08 · Workflows que mais falham   [Higiene]      Falhou    ││
│   3 Dados                │ │ Mediram e não encontraram nada (4)                           ││
│   4 Rede                 │ │ ● D01 … ● D02 … ● D05 … ● D13 …                Sem achados   ││
│   5 Infraestrutura       │ └──────────────────────────────────────────────────────────────┘│
│                          │ ┌ Achados · Aplicações ─────────────────────────── 3 achados ──┐│
│                          │ │ [Abertos 3|Novos 0|Persistentes 3|Resolvidos 2|Não reav. 1][⌕]││
│                          │ │ Severid. Achado               Detector        Status há Pen. ││
│                          │ │ Alto     checkout-service: …  D03 · Erros…    Pers. 2 d 1,9  ││
│                          │ └──────────────────────────────────────────────────────────────┘│
└──────────────────────────┴────────────────────────────────────────────────────────────────┘
```

- **Título:** nome da camada. **Sobrelinha** (`TitleBar.Navigation` com `Breadcrumbs`): "Hoje › Camada 2 de 5, de fora para dentro". **Subtítulo:** achados abertos · participação na penalidade aberta · cobertura.
- **"Detectores desta camada"** substitui o acordeão **e** o cartão Cobertura da v1 (erros #3 e #6). Lista sempre aberta, agrupada por resultado, nesta ordem: *Com achados* (penalidade Σ ↓) → *Não mediu* → *Mediram e não encontraram nada*. Cada linha: `HealthIndicator` + `Dnn · título` + `Chip` do pilar + resultado à direita. A ordem põe primeiro o que pede ação, depois o que pede desconfiança, por último o que está bem. Regra de grupo: `OK` com achados → *Com achados*; `OK` sem achados → *Mediram e não encontraram nada*; `NO_DATA`, `ERROR` e `PARTIAL` → *Não mediu*, mesmo que tragam achados (nesse caso a linha mostra o rótulo de saúde **e** a contagem). É o mesmo critério da API, que só conta `OK` como saudável (`api/run-scan.function.ts:106`).
- **Vizinhas:** dois `Button` no canto do cartão — "← camada mais externa" e "camada mais interna →" (nome da camada no rótulo). Na camada 1 o da esquerda vira "← Ambiente inteiro"; na 5 o da direita não existe. É o "descascar" pelo teclado, sem voltar ao mapa.
- **"Achados · <camada>"**: o mesmo componente de tabela da Tela 1, com a coluna **Detector** (`Dnn · título`, de `catalog`) no lugar de Camada e Pilar. Sem filtro de pilar.
- **Camada sem medição** (nenhum detector `OK`): o cartão de detectores lista todos em "Não mediu" e o cartão de achados mostra a mensagem neutra de §7. Nunca "nada para priorizar".
- **Alternativa considerada — uma única `DataTable` com `subRows`** (detector como linha-mãe, achados como filhas; a prop existe em `tables/DataTable/features/SubRows/sub-rows-types.d.ts:12`). Não adotei como primária porque a interação de `subRows` com `interactiveRows`/`activeRow` não foi verificada em runtime e a linha-mãe exigiria um tipo de linha união. Se o build quiser tentar, o desenho acima degrada bem para ela.

---

## 6. Demais superfícies

### 6.1 Cartão "Camadas" (coluna esquerda)

De cima para baixo: título "Camadas" + subtítulo "De fora para dentro. Selecione para descascar." → **cebola** (§9) → **lista de escopos** → legenda.

Lista de escopos = 6 links de navegação (`<nav aria-label="Camadas">`, cada item um `Link as={RouterLink}`):

| Item | Linha 1 | Linha 2 (só quando se aplica) | À direita |
|---|---|---|---|
| Ambiente inteiro | círculo vazio + "Ambiente inteiro" | — | "7 achados" |
| Camada *i* | amostra da cor do anel + "*i* Nome" | "⚠ 7 de 8 detectores mediram" (parcial) | "3 achados" + "26% da penalidade"; `Chip` crítico "1 crítico" se `criticals > 0`; `Chip` neutro "Sem medição" se a camada não foi medida |

- O item selecionado usa `Surface selected` (prop verificada) e `aria-current="page"`.
- Altura mínima da linha 40 px (alvo ≥ 24 px, WCAG 2.5.8).
- **A lista é o controle acessível; a cebola é o espelho visual** (§9.4).

### 6.2 Mensagens no topo (o que sobra)

| Situação | Componente | Texto |
|---|---|---|
| Análise em andamento | `MessageContainer variant="primary"` com o loader da marca (§10.4) + `ProgressBar value="indeterminate"` | "Analisando as 5 camadas, de fora para dentro" / "{total} detectores · costuma levar alguns segundos. O resultado anterior continua visível abaixo." |
| Análise falhou | `MessageContainer variant="critical"` + "Tentar de novo" (como hoje) | mantém as chaves `scan.failed.*` |
| Dados com mais de 24 h | `MessageContainer variant="neutral"` (como hoje) | mantém `banner.stale.*` |
| Snapshot reconstruído do Grail | `MessageContainer variant="neutral"` | §7 |

Saem do topo: o banner "n de 14 detectores não conseguiram medir" (vira a linha de confiança no cartão do score + marcação na cebola e na lista) e o banner "Linha de base" (vira o texto do delta).

### 6.3 Painel do achado (`PageLayout.Details`)

Mantém a estrutura da v1 e ganha um bloco que reúne **toda a classificação** do achado num lugar só (corrige a segunda metade do erro #7), logo abaixo dos chips:

```
Onde está na cebola
 [mini-cebola 72 px,      Camada 3 de 5 · Dados            ← Link para /camadas/data
  casca 3 destacada,      Detector D14 · Pior desempenho de banco
  aria-hidden]            Pilar [Confiabilidade] · Penalidade 2,6
```

O par "Entidade / Detector" atual (`FindingDetails.tsx:88-97`) vira só "Entidade"; a linha "Penalidade no score" sai de baixo da evidência e vem para este bloco.

### 6.4 Histórico

Sem mudança de estrutura. Só: ícone novo no `AppHeader` e `BloomMark` novo no estado vazio (`History.tsx:196`). Um "histórico por camada" (a cebola ao longo do tempo) seria o passo natural, mas `HistoryEntry` não guarda nada por camada (`api/core/persistence.ts:40-62`) — ver §11.

---

## 7. Estados

| Estado | Condição | Cebola | Conteúdo |
|---|---|---|---|
| **Carregando** | `isLoading && !snapshot` | `Skeleton` 264×280 + 6 `Skeleton` de linha | `Skeleton` do cartão de score (altura 168) e da tabela (320). `aria-busy`. |
| **Primeira execução** | sem snapshot, sem erro | Não há coluna esquerda: `EmptyState` centralizado com a **cebola em contorno hachurado** (150 px) no slot `Visual` | Título "Ainda não há nenhuma análise" · "O BLOOM analisa o ambiente em 5 camadas, de fora para dentro, com {total} detectores. A primeira análise vira a linha de base." · botão "Rodar a primeira análise". |
| **Rodando** | `scanning` | Mantém o snapshot anterior (se houver), sem bloquear | `MessageContainer primary` com o loader (§10.4). Botão "Rodar análise" em `loading`. |
| **Falhou** | `scanError` | Mantém o snapshot anterior | `MessageContainer critical` com a mensagem real + "Tentar de novo". O subtítulo continua dizendo a idade do dado mostrado. |
| **Falha de leitura** | `loadError && !snapshot` | — | `MessageContainer critical` + "Tentar de novo" (como hoje). |
| **Camada sem medição** | `!layers[x].measured` | Casca **hachurada** + rótulo "?" | Linha da lista: `Chip` "Sem medição". Escopo da camada: mensagem neutra "**{camada} não foi medida nesta análise.** Nenhum detector desta camada devolveu dados. Camada hachurada significa sem medição, nunca "limpa"." |
| **Camada parcial** | `0 < healthy < total` | Casca com cor normal + contorno **tracejado** | Linha da lista: "⚠ n de m detectores mediram". No escopo: grupo "Não mediu (n)". |
| **Camada sem achados** | medida, `findings === 0` | Casca neutra (sem roxo), rótulo "0" | Lista vazia: "Nada para priorizar em {camada}. Os detectores desta camada mediram e não encontraram problemas." |
| **Vazio por filtro** | filtros ativos, 0 linhas | — | "Nenhum achado com esses filtros." + "Limpar filtros" (como hoje). |
| **Snapshot reconstruído do Grail** | `source === 'grail'` (ou `catalog.length === 0`) | Contagens e cor derivadas de `findings` no cliente; **sem** hachura (não sabemos a cobertura) e linha da lista "cobertura desconhecida" | `MessageContainer neutral`: "**Resultado recuperado do histórico.** Os achados estão completos, mas a cobertura por detector e as mudanças desde a análise anterior não foram guardadas. Rode uma análise para atualizar." Somem: linha de delta (ali `delta` é `null` e "Linha de base" seria falso), linha de confiança, subgrupo "Desde a última análise", cartão "Detectores desta camada". Motivo: nesse caminho a API devolve `catalog: []`, `layers` zerado e `counts` zerado (`api/get-last-scan.function.ts:10-23,38-62`); mostrar esses zeros diria "nada medido, 0 achados" ao lado de uma lista cheia. |
| **Lista de resolvidos incompleta** | linhas `RESOLVED` no escopo ambiente < `counts.resolved` | — | Nota sob a tabela: "Mostrando {visible} de {total} resolvidos." Motivo: o cache guarda os 300 achados de maior penalidade e resolvidos têm penalidade 0, então são os primeiros a cair (`api/core/persistence.ts:147,218-224`). |

---

## 8. Contrato de dados (o que cada peça lê)

Tudo vem do `Snapshot` atual. **Uma mudança de tipo só na UI:** acrescentar `pillar` a `FindingRow` e tipar `CatalogEntry.pillar` como união.

```ts
// ui/app/state/types.ts — o campo já chega da API (api/core/types.ts:32; persistido em persistence.ts:199,346)
export type Pillar = 'reliability' | 'efficiency' | 'hygiene';
export interface FindingRow { /* … */ pillar?: Pillar; }      // opcional: snapshots antigos
export interface CatalogEntry { /* … */ pillar: Pillar; }
// fallback: finding.pillar ?? catalog.find(d => d.id === finding.detectorId)?.pillar
```

Seletores derivados (um módulo `state/selectors.ts`, puro e testável):

| Derivado | Fórmula | Fonte verificada |
|---|---|---|
| `open` | `findings.filter(isOpen)` | `ui/app/state/types.ts:94` |
| `layerView[layer].count / criticals` | `layers[layer].findings / .criticals` (já são só abertos) | `api/run-scan.function.ts:100-114` |
| `layerView[layer].penalty` | Σ `penalty` de `open` com `f.layer === layer` | `Finding.layer`, `Finding.penalty` (`api/core/types.ts:28-45`) |
| `layerView[layer].share` | `penalty / Σ penalty de open` (0 se o total for 0) | idem |
| `layerView[layer].state` | `catalog.length === 0` → `unknown`; `!measured` → `blind`; `healthy < total` → `partial`; senão `ok` | `ScanSnapshot.layers` (`api/core/types.ts:155-168`) |
| `pillarView[p].count / penalty` | contagem e Σ de `open` por pilar | §8 acima |
| `pillarView[p].coverage` | `catalog.filter(d => d.pillar === p)` → `OK` / total | `catalog` (`api/core/types.ts:174-181`) |
| `statusCounts(scope)` | contagem das linhas do escopo por status | `Finding.status` |
| `detectorsOf(layer)` | `catalog.filter(d => d.layer === layer)`, agrupado por resultado | `catalog` |

A UI **não** recria o mapa detector→camada: usa `catalog` e `finding.layer` (a regra está no comentário de `api/core/types.ts:155-158`). No snapshot reconstruído, `layerView.count` cai para a contagem de `open` por `f.layer`.

---

## 9. A visualização-cebola (`OnionMap`)

### 9.1 Por que um SVG próprio e não um chart Strato

Diretórios de charts instalados (`strato-components/charts/`): `annotations-chart`, `categorical-bar`, `gantt-chart`, `gauge`, `histogram`, `honeycomb`, `meter-bar`, `pie`, `single-value`, `single-value-grid`, `sparkline`, `timeseries`, `top-list`, `tree-map`, `xy-chart`.

| Candidato | Por que não serve |
|---|---|
| `top-list` (usado na v1) | Ordena por valor e não desenha itens de valor 0: perde a ordem de fora para dentro e esconde camada sem medição (erro #2). |
| `pie` / donut | Fatias lado a lado no mesmo raio; não expressa "uma dentro da outra". |
| `tree-map` | Área proporcional ao valor; a posição não tem significado e camada sem achado some. |
| `honeycomb` | Entidades sem ordem. |
| `categorical-bar`, `meter-bar`, `gauge` | Comparam magnitudes; não mostram contenção. |

O dado é **ordinal e de contenção** (5 itens, ordem fixa, um envolve o outro) e a figura é **a marca do produto e a navegação**. Nenhum chart do Strato codifica contenção concêntrica. Por isso — e só aqui — entra um SVG próprio, construído com tokens Strato, sem biblioteca externa. Todo o resto da tela é Strato.

### 9.2 Geometria

A cebola é o **mesmo desenho do ícone**: 5 cascas que compartilham a ponta e a raiz e diferem só na largura. Cada casca é o contorno-mãe com a coordenada x escalada em torno de `x = 24`.

Contorno-mãe (viewBox 48×48): ponta `(24, 6)`, pescoço `(±6, 13,5)`, bojo de meia-largura `17,5` em `y = 26,5`, base `y = 38,5`.

Fronteiras, em coordenadas do viewBox 48 (paths exatos, gerados pelo mesmo script do ícone):

```
S1 (1,0)  M24 6C24.5 9.75 26.7 12.6 30 13.5C36.9 15.32 41.5 20 41.5 26.5C41.5 33.94 34.5 38.5 24 38.5C13.5 38.5 6.5 33.94 6.5 26.5C6.5 20 11.1 15.32 18 13.5C21.3 12.6 23.5 9.75 24 6Z
S2 (0,8)  M24 6C24.4 9.75 26.16 12.6 28.8 13.5C34.32 15.32 38 20 38 26.5C38 33.94 32.4 38.5 24 38.5C15.6 38.5 10 33.94 10 26.5C10 20 13.68 15.32 19.2 13.5C21.84 12.6 23.6 9.75 24 6Z
S3 (0,6)  M24 6C24.3 9.75 25.62 12.6 27.6 13.5C31.74 15.32 34.5 20 34.5 26.5C34.5 33.94 30.3 38.5 24 38.5C17.7 38.5 13.5 33.94 13.5 26.5C13.5 20 16.26 15.32 20.4 13.5C22.38 12.6 23.7 9.75 24 6Z
S4 (0,4)  M24 6C24.2 9.75 25.08 12.6 26.4 13.5C29.16 15.32 31 20 31 26.5C31 33.94 28.2 38.5 24 38.5C19.8 38.5 17 33.94 17 26.5C17 20 18.84 15.32 21.6 13.5C22.92 12.6 23.8 9.75 24 6Z
S5 (0,2)  M24 6C24.1 9.75 24.54 12.6 25.2 13.5C26.58 15.32 27.5 20 27.5 26.5C27.5 33.94 26.1 38.5 24 38.5C21.9 38.5 20.5 33.94 20.5 26.5C20.5 20 21.42 15.32 22.8 13.5C23.46 12.6 23.9 9.75 24 6Z
raízes    M24 38.9L24 42.3M20.4 38.7L18.8 41.8M27.6 38.7L29.2 41.8      (traço, ponta redonda)
```

| Camada | Região (um `<path fill-rule="evenodd">`) | Centro do rótulo (viewBox 48) |
|---|---|---|
| 1 · User Experience | `S1 + S2` | `(39,75 , 26,5)` |
| 2 · Applications | `S2 + S3` | `(36,25 , 26,5)` |
| 3 · Data | `S3 + S4` | `(32,75 , 26,5)` |
| 4 · Network | `S4 + S5` | `(29,25 , 26,5)` |
| 5 · Infrastructure (miolo) | `S5` | `(24 , 26,5)` |

- **Tela:** `<svg viewBox="0 0 264 280" width="100%" style="max-width:264px">`, com os paths dentro de `<g transform="translate(-36 -17.5) scale(7)">` e `vector-effect="non-scaling-stroke"` nos traços. Em pixels do viewBox 264, os centros dos rótulos ficam em x = `242,25 · 217,75 · 193,25 · 168,75 · 132` e y = `168`.
- Cada camada 1–4 aparece como **dois crescentes simétricos** (esquerdo e direito); o direito carrega o rótulo. A simetria faz os dois lerem como a mesma casca (Gestalt, simetria e similaridade).
- **Largura de cada casca no bojo: 3,5 u × 7 = 24,5 px** — acima do alvo mínimo de 24 px.
- Raízes: traço `Colors.Border.Neutral.Accent`, 6 px, ponta redonda. São decorativas; garantem que a figura leia como cebola e não como gota.

### 9.3 Codificação (nunca só por cor)

| Canal | Codifica | Regra | Redundância em texto |
|---|---|---|---|
| **Preenchimento** | participação da camada na penalidade aberta | cor de marca (`#7C5CFC` claro / `#9B87FF` escuro, de `useBrandColor()`) com `fill-opacity = 0,16 + 0,84 × share / maxShare`. Camada medida e sem achado: `Colors.Background.Container.Neutral.Emphasized`, sem roxo. | "26% da penalidade" na linha da lista |
| **Hachura** | camada sem medição | `<pattern>` de linhas diagonais (`Colors.Border.Neutral.Accent` 1,5 px, passo 6 px, 45°) sobre `Colors.Background.Surface.Default`. O `id` do pattern vem de `useId()`. | `Chip` "Sem medição" na lista; rótulo "?" no anel |
| **Contorno tracejado** | camada parcial | `stroke-dasharray="4 3"` no contorno da região | "⚠ n de m detectores mediram" |
| **Rótulo** (pílula r = 10 px) | nº de achados abertos | fundo `Background.Surface.Default`, borda `Border.Neutral.Accent`, texto `Text.Neutral.Default` 12 px/600. Com `criticals > 0`: fundo e borda `Charts.Status.Critical.Default`, texto branco. Sem medição: "?". | "3 achados" e `Chip` "1 crítico" na lista |
| **Seleção** | escopo atual | contorno da região em `Colors.Border.Primary.Accent`, 3 px | `aria-current="page"` e `Surface selected` na lista |
| **Hover** | — | contorno 2 px `Border.Primary.Accent`; a linha da lista correspondente recebe o mesmo estado, e vice-versa | — |

Todas as fronteiras entre cascas têm traço de 1 px em `Border.Neutral.Accent` (#595a7d sobre branco = 6,6:1; #b1b2d2 sobre #111122 no escuro) — o limite de cada casca não depende do preenchimento (WCAG 1.4.11). O roxo aqui é **marca**: a cebola é a peça de marca da tela. Status crítico continua em token Strato.

Por que participação na penalidade e não "pior severidade": três das cinco camadas costumam ter pelo menos um achado alto, e uma cebola quase toda vermelha grita sem dizer onde olhar primeiro (testei no mock). Um único matiz com intensidade variável responde "onde dói mais" de relance, e o crítico continua visível na pílula.

### 9.4 Interação e acessibilidade

- **Um único modelo de foco: a lista.** O `<svg>` inteiro é `aria-hidden="true"` e nenhuma região é focável. Tudo que a cebola mostra está em texto na lista de escopos logo abaixo (nome, contagem, crítico, participação, cobertura).
- As regiões do SVG são **alvos de mouse/toque redundantes**: `onClick` navega para `/camadas/:slug`; clicar na camada já selecionada volta para `/`. `cursor: pointer`. Cada região tem `<title>` com o mesmo texto da linha (tooltip nativo).
- Teclado: `Tab` percorre os 6 links da lista na ordem de fora para dentro; `Enter` navega. Os botões "← / →" do escopo de camada cobrem o percurso sequencial.
- Ao trocar de escopo por navegação, o foco vai para o `TitleBar.Title` (`tabIndex={-1}`), e o título do documento muda.
- `prefers-reduced-motion`: a cebola da tela não anima. A troca de seleção é instantânea.
- Contraste do texto das pílulas: `Text.Neutral.Default` sobre `Surface.Default` e branco sobre `Charts.Status.Critical.Default` (#c62239 → 5,9:1; no escuro #c82d40 → ≈5,3:1, calculado por mim, não medido em tela).

### 9.5 Props sugeridas

```ts
interface OnionMapProps {
  layers: Array<{ layer: LayerName; state: 'ok' | 'partial' | 'blind' | 'unknown'; count: number; criticals: number; share: number; label: string }>;
  selected: LayerName | null;                 // null = ambiente inteiro
  hovered: LayerName | null;
  onHover(layer: LayerName | null): void;
  onSelect(layer: LayerName | null): void;
  size?: number;                              // 264 padrão; 72 no painel do achado (sem pílulas, sem eventos)
  decorative?: boolean;                       // mini-cebola e estado vazio
}
```

---

## 10. Ícone e marca

### 10.1 Conceito escolhido: **"Cebola inteira" — cinco camadas que convergem na ponta e na raiz**

Uma cebola vista de frente: bojo largo, ponta fina, três raízes, e as cascas desenhadas como arcos que saem da ponta e se reencontram na base. Lendo o bojo de fora para dentro há **cinco faixas alternadas** (clara · roxa · clara · roxa · miolo claro) — as cinco camadas do produto.

Por que este:
1. **É reconhecível como cebola pela silhueta**, que é o que sobrevive a 16 px: pescoço côncavo + bojo mais largo que alto + raízes. A v1 tinha lados convexos e nenhum desses sinais, por isso lia como gota/pin.
2. **É anatomicamente a ideia do produto:** numa cebola real as cascas não são anéis soltos — todas nascem na base e sobem até a ponta. O desenho mostra isso, e é a mesma geometria da visualização da tela (§9): **o ícone é o mapa em miniatura**.
3. **Degrada bem:** a 128 px lê cinco faixas; a 24–48 px lê "cebola com gomos"; a 16 px vira um bulbo texturizado com ponta e raiz. Em nenhum tamanho vira outra coisa.

### 10.2 Conceitos descartados (todos estão na prancha `design/icon-v2-ramp.png`)

| Conceito | Por que saiu |
|---|---|
| **A · Corte em ogiva** — camadas concêntricas escaladas em torno do centro | As camadas internas repetem a ponta e a figura lê como **chama**. |
| **B · Fatia vista de cima** — anéis circulares | Lê como **alvo/radar**; nada diz "cebola". |
| **C · Meia cebola cortada com raízes** — anéis arredondados dentro do bulbo | Lê como **olho**; os anéis fechados brigam com a silhueta. |
| v1 · Bulbo com núcleo | Rejeitado pelo dono: gota/pin. |

**A 16 px, três faixas ou cinco?** Comparei as duas no mesmo quadro (`design/icon-v2-16px-comparison.png`). Com três faixas (`1 · 0,62 · 0,36`) o desenho fica mais nítido a 16 px, mas vira "( 0 )" — lê como lanterna ou olho a 20–32 px, que é onde o launcher mais mostra o ícone. Com cinco, a 16 px as faixas viram textura listrada sobre a silhueta de bulbo, e de 24 px para cima são gomos de cebola inequívocos. Fiquei com cinco no app icon e usei três só no mono de 16 px, onde não há tile e a marca ocupa a caixa inteira. As raízes têm traço de 0,7 px a 16 px: sobrevivem como um degrau na base, não como três fios.

Ressalva honesta: o conceito escolhido também pode ser lido como alho ou chalota — a família é a mesma, e nenhum teste com usuários foi feito.

### 10.3 Arquivos entregues

| Arquivo | Conteúdo |
|---|---|
| `ui/assets/bloom-icon.svg` | viewBox 48, tile `rx=11` `#7C5CFC`, marca `#FFFFFF`. Um `<path fill-rule="evenodd">` com 5 fronteiras em escalas x `1 · 0,78 · 0,60 · 0,38 · 0,20` + um `<path>` de traço para as raízes (2,2 u). Sem `<text>`, sem raster, sem filtro, sem `currentColor`. 1,3 kB. |
| `ui/assets/bloom-mark-mono.svg` | viewBox 16, `currentColor`, sem tile. 3 fronteiras (`1 · 0,62 · 0,36`): casca, vão, miolo — o máximo que 16 px segura com vãos ≥ 1,5 px. Raízes com traço 1,1. |
| `design/icon-v2-16px-comparison.png` | Três variantes de faixas a 16/20/24/32 px, com ampliação, nos dois fundos. |
| `design/icon-v2-ramp.png` | Prancha: os dois arquivos reais em 16/24/32/48/128 px sobre `#f2f2f5` e `#141419`, mono em 12/16/20/24, ampliações de 16 e 24 px, e os conceitos explorados lado a lado. Renderizada com Chromium (Playwright), DPR 1, ícone via `<img>`. |

O `app.config.json` já aponta para `./ui/assets/bloom-icon.svg` (`app.config.json:9`); não muda.

### 10.4 Marca no React (`BloomMark` / `BloomLoader`)

`ui/app/components/BloomMark.tsx` hoje desenha o bulbo da v1 (`MARK_PATH`, `OUTER_BAND`, `:18-22`). Trocar por:

```ts
// viewBox 0 0 48 48 — mesmas fronteiras do app icon (escalas 1 · .78 · .6 · .38 · .2)
export const MARK_PATH =
  'M24 6C24.5 9.75 26.7 12.6 30 13.5C36.9 15.32 41.5 20 41.5 26.5C41.5 33.94 34.5 38.5 24 38.5C13.5 38.5 6.5 33.94 6.5 26.5C6.5 20 11.1 15.32 18 13.5C21.3 12.6 23.5 9.75 24 6Z' +
  'M24 6C24.39 9.75 26.11 12.6 28.68 13.5C34.06 15.32 37.65 20 37.65 26.5C37.65 33.94 32.19 38.5 24 38.5C15.81 38.5 10.35 33.94 10.35 26.5C10.35 20 13.94 15.32 19.32 13.5C21.89 12.6 23.61 9.75 24 6Z' +
  'M24 6C24.3 9.75 25.62 12.6 27.6 13.5C31.74 15.32 34.5 20 34.5 26.5C34.5 33.94 30.3 38.5 24 38.5C17.7 38.5 13.5 33.94 13.5 26.5C13.5 20 16.26 15.32 20.4 13.5C22.38 12.6 23.7 9.75 24 6Z' +
  'M24 6C24.19 9.75 25.03 12.6 26.28 13.5C28.9 15.32 30.65 20 30.65 26.5C30.65 33.94 27.99 38.5 24 38.5C20.01 38.5 17.35 33.94 17.35 26.5C17.35 20 19.1 15.32 21.72 13.5C22.97 12.6 23.81 9.75 24 6Z' +
  'M24 6C24.1 9.75 24.54 12.6 25.2 13.5C26.58 15.32 27.5 20 27.5 26.5C27.5 33.94 26.1 38.5 24 38.5C21.9 38.5 20.5 33.94 20.5 26.5C20.5 20 21.42 15.32 22.8 13.5C23.46 12.6 23.9 9.75 24 6Z';
export const ROOTS_PATH = 'M24 38.9L24 42.3M20.4 38.7L18.8 41.8M27.6 38.7L29.2 41.8';
// <path fill={brand} fillRule="evenodd" d={MARK_PATH}/>
// <path fill="none" stroke={brand} strokeWidth={2.2} strokeLinecap="round" d={ROOTS_PATH}/>
```

**Loader — "a análise descasca a cebola".** Usa as 5 regiões iguais de §9.2 (`S1+S2`, `S2+S3`, `S3+S4`, `S4+S5`, `S5`), todas na cor de marca, separadas por traço de 1 u na cor da superfície. Cada região anima só a opacidade:

```css
@keyframes bloom-layer { 0%, 100% { opacity: .22 } 35% { opacity: 1 } 70% { opacity: .22 } }
.bloom-layer { animation: bloom-layer 1600ms ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .bloom-layer { animation: none; opacity: 1 } }
```

O atraso vai **explícito em cada elemento**, não por `:nth-of-type` (as raízes também são `<path>` e deslocariam a contagem): `style={{ animationDelay: `${i * 160}ms` }}` para `i = 0` (casca externa) até `4` (miolo).

Uma onda de luz entra da casca de fora até o miolo e recomeça — a mesma direção em que o produto analisa. As raízes ficam fixas. Com movimento reduzido a marca fica parada e o `ProgressBar` indeterminado carrega a informação de atividade. Uso: só no `MessageContainer` de análise em andamento (32 px); carga inicial continua com `Skeleton`. `role="img"` + `aria-label` no wrapper, como hoje. A animação está **descrita e desenhada em quadros** (Figma e mock); não foi executada em navegador.

---

## 11. O que exigiria mudança de API (fora do build 0.6.0)

Nada abaixo bloqueia esta spec. Cada item diz o que a UI faz **hoje** sem ele.

| # | Mudança | O que destrava | Sem ela, a v2 faz |
|---|---|---|---|
| A1 | Guardar `catalog`, `layers` e `counts` também no caminho de reconstrução pelo Grail | Fim do estado "snapshot reconstruído" | Deriva contagens de `findings` e declara cobertura desconhecida (§7) |
| A2 | `catalog[i].error` / motivo de `NO_DATA` por detector (o `DetectorResult.error` existe em `api/core/types.ts:51`, mas não chega ao snapshot) | "Não mediu: sem permissão / tempo esgotado / sem dados na janela" | Mostra só o rótulo de saúde (Sem dados · Falhou · Parcial) |
| A3 | Expor por pilar `penaltySum`, `healthyDetectors`, `totalDetectors` e um `frozen: boolean` (o `PillarScore` já calcula os três primeiros, `api/core/types.ts:117-123`) | Dizer "Confiabilidade está congelada em 57,7 porque D11 não mediu" | Deriva contagem, Σ e cobertura no cliente; não sabe dizer "congelado" |
| A4 | Atribuição em pontos: quanto do score cada achado/pilar/camada custa | Trocar "penalidade 4,2" por "−1,8 ponto" e colorir a cebola por pontos perdidos | Rotula como penalidade e usa participação na penalidade |
| A5 | `HistoryEntry` com achados e penalidade por camada | "A cebola no tempo" no Histórico | Histórico fica como está |
| A6 | Progresso de scan por detector/camada | Loader determinado ("camada 2 de 5") acendendo a casca real | Loader em onda contínua + barra indeterminada |
| A7 | `findingsTruncated` / garantir resolvidos no cache apesar do corte por penalidade | Lista de resolvidos sempre completa | Nota "Mostrando n de m resolvidos" (§7) |

**Só UI, sem API (entra no 0.6.0):** `pillar` em `FindingRow`; títulos de detector traduzidos por chave `detector.Dnn` em `messages.ts` com fallback para `catalog[i].title` (os títulos do registro são em inglês, `api/core/registry.ts:53-68`).

---

## 12. Figma

Arquivo `E7RUNCZrvHiXqHIN32E0QV`. As páginas da v1 (`Logo`, `Fundamentos`, `Telas`) não foram tocadas.

| Página | Quadros (node-id) |
|---|---|
| `v2 · Ícone cebola` (`9:2`) | Prancha do ícone em shell claro (`10:2`) e escuro (`11:2`): rampa 16→128 px, mono 12→48, 5 quadros do loader, conceitos explorados (v1, A, B, C, D escolhido) |
| `v2 · Telas` (`9:3`) | Hoje · ambiente inteiro — Light `22:2` / Dark `26:2` · Camada · Aplicações — `23:2` / `27:2` · Hoje + detalhe do achado — `24:2` / `28:2` · Estados (primeira execução, rodando, falhou, parcial/sem medição, snapshot reconstruído, vazio) — `25:2` / `29:2` |

**Como foram feitos e o que isso limita.** Os quadros foram importados de mocks HTML estáticos (ferramenta `html_to_figma`), com os valores light/dark lidos de `strato-design-tokens/styles/variables*.css`. São camadas simples: **não** usam componentes nem variáveis do Figma, e a conta não tem a biblioteca Strato. Mostram estrutura, agrupamento, cópia e a cebola — não a aparência pixel-exata dos componentes Strato. Conferi por captura do Figma os quadros `10:2` (ícone, claro) e `25:2` (estados, claro), e uma versão anterior do Hoje escuro; os outros cinco só vi no render local do mesmo HTML.

**Divergências conhecidas entre os quadros e esta spec (vale a spec):**
- As amostras hachuradas da legenda (gradiente CSS) não sobreviveram à importação; a hachura da cebola sim.
- A barra dos pilares é um retângulo, não o `MeterBarChart`; os botões "← / →", os chips e o `ToggleButtonGroup` são desenhos aproximados.
- No quadro de estados, os cinco quadros do loader mostram as camadas **acumulando** de fora para dentro; a animação especificada em §10.4 é uma **onda** (uma camada acesa por vez, com rastro), como na página do ícone.
- A camada parcial aparece sem o contorno tracejado de §9.3 (só o texto "7 de 8 detectores mediram").
- No quadro "Hoje + detalhe", a tabela mantém a coluna Status e a busca quebra em duas linhas; a spec (§4.2) é a referência para as colunas.

Os mocks HTML ficaram no scratchpad da sessão; não fazem parte do repositório.

---

## 13. Inventário de componentes por tela

Todos os componentes existem no `.d.ts` instalado; a coluna da direita traz a linha do `export` ou da prop. Quando a linha é a do `export`, a prop listada **já compila na 0.5.2** (está em uso em `ui/app/**`) — é o caso de `Flex`, `TitleBar`, `Breadcrumbs`, `SearchInput`, `EmptyState`, `Skeleton`, `Accordion`, `MeterBarChart`, `CodeSnippet` e `ExternalLink`. Usos **novos** têm a linha da prop.

### Shell (todas as telas)

| Componente | Subpath | Props usadas | `.d.ts` |
|---|---|---|---|
| `PageLayout`, `.Header`, `.Content`, `.Details` | `layouts` | `Details`: `collapsed`, `onCollapsedChange`, `defaultWidth`, `minWidth` | `layouts/page-layout/PageLayout.d.ts:15-33` · `details-layout/slots.d.ts:9-47` |
| `AppHeader`, `.Navigation`, `.Logo`, `.NavigationItem` | `layouts` | `Logo` dentro de `Navigation`; `appName`; `isSelected`, `as` (como em `App.tsx:38-48`) | `layouts/app-header/AppHeader.d.ts:17-37` · `Logo.d.ts:13` |
| `TitleBar`, `.Navigation`, `.Title`, `.Subtitle`, `.Action` | `layouts` | — | `layouts/title-bar/TitleBar.d.ts:23-28` |
| `Breadcrumbs`, `.Item` | `navigation` | `as`, `to` | `navigation/breadcrumbs/Breadcrumbs.d.ts:18` |
| `Flex` | `layouts` | `flexWrap`, `gap`, `flexDirection`, `alignItems` | `layouts/flex/Flex.d.ts:24` |
| `MessageContainer` + slots | `content` | `variant: 'neutral'｜'primary'｜'warning'｜'critical'`, `onDismiss` | `content/message-container/MessageContainer.types.d.ts:14,16` |
| `ProgressBar` | `content` | `value="indeterminate"` | `content/progress/ProgressBar.d.ts:17,50` |
| `Button`, `.Prefix` | `buttons` | `variant`, `loading`, `disabled`, `onClick` | `buttons/button/Button.d.ts:19,24,60,84` |
| `Tooltip` | `overlays` | `text` | `overlays/tooltip/tooltip.types.d.ts:49` |
| `useCurrentTheme` | `core` | → `'light'｜'dark'` | `core/hooks/useCurrentTheme.d.ts:5` |

### Cartão "Camadas"

| Componente | Subpath | Props usadas | `.d.ts` |
|---|---|---|---|
| `Surface` | `layouts` | `elevation="flat"`; nas linhas: `selected` | `layouts/surface/surface-types.d.ts:26,36` |
| `Link` (polimórfico) | `typography` | `as={RouterLink}`, `to`, `aria-current` | `typography/link/Link.d.ts:13` |
| `Chip` | `content` | `color: 'critical'｜'neutral'`, `size="condensed"`, `variant="emphasized"` | `content/chip/types/chip.d.ts:23,28,38` |
| `Heading`, `Text` | `typography` | `level`, `textStyle="small"` | `typography/heading/Heading.d.ts:17` · `typography/text/Text.d.ts:16` |
| `WarningIcon` | `strato-icons` | — | `strato-icons/__icons/WarningIcon.d.ts:6` |
| **`OnionMap`** | próprio (SVG) | §9 | justificativa em §9.1 |

### Tela 1 · Ambiente

| Componente | Subpath | Props usadas | `.d.ts` |
|---|---|---|---|
| `Surface` | `layouts` | `elevation` | `layouts/surface/Surface.d.ts:7` · `surface-types.d.ts:36` |
| `Divider` *(uso novo)* | `layouts` | `orientation="vertical"` | `layouts/divider/Divider.d.ts:12,39` |
| `MeterBarChart` | `charts` | `value`, `min`, `max`, `width="100%"`, **`height={16}` explícito** | `charts/meter-bar/single-meter-bar/MeterBarChart.d.ts:10` |
| `Link` | `typography` | "ver" e rótulos de status (como botão de filtro: `as="button"`, `onClick`) | `typography/link/Link.d.ts:13` |
| `ToggleButtonGroup`, `.Item` | `forms` | `value`, `onChange`, `aria-label` | `forms/toggle-button-group/ToggleButtonGroup.d.ts:15,38-41` |
| `SearchInput` | `forms` | `value`, `onChange`, `placeholder`, `aria-label` | `forms/search-input/SearchInput.d.ts:34` |
| `DataTable` | `tables` | `data`, `columns`, `rowId`, `sortable`, `defaultSortBy`, `interactiveRows`, `activeRow`, `onActiveRowChange` (id **ou** updater), `variant`, `fullWidth` | `tables/DataTable/features/RowInteractivity/row-interactivity-types.d.ts:18,36,45,69` · `features/Sorting/sorting-types.d.ts:100` · `public.api.d.ts:73,108,112` |
| `EmptyState` + slots | `content` | `size="small"` | `content/empty-state/EmptyState.d.ts:6-12` |
| `Accordion` (Detalhes da análise) | `content` | como hoje | `content/accordion/Accordion.d.ts:6` |
| `Skeleton` | `content` | `height`, `width` | `content/skeleton/Skeleton.d.ts:32` |

### Tela 2 · Camada

| Componente | Subpath | Props usadas | `.d.ts` |
|---|---|---|---|
| `HealthIndicator`, `.Label` | `content` | `status: 'ideal'｜'warning'｜'critical'｜'neutral'` | `content/health-indicator/health-indicator-types.d.ts:18` |
| `Chip` (pilar) | `content` | `color="neutral"`, `size="condensed"` | `content/chip/types/chip.d.ts:23,38` |
| `Button` (vizinhas) | `buttons` | `as={RouterLink}` não verificado → usar `onClick` + `useNavigate` | `buttons/button/Button.d.ts:84` |
| `DataTable`, `ToggleButtonGroup`, `SearchInput` | — | iguais à Tela 1 | — |

### Painel do achado

Igual à v1 (`CodeSnippet` `content/code-snippet/CodeSnippet.d.ts:87`, `ExternalLink` `typography/external-link/ExternalLink.d.ts:22`, `MeterBarChart`), mais `OnionMap decorative size={72}` e `Link` para a camada.

### Tokens usados na cebola

| Token | `.d.ts` (`strato-design-tokens/colors/index.d.ts`) | Claro / escuro (de `styles/variables.css` e `variables-dark.css`) |
|---|---|---|
| `Colors.Background.Surface.Default` | `:148` | `#fff` / `#112` |
| `Colors.Background.Container.Neutral.Emphasized` | `:166` | `#ebecf0` / `#292a3e` |
| `Colors.Border.Neutral.Accent` | `:560` | `#595a7d` / `#b1b2d2` |
| `Colors.Border.Primary.Accent` | `:634` | `#464cce` / `#adb0ff` |
| `Colors.Text.Neutral.Default` | `:872` | `#2f2f4f` / `#ebecff` |
| `Colors.Charts.Status.Critical.Default` | `:1371` | `#c62239` / `#c82d40` |

**Lições da implementação anterior que continuam valendo:** charts Strato sem `height` explícito colapsam para 0 px; `AppHeader.Logo` fica dentro de `AppHeader.Navigation`; `onActiveRowChange` pode receber um updater; tema por `useCurrentTheme()`.

## Visualização — teste de monotonia

| Painel | Componente | Por que este |
|---|---|---|
| Camadas | `OnionMap` (SVG) | Contenção ordinal de 5 itens; peça de marca e navegação (§9.1) |
| Score | número em tipografia | Um escalar não precisa de gráfico |
| Pilares | `MeterBarChart` ×3 | Três valores na mesma escala 0–100 |
| Mudanças | números + rótulos-link | 4 contagens; servem de atalho de filtro |
| Achados | `DataTable` | Lista de trabalho ordenável, com linha interativa |
| Detectores da camada | lista com `HealthIndicator` | Estado discreto por item |

Tipos distintos na tela: 5. Camada de manchete presente: ✅ (cebola + score).

---

## 14. Microcopy nova ou alterada (`ui/app/i18n/messages.ts`)

| Chave | pt-BR | en |
|---|---|---|
| `today.subtitle.lastScan` *(alterada)* | Última análise {ago} | Last analysis {ago} |
| `layers.title` | Camadas | Layers |
| `layers.subtitle` | De fora para dentro. Selecione para descascar. | From the outside in. Select a layer to peel it. |
| `layers.nav.aria` | Camadas do ambiente | Environment layers |
| `layers.all` | Ambiente inteiro | Whole environment |
| `layers.position` | Camada {n} de 5, de fora para dentro | Layer {n} of 5, from the outside in |
| `layers.findings` | {n, plural, =0 {0 achados} one {# achado} other {# achados}} | {n, plural, =0 {0 findings} one {# finding} other {# findings}} |
| `layers.criticals` | {n, plural, one {# crítico} other {# críticos}} | {n} critical |
| `layers.share` | {n}% da penalidade | {n}% of the penalty |
| `layers.state.blind` | Sem medição | Not measured |
| `layers.state.partial` | {ok} de {total} detectores mediram | {ok} of {total} detectors measured |
| `layers.state.unknown` | cobertura desconhecida | coverage unknown |
| `layers.legend` | Cor = participação na penalidade aberta. Hachura = sem medição. | Colour = share of the open penalty. Hatching = not measured. |
| `layers.legend.less` / `.more` | menor / maior | lower / higher |
| `layers.ring.title` | {layer}: {findings}, {share}% da penalidade | {layer}: {findings}, {share}% of the penalty |
| `layers.ring.title.blind` | {layer}: sem medição | {layer}: not measured |
| `score.outOf` | de 100 | out of 100 |
| `score.confidence` | {ok} de {total} detectores mediram | {ok} of {total} detectors measured |
| `score.confidence.hint` | O score não sobe enquanto um detector não mede. | The score cannot rise while a detector is not measuring. |
| `pillars.title` | Pilares — o que compõe o score | Pillars — what makes up the score |
| `pillars.detail` | {n, plural, =0 {sem achados} one {# achado} other {# achados}} · penalidade {penalty} | {n, plural, =0 {no findings} one {# finding} other {# findings}} · penalty {penalty} |
| `pillars.show` | ver | show |
| `pillars.show.aria` | Ver os achados de {pillar} | Show {pillar} findings |
| `changes.title` *(alterada)* | Desde a última análise | Since the last analysis |
| `changes.unknown` · `status.UNKNOWN` *(alteradas)* | Não reavaliados · Não reavaliado | Not re-checked |
| `changes.unknown.hint` *(alterada)* | Estavam abertos e o detector não mediu nesta análise. Não contam como resolvidos. | They were open and the detector did not measure this time. They do not count as resolved. |
| `priorities.title.scope` | Prioridades · ambiente inteiro | Priorities · whole environment |
| `priorities.title.layer` | Achados · {layer} | Findings · {layer} |
| `priorities.subtitle` *(alterada)* | Ordenados pela penalidade. Selecione um achado para ver a prova. | Sorted by penalty. Select a finding to see the evidence. |
| `filter.status` | Status | Status |
| `filter.status.open` | Abertos {n} | Open {n} |
| `filter.status.new` | Novos {n} | New {n} |
| `filter.status.persisting` | Persistentes {n} | Persisting {n} |
| `filter.status.resolved` | Resolvidos {n} | Resolved {n} |
| `filter.status.unknown` | Não reavaliados {n} | Not re-checked {n} |
| `filter.pillar` | Pilar | Pillar |
| `filter.pillar.all` | Todos os pilares | All pillars |
| `col.pillar` | Pilar | Pillar |
| `col.detector` | Detector | Detector |
| `resolved.truncated` | Mostrando {visible} de {total} resolvidos. | Showing {visible} of {total} resolved. |
| `layer.summary` *(alterada)* | {findings, plural, one {# achado aberto} other {# achados abertos}} · {share}% da penalidade aberta · {ok} de {total} detectores mediram | {findings, plural, one {# open finding} other {# open findings}} · {share}% of the open penalty · {ok} of {total} detectors measured |
| `layer.detectors.title` | Detectores desta camada | Detectors in this layer |
| `layer.detectors.subtitle` | O que foi analisado aqui, em qual pilar pesa e o que cada um encontrou. | What was analysed here, which pillar it weighs on and what each one found. |
| `layer.detectors.withFindings` | Com achados ({n}) | With findings ({n}) |
| `layer.detectors.blind` | Não mediu ({n}) | Did not measure ({n}) |
| `layer.detectors.clean` | Mediram e não encontraram nada ({n}) | Measured and found nothing ({n}) |
| `layer.detector.result` | {n, plural, one {# achado} other {# achados}} · penalidade {penalty} | {n, plural, one {# finding} other {# findings}} · penalty {penalty} |
| `layer.detector.none` | Sem achados | No findings |
| `layer.prev` / `layer.next` | ← {layer} / {layer} → | ← {layer} / {layer} → |
| `layer.prev.aria` / `layer.next.aria` | Camada mais externa: {layer} / Camada mais interna: {layer} | Outer layer: {layer} / Inner layer: {layer} |
| `layer.blind.title` | {layer} não foi medida nesta análise | {layer} was not measured in this analysis |
| `layer.blind.description` | Nenhum detector desta camada devolveu dados. Camada hachurada significa sem medição, nunca "limpa". | No detector in this layer returned data. A hatched layer means not measured, never "clean". |
| `layer.empty.clean` | Nada para priorizar em {layer}. Os detectores desta camada mediram e não encontraram problemas. | Nothing to prioritise in {layer}. The detectors in this layer measured and found no problems. |
| `health.NOT_OK` | Não mediu | Did not measure |
| `finding.where` | Onde está na cebola | Where it sits in the onion |
| `finding.where.layer` | Camada {n} de 5 · {layer} | Layer {n} of 5 · {layer} |
| `finding.where.detector` | Detector {id} · {title} | Detector {id} · {title} |
| `finding.where.pillar` | Pilar | Pillar |
| `scan.progress.title` *(alterada)* | Analisando as 5 camadas, de fora para dentro | Analysing the 5 layers, from the outside in |
| `scan.progress.description` *(alterada)* | {total} detectores · costuma levar alguns segundos. O resultado anterior continua visível abaixo. | {total} detectors · usually takes a few seconds. The previous result stays visible below. |
| `empty.firstRun.title` *(alterada)* | Ainda não há nenhuma análise | There is no analysis yet |
| `empty.firstRun.description` *(alterada)* | O BLOOM analisa o ambiente em 5 camadas, de fora para dentro, com {total} detectores. A primeira análise vira a linha de base. | BLOOM analyses the environment in 5 layers, from the outside in, with {total} detectors. The first analysis becomes the baseline. |
| `rebuilt.title` | Resultado recuperado do histórico | Result recovered from history |
| `rebuilt.description` | Os achados estão completos, mas a cobertura por detector e as mudanças desde a análise anterior não foram guardadas. Rode uma análise para atualizar. | The findings are complete, but per-detector coverage and the changes since the previous analysis were not stored. Run an analysis to refresh. |
| `detector.D01` | Fontes de fadiga de alertas | Top alert fatigue sources |
| `detector.D02` | Alertas recorrentes | Recurring alerts |
| `detector.D03` | Erros recorrentes em logs | Most recurrent log errors |
| `detector.D04` | Infraestrutura acima de 90% | Infrastructure above 90% |
| `detector.D05` | Problemas abertos há mais de 24 h | Problems open for more than 24h |
| `detector.D07` | Vulnerabilidades críticas abertas há mais de 7 dias | Critical vulnerabilities open >7d |
| `detector.D08` | Workflows que mais falham | Most failing workflows |
| `detector.D09` | SLOs mais afetados | Most affected SLOs |
| `detector.D10` | Telas móveis com pior experiência | Mobile views with worst experience |
| `detector.D11` | Conexões de rede degradadas | Degraded network connections |
| `detector.D12` | Pods com mais reinícios | Pods with most restarts |
| `detector.D13` | Chamadas externas mais lentas | Slowest external API calls |
| `detector.D14` | Pior desempenho de banco | Worst database performance |
| `detector.D15` | Pior desempenho de teste sintético | Worst synthetic test performance |

Chaves que **saem**: `hurts.*`, `coverage.*`, `banner.blind.*`, `banner.baseline.*`, `filter.severity`, `filter.onlyNew`. Unificar "scan" → "análise" em todo texto pt-BR voltado ao usuário.

---

## 15. As mudanças, em ordem de prioridade

1. **Cartão "Camadas" com a cebola e a lista de escopos**, persistente em `/` e `/camadas/:slug` (§3, §6.1, §9).
2. **Fundir Hoje e Camada numa página com escopo**; a rota de camada só troca o conteúdo da direita (§2.3).
3. **Filtro de status na tabela com as contagens nos rótulos**, incluindo Resolvidos e Não reavaliados — hoje inalcançáveis (§4.2).
4. **Cartão do score em três subgrupos**: veredito + confiança · pilares com seus penalizadores e "ver" · mudanças como atalhos (§4.1).
5. **`pillar` no `FindingRow`**, coluna Pilar e filtro de pilar (§8).
6. **"Detectores desta camada"** agrupados por resultado, no lugar do acordeão e do cartão Cobertura (§5).
7. **Vocabulário**: "Não reavaliado" para o achado, "Não mediu" para o detector, "Sem medição" só para camada/pilar; "análise" em vez de "scan" (§2.4, §14).
8. **Bloco "Onde está na cebola"** no painel do achado (§6.3).
9. **Estados**: snapshot reconstruído, camada sem medição/parcial, resolvidos truncados; remover os banners permanentes (§6.2, §7).
10. **Marca**: `BloomMark` e `BloomLoader` com a geometria nova; estado vazio com a cebola (§10.4). Os SVGs em `ui/assets` já estão trocados.

## Custo (DPS)

Sem mudança: nenhuma query nova, nenhuma chamada nova. A página continua fazendo uma chamada a `get-last-scan` ao abrir.

## Segurança

Sem segredo novo, sem chamada externa, sem dado persistido novo, sem entrada do usuário chegando a DQL. A busca filtra em memória.

## Docs impact (R12)

| Alvo | Mudança |
|---|---|
| `docs/13-ux-spec.md` | Reescrever §§ de telas para o modelo cebola + escopo; errata apontando para esta spec |
| `docs/50-guia-de-interpretacao.md` | Novo vocabulário (Não reavaliado / Não mediu / Sem medição); como ler a cebola (cor = participação, hachura = sem medição) |
| `docs/21-adr/ADR-005-tema.md` | Errata: o roxo de marca passa a preencher a cebola da tela (peça de marca); status continua em tokens Strato |
| `README.md` | Capturas e a descrição da tela inicial; ícone novo |
| `CHANGELOG.md` | `0.6.0` — "A tela inicial agora é a cebola: cinco camadas de fora para dentro. Resolvidos e não reavaliados podem ser listados. Ícone novo." |

## Evidências

| Afirmação | Fonte | Verificado |
|---|---|---|
| `Finding` carrega `pillar`, `layer`, `status`, `penalty`, `evidenceDql`, `deeplink` | `api/core/types.ts:28-45` | ✅ lido |
| `pillar` é persistido e relido | `api/core/persistence.ts:199,346` | ✅ lido |
| A UI descarta `pillar` | `ui/app/state/types.ts:49-64` | ✅ lido |
| `layers[x].findings/criticals` contam só NEW + PERSISTING | `api/run-scan.function.ts:100-114` | ✅ lido |
| `catalog` traz `layer`, `pillar`, `health`, `findings` por detector | `api/run-scan.function.ts:117-124` · `api/core/types.ts:174-181` | ✅ lido |
| Mapa detector → camada/pilar | `api/core/registry.ts:52-68` | ✅ lido |
| Reconstrução pelo Grail zera `layers`, `counts` e `catalog` | `api/get-last-scan.function.ts:10-23,38-62` | ✅ lido |
| Cache corta em 300 por penalidade | `api/core/persistence.ts:147,218-224` | ✅ lido |
| `RESOLVED` tem penalidade 0 e fica em `findings` | `api/core/delta.ts:81` | ✅ lido |
| `HistoryEntry` não tem dado por camada | `api/core/persistence.ts:40-62` | ✅ lido |
| `PageLayout.Sidebar` existe e colapsa abaixo de 960 px | `layouts/page-layout/PageLayout.d.ts:21` · `sidebar-layout/slots.d.ts:23-26` | ✅ lido |
| `Surface` aceita `selected` | `layouts/surface/surface-types.d.ts:26` | ✅ lido · ❓ aparência em runtime |
| `DataTable` tem `subRows` | `tables/DataTable/features/SubRows/sub-rows-types.d.ts:12` | ✅ lido · ❓ com `interactiveRows` em runtime |
| `ToggleButtonGroup` com `Item` | `forms/toggle-button-group/ToggleButtonGroup.d.ts:15,38-41` | ✅ lido (e já em uso em `PrioritiesTable.tsx:158`) |
| `Link` é polimórfico (`as`) | `typography/link/Link.d.ts:13` | ✅ lido (e já em uso em `WhereItHurts.tsx:55`) · ❓ `as="button"` |
| Tokens e valores light/dark | `strato-design-tokens/colors/index.d.ts` (linhas em §13) · `styles/variables.css` · `styles/variables-dark.css` | ✅ lido |
| Lista de charts instalados | `ls node_modules/@dynatrace/strato-components/charts` | ✅ |
| Ícone legível em 16–128 px nos dois fundos | `design/icon-v2-ramp.png` (Chromium via Playwright, DPR 1) | ✅ renderizado e inspecionado por mim |
| Ícone no launcher real do Dynatrace | — | ❓ não verificado |
| Layout, cebola e estados em light/dark | mocks HTML com dados fictícios | ✅ renderizado · ❓ não é o bundle real |
| Animação do loader | — | ❓ só especificada |
| Contraste das pílulas | calculado a partir dos hex dos tokens | ❓ não medido em tela |

## Perguntas abertas

Nenhuma bloqueia o build. Ficam registradas duas decisões que o dono pode reverter sem custo estrutural: (1) a cor da cebola codifica participação na penalidade (alternativa: pior severidade, §9.3); (2) o achado `UNKNOWN` passa a se chamar "Não reavaliado" (§2.4).
