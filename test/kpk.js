// Пълно решение на цар и пешка срещу цар: кои позиции печелят белите. Помощник за тестовете.
import { Position, mFrom, mTo } from '../src/js/core.js';
const key = (k, p, e, s) => (((k * 64 + p) * 64 + e) << 1) | s, F = x => x & 7, R = x => x >> 3, dist = (a, b) => Math.max(Math.abs(F(a) - F(b)), Math.abs(R(a) - R(b)));
let win = null;
function build() {
  win = new Uint8Array(64 * 64 * 64 * 2); const near = Array.from({ length: 64 }, (_, a) => Array.from({ length: 64 }, (_, b) => b).filter(b => b !== a && dist(a, b) === 1));
  const guards = (p, x) => R(x) === R(p) + 1 && Math.abs(F(x) - F(p)) === 1;
  for (let more = true; more;) { more = false; for (let p = 55; p >= 8; p--) for (let k = 0; k < 64; k++) { if (k === p) continue; for (let e = 0; e < 64; e++) { if (e === p || e === k || dist(k, e) < 2) continue;
    if (!win[key(k, p, e, 0)] && !guards(p, e)) { // белите на ход; ако черният цар е под шах от пешката, на ход не могат да са белите
      let w = near[k].some(t => t !== p && dist(t, e) > 1 && win[key(t, p, e, 1)]); const u = p + 8;
      if (!w && u !== k && u !== e) { if (R(u) === 7) w = dist(e, u) > 1 || dist(k, u) < 2; else { w = !!win[key(k, u, e, 1)]; if (!w && R(p) === 1 && p + 16 !== k && p + 16 !== e) w = !!win[key(k, p + 16, e, 1)]; } } if (w) { win[key(k, p, e, 0)] = 1; more = true; } }
    if (!win[key(k, p, e, 1)]) { let any = false, w = true; for (const t of near[e]) { if (dist(t, k) < 2 || guards(p, t)) continue; if (t === p) { w = false; any = true; break; } any = true; if (!win[key(k, p, t, 0)]) { w = false; break; } } if (!any) w = false; /* пат; мат само с пешка и цар няма */ if (w) { win[key(k, p, e, 1)] = 1; more = true; } } } } }
}
const s64 = s => (s >> 4) * 8 + (s & 7);
// true: страната с пешката печели при безгрешна игра. Работи и когато пешката е черна.
export function pawnWins(fen) {
  if (!win) build(); const q = new Position(fen), b = [...q.b]; let p = -1; b.forEach((x, i) => { if (!(i & 0x88) && (x & 7) === 1) p = i; }); if (p < 0) return false; const c = b[p] >> 3, flip = s => c ? 56 ^ s : s;
  return !!win[key(flip(s64(q.kings[c])), flip(s64(p)), flip(s64(q.kings[c ^ 1])), q.side === c ? 0 : 1)];
}
// Ходовете, които запазват резултата за страната на ход
export function rightMoves(fen) { const p = new Position(fen), was = pawnWins(fen); return p.legal().filter(m => { p.make(m); const left = [...p.b].some(x => (x & 7) === 1), q = [...p.b].some(x => (x & 7) === 5), r = q ? true : left && pawnWins(p.fen()); p.unmake(); return r === was; }); }
