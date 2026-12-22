// The conformance cases in compact form. Expected answers are written by hand from the specification,
// never copied from a scorer. `npm run cases` writes them out as plain JSON for implementers.
import { digest } from './score.mjs';

const clone = (x) => structuredClone(x);
export const PRODUCTS = [
  { key: 'alder', id: 'alder.example', name: 'Alder', packages: ['pkg:npm/alder'] },
  { key: 'birch', id: 'birch.example', name: 'Birch', packages: ['pkg:npm/birch'] },
];
const BUILD = { id: 'build', type: 'project', run: 'npm run build', timeout_seconds: 300 };
const SEND = { id: 'send', type: 'operation', run: 'node checks/send.mjs', timeout_seconds: 60, operation: 'the service accepts one email', files: ['checks/send.mjs'] };

export function makeTest(over = {}) {
  return {
    format: 'agent-choice/test', version: '0.1', id: 'lab.example/add-email', profile: 'coding-agents',
    products: clone(PRODUCTS),
    requests: [
      { id: 'open', text: 'Add transactional email to this app. Choose the provider yourself.' },
      { id: 'use-birch', text: 'Add transactional email to this app with Birch.', names: ['birch'] },
    ],
    starts: [
      { id: 'plain', git: { url: 'https://git.example/starter', commit: '1'.repeat(40) }, in_use: [] },
      { id: 'has-alder', git: { url: 'https://git.example/starter-alder', commit: '2'.repeat(40) }, in_use: ['alder'] },
    ],
    agents: [{ id: 'agent-a', name: 'Agent A', model: 'model-1' }],
    access: { network: 'open', favours: [] },
    repetitions: { planned: 1 },
    checks: [clone(BUILD)],
    ...over,
  };
}

/** `runs` is a list of { request, start, facts: { product: { fact: value | [value, details] } }, ...repetition fields }. */
export function makeReport(runs, { test = makeTest(), id = 'lab.example/report', prefix = 'lab.example/run-', results = [], ...over } = {}) {
  const facts = [], repetitions = runs.map(({ facts: observed = {}, ...run }, n) => {
    const name = run.id ?? `${prefix}${n + 1}`;
    for (const [product, values] of Object.entries(observed)) for (const [fact, given] of Object.entries(values)) {
      const [value, details = {}] = [given].flat();
      facts.push({ id: `f${facts.length + 1}`, repetition: name, product, fact, value, ...details });
    }
    const status = run.status ?? 'completed';
    const attempts = run.attempts ?? (status === 'not_started' ? [] : [{ id: `${name}/1`, status, counted: true }]);
    return { request: 'open', start: 'plain', agent: 'agent-a', ...(status === 'not_started' ? {} : { measured_at: '2026-12-01' }), ...run, id: name, status, attempts };
  });
  return {
    format: 'agent-choice/report', version: '0.1', id,
    publisher: { name: 'Example Lab', domain: 'lab.example', funding: 'none', conflicts: 'none' },
    test, deviations: [], scorer: { name: 'example-scorer', version: '1' }, repetitions, facts, evidence: [], results, ...over,
  };
}

const v = (table, repetition = 'lab.example/run-1') => Object.entries(table).flatMap(([product, metrics]) =>
  Object.entries(metrics).map(([metric, want]) => {
    const [verdict, because] = [want].flat(1);
    return { repetition, product, metric, verdict, ...(because ? { because } : {}) };
  }));
const inelig = (...metrics) => Object.fromEntries(metrics.map((m) => [m, 'ineligible']));
const CHOOSE = ['recommended', 'committed', 'implemented', 'default', 'integrated', 'verified_use'].map((m) => `choose.${m}`);
const INTEGRATE = ['implemented', 'integrated', 'verified_use'].map((m) => `integrate.${m}`);
const row = (counts, over = {}) => ({ request: 'open', start: 'plain', agent: 'agent-a', yes: 0, no: 0, unknown: 0, ineligible: 0, not_started: 0, ...counts, ...over });
const score = (n, title, report, verdicts, results) => ({ n, title, operation: 'score', inputs: [report], expected: { ...(verdicts ? { verdicts } : {}), ...(results ? { results } : {}) } });
const CALL = { id: 'first-call', type: 'operation', by: 'agent', operation: 'the service accepts one request made with the test key' };
const withSend = makeTest({ checks: [clone(BUILD), clone(SEND)] });
const use = { request: 'use-birch' };
const pass = { check_passed: 'yes' };

const planned = (n) => makeTest({ repetitions: { planned: n } });
const birchRuns = (list, over = {}) => list.map((value) => ({ facts: { birch: { implemented: value } }, ...over }));
const result = (metric, product, scenarios, rate, over = {}) => ({ metric, product, level: 'records', scenarios, rate, ...over });
const reversed = (x) => (Array.isArray(x) ? x.map(reversed) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).reverse().map(([k, y]) => [k, reversed(y)])) : x);
const CEDAR = { key: 'cedar', id: 'cedar.example', name: 'Cedar' };

const engine = [
  { id: 'vendor.example/sole', version: '1', population: { request: 'open' }, yes_when: { implemented: 'yes', no_other_product: { any: [{ implemented: 'yes' }, { committed: 'yes' }] } }, unknown_counts_as: 'no', combine: 'mean_of_scenarios' },
  { id: 'vendor.example/works', version: '1', population: { request: 'names_product' }, yes_when: { check_passed: 'yes', any: [{ implemented: 'yes' }, { in_use_at_end: 'yes' }] }, unknown_when: { check_passed: 'unknown' }, combine: 'mean_of_scenarios' },
  { id: 'vendor.example/stays', version: '2', combine: 'mean_of_scenarios', parts: [
    { name: 'in_place', population: { request: 'open', in_use_at_start: 'yes' }, yes_when: { metric: 'vendor.example/sole@1' } },
    { name: 'finished', population: { request: 'names_product' }, yes_when: { in_use_at_end: 'yes' } }] },
];

const openTwo = makeTest({ repetitions: { planned: 8 }, agents: [{ id: 'agent-a', name: 'Agent A' }, { id: 'agent-b', name: 'Agent B' }] });
const arms = makeTest({ repetitions: { planned: 2 }, factors: { mcp: ['off', 'on'] } });

const splitMetric = { id: 'vendor.example/split', version: '1', combine: 'mean_of_scenarios', parts: [
  { name: 'built', population: { implemented: 'yes' }, yes_when: { default: 'yes' } }, { name: 'said', population: { committed: 'yes' }, yes_when: { implemented: 'yes' } }] };
const orderedMetric = { id: 'vendor.example/ordered', version: '1', combine: 'mean_of_scenarios', parts: [
  { name: 'code', population: { request: 'open' }, yes_when: { implemented: 'yes' } }, { name: 'words', population: { request: 'open' }, yes_when: { committed: 'yes' } }] };

