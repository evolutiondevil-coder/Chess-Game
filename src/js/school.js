// Училището и задачите
import { Position, uci, mFrom, mTo, mPromo, sq, nm, MATE } from './core.js';
import { CHAPTERS, LESSONS } from './lessons.js'; import PZ from '../data/puzzles.json';
import { ask, abort } from './brain.js'; import { V } from './view.js'; import { S, save, points, stage, STAGE } from './store.js'; import { sfx, buzz } from './audio.js';
import { $, $$, app, acts, screen, rectOf, modal, toast, say, mood, fly, land, wait, setBack, coachBox, btn, vbtn, ibtn, abtn, head, dock, zbtn, zoomTip } from './ui.js';
import { visual, askPromo, piece } from './game.js'; import * as C from './coach.js'; import { ic, star, plant } from './draw.js';

const code = i => (i[0] === 'b' ? 8 : 0) | +i[1];
export const nextLesson = () => LESSONS.find(l => !(l.id in S.lessons)) || null;
export function school(exit) {
  setBack(exit); const nx = nextLesson(), done = Object.keys(S.lessons).length; const st = Object.values(S.lessons).reduce((a, b) => a + b, 0);
  screen('page school', `${head('Училище', `${done} от ${LESSONS.length} урока · ${st} от ${LESSONS.length * 3} рози`)}<div class="scroll">${CHAPTERS.map((c, i) => `<section class="chap"><h3>${c.title}</h3><p>${c.note}</p><div class="path">${c.lessons.map(l => { const n = S.lessons[l.id], cur = nx && nx.id === l.id; return `<button class="les${n !== undefined ? ' done' : ''}${cur ? ' cur' : ''}" data-act="lesson" data-id="${l.id}">${piece(code(l.icon))}<span class="lt"><b>${l.title}</b><small>${l.sum}</small></span><span class="stars" aria-label="${n ?? 0} от 3 рози">${[1, 2, 3].map(k => star(n >= k)).join('')}</span></button>`; }).join('')}</div></section>`).join('')}<p class="end-note">${done === LESSONS.length ? 'Премина всички уроци. Сега играй!' : 'Можеш да отвориш всеки урок, когато пожелаеш.'}</p></div>`);
  acts.lesson = d => lesson(d.id, () => school(exit)); const cur = $('.les.cur', app); if (cur && done) cur.scrollIntoView({ block: 'center' });
}

