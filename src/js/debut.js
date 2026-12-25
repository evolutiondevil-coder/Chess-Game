// „Първите 8 хода“: правила за началото, план с причини и отговори на противника. Не пипа екрана.
// Няма един верен ход: приема се всеки ход, който не губи, а планът служи само за подсказка.
import { Position, P, N, B, K, VAL, uci, mFrom, mTo, mFlag } from './core.js';
import * as C from './coach.js';

export const LEN = 8;
// Полета: a1=0, h8=119. Условията пазят причината да е вярна в самата позиция
const at = (p, q, x) => p.b[q] === x, w = { P, N, B }, b = { P: P | 8, N: N | 8, B: B | 8 }, D4 = 51, E4 = 52, D5 = 67, E5 = 68;
export const DEBUTS = [
  { id: 'italian', icon: 'w3', side: 0, title: 'Италианска партия', note: 'С белите, бързо към рокада', how: 'Ти си с белите. Заеми центъра, изкарай конете и офицерите и направи рокада.',
    plan: [['e2e4', 'Пешката заема центъра и отваря път на офицера и царицата.'],
      ['d2d4', 'Втора пешка в центъра. Фигурите ти получават много място.', p => at(p, E4, w.P) && !at(p, E5, b.P) && !at(p, 66, b.P)], ['e4d5', 'Разменяш пешките в центъра и отваряш път на фигурите си.', p => at(p, D5, b.P)],
      ['g1f3', 'Конят излиза към центъра и напада e5.', p => at(p, E5, b.P)], ['g1f3', 'Конят излиза към центъра. Рокадата е по-близо.'],
      ['f1c4', 'Офицерът гледа към f7, най-слабото поле в началото.', p => !at(p, D5, b.P) && !at(p, 84, b.P)], ['f1d3', 'Офицерът гледа към h7 и освобождава място за рокада.', p => !at(p, 35, w.P)], ['f1e2', 'Офицерът излиза спокойно и освобождава място за рокада.'],
      ['d2d3', 'Пешката подкрепя e4 и отваря път на другия офицер.', p => at(p, E4, w.P)], ['b1c3', 'Конят излиза към центъра и пази e4.', p => at(p, E4, w.P)], ['b1c3', 'Конят излиза към центъра.'],
      ['c1g5', 'Офицерът напада коня и му пречи да се движи спокойно.', p => at(p, 85, b.N)], ['c1e3', 'Още един офицер влиза в играта.'], ['c1f4', 'Още един офицер влиза в играта.'],
      ['c2c3', 'Пешката пази d4 от черните фигури.'], ['f1e1', 'Топът застава зад центъра и пази e4.', p => at(p, E4, w.P)], ['h2h3', 'Пешката не пуска фигура на g4.']] },
  { id: 'london', icon: 'w1', side: 0, title: 'Лондонска система', note: 'С белите, едно и също подреждане', how: 'Ти си с белите. Пешка на d4, офицер на f4, после пирамида от пешки и рокада.',
    plan: [['d2d4', 'Пешката заема центъра, а царицата вече я пази.'], ['c1f4', 'Офицерът излиза, преди пешката да затвори пътя му.', p => !at(p, 36, w.P)],
      ['e2e3', 'Пешката пази d4 и f4 и отваря път на другия офицер.', p => at(p, D4, w.P) && at(p, 53, w.B)], ['e2e3', 'Пешката подкрепя центъра и отваря път на офицера.'], ['g1f3', 'Конят отива на любимото си място и пази центъра.'],
      ['f1d3', 'Офицерът гледа към h7 и освобождава място за рокада.'], ['f1e2', 'Офицерът излиза спокойно и освобождава място за рокада.'],
      ['c2c3', 'Пирамидата е завършена: c3, d4 и e3 се пазят взаимно.', p => at(p, D4, w.P) && at(p, 36, w.P)], ['b1d2', 'Конят излиза, без да пречи на пешката c.'], ['f4g3', 'Офицерът се дръпва на спокойно място.', p => p.attackers(53, 1).length > 0], ['h2h3', 'Прозорче за офицера, ако го подгонят.', p => at(p, 53, w.B)], ['f1e1', 'Топът застава зад центъра и подготвя e4.']] },
  { id: 'black', icon: 'b2', side: 1, title: 'С черните', note: 'Отговори на всякакво начало', how: 'Ти си с черните. Виж първия ход на белите, вземи своя част от центъра и скрий царя.',
    plan: [['e7e5', 'Пешката заема центъра и отваря път на офицера и царицата.', p => !at(p, D5, b.P)], ['d7d5', 'Пешката застава в центъра и спира белите.', p => !at(p, E5, b.P)],
      ['b8c6', 'Конят излиза към центъра и пази e5.', p => at(p, E5, b.P)], ['e7e6', 'Белите нападат d5. Подкрепяш я и отваряш път на офицера.', p => at(p, D5, b.P) && at(p, 50, w.P)], ['g8f6', 'Конят излиза към центъра и отваря място за рокада.'], ['e7e6', 'Пешката подкрепя d5 и отваря път на офицера.', p => at(p, D5, b.P)],
      ['f8c5', 'Офицерът гледа към f2, слабото поле на белите.', p => at(p, E5, b.P)], ['f8e7', 'Офицерът излиза спокойно и освобождава място за рокада.'], ['f8d6', 'Офицерът излиза и освобождава място за рокада.', p => !at(p, 99, b.P)],
      ['d7d6', 'Пешката подкрепя e5 и отваря път на другия офицер.', p => at(p, E5, b.P)], ['b8c6', 'Конят излиза към центъра.'], ['c8g4', 'Офицерът напада коня и му пречи да се движи спокойно.', p => at(p, 37, w.N)], ['c8f5', 'Още един офицер влиза в играта.'], ['c8e6', 'Още един офицер влиза в играта.'],
      ['b8d7', 'Конят излиза и пази другия кон.', p => at(p, 85, b.N)], ['f8e8', 'Топът застава зад центъра.'], ['h7h6', 'Пешката не пуска фигура на g5.', p => !at(p, 70, w.B)]] }];
