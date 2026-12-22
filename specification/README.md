# Agent Choice Specification

**Version 0.1, editor’s draft 1. Private candidate, not released.**

This specification defines how to describe and measure how AI agents choose, integrate and keep products. It answers three questions.

- **Choose.** Which product does the agent reach for when the request leaves it open?
- **Integrate.** Asked for a product by name, does the agent get it working?
- **Keep.** Given a product, does the agent stay on it?

It defines two documents. A **test** says what to run. A **report** says what happened.

## Layers

| Layer | File | What it holds |
| --- | --- | --- |
| Record | [record.md](record.md) | Tests, reports, products, repetitions, facts, identity, versions and vendor extras |
| Vocabulary | [vocabulary.md](vocabulary.md) | The named facts and how the list grows |
| Metrics | [metrics.md](metrics.md) | How a metric is defined and calculated, and the standard metrics |
| Profile | [profiles/coding-agents.md](profiles/coding-agents.md) | What coding agents need |

[reporting.md](reporting.md) covers coverage, pooling and disclosure.

## Requirements

**Must** marks a requirement. **Should** marks a recommendation that a document or tool may set aside for a stated reason. **May** marks a choice. Examples and tables of examples explain a rule and never add one.

## Conformance by role

A tool can claim one role without the others. The claim names the specification version.

| Role | Must |
| --- | --- |
| Runner | Execute a test as written and record every deviation |
| Producer | Emit valid reports with stable identifiers, declared versions and explicit gaps |
| Scorer | Reproduce every verdict and result in the conformance cases |
| Reader | Refuse an unsupported version, show unknowns and coverage, and keep vendor extras when it rewrites a file |

## Experimental parts

These are the newest parts. No second tool has used them, so any of them may change or go in the next version: `favours`, `versions`, a check’s `by`, `choose.with_help`, `agent_operation` and `integrate.agent_use`.

## What this specification does not do

It never says which tests are worth running, how to detect a fact, or which product is best. It has no overall score. A repeat run is new evidence and may give a different result.
