// Reference validator. Shape comes from the JSON Schemas; every other rule is in specification/record.md.
import { readFileSync } from 'node:fs';
import Ajv from 'ajv/dist/2020.js';
import { CHECK_FACT, DERIVED, FACTS, VERSION, canonical, checksFor, computable, covers, metricAt, metricsOf, productsOf, refersTo, rates, rulesOf, sameValue, scorer } from './score.mjs';

const schema = (name) => JSON.parse(readFileSync(new URL(`../schema/${name}.schema.json`, import.meta.url), 'utf8'));
const ajv = new Ajv({ allErrors: true, strict: false });
const shape = { test: ajv.compile(schema('test')), report: ajv.compile(schema('report')) };
const VALUES = ['yes', 'no', 'unknown', 'not_tested'];
const REQUESTS = ['open', 'names_product', 'names_several', 'names_another', 'replaces_product'];
const FAVOURED = ['nothing', 'this_product', 'another', 'unknown'];

/** Every error in a document, as { code, message }. An empty list means it is valid. */
export function validate(document) {
  const errors = [];
  const add = (code, message) => errors.push({ code, message });
  const kind = { 'agent-choice/test': 'test', 'agent-choice/report': 'report' }[document?.format];
  if (!kind || document.version !== VERSION) return [{ code: 'unsupported_version', message: `${document?.format} ${document?.version}` }];
  const checkShape = (name, value) => {
    if (shape[name](value)) return true;
    for (const e of shape[name].errors) add('schema', `${name}${e.instancePath} ${e.message}`);
    return false;
  };
  if (!checkShape(kind, document)) return errors;
  if (kind === 'test') { checkTest(document, add); return errors; }
  if (document.test.version !== VERSION || document.test.format !== 'agent-choice/test')
    return [{ code: 'unsupported_version', message: 'the embedded test' }];
  if (!checkShape('test', document.test)) return errors;
  checkTest(document.test, add);
  if (!errors.length) checkReport(document, add, errors);
  return errors;
}

function unique(list, what, add) {
  const seen = new Set();
  for (const id of list) { if (seen.has(id)) add('duplicate_id', `${what} ${id}`); seen.add(id); }
}

function checkTest(test, add) {
  for (const list of ['requests', 'starts', 'agents', 'checks']) unique((test[list] ?? []).map((x) => x.id), list, add);
  unique(test.products.map((p) => p.key), 'product key', add);
  unique(test.products.map((p) => p.id.toLowerCase()), 'product id', add);
  const keys = new Set(test.products.map((p) => p.key));
  const refs = [...test.requests.flatMap((r) => [...(r.names ?? []), ...(r.replaces ?? [])]), ...test.starts.flatMap((s) => s.in_use ?? []), ...(test.checks ?? []).flatMap((c) => c.products ?? []), ...[test.access, ...(test.access.scoped ?? [])].flatMap((a) => a.favours ?? [])];
  for (const key of refs) if (!keys.has(key)) add('missing_reference', `product ${key}`);
  const scopes = [...(test.checks ?? []), ...(test.scenarios ?? []), ...(test.access.scoped ?? []), test.repetitions.stop_early ?? {}];
  for (const scope of scopes) {
    for (const list of ['requests', 'starts', 'agents']) for (const id of scope[list] ?? [])
      if (!test[list].some((x) => x.id === id)) add('missing_reference', `${list} ${id}`);
    for (const [name, values] of Object.entries(scope.factors ?? {})) for (const value of values)
      if (!test.factors?.[name]?.includes(value)) add('missing_reference', `factor ${name} ${value}`);
  }
  const agreeOn = test.repetitions.stop_early?.agree_on;
  if (agreeOn && !FACTS.includes(agreeOn) && !hasDomain(agreeOn)) add('reserved_name', `stop_early ${agreeOn}`);
  for (const s of test.starts) {
    const sources = [s.empty === true, /^([0-9a-f]{40}|[0-9a-f]{64})$/.test(s.git?.commit ?? ''), /^[0-9a-f]{64}$/.test(s.archive?.sha256 ?? '')];
    if (sources.filter(Boolean).length !== 1 || [s.empty, s.git, s.archive].filter(Boolean).length !== 1) add('start_not_pinned', `start ${s.id}`);
  }
}