export const debut = id => DEBUTS.find(d => d.id === id);

// Отговори на противника. Първият път играе първата линия, после избира измежду всички
const LINES = {
  italian: ['e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8', 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 e1g1 d7d6 b1c3 e8g8', 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8e7 e1g1 e8g8 b1c3 d7d6', 'e2e4 e7e5 g1f3 d7d6 f1c4 g8f6 d2d3 f8e7 e1g1 e8g8', 'e2e4 e7e5 f1c4 g8f6 d2d3 b8c6 g1f3 f8c5', 'e2e4 e7e5 b1c3 g8f6 g1f3 b8c6 f1c4 f8c5', 'e2e4 c7c5 g1f3 d7d6 f1c4 g8f6 d2d3 b8c6 e1g1 g7g6 b1c3 f8g7', 'e2e4 e7e6 g1f3 d7d5 e4d5 e6d5 d2d4 g8f6 f1d3 f8d6', 'e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7', 'e2e4 e7e6 d2d4 d7d5 e4d5 e6d5 g1f3 g8f6 f1d3 f8d6 e1g1 e8g8', 'e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 g1f3 g8f6 f1d3 b8c6 e1g1 c8g4', 'e2e4 c7c6 g1f3 d7d5 e4d5 c6d5 d2d4 g8f6'],
  london: ['d2d4 d7d5 c1f4 g8f6 e2e3 e7e6 g1f3 f8e7 f1d3 e8g8 b1d2 c7c5 c2c3 b8c6 e1g1 b7b6', 'd2d4 d7d5 c1f4 g8f6 e2e3 e7e6 g1f3 f8d6 f4g3 e8g8 f1d3 c7c5 c2c3 b8c6', 'd2d4 d7d5 c1f4 g8f6 e2e3 c7c5 c2c3 b8c6 g1f3 e7e6 b1d2 f8d6', 'd2d4 d7d5 c1f4 c8f5 e2e3 e7e6 g1f3 g8f6 f1d3 f5d3', 'd2d4 g8f6 c1f4 g7g6 e2e3 f8g7 g1f3 e8g8 f1e2 d7d6 e1g1 b8d7', 'd2d4 g8f6 c1f4 e7e6 e2e3 f8e7 g1f3 e8g8 f1d3 d7d5', 'd2d4 d7d5 g1f3 g8f6 c1f4 e7e6 e2e3 f8e7'],
  black: ['e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 e1g1 e8g8 c2c3 d7d6 f1e1', 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8 g1f3 b8d7 f1d3', 'e2e4 e7e5 b1c3 g8f6 f1c4 b8c6 d2d3 f8c5 g1f3 d7d6', 'd2d4 d7d5 g1f3 g8f6 c1f4 e7e6 e2e3 f8e7 f1d3 e8g8 e1g1', 'd2d4 g8f6 c2c4 e7e6 b1c3 d7d5 g1f3 f8e7 c1f4 e8g8 e2e3', 'e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 g1f3 g8f6 d2d4', 'e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7', 'c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 e2e3 f8b4', 'g1f3 d7d5 d2d4 g8f6 c1f4 e7e6 e2e3 f8e7'] };
const key = p => p.fen().split(' ').slice(0, 4).join(' '), books = {};
const book = id => { if (books[id]) return books[id]; const o = new Map(), me = debut(id).side; for (const l of LINES[id]) { const p = new Position(); for (const u of l.split(' ')) { const m = p.find(u); if (!m) throw new Error('линия ' + l); if (p.side !== me) { const k = key(p), a = o.get(k) || []; if (!a.includes(u)) a.push(u); o.set(k, a); } p.make(m); } } return books[id] = o; };
// null: книгата свърши, нататък отговаря двигателят
export function answer(p, id, { main = false, rnd = Math.random } = {}) { const a = book(id).get(key(p)); return a ? a[main ? 0 : Math.floor(rnd() * a.length)] : null; }

// Трите цели на началото
const CENTER = [[51, 52], [67, 68]], HOME = [1, 2, 5, 6];
export function goals(moves, side) {
  const p = new Position(), h = side ? 112 : 0, out = new Set(), g = { center: false, out: 0, castled: false, lost: 0 };
  for (const u of moves) { const m = p.find(u), f = mFrom(m); if (p.side === side) { if (HOME.includes(f - h)) out.add(f); if (mFlag(m) === 3) g.castled = true; } else if (HOME.includes(mTo(m) - h) && p.b[mTo(m)]) out.add(mTo(m)); p.make(m); if (CENTER[side].some(s => p.b[s] === (P | side << 3))) g.center = true; }
  g.out = out.size; let v = 0; for (let s = 0; s < 120; s++) if (!(s & 0x88) && p.b[s] && (p.b[s] & 7) !== K) v += VAL[p.b[s] & 7] * (p.b[s] >> 3 === side ? 1 : -1);
  const risk = p.side !== side ? C.hanging(p, side)[0]?.gain || 0 : -(C.hanging(p, side ^ 1)[0]?.gain || 0); g.lost = Math.max(0, risk - v); return g;
}
export const NEED = 3, PIECE = 250; // PIECE: от колко загуба се смята, че липсва фигура, а не пешка
// Рози: по една за всяка цел, минус една, ако е загубена фигура
export const roses = g => Math.max(0, g.center + (g.out >= NEED) + g.castled - (g.lost >= PIECE));
export const next = g => !g.center ? 'Следва: пешка в центъра.' : g.out < 2 ? 'Следва: изкарай кон или офицер.' : !g.castled && g.out < NEED ? 'Следва: още една фигура и рокада.' : !g.castled ? 'Следва: скрий царя с рокада.' : g.out < 4 ? 'Следва: включи и последните фигури.' : 'Всичко е в игра. Избери си цел и събирай сили.';

// Първият ход от плана, който става сега: не губи нищо и причината му е вярна
const line = (p, id, u) => debut(id).plan.find(([v, , ok]) => v === u && (!ok || ok(p)));
const PTS = [0, 1, 3, 3, 5, 9, 0], HIDE = 'Царят се скрива, а топът влиза в играта.', sound = (p, m) => C.drops(p, m) < 80;
// Ход с царя, който проваля рокадата, въпреки че има почти толкова добър друг ход. Връща другия ход
function calm(p, list, u) { const m = p.find(u); if ((p.b[mFrom(m)] & 7) !== K || mFlag(m) === 3 || !(p.castle & (p.side ? 12 : 3))) return null; return list.find(e => list[0].score - e.score <= 70 && (p.b[mFrom(p.find(e.move))] & 7) !== K) || null; }
// Ясното вземане на фигура е пред хитрия междинен ход, ако двата са почти еднакво силни
const plain = (p, list, m) => C.motifs(p, m).mate || p.captured(m) ? m : list.filter(e => list[0].score - e.score <= 130).map(e => p.find(e.move)).find(x => p.captured(x) && C.motifs(p, x).capture?.gain >= 200 && sound(p, x)) || m;
// Подсказка. list е от ask({type:'all'})
export function hint(p, id, list) {
  const top = list[0].score, by = new Map(list.map(e => [e.move, e.score])), ok = (u, max = 60) => by.has(u) && top - by.get(u) <= max && sound(p, p.find(u)), tactic = plain(p, list, p.find((calm(p, list, list[0].move) || list[0]).move)), T = C.motifs(p, tactic);
  if (!(T.mate || T.capture?.gain >= 200)) { const cs = p.legal().find(m => mFlag(m) === 3 && ok(uci(m), 90)); if (cs) return { m: cs, text: HIDE }; const e = debut(id).plan.find(([u, , c]) => ok(u) && (!c || c(p))); if (e) return { m: p.find(e[0]), text: reason(p, p.find(e[0]), id, null, top) }; }
  return { m: tactic, text: reason(p, tactic, id, null, top) };
}
// Причината за хода. prev е предишният ход на противника, ако е взел фигура
function reason(p, m, id, prev, score = 0) {
  const T = C.motifs(p, m), u = uci(m), minor = [N, B].includes(p.b[mFrom(m)] & 7) && HOME.includes(mFrom(m) - (p.side ? 112 : 0));
  if (T.mate || T.fork) return C.whyGood(p, m, score); if (prev && prev.took && prev.to === mTo(m)) return PTS[prev.took] === PTS[p.captured(m) & 7] ? 'Взимаш обратно. Размяната е равна.' : 'Взимаш обратно. Така не губиш повече.';
  if (p.inCheck()) return `Спираш шаха${p.captured(m) ? ' и взимаш нападателя' : minor ? ' и изкарваш нова фигура' : ''}.`; if (T.saved || T.capture?.gain > 50) return C.whyGood(p, m, score); if (mFlag(m) === 3) return HIDE;
  return line(p, id, u)?.[1] || C.whyGood(p, m, score);
}
// Коментар на хода: { stop } го връща за размисъл, иначе е похвала или кратък съвет
export function comment(p, m, id, list, moves) {
  const u = uci(m), top = list[0].score, e = list.find(x => x.move === u), loss = e ? top - e.score : 0, g = e ? C.grade(loss, top, e.score) : 'ok', side = p.side, G = goals(moves, side), f = mFrom(m), t = p.b[f] & 7;
  if (C.serious(p, m, g, loss)) { const w = C.whyBad(p, m, e?.pv?.[1] || '', loss); return { stop: true, text: w.text, arrow: w.arrow, squares: w.squares, m: 'oh' }; }
  const q = new Position(); let again = false, prev = null; const where = new Map(); for (const x of moves) { const a = q.find(x); if (q.side === side) { where.set(mTo(a), true); } else where.delete(mTo(a)); if (q.side === side) where.delete(mFrom(a)); prev = { to: mTo(a), took: q.captured(a) & 7 }; q.make(a); } again = t > P && t < K && where.has(f) && !p.captured(m) && !C.hanging(p, side).some(h => h.sq === f);
  if (C.earlyQueen(p, m, moves.length)) return { text: 'Царицата излезе рано. Могат да я гонят и да печелят време. Първо изкарай конете и офицерите.', m: 'think' };
  if (loss > 20 && again && G.out < 4) return { text: `${C.cap(C.SUB[t])} вече беше в игра. Докато другите чакат, изкарвай нова фигура.`, m: 'think' };
  if (loss > 20 && t === P && [0, 7].includes(mTo(m) & 7) && G.out < NEED) return { text: 'Пешка на ръба не помага на центъра. Това може да почака.', m: 'think' };
  if (calm(p, list, u)) return { text: 'Царят вече не може да направи рокада. По-добре да остане на място до нея.', m: 'think' };
  return { text: reason(p, m, id, prev, e?.score), m: loss <= 30 ? 'joy' : 'happy', best: loss <= 30 };
}
