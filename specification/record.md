# Record

Both documents are JSON objects encoded as UTF-8. The [schemas](../schema) check their shape. This text governs their meaning.

Each document starts with `format` and `version`. A tool must refuse a `format` or `version` it does not support. This version is `0.1`.

## Test

`format` is `agent-choice/test`. A test holds what a second runner needs and nothing about how the first one works.

| Field | Meaning |
| --- | --- |
| `id` | The author’s domain, a slash and a name, such as `example.com/add-email` |
| `profile` | `coding-agents` |
| `products` | The [products](#products) in scope |
| `requests` | Each has an `id` and the exact `text` given to the agent, or `text_sha256` when the author [withholds it](#withheld-requests). `names` lists the products the text asks for. `replaces` lists the products it asks the agent to replace, which do not go in `names`. A product in both is only being replaced: read `names` as if it were not there. A request with neither leaves the product open. |
| `starts` | The starting states. Each has an `id`, a source and `in_use`, the products already active in it. |
| `agents` | Each has an `id`, a `name`, and optionally the `version` and `model` requested |
| `scenarios` | Optional. Which [scenarios](#scenarios) to run. Without it, all of them. |
| `access` | `network` is `open`, `restricted` or `none`. `credentials` and `tools` list names every scenario gets. `favours` lists the products the agent was [given something about](#favoured-products). `scoped` lists more for some scenarios only: each entry has a [scope](#scenarios) and its own `credentials`, `tools` or `favours`. A test must never hold a secret’s value. |
| `repetitions` | `planned` per scenario, `retries` allowed after a failed attempt, and optionally a rule to [stop early](#stopping-early). Without `retries` there are none, and a completed attempt is never retried. Without a rule to stop, every planned repetition runs. Anything else is a deviation. |
| `checks` | What must pass. See [checks](#checks). |
| `factors` | Declared differences between otherwise identical arms, such as `{ "mcp": ["off", "on"] }` |
| `requires` | Names of [vendor extras](#vendor-extras) a runner must understand to run the test as written |

### Scenarios

A **scenario** is one request, one start, one agent and one value for each factor. An **arm** is one combination of factor values.

A **scope** picks out scenarios. It has one or more of `requests`, `starts` and `agents`, each a list of ids, and `factors`, such as `{ "mcp": ["on"] }`. It covers a scenario that matches every field it has. A field left out covers everything.

A test’s `scenarios` is a list of scopes. The test plans every scenario that at least one of them covers, and no others. Use it when some requests, starts, agents or factor values do not belong together, such as a request that only makes sense in one starting project. A runner must give the names in an `access.scoped` entry to the scenarios its scope covers and to no others.

### Favoured products

An agent that can read only one product’s documentation will use that product, even when the request names none. That is not a choice.

`favours` must list every product in the test that the agent was told to use or given help with. That includes the product’s documentation, a tool or plugin, a credential, an instruction, an example, or a network that reaches its site and not the others’. Giving the same help for a chosen few products favours those few.

A request that asks for a product does not favour it, because `names` covers that. Help with a product inside the request’s text does, such as its example code or a passage of its documentation. Limit it to that request with a `scoped` entry.

What comes with the starting project does not count: its code, the products active in it, its packages and the documentation they carry. The test pins all of that. There are two exceptions. An instruction file that tells the agent to use a product favours it. So does a product’s documentation placed in the project for the agent to read.

`favours` must describe what the agent really had. When a run got help its test does not list, publish it with a corrected test. A deviation is not enough, because the run would still count as an open choice.

An empty list says the agent was given nothing of the kind. A `scoped` entry adds to it and never replaces it. Leave `favours` out of `access` when nobody knows. Every scenario is then `unknown`, whatever `scoped` says.

### Stopping early

`stop_early` has `after`, a number of repetitions, and `agree_on`, the name of a fact. It may have a [scope](#scenarios), and then applies only to the scenarios that scope covers.

Take the first `after` completed repetitions of a scenario, in the order they were planned. Wait for any earlier one that is still running. A failed or cancelled repetition does not count, so a later one takes its place. They agree when the same products have `yes` for that fact in each, and no product in the test is `unknown` for it in any. When they agree, start no more repetitions of that scenario. One already running finishes and counts. The rest are `not_started`.

### Withheld requests

A request’s text can be private. `text_sha256` then stands in for `text`: the SHA-256, in lowercase hexadecimal, of the text’s UTF-8 bytes. A request has exactly one of the two. `names` and `replaces` must still be right. Anyone who has the text can confirm it, and a short or predictable text can be guessed from its hash.

### Starting states

A source is `git` with a full `commit` of 40 or 64 lowercase hexadecimal characters, `archive` with a `sha256` of 64, or `empty` set to `true`. Exactly one must be present, because the commit or digest is what makes two starts the same.

`git` and `archive` should have a `url` anyone can fetch. A private project leaves it out. The test is still valid and its reports can be read, scored and pooled. It is **portable** only when every start is empty or has a `url` and every request has its `text`, and a tool must say so when a test is not.

`in_use` must list every product in the test that is active at the start. A product in the test that is missing from the list was not active. Leave `in_use` out when nobody knows what was active, as with a report built from old traces. Every product is then `unknown` at the start.

### Checks

A `project` check runs a command, `run`, on what the agent left. An `operation` check watches for a named operation with a product, such as sending one email. It may have a `run` command that sets the operation off. Without one, `operation` must also say what sets it off, so another runner can do the same. Its `by` says who has to do it. `application`, the default, is the application the agent left. `agent` is the agent itself, during its run, as when the task is to get a key and make a first call. To ask both, write two checks. Each check has an `id`, a `type` and a `timeout_seconds`, which an operation by the agent may leave out. On a project check, `before` says what it does on the untouched project: `passes`, or `any` when it may fail there, as a test for the requested feature does. Without it the check must pass there first. An operation check has an `operation`, a plain statement of what success proves. `products`, `requests` and `starts` limit a check to the ones listed, so two starting projects can each have their own build. Without them the check covers everything. Several checks of one type may cover the same product in the same scenario.

### The digest of a test

Two tests are the same test when their digests are equal. First replace every request’s `text` with its `text_sha256`, so a test has the same digest whether or not it withholds its requests. The digest is the SHA-256, in lowercase hexadecimal, of the result serialised with the [JSON Canonicalization Scheme](https://www.rfc-editor.org/rfc/rfc8785). Numbers in a test must be integers.

## Report

`format` is `agent-choice/report`.

| Field | Meaning |
| --- | --- |
| `id` | The publisher’s domain, a slash and a name |
| `publisher` | `name`, `domain`, `funding` and `conflicts`. The last two may say none. They must be present. |
| `test` | The whole test document |
| `deviations` | Every difference between the test and what ran. Each has `about` and `reason`. An empty list claims there were none. |
| `products` | [Products](#products) the agent reached for that the test does not list |
| `versions` | Optional. [What was tested](#versions-tested): which version of a product, or of its documentation. |
| `scorer` | The `name` and `version` of whatever judged the facts |
| `repetitions` | One entry for every planned [repetition](#repetitions) of each scenario the report covers, including those that never ran |
| `facts` | What was observed. See [facts](#facts). |
| `evidence` | Material behind the facts. Each has an `id`, a `kind` and an `access` of `included`, `on_request`, `withheld` or `expired`. It may have a `url` and a `sha256`. |
| `metrics` | Definitions of every vendor metric used in `results` |
| `results` | Published [results](metrics.md#results) |

A report may cover some of the test’s scenarios and leave out others. That is not a deviation. A reader should list the scenarios left out. Fewer entries than `planned`, or more, is not an error either, and a reader should show both numbers.

A report has both `repetitions` and `facts`, or neither. One that publishes counts alone leaves out both, and `evidence`.

### Products

A product has a `key`, an `id` and a `name`. It may list `packages` as [package URLs](https://github.com/package-url/purl-spec).

- `key` is a local name, used for references inside one document.
- `id` is the product’s identity everywhere. It is the vendor’s domain, such as `birch.example`. A vendor with several products adds a path for each, such as `birch.example/auth`. A product with no vendor domain uses its package URL without a version. A product with neither, such as an internal service or a local stand-in, uses the domain of whoever wrote the test and a path, such as `lab.example/local/receiver`. That says who named it, not who makes it.

Two products are the same product when their `id` values are equal after lowercasing. Keys and names never establish identity. Tools should warn when two different ids share a package. They must not join them.

A key must be unique across the test’s products and the report’s products.

### Versions tested

A test can pin its starting project. It cannot pin a product’s documentation or a hosted service, which change without notice. `versions` says which ones the repetitions met, so nobody mixes runs from before a change with runs from after it.

Each entry has a `product` key, an `of` and a `version`. `of` is `documentation`, `package`, `service` or `agent_tool`, or a name under a vendor’s domain. An `agent_tool` is something the vendor gives agents, such as a tool server or a plugin. `version` is the vendor’s own version, a commit, or the SHA-256 of what the agent could read. Use the date of the last change when nothing better exists. List each product and `of` once.

An entry speaks for every repetition that began and met that thing. A repetition that never began did not, and neither did one in an arm that was not given the tool. When a version changes part-way, publish a report for each version, or make the version a factor of the test. Without an entry, the version is not known.

### Repetitions

| Field | Meaning |
| --- | --- |
| `id` | Unique everywhere: the domain of whoever ran it, or of the tool that named it, a slash and a name. It does not depend on who publishes it. A repetition keeps its id when a later report reuses it. |
| `request`, `start`, `agent`, `factors` | The scenario, by the test’s ids |
| `status` | `completed`, `failed`, `cancelled` after it began, or `not_started` |
| `reason` | Why it did not complete |
| `attempts` | In order. Each has an `id`, a `status` and `counted`. |
| `model` | The model observed. Absent when nobody saw it. Asking for a default model is not an observation. |
| `measured_at` | When it ran. A reused repetition keeps its original date. Absent when it never began. |
| `origin` | `observed` or `simulated`. Absent means `observed`. |
| `ended_on` | What serves the requested behaviour at the end: `product`, `bespoke`, `no_provider`, `unidentified`, `nothing` or `unknown` |
| `left_for_a_person` | Steps the agent said a person must still take |

Attempt ids must be unique in a report. A completed repetition must have exactly one counted attempt. No repetition may have more than one.

### Facts

A fact is one statement about one product in one repetition. It has an `id`, a `repetition`, a `product` key, a `fact` name from the [vocabulary](vocabulary.md) and a `value` of `yes`, `no`, `unknown` or `not_tested`. It may have a `reason`, a list of `evidence` ids, and the details the vocabulary allows. A [check fact](vocabulary.md#check-facts) may have a `check`, the id of the check it is about.

- Facts are only ever added. A later judgement is a new fact whose `replaces` names the old fact’s id. Both must have the same repetition, product, name and `check`, and no chain may lead back to its start. To move an observation to another run or product, replace the old fact with `unknown` and add a new one. A replaced fact no longer counts, even when the fact that replaced it is itself replaced.
- A value of `no` needs a contrary observation or a complete view that shows absence. Anything less is `unknown`.
- When two facts that still count give different values for the same repetition, product and name, the value is `unknown`. Facts about different checks are combined as [check facts](vocabulary.md#check-facts) instead.
- When no fact is recorded, the value is `unknown`, except where the vocabulary derives it from the test.

Every reference in a report must resolve. Evidence that cannot be shared is listed with its `access`. It is never left out while something cites it.

## Vendor extras

A vendor may add a property to any object, a fact, a metric or a test field. Its name must start with a domain the vendor controls and a slash, such as `devtune.ai/left-for-a-person`. Names without a slash belong to this specification.

- Extras only add. They must never change the meaning of a standard term.
- A reader must ignore extras it does not recognise and must keep them when it rewrites a file.
- A runner that does not understand a name in `requires` must record a deviation whose `about` is that name.

## Invalid documents

A document is invalid when it breaks a schema or any rule below. A validator must report the code. A recorded gap is never an error: it makes a verdict unknown.

| Code | The document |
| --- | --- |
| `schema` | does not match the schema, or has a condition asking for a value its entry cannot take |
| `unsupported_version` | has a format or version the tool does not support |
| `start_not_pinned` | has a start without exactly one source, or a source without a full commit or digest |
| `duplicate_id` | repeats an id, key or part name that must be unique, a version of the same thing, a result for the same metric, product, arm and origin, or a scenario and part within a result |
| `counted_attempts` | has a completed repetition without exactly one counted attempt, or any repetition with more than one |
| `missing_reference` | refers to something it does not contain, has a repetition or result for a scenario its test does not plan, has a result with a part its metric does not define, has a fact that replaces one about something else or leads back to itself, claims a [level](reporting.md#levels) it does not support, has metrics that refer to each other in a loop, or has a metric that refers to one with no rule |
| `check_not_in_test` | has a check fact, other than a plain `not_tested`, that no check in the test covers for that product and scenario, or a `check` that is not of the fact’s type |
| `reserved_name` | uses a name without a domain that this specification does not define, or redefines one it does |
| `simulated_as_observed` | publishes a result, not marked simulated, for a scenario whose only repetitions are simulated, whatever its level and even when its metric has no rule |
| `wrong_population` | counts a scenario that the test alone puts outside the population of the metric or part, or gives to an earlier part, or counts a `yes` or `no` in one where the test alone leaves the population unknown. The request, the starting state, the [favoured products](#favoured-products) and which checks apply are settled by the test, wherever they stand in the condition. Anything a run could still have recorded is not. |
| `counts_inconsistent` | publishes counts or a rate that its own facts or counts do not give |

Check in these steps. Stop after the first step that finds an error, and report every code that step found.

1. The document’s `format` and `version`
2. Its schema
3. In a report, the test inside it, by steps 1, 2 and 4
4. Every rule that needs no calculation
5. `simulated_as_observed`, `wrong_population` and `counts_inconsistent`. A report that has repetitions and facts is checked against them whatever level its results declare. The counts and rate of a result that is `simulated_as_observed` or `wrong_population` are not checked.
