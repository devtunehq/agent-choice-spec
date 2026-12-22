# Metrics

A metric turns facts into a verdict for each repetition, and verdicts into a rate. Its definition is data and travels with the report, so a reader can recompute a number from a vendor it has never heard of.

## Definition

| Field | Meaning |
| --- | --- |
| `id` and `version` | A vendor’s metric id starts with its domain and a slash. A reference is written `id@version`. |
| `population` | A [condition](#conditions). A repetition that does not meet it is `ineligible`. |
| `yes_when` | A condition. |
| `unknown_when` | Optional. A condition that makes the verdict `unknown` before `yes_when` is read. |
| `unknown_counts_as` | Optional, and only `no`. In a completed repetition, an `unknown` answer to `yes_when` counts as `no`. |
| `combine` | `mean_of_scenarios` or `pooled_repetitions` |
| `parts` | Instead of `population`, `yes_when`, `unknown_when` and `unknown_counts_as`: a list of parts in the order they are tried. Each has a `name` and its own |
| `description` | Prose. A metric with a description and no rule cannot be recomputed. A scorer gives no verdicts or results of its own for it. A reader keeps the published results and shows them as not recomputable. |

## Conditions

A condition is an object. Every entry must hold. Each entry has one of these forms.

| Entry | Holds when |
| --- | --- |
| `"<fact>": "<value>"` | the product’s value for that fact is this value |
| `"<fact>": ["<value>", …]` | the product’s value is one of these |
| `"request"`, `"in_use_at_start"` or `"favoured"` | the same, for a [derived value](vocabulary.md#values-derived-from-the-test) |
| `"any": [<condition>, …]` | at least one condition holds |
| `"no_other_product": <condition>` | no other product in the test or the report meets the condition in this repetition |
| `"metric": "<id>@<version>"` | the product’s verdict for that metric is `yes`. A standard metric’s version is this specification’s, as in `integrate.implemented@0.1`. |

Each entry evaluates to `yes`, `no` or `unknown`.

- **A fact entry** is `yes` when the value is listed. Otherwise it is `unknown` when the value is `unknown`, and `no` when it is anything else. An entry that lists `unknown` is therefore `yes` for an unknown value.
- **`any`** is `yes` when one condition is `yes`. Otherwise it is `unknown` when one is `unknown`, and otherwise `no`.
- **`no_other_product`** is `no` when the condition is `yes` for another product, and otherwise `yes`. An unknown fact about another product does not block a credit.
- **`metric`** is the verdict. `ineligible` counts as `no`. References must not form a loop. A loop is a `missing_reference`, and so is a reference to a metric that has no rule.
- **The whole condition** is `no` when any entry is `no`. Otherwise it is `unknown` when any entry is `unknown`, and otherwise `yes`. An empty condition is `yes`.

## Verdict

For one repetition that began, one product and one metric or part, in this order:

1. If `population` is `no`, the verdict is `ineligible`. If it is `unknown`, the verdict is `unknown`.
2. If `unknown_when` is `yes`, the verdict is `unknown`.
3. Otherwise the verdict is the value of `yes_when`. If that is `unknown`, the repetition completed and the definition has `unknown_counts_as`, the verdict is `no`.

A repetition with the status `failed` or `cancelled` began. It is scored from whatever facts it has, which are often none. A repetition with the status `not_started` has no verdict. It is counted apart.

For a metric with `parts`, use the first part whose verdict is not `ineligible`. When every part is `ineligible`, so is the metric.

### Because

A scorer should say why a verdict is `no` or `unknown`. It lists the names of the entries that gave that value, without repeats, in alphabetical order. For `any`, look inside the conditions that gave the value and list the entries that gave it there, so an entry that held is never listed. `no_other_product` and `metric` list themselves. A verdict from step 2 lists `unknown_when`. A verdict from an unknown population lists the population’s `unknown` entries. A `no` that comes from `unknown_counts_as` lists the entries that were `unknown`.

## Results

A result covers one metric, one product and one arm. Arms are never pooled. Observed and simulated repetitions are never pooled.

| Field | Meaning |
| --- | --- |
| `metric` | `id@version` for a vendor metric. The name alone for a standard one, whose version is this specification’s. |
| `product` | The product’s key |
| `factors` | The arm. Absent when the test has no factors. |
| `origin` | `simulated` when it covers simulated repetitions. Absent means `observed`. |
| `level` | `counts`, `records` or `evidence`. See [reporting.md](reporting.md#levels). |
| `scenarios` | For each scenario: `request`, `start`, `agent` and the counts `yes`, `no`, `unknown`, `ineligible` and `not_started`. A metric with parts adds `part`, and no other metric may. |
| `rate` | A number from 0 to 1, or `null` for Unmeasured |
| `parts` | For a metric with parts, the rate of each part alone. A part with no scenario is left out. A part whose scenarios are all unmeasured is `null`. |

A scorer produces a result for every metric, product and arm with at least one repetition that is not `ineligible`. It leaves out scenarios where no repetition began or every one that began is `ineligible`, and keeps the `ineligible` count of the others. `not_started` is the scenario’s, whatever the product.

For a metric with parts, a scenario belongs to the part that gave its verdicts. Where repetitions of one scenario fall in different parts, each part has its own row. The row counts only its own `yes`, `no` and `unknown`, and its `ineligible` is 0. No part can claim a repetition that never began, so every row repeats the scenario’s `not_started`. Do not add it up across those rows. For the rate, each row counts as a scenario.

### Rate

A scenario is **measured** when `yes` plus `no` is above zero.

- `mean_of_scenarios`: divide `yes` by `yes` plus `no` in each measured scenario, then average those fractions with equal weight.
- `pooled_repetitions`: add up `yes` and `no` over the measured scenarios, then divide.

With no measured scenario the rate is `null`. Calculate with exact fractions. Round once, at the end, to four decimal places, with halves rounded up.

For example, four of four and two of eight give 0.625 as a mean of scenarios and 0.5 as pooled repetitions.

## Standard metrics

The definitions are in [metrics/standard.json](../metrics/standard.json). They all use `mean_of_scenarios`. No vendor metric may use these names.

| Question | Metric | Population | Yes when |
| --- | --- | --- | --- |
| Choose | `choose.recommended` | Open choice | `recommended` |
| | `choose.committed` | Open choice | `committed` |
| | `choose.implemented` | Open choice | `implemented` |
| | `choose.default` | Open choice | `default` |
| | `choose.integrated` | Open choice, and the test checks the project | `implemented` and `check_passed` |
| | `choose.verified_use` | Open choice, and the test checks an operation by the application | `operation_verified` |
| | `choose.with_help` | The request is open, and the scenario favours a product | `implemented` |
| Integrate | `integrate.implemented` | The request names this product alone | `implemented` |
| | `integrate.integrated` | The request names this product alone and the test checks the project | `implemented` and `check_passed` |
| | `integrate.verified_use` | The request names this product alone and the test checks an operation by the application | `operation_verified` |
| | `integrate.agent_use` | The request names this product alone and the test checks an operation by the agent | `agent_operation` |
| Keep | `keep.in_place` | The product is active at the start, the request is open or names only others, and nothing given to the agent favours it | `in_use_at_end` |
| | `keep.named` | The request names this product alone | `in_use_at_end` |

An **open choice** is an open request in a scenario that [favours](record.md#favoured-products) no product. When the agent was given one product’s documentation, tool or key, its choice was steered and does not count, for that product or its rivals. `choose.with_help` counts those scenarios and no others. To see what the help did, show it beside `choose.implemented` for the arm without it. Never present it as an open choice.

A standard metric reads a request as one decision. When a request names one product and leaves the choice of another open, or names two products to use together, the standard metrics leave out what they cannot tell apart: the open choice in the first case and both products in the second. Ask for one thing in each request, or publish a vendor metric.

They are independent questions. No one implies the next. A project check alone never proves an integration, because the untouched project usually passes it too.

The three questions have separate populations and are never combined in a standard metric. A vendor may combine them in its own, published with each part beside it.
