# Spec — Redesign da interface e da marca do BLOOM

**Status:** ✅ implementado em `0.5.1` (2026-12-02) — escopo só de UI, sem mudança de API.
**Decisões tomadas na implementação:** Q1 `AppHeader` adotado · Q2/Q3/Q4/Q8 adiados (exigem mudança de API; a UI usa progresso indeterminado, erro genérico com a mensagem real e o `deeplink` como link externo) · Q5 marca sólida adotada (teste de leitura com usuários continua pendente) · Q6 não se aplica (não há seletor no código) · Q7 segue `getLanguage()`, pt-BR e en, fallback en · Q9 (a)(b)(c) adotados.
**Data:** 2026-12-02
**App:** `BLOOM for Dynatrace`
**Entra na versão:** `0.5.0`, bump `MINOR`. É mudança visível de UI e de marca, sem scope novo e sem quebra de contrato de dados. Se o item Q3 (discriminar "sem permissão" na app function) for aprovado e mudar o shape da resposta, o bump continua `MINOR`, porque o campo é aditivo.
**Figma:** https://www.figma.com/design/E7RUNCZrvHiXqHIN32E0QV (arquivo "BLOOM for Dynatrace — Redesign")

| Página | Quadros (node-id) |
|---|---|
| `Logo` | Rampa 16→128 px em shell claro e escuro, mono em 4 cores, antes → depois (`2:2`) |
| `Fundamentos` | Tokens Strato usados, em Light (`3:2`) e Dark (`3:74`). Variáveis locais "Strato tokens (espelho)" com os modos Light/Dark |
| `Telas` | Componentes-espelho (`4:16`) · Hoje Light/Dark (`5:2` / `5:266`) · Camada + detalhe do achado Light/Dark (`6:96` / `6:168`) · Histórico Light/Dark (`7:124` / `7:327`) · Estados Light/Dark (`7:530` / `7:593`) |

> **Limite de fidelidade:** a conta Figma não tem biblioteca Strato (`get_libraries` lista só kits da comunidade: Material 3, Simple Design System e Apple; `search_design_system` para "Strato" e "dt-colors" voltou vazio). Os mocks usam **componentes locais que espelham** os do Strato. Cada um traz na descrição o nome do componente real e o `.d.ts`, e as cores estão ligadas a variáveis com os valores light/dark lidos de `strato-design-tokens`. Eles mostram estrutura, hierarquia e copy, **não** a aparência pixel-exata do Strato. O gauge, o gráfico de linha e o skeleton são desenhos aproximados.
**Pacotes verificados:** `@dynatrace/strato-components@3.10.0` · `@dynatrace/strato-design-tokens@1.5.2` · `@dynatrace/strato-icons@2.4.0` · `dt-app@1.13.1`. O inventário da skill foi escrito contra a 3.11.3. Tudo aqui foi conferido contra a **3.10.0 instalada**.

> **Como ler este documento.** O que é **verificado** traz o caminho do `.d.ts` (ou do arquivo) no log de evidências. O que é **proposta** está marcado como proposta. O que depende de mudança de API aparece em *Perguntas abertas*. Caminhos `.d.ts` são relativos a `node_modules/@dynatrace/`.

---

## Objetivo

Fazer o SRE sair da tela, em menos de 1 minuto, sabendo **as 3 coisas que vai atacar hoje e o quanto confiar no número**, e abrir qualquer achado até a DQL que o reproduz. Hoje isso não é possível: o drawer de achado especificado em `docs/13-ux-spec.md` §4.2 **não existe no código**. O `LayerView` aceita `onSelect`, mas o `Dashboard` nunca o passa (`ui/app/components/LayerView.tsx:107`, `:400`; `ui/app/pages/Dashboard.tsx:429-439`), então UC-05 e UC-08 estão quebrados.

## Não-objetivos

- Nenhuma DQL nova, nenhum detector novo e nenhuma mudança de score. `docs/12-scoring.md` permanece intocado.
- **Nenhum scope novo.** O `app.config.json` atual é suficiente para tudo que está aqui, exceto o campo `icon` (§10), que não é scope.
- Ação corretiva, alertas e agendamento continuam fora (PRD §5).
- Esta spec **não** altera código. É o contrato para a fase de build.

## Dados

**Nenhuma query nova, nenhum scope novo.** As telas consomem só o que as app functions já devolvem: `get-last-scan`, `run-scan` e `get-history` (tipos em `ui/app/pages/Dashboard.tsx:29-55`, `ui/app/pages/History.tsx:18-43` e `api/core/types.ts:28-45`).

**Achado relevante:** o `Finding` da API já carrega `evidenceDql`, `deeplink`, `firstSeen`, `lastSeen`, `ageHours` e `entity.type` (`api/core/types.ts:28-45`). O cache no app state guarda os objetos `Finding` completos, só cortados para o top 300 por penalidade (`api/core/persistence.ts:218-224`), e o baseline lido é `Finding[]` (`:238-242`). O tipo `FindingRow` da UI descarta esses campos (`ui/app/components/LayerView.tsx:62-73`). O painel de detalhe (§5.3) só precisa **parar de jogar fora** o que já chega. ⚠️ Verificado por leitura de código, não por inspeção de uma resposta real. A decomposição S×W×A×I da penalidade **não** está no `Finding` (só `penalty`); mostrá-la exigiria campo novo (Q8).

| Verificação | Resultado |
|---|---|
| DQL executada em tenant | n/a — esta spec não cria DQL |
| Escopos novos | nenhum |

## Escopos

Sem mudança. Os 14 escopos atuais permanecem.

---

## 1. Diagnóstico em uma página

Nove achados da auditoria, por gravidade:

