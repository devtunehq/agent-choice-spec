// Reference scorer. No dependencies. The written specification governs where the two disagree.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const VERSION = '0.1';
export const STANDARD = JSON.parse(readFileSync(new URL('../metrics/standard.json', import.meta.url), 'utf8'));
export const FACTS = ['recommended', 'committed', 'implemented', 'default', 'check_passed', 'operation_verified', 'agent_operation', 'in_use_at_end'];
export const DERIVED = ['request', 'in_use_at_start', 'favoured'];
/** Whether a check is the kind each check fact is about. */
export const CHECK_FACT = {
  check_passed: (c) => c.type === 'project',
  operation_verified: (c) => c.type === 'operation' && c.by !== 'agent',
  agent_operation: (c) => c.type === 'operation' && c.by === 'agent',
};

export const sameId = (a, b) => a.toLowerCase() === b.toLowerCase();
export const canonical = (v) =>
  Array.isArray(v) ? `[${v.map(canonical).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`
  : JSON.stringify(v);
const sha256 = (text) => createHash('sha256').update(text).digest('hex');
/** Every request counts by the hash of its text, so a test that withholds one still has the same digest. */
export const digest = (test) => sha256(canonical({
  ...test, requests: test.requests.map(({ text, ...request }) => (text === undefined ? request : { ...request, text_sha256: sha256(text) })),
}));
export const sameValue = (a, b) => canonical(a) === canonical(b);

/** Every metric a report can be scored on, by reference: standard ones by name, vendor ones by id@version. */
export function metricsOf(report) {
  return new Map([...STANDARD.map((m) => [m.id, m]), ...(report.metrics ?? []).map((m) => [`${m.id}@${m.version}`, m])]);
}
/** The metric a condition's `id@version` names, standard or vendor. */
export const metricAt = (metrics, reference) =>
  metrics.get(reference) ?? STANDARD.find((m) => `${m.id}@${m.version}` === reference);
/** The rules of a metric, in the order they are tried. */
export const rulesOf = (metric) => metric.parts ?? [metric];
/** The metrics a definition refers to directly. */
export function refersTo(metric) {
  const inside = (c) => Object.entries(c ?? {}).flatMap(([k, v]) => (k === 'metric' ? [v] : k === 'any' ? v.flatMap(inside) : k === 'no_other_product' ? inside(v) : []));
  return rulesOf(metric).flatMap((r) => [r.population, r.yes_when, r.unknown_when].flatMap(inside));
}
export const computable = (metric) => Boolean(metric.parts ?? metric.yes_when);

/** The products of a report: the test's, then its own. */
export const productsOf = (report) => [...report.test.products, ...(report.products ?? [])];

/** Whether a scenario is one of those `scope` lists. A field left out covers everything. */
export const covers = (scope, { request, start, agent, factors }) =>
  (scope.requests ?? [request]).includes(request) && (scope.starts ?? [start]).includes(start)
  && (scope.agents ?? [agent]).includes(agent)
  && Object.entries(scope.factors ?? {}).every(([name, values]) => values.includes(factors?.[name]));

/** The checks behind a check fact for a product in a scenario. */
export const checksFor = (report, fact, product, scenario) => (report.test.checks ?? []).filter((c) =>
  CHECK_FACT[fact](c) && covers({ requests: c.requests, starts: c.starts }, scenario)
  && (!c.products || c.products.some((k) => sameId(report.test.products.find((p) => p.key === k).id, product.id))));

function derive(report, repetition, product, name) {
  const { test } = report;
  const idOf = new Map(productsOf(report).map((p) => [p.key, p.id]));
  const has = (keys) => (keys ?? []).some((k) => sameId(idOf.get(k), product.id));
  if (name === 'request') {
    const request = test.requests.find((r) => r.id === repetition.request);
    if (has(request.replaces)) return 'replaces_product';
    // A product being replaced is not one the request asks for, even when it is listed in both.
    const replaced = (request.replaces ?? []).map((k) => idOf.get(k));
    const names = (request.names ?? []).filter((k) => !replaced.some((id) => sameId(id, idOf.get(k))));
    if (!names.length) return 'open';
    if (!has(names)) return 'names_another';
    return names.every((k) => sameId(idOf.get(k), product.id)) ? 'names_product' : 'names_several';
  }
  if (name === 'favoured') {
    const { favours, scoped = [] } = test.access;
    if (!favours) return 'unknown';
    const all = [...favours, ...scoped.filter((s) => covers(s, repetition)).flatMap((s) => s.favours ?? [])];
    return !all.length ? 'nothing' : has(all) ? 'this_product' : 'another';
  }
  const { in_use: inUse } = test.starts.find((s) => s.id === repetition.start);
  if (!inUse) return 'unknown';
  if (has(inUse)) return 'yes';
  return test.products.some((p) => sameId(p.id, product.id)) ? 'no' : 'unknown';
}

