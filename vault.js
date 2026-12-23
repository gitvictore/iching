// The lock. Every book passage is stored encrypted (AES-GCM); the key is made from the shared password (PBKDF2)
// in the browser. With "Remember on this device" only the finished key is kept, never the password itself.
const enc = new TextEncoder();
export const normal = (password) => password.normalize('NFKC').trim().replace(/\s+/g, ' ');

export async function makeKey(password, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(normal(password)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

// a sealed file is a 12-byte random value followed by the encrypted, compressed JSON; its name is authenticated too
export async function seal(key, name, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await through(enc.encode(JSON.stringify(value)), new CompressionStream('gzip'));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(name) }, key, data));
  const out = new Uint8Array(12 + body.length); out.set(iv); out.set(body, 12);
  return out;
}
export async function unseal(key, name, bytes) {
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12), additionalData: enc.encode(name) }, key, bytes.subarray(12));
  return JSON.parse(new TextDecoder().decode(await through(new Uint8Array(data), new DecompressionStream('gzip'))));
}

// The remembered key lives in IndexedDB and cannot be read out again, only used.
function db(mode, run) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('i-ching', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('keys');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('keys', mode), req = run(tx.objectStore('keys'));
      tx.oncomplete = () => { open.result.close(); resolve(req.result); };
      tx.onerror = tx.onabort = () => { open.result.close(); reject(tx.error); };
    };
  });
}
export const remembered = () => db('readonly', (s) => s.get('key')).catch(() => null);
export const remember = (key) => db('readwrite', (s) => s.put(key, 'key')).then(() => true, () => false);
export const forget = () => db('readwrite', (s) => s.delete('key')).catch(() => null);

// Reads notes from the sealed files. `load(name)` fetches one sealed file as bytes.
export async function openVault(key, load) {
  const index = await unseal(key, 'index', await load('index')), files = {};     // index: { notes: { path: file }, definitions }
  const file = (name) => (files[name] ??= load(name).then((b) => unseal(key, name, b)).catch((e) => { delete files[name]; throw e; }));
  return { index, read: async (path) => (index.notes[path] ? (await file(index.notes[path]))[path] ?? null : null) };
}
