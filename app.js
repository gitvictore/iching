// Draws one reading. `reading` comes from buildReading(), `t` from i18n/<lang>.json, `defs` from i18n/definitions.<lang>.json.
import { render } from './md.js?v=myby54hq';

// Listeners belong to the reading on screen and go away when the next one is drawn.
let life = new AbortController();
const on = (el, type, fn, opts) => el.addEventListener(type, fn, { ...opts, signal: life.signal });

const $ = (s, el = document) => el.querySelector(s);
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

// `values` run from the bottom up: 6 to 9, or 0 for a line not cast yet
export function hexagram(values, star, label, room = false, also = null) {
  const marked = room || values.some((v) => v === 6 || v === 9) || star || also;
  let o = '';
  values.forEach((v, i) => {
    const y = (5 - i) * 21 + 4;
    o += !v ? `<rect class="bar empty" x="0.5" y="${y + 0.5}" width="131" height="12" rx="2.5"/>` : v === 7 || v === 9 ? `<rect class="bar" x="0" y="${y}" width="132" height="13" rx="2.5"/>`
      : `<rect class="bar" x="0" y="${y}" width="57" height="13" rx="2.5"/><rect class="bar" x="75" y="${y}" width="57" height="13" rx="2.5"/>`;
    if (v === 9) o += `<circle class="mark" cx="150" cy="${y + 6.5}" r="5.6"/>`;
    if (v === 6) o += `<path class="mark" d="M145 ${y + 1.5}l10 10m0-10l-10 10"/>`;
    if (star === i + 1) o += `<text class="hex-star" x="${v === 6 || v === 9 ? 163 : 142}" y="${y + 12.5}">★</text>`;
    if (also === i + 1) o += `<circle class="hex-also" cx="${v === 6 || v === 9 ? 171 : 150}" cy="${y + 6.5}" r="3.4"/>`;
  });
  return `<svg class="hexagram" viewBox="0 0 ${marked ? 182 : 132} 126" role="img" aria-label="${esc(label)}">${o}</svg>`;
}

// The header alone, for pages that aren't a reading
export function bare(t) {
  life.abort(); life = new AbortController();
  $('#tip').hidden = true;
  controls(t);
}

// A page that isn't a reading: `html` for the top and the text, and `toc` for the contents list
export function showPage({ hero = '', html, toc = [] }, t, defs = [], opts = {}) {
  bare(t);
  $('header b').innerHTML = `<a href="#/">${esc(t.site)}</a>`;
  $('.hero').innerHTML = hero; $('#main').innerHTML = html; $('#result').innerHTML = '';
  finish(toc, t, defs, opts);
}
function finish(toc, t, defs, opts) {
  authors(t);
  define(t, defs, opts);
  for (const s of document.querySelectorAll('main .star[aria-label="focus line"]')) s.setAttribute('aria-label', t.focusLine);
  for (const s of document.querySelectorAll('main .star[aria-label="read too"]')) s.setAttribute('aria-label', t.readToo);
  for (const a of document.querySelectorAll('#main a')) if (a.textContent === '→ DeKorne’s full note') a.textContent = t.fullNote;
  if (t.booksIn && $('.author,div.note,.terms,.chapters')) $('#main').insertAdjacentHTML('afterbegin', `<p class="in">${esc(t.booksIn)}</p>`);
  contents(toc, t);
  document.documentElement.classList.toggle('no-toc', !toc.length);
  document.documentElement.classList.toggle('no-marks', !$('main mark'));
  on(document, 'click', (e) => {                         // only in the preview, where the other pages don't exist
    if (!e.target.closest('a[data-note][href="#"]')) return;
    e.preventDefault();
    toast(t.later);
  });
}

// The focus note, such as "★ Only the fifth line is changing: focus on that."
export function focusNote({ focus, primary, result }, t) {
  const lead = focus.lead === 'result' ? result : primary, line = t.ordinals[focus.line - 1] || '';
  return (t.focus[focus.say] || '').replace(/\{(\w+)\}/g, (_, k) => ({ line, Line: line.charAt(0).toUpperCase() + line.slice(1), n: lead.n, title: lead.title })[k]);
}

// A hexagram's own line in the contents list; its authors sit under it
export const tocHexagram = (id, n, title) => ({ id, text: `${n} · ${title}`, depth: 0, hexagram: true });

// The Chinese name, small, on its own line under the hexagram's name: "大畜 Ta Ch’u"
export const chinese = ({ han, pinyin }, tag = 'p') => (han ? `<${tag} class="pinyin"><span class="han" lang="zh" aria-hidden="true">${han}</span> ${esc(pinyin)}</${tag}>` : '');

