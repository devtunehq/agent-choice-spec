# Reporting

## Coverage

Unknown is a finding, and a rate without it misleads. Wherever a rate appears, a reader must be able to see how many repetitions were measured and how many were eligible. Eligible is `yes` plus `no` plus `unknown`.

Two yes, one no and seven unknown give a rate of 0.6667 with 3 of 10 measured. The full set could hold as few as two successes or as many as nine. Show that range when repetitions are missing. It describes missing observations and is separate from sampling uncertainty.

Scenarios with no measured repetition read Unmeasured and are listed. A measured zero needs at least one `no`.

Several products can earn credit in one repetition, so their rates need not add up to 1.

## Levels

Each result declares its level.

| Level | The report has | A reader can |
| --- | --- | --- |
| `counts` | Counts for each scenario and the metric’s definition | Check the arithmetic |
| `records` | Also every repetition and fact | Recompute every verdict |
| `evidence` | Also evidence behind each `yes` and `no` fact the metric uses | Audit the judgement, where access allows |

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

Products are joined by `id`. A repetition whose id appears in several reports is counted once, using the first report given. Then calculate the result from all repetitions together, as if they were in one report. The pooled result must name each source with its own measured and eligible counts, before repeats are removed.

When any condition fails, show the reports side by side and list the names that failed. Do not name a winner or a trend across them.

Reports of different tests can still inform a reader. Compare matched tasks, starts, products, checks, access and dates, and list what differs.

## Disclosure

A report must say who published it, who paid and what conflicts exist. It should give the uncertainty method behind any range, any early stopping, and any repetitions shared with another report. Never require private prompts, repositories, credentials or transcripts to be published. Say what was withheld.
