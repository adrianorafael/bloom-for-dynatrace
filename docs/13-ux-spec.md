# 13 — Especificação de UX

> **Errata (0.7.0, 2026-12-02).** A tela inicial passou a ser organizada pelos pilares como três cenários em sequência; a cebola ficou só como marca. Ver `specs/ui-redesign-v3.md`, que substitui a tela da v2.

> **Errata (0.6.0, 2026-12-02).** A interface foi reorganizada em torno da cebola de 5 camadas, e a marca virou uma cebola inteira: ver `specs/ui-redesign-v2.md`. A v2 substitui a v1 (`specs/ui-redesign.md`) onde as duas divergem.

> **Errata (0.5.1, 2026-12-02).** A interface foi redesenhada: ver `specs/ui-redesign.md`. Ficam superados neste documento: a regra de "sem header próprio" (o app usa `AppHeader`, que é navegação interna do app, não o chrome da plataforma); a marca de anéis em traço e a regra de colapso abaixo de 16 px (a marca agora é sólida); o roxo como cor de interação (agora é só marca); a contagem animada do score e o stagger das camadas; e a afirmação de "AA verificado" nos tokens de status, que falhava no modo claro e foi corrigida com os tokens Strato.

**Princípio de fronteira (Regra 1.3.6):** o app é **só a área de conteúdo**. Navegação, header de
plataforma e alternância de tema são do Dynatrace. O BLOOM é uma camada de marca *dentro* do Strato,
nunca por cima dele.

---

## 1. Voz do produto

Nomear a entidade e quantificar o efeito. Sempre as duas coisas.

| ✅ Escreve assim | ❌ Nunca |
|---|---|
| `sqs-demo reiniciou 678 vezes em 24 h` | `Alto número de restarts detectado` |
| `natura_appsize p75 em 7.394 ms, 2,9× o limiar` | `Experiência do usuário degradada` |
| `S-407 (CVSS 9.8) aberta há 12 dias em credit-card-order-service` | `Vulnerabilidade crítica encontrada` |
| `Monitor de checkout com 45,7 % de disponibilidade` | `Deixe seu ambiente florescer` |

**Proibido:** metáfora de jardim, "floresça", "cultive", "semeie". A marca é uma lâmpada/bulbo
estilizado — **não** é uma planta. Sem folha, caule ou faca.

---

## 2. A marca

Extraída de `design/BLOOM_Design_System.html`. Path único repetido em 4 escalas concêntricas:

```
viewBox 0 0 48 48 · stroke currentColor · fill none · stroke-width 1 · stroke-linejoin round
path  M24 5.2C24 5.2 39.6 14.2 39.6 27.8C39.6 36.9 32.6 43 24 43C15.4 43 8.4 36.9 8.4 27.8C8.4 14.2 24 5.2 24 5.2Z
escalas  1 · 0.72 · 0.46 · 0.22   — todas sobre a origem (24, 31)
```

Regras de construção do próprio documento:
- Largura do bulbo = 31.2u, ápice no eixo vertical em 5.2u
- Camadas escalam sobre a origem `(24, 31)`
- **Abaixo de 16 px a marca colapsa para um bulbo sólido** (sem os anéis internos)
- Uma cor por vez: roxo, tinta ou branco. Sem gradiente, bevel, sombra, rotação ou distorção

---

## 3. Tokens e mapeamento para o Strato

> ⚠️ **A coluna "Componente Strato" é intenção de design, não API verificada.** O App Toolkit ainda
> não foi instalado (Gate 1 não liberou código). Os nomes exatos de componente e de token do Strato
> **serão confirmados contra o pacote instalado na Fase 2**, e este documento será corrigido se
> divergirem. Não inventar import a partir desta tabela.

| Token | Light | Dark | Uso |
|---|---|---|---|
| `--bloom-bg` | `#FAFAF8` | `#0D1117` | fundo da área de conteúdo |
| `--bloom-surface` | `#FFFFFF` | `#161B22` | card |
| `--bloom-surface-raised` | `#FFFFFF` | `#1C222B` | drawer, popover |
| `--bloom-primary` | `#7C5CFC` | `#9B87FF` | marca e interação |
| `--bloom-primary-soft` | `#C7B8FF` | `#5546A8` | trilha do gauge, estado hover |
| `--bloom-success` | `#35C97B` | `#45E39A` | **só** status resolvido |
| `--bloom-warning` | `#F4B942` | `#F6C85F` | **só** severidade média |
| `--bloom-critical` | `#EF6B73` | `#FF7B86` | **só** severidade crítica/alta |
| `--bloom-text` | `#16181D` | `#F5F7FA` | texto primário |
| `--bloom-text-muted` | `#5E6470` | `#AAB2BF` | rótulo, legenda |
| `--bloom-border` | `#E6E3DD` | `#30363D` | borda, divisória |

