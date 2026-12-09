const webCrypto = globalThis.crypto;

function toBase64Url(bytes) {
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveKey(pin, salt) {
  const enc = new TextEncoder();
  const keyMat = await webCrypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return webCrypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 50000, hash: 'SHA-256' },
    keyMat,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptPrivatePayload(payload, pin) {
  const salt = webCrypto.getRandomValues(new Uint8Array(12));
  const iv = webCrypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pin, salt);
  const data = new TextEncoder().encode(JSON.stringify(payload));
  const cipher = new Uint8Array(await webCrypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data));
  const combined = new Uint8Array(salt.length + iv.length + cipher.length);
  combined.set(salt, 0);
  combined.set(iv, 12);
  combined.set(cipher, 24);
  return `ML1-${toBase64Url(combined)}`;
}

export async function decryptPrivatePayload(code, pin) {
  if (!code.startsWith('ML1-')) throw new Error('bad format');
  const bytes = fromBase64Url(code.slice(4));
  if (bytes.length < 28) throw new Error('too short');
  const salt = bytes.slice(0, 12);
  const iv = bytes.slice(12, 24);
  const cipher = bytes.slice(24);
  const key = await deriveKey(pin, salt);
  const plain = await webCrypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return JSON.parse(new TextDecoder().decode(plain));
}
