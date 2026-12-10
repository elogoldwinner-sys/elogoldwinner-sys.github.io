/* Car Arena questions. All questions come live from LingoBite Play: the public vocabulary sets (visibility = public), read with a
   read-only GET and the same public key the Play site itself ships. Nothing is written. There is no separate question bank here:
   a set that is new or edited in Play shows up the next time the game loads. If the sets cannot be loaded, the game gives items
   from pads directly (no question) instead of inventing questions. */
const URL = 'https://xjqdwehwdkscticckjwo.supabase.co/rest/v1/content_sets';
const KEY = 'sb_publishable_SN4K06oq7xljgC3-UOPgRA_ZWzwS7Lw';
const AR = /[\u0600-\u06ff]/;
const fix = (s, cap) => cap ? s.charAt(0).toUpperCase() + s.slice(1) : s.charAt(0).toLowerCase() + s.slice(1);
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const norm = (s) => (s || '').toLowerCase().replace(/[^a-z\u0600-\u06ff' ]/g, '').trim();
/* picture questions: a definition that names a thing ("a white powder...", "a room where...") means a concrete noun whose
   picture alone can be the question; blank sentences and opposite/abstract definitions keep the text under the picture.
   The item's own pictureOnly flag (set in Play) wins when present. */
const picOnlyDefault = (i) => { const c = String(i.clue || '').trim().toLowerCase(); if (!c || c.includes('___') || /opposite of/.test(c)) return false; return /^(a|an|the)\s+\w/.test(c); };
const picOnly = (i) => !!(i.image || i.imageUrl) && (i.pictureOnly != null ? !!i.pictureOnly : picOnlyDefault(i));
const SUF = ['ing', 'ed', 'ly', 'tion', 'sion', 'ment', 'ness', 'ful', 'less', 'able', 'ous', 'ive', 'er', 'or', 'ist', 'y', 's'];
const sufOf = (w) => SUF.find((x) => w.length > x.length + 2 && w.endsWith(x)) || '';
const lcp = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
/* "a ___" / "an ___" with a singular answer rules out plural-looking candidates (penguins) */
const pluralBad = (clue, answer, cand) => /\b(a|an)\s*_+/.test(clue) && !norm(answer).endsWith('s') && norm(cand).endsWith('s') && !/(ss|us|is)$/.test(norm(cand));
/* a candidate is rejected when it looks like the answer (same stem), is named in the clue or its hint, and is scored by
   word count, length and ending so the options look alike (a noun among nouns, a "-ing" among "-ing" words) */
function pickWrong(item, terms) {
  const a = norm(item.term), clue = norm(item.clue), aw = a.split(' ').length, bad = [];
  const scored = [];
  for (const t of terms) {
    const n = norm(t); if (!n || n === a) continue;
    if (n.split(' ').length !== aw) continue;
    if (clue.split(' ').includes(n) || clue.includes(' ' + n + ' ')) continue;                // named in the sentence or its hint
    if (lcp(a, n) >= 4 || (a.length > 4 && n.length > 4 && (a.includes(n) || n.includes(a)))) continue;   // same stem: tidy / untidy
    if (/\b(a|an)\s*_+/.test(item.clue) && !a.endsWith('s') && n.endsWith('s') && !/(ss|us|is)$/.test(n)) continue;   // "a ___": no plural candidates (penguins)
    let s = 0; s -= Math.abs(a.length - n.length); const sa = sufOf(a), sn = sufOf(n), NOUNY = ['ist', 'or', 'er', 'tion', 'sion', 'ment', 'ness'];
    if (sa === sn) s += 3; else if (sa && sn) s -= 2; if (NOUNY.includes(sa) !== NOUNY.includes(sn)) s -= 3; if (a[0] === n[0]) s -= 1;
    scored.push([s + Math.random() * 1.5, t]);
  }
  if (scored.length < 3) return null;
  scored.sort((x, y) => y[0] - x[0]);
  const top = scored.slice(0, 6).map((x) => x[1]); return shuffle(top).slice(0, 3);
}
export function fromSets(sets) {
  const out = [];
  for (const st of sets) {
    const its = (st.items || []).filter((i) => i && i.clue && i.term && i.clue.includes('___') && i.clue.length < 130 && i.term.length < 28 && !AR.test(i.clue + i.term));
    const terms = [...new Set(its.map((i) => i.term))];
    for (const i of its) {
      const given = (i.wrong || []).filter((w) => w && !AR.test(w));        // optional "wrong" answers on an item win when a set carries them
      const w = given.length >= 3 ? given.slice(0, 3) : pickWrong(i, terms); if (!w) continue;
      out.push({ q: i.clue, a: i.term, w, set: st.title, blank: true, img: i.imageUrl || '', po: picOnly(i) });
    }
  }
  return out;
}
/* Embedded in LingoBite Play: the parent page sends the chosen set's items. Every set type works: a blank sentence (clue has ___) keeps
   the old behaviour; any other item is asked as clue -> term (Arabic and English both fine). Wrong answers: the item's own wrong[] first, then
   look-alike terms from the same set, and as a last resort any other terms of the set. */
export function fromItems(items, title, poolItems) {
  const its = (items || []).filter((i) => i && i.clue && i.term && String(i.clue).length < 220 && String(i.term).length < 48);
  const terms = [...new Set((poolItems && poolItems.length ? poolItems : its).filter((i) => i && i.term).map((i) => String(i.term)))];
  const out = [];
  for (const i of its) {
    const blank = String(i.clue).includes('___');
    const given = [...new Set((i.wrong || []).map(String).filter((w) => w && w !== i.term))];
    let w = given.length >= 3 ? given.slice(0, 3) : pickWrong(i, terms);
    if (!w) { const rest = terms.filter((t) => norm(t) !== norm(i.term)); const gram = rest.filter((t) => !pluralBad(String(i.clue), String(i.term), t)); const src = gram.length >= 3 ? gram : rest; if (src.length < 3) continue; w = shuffle(src).slice(0, 3); }
    out.push({ q: String(i.clue), a: String(i.term), w, set: title || '', blank, img: i.image || i.imageUrl || '', po: picOnly(i) });
  }
  return out;
}
export class Questions {
  constructor() { this.pool = []; this.deck = []; this.source = 'none'; this.sets = 0; }
  async loadLive() {
    try {
      const r = await fetch(URL + '?select=title,items&visibility=eq.public&skill=eq.vocabulary&order=updated_at.desc&limit=200', { headers: { apikey: KEY } });
      if (!r.ok) return; const sets = await r.json(), q = fromSets(sets);
      if (q.length) { this.pool = q; this.deck = []; this.source = 'live'; this.sets = sets.length; }
    } catch (e) { /* no network: the game falls back to direct pickups */ }
  }
  setPool(pool) { this.pool = pool; this.deck = []; this.source = 'parent'; }
  ready() { return this.pool.length > 0; }
  next() {
    if (!this.deck.length) this.deck = shuffle(this.pool.slice());
    const it = this.deck.pop(), cap = it.q.trimStart().startsWith('___');
    const pic = it.po && it.img;   // picture-only: the image is the question, a generic line replaces the text
    const qq = pic ? (AR.test(String(it.a)) ? 'ما هذا؟' : 'What is this?') : it.q;
    const a = (pic || it.blank === false) ? it.a : fix(it.a, cap), opts = shuffle([a, ...it.w.map((x) => (pic || it.blank === false) ? x : fix(x, cap))]);
    return { q: qq, opts, correct: opts.indexOf(a), set: it.set, img: it.img || '' };
  }
}
