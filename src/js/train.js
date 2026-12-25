// Тренировка: „Остро око“ и „Твоите грешки“
import { Position, uci, mFrom, mTo, mPromo, sq, MATE } from './core.js'; import PZ from '../data/puzzles.json';
import { ask, abort } from './brain.js'; import { V } from './view.js'; import { S, save, points, stage, STAGE } from './store.js'; import { sfx, buzz } from './audio.js';
import { $, app, acts, screen, rectOf, modal, toast, say, fly, land, wait, setBack, btn, vbtn, abtn, head, zbtn } from './ui.js';
import { visual, askPromo, piece } from './game.js'; import { playable } from './school.js'; import * as C from './coach.js'; import * as E from './eye.js'; import * as M from './miss.js'; import { star } from './draw.js';

const nav = h => { $('.acts', app).innerHTML = h; }, code = i => (i[0] === 'b' ? 8 : 0) | +i[1], days = n => n === 1 ? 'утре' : `след ${n} дни`;
const grew = old => { const now = stage(points()).n; if (now > old) toast(`Розата порасна: ${STAGE[now]}`); };
const board = (st, p) => { V.flip = p.side === 1; V.pieces = Int8Array.from(p.b); V.marks = {}; V.base = {}; V.enter(rectOf(st, 4)); };

