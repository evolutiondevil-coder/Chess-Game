// 3D фигурите трябва да се познават отгоре, откъдето се гледа на телефон: всяка има свой златен знак, пешката няма.
import test from 'node:test'; import assert from 'node:assert'; import { build } from 'esbuild';
const out = await build({ entryPoints: ['src/js/pieces3d.js'], bundle: true, format: 'esm', write: false, minify: true, logLevel: 'silent' });
const { buildPieces, HEIGHT } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
const NAME = ['', 'пешка', 'кон', 'офицер', 'топ', 'царица', 'цар'], EL = 57 * Math.PI / 180;
// Лице на триъгълниците, обърнати към играча (наклон 57°), над половината височина: общо и само златните
function seen(g, turn) {
  const p = g.attributes.position, a = g.attributes.aux, ix = g.index, c = Math.cos(turn), s = Math.sin(turn), eye = [0, Math.sin(EL), Math.cos(EL)], P = i => { const x = p.getX(i), z = p.getZ(i); return [x * c + z * s, p.getY(i), z * c - x * s]; }; let gold = 0, all = 0;
  for (let i = 0; i < ix.count; i += 3) { const k = [0, 1, 2].map(j => ix.getX(i + j)), [A, B, C] = k.map(P); if (A[1] < .5) continue; const u = B.map((v, j) => v - A[j]), w = C.map((v, j) => v - A[j]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], f = (n[0] * eye[0] + n[1] * eye[1] + n[2] * eye[2]) / 2; if (f <= 0) continue; all += f; if (a.getX(k[0]) > .5) gold += f; }
  return { gold, all };
}
for (const set of ['staunton', 'rose']) test(`фигурите „${set}“ са цели и се различават отгоре`, () => {
  const G = buildPieces(set);
  for (let t = 1; t < 7; t++) {
    const g = G[t], p = g.attributes.position; for (const v of p.array) assert.ok(Number.isFinite(v), NAME[t]);
    for (const n of ['normal', 'aux']) assert.equal(g.attributes[n].count, p.count, `${NAME[t]}: ${n}`);
    g.computeBoundingBox(); const b = g.boundingBox; assert.ok(Math.abs(b.max.y - HEIGHT[t]) < .035, `${NAME[t]}: височина ${b.max.y.toFixed(3)}, в HEIGHT ${HEIGHT[t]}`); assert.ok(b.min.y > -.001 && b.min.y < .01, `${NAME[t]} стъпва на дъската`);
    let r = 0; for (let i = 0; i < p.count; i++) r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i))); assert.ok(r * 1.1 < (t === 2 ? .6 : .45), `${NAME[t]} не излиза от полето: ${r.toFixed(3)}`);
    assert.ok(g.index.count / 3 < 24000, `${NAME[t]}: ${g.index.count / 3} триъгълника`);
  }
  const mark = [2, 3, 5, 6].map(t => seen(G[t], t === 2 ? Math.PI + .5 : 0)); mark.forEach((m, i) => assert.ok(m.gold > .010, `${NAME[[2, 3, 5, 6][i]]}: знакът се вижда (${m.gold.toFixed(4)})`));
  if (set === 'staunton') for (const t of [1, 4]) assert.equal(seen(G[t], 0).gold, 0, `${NAME[t]} е без злато`);
  // Офицерът не бива да прилича на пешка: главата му е с поне половина по-голяма
  assert.ok(seen(G[3], 0).all > 1.5 * seen(G[1], 0).all, 'офицерът е по-едър от пешката');
});
