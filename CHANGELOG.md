# Changelog

All notable changes to **BLOOM for Dynatrace** are documented here.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versioning: [Semantic Versioning](https://semver.org/), where "breaking" means breaking for
the person running the app.

The version here must match `app.config.json` → `app.version`, which is the single source
of truth.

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
