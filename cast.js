// The casting page: a question, three coins tapped six times (yarrow odds), your own coins, or a typed cast.
import { hexagram, esc } from './app.js?v=myby54hq';
import { castFromValues, castLine, randInt } from './reading.js?v=myby54hq';

const moving = (v) => v === 6 || v === 9;
const score = (faces) => faces.reduce((sum, heads) => sum + (heads ? 3 : 2), 0);
// kept while the page is open, so a half-finished cast survives a visit to a reading
const S = { mode: 'yarrow', question: '', vals: [], faces: [true, true, true], turns: [0, 0, 0] };

// The line is drawn first, with yarrow odds, and then the coins land to match it: 0 to 3 heads make 6 to 9.
function toss() {
  const value = castLine('yarrow'), faces = [0, 1, 2].map((i) => i < value - 6);
  for (let i = 2; i > 0; i--) { const j = randInt(i + 1); [faces[i], faces[j]] = [faces[j], faces[i]]; }
  return faces;
}

// "39.5" as typed, with spaces or commas allowed; null when it is not a cast
export function tidyCast(text) {
  const [hex, ...lines] = text.trim().split(/[.,\s]+/).filter(Boolean).map(Number);
  if (!Number.isInteger(hex) || hex < 1 || hex > 64 || lines.some((n) => !Number.isInteger(n) || n < 1 || n > 6)) return null;
  return [hex, ...[...new Set(lines)].sort()].join('.');
}

// a round coin with a square hole: heads has four characters, tails has two
function coinFace(chars, side) {
  const at = chars.length === 4 ? [[50, 24], [50, 86], [81, 56], [19, 56]] : [[81, 56], [19, 56]];
  return `<span class="face ${side}"><svg viewBox="0 0 100 100" aria-hidden="true"><path class="metal" fill-rule="evenodd" d="M50 2a48 48 0 1 0 0 96a48 48 0 1 0 0-96zM39 39h22v22h-22z"/><circle class="rim" cx="50" cy="50" r="44"/><rect class="rim" x="36" y="36" width="28" height="28"/>${at.map(([x, y], i) => `<text x="${x}" y="${y}">${chars[i]}</text>`).join('')}</svg></span>`;
}

