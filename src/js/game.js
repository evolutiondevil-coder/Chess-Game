// Партиите: с учител, без помощ и за двама. След края: преглед с обяснения.
import { Position, START, uci, mFrom, mTo, mPromo, mFlag, MATE, nm, K } from './core.js';
import { ask, abort } from './brain.js'; import { V } from './view.js'; import { S, save, STAGE, stage, points } from './store.js'; import { sfx, buzz } from './audio.js'; import { ART } from './art.js';
import { $, $$, app, acts, screen, rectOf, modal, toast, say, mood, fly, land, wait, setBack, esc, coachBox, btn, vbtn, ibtn, abtn, head, closeAll, dock, zbtn, vsw, zoomTip } from './ui.js';
import * as C from './coach.js'; import * as H from './habit.js'; import * as M from './miss.js'; import * as Grow from './grow.js'; import { ic, plant } from './draw.js';

export const LV = [null, ['Семенце', 'Често греши. Чудесно за първите победи.'], ['Кълн', 'Вижда само най-простите заплахи.'], ['Листенце', 'Взима фигури, оставени без защита.'], ['Пъпка', 'Мисли един ход напред.'], ['Цвят', 'Не прощава лесните грешки.'], ['Бодил', 'Остър и хитър, обича тактиките.'], ['Градинар', 'Играе здраво и търпеливо.'], ['Царица', 'Най-силната игра, без компромис.']];
export const piece = (code, cls = '') => `<img class="${cls}" src="${ART[S.theme][(code >> 3 ? 'b' : 'w') + (code & 7)]}" alt="${C.NAME[code & 7]}" draggable="false">`;
export function visual(p, m) { const f = mFrom(m), t = mTo(m), c = p.captured(m); return { from: f, to: t, cap: c ? (p.isEp(m) ? t + (p.side ? 16 : -16) : t) : -1, promo: mPromo(m), rook: p.isCastle(m) ? [t > f ? t + 1 : t - 2, t > f ? t - 1 : t + 1] : null }; }
const FIG = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞' };
export const figs = s => s.replace(/[KQRBN]/g, c => `<i class="fg">${FIG[c]}\uFE0E</i>`).replace('O-O-O', '0-0-0').replace('O-O', '0-0');
export async function askPromo(c) { const v = await modal(`<h3>Пешката разцъфва!</h3><p>Избери в какво да се превърне:</p><div class="promo">${[5, 4, 3, 2].map(t => `<button data-v="${t}">${piece(t | c << 3)}<span>${C.NAME[t]}</span></button>`).join('')}</div>`, { cls: 'mid' }); return v ? +v : 0; }

// Преди нова партия: пита, ако има незавършена
export const over1 = async () => !S.game || (await modal(`<h3>Имаш незавършена партия</h3><p>Ако започнеш нова, старата ще се изтрие.</p><div class="row">${vbtn('y', 'Нова партия', 'pri')}${vbtn('', 'Назад', 'sec')}</div>`, { cls: 'mid' })) === 'y';

let G = null; export const current = () => G;
const mineTurn = () => G && !G.over && (G.mode === 'duo' || G.p.side === G.me);
const last = () => { const u = G.moves[G.moves.length - 1]; return u ? [sqn(u), sqn(u.slice(2))] : []; }, sqn = u => u.charCodeAt(0) - 97 + (u.charCodeAt(1) - 49) * 16;
const base = x => ({ last: last(), check: G.p.inCheck() ? G.p.kings[G.p.side] : -1, ...x });
const persist = () => { S.game = G && !G.over && G.moves.length ? { mode: G.mode, moves: G.moves, me: G.me, level: G.level, clock: G.clock, auto: G.auto, log: G.mode === 'coach' ? G.log : undefined } : null; save(); };

