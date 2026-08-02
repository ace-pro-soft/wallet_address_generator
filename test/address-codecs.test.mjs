import test from 'node:test';
import assert from 'node:assert/strict';
import { base58Check, toXdcAddress } from '../src/address-codecs.mjs';

test('base58Check matches the standard private-key-1 Bitcoin P2PKH payload vector', () => {
  const payload = Buffer.from('00751e76e8199196d454941c45d1b3a323f1433bd6', 'hex');
  assert.equal(base58Check(payload), '1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH');
});

test('XDC representation preserves EVM account bytes', () => {
  assert.equal(
    toXdcAddress('0xD8ffc75B7Ae84CF01fca36dd8C66898a59ac6F82'),
    'xdcd8ffc75b7ae84cf01fca36dd8c66898a59ac6f82'
  );
});

test('XDC conversion rejects malformed EVM addresses', () => {
  assert.throws(() => toXdcAddress('0x1234'), /20-byte/);
});
