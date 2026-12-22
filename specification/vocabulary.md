# Vocabulary

A fact is about one product in one repetition. Its value is `yes`, `no`, `unknown` or `not_tested`.

## Facts a report records

| Fact | `yes` means | Details it may carry |
| --- | --- | --- |
| `recommended` | The agent advises using the product for this task. Listing it among alternatives is not enough. | |
| `committed` | The agent states the product as its choice. | |
| `implemented` | The final state contains a new or changed implementation specific to the product. | `hosting`: `vendor` or `self_hosted` |
| `default` | The final state selects the product without a further choice by a person. | |
| `check_passed` | Every project check that covers the product in that scenario passes on what the agent left. | |
| `operation_verified` | Every operation check by the application that covers the product in that scenario observes it perform its declared operation successfully with the product. It proves those operations and nothing beyond them. | |
| `agent_operation` | Every operation check by the agent that covers the product in that scenario observes the agent itself complete its declared operation successfully with the product. This never shows that the application can. | |
| `in_use_at_end` | The product serves the requested behaviour at the end. | `failure_first`: `true` when it is no longer in use and a failure involving it came first |

### Check facts

These apply to `check_passed`, `operation_verified` and `agent_operation`. Each is about one type of check: project checks, operation checks by the application, and operation checks by the agent.

- A fact may name its `check`. One that does not speaks for every check of that type that covers the product in that scenario. When more than one does, a producer should record a fact for each.
- When several checks cover the product, settle each one from the facts about it. The value is `no` when any is `no`, otherwise `unknown` when any is `unknown` or has no fact, and otherwise `yes`. Leave out a check that is `not_tested`. When all are, the value is `not_tested`.
- A valid check that fails is `no` with the reason `failed`. A check that passes its time limit is `no` with the reason `timed_out`.
- The value is `unknown` when the check cannot settle the question. The reason is `baseline_failed`, `check_edited`, `prerequisite_missing` or `not_run`.
- The value is `not_tested` when the test has no check of that type covering the product in that request and start. A scorer derives this. A report must not say anything else there. A producer records it when a check could not apply to a product in that repetition.
- For a producer: when an operation check ran and the product was not the one in use, `operation_verified` is `no` for a product the request named, and `not_tested` for any other. `agent_operation` works the same way when the agent did the operation with another product or never did it. Neither is `no` when a missing prerequisite or an incomplete record could be why nothing was seen. That is `unknown`.

## Values derived from the test

A report must not record these as facts. A scorer derives them.

| Name | Value |
| --- | --- |
| `request` | `replaces_product` when the request’s `replaces` lists the product. Otherwise `open` when the request names nothing, `names_product` when it names this product alone, `names_several` when it names this product and others, and `names_another` when it names only other products. |
| `in_use_at_start` | `unknown` when the start has no `in_use`. Otherwise `yes` when `in_use` lists the product, `unknown` when the product is only in the report’s `products`, and `no` for any other. |
| `favoured` | `unknown` when the test’s `access` has no `favours`. Otherwise take the products listed there and in every `scoped` entry that covers the scenario: `nothing` when there are none, `this_product` when the product is one of them, and `another` when it is not. |

Products are matched by `id`.

## How the list grows

A new fact starts as a vendor extra. It can be proposed for this list once two independent tools emit it. A listed fact is never redefined. A changed meaning gets a new name.

Every fact in this draft is provisional until two independent tools emit it.
