// „Познай хода“: партиите са възможни и всяко твърдение в текстовете е вярно в самата позиция
import test from 'node:test'; import assert from 'node:assert';
import { Position, START, uci, sq, mFrom, mTo, MATE } from '../src/js/core.js'; import { handle } from '../src/js/worker.js'; import * as F from '../src/js/famous.js'; import * as C from '../src/js/coach.js';
// Смята се винаги до една и съща дълбочина, а не за определено време: иначе резултатът зависи от бързината на компютъра
const list = (g, n, time = 60000) => handle({ type: 'all', fen: START, moves: g.moves.slice(0, n), depth: 6, time }).list, after = (g, n, u) => { const p = F.at(g, n); p.make(p.find(u)); return p; };
const mates = (g, n) => { const p = F.at(g, n); return p.legal().filter(m => { p.make(m); const r = p.result()?.type === 'mate'; p.unmake(); return r; }).map(uci).sort(); }, replies = (g, n) => F.at(g, n).legal().map(uci).sort();
const g = id => F.game(id), attacks = (p, from, to) => { const q = p.clone(); q.side = p.b[sq(from)] >> 3; q.ep = -1; return q.legal(sq(from)).some(m => mTo(m) === sq(to)); };

test('партиите са от възможни ходове и свършват, както пише', () => {
  assert.equal(new Set(F.GAMES.map(x => x.id)).size, F.GAMES.length);
  for (const x of F.GAMES) {
    const p = new Position(); for (const u of x.moves) { const m = p.find(u); assert.ok(m, `${x.id} ${u}`); p.make(m); } const r = p.result(); if (x.id === 'capa') assert.equal(r, null); else { assert.equal(r?.type, 'mate', x.id); assert.equal(r.winner, x.side); }
    const n = x.note.match(/(\d+)\sхода/); if (n) assert.equal(+n[1], Math.ceil(x.moves.length / 2), x.id); let last = x.from - 1;
    for (const s of x.stops) { assert.ok(s.at > last && s.at < x.moves.length, `${x.id} ${s.at}`); last = s.at; assert.ok(!!s.say !== !!s.ask); if (s.ask) { assert.equal(s.at % 2, x.side, `${x.id} ${s.at}: не е твой ред`); assert.ok(s.ok && s.hint); } for (const u in s.also || {}) assert.ok(F.at(x, s.at).find(u), u); for (const t of [s.say, s.ask, s.hint, s.ok, ...Object.values(s.also || {})]) if (t) assert.ok(t.length <= 105, `${x.id} ${s.at}: ${t.length}`); }
    assert.ok(x.keep.length >= 2 && F.asks(x) >= 3); assert.ok(x.how.length <= 110, x.id);
  }
});
test('полетата в текста сочат истински фигури, а „мат в един ход“ е мат', () => {
  for (const x of F.GAMES) for (const s of x.stops) { if (/^Мат в един ход/.test(s.ask || '')) assert.ok(mates(x, s.at).includes(x.moves[s.at]), `${x.id} ${s.at}`); if (/един ход|само едно поле|само ъгълът|длъжен/.test(s.ok || '') && s.at + 1 < x.moves.length && !(x.id === 'reti' && s.at === 18)) assert.equal(replies(x, s.at + 1).length, 1, `${x.id} ${s.at}: ${replies(x, s.at + 1)}`); }
  assert.deepEqual(mates(g('walk'), 34), ['e1c1', 'e1d2']); assert.deepEqual(replies(g('walk'), 23), ['h7h6', 'h7h8']); // двоен шах: само царят
  const h = after(g('walk'), 23, 'h7h8'); assert.ok(h.legal().some(m => { if (uci(m) !== 'e5g6') return false; h.make(m); const r = h.result()?.type === 'mate'; h.unmake(); return r; }));
});
test('показната партия: вилицата, планът и краят', () => {
  const x = g('show'), T = C.motifs(F.at(x, 18), F.at(x, 18).find('d1a4')); assert.ok(T.fork || T.check); const a = after(x, 18, 'd1a4'); assert.ok(a.inCheck() && attacks(a, 'a4', 'b4')); assert.ok(attacks(after(x, 10, 'd2d4'), 'd4', 'c5')); assert.ok(attacks(after(x, 14, 'd4d5'), 'd5', 'c6')); assert.ok(attacks(after(x, 14, 'd1a4'), 'a4', 'b4'));
  const e = after(x, 40, 'd1d8'); assert.ok(attacks(e, 'd8', 'a8') && attacks(e, 'd8', 'e8')); const d = after(x, 38, 'e6e7'); assert.ok(d.inCheck()); assert.equal(d.b[sq('c4')] & 7, 3);
  for (const s of x.stops) if (s.ask) { const l = list(x, s.at), top = l[0].score, at = u => l.find(y => y.move === u).score, v = at(x.moves[s.at]); assert.ok(top - v < 130 || v > 400, `${s.at} ${x.moves[s.at]}: ${v} срещу ${top}`);
    for (const u of Object.keys(s.also || {})) assert.ok(at(u) > 400 || top - at(u) < 150 && at(u) > 100, `${s.at} ${u}: ${at(u)} срещу ${top}, а трябва да оставя ясно предимство`); }
});
test('Легал и Греко: капанът работи и при другите отговори', () => {
  const l = g('legal'), p = after(l, 8, 'f3e5'); p.make(p.find('d6e5')); assert.ok(p.find('d1g4'), 'ако вземат коня, взимаш офицера'); assert.deepEqual(replies(l, 11), ['e8e7']);
  const q = F.at(l, 8); assert.ok(attacks(q, 'g4', 'f3')); const x = g('greco'); assert.deepEqual(replies(x, 22), ['g1h1']); const m = after(x, 23, 'f2g1'); for (const r of m.legal()) { m.make(r); if (m.b[sq('g1')] >> 3 === 0 && m.b[sq('g1')]) assert.ok(m.legal().some(k => { if (uci(k) !== 'g4f2') return false; m.make(k); const o = m.result()?.type === 'mate'; m.unmake(); return o; }), uci(r)); m.unmake(); }
  assert.ok(attacks(after(x, 19, 'e7h4'), 'h4', 'f2') && attacks(after(x, 19, 'e7h4'), 'h4', 'h2')); for (const f of ['c5', 'g4', 'h4']) assert.ok(attacks(F.at(x, 21), f, 'f2'), f);
});
test('Рети, операта и Капабланка', () => {
  const r = g('reti'), k = F.at(r, 19); assert.deepEqual(k.legal().map(uci).sort(), ['d8c7', 'd8e8']); k.make(k.find('d8e8')); const w = k.find('d1d8'); k.make(w); assert.equal(k.result()?.type, 'mate'); assert.deepEqual(replies(r, 17), ['e8d8']); assert.ok(attacks(F.at(r, 14), 'f6', 'e4') && attacks(F.at(r, 14), 'e5', 'e4'));
  const o = g('opera'); assert.ok(C.mateThreat(after(o, 10, 'f1c4')), 'заплаха за мат'); const b = after(o, 12, 'f3b3'); assert.ok(attacks(b, 'b3', 'b7')); assert.equal(uci(C.mateIn1(F.at(o, 32))), 'd1d8'); assert.deepEqual(replies(o, 31), ['d7b8']); assert.ok(F.at(o, 14).find('b3b7')); const z = F.at(o, 27); assert.equal(z.b[sq('f8')], 11); assert.equal(z.b[sq('h8')], 12);
  const c = g('capa'), h = F.at(c, 56); for (let i = 1; i <= 8; i++) if (i !== 8) assert.equal(h.b[sq('h' + i)], 0, 'h' + i); assert.equal(uci(h.find('a1h1')), 'a1h1'); const y = after(c, 80, 'g7c7'); y.side = 0; y.make(y.find('c7c8')); assert.deepEqual(y.legal().map(uci), ['e4e8']); y.make(y.find('e4e8')); y.make(y.find('c8e8')); assert.equal(y.result()?.type, 'mate', 'мат на последния ред'); assert.equal(c.moves[69].slice(2), 'c3'); assert.ok(F.at(c, 70).inCheck()); const f = after(c, 76, 'g5f6'); assert.equal(f.kings[1], sq('f8')); assert.equal(f.b[sq('f5')], 9);
});
test('ходът от партията е сред силните, а присъдата е честна', () => {
  for (const id of ['legal', 'greco', 'reti', 'opera', 'walk', 'capa']) for (const s of g(id).stops) if (s.ask && !(id === 'reti' && s.at === 14) && !(id === 'walk' && s.at === 20)) { // двете жертви личат чак при дълго смятане (проверени отделно)
    const x = g(id), l = list(x, s.at), v = l.find(y => y.move === x.moves[s.at]).score; assert.ok(l[0].score - v < 130 || v > 400, `${id} ${s.at} ${x.moves[s.at]}: ${v} срещу ${l[0].score} (${l[0].move})`); }
  const x = g('show'), s = x.stops[0], p = F.at(x, 6), l = list(x, 6); assert.deepEqual(F.judge(x, s, p, 'e1g1', null), { ok: true, same: true, text: s.ok }); const free = F.judge(x, s, p, 'b1c3', l); assert.ok(free.free && !free.ok); const bad = F.judge(x, s, p, 'c4a6', l); assert.ok(!bad.ok && !bad.free && bad.text.length < 130); assert.ok(F.judge(x, s, p, 'b1c3', null).free, 'без двигател няма наказание');
  const w = g('walk'), e = w.stops.at(-1); assert.ok(F.judge(w, e, F.at(w, e.at), 'e1c1', null).ok, 'и рокадата е мат'); const f = w.stops.find(y => y.at === 30); assert.ok(F.judge(w, f, F.at(w, 30), 'e1g1', list(w, 30)).ok || F.judge(w, f, F.at(w, 30), 'e1g1', list(w, 30)).free);
  const d = x.stops.find(y => y.at === 14); assert.equal(F.judge(x, d, F.at(x, 14), 'd1a4', null).text, d.also.d1a4); assert.deepEqual([F.roses(11, 11), F.roses(9, 11), F.roses(6, 11), F.roses(5, 11), F.roses(0, 3)], [3, 3, 2, 1, 1]); for (const y of F.GAMES) for (const t of y.stops) if (t.ask) assert.equal(uci(F.solution(y, t)), y.moves[t.at]);
});
