// „Твоите грешки“: грубите грешки от партиите се пазят и се връщат след няколко дни.
import { Position, START, MATE, uci } from './core.js'; import { S, save } from './store.js'; import * as Grow from './grow.js';

const WAIT = [3, 7], MAX = 30, PER_GAME = 3; // дни до следващото връщане; след второто връщане грешката е научена
export const day = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const MON = ['януари', 'февруари', 'март', 'април', 'май', 'юни', 'юли', 'август', 'септември', 'октомври', 'ноември', 'декември'];
export const date = n => { const d = new Date(n * 864e5); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
const key = f => f.split(' ').slice(0, 4).join(' ');

export const due = (t = day()) => S.miss.filter(x => x.due <= t);
export const nextIn = (t = day()) => S.miss.length ? Math.max(0, Math.min(...S.miss.map(x => x.due)) - t) : -1;
// Добрите отговори: почти толкова силни, колкото най-добрият ход
export const fine = (list, u) => { const e = list.find(x => x.move === u); return !!e && (list[0].score > MATE - 200 ? e.score > MATE - 200 : list[0].score - e.score <= 60); };

// Става ли тази грешка за задача: ясна, не в отдавна решена партия и без десетки верни отговори
export function fits(list, u) {
  const e = list?.find(x => x.move === u), top = list?.[0]; if (!e || list.length < 3) return 0; const loss = top.score - e.score;
  if (top.score > MATE - 200) { const n = MATE - top.score; if (e.score > MATE - 200 || !(n <= 1 || n <= 3 && e.score < 900)) return 0; }
  else if (loss < 150 || top.score < -700 || e.score > 700) return 0;
  return list.filter(x => fine(list, x.move)).length <= 10 ? Math.max(1, loss) : 0;
}
export function add({ fen, u, prev = '' }, t = day()) {
  const i = S.miss.findIndex(x => key(x.f) === key(fen)); if (i >= 0) S.miss.splice(i, 1);
  S.miss.push({ f: fen, u, l: prev, d: t, due: t, b: 0 }); if (S.miss.length > MAX) S.miss.splice(0, S.miss.length - MAX); save();
}
export const drop = x => { S.miss = S.miss.filter(y => y !== x); save(); };
// clean: решена без грешка и без показан ход. Връща след колко дни ще дойде пак (0: научена)
export function solved(x, clean, t = day()) {
  if (!clean) { x.b = 0; x.due = t + 1; save(); return 1; }
  S.fixed++; if (x.b >= WAIT.length) { drop(x); return 0; } x.due = t + WAIT[x.b++]; save(); return x.due - t;
}

// Партиите без помощ се преглеждат след края, докато играта стои на началния екран
export function later(g) { if (g.moves.length < 10) return; S.pend.push({ id: g.id, me: g.me, m: g.moves, lv: g.level, r: g.r, d: day() }); if (S.pend.length > 3) S.pend.shift(); save(); }
export const waiting = id => S.pend.some(x => x.id === id);
// log: записът за „Твоят напредък“ от същия анализ
export function store(id, found, log) { const g = S.pend.find(x => x.id === id); if (g && log) Grow.add(log, { id, d: g.d ?? day(), mode: 'solo', lv: g.lv || 0, me: g.me, moves: g.m, r: g.r || '' }); const l = found.sort((a, b) => b.loss - a.loss).slice(0, PER_GAME); for (const x of l) add(x); S.pend = S.pend.filter(x => x.id !== id); save(); return l.length; }
// ask: връзката с двигателя. Ако тя бъде прекъсната, партията остава за следващия път
let busy = null; const soon = (ask, q) => { let t; return Promise.race([ask(q), new Promise(r => { t = setTimeout(r, 5000, null); })]).finally(() => clearTimeout(t)); };
// Който попита, докато вече се разглежда, чака същия резултат
export const collect = ask => busy || (S.pend.length ? busy = scan(ask).finally(() => { busy = null; }) : Promise.resolve(0));
async function scan(ask) {
  let n = 0;
  while (S.pend.length) { const g = S.pend[0], p = new Position(START), found = [], log = Grow.fresh(); for (let i = 0; i < g.m.length; i++) { if (i % 2 === g.me) { const a = await soon(ask, { type: 'all', fen: START, moves: g.m.slice(0, i), depth: 4, time: 250 }); if (!a?.list || !waiting(g.id)) return n; Grow.note(log, p, p.find(g.m[i]), g.m[i], a.list); const loss = fits(a.list, g.m[i]); if (loss) found.push({ fen: p.fen(), u: g.m[i], prev: g.m[i - 1], loss }); } const m = p.find(g.m[i]); if (!m) break; p.make(m); } n += store(g.id, found, log); }
  return n;
}