export function startGame(o, exit) {
  const p = new Position(o.fen || START); for (const u of o.moves || []) p.make(p.find(u)); abort();
  G = { mode: o.mode, me: o.me ?? 0, level: o.level || 1, start: o.fen || START, moves: [...(o.moves || [])], p, clock: o.clock || null, auto: o.auto || false, over: false, tok: 0, evals: null, exit, hints: 0, bad: 0, free: !!o.fen, id: Date.now(), asked: 0, quiz: null, kept: 0, log: o.log || Grow.fresh() };
  const coach = G.mode === 'coach', duo = G.mode === 'duo', L = LV[G.level];
  const title = coach ? 'Игра с учител' : duo ? 'За двама' : 'Без помощ', sub = duo ? 'На едно устройство' : `Ниво ${G.level} · ${L[0]}`;
  const st = screen('play m-' + G.mode, `${head(title, sub, vsw() + ibtn('gmenu', 'menu', 'Меню'))}
    <div class="strip opp"></div><div class="stage"></div><div class="strip me"></div>
    <div class="moves" tabindex="0" aria-label="Списък с ходове"></div>${coach || duo ? coachBox : ''}
    <nav class="acts">${coach ? abtn('hint', 'bulb', 'Подсказка') + abtn('threats', 'eye', 'Заплахи') + abtn('undo', 'undo', 'Върни') + zbtn() : duo ? abtn('undo', 'undo', 'Върни') + zbtn() + abtn('auto', 'spin', 'Авто завъртане', G.auto ? 'on' : '') + abtn('resign', 'flag', 'Край') : zbtn() + abtn('draw', 'check', 'Реми') + abtn('resign', 'flag', 'Предай се')}</nav>`);
  V.flip = G.me === 1; V.pieces = Int8Array.from(p.b); V.base = {}; V.marks = {}; V.bind(st); V.onresize = () => { V.layout(rectOf($('.stage', app), 4)); dock(); }; V.enter(rectOf(st, 4));
  setBack(leave); strips(); turn(true); if (G.clock) runClock(); zoomTip();
}
async function leave() { if (G.over || !G.moves.length) return quit(); persist(); quit(); toast('Партията е запазена. Можеш да я продължиш от началото.'); }
function quit(keep) { const e = G.exit; clearInterval(G.timer); G.tok++; G.over = true; G = null; land(); if (!keep) abort(); e(); } // keep: разглеждането на партията продължава

function strips() {
  const cnt = c => { const n = [0, 0, 0, 0, 0, 0, 0]; for (let s = 0; s < 120; s++) if (!(s & 0x88) && G.p.b[s] && G.p.b[s] >> 3 === c) n[G.p.b[s] & 7]++; return n; }, W = cnt(0), B = cnt(1), full = [0, 8, 2, 2, 2, 1, 1], val = n => n.reduce((a, x, i) => a + x * [0, 1, 3, 3, 5, 9, 0][i], 0), diff = val(W) - val(B);
  const cap = c => { const n = c ? B : W; let h = ''; for (const t of [1, 2, 3, 4, 5]) for (let i = n[t]; i < full[t]; i++) h += piece(t | c << 3); const d = c ? diff : -diff; return `<span class="caps">${h}</span>${d > 0 ? `<b class="plus">+${d}</b>` : ''}`; };
  const low = V.flip ? 1 : 0, nameOf = c => G.mode === 'duo' ? (c ? 'Черните' : 'Белите') : c === G.me ? esc(S.name || 'Ти') : LV[G.level][0], ck = c => G.clock ? `<time class="ck" data-c="${c}">${fmt(G.clock[c])}</time>` : '';
  for (const [k, c] of [['.opp', low ^ 1], ['.me', low]]) { const e = $('.strip' + k, app); e.innerHTML = `<span class="av">${piece(6 | c << 3)}</span><b class="nm">${nameOf(c)}</b>${cap(c ^ 1)}${ck(c)}`; e.classList.toggle('on', !G.over && G.p.side === c); }
  const q = new Position(G.start); let h = ''; G.moves.forEach((u, i) => { const m = q.find(u); if (i % 2 === 0) h += `<em>${i / 2 + 1}.</em>`; h += `<span>${figs(q.san(m))}</span>`; q.make(m); }); const mv = $('.moves', app); mv.innerHTML = h || '<span class="mute">Тук ще се записват ходовете</span>'; mv.scrollTop = mv.scrollHeight; mv.scrollLeft = mv.scrollWidth;
}
const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; };
function runClock() { let t = performance.now(); G.timer = setInterval(() => { const n = performance.now(), d = n - t; t = n; if (!G || G.over || !G.moves.length || document.hidden && G.p.side === G.me) return; G.clock[G.p.side] -= d; const e = $(`.ck[data-c="${G.p.side}"]`, app); if (e) { e.textContent = fmt(G.clock[G.p.side]); e.classList.toggle('low', G.clock[G.p.side] < 30000); } if (G.clock[G.p.side] <= 0) finish({ type: 'time', winner: G.p.side ^ 1 }); }, 200); }

function gradeOf(u) { const E = G.evals; if (!E) return null; const e = E.map.get(u); if (!e) return null; const loss = E.top - e.score; return { g: C.grade(loss, E.top, e.score), loss, e }; }
function targets(s) {
  const seen = new Map(); for (const m of G.p.legal(s)) { const t = mTo(m); if (seen.has(t)) continue; let gr = ''; if (G.mode === 'coach' && S.help.colors) { const g = gradeOf(uci(m)); if (g) gr = g.g === 'best' || (g.g === 'good' && g.loss <= 30) ? 'good' : C.serious(G.p, m, g.g, g.loss) ? 'bad' : ''; } seen.set(t, { sq: t, cap: !!G.p.captured(m), grade: gr }); } return [...seen.values()];
}
function enable() { const own = new Set(G.p.legal().map(mFrom)); for (let s = 0; s < 120; s++) if (!(s & 0x88) && G.p.b[s] && G.p.b[s] >> 3 === G.p.side) own.add(s); V.input = { own: [...own], targets, move: userMove, select: s => { if (s >= 0) { sfx('tap'); if (G.mode === 'coach' && !targets(s).length) say(`${C.cap(C.SUB[G.p.b[s] & 7])} няма къде да отиде в момента. Избери друга фигура.`, { m: 'think' }); } } }; }

