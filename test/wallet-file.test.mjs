import assert from 'node:assert/strict';
import test from 'node:test';
import { appendWalletAddress, validateWalletDocument } from '../src/wallet-file.mjs';

test('appends without deleting existing wallets', () => {
  const document = validateWalletDocument({
    bitcoin: { chains: ['bitcoin'], wallets: ['old-address'] }
  });

  const result = appendWalletAddress(document, 'bitcoin', 'new-address');
  assert.equal(result.status, 'added');
  assert.deepEqual(document.bitcoin.wallets, ['old-address', 'new-address']);
});

test('does not append an exact duplicate', () => {
  const document = {
    bitcoin: { chains: ['bitcoin'], wallets: ['same-address'] }
  };

  const result = appendWalletAddress(document, 'bitcoin', 'same-address');
  assert.equal(result.status, 'duplicate');
  assert.deepEqual(document.bitcoin.wallets, ['same-address']);
});

test('EVM duplicate comparison can be case-insensitive', () => {
  const document = {
    ethereum_virtual_machine: { chains: ['ethereum'], wallets: ['0xAbCd'] }
  };

  const result = appendWalletAddress(
    document,
    'ethereum_virtual_machine',
    '0xabcd',
    { caseInsensitive: true }
  );
  assert.equal(result.status, 'duplicate');
  assert.deepEqual(document.ethereum_virtual_machine.wallets, ['0xAbCd']);
});
