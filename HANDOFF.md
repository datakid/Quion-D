# Next agent · Quion D

Start with [README](README.md) and [docs/PLAN.md](docs/PLAN.md). The latter is the self-contained scope, acceptance checklist and map to the copied original material. Do not re-import the historical combined app or restart D0. The workspace began empty; the baseline is `datakid/Quion-D` main tree `cbbbf60e6e9f7eb40ce3d3ac0a1ecbd14925c024`. The owner copies the static files, commits and pushes. No upstream push, CI or deployment was performed here.

## Delta to copy over that baseline

- `index.html`, `favicon.svg`, `apps/d/theme.js`, `apps/d/finish.css`, `apps/d/picker.js`, `apps/d/ui.js`, `apps/d/app.js`: typographic tab icon and header, System/Ink/Paper, flat responsive controls, keyboard listboxes with windowed options, trace paging, BLANK detail and percentage consistency, source count and duplicate-header fixes, profile view, TMDL directory chooser and review navigation.
- `apps/d/files.js`, `engines/dax/{model,parser,review,run,worker}.js`: workbook budget, relationship identity checks, duplicate binding/variable refusals, token-based dependency and cycle analysis, worker counters. Keep `apps/d/lab.css` and supplied Kit, fonts, vendor files and licenses unchanged.
- `tests.html`, `tests.js`, `README.md`, `HANDOFF.md`, `docs/` including the archive. No generated build output needed.

## Reproduce locally

1. Serve the root over HTTP on localhost. Open `tests.html`, wait for `#log.done`. Last browser run: **166 assertions, 0 failures**. 119 names recognized with direct call fixtures detected; this is a string-based coverage hint, not a signature audit. The test page uses local synthetic data. A prior run timed out at the Kit default 8 seconds; final DAX test requests allow 30 seconds, application requests 15 seconds. Preview reported a sandbox iframe warning and network-busy notice even after the completed log. No CI or native results.
2. `index.html` starts on Retail Sales, Net Sales, East × Q2. Desktop 1280×800 and mobile 390×844 captures showed **55,750**, 12 source rows and a deliberately unmatched product warning. Small screens scroll tables horizontally and use the footer Inspector button. Desktop and mobile checks covered initial layout, not all interaction paths.
3. Keyboard picker tests cover open, End, Enter, typeahead, Escape and selecting System without writing a preference. Manually check persistent preferences on reload, an OS theme change, touch scrolling, dialog focus and assistive technology. Check Margin % against the inspector, select a total, open a trace step, switch source snapshots and inspect Run profile. Query runs with Ctrl/⌘ + Enter. Export before reload.
4. In Review, try a real TMDL folder and compare a measure containing a quoted bracket and a division. Confirm search, graph links, unresolved/local markers and inactive paths. Confirm no execution without bound data. Real-world imports and export round trips remain unverified.

## Next change, not a rewrite

Prioritize a typed reference fixture pack and comparator for D1/D2. Ask for a sanitized native star, target build, compatibility, locale, query sets and matrices under two named slicers. Start with replacement/keep, implicit transition, unmatched keys and alternate dates. Keep native expectations separate from internal invariants. Never derive goldens from this evaluator. If fixtures are unavailable, add internal assertions for each cell's trace range and parent containment plus cancellation after an edit, then address source paging without recalculating a different context.

Limits to preserve or explicitly replace: 8 MiB combined import, 50,000 rows per table, 200 members per axis level, 1,000 matrix cells, 80,000 trace nodes, 180,000 copied preview rows per job. Only appearance persists automatically. `.qd` may contain sensitive original files and data. No production data in fixtures. Advanced D4 semantics remain blocked; do not mark gates complete on synthetic results alone.