// `titles` maps hexagram numbers to names; `open(cast, question)` shows the reading
export function showCast(root, t, titles, open) {
  const c = t.cast, fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);
  const line = (v) => (v % 2 ? t.solid : t.broken) + (moving(v) ? `, ${t.changing}` : '');
  root.innerHTML = `<h1 tabindex="-1">${esc(c.title)}</h1><p class="lead">${esc(c.lead)}</p>
<label class="ask"><span>${esc(c.question)}</span><textarea rows="1" maxlength="500"></textarea><small>${esc(c.private)}</small></label>
<div class="modes" role="group" aria-label="${esc(c.how)}">${['yarrow', 'own'].map((m) => `<button type="button" data-mode="${m}">${esc(c.modes[m])}</button>`).join('')}</div>
<div class="figure"></div>
<div class="coins">${[0, 1, 2].map((i) => `<button type="button" class="coin" data-coin="${i}">${coinFace('周易通寶', 'h')}${coinFace('陰陽', 't')}</button>`).join('')}</div>
<p class="say" role="status"></p><div class="row"></div>
<form class="typed" novalidate><label for="typed">${esc(c.typed)}</label><div><input id="typed" inputmode="decimal" autocomplete="off" placeholder="39.5" aria-describedby="typed-note"><button type="submit">${esc(c.show)}</button></div><p id="typed-note" role="status">${esc(c.typedHelp)}</p></form>`;
  const $ = (s) => root.querySelector(s), coins = [...root.querySelectorAll('.coin')], ask = $('textarea');
  let busy = false;
  ask.value = S.question;
  ask.oninput = () => { S.question = ask.value; };

  const place = () => coins.forEach((b, i) => {
    b.style.transform = `rotateY(${S.turns[i] * 360 + (S.faces[i] ? 0 : 180)}deg)`;
    b.setAttribute('aria-label', S.mode === 'own' ? fill(S.faces[i] ? c.coinHeads : c.coinTails, { n: i + 1 }) : c.toss);
  });
  const act = (label, run, main) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label; b.className = main ? 'main' : ''; b.onclick = run;
    return b;
  };
  const restart = () => { S.vals = []; draw(); coins[0].focus({ preventScroll: true }); };

  function draw() {
    const n = S.vals.length, done = n === 6, own = S.mode === 'own', cast = done ? castFromValues(S.vals) : null;
    for (const b of root.querySelectorAll('.modes button')) b.setAttribute('aria-pressed', b.dataset.mode === S.mode);
    $('.figure').innerHTML = hexagram([...S.vals, ...Array(6 - n).fill(0)], null, fill(c.progress, { n }), true);
    root.classList.toggle('done', done);
    place();
    const last = n ? fill(c.lineIs, { line: esc(c.lines[n - 1]), kind: `<b>${esc(line(S.vals[n - 1]))}</b>` }) : '';
    $('.say').innerHTML = done ? `<strong class="name">${esc(`${cast} ${titles[parseInt(cast, 10)] || ''}`)}</strong><span class="last">${last}</span>`
      : own ? `${last ? `${last}<br>` : ''}${esc(c.match)} ${fill(c.wouldBe, { line: esc(c.lines[n]), kind: `<b>${esc(line(score(S.faces)))}</b>` })}`
        : n ? `${last}<br>${esc(fill(c.next, { n: n + 1 }))}` : esc(c.first);
    const row = [];
    if (done) row.push(act(c.open, () => { const q = S.question.trim(); S.vals = []; S.question = ''; open(cast, q); }, true));
    else if (own) row.push(act(fill(c.add, { n: n + 1 }), () => { S.vals.push(score(S.faces)); draw(); $('.row .main').focus({ preventScroll: true }); }, true));
    if (n && own) row.push(act(c.undo, () => { S.vals.pop(); draw(); $('.row button').focus({ preventScroll: true }); }));
    if (n) row.push(act(c.restart, restart));
    $('.row').replaceChildren(...row);
  }

  for (const b of root.querySelectorAll('.modes button')) b.onclick = () => { if (!busy && S.mode !== b.dataset.mode) { S.mode = b.dataset.mode; S.vals = []; S.faces = [true, true, true]; draw(); } };
  coins.forEach((b, i) => {
    b.onclick = () => {
      if (busy || S.vals.length === 6) return;
      if (S.mode === 'own') { S.faces[i] = !S.faces[i]; draw(); return; }
      busy = true;
      S.faces = toss(); S.turns = S.turns.map((x) => x + 1);                 // one turn, a half more or less when the coin changes face
      S.vals.push(score(S.faces));
      $('.say').textContent = c.turning; $('.row').replaceChildren(); place();
      // Until the coins have landed they can't be pressed, so a tap never starts a toss nobody sees.
      $('.coins').classList.add('turning');
      const landed = Promise.allSettled(coins.flatMap((x) => x.getAnimations()).map((a) => a.finished));
      Promise.race([landed, new Promise((r) => { setTimeout(r, 800); })]).then(() => {
        busy = false;
        $('.coins').classList.remove('turning');
        if (!root.contains(b)) return;                                     // the page was left while the coins turned
        draw();
        if (S.vals.length === 6) { const b = $('.row .main'); b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); }
      });
    };
  });
  $('.typed').onsubmit = (e) => {
    e.preventDefault();
    const cast = tidyCast($('#typed').value);
    $('#typed').setAttribute('aria-invalid', !cast);
    $('#typed-note').textContent = cast ? c.typedHelp : c.typedWrong;
    $('#typed-note').classList.toggle('wrong', !cast);
    if (cast) { const q = S.question.trim(); S.question = ''; open(cast, q); } else $('#typed').focus();
  };
  draw();
}
