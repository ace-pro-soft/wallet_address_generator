import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveSlip10PrivateKey } from '../src/slip10.mjs';

test('SLIP-10 derivation is deterministic and returns 32 bytes', () => {
  const seed = Buffer.from('000102030405060708090a0b0c0d0e0f', 'hex');
  const a = deriveSlip10PrivateKey(seed, "m/0'/1'/2'");
  const b = deriveSlip10PrivateKey(seed, "m/0'/1'/2'");
  assert.equal(a.length, 32);
  assert.deepEqual(a, b);
  a.fill(0);
  b.fill(0);
  seed.fill(0);
});

test('Ed25519 SLIP-10 rejects non-hardened path components', () => {
  const seed = Buffer.alloc(32, 7);
  assert.throws(() => deriveSlip10PrivateKey(seed, "m/44'/43'/0'/0/0"), /hardened/);
  seed.fill(0);
});
