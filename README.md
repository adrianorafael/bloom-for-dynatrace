# Bloom for Dynatrace

> **What should I prioritize today?**

Bloom is a Dynatrace App that answers that question in under 2 seconds. It runs **14 detectors** across your environment — reliability issues, efficiency gaps, hygiene debt — and collapses them into a single **Bloom Score (0–100)** with a clear list of what changed since the last scan.

[![Dynatrace App](https://img.shields.io/badge/Dynatrace-AppEngine-1496ff?logo=dynatrace&logoColor=white)](https://developer.dynatrace.com/)
[![dt-app](https://img.shields.io/badge/dt--app-1.13.1-6c47ff)](https://developer.dynatrace.com/develop/dt-app/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Strato](https://img.shields.io/badge/Strato-Design%20System-1496ff)](https://developer.dynatrace.com/develop/ui/strato/)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

> ⚠️ **Community project.** Not an official Dynatrace product. Use at your own discretion. The app reads your observability data using scopes you grant it — it never writes to your environment except to persist its own scan history.

---

## What it detects

14 detectors across 3 pillars and 5 infrastructure layers.

### 🔴 Reliability — *Is the environment delivering what it promises?*

| Code | Detector | Window | Weight |
|------|----------|--------|-------:|
| D02 | Recurring alerts (alert fatigue from repeated triggers) | 7 d | 1.2 |
| D03 | High error rate in logs | 24 h | 1.0 |
| D05 | Problems open longer than 24 hours | 7 d | **1.5** |
| D09 | SLOs closest to burning their error budget | 7 d | **1.5** |
| D10 | Mobile views with worst UX latency | 7 d | 0.8 |
| D11 | Degraded network connections (DNS errors, packet loss) | 24 h | 0.9 |
| D13 | Slowest external APIs (p95) | 3 h | 1.1 |
| D14 | Worst database query performance (p95) | 3 h | 1.2 |
| D15 | Failing synthetic monitors | 24 h | 1.0 |

### 🟡 Efficiency — *Am I wasting or saturating resources?*

| Code | Detector | Window | Weight |
|------|----------|--------|-------:|
| D04 | Infrastructure hosts above 90% utilization | 24 h | 1.2 |
| D12 | Kubernetes pods with most restarts | 24 h | 1.0 |

### 🔵 Hygiene — *Is process debt accumulating?*

| Code | Detector | Window | Weight |
|------|----------|--------|-------:|
| D01 | Alert fatigue (entities triggering too many alerts) | 7 d | 0.8 |
| D07 | Critical vulnerabilities open longer than 7 days | 6 h | **1.4** |
| D08 | Workflows with highest failure rate | 7 d | 0.7 |

> D06 is an intentional gap — the slot is reserved, detector count is 14.

---

## How the Bloom Score works

```
Bloom = round( 0.50 × Reliability + 0.30 × Efficiency + 0.20 × Hygiene )
```

Each pillar uses an **exponential decay** formula so that the first few critical findings cost much more than the fiftieth:

```
pillar_score = 100 × exp( −Σ penalties ÷ (60 × healthy_detectors) )
```

`K` scales per detector count, so a pillar with 9 sensors isn't structurally penalized against one with 2.

### How a finding becomes a penalty

```
penalty = S(severity) × W(detector) × A(age) × I(impact)
```

| Factor | Range | What it represents |
|--------|-------|--------------------|
| **S** severity | `critical` 10 · `high` 6 · `medium` 3 · `low` 1 | How serious |
| **W** detector weight | 0.7 – 1.5 | How much that finding type matters |
| **A** age | 1.0 – 1.5 | `1 + min(0.5; 0.05 × days)` — saturates at 10 days |
| **I** impact | 0.5 – 1.5 | How intense within the detector's own scale |

The age factor saturates at 10 days deliberately: a problem open for 30 days and one open for 10 hurt equally. Beyond that point the age no longer changes your priority for the day.

### Score ranges (reference, not SLA)

| Score | Reading |
|-------|---------|
| 90–100 | Clean environment, issues are isolated |
| 70–89 | Healthy with known debt |
| 40–69 | Real accumulated work |
| < 40 | Multiple simultaneous critical problems |

---

## Delta — the number that matters most

Every finding has a **stable fingerprint** that survives between scans even when metric values change. This enables:

| Status | Meaning | Card |
|--------|---------|------|
| **NEW** | Fingerprint didn't exist in the previous scan | *New findings* |
| **PERSISTING** | Was there before, still there | *Still open* |
| **RESOLVED** | Was there, detector ran OK, fingerprint didn't return | *Bottlenecks removed* |
| **UNKNOWN** | Was there, but detector was blind this scan | counted separately |

**Anti-blindness rule:** `RESOLVED` requires three conditions simultaneously — the finding existed before, the detector ran successfully, and the fingerprint did not return. If a detector was blind, its findings become `UNKNOWN`, not `RESOLVED`. A pillar with blind detectors is capped at its previous score — **blindness never makes the score go up.**

---

## Reading the screens

The interface is in Portuguese when the user's Dynatrace language or regional format is Portuguese, and in English otherwise. It follows the platform theme (light or dark) and is built from Strato components. The only custom drawing is the onion map, because no Strato chart shows nested layers.

**The onion (left, always visible).** Five layers, always in the same order from the outside in: `User Experience` → `Applications` → `Data` → `Network` → `Infrastructure`.

| On the onion | In the list below it | Meaning |
|---|---|---|
| Stronger purple | "27% of the penalty" | Bigger share of the open penalty: where it hurts most |
| Number in a circle (red if critical) | "3 findings", "1 critical" | Open findings in the layer |
| Hatching and "?" | **Not measured** | No detector in this layer returned data |
| Dashed outline | "7 of 8 detectors measured" | Partial coverage |

Select a layer on the onion or in the list to peel it. **Whole environment** goes back to the full view.

**Whole environment (right)**

| Block | What it shows |
|-------|---------------|
| **Bloom Score** | The score, its change since the last analysis, and a confidence line when detectors did not measure. **Pillars** show how many findings and how much penalty pull each one down, with **show** to filter the list. **Since the last analysis** lists New · Resolved · Persisting · Not re-checked, and each one filters the list. |
| **Priorities** | Findings filtered by status (with counts), pillar and search. Select a row to open the detail panel: evidence against the threshold, **where it sits in the onion** (layer, detector, pillar, penalty), the DQL that proves it, and a link to the native Dynatrace app. |

**A layer (right)**: the layer's detectors, grouped as *with findings*, *did not measure* and *measured and found nothing*, plus the layer's findings. Use **← / →** to move to the neighboring layer.

**History** shows the score and its pillars over time. A scan where a pillar was not measured leaves a **gap** in the line, not a drop.

> **Not measured is not clean.** A hatched layer means the app does not know. The screens always say so in words, not only with color or pattern.

---

## Thresholds and targets

| Detector | Target / threshold | Impact factor scale (0.5 → 1.5) |
|----------|--------------------|----------------------------------|
| D01 | ≥ 5 triggers to enter the list | 1 → 20 distinct entities |
| D02 | ≥ 2 occurrences with at least 1 today | 2 → 10 recurrences |
| D03 | — (ranked by volume) | 100 → 10,000 errors/day |
| D04 | **90%** CPU/memory usage | 90% → 100% |
| D05 | **24 h** open | 1 → 10 days |
| D07 | **7 days** since detection, CVSS ≥ 7 | CVSS 7.0 → 10.0 |
| D08 | ≥ 10 executions and ≥ 1 failure | 5% → 50% failure rate |
| D09 | 50% of error budget consumed | 50% → 100% consumed |
| D10 | **2,500 ms** at p75 | 1× → 4× the target |
| D11 | 1% DNS error or 0.1% packet loss | 1% → 30% (DNS) |
| D12 | ≥ 10 restarts in 24 h | 5 → 700 restarts |
| D13 | **500 ms** at p95 | 1× → 4× the target |
| D14 | **50 ms** at p95 | 1× → 4× the target |
| D15 | 99.5% availability | 1 → 20 points below |

---

## Known limitations

**Where the app uses proxies:**
- **D11** does not measure TCP retransmission — that metric doesn't exist in Grail. It uses DNS errors and packet loss instead. It correlates with network degradation, it is not a direct measurement.
- **D15** measures a synthetic journey from fixed robot locations. It tells you if the page responds within SLA, not the real user experience.

**Sampling:**
- **D03**, **D13**, and **D14** read 1 in 100 records and extrapolate. Numbers appear as estimates (`~3,100 errors`), not exact counts. This is the trade-off for keeping scan cost under control.

**Small sample:**
- **D10** requires **30 samples** in the window. Below that, severity is downgraded one level and the `I` factor is fixed at 0.5, because a percentile over a handful of events is noise.

**Score is not comparable across environments.** The weights and thresholds were calibrated on a real environment. In another tenant, the same thresholds may be too lenient or too strict.

**Top 5 per detector, not a complete inventory.** If a detector finds 40 pods with restarts, you see the 5 worst. Bloom prioritizes, it does not inventory.

---

## Cost

Each scan declares how much it scanned. The footer shows the total. Hard ceiling: **2 GB per scan** — above that, Bloom stops remaining detectors and marks them blind rather than spending silently.

| Class | Detectors | Cost |
|-------|-----------|------|
| Free | D04, D08, D09, D11, D12, D15 | 0 GB — metrics and system events |
| Sampled | D03, D13, D14, D10 | ~0.02 GB each |
| Expensive | D01, D02, D05 | 0.62 GB — **one shared query across all three** |
| Medium | D07 | ~0.12 GB |

**Typical scan measured: ~0.79 GB in 1.8 s.**

D01, D02, and D05 share a single `dt.davis.problems` query. Running them independently would cost 3× — the source cache deduplicates this automatically.

---

## Persistence

Scan state is stored in **Dynatrace App State** (same mechanism as other platform apps):

- `bloom.lastScan` — latest complete scan, used as the delta baseline
- `bloom.scoreHistory` — score series, up to 500 scans

Optionally, each scan is also ingested to Grail as business events if the `storage:events:write` permission is granted to the app's service account — enabling DQL queries over historical scans. If the permission is absent, app state serves as the system of record (the footer shows which storage path succeeded).

---

## Installation

### Prerequisites

- Node.js ≥ 18
- A Dynatrace environment (SaaS or Managed with AppEngine)
- `dt-app` CLI: `npm install -g @dynatrace/dt-app`

### Steps

**1. Clone and install dependencies**

```bash
git clone https://github.com/adrianorafael/bloom-for-dynatrace.git
cd bloom-for-dynatrace
npm install
```

**2. Set your environment**

Edit `app.config.json` and replace `YOUR-ENVIRONMENT` with your Dynatrace environment ID (copy it from your Dynatrace address bar):

```json
{
  "environmentUrl": "https://your-tenant.apps.dynatrace.com/"
}
```

**3. Deploy**

```bash
npm run deploy
```

The CLI will prompt for authentication if needed. After deployment, open your Dynatrace environment and search for "Bloom" in the App Catalog.

### Required scopes

The app declares these scopes in `app.config.json`. They are requested during installation:

| Scope | Used by |
|-------|---------|
| `storage:events:read` | D01/D02/D05 (Davis problems), D08 (system events) |
| `storage:logs:read` | D03 (error logs) |
| `storage:metrics:read` | D04, D11, D12, D15 |
| `storage:user.events:read` | D10 (mobile RUM) |
| `storage:entities:read` | Entity name resolution |
| `storage:bizevents:read` | Read previous scan snapshot from Grail |
| `storage:events:write` | Ingest scan snapshot to Grail (optional — app state works without it) |
| `storage:security.events:read` | D07 (vulnerabilities) |
| `storage:spans:read` | D13, D14 (traces) |
| `slo:slos:read` | D09 (SLOs are not queryable via DQL) |
| `state:app-states:read` | Scan cache and history |
| `state:app-states:write` | Scan cache and history |

### Local development

```bash
# Copy the MCP config template and fill in your tenant URL
cp .mcp.json.example .mcp.json

# Start the dev server (opens browser automatically)
npm run start
```

> Update the `url` in `.vscode/launch.json` to match your `environmentUrl` before debugging.

---

## Project structure

```
bloom-for-dynatrace/
├── api/
│   ├── core/
│   │   ├── types.ts          # Central contracts: Finding, ScanSnapshot, DetectorResult
│   │   ├── scoring.ts        # Bloom Score formula and pillar calculation
│   │   ├── delta.ts          # NEW/PERSISTING/RESOLVED/UNKNOWN classification
│   │   ├── fingerprint.ts    # Stable SHA-256 fingerprint (length-prefixed)
│   │   ├── persistence.ts    # App state + optional Grail ingest
│   │   ├── registry.ts       # Detector registry (PLANNED + DETECTORS arrays)
│   │   ├── source-cache.ts   # Memoized DQL source (D01/D02/D05 cost sharing)
│   │   └── budget.ts         # 2 GB scan budget tracker
│   ├── detectors/
│   │   ├── problems.ts       # D01, D02, D05 (shared Davis problems query)
│   │   ├── apps.ts           # D03, D07, D08, D10, D13, D14, D15
│   │   ├── infra.ts          # D04, D11
│   │   ├── D09.ts            # D09 (SLO via SDK, not DQL)
│   │   ├── D12.ts            # D12 (Kubernetes pod restarts)
│   │   └── kit.ts            # Shared scoring helpers
│   ├── run-scan.function.ts  # Scan orchestrator (runs as App Function)
│   ├── get-last-scan.function.ts
│   └── get-history.function.ts
├── ui/
│   └── app/
│       ├── pages/
│       │   ├── ScopePage.tsx  # Whole environment and each layer (one page, one scope)
│       │   └── History.tsx    # Score over time (TimeseriesChart) and table
│       ├── components/        # OnionMap, LayersCard, ScoreCard, FindingsTable, LayerDetectors, FindingDetails, BloomMark
│       ├── i18n/              # pt-BR and en catalogs (react-intl)
│       └── state/             # Scan state, list filters and pure selectors (with tests)
├── docs/
│   ├── 10-prd.md             # Product requirements
│   ├── 20-architecture.md    # Architecture and stack decisions
│   ├── 21-adr/               # Architecture Decision Records (ADR-001..006)
│   └── 50-guia-de-interpretacao.md  # Full interpretation guide (Portuguese)
├── app.config.json           # App ID, version, scopes
└── .mcp.json.example         # Template for local MCP/dev config
```

---

## How it works — technical notes

**Scan orchestration.** `run-scan.function.ts` runs as a Dynatrace App Function (server-side, not in the browser). It executes up to 4 detectors in parallel with a 20-second timeout per detector. A detector that errors becomes `ERROR` health — the scan continues with the remaining detectors.

**Source cache.** D01, D02, and D05 all need the same `dt.davis.problems` query. A memoized source cache ensures this query runs once per scan, not three times. Cost is attributed only to the first caller.

**Fingerprinting.** Each finding gets a SHA-256 fingerprint: `sha256(len:detectorId|len:entityId|len:discriminator)`. The length-prefixed format prevents ambiguity — without it, `('D01','a|b','c')` and `('D01','a','b|c')` would produce the same hash.

**Anti-blindness clamp.** If a detector is blind (ERROR or NO_DATA), its pillar score cannot exceed the value from the previous scan. This ensures that disabling detectors never artificially improves the score.

**Budget enforcement.** The `BudgetTracker` accumulates `scannedBytes` from all queries. Above 2 GB, remaining detectors are aborted and marked `ERROR` rather than silently continuing. The scan completes in a degraded state with declared blind spots.

---

## Troubleshooting

| Symptom | Cause & fix |
|---------|-------------|
| `Not saved to Grail` in footer | `storage:events:write` not granted. App state is still used. Grant the permission in your environment's IAM policy if you want Grail archival. |
| `1 of 14 detectors reported data` | One or more detectors returned `NO_DATA` or `ERROR`. Open the hatched or dashed layer on the onion: its detector list shows which ones did not measure. |
| Score jumped after first scan | First scan has no baseline, so delta is `null`. Compare from the second scan onward. |
| D09 shows no SLOs | No SLOs configured in your environment, or `slo:slos:read` not granted. |
| D10 shows no mobile data | No RUM mobile data in the window. The detector requires ≥ 30 samples per view. |
| App doesn't open after deploy | Check that `environmentUrl` in `app.config.json` matches your tenant. Run `npm run info` to verify the target. |

---

## Contributing

Pull requests are welcome. For significant changes, open an issue first to discuss the approach.

**Adding a detector:** implement `Detector.run(ctx: ScanContext): Promise<DetectorResult>` in `api/detectors/`, register it in `api/core/registry.ts`, and validate the DQL against a live environment before merging.

**Scoring changes:** the formula is in `api/core/scoring.ts`. Unit tests in `api/core/scoring.test.ts` must pass. Any change to `K_base`, pillar weights, or penalty factors will invalidate historical score comparisons — document it.

---

## License

MIT — see [LICENSE](LICENSE).

---

*Community project by [Adriano Silva](https://github.com/adrianorafael). Not affiliated with or endorsed by Dynatrace.*
