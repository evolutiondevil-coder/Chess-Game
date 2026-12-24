import test from 'node:test'; import assert from 'node:assert';
import { Position, Engine, START, uci, MATE } from '../src/js/core.js';
const perft = (p, d) => { if (!d) return 1; let n = 0; for (const m of p.gen()) if (p.make(m)) { n += perft(p, d - 1); p.unmake(); } return n; };
const cases = [
  [START, 4, 197281],
  ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5, 674624],
  ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 4, 422333],
  ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
];
for (const [f, d, n] of cases) test('perft ' + f.slice(0, 20), () => assert.equal(perft(new Position(f), d), n));
test('hash is incremental', () => { const p = new Position(cases[1][0]); for (let i = 0; i < 40; i++) { const l = p.legal(); if (!l.length) break; p.make(l[(i * 7) % l.length]); const a = p.hl, b = p.hh; p.rehash(); assert.equal(a, p.hl); assert.equal(b, p.hh); } });
test('fen round trip', () => { for (const [f] of cases) assert.equal(new Position(f).fen(), f); });
test('finds mates', () => {
  const e = new Engine();
  assert.equal(uci(e.best(new Position('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'), { depth: 4 }).move), 'd1d8');
  const r = e.best(new Position('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'), { depth: 4 }); assert.equal(uci(r.move), 'h5f7'); assert.ok(r.score >= MATE - 1);
});
test('results', () => {
  assert.equal(new Position('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').result().type, 'stalemate');
  assert.equal(new Position('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1').result().type, 'mate');
  assert.equal(new Position('7k/8/6K1/8/8/8/8/6B1 b - - 0 1').result().type, 'material');
  const p = new Position(); for (let i = 0; i < 2; i++) for (const u of ['g1f3', 'g8f6', 'f3g1', 'f6g8']) p.make(p.find(u)); assert.equal(p.result().type, 'repetition');
});
test('see', () => {
  let p = new Position('1k1r4/1pp4p/p7/4p3/8/P5P1/1PP4P/2K1R3 w - - 0 1'); assert.equal(p.see(p.find('e1e5')), 100);
  p = new Position('1k1r3q/1ppn3p/p4b2/4p3/8/P2N2P1/1PP1R1BP/2K1Q3 w - - 0 1'); assert.ok(p.see(p.find('d3e5')) < 0);
});
