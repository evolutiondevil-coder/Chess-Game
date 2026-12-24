// Мини игри без царе: правила, противник и обяснения. Не пипа екрана.
// Нивата са премерени със симулации: при безгрешна игра първите нива и трите с коня са спечелими.
// Който пръв заведе пешка до края, печели. Който остане без ход или без фигури, губи.
import { Position, P, Q, VAL, nm, mFrom, mTo, mPromo, mFlag } from './core.js';
import * as C from './coach.js';

const w = f => f + ' w - - 0 1', b = f => f + ' b - - 0 1';
export const MINIS = [
  { id: 'pawns', icon: 'w1', title: 'Битка с пешки', note: 'Пръв до последния ред', how: 'Тук има само пешки. Който пръв стигне до последния ред, печели. Който остане без ход, губи.', learn: 'Учи те да правиш свободна пешка.',
    lv: [{ name: 'По 3 пешки', fen: b('8/ppp5/8/8/8/8/PPP5/8'), foe: [2, .45] }, { name: 'По 5 пешки', fen: w('8/ppppp3/8/8/8/8/PPPPP3/8'), foe: [4, .2] }, { name: 'По 8 пешки', fen: w('8/pppppppp/8/8/8/8/PPPPPPPP/8'), foe: [5, .1] }] },
  { id: 'knight', icon: 'w2', title: 'Кон срещу пешки', note: 'Вземи ги, преди да стигнат', how: 'Ти си с коня. Вземи всички пешки, преди някоя да стигне до твоя край. Пешките взимат по диагонал!', learn: 'Учи те да мислиш два скока напред.',
    lv: [{ name: 'Кон в центъра', fen: w('8/2p1p3/8/8/3N4/8/8/8'), foe: [2, .55] }, { name: 'Кон отдалеч', fen: w('8/2p1p3/8/8/8/8/8/3N4'), foe: [2, .3] }, { name: 'Три пешки', fen: w('8/ppp5/8/8/3N4/8/8/8'), foe: [4, .2] }] },
  { id: 'queen', icon: 'w5', title: 'Царица и пешки', note: 'Една срещу цяла редица', how: 'Ти си с царицата. Вземи всички пешки, преди някоя да стигне до твоя край. Гледай коя пешка е без пазач.', learn: 'Учи те да нападаш две цели наведнъж.',
    lv: [{ name: '4 пешки', fen: w('8/2pppp2/8/8/8/8/8/3Q4'), foe: [2, .45] }, { name: '6 пешки', fen: w('8/1pppppp1/8/8/8/8/8/3Q4'), foe: [3, .3] }, { name: '8 пешки', fen: w('8/pppppppp/8/8/8/8/8/3Q4'), foe: [4, .3] }] }];
export const game = id => MINIS.find(g => g.id === id);

// Всички ходове; пешката на последния ред просто печели, затова не се избира в какво да се превърне
export const moves = p => p.gen().filter(m => !mPromo(m) || mPromo(m) === Q);
const count = (p, c, pawn) => { let n = 0; for (let s = 0; s < 120; s++) if (!(s & 0x88) && p.b[s] && p.b[s] >> 3 === c && (!pawn || (p.b[s] & 7) === P)) n++; return n; };
// Кой печели и защо; null, ако играта продължава. last: току-що изиграният ход
export function outcome(p, last = 0) {
  const prev = p.side ^ 1; if (last && mPromo(last)) return { winner: prev, why: 'end' };
  if (!count(p, p.side)) return { winner: prev, why: 'all' }; if (!moves(p).length) return { winner: prev, why: 'stuck' }; return null;
}

// Свободна пешка: никоя вражеска пешка не може да я спре или вземе
export function free(p, s) { const c = p.b[s] >> 3, up = c ? -16 : 16, foe = P | (c ^ 1) << 3; for (let t = s + up; !(t & 0x88); t += up) for (const d of [-1, 0, 1]) if (!(t + d & 0x88) && p.b[t + d] === foe) return false; return true; }
export const left = (s, c) => { const r = c ? s >> 4 : 7 - (s >> 4); return r === 6 ? 5 : r; }; // ходове до края (първият може да е двоен)

