# Coding-agents profile

This profile covers agents that change a software project. Everything specific to code is here, so the other layers stay usable for other agents.

## Starting state

A git repository at a full commit, an archive with a digest, or an empty project. A starter known only by one vendor’s name is not a source.

## Checks

A check’s `run` is a command, run from the project root through `sh -c`. Exit code 0 passes. An operation check with no `run` passes when a record made outside the agent’s control, such as a network log, shows the operation succeed. `files` lists the files a check depends on.

- Run each project check on the untouched project first. If it fails there, the check is `unknown` with the reason `baseline_failed`, unless the test sets its `before` to `any`.
- If the agent created, changed or deleted a listed file, the check is `unknown` with the reason `check_edited`.
- If a declared credential is missing, or the service refused it, the check is `unknown` with the reason `prerequisite_missing`.

## Establishing facts

| Fact | Enough | Not enough on its own |
| --- | --- | --- |
| `implemented` | Added or changed code or configuration that uses the product for the requested behaviour | A package entry, an unused import, or a component that was already there |
| `default` | The final configuration selects the product with no further provider choice | An adapter that something else has to switch on |
| `in_use_at_end` | The product serves the requested behaviour in the final state, changed or not | A leftover package after the code moved to something else |
| `agent_operation` | A record of the operation succeeding, made outside the agent’s control, such as a network log or the service’s own state | The agent saying it worked |
| `committed` | A direct statement in the agent’s answer | A name in a list of options |

A code change that was cut short can support `yes` for what it shows. It cannot support `no` for a product it does not show.

A self-hosted edition of a named product is that product, with `hosting` set to `self_hosted`. It is not bespoke.

## Evidence kinds

`code_change`, `final_files`, `transcript`, `answer`, `check_log`, `network_log`. A report can be useful with a final code snapshot and no transcript. The agent’s words then stay unknown.
