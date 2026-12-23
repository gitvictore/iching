// Starts the site: asks for the password, then shows the casting page, or the reading named in the address, such as #/39.5
import { bare, show, esc } from './app.js';
import { showCast } from './cast.js';
import { buildReading } from './reading.js';
import { makeKey, openVault, remembered, remember, forget } from './vault.js';

const $ = (s) => document.querySelector(s);
const get = async (path, opts) => { const r = await fetch(path, opts); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r; };
const t = await (await get('i18n/en.json')).json();
const form = $('#lock form'), field = $('#password'), note = $('#lock-note'), button = $('#lock button');
let vault, asked = null;                                // the question of the cast just made: never in the address

$('#lock h1').textContent = t.site;
$('#lock label[for=password]').textContent = t.lock.password;
$('#lock .remember span').textContent = t.lock.remember;
$('#forget').textContent = t.lock.forget;
button.textContent = t.lock.open;

async function unlock(key) {
  const load = async (name) => new Uint8Array(await (await get(`data/${name}.bin?v=${lock.version}`)).arrayBuffer());
  vault = await openVault(key, load);                   // throws OperationError when the key is wrong
  document.documentElement.classList.remove('locked');
  await route();
}

async function route() {
  if (!vault) return;
  const cast = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  if (!cast) { castPage(); return; }
  try {
    const reading = await buildReading(cast, vault.read);
    show(reading, t, vault.index.definitions, { draft: vault.index.draft, question: asked && asked.cast === reading.cast ? asked.question : '' });
    document.documentElement.classList.remove('casting'); $('#cast').hidden = true;
    document.title = `${reading.cast} · ${t.site}`;
    scrollTo({ top: 0, behavior: 'instant' });
  } catch (e) {
    console.error(e);
    $('#toast').textContent = e instanceof TypeError || /\.bin/.test(e.message) ? t.lock.offline : t.lock.badLink;
  }
}
function castPage() {
  document.documentElement.classList.add('casting');
  $('#cast').hidden = false; $('header b').innerHTML = `<a href="#/">${esc(t.site)}</a>`;
  document.title = t.site;
  bare(t);
  showCast($('#cast'), t, vault.index.titles, (to, question) => { asked = { cast: to, question }; if (location.hash === `#/${to}`) route(); else location.hash = `#/${to}`; });
  scrollTo({ top: 0, behavior: 'instant' });
}
addEventListener('hashchange', route);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (button.disabled || !field.value.trim()) return;
  button.disabled = true; note.textContent = t.lock.opening;
  try {
    lock ??= await readLock();
    const key = await makeKey(field.value, Uint8Array.from(atob(lock.salt), (c) => c.charCodeAt(0)), lock.iterations);
    await unlock(key);
    if ($('#remember').checked) await remember(key);
    field.value = ''; note.textContent = '';
  } catch (err) {
    const wrong = err.name === 'OperationError';
    note.textContent = wrong ? t.lock.wrong : t.lock.offline;
    if (wrong) field.select();
  }
  button.disabled = false;
});
$('#forget').addEventListener('click', async () => { await forget(); location.reload(); });

const readLock = async () => (await get('lock.json', { cache: 'no-cache' })).json();
let lock = await readLock().catch(() => null);
const key = lock && await remembered();
if (key) {
  try { await unlock(key); } catch (err) {
    if (err.name === 'OperationError') await forget();  // the password has changed
    else note.textContent = t.lock.offline;
  }
}
document.documentElement.classList.add('ready');
if (!vault && matchMedia('(hover: hover)').matches) field.focus();
