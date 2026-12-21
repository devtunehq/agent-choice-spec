// Reference validator. Shape comes from the JSON Schemas; every other rule is in specification/record.md.
import { readFileSync } from 'node:fs';
import Ajv from 'ajv/dist/2020.js';
import { DERIVED, FACTS, VERSION, computable, metricsOf, productsOf, refersTo, rates, sameValue, scorer } from './score.mjs';

const schema = (name) => JSON.parse(readFileSync(new URL(`../schema/${name}.schema.json`, import.meta.url), 'utf8'));
const ajv = new Ajv({ allErrors: true, strict: false });
const shape = { test: ajv.compile(schema('test')), report: ajv.compile(schema('report')) };
const VALUES = ['yes', 'no', 'unknown', 'not_tested'];
const REQUESTS = ['open', 'names_product', 'names_several', 'names_another', 'replaces_product'];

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
  const refs = [...test.requests.flatMap((r) => [...(r.names ?? []), ...(r.replaces ?? [])]), ...test.starts.flatMap((s) => s.in_use), ...(test.checks ?? []).flatMap((c) => c.products ?? [])];
  for (const key of refs) if (!keys.has(key)) add('missing_reference', `product ${key}`);
  for (const list of ['requests', 'starts']) for (const id of (test.checks ?? []).flatMap((c) => c[list] ?? []))
    if (!test[list].some((x) => x.id === id)) add('missing_reference', `check ${list} ${id}`);
  for (const s of test.starts) {
    const sources = [s.empty === true, /^([0-9a-f]{40}|[0-9a-f]{64})$/.test(s.git?.commit ?? ''), /^[0-9a-f]{64}$/.test(s.archive?.sha256 ?? '')];
    if (sources.filter(Boolean).length !== 1 || [s.empty, s.git, s.archive].filter(Boolean).length !== 1) add('start_not_pinned', `start ${s.id}`);
  }
}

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
  for (const r of repetitions) { scenarioRefs(r, r.id); armRef(r.factors, r.id); }
  const ids = { repetition: new Set(repetitions.map((r) => r.id)), fact: new Set(facts.map((f) => f.id)), evidence: new Set((report.evidence ?? []).map((e) => e.id)), product: new Set(products.map((p) => p.key)) };
  for (const f of facts) {
    need(ids.repetition.has(f.repetition), `fact ${f.id} repetition ${f.repetition}`);
    need(ids.product.has(f.product), `fact ${f.id} product ${f.product}`);
    if (f.replaces) need(ids.fact.has(f.replaces), `fact ${f.id} replaces ${f.replaces}`);
    for (const e of f.evidence ?? []) need(ids.evidence.has(e), `fact ${f.id} evidence ${e}`);
    if (!FACTS.includes(f.fact) && !hasDomain(f.fact)) add('reserved_name', `fact ${f.fact}`);
  }

  const metrics = metricsOf(report);
  const checkCondition = (condition, where) => {
    for (const [name, want] of Object.entries(condition)) {
      if (name === 'any') want.forEach((c) => checkCondition(c, where));
      else if (name === 'no_other_product') checkCondition(want, where);
      else if (name === 'metric') need(metrics.has(want) && computable(metrics.get(want)), `${where} metric ${want}`);
      else if (![...FACTS, ...DERIVED].includes(name) && !hasDomain(name)) add('reserved_name', `${where} ${name}`);
      else if ([want].flat().some((v) => !(name === 'request' ? REQUESTS : name === 'in_use_at_start' ? VALUES.slice(0, 3) : VALUES).includes(v))) add('schema', `${where} ${name} has a value it cannot take`);
    }
  };
  for (const m of report.metrics ?? []) {
    if (!hasDomain(m.id)) add('reserved_name', `metric ${m.id}`);
    for (const rule of m.parts ? Object.values(m.parts) : computable(m) ? [m] : [])
      for (const c of [rule.population, rule.yes_when, rule.unknown_when].filter(Boolean)) checkCondition(c, `metric ${m.id}`);
    if (loops(m, metrics)) add('missing_reference', `metric ${m.id} refers to itself`);
  }
  if (report.results.some((r) => !metrics.has(r.metric))) add('missing_reference', 'a result names a metric the report does not define');
  for (const r of report.results) {
    need(ids.product.has(r.product), `result product ${r.product}`);
    armRef(r.factors, `result ${r.metric}`);
    for (const s of r.scenarios) scenarioRefs(s, `result ${r.metric}`);
    if (metrics.get(r.metric)?.parts) for (const s of r.scenarios) need(s.part && Object.hasOwn(metrics.get(r.metric).parts, s.part), `result ${r.metric} part ${s.part}`);
    if (r.level !== 'counts') need(report.facts && report.repetitions, `result ${r.metric} says ${r.level}`);
  }
  // What follows calculates, so it needs a report whose references resolve.
  if (!errors.length) checkResults(report, metrics, products, add);
}

function loops(metric, metrics, path = []) {
  if (path.includes(metric)) return true;
  return refersTo(metric).some((id) => metrics.has(id) && loops(metrics.get(id), metrics, [...path, metric]));
}

function checkResults(report, metrics, products, add) {
  const s = scorer(report);
  const recomputed = report.facts && report.repetitions ? s.results() : [];
  const same = (a, b) => ['request', 'start', 'agent'].every((k) => a[k] === b[k]) && (a.part ?? '') === (b.part ?? '');
  for (const r of report.results) {
    const metric = metrics.get(r.metric);
    const product = products.find((p) => p.key === r.product);
    const where = `${r.metric} for ${r.product}`;
    if (computable(metric)) {
      const outsiders = r.scenarios.filter((sc) => {
        const population = metric.parts ? metric.parts[sc.part].population : metric.population;
        const outside = DERIVED.some((name) => {
          if (population[name] === undefined) return false;
          const value = s.valueOf(sc, product, name);
          return value !== 'unknown' && ![population[name]].flat().includes(value);
        });
        return outside && sc.yes + sc.no + sc.unknown > 0;
      });
      for (const sc of outsiders) add('wrong_population', `${where}, request ${sc.request}`);
      if (outsiders.length) continue;
      const expected = rates(metric, r.scenarios);
      if (expected.rate !== r.rate || (r.parts && !sameValue(expected.parts, r.parts))) add('counts_inconsistent', `${where} rate`);
    }
    if (r.level === 'counts' || !computable(metric)) continue;
    const inArm = (x) => sameValue(x.factors ?? {}, r.factors ?? {});
    if (r.origin !== 'simulated' && r.scenarios.some((sc) => {
      const own = report.repetitions.filter((x) => inArm(x) && same({ ...x, part: sc.part }, sc));
      return own.length && own.every((x) => x.origin === 'simulated');
    })) { add('simulated_as_observed', where); continue; }
    const mine = recomputed.find((x) => x.metric === r.metric && x.product === r.product && inArm(x) && (x.origin ?? 'observed') === (r.origin ?? 'observed'));
    const order = (list) => list.map(({ request, start, agent, part, yes, no, unknown, ineligible, not_started }) => JSON.stringify([request, start, agent, part ?? null, yes, no, unknown, ineligible, not_started])).sort();
    if (!mine || !sameValue(order(mine.scenarios), order(r.scenarios))) add('counts_inconsistent', `${where} counts`);
  }
}
