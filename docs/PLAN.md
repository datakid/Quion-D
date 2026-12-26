# Quion D · standalone delivery plan

Scope: DAX only. A small tabular model where the user can follow a number back through the actual calculation. Two workflows: browse metadata without data, or bind local data and evaluate. Absent data never means zero, BLANK or an empty table. The milestones below are acceptance criteria, not declarations of parity.

## Decisions that carry forward

- Static HTML, CSS, modern ES modules and browser workers only. No npm build, framework, TypeScript, Rust, backend, remote service or database. No VBA, live connectors, PBIX extraction, RLS enforcement, DirectQuery or calculation groups.
- Pure JS model/evaluator, independent of DOM, storage and application state. Worker boundary with revision checks, cancellation and finite budgets. Reject unsupported cases by name and source span. No plausible fallback number.
- Consume available Kit unchanged. The current tree supplies Kit CSS, editor, I/O and runtime, not a complete shared workbench. App-local grid, pickers, theme, review and file adapters remain in D. Do not edit Kit to fix a D issue.
- Local fonts, Daffodil #FFB627, Ink/Paper plus System, 28px grid rows, 1px lines and 2px radii. Flat controls, no shadows, gradients, pills, Microsoft ribbon or second brand accent. No code comments. Keep the non-affiliation notice. Do not invent official brand assets.

## Gates and remaining work

### D0 · Model and bindings — implemented subset

Typed column vectors, raw data for rebinding, stable IDs in snapshots, CSV/XLSX, measures, calculated columns, marked dates, one-direction many-to-one edges and model cards. Validate key types, blank/duplicate lookup rows, unmatched facts, ambiguity, cycles and date continuity. Unmatched facts stay in totals. Invalid models remain reviewable; evaluation currently blocks at model level.

**Close with:** load owner Sales, Customer, Product and Date files. Use active OrderDate and inactive ShipDate. Break and repair a lookup, find the exact rows, check the unknown member and reopen `.qd` with identical IDs and edge states. Compare against owner inventory. Done: interactive header mapping, type preview, date-time values, explicit day/month, month/day and comma-decimal input, and exact column SUM, SUMX and AVERAGE for fixed decimals. Open: data file cell locations; fixed decimal products, ratios and computed expressions, which are still binary and not compared with native rounding; other regional formats, time zone offsets, time functions and culture-specific sorting.

### D1 · Query semantics — partial, not certified

Parser spans, DEFINE MEASURE/VAR/TABLE/COLUMN, multiple EVALUATE sets, ORDER BY, START AT, quoted references, VAR/RETURN, row/filter contexts, transitions, relationships, selected CALCULATE modifiers, iterators, scalar and table functions. Trace execution, refuse unsupported signatures, retain source spans and isolate query scope. Parser recognizes 119 names; this is not 119 complete functions.

**Close with:** compare typed native outputs for SUMX with implicit measure transition versus inline aggregate, filter replacement versus KEEPFILTERS, REMOVEFILTERS/ALL on expanded tables, USERELATIONSHIP, BLANK vs zero/empty text, empty aggregates, tied TOPN, missing keys, nested filters and duplicate definitions. Cover all claimed signatures, projected aliases, lineage, locale/collation, precision and failure spans. Prioritize missing cases over increasing the function count. Record version, build, compatibility, locale, time zone, inputs, ordering and approved tolerances. No native goldens are bundled. The comparator and its format are in [fixtures](../fixtures/README.md), and [native](../native/README.md) has a one-paste model and query set for capturing them.

### D2 · Workbench and explanation — functional, bounded

Model, measure and independent query editors, result tabs, matrix axes with second-level subtotals, slicers, keyboard navigation, source previews and inspector. Every cell including totals evaluates separately. Verify root identity, context, actual value, trace bounds and parent order. Edits must invalidate stale results. Visible rows and filter changes must come from runtime data, never a reconstruction from the displayed grid.

**Close with:** compare region × quarter Margin % under two slicers with native values. Confirm non-additive grand totals; follow the actual transition and intermediate rows. Test keyboard focus after recompute, large grids, and screen readers. Trace branches load 150 nodes at a time. Source and trace tables page through the rows each step read, up to 2,000,000 row references per job; computed tables that are not source rows keep 100. Transition and modifier steps list their filter changes, and recompute keeps keyboard focus. Two-axis grid virtualization is outstanding and waits on agreed budgets: the matrix stops at 1,000 cells. Lookup-key iteration over 50,000 facts is covered by a test. CI runs an axe audit; behaviour with a real screen reader is untested.

### D3 · Metadata and review — partial

Browse BIM JSON, selected TMDL documents/folders and supported PBIT DataModelSchema JSON. Retain original text, search measures, follow dependencies in both directions, see unresolved/local references and cycles, lint, preview formatting and export DAX/TMDL/Markdown review snippets with explicit omissions. A lexical reference graph is not a full DAX binder. Never run partitions or connectors.

**Close with:** compare equivalent sanitized native BIM, TMDL and data-free PBIT with 100+ measures, hidden fields, formats, inactive links, unknown properties and unsupported entities. Verify inventory, source paths/locations, references, lint and blocked unbound execution. Reparse exports and compare expressions, reporting loss rather than promising round trips. The synthetic 105-measure test does not prove real template compatibility. Hierarchies, source locations, compatibility, skipped objects and unread properties are reported, and TMDL export is checked by reparsing. Calculated tables from BIM and PBIT build after binding, and a 38-table Microsoft template was exercised locally with made-up data; it is not stored in the repo. TMDL calculated tables, TMDL grammar and template variants remain incomplete.

### D4 · Depth — counters only, advanced semantics blocked

Run profile reports elapsed worker time, contexts, nodes, table scans, input rows, cache hits and copied preview rows. Not native timings or heap measurements. A one-to-one row lookup through `RELATED` is enabled because it moves no filters. Do not enable advanced time intelligence, bidirectional or many-to-many propagation without approved leap-day, missing-date, bridge and ambiguous-path cases and matching native baselines. Agree cold/warm matrix and memory budgets before performance claims.

## Local reference archive

[Owner brief](plan/D.txt) · [D0–D4 detailed plan](plan/DAX.md) · [Fable §5](plan/fable/PLAN.md#5-quion-d-dax-lab) · [Identity board source](plan/fable/index.html.txt) · [Shared contracts](plan/SHARED.md) · [Traceability](plan/TRACE.md) · [Historical audit](plan/AUDIT.md) · [Research brief](plan/RESEARCH.md).

These are planning snapshots copied from the supplied brief and Quion-M `docs/plan`, not runtime dependencies. Their historical links, old combined-product observations, proposed tooling, other languages and research assignments do not override the D-only constraints above. The identity board is reference text, not a runnable site. No need to fetch another repo to continue.
