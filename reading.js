// The reading rules, ported from the Obsidian "I Ching Consult" template. `read(path)` returns a note's markdown or null.
// The words of the focus notes are the template's, kept in the language file.
const SETTINGS = {
  walkerPath: (n) => `Walker/Walker ${pad(n)}.md`,
  reiflerPath: (n) => `Reifler/Reifler ${pad(n)}.md`,
  hatcherPath: (n) => `Hatcher/Hatcher ${pad(n)}.md`,
  dekornePath: (n) => `DeKorne/DeKorne ${pad(n)}.md`,
  trigramPath: (file) => `Hatcher/Extras/${file}.md`,
  // Which parts of each text to copy for the PRIMARY hexagram (changing lines are copied too):
  walkerParts: ['Oracle'],
  reiflerParts: ['Oracle', 'Interpretation'],
  hatcherParts: ['Overall Image', 'Judgment'],   // also available: 'Key Words', 'Tuan Zhuan', 'Dimensions', ...
  // Which parts to copy for the RESULTING hexagram ([] to leave it out):
  resultingWalkerParts: ['Oracle'],
  resultingReiflerParts: ['Oracle'],
  resultingHatcherParts: ['Judgment'],
  resultingDekorneJudgment: true,       // DeKorne's one-line Judgment for the resulting hexagram
  walkerElements: false,                 // Walker's "HEAVEN / OVER / EARTH" lines (and the dividers around them)
  hatcherTrigrams: true,                 // Hatcher's sentence on each trigram in its position (main hexagram only)
  linkTrigramNotes: true,                // link each trigram's name to its full note in Extras
  bookHighlights: true,                  // your highlights from the book notes (==🟢…== marks): shown in consults
  hatcherLineLabels: false,              // Hatcher's label at the top of each line ("9 in the 3rd · Zhi Gua … · Fan Yao …")
  hatcherNotes: true,                    // Hatcher's notes, placed under the judgment and under each changing line they explain
  hatcherQuotations: true,               // Hatcher's quotations, at the end of the main hexagram's Hatcher section
  resultingHatcherQuotations: false,     // also add them for the resulting hexagram
  // DeKorne, after Hatcher (main hexagram only):
  dekorne: true,                         // false = leave DeKorne out
  dekorneSummary: true,                  // his short summary of the hexagram ("Judgment: …" / "The Superior Man …" / "The Image …")
  dekorneEssay: 'link',                  // true = his whole Notes and Paraphrases essay; 'link' = the two-line summary plus a link to the essay; false = summary only
  dekorneLineNotes: true,                // his notes for each changing line: Siu, Wing, Editor, the quotation, A/B/C
  // Focus marks (★) follow Zhu Xi's rules for which line to weigh most:
  showFocus: true,
  // With 4 or 5 changing lines the focus is on lines that DON'T change, shown under the resulting hexagram.
  // true = still show your changing lines too; false = leave them out in that case
  showChangingLinesWith4or5: true,
};