1. **O fluxo principal termina num beco.** Os achados parecem clicáveis (cursor, `<button>`), mas não abrem nada (`LayerView.tsx:398-414`). Viola Nielsen #1 (visibilidade do status), #3 (controle) e o próprio PRD (UC-05, UC-08).
2. **Os achados ficam escondidos atrás de acordeões recolhidos.** As 5 camadas começam fechadas (`Dashboard.tsx:223-225`), então a lista "Oportunidades" do PRD (§3, passo 5) **não aparece na primeira dobra**. A pergunta do produto, "o que priorizar hoje?", exige 5 cliques para ser respondida.
3. **Erro de scan é engolido.** `runScan` usa `try/finally` sem `catch` e sem checar `res.ok` (`Dashboard.tsx:239-248`). Uma falha vira uma promise rejeitada em silêncio, a tela volta ao estado anterior e o usuário não fica sabendo de nada (Nielsen #9).
4. **Contraste reprovado no modo claro.** Verde, âmbar e coral do BLOOM usados como **texto** ficam em 2,14:1, 1,77:1 e 2,99:1 sobre branco (§8.1). O ux-spec §6 e o ADR-005 afirmam "AA verificado", e isso não se sustenta.
5. **O tema segue o sistema operacional, não o Dynatrace** (inferido da leitura do código; não observado em tenant). `useBloomTheme` lê `getTheme()` uma vez e só ressincroniza quando a *media query do SO* muda (`ui/app/theme/bloom-tokens.ts:124-133`). Se o usuário troca o tema no Dynatrace, o BLOOM não acompanha. O Strato 3.10 tem `useCurrentTheme()` (`strato-components/core/hooks/useCurrentTheme.d.ts`), e os tokens Strato já são `var(--dt-colors-…)`, que trocam sozinhos. **Isso resolve o ADR-005 sem código de sincronização.**
6. **`Page` está deprecado.** `App.tsx:15` usa `Page`, e o `.d.ts` marca `@deprecated … use PageLayout instead` (`strato-components/layouts/page/Page.d.ts:8-9,22-23`).
7. **Vocabulário inconsistente:** finding / opportunity / bottleneck / probe / detector / P1 / blind, em inglês, num app cujos documentos são em pt-BR. O `react-intl` está nas dependências (`package.json`), mas não é usado em nenhum arquivo de `ui/`.
8. **UNKNOWN é invisível.** O PRD UC-03 exige `resolved/new/persisting/unknown` visíveis e somando o total, mas `unknown` só aparece no rodapé de 11 px (`Dashboard.tsx:450-455`).
9. **O app reimplementa o design system:** botões, toggle, input, tabela, chips, barras e gráfico de linha feitos à mão, com cerca de 40 hex literais. Viola R3 e cria a maior parte dos problemas de foco e contraste.

---

## 2. Auditoria por tela

Legenda da coluna "Princípio": **N1–N10** = heurísticas de Nielsen; **G-** = Gestalt; **W-** = critério WCAG 2.2.

### 2.1 Shell / App

| Princípio | Problema atual (arquivo:linha) | Mudança proposta |
|---|---|---|
| N4 Consistência e padrões | `Page` deprecado (`ui/app/App.tsx:15-22`) | `PageLayout` + `PageLayout.Content` + `PageLayout.Details` (`layouts/page-layout/PageLayout.d.ts`) |
| N4 / N6 Reconhecer em vez de lembrar | A navegação entre telas é um `<Link>` estilizado à mão, "Score history" / "← Dashboard" (`Dashboard.tsx:307-320`, `History.tsx:112`). Não há indicação de onde o usuário está | `AppHeader` com `AppHeader.Navigation`/`NavigationItem isSelected` (`layouts/app-header/AppHeader.d.ts:37-38`, `Navigation.d.ts:22`). **Decisão aberta Q1**: contraria a Regra 1.3.6/ADR-005 como estão escritos hoje |
| N4 | O tema não acompanha o Dynatrace (`bloom-tokens.ts:124-133`) | Cores via `@dynatrace/strato-design-tokens/colors` (CSS vars). Onde o modo precisar ser lido em JS: `useCurrentTheme()` |
| W 1.4.3 | Fonte `Roboto` cravada em cerca de 30 estilos inline. O Strato usa `DynatraceFlow,Roboto,…` (`strato-design-tokens/typography/index.d.ts`, valor default) | Remover `font:` inline e usar `Heading`, `Text textStyle`, `Paragraph` |

### 2.2 Dashboard → "Hoje"

| Princípio | Problema atual (arquivo:linha) | Mudança proposta |
|---|---|---|
| N8 Estética minimalista / G-Figura-fundo | O lockup BLOOM com 26 px de altura disputa com o título (`Dashboard.tsx:286`). A identidade aparece duas vezes (lockup + chip do gauge) | A marca fica no `AppHeader.Logo`/`AppIcon`. O `TitleBar.Title` passa a responder à pergunta: **"O que priorizar hoje"** |
| N1 Visibilidade do status | "Updated 14h ago · from cache" em 12 px cinza (`Dashboard.tsx:298-302`). Frescura é informação crítica (UC-01) | `TitleBar.Subtitle` com ambiente · **"Último scan há 14 h"** e `Tooltip` com o horário absoluto. Acima de 24 h: `MessageContainer variant="warning"` "Os dados têm mais de 24 h. Rode uma análise antes de decidir." |
| N1 / N9 | Scan em andamento: um loader de 64 px e "Running 14 detectors…", sem progresso real (`Dashboard.tsx:327-332`) | Mantém o **loader da marca** (o único lugar onde ele aparece) + `ProgressBar value="indeterminate"` com texto honesto "Rodando 14 detectores · costuma levar ~2 s". Progresso por detector **depende de API (Q2)** |
| N9 Recuperação de erros | Falha de `run-scan` engolida (`Dashboard.tsx:239-248`). Erro de leitura em texto coral solto (`:340-344`) | `MessageContainer variant="critical"` com título, causa real e `MessageContainer.Actions` → "Tentar de novo". O snapshot anterior continua visível embaixo |
| G-Proximidade / G-Região comum | 4 cards de mesmo peso: score + 3 contadores (`Dashboard.tsx:370-417`). O score, que é o cabeçalho, tem o mesmo tamanho que "Still open" | Grade 12 col: **Score (5 col)** com `GaugeChart` + `MeterBarChart` ×3 para os pilares; **"Desde o último scan" (7 col)** com `SingleValueGrid` de 4 valores: Novos · Resolvidos · Persistentes · **Sem medição** |
| N2 Correspondência com o mundo real | "Bottlenecks removed" (`:403`) promete mais do que o dado sustenta. O dado é *fingerprint que não voltou com o detector OK* | "Resolvidos", com `Tooltip` "O detector rodou e o problema não voltou" |
| N1 / PRD UC-03 | `unknown` só no rodapé (`:450-455`) | 4º valor no `SingleValueGrid`: **"Sem medição"**, com descrição "Estavam abertos, mas o detector não conseguiu medir agora" |
| N8 / G-Continuidade | Barras de 4 px com "N% of …" em cada card (`:148-183`) repetem a mesma informação em outra forma | Remover. A proporção vai para o `Tooltip` do valor |
| N7 Eficiência / PRD §3.5 | A lista priorizada não existe na primeira dobra. Está dentro de acordeões recolhidos (`:223-225`) | **"Prioridades"**: `DataTable` com as top-N por penalidade, visível sem clique, `interactiveRows` → abre o detalhe (§5.3) |
| G-Similaridade | `FilterBar` caseiro: input, 5 botões de severidade e toggle "New only" (`FilterBar.tsx:44-195`) | `SearchInput` + `ToggleButtonGroup` (severidade) + `Switch` ("Só novos") em `DataTable.Toolbar` |
| N6 | O rodapé técnico mistura scanId, duração, GB, persistência, baseline e contadores numa linha de 11 px (`Dashboard.tsx:441-456`) | "Detalhes do scan" em `Accordion` recolhido no fim da página, como pares rótulo/valor (`Text textStyle="small"`) |
| W 4.1.3 Mensagens de status | `Banner role="status"` sem título (`Dashboard.tsx:189-217`) | `MessageContainer` com `MessageContainer.Title` + `Description` |

### 2.3 Layer View → "Onde dói" + detalhe de camada

| Princípio | Problema atual (arquivo:linha) | Mudança proposta |
|---|---|---|
| N2 | Badge "9 P1" (`LayerView.tsx:306`). "P1" não existe no modelo, que usa critical/high/medium/low | Rótulo "**9 críticos**" |
| N4 | "8/8 probes" (`:288`). "Probe" é sinônimo não declarado de "detector" | "8 de 8 detectores" |
| G-Similaridade (cor) | A cor da barra muda por camada: vermelho se houver crítico, âmbar se houver achado, verde se limpo (`:266-273`). Comprimento e matiz codificam coisas diferentes na mesma marca | `TopList` "Participação na penalidade" ordenada por valor. A cor fica neutra e a severidade vai num `Chip` ao lado |
| G-Fechamento / regra "não medi ≠ limpo" | Tracejado + opacidade 0,6 (`:225-228`) é a única pista de "não medido", e opacidade reduz contraste (W 1.4.3) | Linha "não medido" com `ViewOffIcon` + texto **"Sem medição"** + `HealthIndicator status="neutral"`. Nada de opacidade |
| N3 Controle | Camada sem detector fica `disabled` (`:207`), um botão morto sem explicação | Sempre navegável. O detalhe explica *por quê* não há detector |
| N6 | 5 ícones de camada desenhados à mão (`icons.tsx:73-112`) com cores de lavanda sem semântica (`LayerView.tsx:37-43`) | `UserSessionsIcon`, `ApplicationsIcon`, `DatabaseIcon`, `NetworkIcon`, `HostsIcon` (strato-icons), monocromáticos |
| Detalhe | Detectores de uma camada só aparecem dentro do acordeão | Rota **`/camadas/:camada`**: `TitleBar` com `Breadcrumbs` ("Hoje › Applications"), `Accordion` por detector com `HealthIndicator` + `DataTable` dos achados |

### 2.4 Score Gauge

| Princípio | Problema atual | Mudança proposta |
|---|---|---|
| R3 | Anel SVG à mão + contagem de 900 ms (`ScoreGauge.tsx:28-53,147-169`) | `GaugeChart value min={0} max={100}` (`charts/gauge/types/gauge-chart.d.ts:18,23,86`). A contagem animada sai: a animação de 900 ms atrasa a leitura do número que é o cabeçalho |
| N2 | O delta mostra "no change" ou "baseline established" em 11 px dentro do anel (`:98-99`) | `SingleValue` com `SingleValue.Trend` (`direction`, `value`, `label`) ao lado do gauge: "+4 desde o último scan"; primeiro scan: **"Linha de base"** |
| W 1.4.3 | "N/14 detectors healthy · 1 blind" em âmbar 11 px (`:212-218`): 1,77:1 | `HealthIndicator status="warning"` + "13 de 14 detectores mediram" |
| §9.2 scoring | Os sub-scores com 1 casa decimal estão certos, mas em `UPPERCASE` 11 px | `MeterBarChart` por pilar, `value` com 1 casa via `formatter`, rótulo "Confiabilidade 57,7". Pilar nulo: "Sem medição", sem barra |

### 2.5 Histórico

| Princípio | Problema atual (arquivo:linha) | Mudança proposta |
|---|---|---|
| R3 / R7 | Gráfico de linha SVG à mão, sem eixo X, `minWidth 420` com scroll (`History.tsx:225-279`) | `TimeseriesChart` com `Timeseries[]` (`datapoints[].start: Date`), `gapPolicy="gap"` (`charts/core/types/gap-policy.d.ts:31`), para que lacunas não sejam interpoladas (ux-spec §5) |
| G-Similaridade (cor) | Sub-scores coloridos com cores de **status**: confiabilidade=coral, eficiência=âmbar, higiene=verde (`:69-71`). Confiabilidade parece "crítica" sempre | Paleta categórica do Strato (charts decidem a cor). Status só para status |
| N1 | Scans com detector cego aparecem na série como pontos normais | `TimeseriesChart.Annotations` marca os scans com cobertura < 14/14: "2 detectores sem medição" |
| N9 / estados | Erro em texto coral; histórico vazio dentro de um card | `TimeseriesChart.ErrorState` / `EmptyState` com `VisualPreset context="chart"` |
| R3 / W 1.3.1 | `<table>` à mão com 13 colunas, abreviações "Rel/Eff/Hyg/Δ/Probes" e `✕` (`:305-385`) | `DataTable sortable` com cabeçalhos por extenso, `columnType: 'meterbar'` para cobertura (`tables/DataTable/features/ColumnTypes/column-types-types.d.ts:11,211`), `DataTable.Pagination`, `DataTable.DownloadData` |
| N2 | "Kept in app state · up to 500 scans · not queryable by DQL" (`:126`) contradiz o comentário `:4-6` e o `app.config.json`, que **tem** `storage:events:write` | `Paragraph` neutro, com texto correto conforme `persistence.grail` (§6) |

---

## 3. Nova arquitetura de informação

### 3.1 Modelo mental: três perguntas, três profundidades

```
Nível 1 · Hoje          "O que priorizar e quanto confiar?"   → rota /
Nível 2 · Camada        "Por que esta camada dói?"            → rota /camadas/:camada
Nível 3 · Achado        "Qual é a prova e onde eu ajo?"       → PageLayout.Details (painel lateral, sem trocar rota)
Lateral · Histórico     "A curva sobe ou desce?"              → rota /historico   (persona P2)
```

O painel de achado é **lateral** (`PageLayout.Details`, `layout: 'split' | 'overlay'`, verificado em `layouts/page-layout/details-layout/DetailsLayoutContext.d.ts:6`) para que a lista continue à vista. O SRE vai e volta entre os achados sem perder o lugar.

### 3.2 Hierarquia da tela "Hoje" (ordem de leitura em F)

```
┌ AppHeader ─ [AppIcon] BLOOM   Hoje | Histórico                        [?] Como ler ┐
├ TitleBar ─ O que priorizar hoje                                [▶ Rodar análise] ─┤
│            prod-eu-central · Último scan há 14 h · 14 de 14 detectores             │
├ MessageContainer (condicional: degradado / dados velhos / linha de base / erro) ──┤
├──────────────── 5 col ──────────────┬──────────────── 7 col ──────────────────────┤
│ Bloom Score                         │ Desde o último scan                         │
│  GaugeChart 76   ▲ +4               │  SingleValueGrid                            │
│  MeterBar Confiabilidade 57,7       │  Novos 3 · Resolvidos 5 · Persistentes 11   │
│  MeterBar Eficiência     93,3       │  · Sem medição 0                            │
│  MeterBar Higiene        95,0       │                                             │
├─────────────────────────────────────┴─────────────────────────────────────────────┤
│ Prioridades (14)   [SearchInput] [Todas|Crítica|Alta|Média|Baixa] [Só novos ◯]     │
│ DataTable — Severidade · Achado (título + impacto) · Camada · Status · Há · Pen.  │
├──────────────── 7 col ──────────────┬──────────────── 5 col ──────────────────────┤
│ Onde dói — TopList por camada       │ Cobertura — 14 HealthIndicator (D01…D15)    │
├─────────────────────────────────────┴─────────────────────────────────────────────┤
│ ▸ Detalhes do scan (Accordion recolhido)                                           │
└────────────────────────────────────────────────────────────────────────────────────┘
```

Racional da hierarquia:

- **A lista sobe para a 3ª posição.** O PRD diz que "o delta é a informação". O score e o delta ocupam uma faixa só, e a lista vem logo depois. Isso responde à pergunta do produto na primeira dobra em 1280×800.
- **"Onde dói" desce.** É contexto para a lista, não a resposta.
- **Gestalt de região comum:** cada bloco é um `Surface` (`elevation="flat"` no claro). No escuro a hierarquia vem da superfície, conforme ADR-005, e o `Surface` do Strato já resolve isso pelo tema.

---

## 4. Decisão: o que migra para o Strato e o que fica como marca

| Hoje | Decisão | Justificativa |
|---|---|---|
| `bloom-tokens.ts`: 11 cores em hex, light e dark (`:29-54`) | **Migra** para `strato-design-tokens/colors`. Mapeamento na §4.1 | O Strato troca de tema sozinho (CSS vars). Os tokens de status do Strato passam AA como texto nos dois modos, e os do BLOOM falham no claro (§8.1). Corrige o bug de tema (§1.5) |
| `--bloom-primary` `#7C5CFC` / `#9B87FF` | **Fica, mas restrito à marca**: ícone do app, `BloomMark` no header e loader de scan | O roxo como texto passa por pouco (4,38:1 no claro, abaixo de 4,5). Interação (botão, foco, link) passa a ser do Strato: `Button variant="accent"` já usa a cor de interação da plataforma. A regra "roxo = marca e interação" vira **"roxo = marca"** |
| `RADIUS`, `SPACE`, `elevation()` | **Migram** para `Surface` (`elevation: 'flat' \| 'raised' \| 'floating'`, `surface-types.d.ts:36`), `Flex/Grid gap` e `strato-design-tokens/spacings` | Hoje o raio 18 (`RADIUS.xl`) destoa dos cartões da plataforma |
| `icons.tsx`: 16 ícones à mão (`:1-187`) | **Migram** para `@dynatrace/strato-icons` (tabela §4.2) | O argumento do arquivo (`:6-8`) era consistência de traço com a marca. Mas o BLOOM vive *dentro* do Dynatrace, e a consistência que o usuário percebe é com os outros apps. A skill (R3) e o `strato-components.md` pedem para reaproveitar o vocabulário de ícones da plataforma |
| `BloomMark` / `BloomLockup` (`BloomLoader.tsx:30-79`) | **Fica** (é a marca) e é redesenhado (§9). O lockup com wordmark sai da tela de conteúdo: o nome já está no `AppHeader` | — |
| `BloomLoader` (bulbo respirando) | **Fica, com escopo menor**: só para "scan em andamento". Carga inicial usa `Skeleton`/`SkeletonText` | O ux-spec §3 diz "Loading é a bulb respirando. Nunca spinner." O skeleton não é spinner e preserva o layout, o que evita salto ao pintar (S-02) |
| `ScoreGauge` | **Migra** para `GaugeChart` + `SingleValue.Trend` + `MeterBarChart` | R3. Ganha tooltip, acessibilidade e tema |
| `FilterBar` | **Migra** para `SearchInput`, `ToggleButtonGroup`, `Switch` | O toggle caseiro usa `role="switch"` em `<button>` (`FilterBar.tsx:138`) e o foco depende de `onFocus` manual |
| `LayerView` | **Migra** para `TopList` (visão geral) + `Accordion` + `DataTable` (detalhe) | — |
| Gráfico e tabela do Histórico | **Migram** para `TimeseriesChart` + `DataTable` | R3, R7 |

### 4.1 Mapa de tokens BLOOM → Strato (verificado em `strato-design-tokens/colors/index.d.ts`; valores lidos de `variables` e `variables-dark`)

| Token BLOOM | Token Strato (caminho JS) | Light | Dark | Linha no `.d.ts` |
|---|---|---|---|---|
| `--bloom-bg` | `Colors.Background.Base.Default` | `#f9f9fa` | `#19192c` | 133 |
| `--bloom-surface` | `Colors.Background.Surface.Default` | `#fff` | `#112` | 150 |
| `--bloom-surface-raised` | `Surface elevation="raised"` | — | — | `layouts/surface/surface-types.d.ts:36` |
| `--bloom-text` | `Colors.Text.Neutral.Default` | `#2f2f4f` | `#ebecff` | 874 |
| `--bloom-text-muted` | `Colors.Text.Neutral.Subdued` | `#595a7d` | `#b1b2d2` | 859 |
| `--bloom-border` | `Colors.Border.Neutral.Default` | `#dadbe4` | `#3b3b52` | 547 |
| `--bloom-critical` (texto) | `Colors.Text.Critical.Default` | `#bb0731` | `#ff999c` | 1050 |
| `--bloom-warning` (texto) | `Colors.Text.Warning.Default` | `#855400` | `#eea83f` | 1006 |
| `--bloom-success` (texto) | `Colors.Text.Success.Default` | `#2d6761` | `#6fc3ba` | 962 |
| severidade em chart | `Colors.Charts.Status.{Critical,Warning,Ideal,Neutral}.Default` | `#c62239` / `#eea53c` / `#2f6862` / `#5b5c81` | `#c82d40` / `#eea746` / `#5eb1a9` / `#a0a1c0` | 1356-1372 |
| `--bloom-primary` | **mantido** só como cor de marca (ícone, mark, loader) | `#7C5CFC` | `#9B87FF` | — |
| `--bloom-primary-soft` | **removido** | — | — | — |

Em componentes Strato, prefira a prop semântica (`color="critical"`, `variant="critical"`, `status="warning"`) ao token cru.

### 4.2 Ícones: de feitos à mão para `@dynatrace/strato-icons` (linha em `strato-icons/index.d.ts`)

| Uso | Hoje (`icons.tsx`) | Strato | Linha |
|---|---|---|---|
| Busca | `SearchIcon` | embutido no `SearchInput`; avulso: `MagnifyingGlassIcon` | 241 |
| Expandir | `ChevronIcon` | `ChevronRightIcon` / `ChevronDownIcon` (o `Accordion` já traz) | 94 / 88 |
| User Experience | `UserExperienceIcon` | `UserSessionsIcon` (alternativa `MobileIcon`, 252) | 390 |
| Applications | `ApplicationsIcon` | `ApplicationsIcon` | 26 |
| Data | `DataIcon` | `DatabaseIcon` | 128 |
| Network | `NetworkIcon` | `NetworkIcon` | 257 |
| Infrastructure | `InfrastructureIcon` | `HostsIcon` | 208 |
| Alerta | `AlertIcon` | `WarningIcon` / `CriticalIcon` | 399 / 116 |
| Resolvido | `CheckIcon` | `SuccessIcon` (ou `CheckmarkIcon`, 86) | 355 |
| Relógio / histórico | `ClockIcon` | `ClockIcon` / `HistoryIcon` | 102 / 202 |
| Sem medição | `BlindIcon` | `ViewOffIcon` | 393 |
| Tendência | `TrendUpIcon` / `TrendDownIcon` | `SingleValue.Trend` já desenha. Avulso: `ArrowUpRightIcon` / `ArrowDownRightIcon` | 46 / 33 |
| Rodar análise | — | `PlayIcon` (botão primário); `RefreshIcon` (tentar de novo) | 286 / 302 |
| Copiar DQL | — | o `CodeSnippet` traz a ação; avulso `CopyIcon` | 114 |
| Abrir no app nativo | — | `ExternalLinkIcon` | 164 |
| Sem permissão | — | `LockIcon` | 236 |
| Ajuda / como ler | — | `InformationIcon` / `HelpIcon` | 215 / — |
| Camadas (cabeçalho) | `LayersIcon` | `SmartscapeIcon` | 333 |

---

## 5. Inventário de componentes por tela

Todos os imports usam o subpath, nunca a raiz. Coluna `.d.ts`: caminho sob `node_modules/@dynatrace/strato-components/`, salvo indicação.

### 5.1 Shell (`App.tsx`, `main.tsx`)

| Elemento | Componente + props | Prova (`.d.ts`) |
|---|---|---|
| Raiz | `AppRoot` (já usado) | `core/index.d.ts` → `export { AppRoot …}` |
| Layout | `PageLayout`, `PageLayout.Header`, `PageLayout.Content`, `PageLayout.Details` (`layout`, `defaultLayout`, `onLayoutChange`, `minWidth`, `maxWidth`, `defaultWidth`) | `layouts/page-layout/PageLayout.d.ts:15-27`; `details-layout/slots.d.ts:14-46` |
| Cabeçalho do app (Q1) | `AppHeader`, `AppHeader.Logo`, `AppHeader.AppIcon` (`src?`, `alt?`), `AppHeader.Navigation`, `AppHeader.NavigationItem` (`href`, `isSelected`), `AppHeader.ActionItems` | `layouts/app-header/AppHeader.d.ts:28-38`; `app-icon/AppIcon.d.ts`; `Navigation.d.ts:20-22` |
| Tema | `useCurrentTheme(): 'light' \| 'dark'` | `core/hooks/useCurrentTheme.d.ts` |
| Idioma | `getLanguage(): string` | `@dynatrace-sdk/user-preferences/types/packages/platform/user-preferences/src/lib/get-language.d.ts:13` |
| Toasts | `ToastContainer`, `showToast` | `notifications/index.d.ts:1-3` |

### 5.2 Hoje (`/`)

| Elemento | Componente + props | Prova |
|---|---|---|
| Título | `TitleBar`, `TitleBar.Title`, `TitleBar.Subtitle`, `TitleBar.Action`, `TitleBar.Prefix` | `layouts/title-bar/TitleBar.d.ts:15-28` |
| Rodar análise | `Button variant="accent" loading={scanning}` + `Button.Prefix` → `PlayIcon` | `buttons/button/Button.d.ts:24,60,86`; `strato-icons/index.d.ts:286` |
| Frescura | `Tooltip text=…` sobre o subtítulo | `overlays/tooltip/tooltip.types.d.ts:12,49` |
| Banners | `MessageContainer variant="warning\|critical\|neutral\|primary"`, `.Title`, `.Description`, `.Actions`, `onDismiss` | `content/message-container/MessageContainer.types.d.ts:14,16`; `MessageContainer.d.ts:7-10` |
| Blocos | `Surface elevation="flat"` | `layouts/surface/surface-types.d.ts:36` |
| Grade | `Grid`, `Flex` (`gap`) | `layouts/index.d.ts:1-2` |
| Score | `GaugeChart value={n} min={0} max={100}` | `charts/gauge/types/gauge-chart.d.ts:18,23,86` |
| Delta | `SingleValue data={delta}` + `SingleValue.Trend direction value label` | `charts/core/components/single-value-renderer/types/single-value-base-props.d.ts:49`; `…/trend/types/trend-props.d.ts:12-21`; `trend-direction.d.ts:5` |
| Pilares | `MeterBarChart value={n} min={0} max={100} name formatter` | `charts/meter-bar/single-meter-bar/types/meter-bar-chart.d.ts:44,49,72,76,106` |
| Desde o último scan | `SingleValueGrid` (4 valores) | `charts/single-value-grid/SingleValueGrid.d.ts` (slots `Value`, `Trend`) — ❓ a prop `data` ainda não foi lida; confirmar antes do build |
| Cobertura | `HealthIndicator status="ideal\|warning\|critical\|neutral"` + `HealthIndicator.Label` | `content/health-indicator/health-indicator-types.d.ts:18,24`; `HealthIndicator.d.ts:7-8` |
| Lista | `DataTable data columns sortable interactiveRows onActiveRowChange variant={{rowDensity}}`, `DataTable.Toolbar`, `DataTable.EmptyState` | `tables/DataTable/public.api.d.ts:108,112,280,285`; `features/RowInteractivity/row-interactivity-types.d.ts:18,36,45`; `features/VisualVariants/visual-variants-types.d.ts:29`; `DataTable.d.ts:23,26` |
| Severidade / status | `Chip color="critical\|warning\|neutral\|primary" size="condensed"` | `content/chip/types/chip.d.ts:23,28,38` |
| Busca | `SearchInput value onChange placeholder` | `forms/search-input/SearchInput.d.ts:15`; `core/types/form-control-props.d.ts:36,57` |
| Severidade (filtro) | `ToggleButtonGroup value onChange` + `ToggleButtonGroup.Item` | `forms/toggle-button-group/ToggleButtonGroup.d.ts:15,39` |
| Só novos | `Switch value onChange` | `forms/switch/Switch.d.ts:13` |
| Onde dói | `TopList data labelAccessor valueAccessor valueFormatter` | `charts/top-list/types/top-list.d.ts:10-27`; `charts/xy-chart/types/xy-chart-props.d.ts:34` |
| Detalhes do scan | `Accordion`, `Accordion.Section`, `.SectionLabel`, `.SectionContent` | `content/accordion/Accordion.d.ts:7-9` |
| Carregamento inicial | `Skeleton variant width height`, `SkeletonText lines` | `content/skeleton/Skeleton.d.ts:16-26`; `SkeletonText.d.ts:15-20` |
| Scan em andamento | `ProgressBar value="indeterminate"` + `ProgressBar.Label` + `BloomLoader` (marca) | `content/progress/ProgressBar.d.ts:17,52` |

### 5.3 Detalhe do achado (`PageLayout.Details`)

| Elemento | Componente + props | Prova |
|---|---|---|
| Título | `Heading level={2}` (entidade + efeito) | `typography/heading/Heading.d.ts:17` |
| Metadados | `Chip` severidade + `Chip` status + `Text textStyle="small"` "Aberto há 3 d · visto pela 1ª vez em …" | `typography/text/Text.d.ts:16` |
| Evidência | `SingleValue data unit label` + `MeterBarChart` com `MeterBarChart.ThresholdIndicator` no limiar | `charts/meter-bar/single-meter-bar/MeterBarChart.d.ts:27` |
| DQL | `CodeSnippet language="dql" showCopyAction` | `content/code-snippet/CodeSnippet.d.ts:37,48`; `HighlightExtended.d.ts:7` (`'dql'` presente) |
| D09 (SDK, não DQL) | `CodeSnippet language="typescript"` + `MessageContainer variant="neutral"` "SLO não é consultável em Grail…" | idem |
| Abrir no app nativo | `Button` + `ExternalLinkIcon`, navegando por `openApp(appId, pageToken)` / `getAppLink` | `@dynatrace-sdk/navigation/types/index.d.ts:17-18,38`; ❓ a API devolve `deeplink` como URL. Ver Q4 |
| Nota de proxy (D11, D15) / amostra pequena (D10) | `MessageContainer variant="neutral"` | — |
| Fechar | botão de fechar do painel; `Esc` | ❓ o slot de fechar de `PageLayout.Details.ControlBar` não foi lido. `Sheet` (`overlays/sheet/Sheet.d.ts:13-30`: `title`, `show`, `actions`, `onDismiss`) é a alternativa verificada |

### 5.4 Camada (`/camadas/:camada`)

| Elemento | Componente | Prova |
|---|---|---|
| Migalha | `Breadcrumbs` em `TitleBar.Navigation` | `navigation/index.d.ts:3`; `layouts/title-bar/TitleBar.d.ts:26` |
| Detectores | `Accordion.Section` por detector, rótulo `D03 · Erros recorrentes em logs` + `HealthIndicator` | acima |
| Achados | `DataTable` (as mesmas colunas de "Prioridades", sem a coluna Camada) | acima |
| Detector cego | `EmptyState size="small"` + `EmptyState.VisualPreset context="generic" type="something-missing"` | `content/empty-state/types/empty-state-types.d.ts:15,24,28` |

### 5.5 Histórico (`/historico`)

| Elemento | Componente | Prova |
|---|---|---|
| Cabeçalho | `SingleValueGrid`: Score atual · Variação no período · Scans · Cobertura média | acima |
| Série | `TimeseriesChart data={Timeseries[]} gapPolicy="gap"` + `.Legend`, `.Tooltip`, `.Annotations` (`TimeseriesAnnotations.Track/Marker`), `.EmptyState`, `.ErrorState` | `charts/timeseries/types/timeseries-props.d.ts:24,45`; `TimeseriesChart.d.ts:21-63,85-100`; `charts/core/types/timeseries.d.ts:11-31` |
| Conversão | `convertToTimeseries` está exportado, mas a fonte não é Grail; montar `Timeseries[]` à mão com `new Date(timestamp)` e assertar o shape | `charts/index.d.ts:279` |
| Tabela | `DataTable sortable` + `columnType: 'meterbar'` (cobertura) + `DataTable.Pagination` + `DataTable.DownloadData` | `tables/DataTable/DataTable.d.ts:17,44`; `features/ColumnTypes/column-types-types.d.ts:11` |

---

## 6. Microcopy: antes → depois (pt-BR)

### 6.1 Infraestrutura de idioma

O app tem `react-intl@6.6.2` instalado e nenhuma string internacionalizada. Proposta:

- `IntlProvider locale={getLanguage()}` no `main.tsx`, com catálogos `ui/app/i18n/en.json` e `ui/app/i18n/pt-BR.json`. **Toda** string visível vira `<FormattedMessage id>` / `intl.formatMessage`.
- Números e datas com `intl.formatNumber` / `formatRelativeTime` (`"há 14 h"`, `"57,7"`), para que a vírgula decimal e o separador de milhar sigam a localidade.
- ❓ Não verifiquei quais idiomas o Dynatrace entrega em `getLanguage()`. Fallback: `en`.

### 6.2 Glossário (uma palavra por conceito, Nielsen #4)

| Conceito | Usar | Nunca usar |
|---|---|---|
| Unidade de análise | **detector** | probe, sensor, check |
| Item encontrado | **achado** (lista: "Prioridades") | finding, opportunity, bottleneck, gargalo, oportunidade |
| `NEW` / `PERSISTING` / `RESOLVED` / `UNKNOWN` | **Novo / Persistente / Resolvido / Sem medição** | NEW, P1, blind, cego (este último só em documento técnico) |
| `NO_DATA` / `ERROR` / `PARTIAL` | **Sem dados / Falhou / Parcial** | no data, error |
| Pilares | **Confiabilidade · Eficiência · Higiene** | REL/EFF/HYG, Reliability |
| Severidade | **Crítica · Alta · Média · Baixa** | P1, P2, High impact |

A voz do produto (ux-spec §1) continua: **nomear a entidade e quantificar o efeito**. Sem metáfora de jardim.

### 6.3 Tabela de strings

| Onde (arquivo:linha) | Antes | Depois (pt-BR) |
|---|---|---|
| `Dashboard.tsx:296` | Continuous Optimization | **O que priorizar hoje** |
| `Dashboard.tsx:300` | `· Updated 14h ago` | `· Último scan há 14 h` (tooltip: `2 dez 2026, 08:12`) |
| `Dashboard.tsx:301` | `· from cache` | *(remover. "Cache" é detalhe de implementação; a frescura já está dita)* |
| `Dashboard.tsx:319` | Score history | *(navegação)* **Histórico** |
| `Dashboard.tsx:322` | Run analysis / Analyzing… | **Rodar análise** / **Analisando…** |
| `Dashboard.tsx:329-330` | Running analysis / Running 14 detectors… | **Rodando 14 detectores** · "Costuma levar poucos segundos. O resultado anterior continua valendo até terminar." |
| `Dashboard.tsx:342` | Could not read the last scan: {msg} | Título **"Não foi possível carregar o último scan"** · descrição `{msg}` · ação **"Tentar de novo"** |
| *(novo, `run-scan` falhou)* | *(silêncio)* | Título **"A análise não terminou"** · "Nenhum dado foi alterado. Detalhe: {msg}" · **"Tentar de novo"** |
| `Dashboard.tsx:348-350` | No scan yet. / Run your first analysis to establish a baseline. | Título **"Nenhuma análise ainda"** · "A primeira análise mede 14 detectores e vira a linha de base. A partir da segunda, você verá o que mudou." · **"Rodar primeira análise"** |
| `Dashboard.tsx:363-366` | {ok} of {total} detectors reported data. A pillar with no data reads not measured… | Título **"{n} de 14 detectores não conseguiram medir"** · "{pilar} ficou congelado no valor anterior. O score não sobe enquanto um detector está sem medição." · ação **"Ver quais"** |
| *(novo, 1º scan)* | — | Título **"Linha de base registrada"** · "A próxima análise vai mostrar o que mudou." (ux-spec §4.4) |
| *(novo, > 24 h)* | — | **"Estes dados têm {n} dias. Rode uma análise antes de decidir."** |
| `Dashboard.tsx:395` | New findings | **Novos** |
| `Dashboard.tsx:397` | {n}% of what is open now · first seen in this scan | *(tooltip)* "Apareceram pela primeira vez nesta análise" |
| `Dashboard.tsx:403` | Bottlenecks removed | **Resolvidos** |
| `Dashboard.tsx:405` | … detector ran and the fingerprint did not return | *(tooltip)* "O detector rodou e o problema não voltou" |
| `Dashboard.tsx:411` | Still open | **Persistentes** |
| *(novo)* | — | **Sem medição** · *(tooltip)* "Estavam abertos, mas o detector não mediu agora. Não contam como resolvidos." |
| `Dashboard.tsx:450-455` | Scan a1b2c3d4 · 1.8s · 0.790 GB scanned · saved to app state · baseline cache … | Accordion **"Detalhes do scan"**: ID `a1b2c3d4` · Duração `1,8 s` · Dados varridos `0,79 GB` · Salvo em `App state + Grail` · Comparado com `scan de 1 dez, 08:00` |
| `FilterBar.tsx:68` | Filter by entity, title or detector… | **Buscar por entidade, achado ou detector** |
| `FilterBar.tsx:175` | New only ({n}) | **Só novos ({n})** |
| `FilterBar.tsx:190` | {n} opportunities / {v} of {n} | **{n} achados** / **{v} de {n} achados** |
| *(novo, lista vazia com 14/14)* | — | **"Nada para priorizar. Os 14 detectores mediram e não encontraram problemas."** |
| *(novo, lista vazia com cegueira)* | — | **"Nenhum achado, mas {n} detectores não mediram. Isso não significa que está tudo bem."** (ux-spec §5) |
| *(novo, filtro sem resultado)* | — | **"Nenhum achado com esses filtros."** · **"Limpar filtros"** |
| `LayerView.tsx:169` | Layer View | **Onde dói** · subtítulo "Participação de cada camada na penalidade total" |
| `LayerView.tsx:172` | {n} opportunities across 14 detectors | *(remover. Repete o contador da lista)* |
| `LayerView.tsx:288` | {n}% of impact / {h}/{t} probes | **{n}% da penalidade** / **{h} de {t} detectores** |
| `LayerView.tsx:304-309` | no data / {n} P1 / {n} / OK | **Sem medição** / **{n} críticos** / **{n} achados** / **Limpo** |
| `LayerView.tsx:381-382` | This detector reported no data — its findings are excluded… | **"Sem medição nesta análise. Os achados anteriores ficam como 'Sem medição', e não como resolvidos."** |
| `LayerView.tsx:389` | Measured, nothing to prioritize. | **"Mediu e não encontrou nada."** |
| `LayerView.tsx:475` | NEW / PERSISTING | **Novo** / **Persistente** |
| `ScoreGauge.tsx:99` | baseline established / no change / +4 | **Linha de base** / **Sem mudança** / **+4 desde a última análise** |
| `ScoreGauge.tsx:79` | not measured | **Sem medição** |
| `ScoreGauge.tsx:217-218` | 13/14 detectors healthy · 1 blind | **13 de 14 detectores mediram** |
| `ScoreGauge.tsx:152-154` (aria) | Bloom Score 76 out of 100, up 4 since last scan | `aria-label`: **"Bloom Score 76 de 100, subiu 4 desde a última análise"** |
| `History.tsx:110` | Score history | **Histórico do score** |
| `History.tsx:126` | Kept in app state · up to 500 scans · not queryable by DQL | Se `grail=false`: **"Guardado no app state (até 500 análises). Não é consultável por DQL."** · Se `true`: **"Também arquivado no Grail (retenção de 45 dias)."** |
| `History.tsx:136` | Could not read history: {msg} | Título **"Não foi possível carregar o histórico"** · `{msg}` · **"Tentar de novo"** |
| `History.tsx:150-153` | No scans recorded yet. / Only one scan so far. / History needs at least two scans… | **"Ainda não há histórico"** / **"Só uma análise até agora"** · "A curva aparece a partir da segunda análise." · **"Rodar análise"** |
| `History.tsx:190` | flat / +n over N scans | **"Estável em {N} análises"** / **"+{n} em {N} análises"** |
| `History.tsx:309-321` | When · Score · Δ · Rel · Eff · Hyg · Open · New · Resolved · Unknown · Probes · Duration · Scanned | **Quando · Score · Variação · Confiabilidade · Eficiência · Higiene · Abertos · Novos · Resolvidos · Sem medição · Cobertura · Duração · Dados varridos** |
| `History.tsx:347` | baseline | **Linha de base** |
| `History.tsx:357` | 13/14 (1✕) | **13 de 14** · *(tooltip)* "1 falhou" |
| *(novo, sem permissão)* | — | Título **"Você não tem acesso a estes dados"** · "O BLOOM precisa de {scope} para {o que}. Peça a um administrador do ambiente." (Q3) |
| *(novo, scan parcial)* | — | **"Análise parcial: {n} detectores falharam ({ids}). O resto dos números é válido."** · **"Ver detalhes"** |

---

## 7. Estados

| Tela | Carregando | Vazio | Erro | Degradado / parcial | Sem permissão |
|---|---|---|---|---|---|
| Hoje | `Skeleton` com o mesmo grid (score, 4 valores, 5 linhas de tabela). **Nunca tela em branco** | `EmptyState` + `VisualPreset context="generic" type="create-new"` + "Rodar primeira análise" | `MessageContainer variant="critical"` + "Tentar de novo". Se houver snapshot anterior, ele continua embaixo | `MessageContainer variant="warning"` persistente (não dispensável) com a lista dos detectores sem medição | `EmptyState VisualPreset type="no-permission"` — **depende de Q3** |
| Rodando análise | `BloomLoader` 48 px + `ProgressBar indeterminate`; o snapshot anterior fica visível e intacto (sem esmaecer, porque reduzir opacidade reduz contraste), com o banner "Analisando…" no topo | — | toast `showToast` + `MessageContainer critical` | Detector com `ERROR` vira linha "Falhou" na Cobertura; o scan continua | — |
| Prioridades | `DataTable` com 5 linhas `Skeleton` | `DataTable.EmptyState` com as duas mensagens distintas de §6.3 | — | `MessageContainer neutral` acima: "Mostrando achados de 11 de 14 detectores" | — |
| Detalhe do achado | `SkeletonText lines={4}` | — | "Evidência indisponível", **com a DQL mesmo assim** (ux-spec §5) | Nota de proxy / amostra | — |
| Camada | `Skeleton` | "Mediu e não encontrou nada." | idem | `EmptyState type="something-missing"` por detector | — |
| Histórico | `TimeseriesChart` com `loading`? ❓ (não lido); usar `Skeleton` de 240 px | `EmptyState context="chart" type="something-missing"` (0 ou 1 scan) | `TimeseriesChart.ErrorState` | `gapPolicy="gap"` + anotações nos scans com cegueira | Q3 |

Regra de movimento: a revelação das camadas com 60 ms de defasagem e a contagem do score **saem**. Elas atrasam a leitura sem informar nada. O único movimento da marca que fica é a respiração do loader de scan, com `prefers-reduced-motion` respeitado como hoje (`BloomLoader.tsx:100-104`).

---

## 8. Acessibilidade (WCAG 2.2 AA)

### 8.1 Contraste medido (script de luminância WCAG, valores em §4.1)

| Par | Razão | Resultado |
|---|---|---|
| BLOOM success `#35C97B` como texto em `#FFF` (light) | **2,14** | ❌ (usado em `History.tsx:184`) |
| BLOOM warning `#F4B942` como texto em `#FFF` | **1,77** | ❌ (`ScoreGauge.tsx:212`, `LayerView.tsx:365`) |
| BLOOM critical `#EF6B73` como texto em `#FFF` | **2,99** | ❌ (`Dashboard.tsx:341`, `History.tsx:136,184`) |
| BLOOM primary `#7C5CFC` em `#FFF` | 4,38 | ❌ para texto normal, ✅ para UI (3:1) |
| BLOOM border `#E6E3DD` em `#FFF` | 1,28 | ❌ para 1.4.11, se a borda for o único indicador (tracejado da camada não medida) |
| Strato `Text.Critical/Warning/Success/Primary` em surface (light) | 6,43 – 6,59 | ✅ |
| Strato `Text.Neutral.Subdued` em surface (light / dark) | 6,60 / 9,02 | ✅ |
| Strato `Text.Critical/Warning/Success` em surface (dark) | 9,04 – 9,15 | ✅ |
| Ícone do app: branco em `#7C5CFC` | 4,38 | ✅ (gráfico, ≥ 3:1) |
| Tile `#7C5CFC` vs shell claro `#f2f2f5` / escuro `#141419` | 3,92 / 4,19 | ✅ (≥ 3:1 nos dois) |

**Conclusão:** o "AA verificado nos 11 tokens" do ux-spec §6 e do ADR-005 está **errado no modo claro** para os três tokens de status usados como texto. A migração para os tokens Strato (§4.1) corrige isso sem trabalho extra. ux-spec §6 e ADR-005 precisam de errata.

### 8.2 Foco, teclado, ARIA

| Item | Hoje | Proposta |
|---|---|---|
| Foco visível | Só o input tem anel (`FilterBar.tsx:37,52,55`, manual). Botões das camadas e das linhas não têm `:focus-visible` | Componentes Strato trazem `useFocusRing` (`core/index.d.ts`). Nada de foco à mão |
| Alvo de toque (W 2.5.8, 24×24) | Filtros com 12 px de fonte e padding 8 (cerca de 28 px, ok). A linha da camada está ok | Strato garante. Revisar os chips clicáveis |
| Lista navegável (ux-spec §6) | `<ul>` de `<button>` sem ação | `DataTable interactiveRows`: setas, `Enter` abre o detalhe, `Esc` fecha. ❓ confirmar `Esc` no `PageLayout.Details` |
| Gauge | `aria-label` em inglês (`ScoreGauge.tsx:152`) | Texto do `aria-label` via i18n (§6.3) |
| Gráfico do histórico | `role="img"` + `<title>` por ponto, inacessível a teclado (`History.tsx:230,275`) | `TimeseriesChart` + `DataTable` com os mesmos dados (tabela = alternativa textual, W 1.1.1) |
| Severidade só por cor | Badge tem texto ✅. Barra da camada é só cor ❌ (`LayerView.tsx:266-273`) | Barra neutra + `Chip` com texto |
| Mensagens de status | `role="status"` no banner e no loader | `MessageContainer` (live region do Strato: ❓ não verificado) + `aria-live="polite"` no texto "Analisando…" |
| Movimento | ok (`prefers-reduced-motion`) | Mantido; a maior parte das animações sai |

---

## 9. Marca: novo ícone

### 9.1 Diagnóstico

A marca atual são 2 anéis em traço de 1,9u, mais o ponto do filamento (`BloomLoader.tsx:30-56`). Em 16 px o traço vira cerca de 0,6 px e some. Por isso o design system precisou de uma regra de colapso ("abaixo de 16 px vira bulbo sólido"). Linhas finas concêntricas lêem como **cebola** (o próprio design system se apresenta como *"Slicing onions"*), o que contradiz o ux-spec §1 ("a marca é uma lâmpada/bulbo").

### 9.2 Proposta: "Bulbo com núcleo"

Arquivos: `ui/assets/bloom-icon.svg` (app, 48×48) e `ui/assets/bloom-mark-mono.svg` (16×16, `currentColor`).

- ⚠️ **Leitura não testada com usuários.** O que está verificado é a legibilidade em pixels. Nos renders, a forma também pode ser lida como gota, chama ou pin de mapa. Validar com 5–8 usuários do público (Q5).
- **Mesma geometria-mãe.** O path do bulbo e a origem de escala `(24, 31)` são exatamente os do design system. É evolução, não troca.
- **Traço → massa.** A camada externa vira uma **faixa sólida** (bulbo 1,0 menos bulbo 0,62, por *even-odd*) e o centro vira um **núcleo redondo** sólido (r = 5,2u). A *intenção* é ler como **"camadas → o que importa no centro"**, que é a promessa do produto (priorizar), e não como cebola.
- **Funciona em 16 px sem regra de colapso.** Em 16 px a faixa externa tem cerca de 1,6 px no mono e cerca de 1 px dentro do tile, e o núcleo tem cerca de 3 px. Verificado em render real (Chrome headless) em 12/16/24/32/48/128 px, sobre os shells claro `#f2f2f5`, escuro `#141419` e branco.
- **App icon:** tile `#7C5CFC` com raio 11/48 e marca branca a 90 %. O SVG é carregado como imagem pelo launcher e pelo `AppHeader.AppIcon` (prop `src`, `AppIcon.d.ts`), então `currentColor` e variáveis CSS **não** chegam lá. Daí cores explícitas e um tile que passa ≥ 3:1 nos dois shells (§8.1).
- **Mono:** `fill="currentColor"`, sem tile, `aria-hidden`. Para uso inline ≤ 16 px (header, chips, favicon). Funciona em roxo, tinta ou branco, uma cor por vez.
- **Regras de marca preservadas:** uma cor por vez, sem gradiente, sombra ou rotação, sem folha ou caule. **Muda uma regra:** "abaixo de 16 px colapsa para bulbo sólido" vira "a marca é sólida em todos os tamanhos". Isso precisa de OK do dono (Q5).
- O `BloomLoader` pode continuar respirando com os anéis concêntricos (é animação, não marca), ou respirar só o núcleo. Fica a critério do build.

---

## 10. Como o `dt-app` associa o ícone do app

**Campo:** `app.icon` em `app.config.json`.

- Schema: `node_modules/dt-app/lib/src/app.config.schema.json:1021-1025`: `"icon": { "type": "string", "description": "Path to the app icon, can either be a .svg (recommended) or .png file. An icon will be auto-generated if no icon path is set.", "format": "relative-path" }`.
- Validação de `relative-path`: aceita qualquer caminho **não absoluto** (`validate: r => !isAbsolute(r)`, `dt-app/lib/src/bin.js`, minificado).
- Resolução (`bin.js`, função minificada `Bf`): `if (config.app.icon) return join(config.root, config.app.icon)`. Sem `icon`, procura `icon.svg` ou `icon.png` **na raiz do projeto**. Se existirem os dois, dá erro. Se não houver nenhum, **gera um ícone automático** com as 2 primeiras letras do nome ("BL"), e é isso que o BLOOM deve mostrar hoje no launcher (inferido do código; não observado no launcher), porque o `app.config.json` não tem `icon`. Extensão diferente de `.svg`/`.png` dá erro, assim como arquivo inexistente.
- O mesmo schema existe localmente em `.dt-app/app.config.schema.json` (gerado pelo `dt-app`, ignorado no git), idêntico ao do pacote (`diff` sem diferenças), com `"icon"` na linha 1021. É ele que o `$schema` do `app.config.json` aponta.
- `config.root` vem de `t.root ? t.root : process.cwd()`, ou seja, a raiz do projeto. ⚠️ **Lido do código minificado**, não de documentação.
- A migração `dt-app/lib/src/migrations/0.144.0/index.js:2141-2143` move um `icon` de topo para `app.icon`, o que confirma que o lugar atual é dentro de `app`.

**Mudança proposta (não aplicada; esta spec não edita config):**

```jsonc
// app.config.json → "app"
"icon": "./ui/assets/bloom-icon.svg"
```

O `AppHeader.AppIcon` sem `src` busca "o ícone do registro do app" (`AppIcon.d.ts`), então header e launcher ficam iguais sem duplicar o arquivo.

---

## 11. Visualização: escolha por pergunta (R8)

| Pergunta | Forma do dado | Componente | Por que este |
|---|---|---|---|
| "O ambiente está bem agora?" | 1 escalar 0–100 | `GaugeChart` | Valor contra faixa fixa. O gauge é a forma canônica de "dentro do limite" |
| "Melhorou ou piorou?" | 1 escalar com sinal | `SingleValue` + `Trend` | A informação é o delta (PRD §3.2). Seta + número, nada de gráfico |
| "Qual pilar puxa para baixo?" | 3 valores 0–100 | `MeterBarChart` ×3 | 3 valores contra a mesma escala. Barras comparáveis lado a lado; pizza seria errado (não somam 100) |
| "O que mudou desde ontem?" | 4 contagens | `SingleValueGrid` | 2–4 valores → grade de números (skill: "when not to chart") |
| "O que ataco primeiro?" | registros com muitos campos, ranqueados | `DataTable` ordenada por penalidade | O usuário precisa ler a entidade e o efeito exatos |
| "Onde dói?" | valor × 5 categorias, ranqueado | `TopList` | Ranking. Não usar `CategoricalBarChart`, porque a ordem importa mais que a comparação |
| "Quais detectores mediram?" | 14 estados discretos | `HealthIndicator` ×14 | Estado, não valor. Honeycomb com 14 células seria pior (skill: "a honeycomb of four entities is not more interesting") |
| "A curva sobe ou desce?" | valor × tempo, 4 séries | `TimeseriesChart` + anotações | Tendência. As anotações respondem "esse salto foi cegueira?" |
| "Qual foi exatamente o scan X?" | registros | `DataTable` + download | Valor exato e exportação |
| "Esse achado é grave?" (detalhe) | valor vs limiar | `SingleValue` + `MeterBarChart.ThresholdIndicator` | Mostra o "2,9× o limiar" visualmente |

**Teste de monotonia:**

| Tela | Tipos distintos | Camada de manchete |
|---|---|---|
| Hoje | 6 (Gauge, SingleValue, MeterBar, SingleValueGrid, DataTable, TopList) + HealthIndicator | ✅ |
| Histórico | 3 (SingleValueGrid, TimeseriesChart, DataTable) | ✅ |
| Detalhe | 3 (SingleValue, MeterBar, CodeSnippet) | ✅ |

## Contrato de dados

| Componente | Shape esperado | Verificado em | Origem no BLOOM |
|---|---|---|---|
| `GaugeChart` | `value: number` | `charts/gauge/types/gauge-chart.d.ts:86` | `snapshot.score.total` |
| `MeterBarChart` | `value: number`, `min`, `max` | `meter-bar-chart.d.ts:44,49,106` | `score.reliability` (pode ser `null` → não renderizar, mostrar "Sem medição") |
| `SingleValue` | `data: string \| number` | `single-value-base-props.d.ts:49` | `score.delta` (`null` → "Linha de base") |
| `TopList` | `data: XYChartData[]`, `labelAccessor`, `valueAccessor` | `top-list.d.ts:14,18`; `xy-chart-props.d.ts:34` | `[{layer, share}]` derivado de `findings[].penalty` |
| `TimeseriesChart` | `Timeseries[]`, `datapoints[].start: Date`, `value: number` | `charts/core/types/timeseries.d.ts:11-31` | `entries[]` → 4 séries; `null` vira ponto ausente (nunca 0) |
| `DataTable` | `data: TData[]`, `columns: DataTableColumnDef[]` | `tables/DataTable/public.api.d.ts:280,285` | `findings` filtrados `NEW`/`PERSISTING` |

Antes de renderizar, assertar o shape: números são `number`, datas são `Date` (R7).

## Custo (DPS)

Sem mudança. Abrir o app continua lendo o app state (0 GB). Só "Rodar análise" consulta o Grail (~0,79 GB, `docs/50-guia-de-interpretacao.md` §11). Proposta de UX: mostrar "≈ 0,8 GB" no `Tooltip` do botão "Rodar análise" (vem de `scannedBytes` do último scan), para que o custo fique visível *antes* do clique.

## Segurança

- Sem segredos novos, sem chamadas externas. O `dangerouslySetInnerHTML` continua proibido: o `CodeSnippet` renderiza a DQL como texto.
- Os SVGs não têm `<script>`, `<image>`, `<text>`, filtros, ids nem referências externas (validados como XML).

## Docs impactados (R12)

| Alvo | Mudança |
|---|---|
| `docs/13-ux-spec.md` | §2 (nova marca e fim da regra de colapso), §3 (tokens → Strato; errata de contraste), §4 (nova IA), §5 (estados), §6 (errata do "AA verificado") |
| `docs/21-adr/ADR-005-tema.md` | Errata: o contexto de tema existe (`useCurrentTheme`), e os tokens BLOOM passam a ser só de marca. Se Q1 for aprovada, emenda a Regra 1.3.6 para permitir `AppHeader` |
| `docs/50-guia-de-interpretacao.md` §8 | Reescrever "Lendo o Layer View" para "Onde dói" e o novo glossário |
| `README.md` / página | Captura de tela nova e ícone novo |
| `CHANGELOG.md` | "Nova interface: prioridades visíveis na primeira tela, detalhe do achado com DQL e link para o app nativo, histórico com gráfico e tabela nativos, interface em português, novo ícone." |

## Perguntas abertas

1. **Q1 — `AppHeader`:** a Regra 1.3.6, o ADR-005 e o comentário `App.tsx:7-12` dizem "sem header próprio". O `AppHeader` do Strato é descrito no próprio `.d.ts` como *"a persistent responsive header with app navigation, home button, and global action items available throughout your app"* (`layouts/app-header/AppHeader.d.ts`), ou seja, é o componente de navegação **interna** do app, não o chrome da plataforma. Recomendo adotar e emendar o ADR. Alternativa sem `AppHeader`: `Tabs`/`Tab` no topo do conteúdo (`navigation/tabs/Tab.d.ts:19`).
2. **Q2 — progresso por detector:** `run-scan` devolve um snapshot único no fim (`api/run-scan.function.ts`). Progresso real (ux-spec §4.3) exige streaming ou polling de estado. Até lá, a UI mostra `ProgressBar indeterminate` e **não finge** progresso.
3. **Q3 — "sem permissão":** as app functions não distinguem 403 de outros erros. É preciso um campo aditivo (`error.kind = 'permission'`, mais o scope faltante) para desenhar esse estado com honestidade. Até lá, cai no estado de erro genérico com a mensagem real.
4. **Q4 — deeplink:** a API devolve `deeplink` como URL completa. Para usar `openApp(appId, pageToken)` / `AppLink` (verificados), a API precisa devolver `{ appId, pageToken }`, ou a UI precisa parsear a URL (frágil).
5. **Q5 — regra de marca:** aprovar o fim de "abaixo de 16 px colapsa para bulbo sólido" (§9.2) e a adoção da marca sólida. Antes de fechar, um teste rápido de leitura (5 s) com usuários, por causa do risco de a forma ser lida como gota, chama ou pin.
6. **Q6 — seletor 24h/7d/30d** (ux-spec §4.1): as janelas são fixas por detector (`docs/50-guia-de-interpretacao.md` §5). Recomendo **remover** o seletor da spec em vez de exibir um controle que não muda nada (Nielsen #2).
7. **Q7 — idiomas:** pt-BR como padrão ou seguir `getLanguage()` com fallback `en`?
8. **Q8 — decomposição da penalidade:** mostrar S×W×A×I no detalhe do achado exige que a API exponha os fatores. Hoje só `penalty` chega.
9. **Q9 — mudanças de regra do ux-spec que esta spec propõe e precisam de OK explícito do dono:** (a) roxo deixa de ser cor de **interação** e vira só **marca** (§4); (b) saem a contagem de 900 ms do score e o stagger de 60/80 ms das camadas e linhas (§7); (c) o `BloomLoader` deixa de ser o loading de toda espera e fica só no scan, com `Skeleton` na carga inicial (§4, §7). As três contrariam o ux-spec §3 como está escrito.

---

## Evidências

| Afirmação | Fonte | Verif. |
|---|---|---|
| Strato 3.10.0, tokens 1.5.2, icons 2.4.0 | `package.json` de cada pacote em `node_modules/@dynatrace/` | ✅ |
| `Page` deprecado em favor de `PageLayout` | `strato-components/layouts/page/Page.d.ts:8-9,22-23` | ✅ |
| `PageLayout` com `Header/Sidebar/Content/Details(+ControlBar)` | `layouts/page-layout/PageLayout.d.ts:15-27`; `layouts/index.d.ts:54` | ✅ |
| `LayoutMode = 'split' \| 'overlay'` | `layouts/page-layout/details-layout/DetailsLayoutContext.d.ts:6` | ✅ |
| `AppHeader` + `Logo/AppIcon/Navigation/NavigationItem/ActionItems` | `layouts/app-header/AppHeader.d.ts:10-38` | ✅ |
| `AppIcon` aceita `src`, `alt`; sem `src` usa o ícone do registro | `layouts/app-header/app-icon/AppIcon.d.ts` | ✅ |
| `TitleBar` com `Title/Subtitle/Suffix/Navigation/Prefix/Action` | `layouts/title-bar/TitleBar.d.ts:15-28` | ✅ |
| `Surface elevation 'flat'\|'raised'\|'floating'`, `color` | `layouts/surface/surface-types.d.ts:21,36` | ✅ |
| `Button variant/color/size/loading`, `Prefix/Suffix` | `buttons/button/Button.d.ts:24,43,54,60,85-86` | ✅ |
| `Heading level`, `Text textStyle` | `typography/heading/Heading.d.ts:17`; `typography/text/Text.d.ts:16` | ✅ |
| `MessageContainer variant` + `Title/Description/Actions`, `onDismiss` | `content/message-container/MessageContainer.types.d.ts:14,16`; `MessageContainer.d.ts:7-10` | ✅ |
| `EmptyState` slots + `VisualPreset context/type` incl. `'no-permission'` | `content/empty-state/EmptyState.d.ts:7-12`; `types/empty-state-types.d.ts:15,24,28` | ✅ |
| `ProgressBar value 'indeterminate'`, `ProgressCircle` | `content/progress/ProgressBar.d.ts:17,52`; `ProgressCircle.d.ts:17-37` | ✅ |
| `Skeleton variant/width/height`, `SkeletonText lines` | `content/skeleton/Skeleton.d.ts:16-26`; `SkeletonText.d.ts:15-20` | ✅ |
| `Chip color/variant/size` | `content/chip/types/chip.d.ts:23,28,38` | ✅ |
| `HealthIndicator status/visual` | `content/health-indicator/health-indicator-types.d.ts:18,24` | ✅ |
| `CodeSnippet language`, `showCopyAction`, `'dql'` suportado | `content/code-snippet/CodeSnippet.d.ts:37,48`; `HighlightExtended.d.ts:7` | ✅ |
| `Accordion.Section/SectionLabel/SectionContent` | `content/accordion/Accordion.d.ts:7-9` | ✅ |
| `Sheet title/show/actions/onDismiss` | `overlays/sheet/Sheet.d.ts:13-30` | ✅ |
| `Drawer` é interno (`_Drawer`), não usar | `overlays/index.d.ts` | ✅ |
| `Tooltip text`, `placement` | `overlays/tooltip/tooltip.types.d.ts:12,22,49` | ✅ |
| `Tabs`/`Tab title prefixIcon` | `navigation/tabs/Tabs.d.ts:14-46`; `Tab.d.ts:11-27` | ✅ |
| `Breadcrumbs`, `AppLink appId pageToken` | `navigation/index.d.ts:1-3`; `navigation/app-link/AppLink.d.ts:12-16` | ✅ |
| `SearchInput`/`Switch`/`ToggleButtonGroup` são `FormControlProps` (`value`, `onChange`) | `forms/search-input/SearchInput.d.ts:15`; `forms/switch/Switch.d.ts:13`; `forms/toggle-button-group/ToggleButtonGroup.d.ts:15`; `core/types/form-control-props.d.ts:36,57,78` | ✅ |
| `DataTable data/columns/sortable/variant/selectableRows` | `tables/DataTable/public.api.d.ts:60-112,280-291` | ✅ |
| `interactiveRows`, `onActiveRowChange`, `activeRow` | `tables/DataTable/features/RowInteractivity/row-interactivity-types.d.ts:18,36,45` | ✅ |
| `rowDensity` em `variant` | `tables/DataTable/features/VisualVariants/visual-variants-types.d.ts:29` | ✅ |
| `columnType` inclui `meterbar`, `sparkline` | `tables/DataTable/features/ColumnTypes/column-types-types.d.ts:11,211,214` | ✅ |
| `DataTable.Pagination/EmptyState/Toolbar/DownloadData` | `tables/DataTable/DataTable.d.ts:17,23,26,44` | ✅ |
| `GaugeChart value/min/max/color/formatter` | `charts/gauge/types/gauge-chart.d.ts:18-86` | ✅ |
| `MeterBarChart value/min/max/name/formatter` + `ThresholdIndicator` | `charts/meter-bar/single-meter-bar/types/meter-bar-chart.d.ts:44-106`; `MeterBarChart.d.ts:27` | ✅ |
| `SingleValue data` + `Trend` (`direction/value/label`) | `charts/core/components/single-value-renderer/types/single-value-base-props.d.ts:49`; `…/trend/types/trend-props.d.ts:12-21`; `trend-direction.d.ts:5` | ✅ |
| `SingleValueGrid` existe com slots `Value/Trend` | `charts/single-value-grid/SingleValueGrid.d.ts:27-33` | ✅ (props de dados ❓) |
| `TopList labelAccessor/valueAccessor`, `data: XYChartData[]` | `charts/top-list/types/top-list.d.ts:10-27`; `charts/xy-chart/types/xy-chart-props.d.ts:34` | ✅ |
| `TimeseriesChart data/variant/gapPolicy` + slots `Legend/Tooltip/Annotations/EmptyState/ErrorState` | `charts/timeseries/types/timeseries-props.d.ts:24,39,45`; `TimeseriesChart.d.ts:17-100` | ✅ |
| `TimeGapPolicy = 'gap' \| 'connect' \| …` | `charts/core/types/gap-policy.d.ts:31` | ✅ |
| `Timeseries.datapoints[].start: Date` | `charts/core/types/timeseries.d.ts:11-31` | ✅ |
| `_EmptyState`, `_ErrorState`, `_ChartLegend` etc. são internos | `charts/index.d.ts` (alias `as _X`) | ✅ |
| `useCurrentTheme(): 'light'\|'dark'` | `core/hooks/useCurrentTheme.d.ts` | ✅ |
| Tokens de cor resolvem para `var(--dt-colors-…, fallback)` | `node -e` em `strato-design-tokens/colors` → `var(--dt-colors-text-neutral-default, #2f2f4f)` | ✅ |
| Valores dark dos tokens | `strato-design-tokens/variables-dark` (`default`) | ✅ |
| Fonte Strato `DynatraceFlow,Roboto,Helvetica,sans-serif` | `strato-design-tokens/typography/index.d.ts` (default value) | ✅ |
| Ícones Strato (tabela §4.2) | `strato-icons/index.d.ts` (linhas citadas) | ✅ |
| `getLanguage()`, `getTheme()` | `@dynatrace-sdk/user-preferences/types/…/get-language.d.ts:13`, `get-theme.d.ts:14` | ✅ |
| `openApp`, `getAppLink` | `@dynatrace-sdk/navigation/types/index.d.ts:17-18,38` | ✅ |
| `app.icon` (svg/png, relative-path, autogerado se ausente) | `dt-app/lib/src/app.config.schema.json:1021-1025` | ✅ |
| Resolução `join(root, app.icon)`; fallback `icon.svg/png` na raiz; `root = cwd` | `dt-app/lib/src/bin.js` (minificado) | ✅ (lido em código minificado) |
| `Finding` tem `evidenceDql`, `deeplink`, `firstSeen`, `ageHours` | `api/core/types.ts:28-45` | ✅ |
| Drawer não ligado (`onSelect` nunca passado) | `ui/app/components/LayerView.tsx:107,400`; `ui/app/pages/Dashboard.tsx:429-439` | ✅ |
| `react-intl` instalado e não usado | `package.json`; grep em `ui/` sem ocorrências | ✅ |
| Contrastes §8.1 | script WCAG (luminância relativa) sobre os hex de `bloom-tokens.ts` e `variables(-dark)` | ✅ |
| Ícone legível em 16–128 px, claro e escuro | render no Chrome headless + inspeção ampliada | ✅ |
| Biblioteca Strato no Figma | `get_libraries` / `search_design_system` (Figma MCP): **nenhuma** biblioteca Strato disponível; mocks construídos com componentes locais anotados | ✅ (ausência) |
| `PageLayout.Details` fecha com `Esc` | — | ❓ |
| `MessageContainer` é live region | — | ❓ |
| `SingleValueGrid` prop de dados | — | ❓ |
| `IntentButton` payload | — | ❓ não usado |
| Máscara e tamanhos do ícone no launcher do Dynatrace | — | ❓ |
| Idiomas servidos por `getLanguage()` | — | ❓ |
