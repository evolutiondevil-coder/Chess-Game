// „Първите 8 хода“: линиите, целите, подсказките и обясненията
import test from 'node:test'; import assert from 'node:assert';
import { Position, uci, mTo } from '../src/js/core.js'; import { handle } from '../src/js/worker.js'; import * as D from '../src/js/debut.js'; import * as C from '../src/js/coach.js'; import { S, points, reset } from '../src/js/store.js';
const START = new Position().fen(), all = (moves, time = 150) => handle({ type: 'all', fen: START, moves, depth: 4, time }).list, at = moves => { const p = new Position(); for (const u of moves) { const m = p.find(u); assert.ok(m, `${u} в ${moves.join(' ')}`); p.make(m); } return p; };
const seeded = (s = 7) => () => { s = s * 16807 % 2147483647; return s / 2147483647; };

test('книгата е от възможни ходове и първият път се играе основната линия', () => {
  const rnd = seeded(); for (const d of D.DEBUTS) { const seen = new Set(); for (let i = 0; i < 40; i++) { const p = new Position(); if (!d.side) p.make(p.find(d.plan[0][0])); const u = D.answer(p, d.id, { rnd }); assert.ok(p.find(u), u); seen.add(u); } assert.ok(seen.size >= (d.id === 'london' ? 2 : 3), d.id + ' ' + [...seen]); }
  assert.equal(D.answer(at(['e2e4']), 'italian', { main: true }), 'e7e5'); assert.equal(D.answer(new Position(), 'black', { main: true }), 'e2e4'); assert.equal(D.answer(at(['a2a4']), 'italian'), null);
});
test('целите се броят вярно', () => {
  const g = D.goals('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1'.split(' '), 0); assert.deepEqual([g.center, g.out, g.castled, g.lost], [true, 2, true, 0]); assert.equal(D.roses(g), 2); assert.equal(D.roses(D.goals('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1 g8f6 b1c3'.split(' '), 0)), 3);
  const b = D.goals('e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 e1g1 e8g8'.split(' '), 1); assert.deepEqual([b.center, b.out, b.castled], [true, 3, true]);
  assert.ok(D.goals('e2e4 e7e5 d1h5 b8c6 h5e5'.split(' '), 0).lost >= 700, 'царица под удар'); assert.equal(D.goals(['a2a3', 'e7e5'], 0).center, false);
  assert.equal(D.goals('e2e4 d7d5 b1c3 d5e4 c3e4 b8c6 e4f6'.split(' '), 0).out, 1, 'един кон се брои веднъж');
  for (const x of [{ center: false, out: 0 }, { center: true, out: 0 }, { center: true, out: 2 }, { center: true, out: 3 }, { center: true, out: 3, castled: true }, { center: true, out: 4, castled: true }]) assert.match(D.next(x), /[а-я]{4}/);
});
test('груба грешка спира, а слабият ход получава съвет', () => {
  const c = (moves, u) => { const m = moves.split(' ').filter(Boolean), p = at(m), l = handle({ type: 'all', fen: START, moves: m, depth: 5, time: 1200 }).list; return D.comment(p, p.find(u), 'italian', l, m); };
  const a = c('e2e4 e7e5 d1h5 b8c6', 'h5e5'); assert.ok(a.stop); assert.match(a.text, /цариц/i); assert.match(c('e2e4 e7e5', 'd1g4').text, /рано/); assert.match(c('e2e4 e7e5 g1f3 b8c6', 'h2h3').text, /ръба/);
  assert.match(c('e2e4 e7e5', 'g1f3').text, /напада e5/); assert.doesNotMatch(c('e2e4 e7e6', 'g1f3').text, /e5/); assert.match(c('e2e4 e7e5 g1f3 b8c6 f3e5 c6e5', 'd2d4').text, /[а-я]/);
  assert.match(c('e2e4 d7d5 e4d5 d8d5 b1c3 d5d8 d2d4 c8g4 f2f3 g4h5 g1h3 h5f3', 'd1f3').text, /обратно/);
});
test('който следва подсказките, стига до трите цели и не губи фигура', () => {
  const rnd = seeded(3); let roses = 0, n = 0;
  for (const d of D.DEBUTS) for (let k = 0; k < 5; k++) {
    const moves = [], p = new Position(); let own = 0;
    while (own < D.LEN) {
      if (p.side !== d.side) { const u = D.answer(p, d.id, { main: !k, rnd }) || handle({ type: 'best', fen: START, moves, depth: 3, time: 60 }).move; p.make(p.find(u)); moves.push(u); continue; }
      const l = all(moves, 120), h = D.hint(p, d.id, l), c = D.comment(p, h.m, d.id, l, moves); for (const t of [h.text, c.text]) { assert.ok(t && !/undefined|null|NaN/.test(t), t); assert.ok(t.length < 130, t); } assert.ok(!c.stop, `${moves.join(' ')} → ${uci(h.m)}: ${c.text}`); p.make(h.m); moves.push(uci(h.m)); own++;
    }
    const g = D.goals(moves, d.side); assert.ok(g.lost < D.PIECE, moves.join(' ')); roses += D.roses(g); n++;
  }
  assert.ok(roses / n > 2.3, `средно ${roses / n}`);
});
test('царят не се мести, докато още може да направи рокада', () => {
  // белите взеха на e7: с царя се губи рокадата, с коня не
  const mv = 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 d7d5 e4d5 f6d5 c1g5 f8e7 g5e7'.split(' '), p = at(mv), l = handle({ type: 'all', fen: START, moves: mv, depth: 5, time: 1500 }).list, h = D.hint(p, 'black', l); assert.equal(uci(h.m).slice(2), 'e7'); assert.notEqual(uci(h.m), 'e8e7'); assert.match(D.comment(p, p.find('e8e7'), 'black', l, mv).text, /рокада/);
  const only = at('e2e4 e7e5 d1h5 b8c6 f1c4 g8f6 h5f7'.split(' ')); assert.equal(only.result()?.type, 'mate');
});
test('взетата фигура се взима обратно, вместо да се дава междинен шах', () => {
  const mv = 'd2d4 d7d5 c1f4 c8f5 e2e3 e7e6 g1f3 g8f6 f1d3 f5d3 d1d3 f8d6 e1g1 d6f4'.split(' '), p = at(mv), l = handle({ type: 'all', fen: START, moves: mv, depth: 5, time: 1500 }).list, h = D.hint(p, 'london', l);
  assert.equal(uci(h.m), 'e3f4'); assert.match(D.comment(p, h.m, 'london', l, mv).text, /обратно/);
});
test('причината в плана е вярна: офицерът гледа към f7, конят напада e5', () => {
  const p = at('e2e4 e7e5 g1f3 b8c6'.split(' ')), m = p.find('f1c4'); assert.match(D.comment(p, m, 'italian', all('e2e4 e7e5 g1f3 b8c6'.split(' ')), 'e2e4 e7e5 g1f3 b8c6'.split(' ')).text, /f7/); assert.equal(C.motifs(p, m).castle, false); assert.equal(mTo(m), 50);
});
test('розите от началата се пазят и дават точки', () => { reset(); assert.deepEqual(S.debut, {}); const a = points(); S.debut.london = 3; assert.equal(points(), a + 6); reset(); assert.deepEqual(S.debut, {}); });
