// „Твоят напредък“: видовете грешки, сравнението и съветът
import test from 'node:test'; import assert from 'node:assert';
import { Position } from '../src/js/core.js'; import { handle } from '../src/js/worker.js'; import * as G from '../src/js/grow.js'; import * as M from '../src/js/miss.js'; import { S, points, reset } from '../src/js/store.js'; import { LESSONS } from '../src/js/lessons.js'; import { EYES } from '../src/js/eye.js';
import PZ from '../src/data/puzzles.json' with { type: 'json' };
const kind = (fen, u) => { const p = new Position(fen), l = handle({ type: 'all', fen, depth: 5, time: 900 }).list; return G.kind(p, p.find(u), u, l); };
const rec = (id, k, x = {}) => ({ id, d: 100 + id, m: 'solo', lv: 1, r: 'w', n: 20, good: 10, k, o: 2, ...x });

test('видът на грешката се познава по самата позиция', () => {
  assert.equal(kind('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1', 'f3e5'), 'hang'); // конят за пешка
  assert.equal(kind('rnbqkbnr/pppp1ppp/8/4p3/5P2/5N2/PPPPP1PP/RNBQKB1R w KQkq - 0 1', 'f3h4'), 'hang');
  assert.equal(kind('r5k1/5pp1/7p/8/8/3n4/PP3PPP/3R2K1 w - - 0 1', 'h2h3'), 'gift'); // конят на d3 беше без защита
  assert.equal(kind('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'h2h3'), 'win'); // матът на последния ред
  assert.equal(kind('3r2k1/5ppp/8/8/8/8/1R3PPP/6K1 w - - 0 1', 'b2a2'), 'mate'); assert.equal(kind('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1', 'g1f3'), null);
  assert.equal(G.kind(new Position(), new Position().find('e2e4'), 'e2e4', null), null, 'без оценка няма грешка');
});
test('записът брои ходовете и силните ходове', () => {
  const p = new Position(), l = handle({ type: 'all', fen: p.fen(), depth: 3, time: 200 }).list, log = G.fresh(); G.note(log, p, p.find(l[0].move), l[0].move, l); assert.deepEqual(log, { n: 1, good: 1, k: {} }); G.note(log, p, p.find('e2e4'), 'e2e4', []); assert.equal(log.n, 1);
  assert.equal(G.opening(['e2e4'], 0), -1); assert.equal(G.opening('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1 g8f6 d2d3 d7d6 b1c3 e8g8 c1g5 h7h6 g5h4 c8e6 a2a3 a7a6 h2h3 b7b5'.split(' '), 0), 3);
});
test('всяка партия се записва веднъж, а старите отпадат', () => {
  reset(); const log = { n: 20, good: 9, k: { hang: 1 } }, o = { id: 7, d: 1, mode: 'coach', lv: 2, me: 0, moves: [], r: 'w' }; assert.equal(G.add(log, o), true); assert.equal(G.add(log, o), false); assert.equal(S.log.length, 1); assert.equal(G.add({ n: 3, good: 3, k: {} }, { ...o, id: 8 }), false, 'твърде кратка'); assert.equal(G.add(undefined, { ...o, id: 9 }), false, 'партия от стара версия');
  for (let i = 10; i < 60; i++) G.add({ ...log }, { ...o, id: i }); assert.equal(S.log.length, 30); assert.equal(S.log.at(-1).id, 59); reset(); assert.deepEqual([S.log, S.fame], [[], {}]);
});
test('сравняват се равен брой партии от един и същ вид', () => {
  assert.equal(G.look([]).enough, false); assert.equal(G.look([rec(1, {}), rec(2, {})]).enough, false); const three = G.look([rec(1, { hang: 2 }), rec(2, {}), rec(3, {})]); assert.ok(three.enough); assert.equal(three.was.length, 0); assert.equal(three.rows[0].trend, '');
  const l = []; for (let i = 0; i < 10; i++) l.push(rec(i, i < 5 ? { hang: 2, fork: 1 } : { hang: 1, fork: 1, mate: i === 9 ? 2 : 0 }, { good: i < 5 ? 8 : 12 })); const v = G.look(l), t = Object.fromEntries(v.rows.map(r => [r.id, r.trend])); assert.deepEqual([v.now.length, v.was.length], [5, 5]); assert.deepEqual(t, { hang: 'down', fork: 'same', mate: 'up' }); assert.deepEqual([v.good, v.before], [60, 40]); assert.match(G.word(v), /по-рядко: преди 10, сега 5/);
  const mix = G.look([...l, ...[20, 21, 22].map(i => rec(i, { gift: 1 }, { m: 'coach' }))]); assert.equal(mix.mode, 'solo'); assert.ok(!mix.rows.some(r => r.id === 'gift')); const five = G.look(l.slice(0, 5)); assert.deepEqual([five.now.length, five.was.length], [2, 2]);
  // По-дълги партии с повече ходове не се наказват: сравнява се честотата
  const long = G.look([rec(1, { hang: 2 }), rec(2, { hang: 2 }), rec(3, { hang: 3 }, { n: 60 }), rec(4, { hang: 3 }, { n: 60 })]); assert.notEqual(long.rows[0].trend, 'up');
});
test('съветът води до урок или упражнение, което го има', () => {
  reset(); for (const k of [...G.KINDS, G.OPEN]) { for (const [t, x] of k.go) assert.ok(t === 'lesson' ? LESSONS.some(l => l.id === x) : t === 'eye' ? EYES.some(e => e.id === x) : t === 'set' ? PZ[x]?.length : t === 'debut', `${k.id}: ${t} ${x}`); const a = G.advice(k.id); assert.deepEqual(a.to, k.go[0]); for (const [t, x] of k.go) if (t === 'lesson') S.lessons[x] = 3; assert.notEqual(G.advice(k.id).to[0], 'lesson', k.id); reset(); }
  assert.equal(G.look([1, 2, 3].map(i => rec(i, { rest: 3, fork: i === 1 ? 2 : 0 }))).focus, 'fork'); assert.equal(G.look([1, 2, 3].map(i => rec(i, {}, { o: 1 }))).focus, 'open'); const clean = G.look([1, 2, 3].map(i => rec(i, {}, { o: 3 }))); assert.equal(clean.focus, null); assert.match(G.word(clean), /Чудесно/);
  for (const v of [clean, G.look([1, 2, 3, 4].map(i => rec(i, { hang: 1 }))), G.look([1, 2, 3, 4].map(i => rec(i, i > 2 ? { hang: 3 } : {})))]) assert.match(G.word(v), /[а-я]{4}/);
});
test('партия без помощ стига до напредъка след разглеждане, а звездите от партиите дават точки', async () => {
  reset(); M.later({ id: 5, me: 0, level: 2, r: 'l', moves: 'e2e4 e7e5 g1f3 b8c6 f3e5 c6e5 d1h5 g8f6 h5e5 f8e7 a2a3 e8g8 b2b3 d7d5'.split(' ') }); const [a, b] = [M.collect(async q => handle(q)), M.collect(async q => handle(q))]; assert.equal(a, b, 'втората заявка чака същото разглеждане'); await a; assert.equal(S.log.length, 1); const g = S.log[0]; assert.deepEqual([g.m, g.lv, g.r, g.n, g.o], ['solo', 2, 'l', 7, -1]); assert.ok(g.k.hang >= 1, JSON.stringify(g)); assert.equal(await M.collect(async q => handle(q)), 0);
  const n = points(); S.fame.show = 3; assert.equal(points() - n, 6); reset();
});
