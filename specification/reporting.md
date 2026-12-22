# Reporting

## Coverage

Unknown is a finding, and a rate without it misleads. Wherever a rate appears, a reader must be able to see how many repetitions were measured and how many were eligible. Eligible is `yes` plus `no` plus `unknown`.

Two yes, one no and seven unknown give a rate of 0.6667 with 3 of 10 measured. The full set could hold as few as two successes or as many as nine. Show that range when repetitions are missing. It describes missing observations and is separate from sampling uncertainty.

Scenarios with no measured repetition read Unmeasured and are listed. A measured zero needs at least one `no`.

Several products can earn credit in one repetition, so their rates need not add up to 1.

A reader must show a report’s deviations beside its rates.

## Levels

Each result declares its level.

| Level | The report has | A reader can |
| --- | --- | --- |
| `counts` | Counts for each scenario and the metric’s definition. A metric with no rule can claim nothing higher. | Check the arithmetic |
| `records` | Also every repetition and fact | Recompute every verdict |
| `evidence` | Also evidence cited by each `yes` and `no` fact whose name the metric’s definition uses, in every part and in metrics it refers to, for the product and for any it is compared with | Audit the judgement, where access allows |

`counts` proves only the arithmetic. It cannot show that the runs happened, or were observed and not simulated. A report that has repetitions and facts must publish counts that agree with them, whatever level it declares. To publish counts for runs it does not include, use a separate report.

A reader asked which repetitions earned a credit in a `counts` result must answer that the level does not say. That is different from unknown.

## Pooling

A reader may combine reports into one result when all of these hold. Each failure has a name.

| Must be true | Name when it fails |
| --- | --- |
| The tests have the same digest | `test` |
| No report has deviations | `deviations` |
| The reports have the same scorer name and version | `scorer` |
| The metric, and every metric it refers to, has the same definition in each report | `metric` |
| Each report’s facts are present | `level` |
| The reports list the same [versions tested](record.md#versions-tested), in any order | `versions` |

Products are joined by `id`. A repetition whose id appears in several reports is counted once, using the first report given. Then calculate the result from all repetitions together, as if they were in one report. The pooled result must name each source with its own measured and eligible counts, before repeats are removed, and the first and last dates its repetitions ran. When no report lists versions, say so: a product may have changed between those dates.

When any condition fails, show the reports side by side and list the names that failed. Do not name a winner or a trend across them.

`versions` failing alone is different when both reports give a version of the same thing and it changed. That is how a fix is measured. A reader may compare the two rates when it names what changed and shows both counts. When one report leaves out a version the other gives, nobody knows whether anything changed.

Reports of different tests can still inform a reader. Compare matched tasks, starts, products, checks, access and dates, and list what differs.

## Disclosure

A report must say who published it, who paid and what conflicts exist. It should give the uncertainty method behind any range, any early stopping the test does not declare, and any repetitions shared with another report. Never require private prompts, repositories, credentials or transcripts to be published. Say what was withheld.
