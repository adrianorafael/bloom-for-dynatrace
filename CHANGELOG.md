# Changelog

All notable changes to **BLOOM for Dynatrace** are documented here.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versioning: [Semantic Versioning](https://semver.org/), where "breaking" means breaking for
the person running the app.

The version here must match `app.config.json` → `app.version`, which is the single source
of truth.

## [0.7.0] - 2026-12-02

### Changed
- **The home screen tells the day's story in three scenarios, one per score pillar**, read top to bottom, from what hurts now to what will hurt over time:
  1. **Delivery** (Reliability): is the environment delivering what it promises? *Hurts now.*
  2. **Capacity** (Efficiency): are resources holding up? *Will hurt soon.*
  3. **Debt** (Hygiene): is process debt piling up? *Will hurt over time.*
  Each scenario section reads: question → one-line verdict (open findings, critical, detector coverage and which did not measure) → where (count per layer) → its findings → its detectors (collapsed). The scenario pulling the score down most is marked **Most score impact**.
- The summary card shows the score, a **route** with the three scenarios (click to jump), and the changes since the last analysis.
- One status filter (with counts) and one search box apply to all three scenarios.
- The finding panel shows a **Classification** block: scenario, pillar, layer, detector and penalty.
- Only the presentation changed. Which detector feeds which pillar (and therefore the Bloom Score) is unchanged.

### Removed
- The onion map inside the app, the layer pages (`/camadas/*` now redirects to the home screen), and the pillar filter. **The onion stays as the app icon**, in the header, in the empty state and in the small analysis loader.

No scope changes. No change to cost per scan. No change to the persisted data format.

## [0.6.1] - 2026-12-02

### Fixed
- The selected layer now stands out on the onion: it gets a halo outline, and the other layers fade back.
- The findings table drops its secondary columns (Layer, Pillar, then Open for) when the card is narrow, such as on a 1024 px screen or with the detail panel open, so the Finding column stays readable.
- The scope list rows no longer re-mount on hover, which could drop keyboard focus.

## [0.6.0] - 2026-12-02

### Added
- **The onion is now the home screen.** A persistent "Layers" card draws the 5 layers from the outside in (User experience → Applications → Data → Network → Infrastructure). Color shows each layer's share of the open penalty, hatching marks a layer that was not measured, and a dashed outline marks partial coverage. Select a layer on the onion or in the list below it to "peel" it.
- **One page with a scope.** The whole environment and each layer share the same page: the onion stays on the left, and only the content on the right changes. "← / →" buttons move to the neighboring layer.
- **Status filter with counts**: Open · New · Persisting · Resolved · Not re-checked. **Resolved and not re-checked findings can now be listed**; before, they were counted but could not be shown anywhere.
- **Pillars explain the score.** Each pillar shows how many findings and how much penalty pull it down, with a "show" link that filters the list. A pillar filter and a Pillar column were added.
- **Detectors in this layer**, grouped as *with findings*, *did not measure* and *measured and found nothing*.
- **"Where it sits in the onion"** in the finding panel: layer, detector, pillar and penalty together, with a mini onion.
- A notice when the result was rebuilt from Grail history and coverage is unknown.

### Changed
- **New app icon: a whole onion** whose 5 bands meet at the tip and the root, the same geometry as the map on screen. The scan loader now "peels" the onion from the outside in.
- The score card has three groups: verdict + confidence, pillars, and changes since the last analysis. The permanent "detectors could not measure" banner moved next to the score, and the gauge became a number.
- Vocabulary: a finding the detector did not re-check is **Not re-checked**; a detector that did not run is **Did not measure**; **Not measured** is used only for layers and pillars. "Scan" became "analysis" in the Portuguese text.

### Removed
- The "Where it hurts" ranking and the flat "Coverage" list. Both are now part of the onion and of each layer's detector list.

No scope changes. No change to cost per scan. No change to the persisted data format.

## [0.5.2] - 2026-12-02

### Fixed
- The interface switches to Portuguese when either the Dynatrace language **or** the regional format is Portuguese, since the language list may not offer Portuguese.
- "< 0.001 GB" now uses the user's decimal separator.
- The finding detail panel closes when you switch screens.
- In the "Running" banner, the progress bar now sits under the text instead of beside it.

## [0.5.1] - 2026-12-02

### Added
- **New interface**, rebuilt only from Strato components. The redesign rationale (Nielsen heuristics, Gestalt, WCAG 2.2 AA) is in `specs/ui-redesign.md`.
- **Priorities list on the first screen**: every open finding, sorted by score penalty, with search, severity and "New only" filters. It replaces the five layer accordions that started closed.
- **Finding detail panel**: select a finding to see its evidence against the threshold, the DQL that proves it (with copy), and a link to the native Dynatrace app. Before this release, clicking a finding did nothing.
- **"Not measured" count** next to New, Resolved and Persisting, plus a **Coverage** panel that shows each detector's state.
- **Layer page** for each of the five layers.
- **Portuguese and English** interface, chosen from the user's Dynatrace preferences, with English as the fallback.
- **Warnings** for a failed scan (with **Try again**), the first-run baseline, and data older than 24 h.
- The **Run analysis** tooltip shows the Grail volume the last scan used.

### Changed
- **New app icon and mark, "bulb with core".** A solid band with a round core replaces the thin concentric rings, which read as an onion and disappeared at 16 px. The icon is now registered through `app.icon`; before, the launcher showed auto-generated letters.
- The app follows the **Dynatrace theme** instead of the operating system theme.
- Status colors now come from Strato tokens. The previous green, amber and coral text failed WCAG AA contrast in light mode.
- **History** uses a native time-series chart, with a gap where a pillar was not measured (not a drop to 0), and a sortable, paginated table.
- Navigation moved to the app header: **Today | History**.

### Fixed
- A failed **Run analysis** now shows an error instead of failing silently.
- `react-is` is pinned to the React 18 major. With `react-is` 19, Strato's slot detection silently dropped header navigation.

No scope changes. No change to cost per scan (≈ 0.79 GB). No change to the persisted data format.

## [0.4.0]

- Initial public release.