**Regra dura:** roxo é marca e interação, **nunca decoração**. Cor de status é reservada a estado —
um card não é verde porque "está bom", é verde porque um finding foi `RESOLVED`.

- **Espaçamento** base 4pt: 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64
- **Raio:** sm 4 · md 8 · lg 12 · xl 18 · full
- **Elevação:** `flat` = só borda · `card` = `0 1 2 / 5%` · `overlay` = `0 8 24 / 14%`.
  **No dark, elevar a superfície em vez de somar sombra** (`surface` → `surface-raised`)
- **Tipografia** Roboto, família única: Display 48/700 (−3.5 % LS) · Heading 32/700 (−3.2 %) ·
  Section 24/600 · Body 16/400 · Caption 14/500 · **Metric 48/500 tabular figures**
- Números acionáveis (métricas, IDs, limiares) **sempre em tabular figures** com tracking apertado.
  Rótulos em maiúscula com tracking largo
- **Ícones:** linha 1.6 px, grid 24 px, junções redondas

### Movimento
| Elemento | Duração | Curva |
|---|---|---|
| Revelação de camada | 420 ms | `cubic-bezier(.22,1,.36,1)`, anéis de fora para dentro, 60 ms de defasagem |
| Entrada de card | 240 ms | ease-out, scale 0.96 → 1 |
| Contagem do score | 900 ms | ease-in-out, gauge varrendo junto |
| Linhas de oportunidade | stagger 80 ms | — |

**Loading é a bulb respirando. Nunca spinner.** Vale para toda espera do app.
Respeitar `prefers-reduced-motion`: sem movimento, a bulb pulsa só em opacidade.

---

## 4. Telas

### 4.1 Dashboard

```
┌──────────────────────────────────────────────────────────────────────┐
│ Continuous Optimization · <tenant-id> · Updated 14h ago               │
│                                    [24h|7d|30d]  [ Run analysis ]    │
├──────────────────────────────────────────────────────────────────────┤
│ ┌────────────────┐  ┌───────────────────┐ ┌───────────────────────┐  │
│ │   BLOOM SCORE  │  │ Improvements      │ │ Hidden bottlenecks    │  │
│ │      ╭───╮     │  │ discovered        │ │ removed               │  │
│ │      │ 76│ +4  │  │        12         │ │          3            │  │
│ │      ╰───╯     │  │ since last scan   │ │ this week             │  │
│ │ REL 57.7       │  └───────────────────┘ └───────────────────────┘  │
│ │ EFF 93.3       │                                                   │
│ │ HYG 95.0       │   13/14 detectors healthy · 1 not measured        │
│ └────────────────┘                                                   │
├──────────────────────────────────────────────────────────────────────┤
│ LAYER VIEW        ◜ User Experience    2 findings                    │
│                   ◜ Applications       7 findings                    │
│                   ◜ Data               1 finding                     │
│                   ◜ Network            0 findings                    │
│                   ◜ Infrastructure     4 findings                    │
├──────────────────────────────────────────────────────────────────────┤
│ OPPORTUNITIES                                          14 items      │
│ ● critical  sqs-demo reiniciou 678× em 24h            NEW      →     │
│ ● critical  S-407 CVSS 9.8 aberta há 12d              PERSIST  →     │
│ ● high      natura_appsize p75 7.394ms (2.9× limiar)  NEW      →     │
└──────────────────────────────────────────────────────────────────────┘
```

**Header** — `Continuous Optimization` · ambiente · "Updated X ago" · seletor `24h/7d/30d` ·
botão `Run analysis`.

O **"Updated X ago" é obrigatório e honesto** (UC-01): o dashboard pinta em < 1 s a partir do app
state, então o dado exibido é do último scan, não de agora. Esconder isso seria mentir sobre a
frescura.