export function show(reading, t, defs, opts = {}) {
  bare(t);
  const { primary, result, values, focus } = reading, star = ` <span class="star" role="img" aria-label="${esc(t.leads)}">★</span>`, dot = ` <span class="star also" role="img" aria-label="${esc(t.readToo)}">•</span>`;
  const mark = (which) => (!focus.lead ? '' : focus.lead === which ? star : dot);   // two judgments to read: one leads
  const boxMark = (which) => ((which === 'result') === reading.leads ? star : focus.lead ? dot : '');   // on the two boxes, the leading one always has the star
  const spoken = (h, vals) => t.drawing.replace('{n}', h.n).replace('{title}', h.title) + ' ' +
    vals.map((v) => (v % 2 ? t.solid : t.broken) + (v === 6 || v === 9 ? `, ${t.changing}` : '')).join('; ') + '.';

  const bits = result && [...result.bits].map((b) => (b === '1' ? 7 : 8));

  $('header b').innerHTML = `<a href="#/">${esc(t.site)}</a><span>${esc(reading.cast)}</span>`;
  const asked = [opts.question && t.yourQuestion, opts.when].filter(Boolean).join(' · ');
  $('.hero').innerHTML = (asked ? `<p class="question"><b>${esc(asked)}</b>${esc(opts.question || '')}</p>` : '') +
    (result ? '<div class="pair"><div class="from">' : '') + hexagram(values, typeof focus.star === 'number' ? focus.star : null, spoken(primary, values), false, focus.also) +
    `<div><h1 id="top" tabindex="-1"><span>${primary.n}</span>${esc(primary.title)}${mark('cast')}</h1>${chinese(primary)}</div>` +
    // What the changing lines turn it into. It leads to that hexagram's own section, further down.
    (result ? `</div><svg class="arrow" viewBox="0 0 24 24" role="img" aria-label="${esc(t.becomes)}"><path d="M3 12h17m-6-6 6 6-6 6"/></svg>
      <a class="to" href="#result-title">${hexagram(bits, focus.resultStar || null, spoken(result, bits), false, focus.resultAlso)}<span class="name"><span>${result.n}</span>${esc(result.title)}${mark('result')}</span>${chinese(result, 'span')}</a></div>` : '') +
    `<p class="focus">${esc(focusNote(reading, t)).replace(/^★/, '<span class="star">★</span>')}</p>`;

  const main = render(reading.main, 'm', result ? 1 : 0);
  const whole = (h) => (opts.whole ? `<p class="whole"><a href="${opts.whole(h.n)}">${esc(t.whole.replace('{name}', `${h.n} · ${h.title}`))}</a></p>` : '');
  // With changing lines there are two hexagrams to read, each in its own box. This one is always open.
  const note = esc(reading.leads ? t.primaryBack : t.primaryLeads).replace(/\{(.+?)\}/, '<a class="to" href="#result-title">$1</a>');
  $('#main').innerHTML = !result ? main.html + whole(primary) : `<section class="result primary${reading.leads ? '' : ' leads'}" aria-labelledby="primary-title"><div class="head">${hexagram(values.map((v) => (v % 2 ? 7 : 8)), null, spoken(primary, values))}
      <h2 id="primary-title" tabindex="-1"><span>${esc(t.primary)}</span>${primary.n} · ${esc(primary.title)}${boxMark('cast')}${chinese(primary, 'span')}</h2>
      <p>${note}</p></div><div class="body">${main.html}${whole(primary)}</div></section>`;
  const toc = [tocHexagram('top', primary.n, primary.title), ...main.toc];
  $('#result').innerHTML = '';
  if (result) {
    const r = render(result.text, 'r', 1);
    $('#result').innerHTML = `<details class="result${reading.leads ? ' leads" open' : '"'}><summary>${hexagram(bits, focus.resultStar || null, spoken(result, bits), false, focus.resultAlso)}
      <h2 id="result-title" tabindex="-1"><span>${esc(t.resulting)}</span>${result.n} · ${esc(result.title)}${boxMark('result')}${chinese(result, 'span')}</h2>
      <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
      <p>${esc(reading.leads ? t.resultingLeads : reading.both ? t.resultingBoth : t.resultingNote)}</p></summary><div class="body">${r.html}${whole(result)}</div></details>`;
    toc.push(tocHexagram('result-title', result.n, result.title), ...r.toc);
  }
  finish(toc, t, defs, opts);
  for (const a of document.querySelectorAll('main a.to')) on(a, 'click', (e) => { e.preventDefault(); jump('result-title'); });
}