async function turn(fresh) {
  V.setBase(base()); strips(); const r = G.p.result(); if (r) return finish(r); persist(); const tok = ++G.tok;
  if (!mineTurn()) { V.input = null; return engine(tok); }
  enable(); if (G.mode === 'coach') coachTurn(tok, fresh); else if (G.mode === 'duo') say(G.p.inCheck() ? `Шах! ${G.p.side ? 'Черните' : 'Белите'} трябва да спасят царя.` : `На ход са ${C.side(G.p.side)}.`, { m: G.p.inCheck() ? 'oh' : 'happy' });
}
async function coachTurn(tok, fresh) {
  G.hints = 0; G.quiz = null; const n = G.moves.length, quiz = S.help.ask && !fresh && n >= 6 && !G.p.inCheck() && n - G.asked >= H.GAP[S.ask.lv] * 2; let danger = [], arrow = null, text, m = 'happy', X = null;
  if (n && !fresh) { const q = new Position(G.start); for (const u of G.moves.slice(0, -1)) q.make(q.find(u)); const x = X = C.explainEnemy(q, q.find(G.moves[n - 1])); text = x.text; if (S.help.threats) { danger = x.danger; arrow = x.arrow; } if (x.danger.length || G.p.inCheck()) { m = 'oh'; if (x.danger.length) buzz(25); } else text += ' ' + C.tip(G.p, n); }
  else text = (n ? 'Продължаваме! ' : 'Да започваме! ') + C.tip(G.p, n);
  const plain = () => { if (danger.length) V.setBase(base({ danger, arrows: arrow ? [arrow] : [] })); say(text, { m }); };
  if (quiz) { V.input = null; say(X.act, { m: 'think' }); } else plain();
  const a = await ask({ type: 'all', fen: G.start, moves: G.moves, depth: 5, time: 800 }); if (!G || tok !== G.tok) return; if (a.error || !a.list) { if (quiz) { enable(); plain(); } return; } G.evals = { top: a.list[0].score, list: a.list, map: new Map(a.list.map(e => [e.move, e])) }; if (!quiz) return V.reselect();
  const q = H.question(G.p, { good: x => { const e = G.evals.map.get(uci(x)); return !!e && G.evals.top - e.score <= 90; } }); if (!q) { enable(); return plain(); } G.asked = n; G.quiz = { q, plain, act: X.act }; pose();
}
// Въпрос преди хода: докосва се фигура или се натиска „няма“
const chips = k => `<span class="qs" aria-hidden="true">${['eye', 'shield', 'bolt'].map((n, i) => `<i class="${i + 1 === k ? 'on' : ''}">${ic[n]}</i>`).join('')}</span>`;
function pose(text) {
  const { q, act } = G.quiz, pick = []; for (let s = 0; s < 120; s++) if (!(s & 0x88) && G.p.b[s]) pick.push(s); V.input = { tap: reply, pick };
  say(text || (q.k === 1 ? `${act} ${q.text}` : q.text), { m: 'think', tag: chips(q.k) + H.ASK[q.k], btns: btn('qnone', q.none, 'sec') + btn('qskip', 'Пропусни', 'txt') }); if (!S.ask.n && !text) toast('Въпросите се спират от менюто', 4200);
}
function reply(s) {
  if (!G?.quiz) return; const own = s >= 0 && G.p.b[s] >> 3 === G.me, k = G.quiz.q.k;
  if (s >= 0 && k === 3 && own) { unask(true); return V.select(s); } // докосната е своя фигура: явно идва ход, въпросът отпада
  if (s >= 0 && k !== 3 && !own) { sfx('tap'); return pose('Това е фигура на противника. Сега гледаме твоите.'); }
  const r = H.answer(G.p, G.quiz.q, s); if (r.again) { sfx('tap'); return pose(r.text); } G.quiz = null; const note = H.learn(S.ask, r.ok); save(); sfx(r.ok ? 'good' : 'bad'); buzz(r.ok ? 15 : 40);
  enable(); V.setBase(base(r.marks)); say(r.text + note, { m: r.ok ? 'joy' : 'oh', tag: r.ok ? 'Точно така!' : 'Погледни пак' });
}
const unask = show => { if (!G?.quiz) return; const p = G.quiz.plain; G.quiz = null; enable(); if (show) p(); };
acts.qnone = () => reply(-1); acts.qskip = () => unask(true);
async function engine(tok) {
  const t0 = performance.now(); if (G.mode === 'coach') mood('think'); const r = await ask({ type: 'move', fen: G.start, moves: G.moves, level: G.level }); await wait(Math.max(0, (G.mode === 'coach' ? 900 : 550) - (performance.now() - t0))); if (!G || tok !== G.tok || !r.move) return;
  await play(r.move); if (G && tok === G.tok) turn();
}
async function play(u) {
  const m = G.p.find(u), v = visual(G.p, m); G.p.make(m); G.moves.push(uci(m)); G.evals = null; V.setBase(base({ check: -1 })); const chk = G.p.inCheck(); sfx(v.promo ? 'promo' : chk ? 'check' : v.cap >= 0 ? 'take' : v.rook ? 'castle' : 'move'); buzz(v.cap >= 0 ? 30 : 12); await V.move(v, G.p.b);
}
async function userMove(f, t, dropped) {
  let c = G.p.legal(f).filter(m => mTo(m) === t); if (!c.length) return; let u = uci(c[0]); V.input = null; land();
  if (mPromo(c[0])) { const k = await askPromo(G.p.side); if (!k) { V.setPieces(G.p.b); V.setBase(base()); enable(); return; } u = u.slice(0, 4) + ['', '', 'n', 'b', 'r', 'q'][k]; }
  const tok = ++G.tok, before = G.p.clone(), E = G.evals; const m = G.p.find(u); await play(u); if (!G || tok !== G.tok) return;
  if (G.mode === 'coach') {
    let ev = E; if (!ev && !G.p.result()) { say('Да видим…', { m: 'think' }); const a = await ask({ type: 'all', fen: G.start, moves: G.moves.slice(0, -1), depth: 4, time: 700 }); if (!G || tok !== G.tok) return; ev = { top: a.list[0].score, list: a.list, map: new Map(a.list.map(e => [e.move, e])) }; }
    const e = ev?.map.get(u), loss = e ? ev.top - e.score : 0, g = e ? C.grade(loss, ev.top, e.score) : 'ok', mate = G.p.result()?.type === 'mate'; if (ev && G.hints < 2) Grow.note(G.log, before, m, u, ev.list); // показаният ход не се брои
    if (!mate && (C.serious(before, m, g, loss) || C.motifs(before, m).stale) && ev.top > -MATE + 200) {
      G.bad++; if (G.kept < 4 && M.fits(ev.list, u)) { G.kept++; M.add({ fen: before.fen(), u, prev: G.moves[G.moves.length - 2] }); } const why = C.whyBad(before, m, e.pv[1] || '', loss); sfx('bad'); buzz([30, 40, 30]);
      if (S.help.warn) { V.setBase(base({ danger: why.squares, arrows: why.arrow ? [why.arrow] : [] })); if (why.arrow) fly(why.arrow.to, 1500); say(why.text, { m: 'oh', tag: 'Помисли пак', btns: btn('takeback', 'Върни хода', 'pri') + btn('keep', 'Остави го', 'sec') }); G.wait = { before, E: ev }; return; }
      say(why.text, { m: 'oh' }); await wait(1400);
    } else if (!mate && g !== 'best' && C.earlyQueen(before, m, G.moves.length)) { say('Царицата излезе рано. Противникът може да я напада и да печели време, затова първо изкарай конете и офицерите.', { m: 'think' }); await wait(2600); } else if (!mate) { const best = g === 'best'; if (best) { sfx('good'); say(C.whyGood(before, m, e?.score || 0), { m: 'joy', tag: 'Отличен ход!' }); await wait(1500); } else if (g === 'good') { say(C.whyGood(before, m, e?.score || 0), { m: 'happy', tag: 'Добър ход' }); await wait(1200); } else { const bm = before.find(ev.list[0].move); say(`Става. Още по-силно беше ${C.describe(before, bm)}: ${lc(C.whyGood(before, bm, ev.top))}`, { m: 'happy' }); await wait(2300); } }
    if (!G || tok !== G.tok) return;
  } else if (G.mode === 'duo' && G.auto && !G.p.result()) { await wait(250); V.setFlip(!V.flip); }
  turn();
}
const lc = s => s[0].toLowerCase() + s.slice(1);
acts.keep = () => { if (!G?.wait) return; G.wait = null; turn(); };
acts.takeback = () => { if (!G?.wait) return; const w = G.wait; G.wait = null; G.p.unmake(); G.moves.pop(); G.evals = w.E; const tok = ++G.tok; V.setPieces(G.p.b, true); V.setBase(base()); strips(); enable(); G.hints = 0; say('Добро решение! Виж отново дъската и избери друг ход. Ако искаш, натисни „Подсказка“.', { m: 'happy' }); };
acts.undo = () => { if (!G || G.wait) return G && acts.takeback(); if (G.busy || G.over) return; const need = G.mode === 'duo' ? 1 : G.p.side === G.me ? 2 : 1; if (G.moves.length < need) return toast('Няма ход за връщане'); if (G.mode !== 'duo' && !mineTurn()) abort(); G.tok++; for (let i = 0; i < need; i++) { G.p.unmake(); G.moves.pop(); } G.evals = null; land(); V.setPieces(G.p.b, true); if (G.mode === 'duo' && G.auto) V.setFlip(G.p.side === 1); turn(true); };
acts.flip = () => { V.setFlip(!V.flip); if (G) strips(); };
acts.auto = (d, b) => { G.auto = !G.auto; b.classList.toggle('on', G.auto); toast(G.auto ? 'Дъската ще се завърта към играча на ход' : 'Дъската остава на място'); if (G.auto) { V.setFlip(G.p.side === 1); strips(); } };
acts.hint = async () => {
  unask(); if (!G || !mineTurn() || G.wait) return; if (!G.evals) { say('Мисля…', { m: 'think' }); for (let i = 0; i < 30 && G && !G.evals; i++) await wait(100); if (!G?.evals) return; }
  const e = G.evals.list[0], m = G.p.find(e.move), f = mFrom(m), t = mTo(m), T = C.motifs(G.p, m); G.hints++;
  if (G.hints === 1) { const w = T.mate ? 'Имаш мат в един ход! Търси шах, от който няма бягство.' : e.score > MATE - 200 ? 'Имаш път към мат. Търси шахове!' : T.capture && T.capture.gain > 50 ? 'Можеш да спечелиш нещо. Коя вражеска фигура е слабо защитена?' : T.fork ? 'Има вилица! Една твоя фигура може да нападне две наведнъж.' : T.saved ? 'Една от твоите фигури е в опасност. Коя?' : T.castle ? 'Помисли за сигурността на царя.' : T.develop ? 'Коя фигура още стои вкъщи и скучае?' : `Погледни ${C.DEF[G.p.b[f] & 7]}.`; say(w, { m: 'think', tag: 'Подсказка 1 от 2' }); }
  else { V.setBase(base({ focus: [f], arrows: [{ from: f, to: t }] })); fly(t, 2200); say(`${C.cap(C.describe(G.p, m))}. ${C.whyGood(G.p, m, e.score)}`, { m: 'joy', tag: 'Подсказка 2 от 2' }); }
};
acts.threats = () => { unask(); if (!G || G.wait || !mineTurn()) return; const mine = C.hanging(G.p, G.p.side), his = C.hanging(G.p, G.p.side ^ 1); V.setBase(base({ danger: mine.map(h => h.sq), good: his.map(h => h.sq), arrows: [...mine.slice(0, 2).map(h => ({ from: h.from, to: h.sq, color: 'threat' })), ...his.slice(0, 2).map(h => ({ from: h.from, to: h.sq }))] })); say(!mine.length && !his.length ? 'Спокойно е. Никоя фигура не може да бъде взета безнаказано.' : `${mine.length ? `В червено: ${C.list(mine.map(h => `${C.NAME[h.piece & 7]} на ${nm(h.sq)}`))} ${mine.length > 1 ? 'са' : 'е'} под удар. ` : 'Твоите фигури са в безопасност. '}${his.length ? `В зелено: можеш да спечелиш ${C.list(his.map(h => `${C.NAME[h.piece & 7]} на ${nm(h.sq)}`))}.` : ''}`, { m: mine.length ? 'oh' : 'happy' }); };
acts.resign = async () => { if (!G || G.over) return; const duo = G.mode === 'duo', v = await modal(`<h3>${duo ? 'Край на партията?' : 'Да се предадеш ли?'}</h3><p>${duo ? `${G.p.side ? 'Черните' : 'Белите'} се предават.` : 'И най-добрите шахматисти се предават понякога. Партията ще се брои за загуба.'}</p><div class="row">${vbtn('y', duo ? 'Край' : 'Предавам се', 'pri')}${vbtn('', 'Играя още', 'sec')}</div>`, { cls: 'mid' }); if (v === 'y' && G) finish({ type: 'resign', winner: duo ? G.p.side ^ 1 : G.me ^ 1 }); };
acts.draw = async () => { if (!G || !mineTurn()) return; const r = await ask({ type: 'best', fen: G.start, moves: G.moves, depth: 8, time: 500 }); if (!G) return; if (G.moves.length > 40 && Math.abs(r.score) < 60) finish({ type: 'agree', winner: -1 }); else toast('Противникът иска да продължи'); };
acts.gmenu = async () => { const c = G?.mode === 'coach'; const sw = (k, t, d) => `<label class="sw"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" data-h="${k}" ${S.help[k] ? 'checked' : ''}><i></i></label>`; const p = modal(`<h3>Партия</h3>${c ? `<p>Намалявай помощта, когато се почувстваш по-уверено.</p>${sw('warn', 'Спирай ме при грешка', 'Жужи предлага да върнеш хода')}${sw('colors', 'Цветни ходове', 'Зелено е силен ход, червено е опасен')}${sw('threats', 'Показвай заплахите', 'Червена стрелка към нападнатата фигура')}${sw('ask', 'Трите въпроса', 'Жужи пита, преди да местиш')}` : ''}<div class="col">${vbtn('f', 'Обърни дъската', 'sec')}${c ? vbtn('r', 'Предавам се', 'sec') : ''}${vbtn('n', 'Започни отначало', 'sec')}${vbtn('', 'Обратно към играта', 'pri')}</div>`, { cls: 'mid' }); $$('[data-h]').forEach(i => i.onchange = () => { S.help[i.dataset.h] = i.checked; save(); if (G) { G.evals && V.reselect(); if (!S.help.threats && !G.wait) V.setBase(base()); if (!S.help.ask) unask(true); } }); const v = await p; if (v === 'f') acts.flip(); if (v === 'r') acts.resign(); if (v === 'n' && G) restart(); };
const restart = o => { const e = G.exit, n = { mode: G.mode, me: G.me, level: G.level, auto: G.auto, clock: G.clock ? { 0: G.clock.t, 1: G.clock.t, t: G.clock.t } : null, ...o }; clearInterval(G.timer); S.game = null; save(); startGame(n, e); };