const VERSIONED = ['documentation', 'package', 'service', 'agent_tool'];
const hasDomain = (name) => /^[a-z0-9-]+(\.[a-z0-9-]+)+\/.+/i.test(name);

function checkReport(report, add, errors) {
  const { test } = report;
  const products = productsOf(report);
  unique(products.map((p) => p.key), 'product key', add);
  unique(products.map((p) => p.id.toLowerCase()), 'product id', add);
  const repetitions = report.repetitions ?? [], facts = report.facts ?? [];
  unique(repetitions.map((r) => r.id), 'repetition', add);
  unique(repetitions.flatMap((r) => r.attempts.map((a) => a.id)), 'attempt', add);
  unique(facts.map((f) => f.id), 'fact', add);
  unique((report.evidence ?? []).map((e) => e.id), 'evidence', add);
  unique((report.metrics ?? []).map((m) => `${m.id}@${m.version}`), 'metric', add);
  for (const m of report.metrics ?? []) unique((m.parts ?? []).map((p) => p.name), `metric ${m.id} part`, add);
  const keyed = (x, ...names) => canonical([...names.map((name) => x[name] ?? null), x.factors ?? {}]);
  unique(report.results.map((r) => keyed({ ...r, origin: originOf(r) }, 'metric', 'product', 'origin')), 'result', add);
  for (const r of report.results) unique(r.scenarios.map((s) => keyed(s, 'request', 'start', 'agent', 'part')), `result ${r.metric} scenario`, add);

  const versions = report.versions ?? [];
  unique(versions.map((x) => `${x.product} ${x.of}`), 'version', add);

  for (const r of repetitions) {
    const counted = r.attempts.filter((a) => a.counted).length;
    if (counted > 1 || (r.status === 'completed' && counted !== 1)) add('counted_attempts', r.id);
  }
  const need = (ok, what) => { if (!ok) add('missing_reference', what); };
  const inTest = (list, id) => test[list].some((x) => x.id === id);
  const scenarioRefs = (x, where) => {
    need(inTest('requests', x.request), `${where} request ${x.request}`);
    need(inTest('starts', x.start), `${where} start ${x.start}`);
    need(inTest('agents', x.agent), `${where} agent ${x.agent}`);
  };
  const armRef = (factors, where) => {
    const declared = test.factors ?? {};
    need(sameValue(Object.keys(factors ?? {}).sort(), Object.keys(declared).sort())
      && Object.entries(factors ?? {}).every(([k, v]) => declared[k].includes(v)), `${where} factors`);
  };
  const planned = (x, where) => need(!test.scenarios || test.scenarios.some((s) => covers(s, x)), `${where} is not one of the test's scenarios`);
  for (const r of repetitions) { scenarioRefs(r, r.id); armRef(r.factors, r.id); planned(r, r.id); }
  const ids = { repetition: new Map(repetitions.map((r) => [r.id, r])), fact: new Map(facts.map((f) => [f.id, f])), evidence: new Set((report.evidence ?? []).map((e) => e.id)), product: new Map(products.map((p) => [p.key, p])) };
  for (const x of versions) {
    need(ids.product.has(x.product), `version of ${x.product}`);
    if (!VERSIONED.includes(x.of) && !hasDomain(x.of)) add('reserved_name', `version of ${x.of}`);
  }
  for (const f of facts) {
    need(ids.repetition.has(f.repetition), `fact ${f.id} repetition ${f.repetition}`);
    need(ids.product.has(f.product), `fact ${f.id} product ${f.product}`);
    if (f.replaces) need(corrects(f, ids.fact), `fact ${f.id} replaces ${f.replaces}`);
    for (const e of f.evidence ?? []) need(ids.evidence.has(e), `fact ${f.id} evidence ${e}`);
    if (!FACTS.includes(f.fact) && !hasDomain(f.fact)) add('reserved_name', `fact ${f.fact}`);
    if (f.check) need((test.checks ?? []).some((c) => c.id === f.check), `fact ${f.id} check ${f.check}`);
    const repetition = ids.repetition.get(f.repetition), product = ids.product.get(f.product);
    if (!repetition || !product || (f.value === 'not_tested' && !f.check)) continue;
    const behind = CHECK_FACT[f.fact] ? checksFor(report, f.fact, product, repetition) : null;
    if (behind ? !behind.some((c) => !f.check || c.id === f.check) : f.check) add('check_not_in_test', `fact ${f.id}`);
  }

  const metrics = metricsOf(report);
  const checkCondition = (condition, where) => {
    for (const [name, want] of Object.entries(condition)) {
      if (name === 'any') want.forEach((c) => checkCondition(c, where));
      else if (name === 'no_other_product') checkCondition(want, where);
      else if (name === 'metric') need(computable(metricAt(metrics, want) ?? {}), `${where} metric ${want}`);
      else if (![...FACTS, ...DERIVED].includes(name) && !hasDomain(name)) add('reserved_name', `${where} ${name}`);
      else if ([want].flat().some((v) => !(name === 'request' ? REQUESTS : name === 'favoured' ? FAVOURED : name === 'in_use_at_start' ? VALUES.slice(0, 3) : VALUES).includes(v))) add('schema', `${where} ${name} has a value it cannot take`);
    }
  };
  for (const m of report.metrics ?? []) {
    if (!hasDomain(m.id)) add('reserved_name', `metric ${m.id}`);
    for (const rule of computable(m) ? rulesOf(m) : [])
      for (const c of [rule.population, rule.yes_when, rule.unknown_when].filter(Boolean)) checkCondition(c, `metric ${m.id}`);
    if (loops(m, metrics)) add('missing_reference', `metric ${m.id} refers to itself`);
  }
  if (report.results.some((r) => !metrics.has(r.metric))) add('missing_reference', 'a result names a metric the report does not define');
  for (const r of report.results) {
    need(ids.product.has(r.product), `result product ${r.product}`);
    armRef(r.factors, `result ${r.metric}`);
    for (const s of r.scenarios) { scenarioRefs(s, `result ${r.metric}`); planned({ ...s, factors: r.factors }, `result ${r.metric}`); }
    const metric = metrics.get(r.metric);
    if (metric) for (const s of r.scenarios) need(metric.parts ? metric.parts.some((p) => p.name === s.part) : s.part === undefined, `result ${r.metric} part ${s.part}`);
    if (metric && r.level !== 'counts') need(report.facts && computable(metric), `result ${r.metric} says ${r.level}`);
    if (r.level === 'evidence' && metrics.has(r.metric)) for (const f of uncited(report, metrics, r)) add('missing_reference', `result ${r.metric} says evidence and fact ${f.id} cites none`);
  }
  // What follows calculates, so it needs a report whose references resolve.
  if (!errors.length) checkResults(report, metrics, products, add);
}

