// „Остро око“: кратки въпроси върху истински позиции. Играещият винаги е с белите, отдолу.
import { Position, P, K, nm, mFrom, mTo } from './core.js';
import * as C from './coach.js';

export const EYES = [
  { id: 'att', icon: 'b2', title: 'Кой напада?', note: 'Намери откъде идва ударът', how: 'Една твоя фигура свети. Докосни черната фигура, която я напада.', goal: [5, 9, 13] },
  { id: 'loose', icon: 'b3', title: 'Без пазач', note: 'Открий фигурата, която никой не пази', how: 'Една черна фигура е останала без пазач. Намери я и я докосни. Пешките и царят не се броят.', goal: [4, 7, 10] },
  { id: 'count', icon: 'b4', title: 'Преброй', note: 'Нападат ли повече, отколкото пазят?', how: 'Една черна фигура свети. Преброй кой я напада и кой я пази, после реши струва ли си да я вземеш.', goal: [8, 13, 18] }];
export const roses = (id, n) => EYES.find(e => e.id === id).goal.filter(g => n >= g).length;

// Същата позиция, но с разменени цветове
export const mirror = b => b.split('/').reverse().join('/').replace(/[a-z]/gi, c => c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase());
// Всички годни позиции, подредени от малко към много фигури
export function makePool(fens) {
  const out = new Map(); for (const f of fens) for (const b of [f.split(' ')[0], mirror(f.split(' ')[0])]) { const fen = b + ' w - - 0 1', p = new Position(fen); if (!p.inCheck(0) && !p.inCheck(1)) out.set(b, { fen, n: b.replace(/[^a-z]/gi, '').length }); }
  return [...out.values()].sort((a, b) => a.n - b.n);
}

const each = (p, side, f) => { for (let s = 0; s < 120; s++) if (!(s & 0x88) && p.b[s] && p.b[s] >> 3 === side) f(s, p.b[s] & 7); };
const squares = (p, side, ok = () => true) => { const o = []; each(p, side, (s, t) => ok(t) && o.push(s)); return o; };
// Ясно ли се вижда: никоя от фигурите не е вързана и зад нея няма скрита втора
function plain(p, s, by, list) {
  for (const a of list) { const v = p.b[a]; if ((v & 7) === K) continue; p.b[a] = 0; const pin = p.inCheck(by), more = p.attackers(s, by).length !== list.length - 1; p.b[a] = v; if (pin || more) return false; } return true;
}

const make = {
  att(p) { const o = []; each(p, 0, (s, t) => { if (t === K) return; const a = p.attackers(s, 1); if (a.length === 1 && plain(p, s, 1, a)) o.push({ sq: s, ok: a, pick: squares(p, 1) }); }); return o; },
  loose(p) { const all = squares(p, 1, t => t !== P && t !== K), l = C.loose(p, 1); if (all.length < 2 || l.length !== 1) return []; for (const s of all) if (s !== l[0] && !plain(p, s, 1, p.attackers(s, 1))) return []; return [{ sq: -1, ok: l, pick: all }]; },
  count(p) {
    const o = []; each(p, 1, (s, t) => { if (t === K) return; const a = p.attackers(s, 0), d = p.attackers(s, 1); if (!a.length || a.length > 3 || d.length > 3 || a.length + d.length < 2 || !plain(p, s, 0, a) || !plain(p, s, 1, d)) return;
      const g = Math.max(...p.legal().filter(m => mTo(m) === s).map(m => p.see(m)), -9999); if (g === -9999 || Math.abs(g) < 100) return; o.push({ sq: s, att: a, def: d, take: g > 0 }); }); return o;
  },
};
// Нова позиция. n: колко верни има дотук, за да става постепенно по-трудно; skip: току-що показаните
export function task(kind, pool, n = 0, rnd = Math.random, skip = []) {
  const mid = Math.min(.8, .12 + n * .05), lo = Math.floor(Math.max(0, mid - .2) * pool.length), hi = Math.ceil(Math.min(1, mid + .2) * pool.length);
  for (let i = 0; i < 400; i++) { const [a, b] = i < 200 ? [lo, hi] : [0, pool.length], x = pool[a + Math.floor(rnd() * (b - a))]; if (skip.includes(x.fen)) continue; const p = new Position(x.fen), l = make[kind](p); if (l.length) return { kind, fen: x.fen, p, ...l[Math.floor(rnd() * l.length)] }; } return null;
}
// Трите стъпки на „Преброй“ върху една и съща фигура
const it = v => C.NAME[v & 7] === 'пешка' || C.NAME[v & 7] === 'царица' ? 'я' : 'го';
export const steps = t => { const v = t.p.b[t.sq], w = C.DEF[v & 7]; return [
  { text: `Колко твои фигури нападат ${w} на ${nm(t.sq)}?`, opts: ['0', '1', '2', '3'], right: t.att.length, from: t.att, why: `Нападателите са ${t.att.length}.`.replace('Нападателите са 1.', 'Нападателят е един.') },
  { text: `А колко черни фигури ${it(v)} пазят?`, opts: ['0', '1', '2', '3'], right: t.def.length, from: t.def, why: t.def.length ? `Пазачите са ${t.def.length}.`.replace('Пазачите са 1.', 'Пазачът е един.') : 'Няма нито един пазач.' },
  { text: `Струва ли си да ${it(v)} вземеш?`, opts: ['Не', 'Да'], right: +t.take, from: t.att, why: verdict(t) }]; };
const verdict = t => { const v = t.p.b[t.sq] & 7, low = Math.min(...t.att.map(a => C.pts(t.p.b[a]) || 10)), c = C.cap(C.SUB[v]); if (!t.def.length) return `${c} няма пазач. Взимаш без загуба.`; if (t.take) return low < C.pts(v) ? `Да: даваш по-малко, отколкото взимаш, дори да ${it(v)} пазят.` : `Да: нападателите са повече от пазачите (${t.att.length} срещу ${t.def.length}).`; return `Не: ${C.SUB[v]} има пазач и ще дадеш повече, отколкото взимаш.`; };
// Какво казва Жужи при грешка
export const why = t => t.kind === 'att' ? `Ударът идва от ${C.DEF[t.p.b[t.ok[0]] & 7]} на ${nm(t.ok[0])}. Виж стрелката.` : `Без пазач е ${C.SUB[t.p.b[t.ok[0]] & 7]} на ${nm(t.ok[0])}.`;
