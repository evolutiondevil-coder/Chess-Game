// „Първите 8 хода“: екраните. Правилата, планът и обясненията са в debut.js
import { Position, uci, mFrom, mTo, mPromo } from './core.js'; import { ask, abort } from './brain.js'; import { V } from './view.js'; import { S, save, points, stage, STAGE } from './store.js'; import { sfx, buzz } from './audio.js';
import { $, app, acts, screen, fit, rectOf, modal, toast, say, fly, land, wait, setBack, btn, vbtn, abtn, head, zbtn } from './ui.js';
import { visual, piece, startGame, over1 } from './game.js'; import { playable } from './school.js'; import * as C from './coach.js'; import * as D from './debut.js'; import { star, ic } from './draw.js';

const code = i => (i[0] === 'b' ? 8 : 0) | +i[1], stars = n => [1, 2, 3].map(k => star(n >= k)).join(''), nav = h => { $('.acts', app).innerHTML = h; }, START = new Position().fen(), FOE = 5; // ниво на противника, след като свърши книгата
let A = null;

export function debuts(exit) {
  setBack(exit); screen('page puzzles', `${head('Първите 8 хода', 'Три цели: център, фигури, рокада')}<div class="scroll"><div class="sets">${D.DEBUTS.map(d => { const n = S.debut[d.id] || 0; return `<button class="set" data-act="debut" data-id="${d.id}">${piece(code(d.icon))}<span><b>${d.title}</b><small>${d.note}</small></span><span class="stars" aria-label="${n} от 3 рози">${stars(n)}</span></button>`; }).join('')}</div><p class="end-note">Няма ходове за наизустяване. Играй по правилата, а Жужи ще ти казва причината. Противникът отговаря различно всеки път.</p></div>`);
  acts.debut = d => open(d.id, () => debuts(exit));
}
function open(id, exit) {
  abort(); const d = D.debut(id); A = { d, exit, tok: 0 }; const st = playable(d.title, '', ''); reset(); V.flip = d.side === 1; V.pieces = Int8Array.from(A.p.b); V.marks = {}; V.base = {}; V.enter(rectOf(st, 4)); setBack(() => { const e = A?.exit || exit; close(); e(); }); begin();
}
const close = () => { if (A) A.tok++; A = null; V.input = null; land(); abort(); };
const reset = () => { A.p = new Position(); A.moves = []; A.list = null; A.wait = null; A.over = false; };
const mine = () => Math.ceil((A.moves.length - A.d.side) / 2), last = () => { const u = A.moves[A.moves.length - 1]; return u ? [u, u.slice(2)].map(x => x.charCodeAt(0) - 97 + (x.charCodeAt(1) - 49) * 16) : []; };
const tools = () => nav(abtn('bhint', 'bulb', 'Подсказка') + abtn('bundo', 'undo', 'Върни') + abtn('bredo', 'first', 'Отначало') + zbtn());
function bar() { const g = D.goals(A.moves, A.d.side); $('.hd .ht', app).innerHTML = `<h2>${A.d.title}</h2><p>Ход ${Math.min(D.LEN, mine() + (A.p.side === A.d.side ? 1 : 0)) || 1} от ${D.LEN}</p>`; $('.dots', app).innerHTML = [['Център', g.center], [`Фигури ${Math.min(D.NEED, g.out)}/${D.NEED}`, g.out >= D.NEED], ['Рокада', g.castled]].map(([t, ok]) => `<span class="goal${ok ? ' ok' : ''}">${t}</span>`).join(''); fit(); return g; }
function begin() {
  reset(); A.tok++; land(); V.setPieces(A.p.b, true); V.setBase({}); tools(); bar(); say(A.d.how, { m: 'happy' }); if (A.d.side) { V.input = null; return void reply(1500); } enable();
}
function enable() {
  const l = A.p.legal(); V.input = { own: [...new Set(l.map(mFrom))], targets: f => { const o = new Map(); for (const m of l) if (mFrom(m) === f) o.set(mTo(m), { sq: mTo(m), cap: !!A.p.captured(m), grade: '' }); return [...o.values()]; }, move: moved, select: s => s >= 0 && sfx('tap') };
  think(); // оценките се смятат, докато се мисли, за да идва отговорът веднага
}
const think = () => { const a = A; return A.list ||= ask({ type: 'all', fen: START, moves: [...a.moves], depth: 5, time: 700 }).then(r => r.list || null); };
async function animate(m) { const v = visual(A.p, m); A.p.make(m); A.moves.push(uci(m)); A.list = null; sfx(A.p.inCheck() ? 'check' : v.cap >= 0 ? 'take' : v.rook ? 'castle' : 'move'); buzz(12); V.setBase({ last: [v.from, v.to], check: A.p.inCheck() ? A.p.kings[A.p.side] : -1 }); await V.move(v, A.p.b); }
async function moved(f, t) {
  const a = A, l = a.p.legal(f).filter(m => mTo(m) === t), m = l.find(m => mPromo(m) === 5) || l[0]; if (!m) return; V.input = null; land(); const tok = ++a.tok, before = a.p.clone(), was = [...a.moves], L = think(); await animate(m); if (A !== a || tok !== a.tok) return; bar();
  const list = await L; if (A !== a || tok !== a.tok) return; const c = list ? D.comment(before, m, a.d.id, list, was) : { text: C.whyGood(before, m), m: 'happy' };
  if (c.stop) { a.wait = true; sfx('bad'); buzz([30, 40, 30]); V.setBase({ last: [f, t], danger: c.squares, arrows: c.arrow ? [c.arrow] : [] }); say(c.text, { m: 'oh', tag: 'Помисли пак' }); return nav(btn('bback', 'Върни хода', 'pri wide') + btn('bkeep', 'Остави го', 'sec wide')); }
  if (c.best) sfx('good'); say(c.text, { m: c.m, tag: c.best ? 'Добър ход' : '' }); after(c.best ? 1500 : 2300);
}
// След своя ход: край или отговор на противника
async function after(ms) { const a = A, tok = a.tok; if (a.p.result() || mine() >= D.LEN) { await wait(ms); if (A === a && tok === a.tok) finish(); return; } reply(ms); }
async function reply(ms = 700) {
  const a = A, tok = ++a.tok, u = D.answer(a.p, a.d.id, { main: !S.debut[a.d.id] }), r = u ? { move: u } : ask({ type: 'move', fen: START, moves: a.moves, level: FOE }); const [x] = await Promise.all([r, wait(ms)]); if (A !== a || tok !== a.tok) return;
  const m = a.p.find(x.move); if (!m) return; const q = a.p.clone(); await animate(m); if (A !== a || tok !== a.tok) return; if (a.p.result()) return finish(); const g = bar(), e = C.explainEnemy(q, m); V.setBase({ last: last(), check: a.p.inCheck() ? a.p.kings[a.p.side] : -1, danger: e.danger, arrows: e.arrow ? [e.arrow] : [] });
  const calm = !e.danger.length && !a.p.inCheck(); say(calm ? `${e.act} ${D.next(g)}` : e.text, { m: calm ? 'happy' : 'oh' }); enable();
}
function back(n) { abort(); while (n-- && A.moves.length) { A.p.unmake(); A.moves.pop(); } A.tok++; A.list = null; A.wait = null; A.over = false; land(); V.setPieces(A.p.b, true); V.setBase({ last: last() }); tools(); bar(); enable(); }
acts.bback = () => { if (!A?.wait) return; back(1); say('Добро решение. Потърси по-сигурен ход.', { m: 'happy' }); };
acts.bkeep = () => { if (!A?.wait) return; A.wait = null; tools(); after(300); };
acts.bundo = () => { if (!A || A.over || A.wait) return; const own = A.p.side === A.d.side, n = own ? 2 : 1; if (A.moves.length - n < A.d.side) return toast('Няма ход за връщане'); back(n); say(D.next(D.goals(A.moves, A.d.side)), { m: 'think' }); };
acts.bredo = () => { if (A) { abort(); begin(); } };
acts.bhint = async () => {
  const a = A; if (!a || !V.input) return; const tok = a.tok, list = await think(); if (A !== a || tok !== a.tok || !V.input || !list) return; const h = D.hint(a.p, a.d.id, list);
  V.setBase({ last: last(), check: a.p.inCheck() ? a.p.kings[a.p.side] : -1, focus: [mFrom(h.m)], arrows: [{ from: mFrom(h.m), to: mTo(h.m) }] }); fly(mTo(h.m), 1700); say(`${C.cap(C.describe(a.p, h.m))}. ${h.text}`, { m: 'happy', tag: 'Подсказка' });
};
async function finish() {
  const a = A, id = a.d.id, g = D.goals(a.moves, a.d.side), n = D.roses(g), old = stage(points()).n; a.over = true; const tok = ++a.tok, res = a.p.result(); V.input = null; S.debut[id] = Math.max(S.debut[id] || 0, n); save(); if (n === 3) V.shower(); sfx(n > 1 ? 'win' : 'good'); await wait(500); if (A !== a || tok !== a.tok) return;
  const now = stage(points()).n; if (now > old) toast(`Розата порасна: ${STAGE[now]}`); const row = (ok, t) => `<li class="${ok ? 'yes' : 'no'}">${ok ? ic.check : ic.next}<span>${t}</span></li>`;
  const v = await modal(`<div class="end ${n > 1 ? 'won' : ''}"><div class="bigstars">${stars(n)}</div><h3>${n === 3 ? 'Чудесно начало!' : n === 2 ? 'Добро начало!' : 'Да опитаме пак'}</h3><ul class="tally">${row(g.center, g.center ? 'Центърът: твоя пешка стигна до него.' : 'Центърът: следващия път започни с пешка към него.')}${row(g.out >= D.NEED, `Фигури в игра: ${g.out}. ${g.out >= D.NEED ? 'Армията ти се събуди.' : `Целта е поне ${D.NEED}.`}`)}${row(g.castled, g.castled ? 'Рокада: царят е на сигурно.' : 'Рокада: царят още чака. Освободи пътя към топа по-рано.')}${g.lost >= D.PIECE ? row(false, 'Загуби фигура, затова има една роза по-малко.') : ''}</ul><div class="col">${n < 3 ? vbtn('r', 'Опитай пак', 'pri') : ''}${res ? '' : vbtn('g', 'Продължи партията с Жужи', n < 3 ? 'sec' : 'pri')}${n < 3 ? '' : vbtn('r', 'Още веднъж', 'sec')}${vbtn('', 'Към началата', 'txt')}</div></div>`, { cls: 'mid' });
  if (A !== a) return; if (v === 'r') return begin(); const e = a.exit; if (v === 'g' && await over1()) { if (A !== a) return; const o = { mode: 'coach', me: a.d.side, level: S.coachLevel, moves: [...a.moves] }; close(); return startGame(o, e); } if (A !== a) return; close(); e();
}