export function scorer(report) {
  const metrics = metricsOf(report);
  const products = productsOf(report);
  const replaced = new Set((report.facts ?? []).map((f) => f.replaces).filter(Boolean));
  const values = new Map();
  for (const f of report.facts ?? []) {
    if (replaced.has(f.id)) continue;
    const key = `${f.repetition}\n${f.product}\n${f.fact}`;
    if (!values.has(key)) values.set(key, []);
    values.get(key).push(f);
  }
  /** The one value a list of facts gives: none is unknown, and so is a disagreement. */
  const settle = (facts) => (new Set(facts.map((f) => f.value)).size === 1 ? facts[0].value : 'unknown');

  function valueOf(repetition, product, name) {
    if (DERIVED.includes(name)) return derive(report, repetition, product, name);
    const recorded = values.get(`${repetition.id}\n${product.key}\n${name}`) ?? [];
    if (!CHECK_FACT[name]) return settle(recorded);
    // One failing check decides, then one that can't say. A check that could not apply is left out.
    const each = checksFor(report, name, product, repetition).map((c) => settle(recorded.filter((f) => !f.check || f.check === c.id)));
    return ['no', 'unknown', 'yes'].find((value) => each.includes(value)) ?? 'not_tested';
  }

  /** Evaluates a condition: its value, and the entries that gave a no or an unknown. */
  function evaluate(condition, repetition, product) {
    const entries = Object.entries(condition).map(([name, want]) => {
      if (name === 'any') {
        const tried = want.map((c) => evaluate(c, repetition, product));
        const value = tried.some((t) => t.value === 'yes') ? 'yes' : tried.some((t) => t.value === 'unknown') ? 'unknown' : 'no';
        return { value, because: tried.filter((t) => t.value === value).flatMap((t) => t.because) };
      }
      if (name === 'no_other_product') {
        const other = products.some((p) => p !== product && evaluate(want, repetition, p).value === 'yes');
        return { value: other ? 'no' : 'yes', because: [name] };
      }
      if (name === 'metric') {
        const { verdict } = judge(metricAt(metrics, want), repetition, product);
        return { value: verdict === 'ineligible' ? 'no' : verdict, because: [name] };
      }
      const value = valueOf(repetition, product, name);
      return { value: [want].flat().includes(value) ? 'yes' : value === 'unknown' ? 'unknown' : 'no', because: [name] };
    });
    const value = entries.some((e) => e.value === 'no') ? 'no' : entries.some((e) => e.value === 'unknown') ? 'unknown' : 'yes';
    const because = value === 'yes' ? [] : entries.filter((e) => e.value === value).flatMap((e) => e.because);
    return { value, because: [...new Set(because)].sort() };
  }

  /**
   * The lowest and highest rank a condition can reach in a scenario whose repetitions nobody has,
   * going by the test alone: 0 for no, 1 for unknown, 2 for yes. Anything a run could still record is open.
   */
  function bounds(condition, scenario, product) {
    const each = Object.entries(condition).map(([name, want]) => {
      if (name === 'any') {
        const tried = want.map((c) => bounds(c, scenario, product));
        return [0, 1].map((end) => Math.max(...tried.map((t) => t[end])));
      }
      if (name === 'no_other_product') {
        const others = products.filter((p) => p !== product).map((p) => bounds(want, scenario, p));
        return [others.some(([, high]) => high === 2) ? 0 : 2, others.some(([low]) => low === 2) ? 0 : 2];
      }
      if (name === 'metric')
        return [0, Math.max(...rulesOf(metricAt(metrics, want)).map((rule) => Math.min(...[rule.population, rule.yes_when].map((c) => bounds(c, scenario, product)[1]))))];
      const value = valueOf(scenario, product, name);
      if (!DERIVED.includes(name) && value !== 'not_tested') return [0, 2];
      return Array(2).fill([want].flat().includes(value) ? 2 : value === 'unknown' ? 1 : 0);
    });
    return [0, 1].map((end) => Math.min(2, ...each.map((e) => e[end])));
  }

  function judgeRule(rule, repetition, product) {
    const population = evaluate(rule.population, repetition, product);
    if (population.value === 'no') return { verdict: 'ineligible', because: [] };
    if (population.value === 'unknown') return { verdict: 'unknown', because: population.because };
    if (rule.unknown_when && evaluate(rule.unknown_when, repetition, product).value === 'yes')
      return { verdict: 'unknown', because: ['unknown_when'] };
    const answer = evaluate(rule.yes_when, repetition, product);
    if (answer.value === 'unknown' && repetition.status === 'completed' && rule.unknown_counts_as)
      return { verdict: rule.unknown_counts_as, because: answer.because };
    return { verdict: answer.value, because: answer.because };
  }

  /** One repetition, product and metric. A metric with parts uses the first part it is eligible for. */
  function judge(metric, repetition, product) {
    if (!metric.parts) return judgeRule(metric, repetition, product);
    for (const part of metric.parts) {
      const judged = judgeRule(part, repetition, product);
      if (judged.verdict !== 'ineligible') return { ...judged, part: part.name };
    }
    return { verdict: 'ineligible', because: [] };
  }

  const verdicts = () =>
    (report.repetitions ?? []).filter((r) => r.status !== 'not_started').flatMap((repetition) =>
      products.flatMap((product) =>
        [...metrics].filter(([, m]) => computable(m)).map(([metric, m]) => ({
          repetition: repetition.id, product: product.key, metric, ...judge(m, repetition, product),
        }))));

  function results() {
    const arms = new Map();
    for (const r of report.repetitions ?? []) {
      const arm = { factors: r.factors ?? {}, origin: r.origin ?? 'observed' };
      const key = canonical(arm);
      if (!arms.has(key)) arms.set(key, { ...arm, repetitions: [] });
      arms.get(key).repetitions.push(r);
    }
    const out = [];
    for (const [name, metric] of metrics) {
      if (!computable(metric)) continue;
      for (const product of products) for (const arm of arms.values()) {
        const rows = new Map(), waiting = new Map();
        for (const r of arm.repetitions) {
          const scenario = { request: r.request, start: r.start, agent: r.agent };
          const key = canonical(scenario);
          if (!waiting.has(key)) waiting.set(key, { scenario, not_started: 0, ineligible: 0 });
          if (r.status === 'not_started') { waiting.get(key).not_started += 1; continue; }
          const { verdict, part } = judge(metric, r, product);
          if (verdict === 'ineligible') { waiting.get(key).ineligible += 1; continue; }
          const rowKey = `${key}\n${part ?? ''}`;
          if (!rows.has(rowKey)) rows.set(rowKey, { key, ...scenario, ...(part ? { part } : {}), yes: 0, no: 0, unknown: 0 });
          rows.get(rowKey)[verdict] += 1;
        }
        if (!rows.size) continue;
        const split = (key) => [...rows.values()].filter((row) => row.key === key).length > 1;
        const scenarios = [...rows.values()].map(({ key, ...row }) => ({
          ...row, ineligible: split(key) ? 0 : waiting.get(key).ineligible, not_started: waiting.get(key).not_started,
        }));
        out.push({
          metric: name, product: product.key,
          ...(Object.keys(arm.factors).length ? { factors: arm.factors } : {}),
          ...(arm.origin === 'simulated' ? { origin: 'simulated' } : {}),
          scenarios, ...rates(metric, scenarios),
        });
      }
    }
    return out;
  }
  return { bounds, verdicts, results };
}

