// Writes the conformance cases as JSON: inputs under conformance/cases, answers under conformance/expected.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { CASES, INVALID } from './cases.mjs';

const root = new URL('../conformance/', import.meta.url);
const json = (path, value) => writeFileSync(new URL(path, root), `${JSON.stringify(value, null, 2)}\n`);
for (const dir of ['cases', 'expected']) { rmSync(new URL(dir, root), { recursive: true, force: true }); mkdirSync(new URL(dir, root), { recursive: true }); }
const all = [...CASES.map((c) => ({ ...c, id: String(c.n).padStart(2, '0') })), ...INVALID.map((c) => ({ ...c, id: `v${String(c.n).padStart(2, '0')}` }))];
for (const { id, title, operation, metric, product, inputs, expected } of all) {
  json(`cases/${id}.json`, { id, title, operation, ...(metric ? { metric, product } : {}), inputs });
  json(`expected/${id}.json`, { id, ...expected });
}
console.log(`${all.length} cases`);
