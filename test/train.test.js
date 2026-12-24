// Трите въпроса, „Остро око“ и „Твоите грешки“
import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
import { Position, uci, sq, K, P } from '../src/js/core.js'; import { handle } from '../src/js/worker.js';
import * as C from '../src/js/coach.js'; import * as H from '../src/js/habit.js'; import * as E from '../src/js/eye.js'; import * as M from '../src/js/miss.js'; import { S, points, reset } from '../src/js/store.js';
const PZ = JSON.parse(fs.readFileSync(new URL('../src/data/puzzles.json', import.meta.url))), FENS = Object.values(PZ).flat().map(z => z[0]);
const seeded = (s = 7) => () => { s = s * 16807 % 2147483647; return s / 2147483647; };

test('заплаха за мат се вижда, преди да е станала', () => {
  const p = new Position('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3'); assert.equal(uci(C.mateThreat(p)), 'h5f7');
  const q = H.question(p); assert.equal(q.k, 1); assert.ok(q.sq.includes(p.kings[1])); const a = H.answer(p, q, p.kings[1]); assert.ok(a.ok); assert.match(a.text, /мат/);
  const before = new Position('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 2 3'), x = C.explainEnemy(before, before.find('d1h5')); assert.match(x.text, /заплашва мат/); assert.ok(x.act);
  assert.equal(C.mateThreat(new Position()), 0);
});
test('въпросите имат верен отговор, а грешният не се приема', () => {
  const rnd = seeded(), kinds = [0, 0, 0, 0]; let none = 0;
  for (const f of FENS) {
    const p = new Position(f), q = H.question(p, { rnd }); if (p.inCheck()) { assert.equal(q, null); continue; } kinds[q.k]++; const us = p.side, side = q.k === 3 ? us ^ 1 : us, fen = p.fen();
    if (!q.sq.length) none++; assert.equal(H.answer(p, q, -1).ok, !q.sq.length);
    for (let s = 0; s < 120; s++) if (!(s & 0x88) && p.b[s] && p.b[s] >> 3 === side) { const a = H.answer(p, q, s); if (a.again) { assert.equal(q.k, 2); continue; } assert.equal(a.ok, q.sq.includes(s)); assert.ok(a.text && !/undefined|null|NaN/.test(a.text), a.text); for (const m of [...(a.marks.danger || []), ...(a.marks.good || []), ...(a.marks.focus || [])]) assert.ok(p.b[m]); }
    assert.equal(p.fen(), fen, 'позицията не се променя');
  }
  assert.ok(kinds[1] > 20 && kinds[2] > 4 && kinds[3] > 20 && none > 3, kinds + ' ' + none);
});
test('съмнително вземане не се предлага като верен отговор', () => { const p = new Position('1q3rk1/1pp2ppp/2nb4/1B6/7n/5N2/PPP2PPP/3R1QK1 w - - 0 1'); assert.deepEqual(H.question(p).sq, [sq('h4')]); assert.notEqual(H.question(p, { good: () => false }).k, 3); });
test('въпросите се разреждат при верни отговори и се връщат при грешки', () => {
  const a = { lv: 0, run: 0, n: 0 }; let said = 0; for (let i = 0; i < 12; i++) if (H.learn(a, true)) said++; assert.equal(a.lv, 3); assert.equal(said, 3); for (let i = 0; i < 20; i++) H.learn(a, true); assert.equal(a.lv, 3);
  H.learn(a, false); assert.equal(a.lv, 3); H.learn(a, false); assert.equal(a.lv, 2); assert.ok(H.GAP.every((g, i) => !i || g > H.GAP[i - 1]));
});

const pool = E.makePool(FENS);
test('„Остро око“: всяка позиция има точно един верен отговор', () => {
  assert.ok(pool.length > 300); const rnd = seeded(11);
  for (const { id } of E.EYES) { const seen = new Set(); let skip = []; for (let i = 0; i < 250; i++) {
    const t = E.task(id, pool, i % 20, rnd, skip); assert.ok(t, id); assert.ok(!skip.includes(t.fen)); skip = [...skip, t.fen].slice(-12); seen.add(t.fen + t.sq); const p = t.p; assert.equal(p.side, 0); assert.equal(p.fen(), t.fen);
    if (id === 'att') { assert.equal(p.b[t.sq] >> 3, 0); assert.equal(t.ok.length, 1); for (const s of t.pick) assert.equal(p.attackers(t.sq, 1).includes(s), t.ok.includes(s)); }
    if (id === 'loose') { assert.equal(t.ok.length, 1); assert.ok(t.pick.length > 1); for (const s of t.pick) { assert.ok(![P, K].includes(p.b[s] & 7)); assert.equal(!p.attackers(s, 1).length, t.ok.includes(s)); } }
    if (id === 'count') { const st = E.steps(t); assert.equal(st.length, 3); assert.ok(st[0].right <= 3 && st[1].right <= 3); const best = Math.max(...p.legal().filter(m => (m >> 7 & 127) === t.sq).map(m => p.see(m))); assert.equal(st[2].right, best > 0 ? 1 : 0); for (const x of st) assert.ok(!/undefined|NaN/.test(x.text + x.why)); }
    else assert.ok(!/undefined/.test(E.why(t)));
  } assert.ok(seen.size > 90, `${id}: ${seen.size} различни`); }
});
test('огледалната позиция е същата игра', () => { for (const f of FENS.slice(0, 60)) { const b = f.split(' ')[0]; assert.equal(E.mirror(E.mirror(b)), b); assert.equal(new Position(E.mirror(b) + ' w - - 0 1').legal().length, new Position(b + ' b - - 0 1').legal().length); } });
test('розите в „Остро око“', () => { for (const e of E.EYES) { assert.equal(E.roses(e.id, 0), 0); assert.equal(E.roses(e.id, e.goal[0]), 1); assert.equal(E.roses(e.id, e.goal[2] + 5), 3); } });

