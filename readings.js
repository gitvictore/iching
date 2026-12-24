// Past readings: kept in this browser only, newest first, as { id, at, cast, question }. Nothing here is ever sent anywhere.
import { esc, hexagram, showPage } from './app.js?v=my1k2dv4';
import { tidyCast } from './cast.js?v=my1k2dv4';
import { valuesOf } from './reading.js?v=my1k2dv4';

const KEY = 'readings';
let memory = [], stuck = false;                          // stuck: the browser refuses to store anything, so the list lives in memory
const tidy = (r) => {
  const cast = tidyCast(String(r?.cast ?? '')), at = new Date(r?.at);
  return cast && !Number.isNaN(+at) ? { id: String(r.id || crypto.randomUUID()).slice(0, 64), at: at.toISOString(), cast, question: String(r.question ?? '').slice(0, 500) } : null;
};
const load = () => {
  if (stuck) return memory;
  try { memory = JSON.parse(localStorage.getItem(KEY) || '[]').map(tidy).filter(Boolean); } catch { /* keep what is in memory */ }
  return memory;
};
// true when the browser stored the list
const store = (list) => {
  memory = list.sort((a, b) => b.at.localeCompare(a.at));
  try { localStorage.setItem(KEY, JSON.stringify(memory)); stuck = false; } catch { stuck = true; }
  return !stuck;
};
export function add(cast, question) {
  const one = { id: crypto.randomUUID(), at: new Date().toISOString(), cast, question };
  store([one, ...load()]);
  navigator.storage?.persist?.().catch(() => {});        // asks the browser not to clear it
  return one.id;
}
export const find = (id) => load().find((r) => r.id === id) || null;
export const when = (r) => new Date(r.at).toLocaleString(document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' });

const same = (r) => `${r.at}|${r.cast}|${r.question}`;
// Adds the readings of a backup file to the ones here. Throws when the file isn't a backup.
export function merge(text) {
  const file = JSON.parse(text);
  if (file?.app !== 'i-ching' || !Array.isArray(file.readings)) throw new Error('not a backup');
  const list = [...load()], ids = new Set(list.map((r) => r.id)), seen = new Set(list.map(same));
  let added = 0, had = 0;
  for (const r of file.readings.map(tidy).filter(Boolean)) {
    if (seen.has(same(r))) { had++; continue; }
    if (ids.has(r.id)) r.id = crypto.randomUUID();
    ids.add(r.id); seen.add(same(r)); list.push(r); added++;
  }
  return { added, had, kept: store(list) };
}
export const backup = () => JSON.stringify({ app: 'i-ching', version: 1, readings: load() }, null, 1);

// `titles` maps hexagram numbers to names; `open(id)` is called just before a reading's link is followed
export function showReadings(t, titles, open) {
  const r = t.readings, fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);
  showPage({ html: `<h1 class="note" tabindex="-1">${esc(r.title)}</h1><p class="lead">${esc(r.lead)}</p><ul class="past"></ul><p class="none"></p>
<div class="news"><p role="status"></p><button type="button" id="undo" hidden>${esc(r.undo)}</button></div>
<section class="keep"><h2 class="d1">${esc(r.backup)}</h2><p>${esc(r.backupNote)}</p><div class="row"><button type="button" id="export">${esc(r.export)}</button><button type="button" id="import">${esc(r.import)}</button><input type="file" id="file" accept=".json,application/json" hidden></div></section>
<section class="wipe"><button type="button" id="all">${esc(r.deleteAll)}</button><div hidden><p>${esc(r.sure)}</p><div class="row"><button type="button" id="yes">${esc(r.deleteAll)}</button><button type="button" id="no">${esc(r.keep)}</button></div></div></section>` }, t);
  const $ = (s) => document.querySelector(`#main ${s}`), list = $('.past'), news = $('.news p'), undo = $('#undo'), ask = $('.wipe div');
  let gone = [];
  const say = (text, back = []) => { news.textContent = text; gone = back; undo.hidden = !back.length; };
  const draw = () => {
    const all = load();
    list.innerHTML = all.map((x) => {
      const [n, ...moving] = x.cast.split('.').map(Number), values = valuesOf(n).map((v, i) => (moving.includes(i + 1) ? (v === 7 ? 9 : 6) : v));
      const name = `${x.cast} ${titles[n] || ''}`;
      return `<li><a href="#/${x.cast}" data-id="${esc(x.id)}">${hexagram(values, null, '', true).replace(' role="img" aria-label=""', ' aria-hidden="true"')}<span><b>${esc(name)}</b>${x.question ? `<span class="q">${esc(x.question)}</span>` : ''}<small>${esc(when(x))}</small></span></a><button type="button" data-id="${esc(x.id)}" aria-label="${esc(fill(r.delete, { name }))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 12.500h9.400L17.500 7M10.300 11v5M13.700 11v5"/></svg></button></li>`;
    }).join('');
    $('.none').textContent = all.length ? '' : r.none;
    $('#export').disabled = !all.length; $('.wipe').hidden = !all.length;
    ask.hidden = true; $('#all').hidden = false;
  };
  list.onclick = (e) => {
    const link = e.target.closest('a'), del = e.target.closest('button');
    if (link) open(link.dataset.id);
    if (!del) return;
    const at = [...list.children].indexOf(del.parentElement), one = find(del.dataset.id);
    store(load().filter((x) => x.id !== del.dataset.id));
    draw(); say(r.deleted, one ? [one] : []);
    (list.children[Math.min(at, list.children.length - 1)]?.querySelector('button') || undo).focus({ preventScroll: true });
  };
  undo.onclick = () => { store([...load(), ...gone]); draw(); say(r.restored); $('h1').focus({ preventScroll: true }); };
  $('#all').onclick = () => { ask.hidden = false; $('#all').hidden = true; $('#no').focus(); };
  $('#no').onclick = () => { ask.hidden = true; $('#all').hidden = false; $('#all').focus(); };
  $('#yes').onclick = () => { const all = [...load()]; store([]); draw(); say(r.deletedAll, all); undo.focus(); };
  $('#export').onclick = () => {
    const url = URL.createObjectURL(new Blob([backup()], { type: 'application/json' })), a = document.createElement('a'), d = new Date();
    a.href = url; a.download = `i-ching-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  $('#import').onclick = () => $('#file').click();
  $('#file').onchange = async (e) => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try { const { added, had, kept } = merge(await file.text()); draw(); say(fill(r.imported, { added, had }) + (kept ? '' : ` ${r.unsaved}`)); } catch { say(r.badFile); }
  };
  draw();
  if (stuck) say(r.unsaved);
  return { title: r.title };
}