const WIN = 10000;
function evalu(p) {
  const us = p.side; let v = 0; const run = [99, 99]; let big = -1;
  for (let s = 0; s < 120; s++) {
    if (s & 0x88) { s += 7; continue; } const x = p.b[s]; if (!x) continue; const c = x >> 3, t = x & 7, sg = c === us ? 1 : -1;
    if (t !== P) { v += sg * VAL[t]; big = c; continue; } const adv = c ? 7 - (s >> 4) : s >> 4; v += sg * (100 + adv * adv * 3);
    if (free(p, s)) { let ok = true; for (let q = s + (c ? -16 : 16); !(q & 0x88); q += c ? -16 : 16) if (p.b[q]) { ok = false; break; } v += sg * adv * 12; if (ok) run[c] = Math.min(run[c], left(s, c)); }
  }
  // Само пешки: който пръв стига свободно до края, почти сигурно печели
  if (big < 0) { const a = run[us], b = run[us ^ 1]; if (a < 99 || b < 99) v += a <= b ? 4000 - a * 40 : -4000 + b * 40; } return v;
}
export class Mini {
  constructor() { this.tt = new Map(); }
  search(p, d, a, b, ply) {
    if ((++this.n & 511) === 0 && Date.now() > this.end) this.stop = true; if (this.stop) return 0;
    const l = moves(p); if (!l.length) return -WIN + ply; if (d <= 0) return evalu(p);
    const k = p.hl + ':' + p.hh, h = this.tt.get(k); let best = 0; if (h) { best = h.m; if (h.d >= d || Math.abs(h.v) > WIN - 200 && h.f === 0) { if (h.f === 0 || h.f === 1 && h.v >= b || h.f === 2 && h.v <= a) return h.v; } }
    const val = m => m === best ? 1e6 : (mPromo(m) ? 1e5 : 0) + (p.captured(m) ? 1000 + VAL[p.captured(m) & 7] - VAL[p.b[mFrom(m)] & 7] / 100 : 0) + (p.b[mFrom(m)] & 7 ? (p.side ? 7 - (mTo(m) >> 4) : mTo(m) >> 4) : 0);
    l.sort((x, y) => val(y) - val(x)); const a0 = a; let v = -1e9, bm = l[0];
    for (const m of l) { let s; if (mPromo(m)) s = WIN - ply - 1; else { p.make(m); s = -(count(p, p.side) ? this.search(p, d - 1, -b, -a, ply + 1) : -WIN + ply + 1); p.unmake(); } if (this.stop) return 0; if (s > v) { v = s; bm = m; } if (v > a) a = v; if (a >= b) break; }
    if (this.tt.size > 3e5) this.tt.clear(); this.tt.set(k, { d, v, m: bm, f: v <= a0 ? 2 : v >= b ? 1 : 0 }); return v;
  }
  // Оценка на всеки ход, най-добрият е пръв
  all(p, { depth = 8, time = 600 } = {}) {
    this.end = Date.now() + time; this.stop = false; this.n = 0; let l = moves(p).map(m => ({ m, v: 0 })), done = 0;
    for (let d = 1; d <= depth; d++) { const r = []; for (const { m } of l) { let v; if (mPromo(m)) v = WIN - 1; else { p.make(m); v = -(count(p, p.side) ? this.search(p, d - 1, -1e9, 1e9, 1) : -WIN + 1); p.unmake(); } if (this.stop) break; r.push({ m, v }); } if (this.stop && done) break; if (r.length === l.length) { l = r.sort((a, b) => b.v - a.v); done = d; } if (this.stop || Math.abs(l[0].v) > WIN - 200 && l[0].v > 0 && l[0].v >= WIN - d) break; }
    return l;
  }
}
// Противникът: foe е [колко хода напред мисли, колко често пропуска]
export function pick(eng, p, [depth, slip], rnd = Math.random) {
  const l = eng.all(p, { depth, time: 400 }); if (!l.length) return 0; eng.top = l[0].v; if (l[0].v >= WIN - 1) return l[0].m;
  // Пропускът е правдоподобен: някой от другите ходове, но не подарена победа още на следващия ход
  if (rnd() < slip) { const o = l.slice(1).filter(e => e.v > -WIN + 3); if (o.length) return o[Math.floor(rnd() * o.length)].m; } return l[0].m;
}

