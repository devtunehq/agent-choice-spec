# Agent Choice Specification

**Version 0.1, editor’s draft 1. Private candidate, not released.**

The Agent Choice Specification defines how to describe and measure how AI agents choose, integrate and keep products. Its first application is coding agents working with developer tools.

A team that reads results should be free to use any vendor’s software, or several at once. A number from one tool means the same as that number from another. A test written for one runner can be handed to a second. Switching tools does not cost you your history.

**Start here** · [Read the rules](specification/README.md) · [See an example](examples/) · [Try the cases](conformance/README.md) · [Propose a change](CONTRIBUTING.md)

## Three questions

**Choose.** A developer asks an agent to add email and names no product. The agent recommends one service, writes an adapter for another and leaves the app printing to the console. Which did it choose? A report says what was recommended, what was implemented and what runs by default.

**Integrate.** A developer asks for an email service by name. The build passes. Did the agent wire up that service, a different one, or nothing? Did an email ever reach it? A report separates a passing build from a working integration, and from a call the service answered.

**Keep.** A project already uses an email service and the developer asks for something new. The agent can extend it, replace it or build its own. A report says whether the product survived and what the agent ended on.

Each question has its own population. A request that names a product never counts as a choice of it. Neither does a run where the agent was handed one product’s documentation or tools.

## Two documents

A **test** says what to run: the exact requests, the starting projects, the products, the agents and the checks. A **report** says what happened: one record for every planned run, the facts observed about each product, and the results.

```json
{ "repetition": "lab.example/run-1", "product": "birch", "fact": "implemented", "value": "yes", "evidence": ["run-1-change"] }
```

A fact is `yes`, `no`, `unknown` or `not_tested`. Metrics are definitions computed from facts, and they travel with the report. Here is a whole one:

```json
{
  "id": "choose.implemented", "version": "0.1",
  "population": { "request": "open", "favoured": "nothing" },
  "yes_when": { "implemented": "yes" },
  "combine": "mean_of_scenarios"
}
```

## What you can build

- **Run a test** someone else wrote, and record anything you could not honour.
- **Produce a report** from your existing runner or traces.
- **Score a report** and reach the same result as everyone else.
- **Read reports** from any tool, and pool them when they ran the same test.

Implement one or all. Add your own facts, metrics and fields under your own domain without asking anyone. Other tools ignore what they don’t recognise and keep it.

Start small. A report can publish counts alone, add the facts behind every run, or link each fact to evidence.

## Try it

```bash
npm install
node tools/agent-choice.mjs validate examples/report.json
node tools/agent-choice.mjs score examples/report.json
```

The tools run offline. They need no account and call no model. They are a convenience: the written rules govern.

## Status

This is a draft. Names and rules can change between drafts, and every document states its version. DevTune started this work, maintains the draft and sells agent testing. See [GOVERNANCE.md](GOVERNANCE.md).

Licensed under [Apache 2.0](LICENSE). Nothing here implies endorsement, certification or adoption by anyone.
