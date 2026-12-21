// Compares answers (one JSON object per line, as run-cases.mjs prints) with conformance/expected.
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const byScenario = (a, b) => (JSON.stringify([a.request, a.start, a.agent, a.part]) < JSON.stringify([b.request, b.start, b.agent, b.part]) ? -1 : 1);
const COUNTS = ['request', 'start', 'agent', 'part', 'yes', 'no', 'unknown', 'ineligible', 'not_started'];
const tidy = (scenarios) => scenarios.map((s) => Object.fromEntries(COUNTS.filter((k) => s[k] !== undefined && s[k] !== null).map((k) => [k, s[k]]))).sort(byScenario);

/** Everything in `got` that differs from what a case expects. Extra verdicts and results are fine. */
export function differences(expected, got, input) {
  const out = [];
  const say = (what, want, have) => out.push({ what, want, have });
  if (!got) return [{ what: 'no answer' }];
  for (const key of ['errors', 'failed', 'pooled']) if (key in expected && !isDeepStrictEqual(expected[key], got[key])) say(key, expected[key], got[key]);
  if (expected.same_as_input && !isDeepStrictEqual(got.rewritten, input.inputs[0])) say('rewritten', 'the input unchanged', 'something else');
  if (typeof expected.verdicts === 'string') { if (got.verdicts !== expected.verdicts) say('verdicts', expected.verdicts, got.verdicts); }
  else for (const want of expected.verdicts ?? []) {
    const have = Array.isArray(got.verdicts) && got.verdicts.find((v) => v.repetition === want.repetition && v.product === want.product && v.metric === want.metric);
    const name = `${want.repetition} ${want.product} ${want.metric}`;
    if (have?.verdict !== want.verdict) say(name, want.verdict, have ? have.verdict : null);
    else if (want.because && !isDeepStrictEqual(want.because, have.because)) say(`${name} because`, want.because, have.because);
  }
  for (const want of expected.sources ?? []) if (!(got.sources ?? []).some((s) => ['report', 'measured', 'eligible'].every((k) => s[k] === want[k]))) say(`source ${want.report}`, want, got.sources);
  for (const want of expected.results ?? []) {
    const have = (got.results ?? []).find((r) => r.metric === want.metric && r.product === want.product && (r.origin ?? 'observed') === (want.origin ?? 'observed') && isDeepStrictEqual(r.factors ?? {}, want.factors ?? {}));
    const name = `${want.metric} for ${want.product}`;
    if (!have) { say(name, want, null); continue; }
    if (have.rate !== want.rate) say(`${name} rate`, want.rate, have.rate);
    if (!isDeepStrictEqual(tidy(have.scenarios), tidy(want.scenarios))) say(`${name} counts`, tidy(want.scenarios), tidy(have.scenarios));
    if (want.parts && !isDeepStrictEqual(have.parts, want.parts)) say(`${name} parts`, want.parts, have.parts);
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = new URL('../conformance/', import.meta.url);
  const read = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
  const answers = new Map(readFileSync(process.argv[2] ?? 0, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((a) => [a.id, a]));
  let failed = 0;
  const files = readdirSync(new URL('expected/', root)).sort();
  for (const file of files) {
    const found = differences(read(`expected/${file}`), answers.get(file.slice(0, -5)), read(`cases/${file}`));
    if (found.length) { failed += 1; console.log(file.slice(0, -5), JSON.stringify(found)); }
  }
  console.log(`${files.length - failed} of ${files.length} cases match`);
  process.exitCode = failed ? 1 : 0;
}
