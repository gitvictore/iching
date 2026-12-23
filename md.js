// Markdown to HTML for the books: headings, quotes, paragraphs, bold, italics, coloured highlights and [[links]].
const HL = { '🟢': 'green', '🔵': 'blue', '🟡': 'yellow', '🔴': 'red', '🟠': 'orange', '🟣': 'purple' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function inline(s) {
  const kept = [];
  const keep = (html) => `\u0001${kept.push(html) - 1}\u0002`;
  s = s.replace(/\\([\\*_\[\]=#>~`.-])/g, (_, c) => keep(esc(c)));           // backslash escapes, such as \[the Door\]
  s = s.replace(/<(\/?)(u|sup|sub)>/g, (tag) => keep(tag));
  s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, to, label) => keep(`<a href="#" data-note="${esc(to)}">${esc(label || to)}</a>`));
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

// `prefix` keeps heading ids apart when two texts share a page. Returns { html, toc: [{ id, text, depth, star }] }.
export function render(md, prefix, shift = 0) {
  const toc = [], html = [], blocks = [];
  for (const row of md.split('\n')) {
    const last = blocks[blocks.length - 1], h = row.match(/^(#{3,6}) (.+)$/);
    if (h) blocks.push({ t: 'h', depth: h[1].length - 3, text: h[2] });
    else if (/^>/.test(row)) (last && last.t === 'q' ? last : (blocks.push({ t: 'q', rows: [] }), blocks[blocks.length - 1])).rows.push(row.replace(/^> ?/, ''));
    else if (!row.trim()) blocks.push({ t: '' });
    else if (last && last.t === 'p') last.rows.push(row);
    else blocks.push({ t: 'p', rows: [row] });
  }
  let open = false;
  for (const b of blocks) {
    if (b.t === 'h') {
      const star = / ★$/.test(b.text), text = b.text.replace(/ ★$/, ''), id = `${prefix}-${toc.length + 1}`;
      if (b.depth === 0) { html.push(`${open ? '</details>' : ''}<details class="author" data-author="${esc(text)}" open><summary>`); open = true; }
      toc.push({ id, text, depth: b.depth, star });
      const n = 2 + shift + b.depth;
      html.push(`<h${n} id="${id}" class="d${b.depth}" tabindex="-1">${esc(text)}${star ? ' <span class="star" role="img" aria-label="focus line">★</span>' : ''}</h${n}>`);
      if (b.depth === 0) html.push('<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>');
    } else if (b.t === 'p') html.push(`<p>${inline(b.rows.join('\n'))}</p>`);
    else if (b.t === 'q') html.push(`<blockquote>${b.rows.join('\n').split(/\n\s*\n/).map((p) => `<p>${inline(p)}</p>`).join('')}</blockquote>`);
  }
  return { html: html.join('\n') + (open ? '</details>' : ''), toc };
}
