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
| `requests` | Each has an `id` and the exact `text` given to the agent. `names` lists the products the text asks for. `replaces` lists the products it asks the agent to replace, which do not go in `names`. If a product is in both, `replaces` decides. A request with neither leaves the product open. |
| `starts` | The starting states. Each has an `id`, a source and `in_use`, the products already active in it. |
| `agents` | Each has an `id`, a `name`, and optionally the `version` and `model` requested |
| `access` | `network` is `open`, `restricted` or `none`. `credentials` and `tools` list names. A test must never hold a secret’s value. |
| `repetitions` | `planned` per scenario, `retries` allowed after a failed attempt, and `stop_when_first_agree`, the number of agreeing repetitions that end a scenario early. Without it every planned repetition runs. |
| `checks` | What must pass. See [checks](#checks). |
| `factors` | Declared differences between otherwise identical arms, such as `{ "mcp": ["off", "on"] }` |
| `requires` | Names of [vendor extras](#vendor-extras) a runner must understand to run the test as written |

A **scenario** is one request, one start, one agent and one value for each factor. An **arm** is one combination of factor values.

### Starting states

A source is `git` with a full `commit` of 40 or 64 lowercase hexadecimal characters, `archive` with a `sha256` of 64, or `empty` set to `true`. Exactly one must be present, because the commit or digest is what makes two starts the same.

`git` and `archive` should have a `url` anyone can fetch. A private project leaves it out. The test is still valid and its reports can be read, scored and pooled. It is **portable** only when every start is empty or has a `url`, and a tool must say so when a test is not.

`in_use` must list every product in the test that is active at the start. A product in the test that is missing from the list was not active.

### Checks

A `project` check runs a command on what the agent left. An `operation` check watches the application perform a named operation with a product. Each has an `id`, a `type`, and a `timeout_seconds`. `before` says what the check does on the untouched project: `passes`, or `any` when it may fail there, as a test for the requested feature does. Without it the check must pass there first. An operation check has an `operation`, a plain statement of what success proves. `products`, `requests` and `starts` limit a check to the ones listed, so two starting projects can each have their own build. Without them the check covers everything.

### The digest of a test

Two tests are the same test when their digests are equal. The digest is the SHA-256, in lowercase hexadecimal, of the test serialised with the [JSON Canonicalization Scheme](https://www.rfc-editor.org/rfc/rfc8785). Numbers in a test must be integers.

## Report

`format` is `agent-choice/report`.

| Field | Meaning |
| --- | --- |
| `id` | The publisher’s domain, a slash and a name |
| `publisher` | `name`, `domain`, `funding` and `conflicts`. The last two may say none. They must be present. |
| `test` | The whole test document |
| `deviations` | Every difference between the test and what ran. Each has `about` and `reason`. An empty list claims there were none. |
| `products` | [Products](#products) the agent reached for that the test does not list |
| `scorer` | The `name` and `version` of whatever judged the facts |
| `repetitions` | One entry for every planned [repetition](#repetitions) of each scenario the report covers, including those that never ran |
| `facts` | What was observed. See [facts](#facts). |
| `evidence` | Material behind the facts. Each has an `id`, a `kind` and an `access` of `included`, `on_request`, `withheld` or `expired`. It may have a `url` and a `sha256`. |
| `metrics` | Definitions of every vendor metric used in `results` |
| `results` | Published [results](metrics.md#results) |

A report may cover some of the test’s scenarios and leave out others. That is not a deviation. A reader should list the scenarios left out. Fewer entries than `planned`, or more, is not an error either, and a reader should show both numbers.

A report that publishes counts alone leaves out `repetitions`, `facts` and `evidence`.

### Products

A product has a `key`, an `id` and a `name`. It may list `packages` as [package URLs](https://github.com/package-url/purl-spec).

- `key` is a local name, used for references inside one document.
- `id` is the product’s identity everywhere. It is the vendor’s domain, such as `birch.example`. A vendor with several products adds a path for each, such as `birch.example/auth`. A product with no vendor domain uses its package URL without a version.

Two products are the same product when their `id` values are equal after lowercasing. Keys and names never establish identity. Tools should warn when two different ids share a package. They must not join them.

A key must be unique across the test’s products and the report’s products.

### Repetitions

| Field | Meaning |
| --- | --- |
| `id` | Unique everywhere: the domain of whoever ran it, a slash and a name. A repetition keeps its id when a later report reuses it. |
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

A fact is one statement about one product in one repetition. It has an `id`, a `repetition`, a `product` key, a `fact` name from the [vocabulary](vocabulary.md) and a `value` of `yes`, `no`, `unknown` or `not_tested`. It may have a `reason`, a list of `evidence` ids, and the details the vocabulary allows.

- Facts are only ever added. A later judgement is a new fact whose `replaces` names the old fact’s id. A replaced fact no longer counts, even when the fact that replaced it is itself replaced.
- A value of `no` needs a contrary observation or a complete view that shows absence. Anything less is `unknown`.
- When two facts that still count give different values for the same repetition, product and name, the value is `unknown`.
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
| `duplicate_id` | repeats an id or key that must be unique |
| `counted_attempts` | has a completed repetition without exactly one counted attempt, or any repetition with more than one |
| `missing_reference` | refers to something it does not contain, has metrics that refer to each other in a loop, or has a metric that refers to one with no rule |
| `reserved_name` | uses a name without a domain that this specification does not define, or redefines one it does |
| `simulated_as_observed` | publishes a result, not marked simulated, for a scenario whose only repetitions are simulated |
| `wrong_population` | counts a scenario whose request or starting state puts it outside the metric’s population |
| `counts_inconsistent` | publishes counts or a rate that its own facts or counts do not give |

Check in these steps. Stop after the first step that finds an error, and report every code that step found.

1. The document’s `format` and `version`
2. Its schema
3. In a report, the test inside it, by steps 1, 2 and 4
4. Every rule that needs no calculation
5. `simulated_as_observed`, `wrong_population` and `counts_inconsistent`. The counts and rate of a result that is `simulated_as_observed` or `wrong_population` are not checked.
