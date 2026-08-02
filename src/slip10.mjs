import crypto from 'node:crypto';

const HARDENED_OFFSET = 0x80000000;

function hmacSha512(key, data) {
  return crypto.createHmac('sha512', key).update(data).digest();
}

function parseHardenedPath(path) {
  if (typeof path !== 'string' || !path.startsWith('m/')) {
    throw new TypeError('SLIP-10 path must begin with m/.');
  }

  return path
    .slice(2)
    .split('/')
    .filter(Boolean)
    .map((component) => {
      const match = component.match(/^(\d+)(?:'|h|H)$/);
      if (!match) {
        throw new Error(`SLIP-10 Ed25519 requires a hardened path component: ${component}`);
      }
      const index = Number(match[1]);
      if (!Number.isSafeInteger(index) || index < 0 || index >= HARDENED_OFFSET) {
        throw new RangeError(`Invalid hardened path index: ${component}`);
      }
      return index + HARDENED_OFFSET;
    });
}

/**
 * Minimal hardened-only SLIP-10 derivation. The optional masterKey label allows
 * chain variants such as NEM's ed25519-sha3 seed profile.
 */
export function deriveSlip10PrivateKey(seed, path, masterKey = 'ed25519 seed') {
  if (!(seed instanceof Uint8Array) || seed.length === 0) {
    throw new TypeError('A non-empty seed byte array is required.');
  }

  let digest = hmacSha512(Buffer.from(masterKey, 'utf8'), Buffer.from(seed));
  let privateKey = Buffer.from(digest.subarray(0, 32));
  let chainCode = Buffer.from(digest.subarray(32));
  digest.fill(0);

  try {
    for (const index of parseHardenedPath(path)) {
      const data = Buffer.allocUnsafe(37);
      data[0] = 0;
      privateKey.copy(data, 1);
      data.writeUInt32BE(index >>> 0, 33);

      digest = hmacSha512(chainCode, data);
      data.fill(0);
      privateKey.fill(0);
      chainCode.fill(0);
      privateKey = Buffer.from(digest.subarray(0, 32));
      chainCode = Buffer.from(digest.subarray(32));
      digest.fill(0);
    }

    return Buffer.from(privateKey);
  } finally {
    privateKey.fill(0);
    chainCode.fill(0);
    digest?.fill?.(0);
  }
}