// Каква е опасността и каква е възможността, с думи (p: на ход е играещият)
export function report(p) {
  const us = p.side, them = us ^ 1; let foe = null, mine = null; for (let s = 0; s < 120; s++) { if (s & 0x88 || (p.b[s] & 7) !== P) continue; const c = p.b[s] >> 3, x = { sq: s, n: left(s, c), free: free(p, s) }; if (c === them) { if (!foe || x.n < foe.n) foe = x; } else if (x.free && (!mine || x.n < mine.n)) mine = x; }
  const piece = C.hanging(p, us).find(h => (h.piece & 7) !== P), gain = moves(p).filter(m => p.captured(m) && p.see(m) >= 100).map(mTo); return { foe, mine, piece, gain: [...new Set(gain)] };
}
const hod = n => n === 1 ? 'един ход' : `${n} хода`;
export function comment(p) {
  const r = report(p), only = count(p, p.side, true) > 0; if (r.piece) return { text: `Внимание, пешка напада ${C.DEF[r.piece.piece & 7]}!`, danger: [r.piece.sq], m: 'oh' };
  if (only && r.mine && (!r.foe || r.mine.n <= r.foe.n)) return { text: `Пешката ти на ${nm(r.mine.sq)} е свободна и по-бърза. ${r.mine.n === 1 ? 'Остава ѝ един ход!' : `Остават ѝ ${r.mine.n} хода.`}`, good: [r.mine.sq], m: 'joy' };
  if (r.foe && r.foe.n <= 2) return { text: `Пешката на ${nm(r.foe.sq)} е на ${hod(r.foe.n)} от края. ${only ? 'Можеш ли да я изпревариш или спреш?' : 'Спри я!'}`, danger: [r.foe.sq], m: 'oh' };
  if (r.gain.length) return { text: r.gain.length > 1 ? 'Има повече от една пешка без пазач. Коя е по-опасна?' : 'Има пешка без пазач. Виждаш ли я?', m: 'think' };
  return { text: only ? 'Сметни кой ще стигне пръв, ако всички тръгнат напред.' : 'Намери място, откъдето нападаш две пешки наведнъж.', m: 'happy' };
}
const pawnsNear = (p, t, us) => { const r = []; for (let s = 0; s < 120; s++) if (!(s & 0x88) && p.b[s] && p.b[s] >> 3 !== us && p.attackers(s, us).includes(t)) r.push(s); return r; };
// Може ли фигурата с още един ход да нападне пешка (на ход е другият, затова се гледа със смяна на реда)
function hops(p, t, us) { const side = p.side; p.side = us; const l = p.gen().filter(m => mFrom(m) === t && !p.captured(m)); let ok = 0; for (const m of l) { p.make(m); if (pawnsNear(p, mTo(m), us).length) ok++; p.unmake(); } p.side = side; return ok; }
// Защо този ход е добър
export function why(p, m) {
  const f = mFrom(m), t = mTo(m), pawn = (p.b[f] & 7) === P, us = p.side; if (mPromo(m)) return 'Пешката стига до края и печели!';
  if (mFlag(m) === 2) return 'Ан пасан! Взимаш пешката, която току-що мина покрай твоята.';
  if (p.captured(m)) { p.make(m); const back = p.attackers(t, us ^ 1).length, fr = pawn && free(p, t); p.unmake(); return fr ? 'Взимаш и правиш свободна пешка.' : back ? 'Взимаш пешка. Ще ти вземат обратно, но размяната е добра за теб.' : 'Взимаш пешка без пазач.'; }
  p.make(m); const isFree = pawn && free(p, t), own = p.attackers(t, us).length, foes = pawnsNear(p, t, us), up = us ? -16 : 16, wall = p.b[t + up] === (P | (us ^ 1) << 3), next = pawn ? 0 : hops(p, t, us); p.unmake();
  if (pawn) return isFree ? 'Пешката е свободна и бърза към края.' : foes.length ? (own ? 'Предлагаш размяна, която отваря път напред.' : 'Даваш пешка, за да отвориш път на друга.') : wall ? 'Спираш пешката срещу теб. Тя вече не може да върви напред.' : own ? 'Пешката върви напред, а друга я пази.' : 'Печелиш място и чакаш противникът да сгреши.';
  let front = 0; for (let q = t + up; !(q & 0x88) && !front; q += up) if (p.b[q]) front = p.b[q]; const stop = front === (P | (us ^ 1) << 3);
  return foes.length > 1 ? 'Оттук нападаш две пешки наведнъж.' : foes.length ? `Нападаш пешката на ${nm(foes[0])}.` : stop ? 'Заставаш пред пешката и ѝ пречиш да мине.' : next ? 'Оттук със следващия ход стигаш до пешките.' : 'Заемаш по-добро място и чакаш удобен момент.';
}
