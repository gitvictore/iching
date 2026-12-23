// The password page's code: the site key made from the password, sealed so that only the site builder can open it.
import { normal } from './vault.js?v=my045e4e';
export const ROUNDS = 1000000;
const START = 'iching1.', enc = new TextEncoder();
const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const EC = { name: 'ECDH', namedCurve: 'P-256' };
const aes = (priv, pub, use) => crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, priv, { name: 'AES-GCM', length: 256 }, false, [use]);

export async function makeCode(password, publicKey) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const base = await crypto.subtle.importKey('raw', enc.encode(normal(password)), 'PBKDF2', false, ['deriveBits']);
  const key = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, base, 256));
  const mine = await crypto.subtle.generateKey(EC, false, ['deriveKey']), pub = new Uint8Array(await crypto.subtle.exportKey('raw', mine.publicKey));
  const theirs = await crypto.subtle.importKey('raw', bytes(publicKey), EC, false, []);
  const plain = new Uint8Array(48); plain.set(salt); plain.set(key, 16);
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(START) }, await aes(mine.privateKey, theirs, 'encrypt'), plain));
  const all = new Uint8Array(77 + box.length); all.set(pub); all.set(iv, 65); all.set(box, 77);
  return START + b64(all);
}
export async function openCode(code, privateKey) {
  const text = (code.replace(/\s+/g, '').match(/iching1\.([\w-]+)/) || [])[1];
  if (!text) throw new Error('this is not a code from the password page');
  const all = bytes(text), priv = await crypto.subtle.importKey('jwk', privateKey, EC, false, ['deriveKey']);
  const pub = await crypto.subtle.importKey('raw', all.slice(0, 65), EC, false, []);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(65, 77), additionalData: enc.encode(START) }, await aes(priv, pub, 'decrypt'), all.slice(77)));
  return { iterations: ROUNDS, salt: Buffer.from(plain.slice(0, 16)).toString('base64'), key: Buffer.from(plain.slice(16)).toString('base64') };
}