const hod = n => `${n} ${n === 1 ? 'ход' : 'хода'}`;
const WHY = { mate: 'Мат', stalemate: 'Пат', material: 'Няма достатъчно фигури за мат', fifty: '50 хода без взимане и ход с пешка', repetition: 'Позицията се повтори три пъти', time: 'Времето изтече', resign: 'Предаване', agree: 'Реми по споразумение' };
async function finish(r) {
  if (G.over) return; G.over = true; const tok = ++G.tok, g = G; V.input = null; clearInterval(G.timer); S.game = null; strips(); const duo = G.mode === 'duo', win = !duo && r.winner === G.me, draw = r.winner < 0; S.played++; let sug = null;
  if (!duo && !G.free) {
    const old = stage(points()).n; if (G.mode === 'solo') { const L = S.levels[G.level] ||= { w: 0, l: 0, d: 0 }; L[win ? 'w' : draw ? 'd' : 'l']++; S.row = win ? Math.max(0, S.row) + 1 : draw ? 0 : Math.min(0, S.row) - 1; if (win) S.best = Math.max(S.best, G.level); if (win && S.row >= 2 && G.level < 8) sug = { to: G.level + 1, t: `Спечели ${S.row} поред! Личи си, че напредваш. Време е за ниво ${G.level + 1}: „${LV[G.level + 1][0]}“.` }; else if (win && G.level < 8) sug = { t: 'Още една победа поред и Жужи ще ти предложи по-трудно ниво.' }; else if (!win && !draw && S.row <= -3 && G.level > 1) sug = { to: G.level - 1, t: `Това ниво още е трудно. Поиграй малко на ниво ${G.level - 1} и после опитай пак.` }; }
    else { if (win && G.level < 8) sug = { to: G.level + 1, t: G.bad <= 2 ? `Почти без грешки! Нека следващият противник е по-силен: ниво ${G.level + 1}.` : `Браво! Време е за малко по-силен противник: ниво ${G.level + 1}.` }; if (win && G.level >= 3) (sug ||= {}).solo = true; if (win) S.coachWins = (S.coachWins || 0) + 1; } save(); if (stage(points()).n > old) sug = { ...(sug || {}), grew: stage(points()).n };
  } save(); G.r = win ? 'w' : draw ? 'd' : 'l'; if (G.mode === 'solo' && !G.free) M.later(G); if (G.mode === 'coach' && !G.free) Grow.add(G.log, { id: G.id, d: M.day(), mode: 'coach', lv: G.level, me: G.me, moves: G.moves, r: G.r });
  V.setBase(base({ check: r.type === 'mate' ? G.p.kings[G.p.side] : -1 })); sfx(duo || win ? 'win' : draw ? 'good' : 'lose'); buzz(win || duo ? [40, 60, 40, 60, 120] : 60); if (win || duo) V.shower(); mood(win || duo ? 'joy' : 'happy'); await wait(r.type === 'resign' ? 300 : 1500); if (G !== g || tok !== g.tok) return;
  const T = duo ? (draw ? 'Равенство' : `${r.winner ? 'Черните' : 'Белите'} побеждават!`) : win ? ['Победа!', 'Ти спечели!', 'Великолепно!'][S.played % 3] : draw ? 'Равенство' : 'Този път не успя';
  const P = duo ? 'Стиснете си ръцете.' : win ? `Надигра „${LV[G.level][0]}“ за ${hod(Math.ceil(G.moves.length / 2))}.` : draw ? 'Никой не победи, но и никой не загуби.' : 'Всяка загуба учи на нещо. Виж в прегледа къде се обърна играта.';
  const kept = n => n ? `Жужи запази ${n === 1 ? 'една позиция' : n + ' позиции'} от тази партия. Ще ${n === 1 ? 'я' : 'ги'} намериш в „Задачи“, при „Твоите грешки“.` : ''; if (G.mode === 'solo') M.collect(ask).then(n => { const e = $('#kept'); if (e && n) { e.textContent = kept(n); e.hidden = false; } });
  const v = await modal(`<div class="end ${win || duo ? 'won' : ''}">${piece((win || duo && r.winner === 0 ? 5 : draw ? 1 : 6) | (duo ? Math.max(0, r.winner) : win ? G.me : draw ? G.me : G.me ^ 1) << 3, 'big')}<h3>${T}</h3><p class="why">${WHY[r.type]}</p><p>${P}</p>${sug?.grew ? `<div class="grew">${plant(sug.grew)}<p>Твоята роза порасна: <b>${STAGE[sug.grew]}</b></p></div>` : ''}${sug?.t ? `<p class="sug">${sug.t}</p>` : ''}<p class="sug" id="kept" ${G.kept ? '' : 'hidden'}>${kept(G.kept)}</p><div class="col">${sug?.to ? vbtn('lv', sug.to > G.level ? `Вдигни на ниво ${sug.to}` : `Играй на ниво ${sug.to}`, 'pri') : ''}${sug?.solo ? vbtn('solo', 'Опитай без помощ', 'sec') : ''}${G.moves.length > 3 ? vbtn('rev', 'Преглед на партията', sug?.to ? 'sec' : 'pri') : ''}${vbtn('again', 'Нова партия', 'sec')}${!duo && S.log.length + S.pend.length >= Grow.MIN ? `<div class="row">${vbtn('grow', 'Твоят напредък', 'txt')}${vbtn('home', 'Начало', 'txt')}</div>` : vbtn('home', 'Начало', 'txt')}</div></div>`, { cls: 'mid' });
  if (!G || G !== g) return; if (v === 'grow') { quit(true); return acts.progress(); } if (v === 'lv') { if (G.mode === 'solo') S.soloLevel = sug.to; else S.coachLevel = sug.to; S.row = 0; save(); restart({ level: sug.to }); } else if (v === 'again') restart({ me: duo || G.mode === 'coach' ? G.me : G.me ^ 1 }); else if (v === 'rev') review(); else if (v === 'home') quit(true); else if (v === 'solo') { const e = G.exit; G = null; e('solo'); }
}

