# Next agent · Quion D

Start with [README](README.md), then [docs/PLAN.md](docs/PLAN.md). Work on a branch; `main` belongs to the owner.

## State

CI covers Chromium, Firefox and WebKit, on pull requests and pushes to `main`. Exact source paging, unmatched and duplicate row views, header mapping, filter change explanations, inventory and loss reporting, the fixture comparator and the import and filter fixes are in. Read the branch's latest CI run for results.

Since then: calculated tables, partial binding, one-to-one `RELATED`, table filters in `CALCULATE`, and `CALENDAR`, `DATEDIFF`, `IFERROR`, `FORMAT`, `RANKX`, `CONCATENATEX`, `LOOKUPVALUE`, `UNION`, `TREATAS`, `SUMMARIZE`. Want native results for `CONCATENATEX` over an empty table (BLANK here), `DATEDIFF` with a blank date (refused here) and `RANKX` ties.

The owner plans to run [native](native/README.md) in Power BI. Turn each difference into a native fixture, then fix it.

TMDL import was checked against output from Microsoft's serializer, and the app's TMDL export reads back with it.

## Next

1. Native fixtures from the owner (see [fixtures](fixtures/README.md)). D1 and D2 cannot close without them.
2. Math functions given BLANK currently treat it as 0. Confirm against a native result before changing.
3. Fixed decimal arithmetic beyond column sums, time functions, culture-specific sorting, and two-axis virtualization once D4 budgets are agreed.
4. Real BIM, TMDL and PBIT samples from the owner to check import variants.

D4 stays blocked until approved cases exist. Keep the Kit, fonts, vendor files and licenses unchanged.