const ORD = ['FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH', 'SIXTH'];
// Walker's short title for note names ("Waiting (Nourishment)" -> "Waiting"); "Reading" if the note is missing
export async function walkerTitle(n, read) {
  const md = await read(SETTINGS.walkerPath(n));
  const m = md && md.match(/^walker_title:\s*"?(.*?)"?\s*$/m);
  const t = m ? m[1].replace(/\s*\(.*?\)\s*/g, ' ').replace(/[\\/:#^\[\]|]/g, '').trim() : '';
  return t || 'Reading';
}

// trigram notes in Extras: file name and symbol
const TRIGRAM_NOTE = { Qian: ['Ba Gua - Qian - Creating', '☰'], Kun: ['Ba Gua - Kun - Accepting', '☷'], Zhen: ['Ba Gua - Zhen - Arousal', '☳'],
  Kan: ['Ba Gua - Kan - Exposure', '☵'], Gen: ['Ba Gua - Gen - Stillness', '☶'], Xun: ['Ba Gua - Xun - Adaptation', '☴'],
  Li: ['Ba Gua - Li - Arising', '☲'], Dui: ['Ba Gua - Dui - Satisfaction', '☱'] };

// Hatcher's sentence for the lower trigram ("On the bottom or within…") and the upper ("On top or without…")
async function trigramSection(hex, read) {
  const [lo, up] = KW[hex - 1];
  const parts = [];
  // the patterns allow small variations in Hatcher's wording (one note has the typo “botton”)
  for (const [name, where, pat] of [[lo, 'Below', /^On (?:the )?bott\w* or within\b/i], [up, 'Above', /^On (?:the )?top or without\b/i]]) {
    const [file, sym] = TRIGRAM_NOTE[name];
    const md = await read(SETTINGS.trigramPath(file));
    if (!md) continue;
    const sentence = md.split('\n').map((l) => l.trim()).find((l) => pat.test(l));
    if (!sentence) continue;
    const title = file.split(' - ')[2];
    const label = SETTINGS.linkTrigramNotes ? `[[${file}|${title}]]` : title;
    parts.push(`**${where}: ${name} ${sym}** · ${label}\n${sentence}`);
  }
  return parts.length ? '#### Trigrams\n' + parts.join('\n\n') : '';
}
const TRI = { Qian: '111', Dui: '110', Li: '101', Zhen: '100', Xun: '011', Kan: '010', Gen: '001', Kun: '000' };
// King Wen order as [lower, upper] trigrams; line strings run bottom -> top, 1 = solid.
const KW = [['Qian','Qian'],['Kun','Kun'],['Zhen','Kan'],['Kan','Gen'],['Qian','Kan'],['Kan','Qian'],
  ['Kan','Kun'],['Kun','Kan'],['Qian','Xun'],['Dui','Qian'],['Qian','Kun'],['Kun','Qian'],
  ['Li','Qian'],['Qian','Li'],['Gen','Kun'],['Kun','Zhen'],['Zhen','Dui'],['Xun','Gen'],
  ['Dui','Kun'],['Kun','Xun'],['Zhen','Li'],['Li','Gen'],['Kun','Gen'],['Zhen','Kun'],
  ['Zhen','Qian'],['Qian','Gen'],['Zhen','Gen'],['Xun','Dui'],['Kan','Kan'],['Li','Li'],
  ['Gen','Dui'],['Xun','Zhen'],['Gen','Qian'],['Qian','Zhen'],['Kun','Li'],['Li','Kun'],
  ['Li','Xun'],['Dui','Li'],['Gen','Kan'],['Kan','Zhen'],['Dui','Gen'],['Zhen','Xun'],
  ['Qian','Dui'],['Xun','Qian'],['Kun','Dui'],['Xun','Kun'],['Kan','Dui'],['Xun','Kan'],
  ['Li','Dui'],['Xun','Li'],['Zhen','Zhen'],['Gen','Gen'],['Gen','Xun'],['Dui','Zhen'],
  ['Li','Zhen'],['Gen','Li'],['Xun','Xun'],['Dui','Dui'],['Kan','Xun'],['Dui','Kan'],
  ['Dui','Xun'],['Gen','Zhen'],['Li','Kan'],['Kan','Li']];


// Casting: each line is 6 (old yin), 7 (young yang), 8 (young yin) or 9 (old yang)
export function randInt(n) {                       // unbiased random integer 0..n-1
  const buf = new Uint32Array(1), lim = Math.floor(0x100000000 / n) * n;
  do { crypto.getRandomValues(buf); } while (buf[0] >= lim);
  return buf[0] % n;
}
export function castLine(method) {
  if (method === 'yarrow') {
    // Yarrow-stalk odds: 6 = 1/16, 7 = 5/16, 8 = 7/16, 9 = 3/16
    const r = randInt(16);
    return r < 1 ? 6 : r < 6 ? 7 : r < 13 ? 8 : 9;
  }
  // Three coins: heads = 3, tails = 2, summed
  return [0, 1, 2].reduce((t) => t + (randInt(2) ? 3 : 2), 0);
}
export function castFromValues(values) {               // [bottom..top] of 6/7/8/9 -> "31.2.3"
  const bits = values.map((v) => (v === 7 || v === 9 ? '1' : '0')).join('');
  const hex = KW.findIndex((_, i) => linesOf(i + 1) === bits) + 1;
  const changing = values.map((v, i) => (v === 6 || v === 9 ? i + 1 : 0)).filter(Boolean);
  return [hex, ...changing].join('.');
}
// Which text to weigh most (★), the other line to read (`also`, •), and `say`: the note's name in the language file's "focus" list, with the line it speaks of.
function focusPlan(hex, lines) {
  const n = lines.length;
  const still = [1, 2, 3, 4, 5, 6].filter((k) => !lines.includes(k));
  switch (n) {
    case 0: return { say: 'none' };
    case 1: return { star: lines[0], say: 'one', line: lines[0] };
    case 2: return { star: lines[1], also: lines[0], say: 'two', line: lines[1] };
    // Zhu Xi gives the lead to the cast hexagram when line 1 is among the three, and otherwise to the resulting one
    case 3: return { lead: lines.includes(1) ? 'cast' : 'result', say: 'three' };
    case 4: return { resultStar: still[0], resultAlso: still[1], resultLines: still, say: 'four', line: still[0] };
    case 5: return { resultStar: still[0], resultLines: still, say: 'five', line: still[0] };
    default: return hex <= 2 ? { star: 'ALL', say: 'allLines' } : { say: 'all' };
  }
}

function pad(n) { return String(n).padStart(2, '0'); }
function linesOf(n) { const [lo, up] = KW[n - 1]; return TRI[lo] + TRI[up]; }

function transform(n, changing) {
  const l = linesOf(n).split('');
  for (const c of changing) l[c - 1] = l[c - 1] === '1' ? '0' : '1';
  const target = l.join('');
  return KW.findIndex((_, i) => linesOf(i + 1) === target) + 1;
}

function parseCast(text) {
  const nums = String(text).trim().split(/[.\s,]+/).filter(Boolean).map(Number);
  const [hex, ...changing] = nums;
  if (!Number.isInteger(hex) || hex < 1 || hex > 64) throw new Error(`“${text}”: the first number must be a hexagram from 1 to 64`);
  const bad = changing.filter((c) => !Number.isInteger(c) || c < 1 || c > 6);
  if (bad.length) throw new Error(`“${text}”: changing lines must be between 1 and 6`);
  const lines = [...new Set(changing)].sort((a, b) => a - b);
  return { hex, lines };
}

// Return the text under a heading, up to the next heading of the same or higher level.
function section(md, title, level) {
  const body = md.replace(/^---\n[\s\S]*?\n---\n/, '');
  const rows = body.split('\n');
  const start = rows.findIndex((r) => r.trim() === `${'#'.repeat(level)} ${title}`);
  if (start < 0) return null;
  const out = [];
  for (let i = start + 1; i < rows.length; i++) {
    const m = rows[i].match(/^(#+) /);
    if (m && m[1].length <= level) break;
    out.push(rows[i]);
  }
  return out.join('\n').trim();
}

// Walker's own name line, with the Chinese name: "**26 · 大畜 The Taming Power of the Great** (Ta Ch'u)"
const walkerLine = (md, n) => md.split('\n').find((l) => l.startsWith(`**${n} · `)) || '';
export function chineseName(md, n) {
  const [, han = '', pinyin = ''] = walkerLine(md, n).match(/· ([\u3400-\u9fff]+) .*?\*\* \((.+)\)$/) || [];
  return { han, pinyin };
}

// The name an author gives the hexagram, followed by its symbol, as in the templates.
// The Chinese name is shown once, at the top of the page.
export function nameLine(md, n) {
  const line = plainNameLine(md, n);
  const symbol = String.fromCodePoint(0x4DC0 + n - 1);
  return line.includes(symbol) ? line : line.replace(/^(\*\*.+?)\*\*/, `$1 ${symbol}**`);
}

function plainNameLine(md, n) {
  const fm = (md.match(/^---\n([\s\S]*?)\n---/) || [, ''])[1];
  if (/walker_title:/.test(fm)) {
    const line = walkerLine(md, n);
    if (line) return line.replace(/· [\u3400-\u9fff]+ /, '· ').replace(/\*\* \(.+\)$/, '**');
  }
  const d = fm.match(/dekorne_title: "(.*)"/);
  if (d) return `**${n} · ${d[1]}**`;
  const r = fm.match(/reifler_title: "(.*)"/);
  if (r) return `**${n} · ${r[1]}**`;
  const h = fm.match(/hatcher_name: "(.*)"/);
  if (h) return `**${n} · ${h[1].split(', ').slice(1).join(', ')}**`;
  return `**${n}**`;
}

// Hatcher's line label, e.g. "*9 in the 2nd · Zhi Gua 27: Yi, Hungry Mouth · Fan Yao 27.2: ...*",
// written out as two plainer lines.
const POS = { '1st': 'first', '2nd': 'second', '3rd': 'third', '4th': 'fourth', '5th': 'fifth' };
function hatcherLabel(text) {
  if (!SETTINGS.hatcherLineLabels)          // leave the label out, with the blank line after it
    return text.replace(/^\*(?:[69] (?:in the \w+|at the top)|Using [69])\b[^\n]*\*\s*\n+/m, '');
  return text.replace(/^\*([69]) (?:in the (\w+)|at the top) · Zhi Gua(?:\\\*)?:? (\d+)[:,] ([^,]+), (.+?)(?: · Fan Yao(?:\\\*)? ([\d.]+): (.+?))?\*$/m,
    (m, val, pos, zg, pinyin, name, fy, fyText) => {
      const where = pos ? `in the ${POS[pos]} place` : 'at the top';
      let out = `*${val === '9' ? 'Nine' : 'Six'} ${where} → becomes ${zg} · ${name.trim()} (${pinyin.trim()})*`;
      if (fy) out += `\n*Paired line ${fy}: ${fyText.replace(/\\\*/g, '').trim()}*`;
      return out;
    });
}

// Hatcher's Notes, sorted by what they explain: "46.0" (or .T, .X) = the judgment, "46.4" = line 4.
// A paragraph without a number continues the note before it.
function hatcherNotes(md) {
  const notes = { judgment: [], lines: {} };
  // hexagram 6 has two Notes sections: read them all
  const s = md.split(/^(?=#### Notes *$)/m).slice(1).map((p) => section(p, 'Notes', 4)).join('\n\n');
  if (!s) return notes;
  let current = null;
  for (const para of s.split(/\n\s*\n/).map((x) => x.trim()).filter((x) => x)) {
    const m = para.match(/^(?:\\?\*)?0?\d+\.([0-6TX])x?\b\s*:?\s*(.*)$/s);
    if (m) {
      current = m[1] === '0' || m[1] === 'T' || m[1] === 'X' ? notes.judgment : (notes.lines[m[1]] = notes.lines[m[1]] || []);
      current.push(m[2]);
    } else if (current) {
      current[current.length - 1] += '\n' + para;
    }
  }
  return notes;
}
const noteText = (list) => list.map((n) => `*Note:* ${n}`).join('\n\n');

// Hatcher's quotations. In the source, verse is split into one paragraph per line, some quotes break mid-sentence,
// and one attribution sits on its own line; regroup so each quotation is one block, with its attribution at the end.
function quotations(md) {
  const s = section(md, 'Quotations', 4);
  if (!s) return '';
  const paras = s.split(/\n\s*\n/).map((q) => q.trim()).filter((q) => q);
  const attributed = (x) => /[—–]\s*\S/.test(x);
  const quotes = [];
  for (const p of paras) {
    const prev = quotes[quotes.length - 1];
    const last = prev ? prev[prev.length - 1] : '';
    if (prev && /^\*?[—–]/.test(p)) { prev[prev.length - 1] = last + ' ' + p; continue; }     // attribution on its own line
    if (prev && /^\(.*\)$/.test(p)) { prev.push(p); continue; }                              // Hatcher's comment on the quote above
    const open = prev && !attributed(prev.join(' ')) && !/^Note:/.test(last) && (   // the quote above is still unfinished
      /^[a-z]/.test(p) ||                                    // continues mid-sentence
      !/[.!?…”"’)\]]\s*$/.test(last) ||                       // previous line has no end punctuation (a verse line)
      (/^[“"]/.test(last) && /^[“"]/.test(p)) ||             // a dialogue continuing
      (last.length < 80 && attributed(p)));                  // a short line finished by the next, attributed one
    if (open) prev.push(p); else quotes.push([p]);
  }
  return '#### Quotations\n' + quotes.map((q) => q.join('\n').split('\n').map((l) => `> ${l}`).join('\n')).join('\n>\n');
}

// remove Walker's element lines (***HEAVEN*** / ***OVER*** / ***EARTH***), with or without the *** dividers around them
function stripElements(md) {
  if (SETTINGS.walkerElements) return md;
  return md.replace(/^(?:\*\*\*\n)?\*\*\*[A-Z]+\*\*\*\n\*\*\*OVER\*\*\*\n\*\*\*[A-Z]+\*\*\*\n(?:\*\*\*\n)?/m, '');
}

// put the Trigrams part just before the Lines (or at the end when no line is changing)
function withTrigrams(text, trig) {
  if (!trig) return text;
  const i = text.indexOf('#### Lines');
  return i < 0 ? text + '\n' + trig : text.slice(0, i) + trig + '\n' + text.slice(i);
}

// DeKorne: his summary (or whole essay) on the hexagram, then the Notes and Paraphrases of each changing line.
function dekorneBlock(md, lines, allSix, star = null, also = null) {
  const out = [];
  const notes = section(md, 'Notes and Paraphrases', 4);
  if (notes && SETTINGS.dekorneEssay === true) out.push('#### Notes and Paraphrases\n' + notes);
  else if (notes && (SETTINGS.dekorneSummary || SETTINGS.dekorneEssay === 'link')) {
    const keep = notes.split(/\n\s*\n/).filter((p) => /^(?:==\S+?)?\*\*(?:Judgment:|The Superior Man|The Image\b)/iu.test(p.trim()));
    const link = SETTINGS.dekorneEssay === 'link' ? `\n\n[[${SETTINGS.dekornePath(+((md.match(/^hexagram:\s*(\d+)/m) || [])[1])).replace(/\.md$/, '')}#Notes and Paraphrases|→ DeKorne’s full note]]` : '';
    if (keep.length || link) out.push('#### Summary\n' + keep.join('\n\n') + link);
  }
  const lineNotes = dekorneLines(md, lines, allSix, star, also);
  if (lineNotes) out.push(lineNotes);
  return out.join('\n');
}

// DeKorne's notes for the given lines, under the main or the resulting hexagram
function dekorneLines(md, lines, allSix, star = null, also = null) {
  if (!SETTINGS.dekorneLineNotes || !lines.length) return '';
  const wanted = lines.map((n) => `${ORD[n - 1]} LINE`);
  if (allSix && section(md, 'Special Note', 4)) wanted.push('Special Note');
  const entries = wanted.map((t) => {
    const body = t === 'Special Note' ? section(md, t, 4) : section(section(md, t, 5) || '', 'Notes and Paraphrases', 6);
    const name = t === 'Special Note' ? 'ALL LINES' : t;
    return `##### ${name}${lineMark(name, star, also)}\n${body || '*(not found in source note)*'}`;
  });
  return '#### Lines\n' + entries.join('\n');
}

// After a line's heading: ★ for the line that leads, • for the other line to read
function lineMark(heading, star, also) {
  if (heading === (star === 'ALL' ? 'ALL LINES' : star ? `${ORD[star - 1]} LINE` : null)) return ' ★';
  return also && heading === `${ORD[also - 1]} LINE` ? ' •' : '';
}

function block(md, parts, lines, allSix, star = null, notes = null, also = null) {
  const out = [];
  for (const p of parts) {
    const s = section(md, p, 4);
    if (s) out.push(`#### ${p}\n${s}` + (notes && p === 'Judgment' && notes.judgment.length ? '\n\n' + noteText(notes.judgment) : ''));
  }
  if (lines.length) {
    const wanted = lines.map((n) => `${ORD[n - 1]} LINE`);
    if (allSix && section(md, 'ALL LINES', 5)) wanted.push('ALL LINES');
    const entries = wanted.map((t) => {
      const n = ORD.indexOf(t.replace(' LINE', '')) + 1;
      const lineNotes = notes && n > 0 && notes.lines[n] ? '\n\n' + noteText(notes.lines[n]) : '';
      return `##### ${t}${lineMark(t, star, also)}\n${hatcherLabel(section(md, t, 5) || '*(not found in source note)*')}${lineNotes}`;
    });
    out.push('#### Lines\n' + entries.join('\n'));
  }
  return out.join('\n');
}

// the order the authors appear in, in both hexagrams: easiest to hardest, with Reifler leading
export const AUTHORS = ['Reifler', 'Walker', 'DeKorne', 'Hatcher'];
function inOrder(md) {
  const place = (part) => AUTHORS.findIndex((a) => part.startsWith(`### ${a}\n`));
  return md.split(/^(?=### )/m).sort((a, b) => place(a) - place(b)).map((p) => p.trimEnd()).join('\n');
}

export async function buildReading(castText, read, given = null) {
  const { hex, lines } = parseCast(castText);
  const result = lines.length ? transform(hex, lines) : null;
  const walker = await read(SETTINGS.walkerPath(hex));
  const reifler = await read(SETTINGS.reiflerPath(hex));
  const hatcher = await read(SETTINGS.hatcherPath(hex));
  const missing = [];
  if (!reifler) missing.push(SETTINGS.reiflerPath(hex));
  if (!hatcher) missing.push(SETTINGS.hatcherPath(hex));
  const allSix = lines.length === 6;
  const focus = SETTINGS.showFocus ? focusPlan(hex, lines) : {};
  const primaryLines = (lines.length === 4 || lines.length === 5) && !SETTINGS.showChangingLinesWith4or5 ? [] : lines;
  // a typed cast is drawn from its hexagram and changing lines (changing yang = 9, changing yin = 6)
  const values = given || linesOf(hex).split('').map((b, i) => (b === '1' ? (lines.includes(i + 1) ? 9 : 7) : (lines.includes(i + 1) ? 6 : 8)));
  const out = [];
  if (walker) out.push(`### Walker\n${nameLine(walker, hex)}\n` + block(stripElements(walker), SETTINGS.walkerParts, primaryLines, allSix, focus.star, null, focus.also));
  if (reifler) out.push(`### Reifler\n${nameLine(reifler, hex)}\n` + block(reifler, SETTINGS.reiflerParts, primaryLines, allSix, focus.star, null, focus.also));
  const trig = hatcher && SETTINGS.hatcherTrigrams ? await trigramSection(hex, read) : '';
  if (hatcher) out.push(`### Hatcher\n${nameLine(hatcher, hex)}\n` +
    withTrigrams(block(hatcher, SETTINGS.hatcherParts, primaryLines, allSix, focus.star, SETTINGS.hatcherNotes ? hatcherNotes(hatcher) : null, focus.also), trig) +
    (SETTINGS.hatcherQuotations && quotations(hatcher) ? '\n' + quotations(hatcher) : ''));
  const dekorne = SETTINGS.dekorne ? await read(SETTINGS.dekornePath(hex)) : null;
  if (dekorne) out.push(`### DeKorne\n${nameLine(dekorne, hex)}\n` + dekorneBlock(dekorne, primaryLines, allSix, focus.star, focus.also));

  if (result && (SETTINGS.resultingReiflerParts.length || SETTINGS.resultingHatcherParts.length)) {
    out.push(`## Resulting hexagram: ${result}`);
    const w2 = await read(SETTINGS.walkerPath(result));
    if (w2 && SETTINGS.resultingWalkerParts.length) out.push(`### Walker\n${nameLine(w2, result)}\n` + block(stripElements(w2), SETTINGS.resultingWalkerParts, focus.resultLines || [], false, focus.resultStar, null, focus.resultAlso));
    const r2 = await read(SETTINGS.reiflerPath(result));
    const h2 = await read(SETTINGS.hatcherPath(result));
    if (r2 && SETTINGS.resultingReiflerParts.length) out.push(`### Reifler\n${nameLine(r2, result)}\n` + block(r2, SETTINGS.resultingReiflerParts, focus.resultLines || [], false, focus.resultStar, null, focus.resultAlso));
    if (h2 && SETTINGS.resultingHatcherParts.length) out.push(`### Hatcher\n${nameLine(h2, result)}\n` + block(h2, SETTINGS.resultingHatcherParts, focus.resultLines || [], false, focus.resultStar,
      SETTINGS.hatcherNotes ? hatcherNotes(h2) : null, focus.resultAlso) +
      (SETTINGS.resultingHatcherQuotations && quotations(h2) ? '\n' + quotations(h2) : ''));
    if (!h2 && SETTINGS.resultingHatcherParts.length) out.push(`### Hatcher\n*${SETTINGS.hatcherPath(result)} could not be read.*`);
    const d2 = SETTINGS.dekorne && SETTINGS.resultingDekorneJudgment ? await read(SETTINGS.dekornePath(result)) : null;
    const dj = d2 && (d2.match(/^(?:==\S+?)?\*\*Judgment:.*$/mu) || [])[0];
    const dl = d2 ? dekorneLines(d2, focus.resultLines || [], false, focus.resultStar, focus.resultAlso) : '';   // the lines to read here
    if (dj || dl) out.push(`### DeKorne\n${nameLine(d2, result)}\n${[dj, dl].filter(Boolean).join('\n\n')}`);
  }
  const tidy = (s) => s.replace(/\n{3,}/g, '\n\n').trim();
  const [main, after = ''] = out.join('\n').split(/^## Resulting hexagram: \d+$/m).map((s) => tidy(inOrder(s)));
  const name = async (n) => { const md = await read(SETTINGS.walkerPath(n)); return { n, title: await walkerTitle(n, read), ...chineseName(md, n) }; };
  // `leads`: the focus rules point to the resulting hexagram
  const n = lines.length, leads = !!result && ((n === 3 && !lines.includes(1)) || n === 4 || n === 5 || (n === 6 && hex > 2));
  return { cast: [hex, ...lines].join('.'), hex, lines, values, focus, leads, both: n === 3 && !leads, missing,
    main, primary: await name(hex), result: result && { ...(await name(result)), text: after, bits: linesOf(result) } };
}

// The lower and upper trigram of a hexagram, with each one's note, and its lines from the bottom up (7 solid, 8 broken)
export const trigramsOf = (n) => KW[n - 1].map((name) => { const [file, symbol] = TRIGRAM_NOTE[name]; return { name, symbol, file, title: file.split(' - ')[2] }; });
export const valuesOf = (n) => [...linesOf(n)].map((b) => (b === '1' ? 7 : 8));
