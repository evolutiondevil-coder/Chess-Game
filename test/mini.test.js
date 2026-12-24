// Мини игрите: правила, противник, обяснения и нива
import test from 'node:test'; import assert from 'node:assert';
import { Position, uci, sq, nm, mFrom, mPromo } from '../src/js/core.js'; import { handle } from '../src/js/worker.js'; import * as M from '../src/js/mini.js'; import { S, points, reset } from '../src/js/store.js';
const seeded = (s = 7) => () => { s = s * 16807 % 2147483647; return s / 2147483647; }, P0 = f => new Position(f + ' w - - 0 1');

test('кой печели', () => {
  const a = P0('8/P7/8/8/8/8/7p/8'), m = M.moves(a).find(m => uci(m) === 'a7a8q'); assert.equal(M.moves(a).filter(mPromo).length, 1); assert.equal(M.outcome(a), null); a.make(m); assert.deepEqual(M.outcome(a, m), { winner: 0, why: 'end' });
  const b = P0('8/8/8/8/8/2p5/8/1N6'), t = b.find('b1c3'); b.make(t); assert.deepEqual(M.outcome(b, t), { winner: 0, why: 'all' });
  const c = P0('8/8/8/8/p7/P7/8/8'); assert.deepEqual(M.outcome(c), { winner: 1, why: 'stuck' });
});
test('свободна пешка и ходове до края', () => {
  const p = P0('8/1p6/8/P2P4/8/8/7P/8'); assert.equal(M.free(p, sq('a5')), false); assert.equal(M.free(p, sq('d5')), true); assert.equal(M.left(sq('d5'), 0), 3); assert.equal(M.left(sq('h2'), 0), 5); assert.equal(M.left(sq('b7'), 1), 5); assert.equal(M.left(sq('b2'), 1), 1);
});
test('нивата са записани правилно и първите могат да се спечелят и срещу безгрешна игра', () => {
  for (const g of M.MINIS) { assert.equal(g.lv.length, 3); for (const [i, l] of g.lv.entries()) { const p = new Position(l.fen); assert.equal(M.outcome(p), null); if (g.id === 'queen' && i || g.id === 'pawns' && i) continue; const v = new M.Mini().all(p, { depth: 40, time: 6000 })[0].v * (p.side ? -1 : 1); assert.ok(v > 9000, `${g.id} ${i + 1}: ${v}`); } }
});
test('противникът взема победата и не я подарява веднага', () => {
  const e = new M.Mini(), win = new Position('8/8/8/8/8/8/p6P/8 b - - 0 1'); for (let i = 0; i < 20; i++) assert.equal(uci(M.pick(e, win, [2, 1])), 'a2a1q');
  const p = new Position('8/P1p5/1p6/8/8/8/8/8 b - - 0 1'); assert.ok(M.pick(e, p, [2, 1])); // всичко губи, но пак има ход
  const n = new Position('8/2p1p3/8/8/3N4/8/8/8 b - - 0 1'), rnd = seeded(); for (let i = 0; i < 30; i++) { const m = M.pick(e, n, [2, 1], rnd); n.make(m); assert.ok(!M.moves(n).some(x => { n.make(x); const o = M.outcome(n, x); n.unmake(); return o?.winner === 0; })); n.unmake(); }
});
test('цели игри: обясненията са пълни и всяка игра свършва', () => {
  const rnd = seeded(11), said = new Set();
  for (const g of M.MINIS) for (const l of g.lv) for (let k = 0; k < 4; k++) {
    const p = new Position(l.fen), e = new M.Mini(); let last = 0, n = 0, o;
    while (!(o = M.outcome(p, last))) { assert.ok(++n < 150, 'безкрайна игра ' + g.id); const fen = p.fen(); if (!p.side) { const c = M.comment(p); assert.ok(c.text && !/undefined|null|NaN/.test(c.text), c.text); assert.ok(c.text.length < 95, c.text); said.add(c.text.replace(/[a-h][1-8]|\d/g, '#')); }
      const all = e.all(p, { depth: 2, time: 40 }), m = p.side ? M.pick(e, p, [2, .4], rnd) : rnd() < .3 ? all[Math.floor(rnd() * all.length)].m : all[0].m; if (!p.side) { const y = M.why(p, m); assert.ok(y && !/undefined|null|NaN/.test(y), y); said.add(y.replace(/[a-h][1-8]|\d/g, '#')); } assert.equal(p.fen(), fen); last = m; p.make(m); }
    assert.ok([0, 1].includes(o.winner));
  }
  assert.ok(said.size > 12, [...said].join('\n'));
});
test('подсказката и противникът минават през нишката', () => {
  const l = M.MINIS[1].lv[0], a = handle({ type: 'mini', fen: l.fen, moves: [], foe: [30, 0] }); assert.match(a.move, /^d4/); assert.ok(a.score > 9000); const b = handle({ type: 'mini', fen: l.fen, moves: [a.move], foe: l.foe }); assert.match(b.move, /^[ce]7/);
});
test('спечелените нива се пазят и дават точки за розата', () => { reset(); assert.deepEqual(S.mini, {}); const a = points(); S.mini.pawns = 2; assert.equal(points(), a + 4); reset(); assert.deepEqual(S.mini, {}); });