**Card do Bloom Score** — gauge com contagem de 900 ms, três sub-scores com **uma casa decimal**
(mitigação da limitação §9.2 de `12-scoring.md`), e a linha `N/14 detectors healthy`.

**Layer View** — 5 camadas em ordem fixa, de fora para dentro:
`User Experience` → `Applications` → `Data` → `Network` → `Infrastructure`.
Reaproveita a construção da marca: anéis concêntricos sobre a origem, revelados de fora para dentro
com 60 ms de defasagem. Camada sem detector saudável renderiza **tracejada**, não vazia — vazio
significa "medi e está limpo", tracejado significa "não medi".

**Opportunities** — ordenada por `penalty` decrescente, entrada com stagger de 80 ms. Toda linha
carrega severidade, entidade nomeada, efeito quantificado e status (`NEW`/`PERSISTING`).

### 4.2 Drawer de finding
Superfície `--bloom-surface-raised`, elevação `overlay`.

1. **Título** — entidade + efeito quantificado
2. **Evidência** — valor, limiar, unidade, janela; tabular figures
3. **DQL** — bloco monoespaçado com botão de copiar. ⚠️ **D09 mostra a chamada de SDK**, não DQL,
   com nota explicando por quê (SLO não é consultável em Grail)
4. **Deeplink** — abre a entidade no app nativo. Ex. D07:
   `…/ui/apps/dynatrace.security.vulnerabilities/vulnerabilities/<vulnerability.id>`
5. **Histórico do fingerprint** — aparições entre scans, `firstSeen`, `ageHours`
6. **Nota de proxy** — só D11 e D15, conforme `12-scoring.md` §7
7. **Nota de amostra** — se `< 30` amostras, declarar que a severidade foi rebaixada

### 4.3 Scan em progresso
**14 linhas** (não 15 — D06 é lacuna), cada uma resolvendo para `OK` / `NO_DATA` / `ERROR`.
Bulb respirando no topo. Progresso real por detector, nunca barra falsa.

Falha isolada não derruba o scan: linha vira `ERROR` em vermelho e as demais continuam.

### 4.4 Primeiro uso / sem baseline
Sem delta. Copy: **"Baseline established. The next scan will show what changed."**
Não mostrar `+0` nem pintar 14 findings novos como deterioração — não houve deterioração, houve
primeira medição.

### 4.5 Estado degradado
Quando há detector cego, banner persistente:

> **1 of 14 detectors could not measure.** Reliability is frozen at its previous value —
> the score cannot improve while a detector is blind.

Lista os detectores cegos, o motivo, e o efeito no score. Traduz a trava do §4 de `12-scoring.md`
para linguagem de usuário. **Nunca** apresentar cegueira como saúde.

### 4.6 Histórico
Série do Bloom Score a partir dos bizevents, com os três sub-scores sobrepostos.
Declara o horizonte: **"History covers 45 days (bizevent retention)."**

---

## 5. Estados por tela

| Tela | Loading | Vazio | Erro | Degradado |
|---|---|---|---|---|
| Dashboard | bulb respirando | "No scan yet — run your first analysis" | erro de leitura do último scan + botão de retry | banner §4.5 |
| Opportunities | skeleton de 5 linhas | "Nothing to prioritize. 14/14 detectors healthy." | — | "Showing 11 of 14 detectors" |
| Drawer | bulb pequena | — | "Evidence unavailable" com a DQL mesmo assim | nota de proxy / amostra |
| Histórico | bulb respirando | "Not enough scans yet — history needs 2+" | — | lacunas na série marcadas, não interpoladas |

**A distinção que o vazio precisa carregar:** `"Nothing to prioritize. 14/14 detectors healthy."`
é diferente de `"No findings — 3 detectors could not measure."` A primeira é boa notícia; a segunda
não é notícia nenhuma.

---

## 6. Acessibilidade (critério S-09)

- Contraste **AA** nos dois modos, verificado nos 11 tokens
- Gauge com `aria-label`: `"Bloom Score 76 out of 100, up 4 since last scan"`
- Layer View navegável por teclado; cada camada é um elemento focável com `aria-label` contando findings
- Severidade **nunca** comunicada só por cor — sempre acompanha rótulo textual (`critical`, `high`)
- Lista de Opportunities é lista semântica, navegável por `Tab`, drawer abre com `Enter` e fecha com `Esc`
- `prefers-reduced-motion` respeitado em todas as animações do §3
