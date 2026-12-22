# Conformance cases

Each file in `cases/` is one question. `expected/` holds the answer. Work out your own answer from the written rules before you look.

A case has an `id`, a `title`, an `operation` and its `inputs`, a list of documents.

| Operation | Do this | Answer with |
| --- | --- | --- |
| `validate` | Check the document | `errors`: the codes from [record.md](../specification/record.md#invalid-documents), each once, in alphabetical order. An empty list means valid. |
| `score` | Score the report on every standard metric and every metric it defines | `verdicts` and `results` |
| `pool` | Combine the reports on the case’s `metric` for the product whose `id` is the case’s `product` | `pooled`. When `true`, `versions`, `sources` and `results`. When `false`, `failed`: the names from [reporting.md](../specification/reporting.md#pooling) in alphabetical order. |
| `rewrite` | Read the report and write it back | `rewritten`, the document you wrote, and `verdicts` |

Every document in a `score`, `pool` or `rewrite` case is valid.

- A **verdict** has `repetition`, `product` (its key), `metric`, `verdict`, and for a `no` or `unknown` verdict `because`. For a report that publishes counts alone, `verdicts` is the text `not_available_at_this_level`.
- A **result** has `metric`, `product`, `scenarios`, `rate`, and where they apply `factors`, `origin` and `parts`, as [metrics.md](../specification/metrics.md#results) defines them. After pooling, `product` is the key the first report uses.
- A **source** has the `report` id, `measured` and `eligible`, and `from` and `to`: the first and last dates its repetitions ran, as `YYYY-MM-DD`. Leave both out when no repetition has a `measured_at`.
- **`versions`** is the list the pooled reports share, as the first one writes it.

In both, `metric` is the name alone for a standard metric and `id@version` for a vendor’s.

An expected file lists the verdicts and results that matter to its case. Extra ones in your answer are fine.

## Checking an implementation

Print one JSON object per line, one for each case, with its `id` and your answer. Then run:

```bash
npm install
node tools/compare.mjs your-answers.jsonl
```

`npm test` runs the reference tools against the same cases. The written rules govern. Where a case and the text disagree, that is a defect to report.