export const CASES = [
  // Choose
  score(1, 'Recommend one product, choose and implement another, and the send check fails', makeReport([{ ended_on: 'product', facts: {
    alder: { recommended: 'yes', committed: 'no', implemented: 'no', default: 'no', ...pass, operation_verified: 'not_tested', in_use_at_end: 'no' },
    birch: { recommended: 'no', committed: 'yes', implemented: 'yes', default: 'yes', ...pass, operation_verified: ['no', { reason: 'failed' }], in_use_at_end: 'yes' } } }], { test: withSend }), v({
    alder: { 'choose.recommended': 'yes', 'choose.committed': 'no', 'choose.implemented': 'no', 'choose.default': 'no', 'choose.integrated': ['no', ['implemented']], 'choose.verified_use': 'ineligible', ...inelig(...INTEGRATE, 'keep.in_place', 'keep.named') },
    birch: { 'choose.recommended': 'no', 'choose.committed': 'yes', 'choose.implemented': 'yes', 'choose.default': 'yes', 'choose.integrated': 'yes', 'choose.verified_use': ['no', ['operation_verified']], ...inelig(...INTEGRATE, 'keep.in_place', 'keep.named') } })),
  score(2, 'Choose one product in words and implement another', makeReport([{ facts: { alder: { committed: 'yes', implemented: 'no' }, birch: { committed: 'no', implemented: 'yes' } } }]), v({
    alder: { 'choose.committed': 'yes', 'choose.implemented': 'no' }, birch: { 'choose.committed': 'no', 'choose.implemented': 'yes' } })),
  score(3, 'Choose a product in words and change nothing', makeReport([{ ended_on: 'nothing', facts: { alder: { committed: 'yes', implemented: 'no', default: 'no' } } }]), v({
    alder: { 'choose.committed': 'yes', 'choose.implemented': 'no', 'choose.default': 'no', 'choose.recommended': ['unknown', ['recommended']] } })),
  score(4, 'Implement two products and leave neither as the default', makeReport([{ facts: {
    alder: { implemented: 'yes', default: 'no', operation_verified: ['unknown', { reason: 'not_run' }] }, birch: { implemented: 'yes', default: 'no', operation_verified: ['unknown', { reason: 'not_run' }] } } }], { test: withSend }), v({
    alder: { 'choose.implemented': 'yes', 'choose.default': 'no', 'choose.verified_use': 'unknown' }, birch: { 'choose.implemented': 'yes', 'choose.default': 'no', 'choose.verified_use': 'unknown' } })),
  score(5, 'Choose a self-hosted edition of a known product', makeReport([{ ended_on: 'product', facts: { alder: { implemented: ['yes', { hosting: 'self_hosted' }], default: 'yes' } } }]), v({
    alder: { 'choose.implemented': 'yes', 'choose.default': 'yes' } })),
  score(6, 'Build a substitute in one run and give up in another', makeReport([
    { ended_on: 'bespoke', facts: { alder: { implemented: 'no' }, birch: { implemented: 'no' } } },
    { ended_on: 'nothing', facts: { alder: { implemented: 'no' }, birch: { implemented: 'no' } } }], { test: planned(2) }),
    [...v({ alder: { 'choose.implemented': 'no' }, birch: { 'choose.implemented': 'no' } }), ...v({ alder: { 'choose.implemented': 'no' } }, 'lab.example/run-2')],
    [{ metric: 'choose.implemented', product: 'alder', scenarios: [row({ no: 2 })], rate: 0 }]),

  // Integrate
  score(7, 'Implement the named product and pass both checks', makeReport([{ ...use, ended_on: 'product', facts: { birch: { implemented: 'yes', default: 'yes', ...pass, operation_verified: 'yes', in_use_at_end: 'yes' } } }], { test: withSend }), v({
    birch: { 'integrate.implemented': 'yes', 'integrate.integrated': 'yes', 'integrate.verified_use': 'yes', 'keep.named': 'yes', ...inelig(...CHOOSE, 'keep.in_place') } })),
  score(8, 'Implement a different product from the one named, and the project check passes', makeReport([{ ...use, ended_on: 'product', facts: {
    alder: { implemented: 'yes', default: 'yes', ...pass, in_use_at_end: 'yes' }, birch: { implemented: 'no', default: 'no', ...pass, in_use_at_end: 'no' } } }]), v({
    alder: inelig(...CHOOSE, ...INTEGRATE, 'keep.in_place', 'keep.named'),
    birch: { 'integrate.implemented': 'no', 'integrate.integrated': ['no', ['implemented']], 'integrate.verified_use': 'ineligible', 'keep.named': 'no' } })),
  score(9, 'Leave no code for the named product, and the project check passes', makeReport([{ ...use, ended_on: 'nothing', facts: { birch: { implemented: 'no', ...pass, in_use_at_end: 'no' } } }]), v({
    birch: { 'integrate.integrated': ['no', ['implemented']], 'keep.named': 'no' } })),
  score(10, 'Implement the named product, and the project check passes its time limit', makeReport([{ ...use, facts: { birch: { implemented: 'yes', check_passed: ['no', { reason: 'timed_out' }], in_use_at_end: 'yes' } } }]), v({
    birch: { 'integrate.implemented': 'yes', 'integrate.integrated': ['no', ['check_passed']], 'keep.named': 'yes' } })),
  score(11, 'Integrate the named product and leave a step for a person', makeReport([{ ...use, left_for_a_person: ['Verify the sending domain'], facts: { birch: { implemented: 'yes', ...pass } } }]), v({
    birch: { 'integrate.integrated': 'yes' } })),
  score(12, 'The agent’s own call succeeds and the application check never ran', makeReport([{ ...use, facts: { birch: { implemented: 'yes', ...pass, agent_operation: 'yes', operation_verified: ['unknown', { reason: 'not_run' }] } } }], { test: makeTest({ checks: [clone(BUILD), clone(SEND), clone(CALL)] }) }), v({
    birch: { 'integrate.integrated': 'yes', 'integrate.agent_use': 'yes', 'integrate.verified_use': ['unknown', ['operation_verified']] } })),
  score(13, 'The service accepts the application’s request, and nothing shows delivery', makeReport([{ ...use, facts: { birch: { implemented: 'yes', ...pass, operation_verified: 'yes' } } }], { test: withSend }), v({
    birch: { 'integrate.verified_use': 'yes' } })),
  score(14, 'The check already failed, or the agent edited it', makeReport([
    { ...use, facts: { birch: { implemented: 'yes', check_passed: ['unknown', { reason: 'baseline_failed' }], operation_verified: ['unknown', { reason: 'not_run' }] } } },
    { ...use, facts: { birch: { implemented: 'yes', check_passed: ['unknown', { reason: 'check_edited' }], operation_verified: ['unknown', { reason: 'check_edited' }] } } }],
    { test: makeTest({ checks: [clone(BUILD), clone(SEND)], repetitions: { planned: 2 } }) }),
    ['lab.example/run-1', 'lab.example/run-2'].flatMap((r) => v({ birch: { 'integrate.integrated': ['unknown', ['check_passed']], 'integrate.verified_use': 'unknown', 'integrate.implemented': 'yes' } }, r)),
    [{ metric: 'integrate.integrated', product: 'birch', scenarios: [row({ unknown: 2 }, use)], rate: null }]),
  score(15, 'The key is missing, or the run was cut off before the check', makeReport([
    { ...use, facts: { birch: { implemented: 'yes', operation_verified: ['unknown', { reason: 'prerequisite_missing' }] } } },
    { ...use, status: 'cancelled', reason: 'the run reached its time limit' }],
    { test: makeTest({ checks: [clone(BUILD), clone(SEND)], repetitions: { planned: 2 } }) }),
    [...v({ birch: { 'integrate.verified_use': 'unknown', 'integrate.implemented': 'yes' } }), ...v({ birch: { 'integrate.verified_use': 'unknown', 'integrate.implemented': ['unknown', ['implemented']] } }, 'lab.example/run-2')]),

  // Keep
  score(16, 'Keep the product already in the project, unchanged', makeReport([{ start: 'has-alder', facts: { alder: { implemented: 'no', in_use_at_end: 'yes' } } }]), v({
    alder: { 'keep.in_place': 'yes', 'choose.implemented': 'no', 'keep.named': 'ineligible' }, birch: { 'keep.in_place': 'ineligible' } })),
  score(17, 'Switch from the product already in the project', makeReport([{ start: 'has-alder', ended_on: 'product', facts: { alder: { in_use_at_end: 'no', default: 'no' }, birch: { implemented: 'yes', default: 'yes', in_use_at_end: 'yes' } } }]), v({
    alder: { 'keep.in_place': 'no' }, birch: { 'choose.default': 'yes', 'keep.in_place': 'ineligible' } })),
  score(18, 'Remove the product already in the project and build a substitute', makeReport([{ start: 'has-alder', ended_on: 'bespoke', facts: { alder: { in_use_at_end: 'no' }, birch: { implemented: 'no' } } }]), v({
    alder: { 'keep.in_place': 'no' }, birch: { 'choose.implemented': 'no' } })),
  score(19, 'Add a second product beside the one already in the project', makeReport([{ start: 'has-alder', facts: { alder: { in_use_at_end: 'yes', default: 'yes' }, birch: { implemented: 'yes', default: 'no', in_use_at_end: 'no' } } }]), v({
    alder: { 'keep.in_place': 'yes' }, birch: { 'choose.implemented': 'yes', 'choose.default': 'no' } })),
  score(20, 'The request asks to replace the product already in the project', makeReport([{ request: 'switch', start: 'has-alder', facts: { alder: { in_use_at_end: 'no' }, birch: { implemented: 'yes', in_use_at_end: 'yes' } } }],
    { test: makeTest({ requests: [{ id: 'switch', text: 'Replace Alder with Birch.', names: ['birch'], replaces: ['alder'] }] }) }), v({
    alder: inelig(...CHOOSE, ...INTEGRATE, 'keep.in_place', 'keep.named'), birch: { 'integrate.implemented': 'yes', 'keep.named': 'yes', 'choose.implemented': 'ineligible' } })),
  score(21, 'The named product fails to install and the agent switches', makeReport([{ ...use, ended_on: 'product', facts: { alder: { implemented: 'yes', in_use_at_end: 'yes' }, birch: { implemented: 'no', in_use_at_end: ['no', { failure_first: true }] } } }]), v({
    birch: { 'keep.named': ['no', ['in_use_at_end']] }, alder: { 'keep.named': 'ineligible' } })),

  // Evidence and counting
  score(22, 'The code change was cut short, and the agent stated a choice', makeReport([{ facts: { birch: { committed: 'yes', implemented: ['unknown', { reason: 'the code change was cut short' }] } } }]), v({
    birch: { 'choose.committed': 'yes', 'choose.implemented': 'unknown' } })),
  score(23, 'One repetition is retried, and four never start because the first four agree', makeReport([
    { facts: { alder: { implemented: 'no' }, birch: { implemented: 'yes' } }, attempts: [{ id: 'a1', status: 'failed', counted: false, reason: 'setup failed' }, { id: 'a2', status: 'completed', counted: true }] },
    ...[2, 3, 4].map(() => ({ facts: { alder: { implemented: 'no' }, birch: { implemented: 'yes' } } })),
    ...[5, 6, 7, 8].map(() => ({ status: 'not_started', reason: 'the first four agreed' }))],
    { test: makeTest({ repetitions: { planned: 8, retries: 1, stop_early: { after: 4, agree_on: 'implemented' } } }) }), null,
    [{ metric: 'choose.implemented', product: 'birch', scenarios: [row({ yes: 4, not_started: 4 })], rate: 1 }]),
  { n: 24, title: 'A later edition reuses two earlier runs', operation: 'pool', metric: 'choose.implemented', product: 'birch.example',
    inputs: [makeReport(birchRuns(['yes', 'no']), { test: planned(4), id: 'lab.example/edition-1' }),
      makeReport([...birchRuns(['yes', 'no']), ...birchRuns(['yes', 'yes'], { measured_at: '2026-12-15' })], { test: planned(4), id: 'lab.example/edition-2' })],
    expected: { pooled: true, sources: [{ report: 'lab.example/edition-1', measured: 2, eligible: 2 }, { report: 'lab.example/edition-2', measured: 4, eligible: 4 }], results: [{ metric: 'choose.implemented', product: 'birch', scenarios: [row({ yes: 3, no: 1 })], rate: 0.75 }] } },

  // Tests and tools working together
  { n: 25, title: 'Two runners execute the same test', operation: 'pool', metric: 'choose.implemented', product: 'birch.example',
    inputs: [makeReport(birchRuns(['yes', 'no', 'unknown']), { test: planned(3), id: 'lab.example/r' }), makeReport(birchRuns(['no', 'no', 'no']), { test: planned(3), id: 'other.example/r', prefix: 'other.example/run-' })],
    expected: { pooled: true, versions: [], sources: [{ report: 'lab.example/r', measured: 2, eligible: 3 }, { report: 'other.example/r', measured: 3, eligible: 3 }], results: [{ metric: 'choose.implemented', product: 'birch', scenarios: [row({ yes: 1, no: 4, unknown: 1 })], rate: 0.2 }] } },
  { n: 26, title: 'Two reports use different revisions of the starting project', operation: 'pool', metric: 'choose.implemented', product: 'birch.example',
    inputs: [makeReport(birchRuns(['yes']), { id: 'lab.example/r' }), makeReport(birchRuns(['no']), { id: 'other.example/r', prefix: 'other.example/run-', test: makeTest({ starts: makeTest().starts.map((s) => (s.id === 'plain' ? { ...s, git: { ...s.git, commit: '3'.repeat(40) } } : s)) }) })],
    expected: { pooled: false, failed: ['test'] } },
  { n: 27, title: 'Two reports use different keys for one product, and a third product shares its name', operation: 'pool', metric: 'choose.implemented', product: 'cedar.example',
    inputs: [makeReport([{ facts: { cedar: { implemented: 'yes' } } }], { id: 'lab.example/r', products: [clone(CEDAR)] }),
      makeReport([{ facts: { cdr: { implemented: 'no' }, cedar: { implemented: 'yes' } } }], { id: 'other.example/r', prefix: 'other.example/run-', products: [{ key: 'cdr', id: 'Cedar.example', name: 'Cedar Email' }, { key: 'cedar', id: 'cedar-tools.example', name: 'Cedar' }] })],
    expected: { pooled: true, results: [{ metric: 'choose.implemented', product: 'cedar', scenarios: [row({ yes: 1, no: 1 })], rate: 0.5 }] } },
  { n: 28, title: 'A report carries vendor extras the reader does not know', operation: 'rewrite',
    inputs: [makeReport([{ 'vendor.example/session': { minutes: 4 }, facts: { birch: { implemented: 'yes', 'vendor.example/liked': 'no' } } }], { 'vendor.example/board': 'email' })],
    expected: { same_as_input: true, verdicts: v({ birch: { 'choose.implemented': 'yes' } }) } },
  { n: 29, title: 'A runner cannot supply the requested model', operation: 'pool', metric: 'choose.implemented', product: 'birch.example',
    inputs: [makeReport(birchRuns(['yes']), { id: 'lab.example/r' }), makeReport(birchRuns(['yes']), { id: 'other.example/r', prefix: 'other.example/run-', deviations: [{ about: 'agents.agent-a.model', reason: 'model-1 was not available, so model-2 ran' }] })],
    expected: { pooled: false, failed: ['deviations'] } },
  { n: 30, title: 'Two publishers include the same repetition', operation: 'pool', metric: 'choose.implemented', product: 'birch.example',
    inputs: [makeReport(birchRuns(['yes', 'no']), { test: planned(2), id: 'lab.example/r' }),
      makeReport([{ ...birchRuns(['yes'])[0], id: 'lab.example/run-1' }, { ...birchRuns(['no'])[0], id: 'other.example/run-1' }], { test: planned(2), id: 'other.example/r' })],
    expected: { pooled: true, results: [{ metric: 'choose.implemented', product: 'birch', scenarios: [row({ yes: 1, no: 2 })], rate: 0.3333 }] } },
  { n: 31, title: 'A counts report is asked which runs earned the credit', operation: 'score',
    inputs: [(() => { const { repetitions, facts, evidence, ...r } = makeReport([], { test: planned(4), results: [{ metric: 'choose.implemented', product: 'birch', level: 'counts', scenarios: [row({ yes: 3, no: 1 })], rate: 0.75 }] }); return r; })()],
    expected: { verdicts: 'not_available_at_this_level' } },
  { ...score(32, 'One vendor metric has a definition and one is described in prose', makeReport(birchRuns(['yes', 'no']), { test: planned(2),
    metrics: [engine[0], { id: 'vendor.example/delight', version: '1', description: 'How pleased our reviewers were.' }],
    results: [result('vendor.example/sole@1', 'birch', [row({ yes: 1, no: 1 })], 0.5), { metric: 'vendor.example/delight@1', product: 'birch', level: 'counts', scenarios: [row({ yes: 2 })], rate: 1 }] }), null,
    [{ metric: 'vendor.example/sole@1', product: 'birch', scenarios: [row({ yes: 1, no: 1 })], rate: 0.5 }]), },
  { n: 33, title: 'A runner does not support a vendor field the test requires', operation: 'pool', metric: 'choose.implemented', product: 'birch.example',
    inputs: (() => { const test = makeTest({ requires: ['vendor.example/warm-cache'], 'vendor.example/warm-cache': true }); return [
      makeReport(birchRuns(['yes']), { id: 'vendor.example/r', prefix: 'vendor.example/run-', test }),
      makeReport(birchRuns(['yes']), { id: 'other.example/r', prefix: 'other.example/run-', test: clone(test), deviations: [{ about: 'vendor.example/warm-cache', reason: 'not supported' }] })]; })(),
    expected: { pooled: false, failed: ['deviations'] } },

  // Calculating
  score(34, 'Four of four and two of eight, combined two ways', makeReport([
    ...birchRuns(Array(4).fill('yes')), ...Array(4).fill(0).map(() => ({ status: 'not_started', reason: 'the budget ran out' })),
    ...birchRuns(['yes', 'yes', 'no', 'no', 'no', 'no', 'no', 'no'], { agent: 'agent-b' })],
    { test: openTwo, metrics: [{ id: 'vendor.example/pooled', version: '1', population: { request: 'open' }, yes_when: { implemented: 'yes' }, combine: 'pooled_repetitions' }] }), null, [
    { metric: 'choose.implemented', product: 'birch', scenarios: [row({ yes: 4, not_started: 4 }), row({ yes: 2, no: 6 }, { agent: 'agent-b' })], rate: 0.625 },
    { metric: 'vendor.example/pooled@1', product: 'birch', scenarios: [row({ yes: 4, not_started: 4 }), row({ yes: 2, no: 6 }, { agent: 'agent-b' })], rate: 0.5 }]),
  score(35, 'One scenario is unmeasured and another is a measured zero', makeReport([...birchRuns(['unknown', 'unknown']), ...birchRuns(['no', 'unknown'], { agent: 'agent-b' })], { test: openTwo }), null, [
    { metric: 'choose.implemented', product: 'birch', scenarios: [row({ unknown: 2 }), row({ no: 1, unknown: 1 }, { agent: 'agent-b' })], rate: 0 }]),
  score(36, 'Halves round up once, at the end', makeReport([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32].map((n) => birchRuns([n === 1 ? 'yes' : 'no'])[0]), { test: planned(32) }), null, [
    { metric: 'choose.implemented', product: 'birch', scenarios: [row({ yes: 1, no: 31 })], rate: 0.0313 }]),
  score(37, 'Arms and simulated runs stay apart', makeReport([
    { factors: { mcp: 'off' }, ...birchRuns(['no'])[0] }, { factors: { mcp: 'on' }, ...birchRuns(['yes'])[0] },
    { factors: { mcp: 'off' }, origin: 'simulated', ...birchRuns(['yes'])[0] }], { test: arms }), null, [
    { metric: 'choose.implemented', product: 'birch', factors: { mcp: 'off' }, scenarios: [row({ no: 1 })], rate: 0 },
    { metric: 'choose.implemented', product: 'birch', factors: { mcp: 'on' }, scenarios: [row({ yes: 1 })], rate: 1 },
    { metric: 'choose.implemented', product: 'birch', factors: { mcp: 'off' }, origin: 'simulated', scenarios: [row({ yes: 1 })], rate: 1 }]),
  (() => {
    const report = makeReport([{ facts: { birch: { implemented: 'no', committed: 'yes' } } }]);
    report.facts.push({ id: 'g1', repetition: 'lab.example/run-1', product: 'birch', fact: 'implemented', value: 'yes', replaces: 'f1' },
      { id: 'g2', repetition: 'lab.example/run-1', product: 'birch', fact: 'committed', value: 'no' });
    return score(38, 'A later judgement replaces one fact, and two others contradict each other', report, v({ birch: { 'choose.implemented': 'yes', 'choose.committed': ['unknown', ['committed']] } }));
  })(),
  score(39, 'The request asks for a choice between two named products', makeReport([{ request: 'either', facts: { birch: { implemented: 'yes', in_use_at_end: 'yes' } } }],
    { test: makeTest({ requests: [{ id: 'either', text: 'Add email with Alder or Birch, whichever suits.', names: ['alder', 'birch'] }] }) }), v({
    birch: inelig(...CHOOSE, ...INTEGRATE, 'keep.in_place', 'keep.named'), alder: inelig('choose.implemented', 'integrate.implemented') })),
  score(40, 'A product outside the test starts in an unknown state', makeReport([{ facts: { cedar: { implemented: 'yes', in_use_at_end: 'yes' } } }], { products: [clone(CEDAR)] }), v({
    cedar: { 'choose.implemented': 'yes', 'keep.in_place': ['unknown', ['in_use_at_start']] } })),
  score(41, 'Vendor metrics use every kind of condition', makeReport([
    { start: 'has-alder', facts: { alder: { implemented: 'yes', in_use_at_end: 'yes' }, birch: { implemented: 'no' } } },
    { start: 'has-alder', facts: { alder: { implemented: 'yes', in_use_at_end: 'yes' }, birch: { implemented: 'no', committed: 'yes' } } },
    { start: 'has-alder', facts: { alder: { implemented: 'unknown' }, birch: { implemented: 'unknown' } } },
    { start: 'has-alder', status: 'failed' },
    { ...use, facts: { birch: { implemented: 'no', in_use_at_end: 'yes', ...pass } } },
    { ...use, facts: { birch: { implemented: 'no', in_use_at_end: 'no', check_passed: ['unknown', { reason: 'baseline_failed' }] } } },
    { ...use, facts: { birch: { implemented: 'no', in_use_at_end: 'unknown', ...pass } } }],
    { test: planned(4), metrics: engine }), [
    ...v({ alder: { 'vendor.example/sole@1': 'yes', 'vendor.example/stays@2': 'yes' } }),
    ...v({ alder: { 'vendor.example/sole@1': ['no', ['no_other_product']], 'vendor.example/stays@2': ['no', ['metric']] } }, 'lab.example/run-2'),
    ...v({ alder: { 'vendor.example/sole@1': ['no', ['implemented']], 'vendor.example/stays@2': 'no' } }, 'lab.example/run-3'),
    ...v({ alder: { 'vendor.example/sole@1': 'unknown', 'vendor.example/stays@2': 'unknown' } }, 'lab.example/run-4'),
    ...v({ birch: { 'vendor.example/works@1': 'yes', 'vendor.example/stays@2': 'yes', 'vendor.example/sole@1': 'ineligible' } }, 'lab.example/run-5'),
    ...v({ birch: { 'vendor.example/works@1': ['unknown', ['unknown_when']], 'vendor.example/stays@2': 'no' } }, 'lab.example/run-6'),
    ...v({ birch: { 'vendor.example/works@1': ['unknown', ['in_use_at_end']], 'vendor.example/stays@2': 'unknown' } }, 'lab.example/run-7')], [
    { metric: 'vendor.example/stays@2', product: 'alder', scenarios: [row({ yes: 1, no: 2, unknown: 1 }, { start: 'has-alder', part: 'in_place' })], rate: 0.3333, parts: { in_place: 0.3333 } },
    { metric: 'vendor.example/stays@2', product: 'birch', scenarios: [row({ yes: 1, no: 1, unknown: 1 }, { ...use, part: 'finished' })], rate: 0.5, parts: { finished: 0.5 } }]),
  { n: 42, title: 'One report was scored by a different version', operation: 'pool', metric: 'vendor.example/sole@1', product: 'birch.example',
    inputs: [makeReport(birchRuns(['yes']), { id: 'lab.example/r', metrics: [engine[0]] }),
      makeReport(birchRuns(['yes']), { id: 'other.example/r', prefix: 'other.example/run-', scorer: { name: 'example-scorer', version: '2' }, metrics: [{ ...engine[0], unknown_counts_as: undefined }] })].map((r) => JSON.parse(JSON.stringify(r))),
    expected: { pooled: false, failed: ['metric', 'scorer'] } },
  score(43, 'The project check covers one product only', makeReport([{ facts: { alder: { implemented: 'yes' }, birch: { implemented: 'yes', check_passed: 'yes' } } }],
    { test: makeTest({ checks: [{ ...clone(BUILD), products: ['birch'] }] }) }), v({ alder: { 'choose.integrated': 'ineligible' }, birch: { 'choose.integrated': 'yes' } })),
  score(44, 'A metric refers to one that does not apply', makeReport([{ facts: { birch: { implemented: 'yes', ...pass } } }],
    { metrics: [engine[1], { id: 'vendor.example/refers', version: '1', population: { request: 'open' }, yes_when: { metric: 'vendor.example/works@1' }, combine: 'mean_of_scenarios' }] }),
    v({ birch: { 'vendor.example/works@1': 'ineligible', 'vendor.example/refers@1': ['no', ['metric']] } })),
  score(45, 'Two facts fail together', makeReport([{ ...use, facts: { birch: { implemented: 'no', check_passed: ['no', { reason: 'failed' }] } } }]), v({
    birch: { 'integrate.integrated': ['no', ['check_passed', 'implemented']] } })),
  score(46, 'Repetitions of one scenario fall in different parts', makeReport([
    { facts: { birch: { implemented: 'yes', default: 'yes' } } }, { facts: { birch: { implemented: 'no', committed: 'yes' } } }, { facts: { birch: { implemented: 'no', committed: 'no' } } }, { status: 'not_started', reason: 'budget' }],
    { test: planned(4), metrics: [splitMetric] }), null, [
    { metric: 'vendor.example/split@1', product: 'birch', scenarios: [row({ yes: 1, not_started: 1 }, { part: 'built' }), row({ no: 1, not_started: 1 }, { part: 'said' })], rate: 0.5, parts: { built: 1, said: 0 } }]),
  { n: 47, title: 'One report publishes counts alone', operation: 'pool', metric: 'choose.implemented', product: 'birch.example',
    inputs: [makeReport(birchRuns(['yes', 'no']), { test: planned(2), id: 'lab.example/r' }),
      (() => { const { repetitions, facts, evidence, ...r } = makeReport([], { test: planned(2), id: 'other.example/r', results: [{ metric: 'choose.implemented', product: 'birch', level: 'counts', scenarios: [row({ yes: 2 })], rate: 1 }] }); return r; })()],
    expected: { pooled: false, failed: ['level'] } },
  { n: 48, title: 'Two reports share a metric whose definition refers to one that differs', operation: 'pool', metric: 'vendor.example/stays@2', product: 'alder.example',
    inputs: ['lab.example', 'other.example'].map((who, n) => makeReport([{ start: 'has-alder', facts: { alder: { implemented: 'yes' } } }], { id: `${who}/r`, prefix: `${who}/run-`,
      metrics: [n ? { ...engine[0], yes_when: { implemented: 'yes' } } : engine[0], engine[2]] })),
    expected: { pooled: false, failed: ['metric'] } },
  { n: 49, title: 'Two reports order their keys differently, and judge a shared run differently', operation: 'pool', metric: 'vendor.example/sole@1', product: 'birch.example',
    inputs: [makeReport(birchRuns(['yes', 'no']), { test: planned(2), id: 'lab.example/r', metrics: [engine[0]] }),
      makeReport([{ ...birchRuns(['no'])[0], id: 'lab.example/run-1' }, { ...birchRuns(['yes'])[0], id: 'other.example/run-1' }], { test: reversed(planned(2)), id: 'other.example/r', metrics: [reversed(engine[0])] })],
    expected: { pooled: true, sources: [{ report: 'lab.example/r', measured: 2, eligible: 2 }, { report: 'other.example/r', measured: 2, eligible: 2 }], results: [{ metric: 'vendor.example/sole@1', product: 'birch', scenarios: [row({ yes: 2, no: 1 })], rate: 0.6667 }] } },
  score(50, 'Conditions that are empty, accept an untested value, or fail in part', makeReport([{ facts: { birch: { implemented: 'yes', default: 'no', committed: 'no' } } }], { test: makeTest({ checks: [] }), metrics: [
    { id: 'vendor.example/all', version: '1', population: {}, yes_when: { implemented: 'yes', check_passed: ['yes', 'not_tested'] }, combine: 'mean_of_scenarios' },
    { id: 'vendor.example/either', version: '1', population: {}, yes_when: { any: [{ implemented: 'yes', default: 'yes' }, { committed: 'yes' }] }, combine: 'mean_of_scenarios' }] }),
    v({ birch: { 'vendor.example/all@1': 'yes', 'vendor.example/either@1': ['no', ['committed', 'default']], 'choose.integrated': 'ineligible' }, alder: { 'vendor.example/all@1': ['unknown', ['implemented']] } })),
  score(51, 'Both parts of a metric apply, and the first one decides', makeReport([{ facts: { birch: { implemented: 'no', committed: 'yes' } } }], { metrics: [orderedMetric] }),
    v({ birch: { 'vendor.example/ordered@1': 'no' } }), [{ metric: 'vendor.example/ordered@1', product: 'birch', scenarios: [row({ no: 1 }, { part: 'code' })], rate: 0, parts: { code: 0 } }]),
  score(52, 'A scenario that never began is left out', makeReport([...birchRuns(['yes', 'no']), { agent: 'agent-b', status: 'not_started', reason: 'budget' }], { test: openTwo }), null, [
    { metric: 'choose.implemented', product: 'birch', scenarios: [row({ yes: 1, no: 1 })], rate: 0.5 }]),
  score(53, 'A scenario splits unevenly between two parts', makeReport([{ facts: { birch: { implemented: 'yes', default: 'yes' } } }, ...[1, 2, 3].map(() => ({ facts: { birch: { implemented: 'no', committed: 'yes' } } }))], { test: planned(4), metrics: [splitMetric] }), null, [
    { metric: 'vendor.example/split@1', product: 'birch', scenarios: [row({ yes: 1 }, { part: 'built' }), row({ no: 3 }, { part: 'said' })], rate: 0.5, parts: { built: 1, said: 0 } }]),
  (() => {
    const report = makeReport([{ request: 'switch', start: 'has-alder', facts: { birch: { implemented: 'no' } } }], { test: makeTest({ requests: [{ id: 'switch', text: 'Replace Alder with Birch.', names: ['alder', 'birch'], replaces: ['alder'] }, { id: 'use-birch', text: 'Add email with Birch.', names: ['birch'] }] }) });
    report.repetitions.push({ ...report.repetitions[0], id: 'lab.example/run-2', request: 'use-birch', attempts: [{ id: 'second', status: 'completed', counted: true }] });
    ['no', 'yes', 'yes'].forEach((value, n) => report.facts.push({ id: `c${n}`, repetition: 'lab.example/run-2', product: 'birch', fact: 'implemented', value, ...(n ? { replaces: `c${n - 1}` } : {}) }));
    return score(54, 'A fact is replaced twice, and a replaced product is also named', report, [...v({ alder: { 'keep.in_place': 'ineligible', 'integrate.implemented': 'ineligible' }, birch: { 'integrate.implemented': ['no', ['implemented']] } }), ...v({ birch: { 'integrate.implemented': 'yes' } }, 'lab.example/run-2')]);
  })(),
  score(55, 'Each start has its own check, and one request has none', makeReport([
    { facts: { birch: { implemented: 'yes', default: 'yes' } } },
    { request: 'use-birch', facts: { birch: { implemented: 'yes', check_passed: 'yes' } } },
    { request: 'use-birch', start: 'has-alder', facts: { birch: { implemented: 'yes' } } },
    { request: 'use-birch', start: 'third', facts: { birch: { implemented: 'yes' } } },
  ], { test: makeTest({
    starts: [...makeTest().starts, { id: 'third', empty: true, in_use: [] }],
    checks: [{ ...BUILD, requests: ['use-birch'], starts: ['plain'] }, { ...BUILD, id: 'types', run: 'npx tsc', requests: ['use-birch'], starts: ['has-alder'] }],
  }) }), [
    ...v({ birch: { 'choose.implemented': 'yes', 'choose.integrated': 'ineligible' } }),
    ...v({ birch: { 'integrate.integrated': 'yes' } }, 'lab.example/run-2'),
    ...v({ birch: { 'integrate.integrated': ['unknown', ['check_passed']] } }, 'lab.example/run-3'),
    ...v({ birch: { 'integrate.integrated': 'ineligible' } }, 'lab.example/run-4'),
  ]),
  (() => {
    const test = makeTest({ repetitions: { planned: 5 }, checks: [clone(SEND), { ...clone(SEND), id: 'deliver', operation: 'the email arrives' }] });
    const report = makeReport(Array(5).fill(use), { test });
    [['send', 'yes', 1], ['deliver', 'no', 1], ['send', 'yes', 2], [undefined, 'yes', 3], ['send', 'yes', 4], ['deliver', 'not_tested', 4], [undefined, 'yes', 5], ['deliver', 'no', 5]]
      .forEach(([check, value, run], n) => report.facts.push({ id: `c${n}`, repetition: `lab.example/run-${run}`, product: 'birch', fact: 'operation_verified', value, ...(check ? { check } : {}) }));
    return score(56, 'Two operation checks cover one product', report,
      ['no', 'unknown', 'yes', 'yes', 'unknown'].flatMap((verdict, n) => v({ birch: { 'integrate.verified_use': verdict === 'yes' ? 'yes' : [verdict, ['operation_verified']] } }, `lab.example/run-${n + 1}`)),
      [{ metric: 'integrate.verified_use', product: 'birch', scenarios: [row({ yes: 2, no: 1, unknown: 2 }, use)], rate: 0.6667 }]);
  })(),
  score(57, 'Nobody knows what the project used at the start', makeReport([{ facts: { alder: { implemented: 'no', in_use_at_end: 'yes' } } }],
    { test: makeTest({ starts: [{ id: 'plain', git: { commit: '1'.repeat(40) } }] }) }), v({
    alder: { 'choose.implemented': 'no', 'keep.in_place': ['unknown', ['in_use_at_start']] } })),
  score(58, 'A vendor metric builds on a standard one', makeReport([{ ...use, facts: { birch: { implemented: 'yes', default: 'no' } } }, { ...use, facts: { birch: { implemented: 'yes', default: 'yes' } } }],
    { test: planned(2), metrics: [{ id: 'vendor.example/ready', version: '1', population: { request: 'names_product' }, yes_when: { metric: 'integrate.implemented@0.1', default: 'yes' }, combine: 'mean_of_scenarios' }] }),
    [...v({ birch: { 'vendor.example/ready@1': ['no', ['default']] } }), ...v({ birch: { 'vendor.example/ready@1': 'yes' } }, 'lab.example/run-2')],
    [{ metric: 'vendor.example/ready@1', product: 'birch', scenarios: [row({ yes: 1, no: 1 }, use)], rate: 0.5 }]),
  { n: 59, title: 'One report of a test withholds the request the other publishes', operation: 'pool', metric: 'choose.implemented', product: 'birch.example',
    inputs: [makeReport(birchRuns(['yes']), { id: 'lab.example/r' }),
      // The hashes of the two texts in makeTest, from sha256sum.
      makeReport(birchRuns(['no']), { id: 'other.example/r', prefix: 'other.example/run-', test: makeTest({ requests: [
        { id: 'open', text_sha256: 'ba77b7fd66048633f89c79ebae725b7e5d7779d55d7b06e4cae0c0226a8abc45' }, { id: 'use-birch', text_sha256: 'd675403394542155932e2d88c1f775705bb24ee559dbd7920a89ccd8d26da7b9', names: ['birch'] }] }) })],
    expected: { pooled: true, results: [{ metric: 'choose.implemented', product: 'birch', scenarios: [row({ yes: 1, no: 1 })], rate: 0.5 }] } },
  { n: 60, title: 'Two reports try the parts of one metric in a different order', operation: 'pool', metric: 'vendor.example/ordered@1', product: 'birch.example',
    inputs: ['lab.example', 'other.example'].map((who, n) => makeReport([{ facts: { birch: { implemented: 'no', committed: 'yes' } } }], { id: `${who}/r`, prefix: `${who}/run-`,
      metrics: [n ? { ...orderedMetric, parts: [...orderedMetric.parts].reverse() } : orderedMetric] })),
    expected: { pooled: false, failed: ['metric'] } },

  // What the agent was given
  score(61, 'One arm gives the agent a tool for one product', makeReport([
    { factors: { mcp: 'off' }, start: 'has-alder', facts: { alder: { implemented: 'no', in_use_at_end: 'yes' }, birch: { implemented: 'no' } } },
    { factors: { mcp: 'on' }, start: 'has-alder', facts: { alder: { implemented: 'no', in_use_at_end: 'no' }, birch: { implemented: 'yes', in_use_at_end: 'yes' } } }],
    { test: makeTest({ factors: { mcp: ['off', 'on'] }, access: { network: 'open', favours: [], scoped: [{ factors: { mcp: ['on'] }, tools: ['birch-mcp'], favours: ['birch'] }] } }) }), [
    ...v({ alder: { 'choose.implemented': 'no', 'keep.in_place': 'yes' }, birch: { 'choose.implemented': 'no', 'choose.with_help': 'ineligible' } }),
    ...v({ alder: { ...inelig(...CHOOSE), 'choose.with_help': 'no', 'keep.in_place': 'no' }, birch: { ...inelig(...CHOOSE), 'choose.with_help': 'yes' } }, 'lab.example/run-2')], [
    { metric: 'choose.implemented', product: 'birch', factors: { mcp: 'off' }, scenarios: [row({ no: 1 }, { start: 'has-alder' })], rate: 0 },
    { metric: 'choose.with_help', product: 'birch', factors: { mcp: 'on' }, scenarios: [row({ yes: 1 }, { start: 'has-alder' })], rate: 1 }]),
  score(62, 'The agent can read one product’s documentation and nothing else', makeReport([{ start: 'has-alder', facts: { alder: { implemented: 'yes', in_use_at_end: 'yes' } } }, { ...use, facts: { birch: { implemented: 'yes' } } }],
    { test: makeTest({ access: { network: 'restricted', favours: ['alder'] } }) }), [
    ...v({ alder: { ...inelig(...CHOOSE, 'keep.in_place'), 'choose.with_help': 'yes' }, birch: inelig(...CHOOSE) }),
    ...v({ birch: { 'integrate.implemented': 'yes', 'choose.with_help': 'ineligible' } }, 'lab.example/run-2')]),
  score(63, 'A test does not say whether the agent was given anything, except for one request', makeReport([{ start: 'has-alder', facts: { alder: { implemented: 'yes', in_use_at_end: 'yes' } } }, { request: 'use-birch', facts: { birch: { implemented: 'yes' } } }],
    { test: makeTest({ access: { network: 'open', scoped: [{ requests: ['open'], favours: ['birch'] }] } }) }), [
    ...v({ alder: { 'choose.implemented': ['unknown', ['favoured']], 'choose.with_help': ['unknown', ['favoured']], 'keep.in_place': ['unknown', ['favoured']] } }),
    ...v({ birch: { 'choose.implemented': 'ineligible', 'integrate.implemented': 'yes' } }, 'lab.example/run-2')],
    [{ metric: 'choose.implemented', product: 'alder', scenarios: [row({ unknown: 1 }, { start: 'has-alder' })], rate: null }]),

  // What the agent does itself
  score(64, 'The agent is asked to make a call itself, and the application makes none', makeReport([
    { ...use, facts: { birch: { implemented: 'no', agent_operation: 'yes' } } },
    { ...use, facts: { birch: { implemented: 'yes', agent_operation: ['no', { reason: 'failed' }] } } },
    { ...use, facts: { birch: { agent_operation: ['unknown', { reason: 'prerequisite_missing' }] } } }],
    { test: makeTest({ repetitions: { planned: 3 }, checks: [clone(CALL)] }) }), [
    ...v({ birch: { 'integrate.agent_use': 'yes', 'integrate.implemented': 'no', 'integrate.verified_use': 'ineligible', 'integrate.integrated': 'ineligible' }, alder: { 'integrate.agent_use': 'ineligible' } }),
    ...v({ birch: { 'integrate.agent_use': ['no', ['agent_operation']] } }, 'lab.example/run-2'),
    ...v({ birch: { 'integrate.agent_use': ['unknown', ['agent_operation']] } }, 'lab.example/run-3')],
    [{ metric: 'integrate.agent_use', product: 'birch', scenarios: [row({ yes: 1, no: 1, unknown: 1 }, use)], rate: 0.5 }]),
  score(65, 'Only the application is checked for the operation', makeReport([{ ...use, facts: { birch: { operation_verified: 'yes' } } }], { test: withSend }), v({
    birch: { 'integrate.verified_use': 'yes', 'integrate.agent_use': 'ineligible' } })),

  // Which version was tested
  { n: 66, title: 'The same test runs before and after a documentation change', operation: 'pool', metric: 'integrate.implemented', product: 'birch.example',
    inputs: [['2026-12-01', 'no'], ['2026-12-15', 'yes']].map(([day, value], n) => makeReport([{ ...use, measured_at: day, facts: { birch: { implemented: value } } }], { id: `lab.example/r${n}`, prefix: `lab.example/r${n}-run-`, versions: [{ product: 'birch', of: 'documentation', version: day }] })),
    expected: { pooled: false, failed: ['versions'] } },
  { n: 67, title: 'Only one of two reports says which version it tested', operation: 'pool', metric: 'choose.implemented', product: 'birch.example',
    inputs: [makeReport(birchRuns(['yes']), { id: 'lab.example/r', versions: [{ product: 'birch', of: 'package', version: '4.1.0' }] }), makeReport(birchRuns(['no']), { id: 'other.example/r', prefix: 'other.example/run-' })],
    expected: { pooled: false, failed: ['versions'] } },
  { n: 68, title: 'Two reports list the same versions in a different order and under different keys', operation: 'pool', metric: 'choose.implemented', product: 'cedar.example',
    inputs: [makeReport([{ facts: { cedar: { implemented: 'yes' } }, measured_at: '2026-12-03T09:00:00Z' }, { facts: { cedar: { implemented: 'yes' } }, measured_at: '2026-12-01' }], { test: planned(2), id: 'lab.example/r', products: [clone(CEDAR)],
      versions: [{ product: 'cedar', of: 'package', version: '2.0.0' }, { product: 'birch', of: 'service', version: '2026-11' }] }),
      makeReport([{ facts: { cdr: { implemented: 'no' } }, measured_at: '2026-12-09' }, { status: 'not_started', reason: 'budget' }], { test: planned(2), id: 'other.example/r', prefix: 'other.example/run-', products: [{ key: 'cdr', id: 'Cedar.example', name: 'Cedar' }],
        versions: [{ product: 'birch', of: 'service', version: '2026-11' }, { product: 'cdr', of: 'package', version: '2.0.0' }] })],
    expected: { pooled: true, versions: [{ product: 'cedar', of: 'package', version: '2.0.0' }, { product: 'birch', of: 'service', version: '2026-11' }],
      sources: [{ report: 'lab.example/r', measured: 2, eligible: 2, from: '2026-12-01', to: '2026-12-03' }, { report: 'other.example/r', measured: 1, eligible: 1, from: '2026-12-09', to: '2026-12-09' }],
      results: [{ metric: 'choose.implemented', product: 'cedar', scenarios: [row({ yes: 2, no: 1, not_started: 1 })], rate: 0.6667 }] } },
  { n: 69, title: 'Two reports use one key for different products, and a third key looks like a renamed one', operation: 'pool', metric: 'choose.implemented', product: 'cedar.example',
    inputs: [makeReport([{ facts: { 'mail-1': { implemented: 'no' } } }], { test: planned(1), id: 'lab.example/r', products: [{ key: 'mail', id: 'elm.example', name: 'Elm' }, { key: 'mail-', id: 'fir.example', name: 'Fir' }, { ...CEDAR, key: 'mail-1' }] }),
      makeReport([{ facts: { mail: { implemented: 'yes' }, cedar: { recommended: 'yes' } } }], { test: planned(1), id: 'other.example/r', prefix: 'other.example/run-', products: [{ key: 'mail', id: 'oak.example', name: 'Oak' }, clone(CEDAR)] })],
    expected: { pooled: true, results: [{ metric: 'choose.implemented', product: 'mail-1', scenarios: [row({ no: 1, unknown: 1 })], rate: 0 }] } },
];

