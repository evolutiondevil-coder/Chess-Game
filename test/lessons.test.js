import test from 'node:test'; import assert from 'node:assert';
import { LESSONS } from '../src/js/lessons.js'; import { Position, Engine, uci, sq, mFrom, mTo, MATE } from '../src/js/core.js';
import { pawnWins, rightMoves } from './kpk.js';
const eng = new Engine();
// Най-малък брой ходове за събиране на всички цели (само белите се движат)
function solve(fen, goals, take) {
  const p0 = new Position(fen); let q = [[p0.fen(), take ? null : goals.map(sq)]], seen = new Set();
  for (let d = 0; d <= 6; d++) { const nx = []; for (const [f, left] of q) { const p = new Position(f); if (take ? ![...p.b].some(x => x >> 3 === 1) : !left.length) return d; for (const m of p.legal()) { p.make(m); p.side = 0; p.ep = -1; const l = take ? null : left.filter(s => s !== mTo(m)), k = p.fen().split(' ')[0] + (l || ''); if (!seen.has(k)) { seen.add(k); nx.push([p.fen(), l]); } p.side = 1; p.unmake(); } } q = nx; } return 99;
}
const ids = new Set();
for (const L of LESSONS) test('урок ' + L.id, () => {
  assert.ok(!ids.has(L.id)); ids.add(L.id);
  for (const s of L.steps) {
    const p = new Position(s.fen); assert.equal(p.fen().split(' ')[0], s.fen.split(' ')[0]); const at = `${L.id}/${s.t}: ${s.text}`;
    for (const x of [...(s.focus || []), ...(s.danger || []), ...(s.squares || []), ...(s.roses || []), ...(s.arrows || []).flat()]) assert.match(x, /^[a-h][1-8]$/);
    if (s.t === 'roses' || s.t === 'take') { const n = solve(s.fen, s.roses, s.t === 'take'); assert.equal(n, s.max, `${at} минимум ${n}`); }
    if (s.t === 'move') {
      const legal = p.legal().map(uci), okay = s.ok || Object.keys(s.yes || {}); if (s.goal !== 'mate') assert.ok(okay.length, at); assert.ok(!(s.ok && s.yes), at); for (const u of [...okay, ...Object.keys(s.no || {})]) assert.ok(legal.includes(u), `${at}: ${u}`);
      if (s.goal === 'mate') { const n = p.legal().filter(m => { p.make(m); const r = p.result()?.type === 'mate'; p.unmake(); return r; }).length; assert.ok(n >= 1, at); }
      else { const all = eng.all(new Position(s.fen), { depth: 5, time: 1500 }); for (const u of okay) { const e = all.find(e => uci(e.move) === u); assert.ok(all[0].score - e.score < 170, `${at} ${u}: ${e.score} срещу ${uci(all[0].move)} ${all[0].score}`); } for (const u of Object.keys(s.no || {})) { const e = all.find(e => uci(e.move) === u); assert.ok(all[0].score - e.score > 60, `${at} ${u} не е лош: ${e.score}`); } }
    }
    if (s.t === 'line') { s.moves.forEach((u, i) => { const m = p.legal().find(m => uci(m) === u); assert.ok(m, `${at}: ${u}`); p.make(m); }); const start = new Position(s.fen).side === (s.side === 'b' ? 1 : 0) ? 0 : 1; const mine = s.moves.filter((_, i) => i % 2 === start).length; assert.equal((s.say || []).length, start ? mine : mine - 1, at + ' реплики'); }
    if (s.t === 'quiz') assert.ok(s.right < s.opts.length && s.why);
    if (s.t === 'play' && s.goal === 'draw') assert.equal(pawnWins(s.fen), false, at); else if (s.t === 'play' && [...p.b].filter(Boolean).length === 3 && s.goal === 'promo') assert.ok(pawnWins(s.fen), at); else if (s.t === 'play') { const r = eng.best(p, { depth: 12, time: 700 }); assert.ok(r.score > 300, at + r.score); }
  }
});
test('пат и мат в куизовете', () => { assert.equal(new Position('k7/2Q5/1K6/8/8/8/8/8 b - - 0 1').result().type, 'stalemate'); assert.equal(new Position('6k1/6Q1/6K1/8/8/8/8/8 b - - 0 1').result().type, 'mate'); assert.equal(new Position('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').result().type, 'stalemate'); });
test('царят на стъпка tap', () => { const p = new Position('k2r4/8/8/8/8/8/8/4K3 w - - 0 1'); assert.deepEqual(p.legal().map(uci).sort(), ['e1e2', 'e1f1', 'e1f2']); });
test('твърденията в окончанията са верни при безгрешна игра', () => {
  const only = (f, l) => assert.deepEqual(rightMoves(f).map(uci).sort(), [...l].sort(), f), W = f => f + ' w - - 0 1', B = f => f + ' b - - 0 1';
  only(W('8/8/4k3/8/3K4/4P3/8/8'), ['d4e4']); only(W('8/8/8/8/4k3/4p3/4K3/8'), ['e2e1']); only(W('8/8/8/8/8/3kp3/8/4K3'), ['e1d1']); only(W('8/8/8/6k1/1P6/8/8/7K'), ['b4b5']); only(W('8/8/8/p7/5K2/8/8/7k'), ['f4e4', 'f4e3', 'f4e5']);
  assert.ok(pawnWins(B('8/8/4k3/8/4K3/4P3/8/8'))); assert.ok(!pawnWins(W('8/8/4k3/8/4K3/4P3/8/8'))); assert.ok(!pawnWins(B('8/8/8/6k1/1P6/8/8/7K'))); assert.ok(pawnWins(W('8/4k3/8/4K3/8/4P3/8/8'))); assert.ok(rightMoves(W('8/4k3/8/4K3/8/4P3/8/8')).map(uci).includes('e3e4'));
});
