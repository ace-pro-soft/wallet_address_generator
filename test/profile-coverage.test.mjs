import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { UNRESOLVED_GROUPS } from '../src/limitations.mjs';

test('the supplied JSON has 90 groups and the explicit unresolved set has 9 groups', () => {
  const document = JSON.parse(fs.readFileSync(new URL('../wallets.json', import.meta.url), 'utf8'));
  assert.equal(Object.keys(document).length, 90);
  assert.equal(Object.keys(UNRESOLVED_GROUPS).length, 9);
  for (const groupName of Object.keys(UNRESOLVED_GROUPS)) {
    assert.ok(document[groupName], `missing unresolved group ${groupName}`);
  }
});
