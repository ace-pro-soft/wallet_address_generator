import fs from 'node:fs';
import path from 'node:path';

export function validateWalletDocument(document) {
  if (!document || typeof document !== 'object' || Array.isArray(document)) {
    throw new Error('Wallet JSON must contain one top-level object.');
  }

  for (const [groupName, group] of Object.entries(document)) {
    if (!group || typeof group !== 'object' || Array.isArray(group)) {
      throw new Error(`Group "${groupName}" must be an object.`);
    }
    if (!Array.isArray(group.chains) || !group.chains.every((item) => typeof item === 'string')) {
      throw new Error(`Group "${groupName}" must contain a string array named "chains".`);
    }
    if (!Array.isArray(group.wallets) || !group.wallets.every((item) => typeof item === 'string')) {
      throw new Error(`Group "${groupName}" must contain a string array named "wallets".`);
    }
  }

  return document;
}

export function appendWalletAddress(document, groupName, address, options = {}) {
  const group = document[groupName];
  if (!group) return { status: 'missing-group' };
  if (!address || typeof address !== 'string') return { status: 'empty-address' };

  const trimmed = address.trim();
  if (!trimmed) return { status: 'empty-address' };

  const normalize = options.caseInsensitive
    ? (value) => value.toLowerCase()
    : (value) => value;
  const wanted = normalize(trimmed);
  const exists = group.wallets.some((value) => normalize(value.trim()) === wanted);

  if (exists) return { status: 'duplicate' };
  group.wallets.push(trimmed);
  return { status: 'added' };
}

export function readWalletDocument(filePath) {
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      throw new Error(`Wallet JSON file does not exist: ${filePath}`);
    }
    throw error;
  }

  try {
    return validateWalletDocument(JSON.parse(text));
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Wallet JSON is invalid: ${error.message}`);
    }
    throw error;
  }
}

export function writeWalletDocumentAtomic(filePath, document) {
  const directory = path.dirname(filePath);
  const baseName = path.basename(filePath);
  const tempPath = path.join(directory, `.${baseName}.${process.pid}.${Date.now()}.tmp`);
  const serialized = `${JSON.stringify(document, null, 2)}\n`;

  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  try {
    fs.writeFileSync(tempPath, serialized, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    fs.renameSync(tempPath, filePath);
    try { fs.chmodSync(filePath, 0o600); } catch { /* Windows may ignore POSIX modes. */ }
  } catch (error) {
    try { fs.rmSync(tempPath, { force: true }); } catch { /* best effort */ }
    throw error;
  }
}
