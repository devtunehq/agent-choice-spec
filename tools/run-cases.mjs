// Answers one case, or every case, the way an implementation under test does. Prints one JSON object per case.
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { pool, score } from './score.mjs';
import { validate } from './validate.mjs';

export function answer({ operation, inputs, metric, product }) {
  if (operation === 'validate') return { errors: [...new Set(validate(inputs[0]).map((e) => e.code))].sort() };
  if (operation === 'pool') return pool(inputs, metric, product);
  if (operation === 'rewrite') { const rewritten = JSON.parse(JSON.stringify(inputs[0])); return { rewritten, ...score(rewritten) }; }
  return score(inputs[0]);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = new URL('../conformance/cases/', import.meta.url);
  for (const file of readdirSync(dir).sort()) {
    const input = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    console.log(JSON.stringify({ id: input.id, ...answer(input) }));
  }
}
