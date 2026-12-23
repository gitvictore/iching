// The pages for browsing: #/hexagrams, #/hexagrams/39/walker/first-line, #/glossary, #/glossary/danger, #/books, #/books/<chapter>/<section>
import { esc, hexagram, showPage } from './app.js?v=my045e4e';
import { nameOf, slug } from './links.js?v=my045e4e';
import { body, render, renderNote } from './md.js?v=my045e4e';
import { AUTHORS, nameLine, trigramsOf, valuesOf } from './reading.js?v=my045e4e';

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Draws the page for `address` and returns its title and the heading to go to. Returns null if `current()` says that the person has moved on.
export async function browse(address, vault, t, defs, link, current) {
  const [part, name, ...rest] = address.split('/'), { index, read } = vault, b = t.browse;
  const bad = () => new Error(`no page at ${address}`);
  const tabs = `<nav class="tabs" aria-label="${esc(b.nav)}">${['hexagrams', 'glossary', 'books'].map((x) => `<a href="#/${x}"${x === part ? ' aria-current="page"' : ''}>${esc(b[x])}</a>`).join('')}</nav>`;
  const up = `<p class="up"><a href="#/${part}">${esc(b[part])}</a></p>`;
  const list = (html) => { showPage({ html: `<h1 class="sr" tabindex="-1">${esc(b[part])}</h1>${tabs}${html}` }, t); return { title: b[part] }; };

  if (part === 'hexagrams' && !name) {
    const tile = (n) => `<li><a href="#/hexagrams/${n}">${hexagram(valuesOf(n), null, '').replace(/ role="img" aria-label=""/, ' aria-hidden="true"')}<span><b>${n}</b> ${esc(index.titles[n])}</span></a></li>`;
    const place = list(`<p class="lead">${esc(b.hexagramsLead)}</p><input id="find" type="search" autocomplete="off" placeholder="${esc(b.find)}" aria-label="${esc(b.find)}"><ul class="tiles">${Array.from({ length: 64 }, (_, i) => tile(i + 1)).join('')}</ul><p id="none" role="status"></p>`);
    const find = document.getElementById('find'), tiles = [...document.querySelectorAll('.tiles li')], none = document.getElementById('none');
    find.addEventListener('input', () => {
      const q = plain(find.value.trim());
      tiles.forEach((li, i) => { li.hidden = !!q && (/^\d+$/.test(q) ? String(i + 1) !== q : !plain(index.names[i + 1]).includes(q)); });
      none.textContent = tiles.every((li) => li.hidden) ? b.none : '';
    });
    return place;
  }

  if (part === 'hexagrams') {
    const n = +name, title = index.titles[n];
    if (!/^\d+$/.test(name) || !title) throw bad();
    const texts = await Promise.all(AUTHORS.map((a) => read(`${a}/${a} ${String(n).padStart(2, '0')}.md`)));
    if (!current()) return null;
    const [, han = '', pinyin = ''] = texts[AUTHORS.indexOf('Walker')].match(/^\*\*\d+ · ([\u3400-\u9fff]+) .*?\*\* \((.+)\)$/m) || [];
    const text = texts.map((x) => body(x || '').replace(/^\*\*\d+ · .*$/m, '').replace(/^### .+$/m, (h) => `${h}\n\n${nameLine(x, n)}\n`)).join('\n\n'), page = render(text, 'h');
    const values = valuesOf(n), [below, above] = trigramsOf(n);
    const says = t.drawing.replace('{n}', n).replace('{title}', title) + ' ' + values.map((v) => (v === 7 ? t.solid : t.broken)).join('; ') + '.';
    const tri = (where, x) => { const to = link(x.file), label = `${x.name} ${x.symbol} ${esc(x.title)}`; return `${esc(where)}: ${to ? `<a href="${to}">${label}</a>` : label}`; };
    const step = (k, word, side) => (index.titles[k] ? `<a class="${side}" href="#/hexagrams/${k}"><small>${esc(word)}</small>${k} · ${esc(index.titles[k])}</a>` : '<span></span>');
    showPage({
      hero: `${up}${hexagram(values, null, says)}<div><span class="han" lang="zh" aria-hidden="true">${han}</span><h1><span>${n}</span>${esc(title)}</h1>${pinyin ? `<p class="pinyin">${esc(pinyin)}</p>` : ''}</div><p class="tri">${tri(b.above, above)}<br>${tri(b.below, below)}</p>`,
      html: `${page.html}<nav class="steps" aria-label="${esc(b.hexagrams)}">${step(n - 1, b.previous, 'prev')}${step(n + 1, b.next, 'next')}</nav>`,
      toc: page.toc,
    }, t, defs, { draft: index.draft, link });
    const [author, heading] = rest, mine = page.toc.filter((x) => slug(x.text) && slug(x.author) === author);
    return { title: `${n} · ${title}`, id: (mine.find((x) => heading && slug(x.text) === heading) || mine[0])?.id };
  }

  if (part === 'glossary' && !name) {
    const md = await read('Glossary/Glossary.md');
    if (!current()) return null;
    if (md) return list(`<div class="terms" lang="en">${renderNote(md).html}</div>`);
    return list(`<ul class="chapters">${Object.keys(index.notes).filter((p) => p.startsWith('Glossary/')).map((p) => `<li><a href="${link(nameOf(p))}">${esc(nameOf(p))}</a></li>`).join('')}</ul>`);
  }

  if (part === 'books' && !name) {
    const own = await read('Hatcher/Extras/Hatcher Extras.md');
    if (!current()) return null;
    const chapters = (a) => index.chapters.filter((c) => c.author === a).map((c) => `<li><a href="${link(nameOf(c.path))}">${esc(c.title)}</a></li>`).join('');
    return list(`<p class="lead">${esc(b.booksLead)}</p>` + AUTHORS.map((a) => {
      const inside = a === 'Hatcher' && own ? renderNote(own).html : chapters(a) && `<ul>${chapters(a)}</ul>`;
      return inside ? `<section class="chapters" lang="en"><h2 class="d0">${esc(a)}</h2>${inside}</section>` : '';
    }).join(''));
  }

  if (part === 'glossary' || part === 'books') {
    const path = Object.keys(index.notes).find((p) => p.endsWith('.md') && link(nameOf(p)) === `#/${part}/${name}`);
    if (!path) throw bad();
    const md = await read(path);
    if (!current()) return null;
    const page = renderNote(md), title = page.title || nameOf(path);
    showPage({ html: `${up}<h1 class="note" lang="en">${esc(title)}</h1><div class="note" lang="en">${page.html}</div>`, toc: page.toc.length > 1 ? page.toc : [] }, t, defs, { link });
    for (const img of document.querySelectorAll('img[data-image]')) {
      img.alt = b.figure;
      read(`images/${img.dataset.image}`).then((src) => { if (src) img.src = src; else img.parentElement.remove(); }, () => img.parentElement.remove());
    }
    return { title, id: page.toc.find((x) => rest[0] && slug(x.text) === rest[0])?.id };
  }
  throw bad();
}
