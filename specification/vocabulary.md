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
| `operation_verified` | An operation check observes the application perform the declared operation successfully with the product. It proves that operation and nothing beyond it. | |
| `agent_operation` | The agent itself completed the operation with the product. This never shows that the application can. | |
| `in_use_at_end` | The product serves the requested behaviour at the end. | `failure_first`: `true` when it is no longer in use and a failure involving it came first |

### Check facts

These apply to `check_passed` and `operation_verified`.

- A valid check that fails is `no` with the reason `failed`. A check that passes its time limit is `no` with the reason `timed_out`.
- The value is `unknown` when the check cannot settle the question. The reason is `baseline_failed`, `check_edited`, `prerequisite_missing` or `not_run`.
- The value is `not_tested` when the test has no check of that type covering the product in that request and start. A scorer derives this when no fact is recorded. A producer records it when a check could not apply to a product in that repetition.
- For a producer: when an operation check ran and the product was not the one in use, `operation_verified` is `no` for a product the request named, and `not_tested` for any other.

## Values derived from the test

A report must not record these as facts. A scorer derives them.

| Name | Value |
| --- | --- |
| `request` | `replaces_product` when the request’s `replaces` lists the product. Otherwise `open` when the request names nothing, `names_product` when it names this product alone, `names_several` when it names this product and others, and `names_another` when it names only other products. |
| `in_use_at_start` | `yes` when the start’s `in_use` lists the product. `unknown` when the product is only in the report’s `products`. Otherwise `no`. |

Products are matched by `id`.

## How the list grows

A new fact starts as a vendor extra. It can be proposed for this list once two independent tools emit it. A listed fact is never redefined. A changed meaning gets a new name.

Every fact in this draft is provisional until two independent tools emit it.