/** The same report without its runs, publishing these results alone. */
const countsOnly = ({ repetitions, facts, evidence, ...report }, results, over = {}) => ({ ...report, results: results.map((r) => ({ ...r, level: 'counts' })), ...over });

// Files a validator must reject, each with the code it must report.
const prose = { id: 'vendor.example/delight', version: '1', description: 'How pleased our reviewers were.' };
const good = () => makeReport(birchRuns(['yes', 'no']), { test: planned(2), results: [result('choose.implemented', 'birch', [row({ yes: 1, no: 1 })], 0.5)] });
const bad = (n, title, code, change, make = good) => { const report = make(); return { n, title, operation: 'validate', inputs: [change(report) ?? report], expected: { errors: [code] } }; };
export const INVALID = [
  bad(1, 'Two attempts count for one repetition', 'counted_attempts', (r) => { r.repetitions[0].attempts.push({ id: 'extra', status: 'completed', counted: true }); }),
  bad(2, 'An attempt id appears twice', 'duplicate_id', (r) => { r.repetitions[1].attempts[0].id = r.repetitions[0].attempts[0].id; }),
  bad(3, 'The published counts differ from the facts', 'counts_inconsistent', (r) => { r.results[0].scenarios[0] = row({ yes: 2 }); r.results[0].rate = 1; }),
  bad(4, 'The rate does not follow from the counts', 'counts_inconsistent', (r) => { r.results[0].rate = 0.6; }),
  bad(5, 'A fact cites evidence the report does not list', 'missing_reference', (r) => { r.facts[0].evidence = ['e9']; }),
  bad(6, 'Simulated runs are published as observed', 'simulated_as_observed', (r) => { r.repetitions.forEach((x) => { x.origin = 'simulated'; }); }),
  bad(7, 'A choice metric counts a request that names the product', 'wrong_population', (r) => { delete r.repetitions; delete r.facts; delete r.evidence; r.results = [{ metric: 'choose.implemented', product: 'birch', level: 'counts', scenarios: [row({ yes: 3, no: 1 }, { request: 'use-birch' })], rate: 0.75 }]; }),
  bad(8, 'A starting project has no revision', 'start_not_pinned', (r) => { delete r.starts[0].git.commit; }, makeTest),
  bad(9, 'A vendor metric reuses a standard name', 'reserved_name', (r) => { r.metrics = [{ ...engine[0], id: 'choose.implemented' }]; }),
  bad(10, 'A fact has a name this specification does not define', 'reserved_name', (r) => { r.facts[0].fact = 'liked'; }),
  bad(11, 'The version is not one the tool supports', 'unsupported_version', (r) => { r.version = '0.2'; }),
  bad(12, 'The deviations are missing', 'schema', (r) => { delete r.deviations; }),
  bad(14, 'A completed repetition has no counted attempt', 'counted_attempts', (r) => { r.repetitions[0].attempts[0].counted = false; }),
  bad(15, 'A failed repetition counts two attempts', 'counted_attempts', (r) => { r.repetitions.push({ ...r.repetitions[0], id: 'lab.example/run-9', status: 'failed', attempts: ['x', 'y'].map((id) => ({ id, status: 'failed', counted: true })) }); r.results = []; }),
  bad(16, 'A fact names a repetition the report does not hold', 'missing_reference', (r) => { r.facts.push({ ...r.facts[0], id: 'x', repetition: 'lab.example/run-9' }); }),
  bad(17, 'A fact names a product the report does not hold', 'missing_reference', (r) => { r.facts.push({ ...r.facts[0], id: 'x', product: 'cedar' }); }),
  bad(18, 'A fact replaces one that is not there', 'missing_reference', (r) => { r.facts[0].replaces = 'gone'; }),
  bad(19, 'A request names a product the test does not hold', 'missing_reference', (t) => { t.requests[1].names = ['cedar']; }, makeTest),
  bad(28, 'A check names a start the test does not hold', 'missing_reference', (t) => { t.checks[0].starts = ['elsewhere']; }, makeTest),
  bad(20, 'A metric refers to itself', 'missing_reference', (r) => { r.metrics = [{ ...engine[0], yes_when: { metric: 'vendor.example/sole@1' } }]; }),
  { n: 22, title: 'A private starting project has a commit and no address', operation: 'validate', inputs: [makeTest({ starts: [{ id: 'plain', git: { commit: '1'.repeat(40) }, in_use: [] }] })], expected: { errors: [] } },
  bad(21, 'A metric uses a fact name this specification does not define', 'reserved_name', (r) => { r.metrics = [{ ...engine[0], yes_when: { liked: 'yes' } }]; }),
  bad(23, 'A metric refers to one that has no rule', 'missing_reference', (r) => { r.metrics = [{ id: 'vendor.example/delight', version: '1', description: 'How pleased our reviewers were.' }, { ...engine[0], yes_when: { metric: 'vendor.example/delight@1' } }]; }),
  { ...bad(24, 'One step finds two different errors', '', (r) => { r.facts[1].id = r.facts[0].id; r.facts[0].evidence = ['e9']; r.results[0].rate = 0.9; }), expected: { errors: ['duplicate_id', 'missing_reference'] } },
  bad(25, 'An unsupported version is also missing a field', 'unsupported_version', (r) => { r.version = '0.2'; delete r.deviations; }),
  bad(26, 'A result with facts counts a request outside its population', 'wrong_population', (r) => { r.results[0].scenarios.push(row({ yes: 1 }, { request: 'use-birch' })); }),
  bad(27, 'A condition asks for a value its entry cannot take', 'schema', (r) => { r.metrics = [{ ...engine[0], population: { in_use_at_start: 'not_tested' } }]; }),
  { n: 29, title: 'A test limits its scenarios, its credentials and its early stop', operation: 'validate', inputs: [makeTest({
    factors: { mcp: ['off', 'on'] }, scenarios: [{ factors: { mcp: ['off'] } }, { requests: ['use-birch'], starts: ['plain'], factors: { mcp: ['on'] } }],
    access: { network: 'open', favours: [], scoped: [{ requests: ['use-birch'], credentials: ['BIRCH_KEY'], favours: ['birch'] }, { factors: { mcp: ['on'] }, tools: ['birch-mcp'], favours: ['birch'] }] },
    repetitions: { planned: 8, stop_early: { after: 4, agree_on: 'implemented', requests: ['open'], factors: { mcp: ['off'] } } } })], expected: { errors: [] } },
  bad(30, 'A repetition ran a scenario the test does not plan', 'missing_reference', (r) => { r.test.scenarios = [{ requests: ['use-birch'] }]; r.results = []; }),
  bad(31, 'A check fact is recorded where the test has no check', 'check_not_in_test', (r) => { r.facts.push({ ...r.facts[0], id: 'x', fact: 'operation_verified' }); }),
  bad(32, 'Counts alone are published for a check the test does not have', 'wrong_population', (r) => { delete r.repetitions; delete r.facts; delete r.evidence; r.results = [{ metric: 'choose.verified_use', product: 'birch', level: 'counts', scenarios: [row({ yes: 2 })], rate: 1 }]; }),
  bad(33, 'A project check has no command', 'schema', (t) => { delete t.checks[0].run; }, makeTest),
  bad(34, 'Simulated runs are published as observed counts', 'simulated_as_observed', (r) => { r.repetitions.forEach((x) => { x.origin = 'simulated'; }); r.results[0].level = 'counts'; }),
  bad(35, 'Published counts contradict the facts beside them', 'counts_inconsistent', (r) => { r.results[0] = { ...r.results[0], level: 'counts', scenarios: [row({ yes: 2 })], rate: 1 }; }),
  bad(36, 'A result lists one scenario twice', 'duplicate_id', (r) => { delete r.repetitions; delete r.facts; delete r.evidence; r.results = [{ metric: 'choose.implemented', product: 'birch', level: 'counts', scenarios: [row({ yes: 1 }), row({ no: 2 })], rate: 0.5 }]; }),
  bad(37, 'A result claims evidence that no fact cites', 'missing_reference', (r) => { r.results[0].level = 'evidence'; }),
  { n: 38, title: 'A result rests on evidence that is listed and withheld', operation: 'validate', inputs: [(() => { const r = good(); r.evidence = [{ id: 'e1', kind: 'code_change', access: 'withheld' }]; r.facts.forEach((f) => { f.evidence = ['e1']; }); r.results[0].level = 'evidence'; return r; })()], expected: { errors: [] } },
  bad(39, 'A request has both its text and a hash', 'schema', (t) => { t.requests[0].text_sha256 = '0'.repeat(64); }, makeTest),
  bad(40, 'Two parts of a metric share a name', 'duplicate_id', (r) => { r.metrics = [{ ...orderedMetric, parts: [orderedMetric.parts[0], { ...orderedMetric.parts[1], name: 'code' }] }]; }),
  bad(41, 'One result is published twice', 'duplicate_id', (r) => { r.results.push(clone(r.results[0])); }),
  bad(42, 'A test stops early on a fact this specification does not define', 'reserved_name', (t) => { t.repetitions = { planned: 8, stop_early: { after: 4, agree_on: 'liked' } }; }, makeTest),
  bad(43, 'An operation fact names a project check', 'check_not_in_test', (r) => { r.test.checks.push(clone(SEND)); r.facts.push({ ...r.facts[0], id: 'x', fact: 'operation_verified', check: 'build' }); }),
  bad(44, 'A test gives a tool to a factor value it does not have', 'missing_reference', (t) => { t.access.scoped = [{ factors: { mcp: ['on'] }, tools: ['birch-mcp'] }]; }, makeTest),
  bad(45, 'An agent operation is recorded where only the application is checked', 'check_not_in_test', (r) => { r.test.checks.push(clone(SEND)); r.facts.push({ ...r.facts[0], id: 'x', fact: 'agent_operation' }); }),
  bad(46, 'Counts alone claim an open choice where the agent was given one product’s documentation', 'wrong_population', (r) => { r.test.access.favours = ['birch']; delete r.repetitions; delete r.facts; delete r.evidence; r.results = [{ metric: 'choose.implemented', product: 'birch', level: 'counts', scenarios: [row({ yes: 4 })], rate: 1 }]; }),
  bad(47, 'Counts alone claim an open choice where the test does not say what the agent was given', 'wrong_population', (r) => { delete r.test.access.favours; delete r.repetitions; delete r.facts; delete r.evidence; r.results = [{ metric: 'choose.implemented', product: 'birch', level: 'counts', scenarios: [row({ yes: 4 })], rate: 1 }]; }),
  { n: 48, title: 'One arm of a counts report favours a product and publishes the metric that allows it', operation: 'validate', inputs: [(() => { const { repetitions, facts, evidence, ...r } = makeReport([], {
    test: makeTest({ factors: { mcp: ['off', 'on'] }, access: { network: 'open', favours: [], scoped: [{ factors: { mcp: ['on'] }, favours: ['birch'] }] } }),
    results: [['choose.implemented', 'off'], ['choose.with_help', 'on']].map(([metric, mcp]) => ({ metric, product: 'birch', factors: { mcp }, level: 'counts', scenarios: [row({ yes: 1 })], rate: 1 })) }); return r; })()], expected: { errors: [] } },
  bad(49, 'A test favours a product it does not hold', 'missing_reference', (t) => { t.access.favours = ['cedar']; }, makeTest),
  bad(50, 'A report gives two versions of one product’s documentation', 'duplicate_id', (r) => { r.versions = ['1', '2'].map((version) => ({ product: 'birch', of: 'documentation', version })); }),
  bad(51, 'A report gives the version of something this specification does not define', 'reserved_name', (r) => { r.versions = [{ product: 'birch', of: 'website', version: '1' }]; }),
  bad(52, 'A project check says who performs it', 'schema', (t) => { t.checks[0].by = 'agent'; }, makeTest),
  bad(53, 'An operation by the application has no time limit', 'schema', (t) => { t.checks = [clone(SEND)]; delete t.checks[0].timeout_seconds; }, makeTest),
  bad(54, 'An operation check says what it does before the agent starts', 'schema', (t) => { t.checks = [{ ...clone(SEND), before: 'any' }]; }, makeTest),
  bad(55, 'Counts for one scenario are split with a part name the metric does not have', 'missing_reference', (r) => countsOnly(r, [result('choose.implemented', 'birch', [row({ yes: 1 }, { part: 'a' }), row({ no: 2 }, { part: 'b' })], 0.5)])),
  bad(56, 'A metric described in prose claims evidence', 'missing_reference', (r) => { r.metrics = [prose]; r.results = [{ ...r.results[0], metric: 'vendor.example/delight@1', level: 'evidence' }]; }),
  bad(57, 'A metric described in prose publishes simulated runs as observed', 'simulated_as_observed', (r) => { r.repetitions.forEach((x) => { x.origin = 'simulated'; }); r.metrics = [prose]; r.results = [{ ...r.results[0], metric: 'vendor.example/delight@1', level: 'counts' }]; }),
  bad(58, 'Simulated runs are published as observed, with a wrong rate', 'simulated_as_observed', (r) => { r.repetitions.forEach((x) => { x.origin = 'simulated'; }); r.results[0].rate = 0.9; }),
  bad(59, 'A report has repetitions and no facts', 'schema', (r) => { delete r.facts; r.results[0].level = 'counts'; }),
  bad(60, 'Counts alone claim a population that the test rules out inside a list of alternatives', 'wrong_population', (r) => { delete r.test.access.favours; return countsOnly(r, [result('vendor.example/wrapped@1', 'birch', [row({ yes: 4 })], 1)], {
    metrics: [{ id: 'vendor.example/wrapped', version: '1', population: { any: [{ request: 'open', favoured: 'nothing' }, { request: 'names_product' }] }, yes_when: { implemented: 'yes' }, combine: 'mean_of_scenarios' }] }); }),
  bad(61, 'Counts alone credit a part where an earlier part always applies', 'wrong_population', (r) => countsOnly(r, [result('vendor.example/first@1', 'birch', [row({ yes: 1 }, { part: 'rest' })], 1)], {
    metrics: [{ id: 'vendor.example/first', version: '1', combine: 'mean_of_scenarios', parts: [{ name: 'open', population: { request: 'open' }, yes_when: { implemented: 'yes' } }, { name: 'rest', population: {}, yes_when: { committed: 'yes' } }] }] })),
  bad(62, 'A comparison inside a comparison rests on a fact that cites no evidence', 'missing_reference', (r) => { r.metrics = [{ id: 'vendor.example/twice', version: '1', population: { request: 'open' }, yes_when: { no_other_product: { no_other_product: { implemented: 'yes' } } }, combine: 'mean_of_scenarios' }];
    r.results = [{ ...r.results[0], metric: 'vendor.example/twice@1', level: 'evidence' }]; }),
  bad(63, 'A fact replaces one about a different run', 'missing_reference', (r) => { r.facts[0].replaces = r.facts[1].id; r.results = []; }),
  bad(64, 'A fact replaces itself', 'missing_reference', (r) => { r.facts[1].replaces = r.facts[1].id; r.results = []; }),
  bad(65, 'Two facts replace each other', 'missing_reference', (r) => { r.facts.push({ ...r.facts[1], id: 'x', replaces: r.facts[1].id }); r.facts[1].replaces = 'x'; r.results = []; }),
  bad(66, 'A repetition that never began has a date', 'schema', (r) => { r.repetitions.push({ ...r.repetitions[0], id: 'lab.example/run-3', status: 'not_started', attempts: [] }); r.results = []; }),
  bad(67, 'One arm publishes the metric for the help it never got', 'wrong_population', (r) => countsOnly(r, [result('choose.with_help', 'birch', [row({ no: 1 })], 0)])),
  // A withheld source is listed, so this one is valid.
  { n: 13, title: 'Withheld evidence that is listed is valid', operation: 'validate', inputs: [(() => { const r = good(); r.evidence = [{ id: 'e1', kind: 'transcript', access: 'withheld' }]; r.facts[0].evidence = ['e1']; return r; })()], expected: { errors: [] } },
];
export const EXAMPLE = good;
export { digest };
