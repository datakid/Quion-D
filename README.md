# Quion D · DAX lab

A local workbench for learning DAX, inspecting a model and explaining matrix results. Not affiliated with Microsoft. Not a substitute for validating business figures in the target engine.

**Next agent:** read [HANDOFF.md](HANDOFF.md), then the [standalone plan](docs/PLAN.md). The original brief and planning material are in `docs/plan/`. No external planning links are required.

## Run

Serve the repository root over localhost or HTTPS with a static server that serves JavaScript modules. Open `index.html` for the workbench or `tests.html` for the browser suite. No build, installation, remote API, accounts, database or URL parameters. Opening via `file:` does not reliably support module workers. No deployment URL has been issued here.

- Matrix starts with Retail Sales. Select a cell, including a total, to see its filter context, trace and source previews. Arrow keys navigate. Select a trace step for inputs and output. Run profile covers the entire job.
- Edit a measure or open Query and use Ctrl/⌘ + Enter. Query-local definitions don't replace model measures. Use Model to check relationships and Explorer to inspect column bindings.
- Import local CSV/TSV or XLSX data, `.dax` queries, `.qd` snapshots or a supported subset of BIM, TMDL and PBIT metadata. Review provides search, reference links, lint and formatting preview. Measure exports are lossy, not deployable model backups.
- Source rows and trace tables page through every row a step read, up to 2,000,000 row references per job. Validation opens unmatched and duplicate key rows in full.
- `CALCULATE` accepts a boolean filter over one column, a filter table over one column, or a whole table such as `FILTER(Sales, ...)`. Replacing or removing part of a whole-table filter is refused.
- `IN`, `{...}` lists, `DATATABLE` and calculated tables from BIM, PBIT or TMDL work. [native](native/README.md) holds a ready-made comparison with Power BI.
- BIM and PBIT calculated tables are built once their source data is bound. Calculated columns compute when a query references them.
- An unbound table, unsupported relationship or failing calculated column refuses only the queries that need it. A one-to-one relationship serves `RELATED` lookups but does not propagate filters.
- Binding previews samples and types first, and asks which header fills each missing column.
- Date and date-time values load as ISO text; XLSX dates are read from their serial numbers, so no time zone is involved; time-only cells use 1899-12-30 and elapsed durations stay numbers. Day/month/year, month/day/year and comma decimals load only when chosen while binding. Time zone offsets stay text.
- Fixed decimal columns keep four places, up to 900 billion per value, and add exactly in SUM, SUMX and AVERAGE of a column. Other arithmetic is binary.
- Transition and filter steps list what changed in the filter context.
- Review shows TMDL, BIM and PBIT inventory: hierarchies, source locations, skipped objects and unread properties. TMDL export is refused if its measures would not reparse.
- System follows OS appearance. Ink and Paper override it. Only the appearance preference is written to `localStorage` (`quion.d.theme`). Models, queries and traces live in memory. Export `.qd` before closing: version `quion-d:1` stores model, raw data, imported originals when present and query, not UI state or traces. Treat exports as sensitive. The import limit is 8 MiB, including snapshots; a large export may exceed it.

## Checks

`node tests/static.mjs` rejects code comments and boundary breaks. CI runs `tests/browser.mjs` in Chromium, Firefox and WebKit: the `tests.html` suite, then every tab at desktop and phone width and in the dark theme, with an axe accessibility audit. To run it locally, install `playwright` and `axe-core` in any folder and use `PW_DIR=that-folder node tests/browser.mjs chromium`. Reference cases live in [fixtures](fixtures/README.md).

## Source map

`apps/d/` owns presentation, local files and worker requests. `engines/dax/` owns parsing, columnar binding, evaluation, metadata reference analysis and worker dispatch. App code must not import evaluator internals. `tests.js` exercises both pure functions and workers. `packages/kit-ui/`, `vendor/` and `brand/` contain the supplied shared files, licenses and local fonts. Keep these intact. The tab icon is a typographic D, not a new official brand asset.

See [the plan](docs/PLAN.md) for limits, evidence and outstanding work. Native golden results and real large PBIT fixtures are still needed.