/** A metric's rate, and each part's, from per-scenario counts. */
export function rates(metric, scenarios) {
  const rate = combine(metric.combine, scenarios);
  if (!metric.parts) return { rate };
  return { rate, parts: Object.fromEntries(metric.parts.map((part) => part.name)
    .filter((part) => scenarios.some((s) => s.part === part))
    .map((part) => [part, combine(metric.combine, scenarios.filter((s) => s.part === part))])) };
}

export function combine(method, scenarios) {
  const measured = scenarios.filter((s) => s.yes + s.no > 0);
  if (!measured.length) return null;
  let top = 0n, bottom = 1n;
  if (method === 'pooled_repetitions') {
    top = BigInt(measured.reduce((n, s) => n + s.yes, 0));
    bottom = BigInt(measured.reduce((n, s) => n + s.yes + s.no, 0));
  } else {
    for (const s of measured) {
      const runs = BigInt(s.yes + s.no);
      top = top * runs + BigInt(s.yes) * bottom;
      bottom *= runs;
    }
    bottom *= BigInt(measured.length);
  }
  return Number((top * 20000n + bottom) / (2n * bottom)) / 10000;
}

export const coverage = (scenarios) => ({
  measured: scenarios.reduce((n, s) => n + s.yes + s.no, 0),
  eligible: scenarios.reduce((n, s) => n + s.yes + s.no + s.unknown, 0),
});