// ---------- Преглед ----------
let R = null;
async function review() {
  const g = G; R = { g, i: g.moves.length, data: [], pos: [new Position(g.start)] }; const q = new Position(g.start); for (const u of g.moves) { q.make(q.find(u)); R.pos.push(q.clone()); } const me = R;
  const st = screen('play review', `${head('Преглед', 'Жужи анализира партията…', vsw())}<div class="stage"></div><div class="graph"></div>${coachBox}<nav class="acts">${abtn('rfirst', 'first', 'Начало')}${abtn('rprev', 'back', 'Назад')}${abtn('rnext', 'next', 'Напред')}${abtn('rkey', 'flag', 'Грешка')}${abtn('rplay', 'undo', 'Играй оттук')}</nav>`); V.bind(st); V.input = null; V.onresize = () => { V.layout(rectOf($('.stage', app), 4)); dock(); graph(); }; V.enter(rectOf(st, 4)); setBack(() => { R = null; quit(); }); show(); say('Разглеждам ходовете един по един…', { m: 'think' });
  abort(); const found = [], log = Grow.fresh(); // същият преглед пълни и „Твоите грешки“
  for (let i = 0; i < g.moves.length; i++) { const a = await ask({ type: 'all', fen: g.start, moves: g.moves.slice(0, i), depth: 4, time: 260 }); if (R !== me) return; const e = a.list.find(x => x.move === g.moves[i]) || a.list[0], s = R.pos[i].side ? -1 : 1; R.data[i] = { top: a.list[0], e, loss: a.list[0].score - e.score, g: C.grade(a.list[0].score - e.score, a.list[0].score, e.score), w: s * e.score }; if (g.mode === 'solo' && i % 2 === g.me) { Grow.note(log, R.pos[i], R.pos[i].find(g.moves[i]), g.moves[i], a.list); const loss = M.fits(a.list, g.moves[i]); if (loss) found.push({ fen: R.pos[i].fen(), u: g.moves[i], prev: g.moves[i - 1], loss }); } $('.hd p', app).textContent = `Анализ: ${Math.round((i + 1) / g.moves.length * 100)}%`; if (i % 3 === 0) graph(); }
  if (M.waiting(g.id)) M.store(g.id, found, log);
  const mine = R.data.filter((d, i) => g.mode === 'duo' || i % 2 === g.me), good = mine.filter(d => d.g === 'best' || d.g === 'good').length, bad = R.data.map((d, i) => ({ d, i })).filter(x => (g.mode === 'duo' || x.i % 2 === g.me) && x.d.g === 'blunder'); R.keys = bad.sort((a, b) => b.d.loss - a.d.loss).slice(0, 5).map(x => x.i).sort((a, b) => a - b); graph(); $('.hd p', app).textContent = `${good} от ${mine.length} силни хода`; say(R.keys.length ? `Имаше ${R.keys.length === 1 ? 'един важен момент' : R.keys.length + ' важни момента'}. Натисни „Грешка“, за да ги разгледаме.` : 'Прекрасна партия, без нито една голяма грешка!', { m: R.keys.length ? 'happy' : 'joy' });
}
function show() {
  const p = R.pos[R.i], u = R.g.moves[R.i - 1], d = R.data[R.i - 1], M = { last: u ? [sqn(u), sqn(u.slice(2))] : [], check: p.inCheck() ? p.kings[p.side] : -1 }; let t = 'Началото на партията.', m = 'happy', tag = '';
  if (u) { const b = R.pos[R.i - 1], mv = b.find(u), n = Math.ceil(R.i / 2), who = `${n}. ${b.side ? '… ' : ''}${C.cap(C.describe(b, mv))}`; tag = who; if (d) { if (d.g === 'blunder' || d.g === 'weak' || d.g === 'miss') { const bm = b.find(d.top.move), w = C.whyBad(b, mv, d.e.pv[1] || '', d.loss); t = `${d.g === 'blunder' ? 'Голяма грешка. ' : 'Неточност. '}${w.text} По-добре: <b>${C.describe(b, bm)}</b>. ${C.whyGood(b, bm, d.top.score)}`; M.arrows = [{ from: mFrom(bm), to: mTo(bm) }, ...(w.arrow ? [w.arrow] : [])]; m = 'oh'; } else { t = C.whyGood(b, mv, d.e.score); m = d.g === 'best' ? 'joy' : 'happy'; } } else t = 'Още анализирам този ход…'; }
  V.setPieces(p.b, true); V.setBase(M); say(t, { m, tag }); graph();
}
function graph() { const e = $('.graph', app); if (!e || !R) return; const n = R.g.moves.length, W = 300, H = 56, y = w => H / 2 - Math.max(-1, Math.min(1, Math.atan(w / 350) / 1.35)) * (H / 2 - 3), pts = R.data.map((d, i) => [(i + 1) / n * W, y(d.w)]); e.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Кой е по-напред през партията"><rect width="${W}" height="${H}" class="gb"/>${pts.length ? `<path class="ga" d="M0 ${H}L0 ${H / 2}${pts.map(p => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('')}L${pts[pts.length - 1][0].toFixed(1)} ${H}Z"/>` : ''}<path d="M0 ${H / 2}H${W}" class="gl"/><path d="M${R.i / n * W} 0V${H}" class="gc"/></svg>${(R.keys || []).map(i => `<i style="left:${(i + 1) / n * 100}%"></i>`).join('')}`; e.onclick = ev => { const b = e.getBoundingClientRect(); R.i = Math.max(0, Math.min(n, Math.round((ev.clientX - b.left) / b.width * n))); show(); }; }
acts.rfirst = () => { R.i = 0; show(); }; acts.rprev = () => { if (R.i > 0) { R.i--; show(); } }; acts.rnext = () => { if (R.i < R.g.moves.length) { R.i++; sfx('move'); show(); } };
acts.rkey = () => { if (!R.keys) return toast('Анализът още върви'); if (!R.keys.length) return toast('Няма големи грешки в тази партия'); const k = R.keys.find(i => i + 1 > R.i) ?? R.keys[0]; R.i = k + 1; show(); };
acts.rplay = () => { const g = R.g, i = R.data[R.i - 1] && R.i % 2 !== g.me && R.i > 0 && g.mode !== 'duo' ? R.i - 1 : R.i; if (R.pos[i].result()) return toast('Партията вече е свършила тук'); const e = g.exit, mv = g.moves.slice(0, i), me = g.mode === 'duo' ? R.pos[i].side : g.me; R = null; G = null; startGame({ mode: 'coach', me, level: g.level, moves: mv }, e); toast('Опитай отново от този момент, с помощта на Жужи'); };
addEventListener('keydown', e => { if (!R || e.target.closest?.('input')) return; if (e.key === 'ArrowLeft') acts.rprev(); if (e.key === 'ArrowRight') acts.rnext(); });
