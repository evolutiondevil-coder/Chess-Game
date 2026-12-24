// Мини игри: екраните. Правилата и противникът са в mini.js
import { Position, uci, mFrom, mTo, mPromo } from './core.js'; import { ask, abort } from './brain.js'; import { V } from './view.js'; import { S, save, points, stage, STAGE } from './store.js'; import { sfx, buzz } from './audio.js';
import { $, app, acts, screen, rectOf, modal, toast, say, fly, land, wait, setBack, btn, vbtn, abtn, head, zbtn } from './ui.js';
import { visual, piece } from './game.js'; import { playable } from './school.js'; import * as C from './coach.js'; import * as M from './mini.js'; import { star } from './draw.js';

const code = i => (i[0] === 'b' ? 8 : 0) | +i[1], stars = n => [1, 2, 3].map(k => star(n >= k)).join(''), nav = h => { $('.acts', app).innerHTML = h; }, HARD = ['Лесно', 'Средно', 'Трудно'];
const TIPS = { pawns: ['Сметни ходовете: кой ще стигне пръв?', 'Преди да бутнеш пешка, виж дали няма да я вземат.', 'Понякога се дава една пешка, за да тръгне друга.'], knight: ['Дръж коня близо до центъра. Оттам стига навсякъде.', 'Първо спри пешката, която е най-близо до края.', 'Пешките взимат по диагонал. Стой пред тях, не встрани.'], queen: ['Търси квадрат, от който нападаш две пешки наведнъж.', 'Първо спри пешката, която е най-близо до края.', 'Пешка, която друга пешка пази, може да почака. Вземи тази без пазач.'] };
let A = null;

