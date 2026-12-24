// Мозъкът на играта: работи в отделна нишка, за да не замръзва екранът.
import { Mini, pick } from './mini.js'; import { Position, Engine, uci, mFrom, mTo, mPromo, MATE, VAL } from './core.js';

const eng = new Engine(), foe = new Mini(), hint = new Mini(); // отделни, за да не помни противникът това, което подсказката е сметнала надълбоко
// Ниво 1..8. noise: случайност в оценката (стотни от пешка), slip: шанс да пропусне най-доброто, depth/time: колко напред мисли
export const LEVELS = [null,
  { depth: 1, time: 200, noise: 260, slip: .55, cap: 900 },
  { depth: 2, mix: .5, time: 250, noise: 160, slip: .42, cap: 650 },
  { depth: 2, time: 350, noise: 105, slip: .30, cap: 450 },
  { depth: 2, time: 500, noise: 55, slip: .14, cap: 260 },
  { depth: 3, time: 700, noise: 32, slip: .07, cap: 170 },
  { depth: 4, time: 1000, noise: 14, slip: .02, cap: 90 },
  { depth: 6, time: 1300, noise: 0, slip: 0, cap: 0 },
  { depth: 40, time: 2600, noise: 0, slip: 0, cap: 0 }];

// Малка дебютна книга, за да започват партиите естествено
const BOOK = 'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3|e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7|e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6|e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6|e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4|e2e4 e7e6 d2d4 d7d5 b1c3 g8f6|e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5|e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6|d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8|d2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3|d2d4 d7d5 g1f3 g8f6 c1f4 e7e6 e2e3 f8d6|d2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8|d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8|g1f3 d7d5 g2g3 g8f6 f1g2 e7e6 e1g1|c2c4 e7e5 b1c3 g8f6 g1f3 b8c6|e2e4 e7e5 b1c3 g8f6 f1c4 b8c6 d2d3 f8c5|e2e4 e7e5 f1c4 g8f6 d2d3 b8c6 g1f3 f8c5'.split('|').map(x => x.split(' '));
const book = new Map(); for (const l of BOOK) { const p = new Position(); for (const u of l) { const k = p.fen().split(' ').slice(0, 4).join(' '); (book.get(k) || book.set(k, new Set()).get(k)).add(u); p.make(p.find(u)); } }

const pos = (fen, moves) => { const p = new Position(fen); for (const u of moves || []) p.make(p.find(u)); return p; };
const pack = (p, e) => ({ move: uci(e.move), score: e.score, depth: e.depth, pv: (e.pv || [e.move]).map(uci) });

export function chooseMove(p, level, rnd = Math.random) {
  const L = LEVELS[level], key = p.fen().split(' ').slice(0, 4).join(' ');
  const bk = book.get(key); if (bk && (level > 2 || rnd() < .5)) { const a = [...bk]; return p.find(a[Math.floor(rnd() * a.length)]); }
  if (!L.noise) return eng.best(p, { depth: L.depth, time: L.time }).move;
  const list = eng.all(p, { depth: L.mix && rnd() < L.mix ? L.depth - 1 : L.depth, time: L.time }); if (list.length < 2) return list[0]?.move;
  // Мат в един ход: най-ниските нива понякога го изпускат
  if (list[0].score >= MATE - 1 && rnd() > L.slip * .8) return list[0].move;
  const top = list[0].score; let best = list[0], bs = -1e9; const slip = rnd() < L.slip;
  for (const e of list) {
    const loss = Math.min(3000, top - e.score); if (loss > (slip ? L.cap : L.cap * .35) + 30) continue;
    const s = -loss * (slip ? .25 : 1) + (rnd() + rnd() - 1) * L.noise * (slip ? 1.6 : 1); if (s > bs) { bs = s; best = e; }
  }
  return best.move;
}

export function handle(q) {
  const p = pos(q.fen, q.moves);
  if (q.type === 'move') { const m = chooseMove(p, q.level); return { move: m ? uci(m) : null }; }
  if (q.type === 'all') { const l = eng.all(p, { depth: q.depth || 4, time: q.time || 900 }); return { list: l.map(e => pack(p, e)) }; }
  if (q.type === 'best') { const r = eng.best(p, { depth: q.depth || 30, time: q.time || 700 }); return r ? pack(p, r) : { move: null, score: p.inCheck() ? -MATE : 0, pv: [] }; }
  if (q.type === 'mini') { const e = q.foe[1] ? foe : hint, m = pick(e, p, q.foe); return { move: m ? uci(m) : null, score: e.top }; }
  if (q.type === 'clear') { eng.clear(); return {}; }
}
if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof window === 'undefined') self.onmessage = e => { let r; try { r = handle(e.data); } catch (x) { r = { error: String(x && x.stack || x) }; } self.postMessage({ id: e.data.id, ...r }); };