const list = (fen, moves = []) => handle({ type: 'all', fen, moves, depth: 5, time: 1200 }).list;
test('за задача стават само ясни грешки', () => {
  const f = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', l = list(f); assert.equal(M.fits(l, 'f1b5'), 0); assert.equal(M.fits(l, 'zz'), 0); assert.equal(M.fits(undefined, 'f1b5'), 0);
  const g = '4r1k1/5ppp/8/8/3n4/8/1B3PPP/6K1 w - - 0 1', k = list(g); assert.ok(M.fits(k, 'b2d4') > 0); assert.ok(M.fine(k, 'h2h3')); assert.ok(!M.fine(k, 'b2d4'));
  const m = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', n = list(m); assert.ok(M.fine(n, 'a1a8')); assert.ok(!M.fine(n, 'a1a7')); assert.ok(M.fits(n, 'a1a7') > 0, 'пропуснат мат в един ход');
});
test('грешката се връща след 3 и 7 дни и после е научена', () => {
  reset(); const p0 = points(); M.add({ fen: 'a w - - 0 1', u: 'e2e4' }, 100); M.add({ fen: 'a w - - 5 9', u: 'd2d4' }, 100); assert.equal(S.miss.length, 1, 'една позиция се пази веднъж'); const x = S.miss[0]; assert.equal(x.u, 'd2d4');
  assert.equal(M.due(100).length, 1); assert.equal(M.solved(x, true, 100), 3); assert.equal(M.due(102).length, 0); assert.equal(M.nextIn(101), 2); assert.equal(M.due(103).length, 1); assert.equal(M.solved(x, true, 103), 7);
  assert.equal(M.solved(x, false, 110), 1); assert.equal(x.b, 0); assert.equal(M.solved(x, true, 111), 3); assert.equal(M.solved(x, true, 114), 7); assert.equal(M.solved(x, true, 121), 0); assert.equal(S.miss.length, 0); assert.equal(points() - p0, 5);
  for (let i = 0; i < 40; i++) M.add({ fen: `${i} w - - 0 1`, u: 'e2e4' }, 1); assert.equal(S.miss.length, 30); assert.equal(S.miss[0].f, '10 w - - 0 1'); reset(); assert.equal(S.miss.length, 0);
});
test('партия без помощ дава най-много три позиции', async () => {
  reset(); M.later({ id: 1, me: 0, moves: ['e2e4'] }); assert.equal(S.pend.length, 0); M.later({ id: 2, me: 0, moves: 'e2e4 e7e5 g1f3 b8c6 f3e5 c6e5 d1h5 g8f6 h5e5 f8e7 a2a3 e8g8'.split(' ') }); assert.equal(S.pend.length, 1);
  const n = await M.collect(async q => handle(q)); assert.ok(n >= 1 && n <= 3, String(n)); assert.equal(S.pend.length, 0); assert.ok(S.miss.some(x => x.u === 'f3e5' && x.l === 'b8c6'), JSON.stringify(S.miss)); for (const x of S.miss) assert.ok(new Position(x.f).find(x.u)); reset();
});
test('изтриването на прогреса наистина чисти всичко', () => { S.lessons.board = 3; S.puzzles.m10 = 1; S.levels[1] = { w: 1, l: 0, d: 0 }; S.eye.att = { best: 9, n: 1 }; reset(); assert.deepEqual([S.lessons, S.puzzles, S.levels, S.eye, points()], [{}, {}, {}, {}, 0]); });
test('старите записи получават новите полета', () => { assert.equal(S.help.ask, true); assert.deepEqual([S.ask.lv, S.pend.length, S.fixed], [0, 0, 0]); assert.match(M.date(M.day(new Date(2026, 11, 24))), /^24 декември$/); });
