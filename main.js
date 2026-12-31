// Starts the site: asks for the password, then shows the casting page, or the reading named in the address, such as #/39.5
import { bare, jump, show, esc } from './app.js?v=myby54hq';
import { browse } from './browse.js?v=myby54hq';
import { addresses } from './links.js?v=myby54hq';
import { links } from './md.js?v=myby54hq';
import { showCast } from './cast.js?v=myby54hq';
import { buildReading } from './reading.js?v=myby54hq';
import { add, find, showReadings, when } from './readings.js?v=myby54hq';
import { makeKey, openVault, remembered, remember, forget } from './vault.js?v=myby54hq';

const $ = (s) => document.querySelector(s);
const get = async (path, opts) => { const r = await fetch(path, opts); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r; };
const form = $('#lock form'), field = $('#password'), note = $('#lock-note'), button = $('#lock [type=submit]');
let turn = 0, back = null;                              // back: where the page was scrolled to when you left it
let t, vault, addressOf, opening = null;                   // the saved reading being opened: its question is never in the address

// The language: the one chosen here before, or else the device's own
const LANGS = { en: ['en', 'English'], pt: ['pt-BR', 'Português'] }, version = new URL(import.meta.url).search;
const chosen = () => { try { return localStorage.getItem('lang'); } catch { return null; } };
let lang = LANGS[chosen()] ? chosen() : navigator.language.toLowerCase().startsWith('pt') ? 'pt' : 'en';
async function speak(to) {
  t = await (await get(`i18n/${to}.json${version}`)).json(); lang = to;
  document.documentElement.lang = LANGS[lang][0];
  $('#lock h1').textContent = t.site;
  $('#lock label[for=password]').textContent = t.lock.password;
  $('#lock .remember span').textContent = t.lock.remember;
  $('#forget').textContent = t.lock.forget;
  button.textContent = t.lock.open; note.textContent = '';
  const other = Object.keys(LANGS).find((l) => l !== lang);
  for (const b of document.querySelectorAll('.lang')) {
    b.textContent = b.id === 'lang' ? other.toUpperCase() : LANGS[other][1];
    b.lang = LANGS[other][0]; b.setAttribute('aria-label', LANGS[other][1]);
    b.onclick = async () => {
      try { await speak(other); } catch { $('#toast').textContent = t.lock.offline; return; }
      try { localStorage.setItem('lang', other); } catch { /* private mode */ }
      save(); back = scrollY; await route();
    };
  }
}
await speak(lang);
const terms = () => vault.index.definitions.map((d) => ({ ...d, ...vault.index.translated[lang]?.[d.id] }));

async function unlock(key) {
  const load = async (name) => new Uint8Array(await (await get(`data/${name}.bin?v=${lock.version}`)).arrayBuffer());
  vault = await openVault(key, load);                   // throws OperationError when the key is wrong
  addressOf = links.to = addresses(vault.index);
  document.documentElement.classList.remove('locked');
  await route();
}

async function route() {
  if (!vault) return;
  const mine = ++turn, y = back, open = y === null ? null : history.state?.open; back = null;
  clearTimeout(saving);
  const top = () => {                                   // back where you were, with the same authors unfolded
    if (open) folds().forEach((d, i) => { d.open = open.includes(i); });
    scrollTo({ top: y ?? 0, behavior: 'instant' });
  };
  try {
    const cast = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    if (!cast) { castPage(); return; }
    if (/^[a-z]/.test(cast)) {
      const place = cast === 'readings' ? showReadings(t, vault.index.titles, (id) => { opening = id; }) : await browse(cast, vault, t, terms(), addressOf, () => mine === turn);
      if (!place) return;                               // another page was opened meanwhile
      document.documentElement.classList.remove('casting'); $('#cast').hidden = true; $('#toast').textContent = '';
      document.title = `${place.title} · ${t.site}`;
      if (place.id && y === null) jump(place.id, 'instant'); else top();
      return;
    }
    if (opening) { history.replaceState({ id: opening }, ''); opening = null; }      // so that reloading or going back still finds the question
    const reading = await buildReading(cast, vault.read);
    if (mine !== turn) return;
    const found = find(history.state?.id), saved = found?.cast === reading.cast ? found : null;
    show(reading, t, terms(), { draft: vault.index.draft, link: addressOf, whole: (n) => `#/hexagrams/${n}`, question: saved?.question, when: saved && when(saved) });
    document.documentElement.classList.remove('casting'); $('#cast').hidden = true;
    document.title = `${reading.cast} · ${t.site}`; $('#toast').textContent = '';
    top();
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
  showCast($('#cast'), t, vault.index.titles, (to, question) => {
    opening = add(to, question);
    if (location.hash === `#/${to}`) route(); else location.hash = `#/${to}`; });
  scrollTo({ top: 0, behavior: 'instant' });
}
addEventListener('hashchange', route);
// Going back returns to the same place on the page
history.scrollRestoration = 'manual';
let saving;
const folds = () => [...document.querySelectorAll('main details')];
const save = () => { clearTimeout(saving); try { history.replaceState({ ...history.state, y: scrollY, open: folds().flatMap((d, i) => (d.open ? [i] : [])) }, ''); } catch { /* Safari limits how often */ } };
addEventListener('popstate', (e) => { back = e.state?.y ?? null; clearTimeout(saving); });
addEventListener('scroll', () => { clearTimeout(saving); saving = setTimeout(save, 200); }, { passive: true });
addEventListener('click', (e) => { if (vault && e.target.closest('a[href^="#/"]')) save(); }, true);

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
