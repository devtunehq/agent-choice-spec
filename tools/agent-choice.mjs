#!/usr/bin/env node
// Offline command line for the reference tools. Reads files, prints to the terminal, sends nothing.
import { readFileSync } from 'node:fs';
import { coverage, pool, productsOf, score } from './score.mjs';
import { validate } from './validate.mjs';

const USAGE = `node tools/agent-choice.mjs validate <file>...
node tools/agent-choice.mjs score <report> [--json]
node tools/agent-choice.mjs pool <metric> <product id> <report> <report>...`;
const [command, ...args] = process.argv.slice(2);
const json = args.includes('--json');
const rest = args.filter((a) => a !== '--json');
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const percent = (rate) => (rate === null ? 'Unmeasured' : `${(rate * 100).toFixed(2)}%`);
const fail = (message) => { console.error(message); process.exit(1); };
const readValid = (file) => {
  const document = read(file), errors = validate(document);
  if (errors.length) fail(`${file} is not valid:\n${errors.map((e) => `  ${e.code}: ${e.message}`).join('\n')}`);
  return document;
};
/** A start with no address or a request with no text is valid, but nobody else can run the test. */
const notPortable = (test) => [
  ...test.starts.filter((s) => !s.empty && !(s.git ?? s.archive).url).map((s) => `start ${s.id} has no address another runner can fetch`),
  ...test.requests.filter((r) => r.text === undefined).map((r) => `request ${r.id} withholds its text`),
];
function table(results, names = {}) {
  for (const r of results) {
    const c = coverage(r.scenarios);
    const arm = Object.entries(r.factors ?? {}).map(([k, v]) => `${k}=${v}`).join(' ');
    console.log([r.metric.padEnd(28), (names[r.product] ?? r.product).padEnd(16), percent(r.rate).padEnd(11), `${c.measured} of ${c.eligible} measured`, arm, r.origin ?? ''].join('  ').trimEnd());
  }
}

if (command === 'validate' && rest.length) {
  let bad = 0;
  for (const file of rest) {
    const document = read(file), errors = validate(document);
    if (errors.length) bad += 1;
    console.log(`${file}: ${errors.length ? 'not valid' : 'valid'}`);
    for (const e of errors) console.log(`  ${e.code}: ${e.message}`);
    if (!errors.length) for (const s of notPortable(document.test ?? document)) console.log(`  not portable: ${s}`);
  }
  process.exitCode = bad ? 1 : 0;
} else if (command === 'score' && rest.length === 1) {
  const report = readValid(rest[0]), scored = score(report);
  if (json) console.log(JSON.stringify(scored, null, 2));
  else {
    table(scored.results, Object.fromEntries(productsOf(report).map((p) => [p.key, p.name])));
    for (const d of report.deviations) console.log(`What ran differs from the test in ${d.about}: ${d.reason}`);
    for (const m of scored.not_recomputable) console.log(`${m}: described in prose, not recomputable`);
  }
} else if (command === 'pool' && rest.length >= 4) {
  const [metric, product, ...files] = rest;
  const pooled = pool(files.map(readValid), metric, product);
  if (json) console.log(JSON.stringify(pooled, null, 2));
  else if (pooled.pooled) { table(pooled.results); for (const s of pooled.sources) console.log(`  ${s.report}: ${s.measured} of ${s.eligible} measured${s.from ? `, ${s.from} to ${s.to}` : ''}`); if (!pooled.versions.length) console.log('  No report says which version of a product or its documentation it tested.'); }
  else { console.log(`Not pooled. These differ: ${pooled.failed.join(', ')}`); for (const s of pooled.side_by_side) { console.log(s.report); table(s.results); } }
} else fail(USAGE);