// Each author folds, in both hexagrams at once. Every page starts with all of them folded, and nothing is remembered.
function authors(t) {
  const all = [...document.querySelectorAll('.author')];
  for (const d of all) {
    const name = d.dataset.author, p = document.createElement('p');
    p.textContent = t.authors[name]; p.lang = document.documentElement.lang; d.lang = 'en';
    $('summary', d).append(p);
    on($('summary', d), 'click', (e) => {
      e.preventDefault();
      const open = !d.open;
      for (const x of all) if (x.dataset.author === name) x.open = open;
    });
  }
}

let toastTimer;
function toast(text) { $('#toast').textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 2800); }

// ⓘ on the first use of each term under each heading, so a changing line has its own even when the term came up earlier
function define(t, defs, { draft, link }) {
  for (const section of document.querySelectorAll('.author')) for (const d of defs) {
    let marked = false;
    if (d.only && !d.only.includes(section.dataset.author)) continue;
    const re = new RegExp(`\\b(?:${d.match})\\b(?:[’\']s\\b)?`, d.case ? '' : 'i');
    const walk = document.createTreeWalker(section, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT), nodes = [];
    while (walk.nextNode()) nodes.push(walk.currentNode);
    for (const node of nodes) {
      if (/^H[1-6]$/.test(node.nodeName)) marked = false;
      if (marked || node.nodeType !== Node.TEXT_NODE || !re.test(node.data) || node.parentElement.closest('h1,h2,h3,h4,h5,h6,a,button')) continue;
      const m = node.data.match(re), rest = node.splitText(m.index), b = document.createElement('button');
      rest.data = rest.data.slice(m[0].length);
      b.className = 'term'; b.type = 'button'; b.dataset.def = d.id;
      b.setAttribute('aria-describedby', 'tip');
      b.append(m[0]);
      const i = document.createElement('i'); i.textContent = 'ⓘ'; i.setAttribute('aria-hidden', 'true'); b.append(i);
      rest.before(b);
      marked = true;
    }
  }
  const tip = $('#tip'); let shown = null, timer, wasOn = null;
  tip.hidden = true;
  const hide = () => { tip.hidden = true; shown = null; };
  const open = (b) => {
    clearTimeout(timer);
    const d = defs.find((x) => x.id === b.dataset.def);
    tip.innerHTML = `<b>${esc(d.title)}</b><p>${esc(d.text).replace(/\*(.+?)\*/g, '<i>$1</i>')}</p>${draft ? `<small>${esc(t.draft)}</small>` : ''}`;
    const to = link && d.note && link(d.note);
    if (to) tip.insertAdjacentHTML('beforeend', `<a href="${esc(to)}">${esc(t.more)}</a>`);
    tip.hidden = false; shown = b;
    const r = b.getClientRects()[0], w = tip.offsetWidth, h = tip.offsetHeight, below = r.bottom + 10 + h < innerHeight;
    tip.style.left = `${Math.max(16, Math.min(r.left, document.documentElement.clientWidth - w - 16)) + scrollX}px`;
    tip.style.top = `${(below ? b.getBoundingClientRect().bottom + 8 : r.top - h - 8) + scrollY}px`;
  };
  const later = () => { clearTimeout(timer); timer = setTimeout(hide, 180); };
  for (const b of document.querySelectorAll('.term')) {
    on(b, 'pointerenter', (e) => e.pointerType === 'mouse' && open(b));
    on(b, 'pointerleave', (e) => e.pointerType === 'mouse' && document.activeElement !== b && later());
    on(b, 'pointerdown', () => { wasOn = shown; });
    on(b, 'focus', () => open(b));
    on(b, 'blur', later);
    on(b, 'keydown', (e) => { const a = $('a', tip); if (e.key === 'Tab' && !e.shiftKey && shown === b && a) { e.preventDefault(); a.focus(); clearTimeout(timer); } });
    on(b, 'click', (e) => { if (e.detail && wasOn === b && matchMedia('(hover: none)').matches) hide(); else open(b); });
  }
  on(tip, 'mousedown', (e) => e.preventDefault());       // keeps the tip open while its link is pressed
  on(tip, 'click', (e) => { if (e.target.closest('a')) hide(); });
  on(tip, 'keydown', (e) => { if (e.key === 'Tab' || e.key === 'Escape') { e.preventDefault(); const b = shown; b.focus(); hide(); } });
  on(tip, 'pointerenter', () => clearTimeout(timer));
  on(tip, 'pointerleave', (e) => e.pointerType === 'mouse' && later());
  on(document, 'pointerdown', (e) => { if (shown && !e.target.closest('.term,#tip')) hide(); });
  on(document, 'keydown', (e) => { if (e.key === 'Escape') hide(); });
}

