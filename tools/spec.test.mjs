import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { differences } from './compare.mjs';
import { answer } from './run-cases.mjs';
import { validate } from './validate.mjs';

const root = new URL('../conformance/', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
for (const file of readdirSync(new URL('cases/', root))) {
  const input = read(`cases/${file}`);
  test(`${input.id} ${input.title}`, () => {
    if (input.operation !== 'validate') for (const document of input.inputs) assert.deepEqual(validate(document), []);
    assert.deepEqual(differences(read(`expected/${file}`), answer(input), input), []);
  });
}