export function minis(exit) {
  setBack(exit); screen('page puzzles', `${head('Мини игри', 'Без царе, само една идея наведнъж')}<div class="scroll"><div class="sets">${M.MINIS.map(g => { const n = S.mini[g.id] || 0; return `<button class="set" data-act="mini" data-id="${g.id}">${piece(code(g.icon))}<span><b>${g.title}</b><small>${g.note}</small></span><span class="stars" aria-label="${n} от 3 рози">${stars(n)}</span></button>`; }).join('')}</div><p class="end-note">Кратки игри за няколко минути. Всяка упражнява по едно умение, което после ще ти трябва в истинската партия.</p></div>`);
  acts.mini = d => open(d.id, () => minis(exit));
}
function open(id, exit) {
  abort(); const g = M.game(id), won = S.mini[id] || 0; A = { g, exit, lv: Math.min(3, won + 1), tok: 0, losses: 0 }; const st = playable(g.title, 'Избери ниво', ''); $('.dots', app).remove(); reset(A.lv); V.flip = false; V.pieces = Int8Array.from(A.p.b); V.marks = {}; V.base = {}; V.enter(rectOf(st, 4)); setBack(() => { A.tok++; A = null; V.input = null; land(); abort(); exit(); }); menu();
}
function menu() { const won = S.mini[A.g.id] || 0; say(`${A.g.how} ${A.g.learn}`, { m: 'happy' }); nav(A.g.lv.map((l, i) => `<button class="btn lvb ${i + 1 === A.lv ? 'pri' : 'sec'}" data-act="alv" data-i="${i + 1}"><b>${l.name}</b><small>${won > i ? 'Спечелено' : HARD[i]}</small></button>`).join('')); }
const reset = lv => { A.lv = lv; A.L = A.g.lv[lv - 1]; A.p = new Position(A.L.fen); A.moves = []; A.wait = false; A.over = false; };
acts.alv = d => { if (!A) return; begin(+d.i); };
function begin(lv) {
  reset(lv); A.tok++; land(); $('.hd p', app).textContent = `Ниво ${lv} · ${A.L.name}`; V.setPieces(A.p.b, true); V.setBase({}); nav(abtn('ahint', 'bulb', 'Подсказка') + abtn('aundo', 'undo', 'Върни') + abtn('aredo', 'first', 'Отначало') + zbtn());
  if (A.p.side) { say('Този път черните започват. Гледай и отговори.', { m: 'think' }); return void reply(); } say(A.g.id === 'pawns' ? 'Ти си с белите. Изкарай пешка напред!' : `Ти си с ${C.DEF[code(A.g.icon)]}. Коя пешка е най-лесна цел?`, { m: 'happy' }); enable();
}
const last = () => { const u = A.moves[A.moves.length - 1]; return u ? [u, u.slice(2)].map(x => x.charCodeAt(0) - 97 + (x.charCodeAt(1) - 49) * 16) : []; };
function enable() {
  const l = M.moves(A.p); V.input = { own: [...new Set(l.map(mFrom))], targets: f => l.filter(m => mFrom(m) === f).map(m => ({ sq: mTo(m), cap: !!A.p.captured(m), grade: '' })), move: moved, select: s => s >= 0 && sfx('tap') };
}
async function animate(m) { const v = visual(A.p, m); A.p.make(m); A.moves.push(uci(m)); sfx(v.promo ? 'promo' : v.cap >= 0 ? 'take' : 'move'); buzz(12); V.setBase({ last: [v.from, v.to] }); await V.move(v, A.p.b); }
async function moved(f, t) {
  const a = A, m = M.moves(a.p).find(m => mFrom(m) === f && mTo(m) === t); if (!m) return; V.input = null; land(); const tok = ++a.tok; await animate(m); if (A !== a || tok !== a.tok) return;
  const r = M.outcome(a.p, m); if (r) return finish(r);
  const h = a.lv < 3 && C.hanging(a.p, 0).find(x => (x.piece & 7) !== 1); // фигурата остава под удар: предложи връщане
  if (h) { a.wait = true; sfx('bad'); buzz([30, 40, 30]); V.setBase({ last: [f, t], danger: [h.sq], arrows: [{ from: h.from, to: h.sq, color: 'threat' }] }); say(`Там пешката ще вземе ${C.DEF[h.piece & 7]}!`, { m: 'oh', tag: 'Помисли пак' }); return nav(btn('aback', 'Върни хода', 'pri wide') + btn('akeep', 'Остави го', 'sec wide')); }
  reply();
}
const play = () => nav(abtn('ahint', 'bulb', 'Подсказка') + abtn('aundo', 'undo', 'Върни') + abtn('aredo', 'first', 'Отначало') + zbtn());
async function reply() {
  const a = A, tok = ++a.tok, t0 = performance.now(), r = await ask({ type: 'mini', fen: a.L.fen, moves: a.moves, foe: a.L.foe }); await wait(Math.max(0, 600 - (performance.now() - t0))); if (A !== a || tok !== a.tok) return;
  const m = a.p.find(r.move); if (!m) return; await animate(m); if (A !== a || tok !== a.tok) return; const o = M.outcome(a.p, m); if (o) return finish(o); talk(); enable();
}
function talk() { const c = M.comment(A.p); V.setBase({ last: last(), danger: c.danger || [], good: c.good || [] }); say(c.text, { m: c.m }); }
function back(n) { while (n-- && A.moves.length) { A.p.unmake(); A.moves.pop(); } A.tok++; A.wait = false; A.over = false; land(); V.setPieces(A.p.b, true); V.setBase({ last: last() }); play(); enable(); }
acts.aback = () => { if (!A?.wait) return; back(1); say('Добро решение. Потърси по-сигурно място.', { m: 'happy' }); };
acts.akeep = () => { if (!A?.wait) return; A.wait = false; play(); reply(); };
acts.aundo = () => { if (!A || A.over) return; const first = A.p.side === 1 && !A.wait, n = first ? 1 : 2, keep = new Position(A.L.fen).side; if (A.moves.length - n < keep) return toast('Няма ход за връщане'); if (first) abort(); back(n); talk(); };
acts.aredo = () => { if (A) { abort(); begin(A.lv); } };
acts.ahint = async () => {
  const a = A; if (!a || !V.input) return; const tok = a.tok; say('Мисля…', { m: 'think' }); const r = await ask({ type: 'mini', fen: a.L.fen, moves: a.moves, foe: [30, 0] }); if (A !== a || tok !== a.tok || !V.input) return; const m = a.p.find(r.move); if (!m) return;
  V.setBase({ last: last(), focus: [mFrom(m)], arrows: [{ from: mFrom(m), to: mTo(m) }] }); fly(mTo(m), 1700); say(`${C.cap(C.describe(a.p, m))}. ${M.why(a.p, m)}${r.score < -9000 ? ' Положението е трудно. Можеш и да върнеш ход.' : ''}`, { m: 'happy', tag: 'Подсказка' });
};
async function finish(o) {
  const a = A, win = o.winner === 0, id = a.g.id, old = stage(points()).n, was = S.mini[id] || 0; a.over = true; const tok = ++a.tok; V.input = null; if (win) { S.mini[id] = Math.max(was, a.lv); save(); V.shower(); a.losses = 0; } else a.losses++; sfx(win ? 'win' : 'lose'); await wait(900); if (A !== a || tok !== a.tok) return;
  const now = stage(points()).n; if (now > old) toast(`Розата порасна: ${STAGE[now]}`); const it = C.SUB[code(a.g.icon)], WHY = win ? { end: 'Пешката ти стигна първа до края.', all: 'Взе всички пешки.', stuck: 'Черните останаха без ход.' } : { end: 'Черна пешка стигна до края.', all: id === 'pawns' ? 'Черните взеха всички твои пешки.' : `${C.cap(it)} беше ${id === 'queen' ? 'взета' : 'взет'}.`, stuck: 'Остана без ход.' };
  const next = win && a.lv < 3, v = await modal(`<div class="end ${win ? 'won' : ''}"><div class="bigstars">${stars(S.mini[id] || 0)}</div><h3>${win ? 'Успя!' : 'Този път не успя'}</h3><p>${WHY[o.why]}</p>${win ? (next ? '' : '<p class="sug">Това беше най-трудното ниво. Чудесно!</p>') : `<p class="sug">${TIPS[id][(a.losses - 1) % 3]}</p>`}<div class="col">${next ? vbtn('n', `Напред: ${a.g.lv[a.lv].name.toLowerCase()}`, 'pri') : ''}${win ? '' : vbtn('u', 'Върни последния ход', 'pri')}${vbtn('r', win ? 'Още веднъж' : 'Отначало', 'sec')}${vbtn('', 'Към мини игрите', 'txt')}</div></div>`, { cls: 'mid' });
  if (A !== a) return; if (v === 'n') begin(a.lv + 1); else if (v === 'r') begin(a.lv); else if (v === 'u') { back(a.p.side === 0 ? 2 : 1); say('Върнахме се малко назад. Потърси друг ход.', { m: 'think' }); } else { const e = a.exit; A = null; land(); abort(); e(); }
}
