# Reference fixtures

`index.json` lists the files `tests.html` runs. Each file is one model and its cases, checked by `engines/dax/compare.js`: column names ignore case, row order counts, and BLANK, `0`, `""` and `FALSE` are all different. `tolerance` is relative.

| `provenance.kind` | Meaning |
|---|---|
| `documented` | Behaviour stated on a public Microsoft page named in `source`. |
| `internal` | Worked by hand from the fixture's rows. Guards invariants only. |
| `native` | Captured from a target engine. Requires `source`, `build`, `compatibility`, `locale` and `timeZone`. |

No native fixtures are bundled. Never produce expected values by running this evaluator.

## Adding a native fixture

1. Load sanitized tables in the target engine and run each query with an `ORDER BY`.
2. Copy `context.internal.json`, set `"kind": "native"` and fill in the environment.
3. Paste the engine's results into `cases[].expect`, one array of rows per `EVALUATE`, with `null` for BLANK.
4. Add the file name to `index.json`.

Wanted first: SUMX with a measure against an inline aggregate, filter replacement against KEEPFILTERS, REMOVEFILTERS and ALL on expanded tables, USERELATIONSHIP, math functions given BLANK, ROUND on binary halves, empty aggregates, tied TOPN and missing keys.
