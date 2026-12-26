# Check Quion D against Power BI

The model and its rows are inside one script, so there are no data files to load and nothing to refresh.

| File in `kit/` | What it is |
|---|---|
| `model.tmdl` | Five small tables, five relationships, three measures |
| `queries.dax` | 71 cases returned as one table |
| `questions.dax` | 10 cases where Quion D refuses or is unsure |
| `quion.tsv` | Quion D's own answers |

## Power BI Desktop on Windows

1. Open a blank report.
2. Open **TMDL view**. If you do not see it, turn it on under Options, Preview features, and restart.
3. Paste all of `model.tmdl` and select **Apply**.
4. Open **DAX query view**, paste `queries.dax` and select **Run**.
5. Copy the whole result grid into a text file named `results.tsv`.
6. In the same view, paste `questions.dax`. Highlight one `EVALUATE` block at a time and run it. Add each row to `questions.tsv`. If one fails, add its ID, a tab, then `ERROR:` and the message.

If a table is empty after step 3, select **Refresh** once.

Microsoft says TMDL scripts can also be applied to a model in the Power BI service, which needs a work or school account. This kit has not been tried there.

## Compare

```
node native/compare.mjs results.tsv questions.tsv
```

Or send both files back in chat. Each difference shows the query, Quion D's answer and Power BI's.

## Checked here

Microsoft's own TMDL serializer (Tabular Object Model, on Linux) reads `model.tmdl` with the intended column types and relationships and reports no validation errors. No DAX has run in a Microsoft engine.

Run `node native/build.mjs` after changing `spec.mjs`. CI fails if `kit/` is stale.