/** Whether a fact replaces one about the same thing, with no way back to itself. */
function corrects(fact, facts) {
  const about = (f) => [f.repetition, f.product, f.fact, f.check ?? null];
  const old = facts.get(fact.replaces), seen = new Set([fact.id]);
  if (!old || !sameValue(about(old), about(fact))) return false;
  for (let f = old; f; f = facts.get(f.replaces)) {
    if (seen.has(f.id)) return false;
    seen.add(f.id);
  }
  return true;
}

function loops(metric, metrics, path = []) {
  if (path.includes(metric)) return true;
  return refersTo(metric).some((id) => metricAt(metrics, id) && loops(metricAt(metrics, id), metrics, [...path, metric]));
}

const originOf = (x) => x.origin ?? 'observed';
const sameArm = (a, b) => sameValue(a.factors ?? {}, b.factors ?? {});
const sameScenario = (a, b) => ['request', 'start', 'agent'].every((k) => a[k] === b[k]);

/** The yes and no facts a result rests on that cite no evidence. */
function uncited(report, metrics, result) {
  const products = productsOf(report).map((p) => p.key), used = new Set(), seen = new Set();
  // `about` is the products a condition is read for. A comparison is read for every other product of each.
  const read = (condition, about) => {
    for (const [name, want] of Object.entries(condition ?? {})) {
      if (name === 'any') want.forEach((c) => read(c, about));
      else if (name === 'no_other_product') read(want, products.filter((p) => about.some((q) => q !== p)));
      else if (name === 'metric') readMetric(want, about);
      else for (const p of about) used.add(`${p} ${name}`);
    }
  };
  const readMetric = (reference, about) => {
    const key = `${reference} ${about}`, metric = metricAt(metrics, reference);
    if (seen.has(key) || !metric) return;
    seen.add(key);
    for (const rule of rulesOf(metric)) for (const c of [rule.population, rule.yes_when, rule.unknown_when]) read(c, about);
  };
  readMetric(result.metric, [result.product]);
  const replaced = new Set((report.facts ?? []).map((f) => f.replaces));
  const counted = new Set((report.repetitions ?? []).filter((x) =>
    sameArm(x, result) && originOf(x) === originOf(result) && result.scenarios.some((s) => sameScenario(s, x))).map((x) => x.id));
  return (report.facts ?? []).filter((f) => ['yes', 'no'].includes(f.value) && !replaced.has(f.id) && counted.has(f.repetition)
    && used.has(`${f.product} ${f.fact}`) && !f.evidence?.length);
}

