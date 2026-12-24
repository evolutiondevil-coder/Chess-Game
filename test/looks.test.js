import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
import { THEMES } from '../src/js/themes.js'; import { flatPiece, flatBoard } from '../src/js/flat.js';
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
for (const [k, t] of Object.entries(THEMES)) test(`2D дъската „${t.name}“ се чете ясно`, () => {
  const F = t.flat; assert.ok(ratio(F.light, F.dark) > 1.9, 'полетата се различават');
  assert.ok(ratio(F.white, F.black) > 9, 'белите и черните фигури се различават');
  for (const q of [F.light, F.dark]) { assert.ok(Math.max(ratio(F.white, q), ratio(F.ink, q)) > 3, `бяла фигура върху ${q}`); assert.ok(Math.max(ratio(F.black, q), ratio(F.rim, q)) > 3, `черна фигура върху ${q}`); }
  for (const c of [1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14]) assert.match(decodeURIComponent(flatPiece(c, k)), /<svg[^]*<\/svg>$/); assert.match(flatBoard(k), /^url\("data:image\/svg\+xml,[^"]+"\)$/);
  for (const f of ['board', 'land', 'table', 'rose']) assert.ok(fs.existsSync(`src/assets/${f}-${k}.webp`), f);
});
test('полето a1 е тъмно, h1 е светло', () => { const d = decodeURIComponent(flatBoard('wood')); assert.ok(d.includes('M0 7h1')); assert.ok(!d.includes('M7 7h1')); });
test('нова игра започва с „Класика“ в 3D, а старата запазва своята сцена', async () => {
  const load = async (raw, q) => { globalThis.localStorage = { getItem: () => raw && JSON.stringify(raw), setItem() { } }; return (await import(`../src/js/store.js?${q}`)).S; };
  const a = await load(null, 1); assert.equal(a.theme, 'wood'); assert.equal(a.view, '3d'); assert.equal(a.look, 0);
  const b = await load({ theme: 'night', view: '2d', first: false, lessons: { pawn: 3 } }, 2); assert.equal(b.theme, 'night'); assert.equal(b.view, '2d'); assert.deepEqual(b.lessons, { pawn: 3 });
  const c = await load({ first: false }, 3); assert.equal(c.theme, 'dawn');
});
