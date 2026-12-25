// „Познай хода“: екраните. Партиите, въпросите и оценката на хода са в famous.js
import { uci, mFrom, mTo, mPromo } from './core.js'; import { ask, abort } from './brain.js'; import { V } from './view.js'; import { S, save, points, stage, STAGE } from './store.js'; import { sfx, buzz } from './audio.js';
import { $, app, acts, screen, rectOf, modal, toast, say, fly, land, wait, setBack, btn, vbtn, abtn, head, zbtn } from './ui.js';
import { visual, piece, askPromo } from './game.js'; import { playable } from './school.js'; import * as F from './famous.js'; import * as C from './coach.js'; import { star, ic } from './draw.js';

const code = i => (i[0] === 'b' ? 8 : 0) | +i[1], stars = n => [1, 2, 3].map(k => star(n >= k)).join(''), nav = h => { $('.acts', app).innerHTML = h; };
let A = null;

export function fame(exit) {
  setBack(exit); screen('page puzzles', `${head('Познай хода', 'Партията спира, а ти избираш')}<div class="scroll"><div class="sets">${F.GAMES.map(g => { const n = S.fame[g.id] || 0; return `<button class="set" data-act="fopen" data-id="${g.id}">${piece(code(g.icon))}<span><b>${g.title}</b><small>${g.note}</small></span><span class="stars" aria-label="${n} от 3 рози">${stars(n)}</span></button>`; }).join('')}</div><p class="end-note">Добрите ходове се научават най-лесно, когато се видят в цяла партия. Започни отгоре: всяка следваща е малко по-трудна.</p></div>`);
  acts.fopen = d => open(d.id, () => fame(exit));
}
function open(id, exit) {
  abort(); const g = F.game(id); A = { g, exit, tok: 0 }; const st = playable(g.title, '', ''); reset(); V.flip = g.side === 1; V.pieces = Int8Array.from(A.p.b); V.marks = {}; V.base = {}; V.enter(rectOf(st, 4)); setBack(() => { const e = A?.exit || exit; close(); e(); }); begin();
}
const close = () => { if (A) A.tok++; A = null; V.input = null; land(); abort(); };
const reset = () => { A.i = 0; A.n = A.g.from; A.p = F.at(A.g, A.n); A.clean = 0; A.passed = 0; fresh(); };
const fresh = () => { A.miss = 0; A.hints = 0; A.list = null; A.see = false; };
const stop = () => A.g.stops[A.i];
const marks = x => { const u = A.g.moves[A.n - 1], q = s => s.charCodeAt(0) - 97 + (s.charCodeAt(1) - 49) * 16; return { last: u && A.n > A.g.from ? [q(u), q(u.slice(2))] : [], check: A.p.inCheck() ? A.p.kings[A.p.side] : -1, ...x }; };
function bar() {
  const g = A.g, all = Math.ceil(g.moves.length / 2), n = F.asks(g); $('.hd .ht p', app)?.remove(); $('.hd .ht', app).insertAdjacentHTML('beforeend', `<p>Ход ${Math.min(all, (A.n >> 1) + 1)} от ${all}</p>`);
  $('.dots', app).innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < A.passed ? 'ok' : i === A.passed ? 'on' : ''}"></i>`).join(''); $('.dots', app).setAttribute('aria-label', `Познати места: ${A.passed} от ${n}`);
}
function begin() { A.tok++; land(); reset(); V.input = null; V.setPieces(A.p.b, true); V.setBase({}); bar(); say(A.g.how, { m: 'happy', tag: A.g.note }); nav(btn('fgo', 'Започни', 'pri wide')); }
async function animate(m) { const v = visual(A.p, m); A.p.make(m); const chk = A.p.inCheck(); sfx(v.promo ? 'promo' : chk ? 'check' : v.cap >= 0 ? 'take' : v.rook ? 'castle' : 'move'); V.setBase({ last: [v.from, v.to], check: chk ? A.p.kings[A.p.side] : -1 }); await V.move(v, A.p.b); }
// Партията върви сама до следващото място
async function run() {
  const a = A, s = stop(); if (!s) return finish(); const tok = ++a.tok; fresh(); land(); V.input = null; V.setBase(marks()); nav(btn('fskip', 'Направо към следващото място', 'sec wide'));
  while (a.n < s.at) { await wait(a.n === a.g.from ? 250 : 480); if (A !== a || tok !== a.tok) return; await animate(a.p.find(a.g.moves[a.n])); if (A !== a || tok !== a.tok) return; a.n++; bar(); }
  await wait(250); if (A === a && tok === a.tok) show();
}
function show() {
  const s = stop(); V.setBase(marks()); bar(); if (s.say) { say(s.say, { m: 'happy', tag: 'Виж' }); return nav(btn('fnext', 'Напред', 'pri wide')); }
  say(s.ask, { m: 'think', tag: 'Твой ред е' }); nav(abtn('fhint', 'bulb', 'Подсказка') + abtn('fredo', 'first', 'Отначало') + zbtn()); enable();
}
function enable() {
  const l = A.p.legal(); V.input = { own: [...new Set(l.map(mFrom))], targets: f => { const o = new Map(); for (const m of l) if (mFrom(m) === f) o.set(mTo(m), { sq: mTo(m), cap: !!A.p.captured(m), grade: '' }); return [...o.values()]; }, move: moved, select: s => s >= 0 && sfx('tap') };
  A.list ||= ask({ type: 'all', fen: A.p.fen(), depth: 6, time: 900 }).then(r => r.list || null); // оценките идват, докато се мисли
}
async function moved(f, t) {
  const a = A, s = stop(), l = a.p.legal(f).filter(m => mTo(m) === t); if (!l.length) return; V.input = null; land(); const tok = ++a.tok, on = () => A === a && tok === a.tok; let m = l[0];
  if (mPromo(m)) { const k = await askPromo(a.p.side); if (!on()) return; if (!k) { V.setPieces(a.p.b); V.setBase(marks()); return enable(); } m = l.find(x => mPromo(x) === k); }
  const before = a.p.clone(), u = uci(m), L = a.list; buzz(12); await animate(m); if (!on()) return; const same = u === a.g.moves[s.at], r = F.judge(a.g, s, before, u, same ? null : await L); if (!on()) return;
  if (r.ok) { a.passed++; if (!a.miss && a.hints < 2) a.clean++; sfx('best'); buzz([20, 30, 20]); if (a.p.result()?.type === 'mate') V.shower(); else V.burst(t, 16); if (same) { a.n++; bar(); say(r.text, { m: 'joy', tag: 'Точно така!' }); return nav(btn('fnext', a.i === a.g.stops.length - 1 ? 'Готово' : 'Напред', 'pri wide')); } a.back = before; bar(); say(r.text, { m: 'joy', tag: 'И това е силно!' }); return nav(btn('fsee', 'Виж хода от партията', 'pri wide')); }
  if (!r.free) { a.miss++; sfx('bad'); buzz(40); V.setBase({ last: [f, t], danger: r.squares || [], arrows: r.arrow ? [r.arrow] : [] }); } say(r.text, { m: r.free ? 'happy' : 'oh', tag: r.free ? 'Може и така' : 'Опитай пак' });
  await wait(r.free ? 1100 : 1500); if (!on()) return; a.p = before; V.setPieces(a.p.b, true); V.setBase(marks()); enable();
}
acts.fgo = () => A && run(); acts.fnext = () => { if (!A) return; A.i++; run(); };
acts.fskip = () => { if (!A || !stop()) return; A.tok++; A.n = stop().at; A.p = F.at(A.g, A.n); V.setPieces(A.p.b, true); show(); };
acts.fsee = async () => { const a = A; if (!a?.back) return; const s = stop(), tok = ++a.tok; a.p = a.back; a.back = null; nav(''); V.setPieces(a.p.b, true); V.setBase(marks()); await wait(450); if (A !== a || tok !== a.tok) return; await animate(a.p.find(a.g.moves[s.at])); if (A !== a || tok !== a.tok) return; a.n++; bar(); say(s.ok, { m: 'happy', tag: 'Ходът от партията' }); nav(btn('fnext', a.i === a.g.stops.length - 1 ? 'Готово' : 'Напред', 'pri wide')); };
acts.fredo = () => { if (A) { abort(); begin(); } };
acts.fhint = () => {
  if (!A || !V.input) return; const s = stop(), m = F.solution(A.g, s); A.hints++; if (A.hints === 1) return say(s.hint, { m: 'think', tag: 'Подсказка 1 от 2' });
  V.setBase(marks({ focus: [mFrom(m)], arrows: [{ from: mFrom(m), to: mTo(m) }] })); fly(mTo(m), 1700); say(`${C.cap(C.describe(A.p, m))}.`, { m: 'happy', tag: 'Подсказка 2 от 2' });
};
async function finish() {
  const a = A, g = a.g, n = F.roses(a.clean, F.asks(g)), old = stage(points()).n, tok = ++a.tok; V.input = null; S.fame[g.id] = Math.max(S.fame[g.id] || 0, n); save(); sfx('win'); if (n === 3) V.shower(); const now = stage(points()).n; if (now > old) toast(`Розата порасна: ${STAGE[now]}`);
  const nx = F.GAMES.find(x => !(x.id in S.fame)), v = await modal(`<div class="end won"><div class="bigstars">${stars(n)}</div><h3>${n === 3 ? 'Майсторски!' : n === 2 ? 'Чудесно!' : 'Партията е изиграна!'}</h3><p>Познати от първия път: ${a.clean} от ${F.asks(g)}.</p><h4>Запомни</h4><ul class="tally">${g.keep.map(t => `<li class="yes">${ic.bulb}<span>${t}</span></li>`).join('')}</ul><div class="col">${nx ? vbtn('n', `Следваща: ${nx.title}`, 'pri') : ''}<div class="row">${vbtn('r', 'Още веднъж', 'sec')}${vbtn('', 'Към партиите', nx ? 'sec' : 'pri')}</div></div></div>`, { cls: 'mid tight' });
  if (A !== a || tok !== a.tok) return; if (v === 'r') return begin(); const e = a.exit; close(); if (v === 'n') open(nx.id, e); else e();
}