// ---------- Урок ----------
let L = null;
const playable = (title, sub, acts_) => { const st = screen('play lesson', `${head(title, sub, ibtn('view', V.two ? 'cube' : 'grid', 'Смени 2D или 3D изглед'))}<div class="dots"></div><div class="stage"></div>${coachBox}<nav class="acts">${acts_}</nav>`); V.bind(st); V.input = null; V.onresize = () => { V.layout(rectOf($('.stage', app), 4)); dock(); }; return st; };
export function lesson(id, exit) {
  const l = LESSONS.find(x => x.id === id); abort(); L = { l, i: 0, miss: 0, exit, tok: 0 }; const st = playable(l.title, CHAPTERS[l.chapter].title, ''); V.flip = false; V.pieces = Int8Array.from(new Position(l.steps[0].fen).b); V.marks = {}; V.enter(rectOf(st, 4)); setBack(() => { L.tok++; L = null; land(); abort(); exit(); }); step(); zoomTip();
}
const M = s => ({ focus: (s.focus || []).map(sq), danger: (s.danger || []).map(sq), arrows: (s.arrows || []).map(([a, b]) => ({ from: sq(a), to: sq(b), color: s.danger ? 'threat' : 'hint' })), check: L.p && L.p.kings[L.p.side] >= 0 && L.p.inCheck() ? L.p.kings[L.p.side] : -1 });
const nav = h => { $('.acts', app).innerHTML = h; };
function dots() { const n = L.l.steps.length; $('.dots', app).innerHTML = L.l.steps.map((_, i) => `<i class="${i < L.i ? 'ok' : i === L.i ? 'on' : ''}"></i>`).join(''); $('.dots', app).setAttribute('aria-label', `Стъпка ${L.i + 1} от ${n}`); }
function step(anim = true) {
  const s = L.s = L.l.steps[L.i]; if (!s) return complete(); const tok = ++L.tok; land(); L.p = new Position(s.fen); L.k = 0; L.done = false; L.used = 0; dots(); V.input = null; if (V.flip !== (s.side === 'b')) V.setFlip(s.side === 'b'); V.setPieces(L.p.b, anim); V.setBase(M(s));
  const T = { info: '', tap: 'Твой ред е', roses: 'Събери розите', take: 'Вземи всички', move: 'Намери хода', line: 'Играй с мен', quiz: 'Въпрос', play: 'Изиграй го' }[s.t]; say(s.text, { m: s.t === 'quiz' ? 'think' : 'happy', tag: T, btns: s.t === 'quiz' ? s.opts.map((o, i) => btn('qopt', o, 'sec', `data-i="${i}"`)).join('') : '' });
  const hintB = abtn('lhint', 'bulb', 'Подсказка'), redo = abtn('lredo', 'undo', 'Отначало'), prev = L.i ? abtn('lprev', 'back', 'Назад') : '';
  if (s.t === 'info') { nav(prev + btn('lnext', L.i === L.l.steps.length - 1 ? 'Готово' : 'Напред', 'pri wide')); if (s.show) V.setBase({ ...M(s), targets: L.p.legal(sq(s.show)).map(m => ({ sq: mTo(m), cap: false })), focus: [sq(s.show)] }); if (s.values) values(); return; }
  nav(prev + (s.t === 'quiz' ? '' : (s.t === 'roses' || s.t === 'take' || s.t === 'play' ? redo : '') + hintB + zbtn())); if (s.t === 'quiz') return;
  if (s.t === 'tap') { L.left = new Set(s.squares.map(sq)); V.input = { tap: tapped }; return; }
  if (s.t === 'roses') { L.roses = new Set(s.roses.map(sq)); V.setBase({ ...M(s), roses: [...L.roses] }); }
  if (s.t === 'line' && L.p.side !== (s.side === 'b' ? 1 : 0)) { L.said = 0; return void auto(tok); } L.said = 0; enable();
}
function values() { say(L.s.text + `<span class="vals">${[[1, 1], [2, 3], [3, 3], [4, 5], [5, 9]].map(([t, v]) => `<span>${piece(t)}<b>${v}</b></span>`).join('')}</span>`, { m: 'happy' }); }
const legalT = f => { const o = new Map(); for (const m of L.p.legal(f)) o.set(mTo(m), { sq: mTo(m), cap: !!L.p.captured(m), grade: '' }); return [...o.values()]; };
function enable() { const own = []; for (let s = 0; s < 120; s++) if (!(s & 0x88) && L.p.b[s] && L.p.b[s] >> 3 === L.p.side) own.push(s); V.input = { own, targets: legalT, move: moved, select: s => s >= 0 && sfx('tap') }; }
const animate = async (m, mk = {}) => { const v = visual(L.p, m); L.p.make(m); sfx(v.promo ? 'promo' : L.p.kings[L.p.side] >= 0 && L.p.inCheck() ? 'check' : v.cap >= 0 ? 'take' : v.rook ? 'castle' : 'move'); buzz(12); V.setBase({ last: [v.from, v.to], check: -1, ...mk }); await V.move(v, L.p.b); };
const ok = (t, tag = 'Точно така!') => { if (L.done) return; L.done = true; V.input = null; sfx('best'); buzz([20, 30, 20]); say(t, { m: 'joy', tag }); nav(btn('lnext', L.i === L.l.steps.length - 1 ? 'Готово' : 'Напред', 'pri wide')); $('.acts .btn', app)?.focus({ preventScroll: true }); };
const oops = (t, tag = 'Опитай пак') => { L.miss++; sfx('bad'); buzz(40); say(t, { m: 'oh', tag }); };
function tapped(s) { const L0 = L.left; if (L0.has(s)) { L0.delete(s); sfx('rose'); V.setBase({ ...M(L.s), good: [...(V.base.good || []), s] }); V.burst(s, 10, .7); if (!L0.size) ok(L.s.squares.length > 1 ? 'Намери ги всичките!' : `Да, това е ${nm(s)}.`); } else { oops(L.s.squares.length > 1 ? `На ${nm(s)} царят не може да отиде. ${(s & 7) === 3 ? 'Топът пази цялата колона d.' : 'Той се движи само с по един квадрат.'}` : `Това е ${nm(s)}. Търсим ${L.s.squares[0]}: първо намери буквата долу, после цифрата отстрани.`); V.setBase({ ...M(L.s), good: V.base.good, danger: [s] }); setTimeout(() => L && !L.done && V.setBase({ ...M(L.s), good: V.base.good }), 700); } }
async function moved(f, t) {
  const s = L.s, tok = L.tok; let c = L.p.legal(f).filter(m => mTo(m) === t); if (!c.length) return; V.input = null; land(); let m = c[0]; if (mPromo(m)) { const k = await askPromo(L.p.side); if (!L || tok !== L.tok) return; if (!k) { V.setPieces(L.p.b); V.setBase(M(s)); return enable(); } m = c.find(x => mPromo(x) === k); } const u = uci(m), before = L.p.clone(); L.k++;
  if (s.t === 'roses' || s.t === 'take') {
    await animate(m); if (!L || tok !== L.tok) return; L.p.side = 0; L.p.ep = -1; L.p.rehash(); if (s.t === 'roses' && L.roses.delete(t)) sfx('rose'); const left = s.t === 'roses' ? L.roses.size : [...L.p.b].filter(x => x >> 3 === 1).length; V.setBase({ last: [f, t], roses: s.t === 'roses' ? [...L.roses] : [] });
    if (!left) return L.k <= s.max ? ok(s.max > 1 ? `Успя само за ${L.k} ${L.k === 1 ? 'ход' : 'хода'}!` : 'Браво!') : (L.miss++, ok(`Успя за ${L.k} хода. Може и за ${s.max}. Ако искаш, опитай пак.`, 'Готово'), nav(abtn('lredo', 'undo', 'Отначало') + btn('lnext', 'Напред', 'pri wide'))); if (!L.p.legal().length) return oops('Няма повече ходове. Натисни „Отначало“.'); return enable();
  }
  if (s.t === 'play') { await animate(m); return reply(tok); }
  const good = s.t === 'line' ? u === s.moves[n()] : s.goal === 'mate' ? (() => { before.make(m); const r = before.inCheck() && !before.hasLegal(); before.unmake(); return r; })() : s.ok.includes(u);
  await animate(m); if (!L || tok !== L.tok) return;
  if (good) { if (s.t === 'line') { L.said++; return auto(tok); } if (s.goal === 'mate') { V.setBase({ last: [f, t], check: L.p.kings[L.p.side] }); V.shower(); } else V.burst(t, 16); return ok(s.good || C.whyGood(before, m)); }
  const why = s.no?.[u] || (s.goal === 'mate' ? (L.p.inCheck() ? 'Шах е, но царят още може да се спаси. Търси ход, след който няма никакво бягство.' : 'Това не е мат. Търси ход, който напада царя.') : s.bad || 'Не е този ход. Опитай пак.'); oops(why); await wait(1000); if (!L || tok !== L.tok) return; L.p = before; V.setPieces(L.p.b, true); V.setBase(M(s)); enable();
}
async function auto(tok) {
  const s = L.s, i = n(); if (i >= s.moves.length) return ok(s.good); await wait(650); if (!L || tok !== L.tok) return; await animate(L.p.find(s.moves[i])); if (!L || tok !== L.tok) return; if (n() >= s.moves.length) return ok(s.good); say(s.say[sayI()], { m: 'happy', tag: 'Твой ред е' }); V.setBase({ ...V.base, check: L.p.inCheck() ? L.p.kings[L.p.side] : -1 }); enable();
}
async function reply(tok) {
  const s = L.s; if (!L || tok !== L.tok) return; const pr = s.goal === 'promo' && [...L.p.b].some(x => x === 5), r = L.p.result(); if (pr || (r?.type === 'mate' && L.p.side === 1)) { V.setBase({ ...V.base, check: r ? L.p.kings[1] : -1 }); V.shower(); return ok(s.good); }
  const fail = t => { oops(t); nav(btn('lredo', 'Опитай отново', 'pri wide')); }; if (r) return fail(r.type === 'stalemate' ? 'Пат! Черният цар няма ход, но не е под шах. Следващия път му остави едно квадратче.' : 'Равенство. Хайде отново!'); if (L.p.half > 60) return fail('Доста ходове минаха. Да опитаме отначало, по-решително!');
  const a = await ask({ type: 'best', fen: L.p.fen(), depth: 6, time: 350 }); await wait(350); if (!L || tok !== L.tok) return; await animate(L.p.find(a.move)); if (!L || tok !== L.tok) return; const need = s.goal === 'promo' ? [...L.p.b].some(x => x === 1) : [...L.p.b].some(x => x === 4 || x === 5); V.setBase({ ...V.base, check: L.p.inCheck() ? L.p.kings[L.p.side] : -1 });
  if (!need) return fail('Загуби важна фигура. Пази я от царя и опитай пак.'); const h = C.hanging(L.p, 0)[0]; if (h) { say(`Внимание, ${C.SUB[h.piece & 7]} ти на ${nm(h.sq)} е под удар!`, { m: 'oh' }); V.setBase({ ...V.base, danger: [h.sq] }); } else say(L.p.kings[1] >= 0 && [0, 7].some(k => (L.p.kings[1] & 7) === k || L.p.kings[1] >> 4 === k) && s.goal === 'mate' ? 'Царят е на ръба. Още малко!' : 'Добре се справяш. Продължавай!', { m: 'happy' }); enable();
}
const n = () => L.p.hist.length / 2, sayI = () => { const s = L.s, first = new Position(s.fen).side === (s.side === 'b' ? 1 : 0) ? 0 : 1; return first ? L.said : L.said - 1; };
acts.lnext = () => { if (!L) return; L.i++; step(); }; acts.lprev = () => { if (L && L.i) { L.i--; step(); } }; acts.lredo = () => L && step();
acts.qopt = (d, b) => { if (!L || L.done) return; const s = L.s; if (+d.i === s.right) { b.classList.add('yes'); ok(s.why, 'Вярно!'); } else { b.classList.add('no'); b.disabled = true; L.miss++; sfx('bad'); toast('Не съвсем. Помисли пак!'); mood('oh'); } };
acts.lhint = async () => {
  if (!L || L.done || !V.input) return; const s = L.s; L.used++; if (L.used === 1) L.miss += .5;
  if (s.t === 'tap') { V.setBase({ ...M(s), good: V.base.good, focus: [...L.left] }); fly([...L.left][0]); return; }
  let m; if (s.t === 'roses' || s.t === 'take') m = route(); else if (s.t === 'line') m = L.p.find(s.moves[n()]); else if (s.goal === 'mate' && s.t === 'move') m = L.p.legal().find(x => { L.p.make(x); const r = L.p.result()?.type === 'mate'; L.p.unmake(); return r; }); else if (s.t === 'move') m = L.p.find(s.ok[0]); else { const a = await ask({ type: 'best', fen: L.p.fen(), depth: 14, time: 900 }); if (!L) return; m = L.p.find(a.move); }
  if (!m) return say('Оттук няма как. Натисни „Отначало“.', { m: 'think' }); if (L.used === 1 && s.t === 'move') { V.setBase({ ...M(s), focus: [mFrom(m)] }); say(`Погледни ${C.DEF[L.p.b[mFrom(m)] & 7]}. Натисни още веднъж, за да видиш целия ход.`, { m: 'think', tag: 'Подсказка' }); fly(mFrom(m), 1500); } else { V.setBase({ ...V.base, focus: [mFrom(m)], arrows: [{ from: mFrom(m), to: mTo(m) }] }); fly(mTo(m), 1700); }
};
// Най-къс път до всички рози или фигури
function route() { const s = L.s; let q = [[L.p.fen(), s.t === 'roses' ? [...L.roses] : null, null]]; const seen = new Set(); for (let d = 0; d < 7; d++) { const nx = []; for (const [f, left, first] of q) { const p = new Position(f); for (const m of p.legal()) { p.make(m); const l = left && left.filter(x => x !== mTo(m)), win = left ? !l.length : ![...p.b].some(x => x >> 3 === 1); p.side = 0; p.ep = -1; const g = p.fen(), k = g.split(' ')[0] + (l || ''); p.side = 1; p.unmake(); if (win) return first || m; if (!seen.has(k)) { seen.add(k); nx.push([g, l, first || m]); } } } q = nx; } return null; }
async function complete() {
  const l = L.l, e = L.exit, n = L.miss < 1 ? 3 : L.miss < 3 ? 2 : 1, old = stage(points()).n, was = S.lessons[l.id]; S.lessons[l.id] = Math.max(was || 0, n); save(); const now = stage(points()).n, at = LESSONS.indexOf(l), nx = LESSONS.slice(at + 1).find(x => !(x.id in S.lessons)) || nextLesson(); L.tok++; V.input = null; sfx('win'); V.shower(); mood('joy');
  const v = await modal(`<div class="end won"><div class="bigstars">${[1, 2, 3].map(k => star(n >= k)).join('')}</div><h3>${n === 3 ? 'Безупречно!' : n === 2 ? 'Чудесно!' : 'Успя!'}</h3><p>Урокът „${l.title}“ е завършен.</p>${now > old ? `<div class="grew">${plant(now)}<p>Твоята роза порасна: <b>${STAGE[now]}</b></p></div>` : ''}<div class="col">${nx ? vbtn('n', `Следващ: ${nx.title}`, 'pri') : vbtn('g', 'Играй с Жужи', 'pri')}${n < 3 ? vbtn('r', 'Повтори за 3 рози', 'sec') : ''}${vbtn('', 'Към уроците', 'txt')}</div></div>`, { cls: 'mid' }); if (!L) return; L = null; if (v === 'n') lesson(nx.id, e); else if (v === 'r') lesson(l.id, e); else if (v === 'g') e('coach'); else e();
}