// Goes to a heading, unfolding what it sits in
export function jump(id, behavior = 'auto') {
  const h = document.getElementById(id);
  for (let d = h.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
  if (id === 'top') scrollTo({ top: 0, behavior }); else h.scrollIntoView({ behavior });      // the drawing is above the name
  h.focus({ preventScroll: true });
}

function contents(toc, t) {
  const wide = matchMedia('(min-width: 960px)'), wrap = $('.wrap'), dialog = $('dialog'), btn = $('#toc');
  const name = (x) => (/ LINE/.test(x.text) ? x.text[0] + x.text.slice(1).toLowerCase() : x.text);
  toc = toc.filter((x) => x.depth < 3);
  const list = `<ol${toc.some((x) => x.hexagram) ? ' class="under"' : ''}>${toc.map((x) => `<li class="${x.hexagram ? 'th' : `t${x.depth}`}"><a href="#${x.id}"><span>${esc(name(x))}${x.star ? ` <span class="star" aria-label="${esc(t.focusLine)}">★</span>` : x.also ? ` <span class="star also" aria-label="${esc(t.readToo)}">•</span>` : ''}</span></a></li>`).join('')}</ol>`;
  for (const nav of document.querySelectorAll('.toc')) { nav.innerHTML = list; nav.setAttribute('aria-label', t.contents); }
  $('dialog').setAttribute('aria-label', t.contents);
  $('dialog span').textContent = t.contents; $('dialog button').textContent = t.close;
  let shown = store.get('toc') !== 'closed';
  const sync = () => { wrap.classList.toggle('toc-open', shown); btn.setAttribute('aria-expanded', wide.matches ? shown : dialog.open); };
  on(btn, 'click', () => {
    if (wide.matches) { shown = !shown; store.set('toc', shown ? 'open' : 'closed'); } else dialog.showModal();
    sync();
  });
  on(dialog, 'close', sync);
  on(dialog, 'click', (e) => { if (e.target === dialog || e.target.closest('button')) dialog.close(); });
  on(wide, 'change', () => { if (dialog.open) dialog.close(); sync(); });
  on(document, 'click', (e) => {
    const a = e.target.closest('.toc a'); if (!a) return;
    e.preventDefault();
    if (dialog.open) dialog.close();
    jump(a.getAttribute('href').slice(1));
  });
  const heads = toc.map((x) => document.getElementById(x.id)); let queued = false;
  const tucked = (h) => {                                // inside a folded author or a folded hexagram, not in its visible top
    for (let d = h.closest('details:not([open])'); d; d = d.parentElement.closest('details:not([open])')) if (!$('summary', d).contains(h)) return true;
    return false;
  };
  const spy = () => {
    queued = false;
    let k = heads[0]?.id === 'top' ? 0 : -1; heads.forEach((h, i) => { if (!tucked(h) && h.getBoundingClientRect().top < 92) k = i; });
    for (const nav of document.querySelectorAll('.toc')) nav.querySelectorAll('a').forEach((a, i) => (i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  };
  on(window, 'scroll', () => { if (!queued) { queued = true; requestAnimationFrame(spy); } }, { passive: true });
  sync(); spy();
}

const host = document.documentElement.dataset.theme;      // set when the page is shown inside another app
function controls(t) {
  const root = document.documentElement, hl = $('#hl'), th = $('#theme');
  $('.label', hl).textContent = t.highlights; $('.label', $('#toc')).textContent = t.contents;
  for (const [id, name] of [['#browse', t.browse.title], ['#past', t.readings.title]]) { $('.label', $(id)).textContent = name; $(id).setAttribute('aria-label', name); $(id).title = name; }
  hl.setAttribute('aria-label', t.highlights); $('#toc').setAttribute('aria-label', t.contents);
  let marks = store.get('highlights') !== 'off';
  const setMarks = () => { root.classList.toggle('no-hl', !marks); hl.setAttribute('aria-pressed', marks); };
  on(hl, 'click', () => { marks = !marks; store.set('highlights', marks ? 'on' : 'off'); setMarks(); });
  const order = ['auto', 'light', 'dark'];
  let theme = order.includes(store.get('theme')) ? store.get('theme') : 'auto';
  const icon = { auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/>', light: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3L7 7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7"/>', dark: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>' };
  const setTheme = () => {
    if (theme !== 'auto') root.dataset.theme = theme; else if (host) root.dataset.theme = host; else delete root.dataset.theme;
    th.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon[theme]}</svg>`; th.setAttribute('aria-label', t.theme[theme]); th.title = t.theme[theme];
  };
  on(th, 'click', () => { theme = order[(order.indexOf(theme) + 1) % 3]; store.set('theme', theme); setTheme(); toast(t.theme[theme]); });
  setMarks(); setTheme();
}
