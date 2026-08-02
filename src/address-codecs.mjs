import { createHash } from 'node:crypto';

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest();
}

export function hash160(bytes) {
  const first = sha256(bytes);
  try {
    return createHash('ripemd160').update(first).digest();
  } finally {
    first.fill(0);
  }
}

export function base58Encode(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError('base58Encode expects Uint8Array.');
  if (bytes.length === 0) return '';

  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);

  let encoded = '';
  while (value > 0n) {
    const remainder = Number(value % 58n);
    value /= 58n;
    encoded = BASE58_ALPHABET[remainder] + encoded;
  }

  let leadingZeroes = 0;
  while (leadingZeroes < bytes.length && bytes[leadingZeroes] === 0) leadingZeroes += 1;
  return '1'.repeat(leadingZeroes) + encoded;
}

export function base58Check(payload) {
  const first = sha256(payload);
  const second = sha256(first);
  const result = Buffer.concat([Buffer.from(payload), second.subarray(0, 4)]);
  try {
    return base58Encode(result);
  } finally {
    first.fill(0);
    second.fill(0);
    result.fill(0);
  }
}

export function p2pkhAddress(compressedPublicKey, versionByte) {
  if (!Number.isInteger(versionByte) || versionByte < 0 || versionByte > 255) {
    throw new RangeError('versionByte must be from 0 to 255.');
  }
  const digest = hash160(compressedPublicKey);
  const payload = Buffer.concat([Buffer.from([versionByte]), digest]);
  try {
    return base58Check(payload);
  } finally {
    digest.fill(0);
    payload.fill(0);
  }
}

export function toXdcAddress(evmAddress) {
  if (typeof evmAddress !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(evmAddress)) {
    throw new Error('A 20-byte 0x-prefixed EVM address is required for XDC conversion.');
  }
  return `xdc${evmAddress.slice(2).toLowerCase()}`;
}

export function extractAddress(value) {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (value && typeof value === 'object') {
    for (const key of ['address', 'accountAddress', 'accAddress']) {
      if (typeof value[key] === 'string' && value[key].trim()) return value[key].trim();
    }
  }
  throw new Error('The wallet SDK did not return a recognizable address.');
}