function checkResults(report, metrics, products, add) {
  const s = scorer(report);
  const recomputed = report.facts ? s.results() : [];
  for (const r of report.results) {
    const metric = metrics.get(r.metric);
    const product = products.find((p) => p.key === r.product);
    const where = `${r.metric} for ${r.product}`;
    const simulated = originOf(r) === 'observed' && r.scenarios.some((sc) => {
      const own = (report.repetitions ?? []).filter((x) => sameArm(x, r) && sameScenario(x, sc));
      return own.length && own.every((x) => x.origin === 'simulated');
    });
    if (simulated) add('simulated_as_observed', where);
    if (!computable(metric)) continue;
    const rules = rulesOf(metric);
    const outsiders = r.scenarios.filter((sc) => {
      const scenario = { ...sc, factors: r.factors };
      const highest = sc.yes + sc.no ? 2 : sc.unknown ? 1 : 0;
      const at = metric.parts ? rules.findIndex((rule) => rule.name === sc.part) : 0;
      const [, reach] = s.bounds(rules[at].population, scenario, product);
      // A part counts nothing where the test alone gives the repetition to an earlier one.
      return highest > reach || (highest > 0 && rules.slice(0, at).some((rule) => s.bounds(rule.population, scenario, product)[0] > 0));
    });
    for (const sc of outsiders) add('wrong_population', `${where}, request ${sc.request}`);
    if (simulated || outsiders.length) continue;
    const expected = rates(metric, r.scenarios);
    if (expected.rate !== r.rate || (r.parts && !sameValue(expected.parts, r.parts))) add('counts_inconsistent', `${where} rate`);
    if (!report.facts) continue;
    const mine = recomputed.find((x) => x.metric === r.metric && x.product === r.product && sameArm(x, r) && originOf(x) === originOf(r));
    const order = (list) => list.map(({ request, start, agent, part, yes, no, unknown, ineligible, not_started }) => JSON.stringify([request, start, agent, part ?? null, yes, no, unknown, ineligible, not_started])).sort();
    if (!mine || !sameValue(order(mine.scenarios), order(r.scenarios))) add('counts_inconsistent', `${where} counts`);
  }
}
