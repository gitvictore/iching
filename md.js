// Markdown to HTML for the books: headings, quotes, lists, tables, figures, bold, italics, coloured highlights and [[links]].
// `links.to` turns a [[link]] into an address, or null when that note doesn't exist (its words then show as plain text).
export const links = { to: () => '#' };
const HL = { '🟢': 'green', '🔵': 'blue', '🟡': 'yellow', '🔴': 'red', '🟠': 'orange', '🟣': 'purple' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function inline(s) {
  const kept = [];
  const keep = (html) => `\u0001${kept.push(html) - 1}\u0002`;
  s = s.replace(/\\([\\*_\[\]=#>~`.-])/g, (_, c) => keep(esc(c)));           // backslash escapes, such as \[the Door\]
  s = s.replace(/<(\/?)(u|sup|sub)>/g, (tag) => keep(tag));
  s = s.replace(/ (?=[\u4dc0-\u4dff])/g, '\u00a0');                          // a hexagram symbol stays with its name
  s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, to, label) => {
    const href = links.to(to), text = esc(label || to);
    return keep(href ? `<a href="${esc(href)}" data-note="${esc(to)}">${text}</a>` : text);
  });
  s = esc(s)
    .replace(/==(🟢|🔵|🟡|🔴|🟠|🟣)?([\s\S]+?)==/gu, (_, c, text) => `<mark class="${HL[c] || 'yellow'}">${text}</mark>`)
    // bold inside italics that end together, *a **b***, or start together, ***a** b*
    .replace(/(?<![\w*”.,])\*(?=[^\s*])([^*]+)\*\*([^*]+)\*\*\*(?!\*)/g, '<em>$1<strong>$2</strong></em>')
    .replace(/(?<!\*)\*\*\*([^*]+)\*\*(?!\*)([^*]+)\*(?!\*)/g, '<em><strong>$1</strong>$2</em>')
    .replace(/\*\*\*(.+?)\*\*\*/gs, '<strong><em>$1</em></strong>')
    .replace(/\*\*(.+?)\*\*/gs, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/gs, '<em>$1</em>');
  return s.replace(/\u0001(\d+)\u0002/g, (_, i) => kept[i]).replace(/\n/g, '<br>');
}


const cells = (row) => row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => inline(c.trim().replace(/\\\|/g, '|')));
const KINDS = { ul: /^[-*] (.*)$/, ol: /^\d{1,3}\. (.*)$/, table: /^(\|.*)$/, q: /^> ?(.*)$/ };

// Rows of markdown to blocks: { t: 'h' | 'p' | 'q' | 'ul' | 'ol' | 'table' | 'hr' | 'img' | 'svg', … }
function parse(rows) {
  const blocks = [];
  let gap = true;                                        // was the row before this one empty?
  for (const row of rows) {
    const last = blocks[blocks.length - 1], h = row.match(/^(#{1,6}) (.+)$/);
    const kind = Object.keys(KINDS).find((k) => KINDS[k].test(row)), img = row.match(/^!\[\[([^\]|]+)(?:\|[^\]]*)?\]\]\s*$/);
    if (!row.trim()) { gap = true; continue; }
    if (h) blocks.push({ t: 'h', level: h[1].length, text: h[2] });
    else if (/^(\*\*\*|---)\s*$/.test(row)) blocks.push({ t: 'hr' });
    else if (img) blocks.push({ t: 'img', name: img[1] });
    else if (/^<div align="center"><svg /.test(row)) blocks.push({ t: 'svg', html: row.replace(/^<div[^>]*>|<\/div>\s*$/g, '').replace(/ style="margin[^"]*"/g, '').replace(/ style="italic"/g, ' font-style="italic"') });
    else if (kind) {
      const text = row.match(KINDS[kind])[1], joins = last && last.t === kind && (!gap || kind === 'ol' || kind === 'ul');
      if (joins) last.rows.push(text); else blocks.push({ t: kind, rows: [text], start: parseInt(row, 10) });
    } else if (last && last.t === 'p' && !gap) last.rows.push(row);
    else blocks.push({ t: 'p', rows: [row] });
    gap = false;
  }
  return blocks;
}

function draw(b) {
  if (b.t === 'p') return `<p>${inline(b.rows.join('\n'))}</p>`;
  if (b.t === 'q') return `<blockquote>${parse(b.rows).map(draw).join('')}</blockquote>`;
  if (b.t === 'ul') return `<ul>${b.rows.map((r) => `<li>${inline(r)}</li>`).join('')}</ul>`;
  if (b.t === 'ol') return `<ol start="${b.start}">${b.rows.map((r) => `<li>${inline(r)}</li>`).join('')}</ol>`;
  if (b.t === 'hr') return '<hr>';
  if (b.t === 'svg') return `<div class="figure">${b.html}</div>`;
  if (b.t === 'img') return `<div class="figure"><img data-image="${esc(b.name)}" alt=""></div>`;
  if (b.t === 'table') {
    const [top, rule, ...rest] = b.rows, ruled = rule && /^[\s|:-]+$/.test(rule), row = (r, tag) => `<tr>${cells(r).map((c) => `<${tag}>${c}</${tag}>`).join('')}</tr>`;
    return `<div class="table" tabindex="0"><table>${ruled ? `<thead>${row(top, 'th')}</thead>` : ''}<tbody>${(ruled ? rest : b.rows).map((r) => row(r, 'td')).join('')}</tbody></table></div>`;
  }
  return `<p><strong>${inline(b.text)}</strong></p>`;     // a heading inside a quote
}

// A hexagram or a reading: each ### is an author, which folds, with the sections inside.
// `prefix` keeps heading ids apart when two texts share a page. Returns { html, toc: [{ id, text, depth, star, also }] }.
export function render(md, prefix, shift = 0) {
  const toc = [], html = [];
  let open = false, author = '';
  for (const b of parse(md.split('\n'))) {
    if (b.t !== 'h' || b.level < 3) { html.push(draw(b)); continue; }
    const depth = b.level - 3, star = / ★$/.test(b.text), also = / •$/.test(b.text), text = b.text.replace(/ [★•]$/, ''), id = `${prefix}-${toc.length + 1}`;
    if (depth === 0) { author = text; html.push(`${open ? '</details>' : ''}<details class="author" data-author="${esc(text)}" open><summary>`); open = true; }
    toc.push({ id, text, depth, star, also, author });
    const n = Math.min(6, 2 + shift + depth);
    html.push(`<h${n} id="${id}" class="d${depth}" tabindex="-1">${esc(text)}${star ? ' <span class="star" role="img" aria-label="focus line">★</span>' : also ? ' <span class="star also" role="img" aria-label="read too">•</span>' : ''}</h${n}>`);
    if (depth === 0) html.push('<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>');
  }
  return { html: html.join('\n') + (open ? '</details>' : ''), toc };
}

// Any other note: the first heading is its title, and the ones below are ranked by the levels the note uses.
export const body = (md) => md.replace(/^---\n[\s\S]*?\n---\n?/, '');
export function renderNote(md) {
  const blocks = parse(body(md).split('\n')), first = blocks.findIndex((b) => b.t === 'h');
  const title = first === 0 ? blocks.shift().text : '';
  const levels = [...new Set(blocks.filter((b) => b.t === 'h').map((b) => b.level))].sort(), toc = [];
  const html = blocks.map((b) => {
    if (b.t !== 'h') return draw(b);
    const rank = Math.min(3, levels.indexOf(b.level) + 1), id = `n-${toc.length + 1}`;
    const h = inline(b.text), text = h.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    toc.push({ id, text, depth: rank - 1 });
    return `<h${rank + 1} id="${id}" class="d${rank}" tabindex="-1">${h}</h${rank + 1}>`;
  });
  return { title, html: html.join('\n'), toc };
}
