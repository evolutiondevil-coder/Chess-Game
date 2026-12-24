// Трите въпроса преди всеки ход: кога да попитаме, кое е вярно и какво казва Жужи.
import { P, Q, K, nm, mFrom, mTo } from './core.js';
import * as C from './coach.js';

export const ASK = [null, 'Какво иска противникът?', 'Какво мое е без защита?', 'Шах, вземане, заплаха?'];
export const GAP = [3, 4, 6, 9]; // през колко свои хода се пита: колкото по-добре върви, толкова по-рядко
const BODY = [null, 'Коя твоя фигура е в опасност? Докосни я.', 'Коя твоя фигура стои без пазач? Докосни я.', 'Докосни фигура, която печелиш, или царя, ако виждаш мат.'];
const NONE = [null, 'Нищо не е в опасност', 'Всички са пазени', 'Сега няма'];
const she = v => (v & 7) === P || (v & 7) === Q;
const homeRook = (s, us) => (s & 7) % 7 === 0 && s >> 4 === (us ? 7 : 0);

// Въпрос според позицията. p: на ход е играещият. good(m): двигателят потвърждава ли, че вземането е добро
export function question(p, { rnd = Math.random, good = () => true } = {}) {
  if (p.inCheck()) return null; const us = p.side, them = us ^ 1;
  const risk = C.hanging(p, us).filter(h => h.gain >= 100), mate = C.mateThreat(p), all = C.hanging(p, them).filter(h => h.gain >= 100), win = C.mateIn1(p);
  const gain = all.filter(h => good(h.move)), clear = gain.length === all.length, loose = C.loose(p, us), wander = loose.filter(s => !homeRook(s, us) || (p.b[s] & 7) !== 4);
  const make = (k, sq, x = {}) => ({ k, sq, text: BODY[k], none: NONE[k], ...x });
  const q1 = () => make(1, [...new Set([...risk.map(h => h.sq), ...(mate ? [p.kings[us]] : [])])], { risk, mate }), q2 = () => make(2, loose), q3 = () => make(3, [...new Set([...all.map(h => h.sq), ...(win ? [p.kings[them]] : [])])], { gain: all, win });
  if (win) return q3(); if (risk.length || mate) return gain.length && clear && !mate && rnd() < .35 ? q3() : q1(); if (gain.length && clear) return q3(); if (!clear) return wander.length ? q2() : q1();
  if (wander.length && rnd() < .65) return q2(); return rnd() < .55 ? q1() : q3();
}

const who = (p, s) => `${C.SUB[p.b[s] & 7]} на ${nm(s)}`, whom = (p, s) => `${C.DEF[p.b[s] & 7]} на ${nm(s)}`;
// Отговор: s е докоснатото поле или -1 за „няма“. again: не се брои, опитай пак
export function answer(p, q, s) {
  const us = p.side, them = us ^ 1, ty = s >= 0 ? p.b[s] & 7 : 0, hit = q.sq.includes(s), ok = s < 0 ? !q.sq.length : hit;
  if (q.k === 1) {
    const x = q.risk.find(h => h.sq === s) || q.risk[0], byMate = q.mate && (s === p.kings[us] || !q.risk.length), f = q.mate && mFrom(q.mate), t = q.mate && mTo(q.mate);
    const marks = byMate ? { danger: [p.kings[us]], arrows: [{ from: f, to: t, color: 'threat' }] } : x ? { danger: q.risk.map(h => h.sq), arrows: [{ from: x.from, to: x.sq, color: 'threat' }] } : {};
    const what = byMate ? `Противникът заплашва мат с ${C.DEF[p.b[f] & 7]} на ${nm(t)}. Първо спри него!` : x ? `${C.cap(who(p, x.sq))} е под удар от ${C.DEF[x.attacker & 7]}. Премести ${she(x.piece) ? 'я' : 'го'}, защити ${she(x.piece) ? 'я' : 'го'} или вземи нападателя.` : '';
    if (ok) return { ok, text: s < 0 ? 'Да, спокойно е. Сега мисли за своя план.' : what, marks };
    if (!q.sq.length) return { ok, text: `${C.cap(who(p, s))} е на сигурно място. Сега нищо не е в опасност.`, marks };
    return { ok, text: s < 0 ? what : `${C.cap(who(p, s))} е на сигурно място. ${what}`, marks };
  }
  if (q.k === 2) {
    const marks = { focus: q.sq }, rest = q.sq.length > 1 ? ' Светят всички фигури без пазач.' : '';
    if (s >= 0 && (ty === P || ty === K)) return { again: true, text: ty === P ? 'Пешките остави настрана. Търсим кон, офицер, топ или царица без пазач.' : 'Царят е специален и не се брои. Търсим кон, офицер, топ или царица без пазач.' };
    if (ok) return { ok, text: s < 0 ? 'Да, всичко се пази едно друго. Така фигурите са силни.' : `Да, никой не пази ${whom(p, s)}. Внимавай да не остане под удар.${rest}`, marks };
    const g = s >= 0 ? p.attackers(s, us)[0] : -1, name = q.sq.length ? `Без пазач ${q.sq.length > 1 ? 'са' : 'е'} ${C.list(q.sq.slice(0, 3).map(x => who(p, x)))}.` : 'Сега всички са пазени.';
    return { ok, text: s < 0 ? name : `${C.cap(who(p, s))} има пазач: ${C.NAME[p.b[g] & 7]} на ${nm(g)}. ${name}`, marks: { ...marks, arrows: g >= 0 && s >= 0 ? [{ from: g, to: s }] : [] } };
  }
  const x = q.gain.find(h => h.sq === s) || q.gain[0], best = q.win ? 'Имаш мат в един ход! Търси шах, от който няма бягство.' : x ? `Можеш да вземеш ${whom(p, x.sq)} с ${C.DEF[x.attacker & 7]}.` : 'Сега няма лесно вземане. Потърси ход, който заплашва нещо.';
  if (ok) return { ok, text: s < 0 ? 'Да, сега няма лесен удар. Потърси ход, който заплашва нещо.' : ty === K ? 'Да, има мат в един ход! Намери го.' : `Да, ${who(p, s)} може да ти донесе точки. Намери с какво да ${she(p.b[s]) ? 'я' : 'го'} вземеш.${q.win ? ' А има и нещо още по-силно: мат!' : ''}`, marks: s < 0 ? {} : { good: ty === K ? [s] : q.gain.map(h => h.sq) } };
  const marks = q.win || !x ? {} : { good: [x.sq], arrows: [{ from: x.from, to: x.sq }] };
  if (s < 0) return { ok, text: best, marks };
  const can = p.legal().some(m => mTo(m) === s);
  return { ok, text: `${ty === K ? 'Мат още няма.' : can ? `${C.cap(who(p, s))} е ${she(p.b[s]) ? 'пазена' : 'пазен'} и размяната не печели нищо.` : `Сега нищо твое не може да вземе ${whom(p, s)}.`} ${best}`, marks };
}

// Помощта намалява: четири верни подред и въпросите стават по-редки, две грешки и се връщат
export function learn(a, ok) {
  a.n = (a.n || 0) + 1; a.run = ok ? Math.max(0, a.run) + 1 : Math.min(0, a.run) - 1;
  if (a.run >= 4 && a.lv < GAP.length - 1) { a.lv++; a.run = 0; return a.lv === GAP.length - 1 ? ' Вече си задаваш въпросите наум. Ще питам съвсем рядко.' : ' Четири верни подред! Ще питам по-рядко.'; }
  if (a.run <= -2 && a.lv > 0) { a.lv--; a.run = 0; return ' Ще питам малко по-често.'; } return '';
}
