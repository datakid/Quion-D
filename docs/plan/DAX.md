# Quion D · DAX lab

**Draft · D agent.** Read [brief §§2,3,5,7–13](fable/PLAN.md), [Kit](SHARED.md), [audit](AUDIT.md), [trace](TRACE.md), [research](RESEARCH.md), [identity](fable/index.html.txt). Build `engines/dax` and `apps/d`; no VBA interpreter here. Consume frozen Kit, propose changes upstream. One approved milestone per change with cited tests, CI counts, demo and stop. A tool for inspection, learning and prototyping, not an authority for business figures.

## Ask the owner

Please supply target Power BI Desktop and model compatibility versions, locale/collation, sanitized `.bim`, a complete TMDL folder with relative paths, equivalent `.pbit` including one with ≥100 measures and no data, `.dax` queries, XLSX/CSV star schema including a date table, model diagram and expected inventory. Include calculated columns, inactive relationships, formats, hidden objects and known unsupported objects. Request reference queries, typed rowsets, matrix totals under named slicers, engine/version metadata and mixed legacy `.quion`. Confirm approved Kit revision, date behavior and D4 targets. Do not send production models. Is Excel Power Pivot metadata or PBIX metadata required beyond Fable? Treat either as an expansion until approved.

## Two workflows, one model

**Review without data:** identify file variant → inventory model entities and original expressions → browse diagram and measures → search, navigate references and lint → export review. **Evaluate with data:** bind local columns to those stable identities → validate relationships → preflight selected expressions → run matrix or query → explain actual values. Missing data is not zero, BLANK or an empty table. Browsing must not require evaluation. D0 files mean local tables; D3 adds metadata import per Fable. Do not label D2 a complete product or accelerate D3 without C4 approval.

## D0 · model before functions

- Define stable table/column/measure/relationship IDs and source spans. Keep display names separate from identity. Columnar typed vectors with blank state; preserve integer, decimal/fixed precision, floating, boolean, text and temporal distinctions. Capture culture, model version, sort and format metadata. Design explicit absent-data state for D3.
- Load local XLSX/CSV through Kit, preview types and header changes, bind fields explicitly. Model active/inactive many-to-one relationships, directions, calculated-column definitions, measures and marked date table. Build keys, adjacency, cardinality and diagram projections. Distinguish duplicate one-side keys, unmatched facts, incompatible types, ambiguous paths and cycles. Do not assume an invalid fact key means the row disappears. Check date uniqueness, blanks and continuity per target.
- Test Sales with Product, Customer and Date, active OrderDate, inactive ShipDate and an unmatched product. Treat blank-row behavior as an engine test. Preserve invalid metadata for review but block dependent computation.

**Gate/demo:** load files, intentionally break unique keys, locate offending rows, repair binding, validate star schema and reopen with the same IDs and relationship states. Compare counts and diagram edges to owner inventory.

## D1 · query and context engine

1. Worker parser with spans for `DEFINE` MEASURE/VAR/TABLE/COLUMN, `EVALUATE` result sets, `ORDER BY`, `START AT`, scalar and table expressions, iterators and nested `VAR/RETURN`. Bind query scope separately from persistent model; diagnose duplicate, ambiguous and cyclic definitions. Test quoted identifiers, multiple result sets, shadowing and qualified names.
2. Explicit context: immutable filter sets with column lineage, row-context stack, variable scopes, effective relationship state and expanded-table membership. Trace active filters and visible row sets. Propagate through allowed paths to stability. Never substitute row context for filter context. Evaluate calculated columns in dependency order, measure references with documented implicit transition.
3. Implement CALCULATE from cited cases: evaluate filter arguments in incoming context, derive new context including transition, apply relevant modifiers and explicit filters with documented replacement/intersection semantics. Verify nested changes, KEEPFILTERS, REMOVEFILTERS/ALL, USERELATIONSHIP and expanded tables rather than sequentially narrowing one array. Guard unsupported modifiers. Distinguish strict and loose equality, BLANK, empty strings, zero, empty aggregates, currency precision, collation and ties.
4. Rank ~120 tier-one functions from research. Start with aggregate, iterator, filter, table shaping, relationship and logical families. For each test all claimed signatures and exact limitations. Emit real trace nodes at evaluation time: parent, expression span, input/output context IDs, filter deltas, relationship path, intermediate table handle and typed result. Cache by model revision, expression and full relevant context, not just measure name.