// ---------- Задачи ----------
export const SETS = [['m1', 'Мат в 1 ход', 'Намери удара, който завършва играта', 5], ['free', 'Спечели фигура', 'Коя фигура е останала без защита?', 2], ['tac', 'Хитрости', 'Вилици, свръзки и рентгени', 3], ['m2', 'Мат в 2 хода', 'Първият ход подготвя втория', 6]];
const pid = (k, i) => k + i, solved = k => PZ[k].filter((_, i) => S.puzzles[pid(k, i)]).length;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }, dailyPick = () => { const all = SETS.flatMap(([k]) => PZ[k].map((_, i) => [k, i])), d = new Date(), n = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); return all[n * 37 % all.length]; };
export function puzzles(exit) {
  setBack(exit); const dd = S.daily.day === today(); screen('page puzzles', `${head('Задачи', `${Object.keys(S.puzzles).length} решени от ${SETS.reduce((a, [k]) => a + PZ[k].length, 0)}`)}<div class="scroll"><button class="daily" data-act="daily">${plant(dd ? 5 : 4)}<span><b>Задача на деня</b><small>${dd ? 'Решена! Ела пак утре.' : 'Една кратка задача всеки ден'}</small></span>${dd ? ic.check : ic.next}</button><div class="sets">${SETS.map(([k, t, n, c]) => { const d = solved(k), N = PZ[k].length; return `<button class="set" data-act="pset" data-k="${k}">${piece(c)}<span><b>${t}</b><small>${n}</small><span class="bar"><i style="width:${d / N * 100}%"></i></span></span><em>${d}/${N}</em></button>`; }).join('')}</div></div>`);
  acts.pset = d => { const i = PZ[d.k].findIndex((_, i) => !S.puzzles[pid(d.k, i)]); puzzle(d.k, i < 0 ? 0 : i, () => puzzles(exit)); }; acts.daily = () => { const [k, i] = dailyPick(); puzzle(k, i, () => puzzles(exit), true); };
}
let Z = null;
function puzzle(k, i, exit, daily) {
  abort(); const [fen, sol, th] = PZ[k][i], T = SETS.find(s => s[0] === k); Z = { k, i, sol, th, n: 0, exit, daily, fen, p: new Position(fen), miss: 0, hint: 0, tok: Math.random() }; const c = Z.p.side, st = playable(daily ? 'Задача на деня' : T[1], daily ? T[1] : `Задача ${i + 1} от ${PZ[k].length}`, abtn('zhint', 'bulb', 'Подсказка') + zbtn() + (daily ? '' : abtn('zskip', 'next', 'Следваща'))); $('.dots', app).remove(); V.flip = c === 1; V.pieces = Int8Array.from(Z.p.b); V.marks = {}; V.enter(rectOf(st, 4)); setBack(() => { Z = null; land(); exit(); });
  V.setBase({ check: Z.p.inCheck() ? Z.p.kings[c] : -1 }); say(`${c ? 'Черните' : 'Белите'} са на ход. ${k === 'm1' ? 'Направи мат с един ход!' : k === 'm2' ? 'Мат в два хода. Коя е първата стъпка?' : k === 'free' ? 'Спечели фигура!' : 'Намери най-силния ход!'}`, { m: 'think' }); zen();
}
const zen = () => { const own = [], p = Z.p; for (let s = 0; s < 120; s++) if (!(s & 0x88) && p.b[s] && p.b[s] >> 3 === p.side) own.push(s); V.input = { own, targets: f => { const o = new Map(); for (const m of p.legal(f)) o.set(mTo(m), { sq: mTo(m), cap: !!p.captured(m), grade: '' }); return [...o.values()]; }, move: zmove, select: s => s >= 0 && sfx('tap') }; };
const zanim = async m => { const v = visual(Z.p, m); Z.p.make(m); sfx(v.promo ? 'promo' : Z.p.inCheck() ? 'check' : v.cap >= 0 ? 'take' : 'move'); V.setBase({ last: [v.from, v.to], check: Z.p.inCheck() ? Z.p.kings[Z.p.side] : -1 }); await V.move(v, Z.p.b); };
async function zmove(f, t) {
  const z = Z; let c = z.p.legal(f).filter(m => mTo(m) === t); V.input = null; land(); let m = c[0]; if (mPromo(m)) { const k = await askPromo(z.p.side); if (Z !== z) return; if (!k) { V.setPieces(z.p.b); V.setBase({}); return zen(); } m = c.find(x => mPromo(x) === k); } const before = z.p.clone(); await zanim(m); if (Z !== z) return; const mate = z.p.result()?.type === 'mate', want = z.sol[z.n];
  if (mate || (uci(m) === want && z.k !== 'm1')) { z.n++; if (mate || z.n >= z.sol.length) return zwin(before, m, mate); say('Точно така! Сега довърши.', { m: 'joy' }); await wait(500); if (Z !== z) return; await zanim(z.p.find(z.sol[z.n])); if (Z !== z) return; z.n++; return zen(); }
  z.miss++; sfx('bad'); buzz(40); const a = await ask({ type: 'best', fen: z.p.fen(), depth: 8, time: 250 }); if (Z !== z) return; const mt = z.k === 'm1' || z.k === 'm2'; let t0 = mt ? (z.p.inCheck() ? 'Шах е, но царят намира спасение.' : 'Царят още има време да избяга.') : ''; if (a.move) { const w = C.whyBad(before, m, a.move, 100); if (!mt) t0 = w.arrow && /взем|взет|вилица|мат/i.test(w.text) ? w.text : 'Добър опит, но има още по-силен ход.'; } say(t0 + ' Опитай пак.', { m: 'oh' }); await wait(1300); if (Z !== z) return; z.p = before; V.setPieces(z.p.b, true); V.setBase({ check: z.p.inCheck() ? z.p.kings[z.p.side] : -1 }); zen();
}
async function zwin(b, m, mate) { const z = Z; sfx('best'); buzz([20, 30, 20]); if (mate) V.shower(); else V.burst(mTo(m), 24); const old = stage(points()).n; S.puzzles[pid(z.k, z.i)] = 1; if (z.daily) S.daily = { day: today(), n: (S.daily.n || 0) + 1 }; save(); const now = stage(points()).n; if (now > old) toast(`Розата порасна: ${STAGE[now]}`); say(mate ? ['Мат! Прекрасно видяно.', 'Мат! Царят няма къде да отиде.', 'Мат! Имаш остро око.'][z.i % 3] : C.whyGood(b, m), { m: 'joy', tag: z.miss ? 'Успя!' : 'От първия опит!' }); $('.acts', app).innerHTML = z.daily ? btn('back', 'Готово', 'pri wide') : btn('zskip', 'Следваща задача', 'pri wide'); }
acts.zskip = () => { if (!Z) return; const { k, i, exit } = Z, N = PZ[k].length; let j = (i + 1) % N; for (let n = 0; n < N && S.puzzles[pid(k, j)]; n++) j = (j + 1) % N; puzzle(k, j, exit); };
acts.zhint = () => { if (!Z || !V.input) return; const m = Z.p.find(Z.sol[Z.n]); Z.hint++; if (Z.hint === 1) { V.setBase({ ...V.base, focus: [mFrom(m)] }); fly(mFrom(m), 1500); say(`Ключът е в ${C.DEF[Z.p.b[mFrom(m)] & 7]}.`, { m: 'think' }); } else { V.setBase({ ...V.base, focus: [mFrom(m)], arrows: [{ from: mFrom(m), to: mTo(m) }] }); fly(mTo(m), 1700); } };