// ---------- Остро око ----------
let pool = null, Y = null;
export function eyes(exit) {
  setBack(exit); screen('page puzzles', `${head('Остро око', 'Виждай повече от пръв поглед')}<div class="scroll"><div class="sets">${E.EYES.map(e => { const b = S.eye[e.id]?.best || 0; return `<button class="set" data-act="eye" data-id="${e.id}">${piece(code(e.icon))}<span><b>${e.title}</b><small>${e.note}</small></span><span class="stars" aria-label="${E.roses(e.id, b)} от 3 рози">${[1, 2, 3].map(k => star(E.roses(e.id, b) >= k)).join('')}</span></button>`; }).join('')}</div><p class="end-note">Повечето партии се решават от фигура, която никой не е забелязал. Няколко минути на ден стигат, за да започнеш да ги виждаш.</p></div>`);
  acts.eye = d => eye(d.id, () => eyes(exit));
}
export function eye(id, exit) {
  abort(); pool ||= E.makePool(Object.values(PZ).flat().map(z => z[0])); const e = E.EYES.find(x => x.id === id), t = E.task(id, pool, 0); Y = { e, exit, n: 0, miss: 0, left: 60, calm: false, run: false, seen: [], tok: 0 }; const me = Y;
  const st = playable(e.title, 'Остро око', ''); board(st, t.p); setBack(() => { stop(); land(); exit(); }); $('.dots', app).innerHTML = '<div class="tb"><i style="width:100%"></i></div>'; Y.t = t; if (t.sq >= 0) V.setBase({ focus: [t.sq] });
  say(e.how, { m: 'happy', tag: S.eye[id]?.best ? `Най-добро досега: ${S.eye[id].best}` : 'Как се играе' }); nav(btn('etime', 'За 1 минута', 'pri wide') + btn('ecalm', 'Без бързане', 'sec wide')); if (Y !== me) return;
}
const stop = () => { if (Y) { clearInterval(Y.timer); Y.tok++; Y = null; V.input = null; } };
const bar = () => { const i = $('.dots .tb i', app), h = $('.hd p', app); if (i) i.style.width = (Y.calm ? Y.k / 10 : Math.max(0, Y.left) / 60) * 100 + '%'; if (h) h.textContent = Y.calm ? `Позиция ${Math.min(10, Y.k)} от 10 · верни: ${Y.n}` : `${Math.max(0, Math.ceil(Y.left))} сек · верни: ${Y.n}`; };
function go(calm) {
  if (!Y || Y.on) return; Y.on = true; Y.calm = calm; Y.k = 1; Y.run = true; if (!calm) { let t = performance.now(); Y.timer = setInterval(() => { const n = performance.now(), d = (n - t) / 1000; t = n; if (!Y || !Y.run || document.hidden) return; Y.left -= d; bar(); if (Y.left <= 0) done(); }, 100); } pose(Y.t);
}
acts.etime = () => go(false); acts.ecalm = () => go(true);
function pose(t) {
  Y.t = t; Y.i = 0; Y.seen.push(t.fen); if (Y.seen.length > 12) Y.seen.shift(); V.setPieces(t.p.b); bar(); ask1();
}
function ask1() {
  const t = Y.t; V.setBase(t.sq >= 0 ? { focus: [t.sq] } : {});
  if (t.kind === 'count') { const s = E.steps(t)[Y.i]; V.input = null; say(s.text, { m: 'think', tag: `Стъпка ${Y.i + 1} от 3` }); nav(s.opts.map((o, i) => `<button class="btn num" data-act="enum" data-i="${i}">${o}</button>`).join('')); return; }
  say(t.kind === 'att' ? `Коя черна фигура напада ${C.YOUR[t.p.b[t.sq] & 7]}?` : 'Коя черна фигура стои без пазач?', { m: 'think' }); if (!$('.acts [data-act=eend]', app)) nav(zbtn() + abtn('eend', 'flag', 'Край')); V.input = { pick: t.pick, tap: s => judge(t.ok.includes(s), s) };
}
acts.enum = (d, b) => { if (!Y?.run || Y.lock) return; const s = E.steps(Y.t)[Y.i], ok = +d.i === s.right; b.classList.add(ok ? 'yes' : 'no'); judge(ok, -1, s); };
acts.eend = () => Y && done();
async function judge(ok, s, st) {
  const y = Y, t = y.t; if (!y.run || y.lock) return; V.input = null; y.lock = true; const tok = y.tok;
  if (ok) { y.n++; sfx('rose'); buzz(12); bar(); if (s >= 0) V.setBase({ good: [s], focus: t.sq >= 0 ? [t.sq] : [] }); else if (y.i === 2 || y.i < 2) V.setBase({ focus: [t.sq], arrows: st.from.map(f => ({ from: f, to: t.sq, color: y.i === 1 ? 'threat' : 'hint' })) }); await wait(s >= 0 ? 380 : 620); if (Y !== y || tok !== y.tok) return; y.lock = false; return next(); }
  // При грешка времето спира, за да се види защо
  y.run = false; y.miss++; sfx('bad'); buzz(40); if (t.kind === 'count') { V.setBase({ focus: [t.sq], arrows: st.from.map(f => ({ from: f, to: t.sq, color: y.i === 1 ? 'threat' : 'hint' })) }); say(st.why, { m: 'oh', tag: 'Виж пак' }); }
  else { V.setBase({ danger: [s], good: t.ok, focus: t.sq >= 0 ? [t.sq] : [], arrows: t.kind === 'att' ? [{ from: t.ok[0], to: t.sq, color: 'threat' }] : [] }); const g = t.kind === 'loose' ? t.p.attackers(s, 1)[0] : -1; say((g >= 0 ? `Тази фигура я пази ${C.SUB[t.p.b[g] & 7]}. ` : '') + E.why(t), { m: 'oh', tag: 'Виж пак' }); }
  nav(btn('enext', 'Разбрах', 'pri wide'));
}
acts.enext = () => { if (!Y || !Y.lock) return; Y.lock = false; Y.run = true; if (Y.t.kind !== 'count') nav(zbtn() + abtn('eend', 'flag', 'Край')); next(); };
function next() {
  if (Y.t.kind === 'count' && Y.i < 2) { Y.i++; return ask1(); } if (Y.calm && ++Y.k > 10) return done(); pose(E.task(Y.e.id, pool, Y.n / (Y.t.kind === 'count' ? 3 : 1), Math.random, Y.seen));
}
async function done() {
  const y = Y; if (!y || y.end) return; y.end = true; y.run = false; clearInterval(y.timer); y.tok++; V.input = null; const old = stage(points()).n, r = S.eye[y.e.id] ||= { best: 0, n: 0 }, was = r.best, top = !y.calm && y.n > was; if (!y.calm) { r.best = Math.max(was, y.n); r.n++; } save(); const k = E.roses(y.e.id, y.n), goal = y.e.goal.find(g => y.n < g); sfx(k ? 'win' : 'good'); if (k > 1) V.shower(); grew(old);
  const tip = y.calm ? 'Когато се почувстваш уверено, опитай и за една минута.' : top && was ? `Нов рекорд! Досега беше ${was}.` : goal ? `За още една роза ти трябват ${goal} верни.` : 'Повече рози няма. Очите ти вече виждат бързо!';
  const v = await modal(`<div class="end ${k ? 'won' : ''}"><div class="bigstars">${[1, 2, 3].map(i => star(k >= i)).join('')}</div><h3>${y.n} ${y.n === 1 ? 'верен отговор' : 'верни отговора'}</h3><p>${tip}</p><div class="col">${vbtn('a', 'Още веднъж', 'pri')}${vbtn('', 'Към упражненията', 'sec')}</div></div>`, { cls: 'mid' }); if (Y !== y) return; const { exit, e } = y; stop(); if (v === 'a') eye(e.id, exit); else exit();
}