**Gate/demo:** compare cited semantic suite and typed results against owner engine. Show one iterator with a measure and an inline aggregation, a replacement versus keep-filter pair, alternate date, an unmatched key and a tied TOPN. Refusal is not parity. No test means missing in generated coverage.

## D2 · workbench and Context Inspector

- Diagram with active/inactive edges and validation, measure editor and independent `.dax` query runner with result tabs. Use Kit CM6, grid, palette and progress. Keep generated query text editable. Explicitly distinguish saved definitions from query-local overrides.
- Matrix rows, columns, slicers, subtotals and grand total evaluate at their own contexts, never by summing displayed cells. Click or keyboard-select a cell to see originating filters, propagated keys, each transition, each CALCULATE branch, intermediate tables and final value. Drill to source. Page large tables; disclose truncated views, not fabricated values. On edits invalidate stale traces. A cached result links to the actual trace or triggers an explicit re-evaluation.

**Gate/demo:** select region × year, change slicer, compare a non-additive total with child values and inspect both. Assert every matrix cell including totals maps to its actual run, context identity and returned value. Compare filter cases against native outputs; verify internal trace order with instrumented tests, not a claim of native engine internals.

## D3 · import and review

1. Detect BIM JSON model, TMDL document set (folder or selected relative files), PBIT template version and model metadata. Validate compatibility, preserve source/locations, hierarchy and unknown properties. Coordinate partition M text with [M agent](M.md); never run a connector. Distinguish absent, unreadable and unsupported entities. Probe real PBIT variants; documentation of templates alone is not a binary contract.
2. Normalize tables, columns, measures, formats, expressions, relationships, hidden flags and date markings. Link definitions and dependents with cycle/unresolved markers. Provide model tree, diagram, search, references, formatter preview and lint (DIVIDE candidates, seemingly unused measures with external-use caveat). Unknown syntax stays visible. Bind local data separately with type checks; never silently populate samples.
3. Export DAX script, TMDL and Markdown with explicit scope and loss report. Verify reparse and compare identities and expressions; refuse misleading round-trip exports. Keep original unchanged.

**Gate/demo:** browse ≥100 measures from real data-free PBIT, find one, follow upstream/downstream references, inspect inactive path, run lint, export report. Compare names, counts and edges against model authoring tool. Repeat normalized-object comparison for BIM/TMDL and verify unbound run is blocked.

## D4 · depth

Extend time intelligence, bidirectional and many-to-many relationships, profile execution and memory. Mark partial until proven; block unsupported paths. Proposal: compare leap-year, missing-date, bridge-table and ambiguous-path cases to approved native versions and benchmark cold/warm matrix under agreed budgets. Ask for exit criteria and placement before scheduling. No live Power BI/Analysis Services, PBIX data extraction, RLS enforcement or DirectQuery; calculation groups later only. Do not infer access controls from metadata.

## Agent links

[Repo](https://github.com/datakid/quion-D) · [engine](https://github.com/datakid/quion-D/blob/main/engine.js#L20-L44) · [UI](https://github.com/datakid/quion-D/blob/main/app.js) · [import](https://github.com/datakid/quion-D/blob/main/actions.js#L13) · [DAX reference](https://learn.microsoft.com/en-us/dax/) · [functions](https://learn.microsoft.com/en-us/dax/dax-function-reference) · [queries](https://learn.microsoft.com/en-us/dax/dax-queries) · [CALCULATE](https://learn.microsoft.com/en-us/dax/calculate-function-dax) · [relationships](https://learn.microsoft.com/en-us/power-bi/transform-model/desktop-relationships-understand) · [TMSL](https://learn.microsoft.com/en-us/analysis-services/tmsl/tabular-model-scripting-language-tmsl-reference) · [TMDL](https://learn.microsoft.com/en-us/analysis-services/tmdl/tmdl-overview) · [PBIT](https://learn.microsoft.com/en-us/power-bi/create-reports/desktop-templates) · [native DAX query view](https://learn.microsoft.com/en-us/power-bi/transform-model/dax-query-view) · [DAX Guide](https://dax.guide/) · [SQLBI context transition](https://www.sqlbi.com/articles/understanding-context-transition-in-dax/). Secondary sources guide tests, not proof.