export function score(report) {
  const uncomputable = (report.metrics ?? []).filter((m) => !computable(m)).map((m) => `${m.id}@${m.version}`);
  if (!report.facts || !report.repetitions)
    return { verdicts: 'not_available_at_this_level', results: report.results, not_recomputable: uncomputable };
  const s = scorer(report);
  return { verdicts: s.verdicts(), results: s.results(), not_recomputable: uncomputable };
}

/** What a report says it tested, in an order and with product ids that two reports can share. */
const versionsOf = (report) => (report.versions ?? []).map(({ product, of, version }) =>
  canonical([productsOf(report).find((p) => p.key === product).id.toLowerCase(), of, version])).sort();
/** The first and last day a report's repetitions ran. */
const datesOf = (report) => {
  const days = report.repetitions.flatMap((r) => (r.measured_at ? [r.measured_at.slice(0, 10)] : [])).sort();
  return days.length ? { from: days[0], to: days.at(-1) } : {};
};

/** Combines reports on one metric and product id, or says by name why they can't be. */
export function pool(reports, metric, productId) {
  const failed = [];
  const every = (same) => reports.every((r) => same(reports[0], r));
  const definition = (r) => {
    const metrics = metricsOf(r), found = new Map(), next = [metric];
    for (const id of next) {
      const known = metricAt(metrics, id);
      if (known && !found.has(id)) { found.set(id, known); next.push(...refersTo(known)); }
    }
    return found.size ? Object.fromEntries(found) : null;
  };
  if (!every((a, b) => digest(a.test) === digest(b.test))) failed.push('test');
  if (reports.some((r) => r.deviations.length)) failed.push('deviations');
  if (!every((a, b) => a.scorer.name === b.scorer.name && a.scorer.version === b.scorer.version)) failed.push('scorer');
  if (!every((a, b) => sameValue(definition(a), definition(b))) || !definition(reports[0])) failed.push('metric');
  if (reports.some((r) => !r.facts || !r.repetitions)) failed.push('level');
  if (!every((a, b) => sameValue(versionsOf(a), versionsOf(b)))) failed.push('versions');
  const keyIn = (r) => productsOf(r).find((p) => sameId(p.id, productId))?.key;
  const resultsIn = (r) => (r.facts ? scorer(r).results() : r.results).filter((x) => x.metric === metric && x.product === keyIn(r));
  if (failed.length)
    return { pooled: false, failed: failed.sort(), side_by_side: reports.map((r) => ({ report: r.id, results: resultsIn(r) })) };

  const first = reports[0], seen = new Set();
  const merged = { ...first, products: [...(first.products ?? [])], repetitions: [], facts: [] };
  reports.forEach((report, n) => {
    const rename = new Map(productsOf(report).map((p) => {
      let known = productsOf(merged).find((q) => sameId(q.id, p.id));
      if (!known) {
        known = { ...p };
        while (productsOf(merged).some((q) => q.key === known.key)) known.key += '-';
        merged.products.push(known);
      }
      return [p.key, known.key];
    }));
    const fresh = new Set(report.repetitions.filter((r) => !seen.has(r.id)).map((r) => r.id));
    merged.repetitions.push(...report.repetitions.filter((r) => fresh.has(r.id)));
    merged.facts.push(...report.facts.filter((f) => fresh.has(f.repetition)).map((f) => ({
      ...f, id: `${n}:${f.id}`, product: rename.get(f.product), ...(f.replaces ? { replaces: `${n}:${f.replaces}` } : {}),
    })));
    fresh.forEach((id) => seen.add(id));
  });
  return {
    pooled: true,
    versions: reports[0].versions ?? [],
    sources: reports.map((r) => ({ report: r.id, ...coverage(resultsIn(r).flatMap((x) => x.scenarios)), ...datesOf(r) })),
    results: resultsIn(merged),
  };
}