// ---------- Твоите грешки ----------
let Z = null;
export async function mistakes(exit) {
  let l = M.due(); if (!S.miss.length) return void modal(`<h3>Твоите грешки</h3><p>Още няма нито една. Когато в партия направиш груба грешка, Жужи ще запази позицията тук, за да намериш по-добрия ход. След няколко дни тя ще се върне, за да провериш дали помниш.</p><div class="col">${vbtn('', 'Разбрах', 'pri')}</div>`, { cls: 'mid' });
  if (!l.length) { const v = await modal(`<h3>За днес няма повече</h3><p>Следващата позиция се връща ${days(M.nextIn())}. Паузата помага да я запомниш.</p><div class="col">${vbtn('', 'Добре', 'pri')}${vbtn('all', 'Искам преговор сега', 'sec')}</div>`, { cls: 'mid' }); if (v !== 'all') return; l = [...S.miss]; }
  Z = { q: l, i: 0, exit, fixed: 0 }; one();
}
const leave = () => { const e = Z.exit; Z = null; V.input = null; land(); abort(); e(); };
async function one() {
  const z = Z, x = z.q[z.i]; if (!x) return finish(); abort(); const p = new Position(x.f), m = p.find(x.u); if (!m) { M.drop(x); z.i++; return one(); }
  Object.assign(z, { x, p, bad: m, miss: 0, hint: 0, list: null, over: false, tok: Math.random() }); const tok = z.tok, st = playable('Твоите грешки', `${z.i + 1} от ${z.q.length}`, abtn('mhint', 'bulb', 'Подсказка') + zbtn()); $('.dots', app).remove(); board(st, p); setBack(leave);
  z.home = { last: x.l ? [sq(x.l), sq(x.l.slice(2, 4))] : [], check: p.inCheck() ? p.kings[p.side] : -1 }; V.setBase({ ...z.home, arrows: [{ from: mFrom(m), to: mTo(m), color: 'threat' }] });
  say(`Това е от твоя партия на ${M.date(x.d)}. Тогава избра ${C.describe(p, m)}. Сега намери по-добър ход.`, { m: 'think', tag: p.side ? 'Ти си с черните' : 'Ти си с белите' });
  const a = await ask({ type: 'all', fen: x.f, depth: 6, time: 900 }); if (Z !== z || tok !== z.tok) return; z.list = a.list || [];
  // По-дълбокият поглед понякога показва, че ходът не е бил грешка. Тогава позицията отпада
  if (!z.list.length || M.fine(z.list, x.u)) { M.drop(x); z.q.splice(z.i, 1); return one(); } enable();
}
function enable() { const z = Z, p = z.p, own = []; for (let s = 0; s < 120; s++) if (!(s & 0x88) && p.b[s] && p.b[s] >> 3 === p.side) own.push(s); V.input = { own, targets: f => { const o = new Map(); for (const m of p.legal(f)) o.set(mTo(m), { sq: mTo(m), cap: !!p.captured(m), grade: '' }); return [...o.values()]; }, move: moved, select: s => s >= 0 && sfx('tap') }; }
async function moved(f, t) {
  const z = Z, tok = z.tok, before = z.p.clone(), c = z.p.legal(f).filter(m => mTo(m) === t); if (!c.length) return; V.input = null; land(); let m = c[0]; if (mPromo(m)) { const k = await askPromo(z.p.side); if (Z !== z || tok !== z.tok) return; if (!k) { V.setPieces(z.p.b); V.setBase(z.home); return enable(); } m = c.find(x => mPromo(x) === k); }
  const u = uci(m), v = visual(z.p, m); z.p.make(m); const mate = z.p.result()?.type === 'mate'; sfx(v.promo ? 'promo' : z.p.inCheck() ? 'check' : v.cap >= 0 ? 'take' : 'move'); V.setBase({ last: [f, t], check: z.p.inCheck() ? z.p.kings[z.p.side] : -1 }); await V.move(v, z.p.b); if (Z !== z || tok !== z.tok) return;
  const e = z.list.find(q => q.move === u);
  if (mate || M.fine(z.list, u)) {
    z.over = true; const old = stage(points()).n, back = M.solved(z.x, !z.miss && z.hint < 3); z.fixed++; sfx('best'); buzz([20, 30, 20]); if (mate) V.shower(); else V.burst(t, 24); grew(old);
    say(`${C.whyGood(before, m, e?.score || 0)} ${back ? `Позицията ще се върне ${days(back)}, за да провериш дали помниш.` : 'Научено! Тази грешка вече е зад гърба ти.'}`, { m: 'joy', tag: 'Това е по-добрият ход!' }); return nav(btn('mnext', z.i + 1 < z.q.length ? 'Следваща' : 'Готово', 'pri wide'));
  }
  z.miss++; sfx('bad'); buzz(40); const loss = z.list[0].score - (e?.score ?? -MATE), w = C.whyBad(before, m, e?.pv[1] || '', loss), near = loss < 110 && u !== z.x.u; if (!near && w.arrow) V.setBase({ last: [f, t], danger: w.squares, arrows: [w.arrow] });
  say(z.list[0].score > MATE - 200 && (e?.score || 0) > 500 ? 'Добър ход, но тук има нещо още по-силно: мат!' : near ? 'Става, но има и по-силен ход.' : w.text, { m: 'oh', tag: u === z.x.u ? 'Същият ход като тогава' : 'Опитай пак' }); z.p = before; nav(btn('mback', 'Опитай пак', 'pri wide'));
}
acts.mback = () => { if (!Z || Z.over) return; V.setPieces(Z.p.b, true); V.setBase(Z.home); nav(abtn('mhint', 'bulb', 'Подсказка') + zbtn()); say('Коя твоя фигура е в опасност? А имаш ли шах, вземане или заплаха?', { m: 'think' }); enable(); };
acts.mhint = () => {
  const z = Z; if (!z?.list?.length || !V.input) return; const m = z.p.find(z.list[0].move), e = z.list.find(q => q.move === z.x.u); z.hint++;
  if (z.hint === 1) { const w = C.whyBad(z.p, z.bad, e?.pv[1] || '', z.list[0].score - (e?.score || 0)); V.setBase({ ...z.home, danger: w.squares, arrows: w.arrow ? [w.arrow] : [] }); say(`Защо беше грешка: ${w.text.replace(/^Внимание[!,] /, '')}`, { m: 'think', tag: 'Подсказка 1 от 3' }); }
  else if (z.hint === 2) { V.setBase({ ...z.home, focus: [mFrom(m)] }); fly(mFrom(m), 1500); say(`Погледни ${C.DEF[z.p.b[mFrom(m)] & 7]}.`, { m: 'think', tag: 'Подсказка 2 от 3' }); }
  else { V.setBase({ ...z.home, focus: [mFrom(m)], arrows: [{ from: mFrom(m), to: mTo(m) }] }); fly(mTo(m), 1700); say(`${C.cap(C.describe(z.p, m))}. ${C.whyGood(z.p, m, z.list[0].score)}`, { m: 'happy', tag: 'Подсказка 3 от 3' }); }
};
acts.mnext = () => { if (!Z) return; Z.i++; one(); };
async function finish() { const z = Z, e = z.exit; Z = null; V.input = null; land(); if (z.fixed) { sfx('win'); await modal(`<div class="end won">${piece(5, 'big')}<h3>Чудесно!</h3><p>${z.fixed === 1 ? 'Поправи една своя грешка.' : `Поправи ${z.fixed} свои грешки.`} Така се напредва най-бързо.</p><div class="col">${vbtn('', 'Готово', 'pri')}</div></div>`, { cls: 'mid' }); } else toast('Няма позиции за поправяне'); e(); }
