// Царица: шах, който учи. Начален екран, настройки, подарък и обновяване.
import { Position } from './core.js'; import { V } from './view.js'; import { S, save, reset, points, stage, STAGE } from './store.js'; import { sfx, music, wake } from './audio.js'; import { THEMES } from './themes.js'; import { ART } from './art.js';
import { $, $$, app, acts, screen, rectOf, modal, toast, wait, setBack, esc, btn, vbtn, ibtn, head, over, closeAll } from './ui.js';
import { startGame, LV, piece } from './game.js'; import { school, lesson, puzzles, nextLesson } from './school.js'; import { LESSONS } from './lessons.js'; import { ic, plant, bee } from './draw.js'; import { collect, due } from './miss.js'; import { ask } from './brain.js'; import * as U from './update.js';
import EMBED from './gift.js';

const root = document.documentElement; let upd = null;
const hello = () => { const h = new Date().getHours(), n = S.name ? `, ${esc(S.name)}` : ''; return (h < 5 ? 'Късна игра' : h < 11 ? 'Добро утро' : h < 18 ? 'Здравей' : 'Добър вечер') + n; };

const pzNote = () => { const n = due().length; return n ? `${n} за поправка` : `${Object.keys(S.puzzles).length} решени`; };
function home() {
  closeAll(); const nx = nextLesson(), done = Object.keys(S.lessons).length, st = stage(), g = S.game;
  const el = screen('home', `<div class="top">${ibtn('gift', 'gift', 'Подарък')}<span></span>${ibtn('scene', 'sun', 'Смени сцената')}${ibtn('settings', 'gear', 'Настройки')}</div>
    <div class="title"><h1>Царица</h1><p>${hello()}</p></div><div class="stage"></div>
    <section class="dock">${upd ? `<button class="upd" data-act="update">${ic.down}<span><b>Нова версия ${esc(upd.version)}</b><small>Докосни, за да обновиш играта</small></span></button>` : ''}
      ${g ? `<button class="cont" data-act="resume"><span><b>Продължи партията</b><small>${g.mode === 'duo' ? 'Игра за двама' : g.mode === 'coach' ? 'С учител' : `Ниво ${g.level}`} · ход ${Math.floor(g.moves.length / 2) + 1}</small></span>${ic.next}</button>` : ''}
      <button class="cta" data-act="${nx ? 'learn' : 'coach'}">${piece(nx ? (nx.icon[0] === 'b' ? 8 : 0) | +nx.icon[1] : 5)}<span><small>${nx ? (done ? 'Следващ урок' : 'Започни оттук') : 'Училището е завършено'}</small><b>${nx ? nx.title : 'Играй с учител'}</b></span>${ic.next}</button>
      <div class="shelf"><button data-act="school">${piece(3)}<b>Училище</b><small>${done}/${LESSONS.length} урока</small></button><button data-act="coach">${piece(2)}<b>С учител</b><small>Жужи помага</small></button><button data-act="solo">${piece(6)}<b>Без помощ</b><small>8 нива</small></button><button data-act="puz">${piece(4)}<b>Задачи</b><small id="pzs">${pzNote()}</small></button><button data-act="duo">${piece(9)}<b>За двама</b><small>Един до друг</small></button></div>
      <button class="rosebar" data-act="rose">${plant(st.n)}<span><b>Твоята роза: ${STAGE[st.n]}</b><span class="bar"><i style="width:${st.k * 100}%"></i></span><small>${st.next ? `Още ${st.next} ${st.next === 1 ? 'точка' : 'точки'} до „${STAGE[st.n + 1]}“` : 'Разцъфна напълно'}</small></span></button></section>`);
  setBack(null); V.pieces = new Position().b; V.home(rectOf(el)); V.flip = false; if (V.s3) { V.s3.setFlip(false, 0); V.s3.setPieces(V.pieces); V.s3.setMode('home', 1400); } V.onresize = () => V.layout(rectOf($('.stage', app))); collect(ask).then(n => { const e = $('#pzs'); if (n && e) e.textContent = pzNote(); });
}
const exit = to => { home(); if (to === 'solo') solo(); if (to === 'coach') coachSetup(); };
acts.learn = () => { const n = nextLesson(); if (n) lesson(n.id, exit); }; acts.school = () => school(exit); acts.puz = () => puzzles(exit);
acts.resume = () => { const g = S.game; if (g) startGame(g, exit); }; acts.coach = () => coachSetup(); acts.solo = () => solo(); acts.duo = () => duo();
const over1 = async () => !S.game || (await modal(`<h3>Имаш незавършена партия</h3><p>Ако започнеш нова, старата ще се изтрие.</p><div class="row">${vbtn('y', 'Нова партия', 'pri')}${vbtn('', 'Назад', 'sec')}</div>`, { cls: 'mid' })) === 'y';
const colors = v => `<div class="seg" role="radiogroup" aria-label="Цвят">${[['w', 'Белите', piece(6)], ['r', 'Изненада', plant(4)], ['b', 'Черните', piece(14)]].map(([k, t, i]) => `<label><input type="radio" name="col" value="${k}" ${k === v ? 'checked' : ''}><span>${i}<b>${t}</b></span></label>`).join('')}</div>`;
const pickC = r => { const v = $('[name=col]:checked', r)?.value; return v === 'b' ? 1 : v === 'r' ? +(Math.random() < .5) : 0; };
async function coachSetup() {
  if (!await over1()) return; let me = 0; const p = modal(`<div class="mh"><div class="beeb">${bee}</div><div><h3>Игра с учител</h3><p>Жужи обяснява всеки ход, предупреждава за опасности и те спира преди грешка.</p></div></div><h4>С кои фигури?</h4>${colors('w')}<h4>Противник</h4><div class="lvrow"><button class="ib" data-d="-1" aria-label="По-лесно">−</button><span id="clv"></span><button class="ib" data-d="1" aria-label="По-трудно">+</button></div><div class="col">${vbtn('go', 'Започни', 'pri')}</div>`); let l = S.coachLevel; const dr = () => { $('#clv').innerHTML = `${plant(l)}<span><b>Ниво ${l}: ${LV[l][0]}</b><small>${LV[l][1]}</small></span>`; }; dr(); $$('.lvrow [data-d]').forEach(b => b.onclick = () => { l = Math.max(1, Math.min(8, l + +b.dataset.d)); dr(); sfx('tap'); }); const m = over.lastElementChild; m.addEventListener('click', e => { if (e.target.closest('[data-v=go]')) me = pickC(m); }, true); if (await p === 'go') { S.coachLevel = l; save(); startGame({ mode: 'coach', me, level: l }, exit); }
}
function solo() {
  setBack(home); let l = S.soloLevel; const el = screen('page solo', `${head('Без помощ', 'Избери трудност. Най-горе чака Царицата.')}<div class="scroll"><div class="ladder">${[8, 7, 6, 5, 4, 3, 2, 1].map(n => { const r = S.levels[n], w = r?.w || 0; return `<label class="rung"><input type="radio" name="lv" value="${n}" ${n === l ? 'checked' : ''}><span class="rg">${plant(n)}<span class="rt"><b>${LV[n][0]}</b><small>${LV[n][1]}</small></span><span class="rr">${w ? `<b>${w}</b><small>${w === 1 ? 'победа' : 'победи'}</small>` : `<small>ниво</small><b>${n}</b>`}</span></span></label>`; }).join('')}</div></div><footer class="foot">${colors('w')}<div class="tm" role="radiogroup" aria-label="Време">${[[0, 'Без часовник'], [5, '5 мин'], [10, '10 мин'], [15, '15 мин']].map(([m, t]) => `<label><input type="radio" name="tm" value="${m}" ${m ? '' : 'checked'}><span>${t}</span></label>`).join('')}</div>${btn('sgo', `Играй на ниво ${l}`, 'pri wide')}</footer>`, '.scroll');
  $$('[name=lv]').forEach(i => i.onchange = () => { l = +i.value; sfx('tap'); $('[data-act=sgo]').textContent = `Играй на ниво ${l}`; }); $('[name=lv]:checked').closest('label').scrollIntoView({ block: 'center' });
  acts.sgo = async () => { const me = pickC(app), t = +$('[name=tm]:checked').value * 6e4; if (!await over1()) return; S.soloLevel = l; if (l !== S.rowLevel) { S.row = 0; S.rowLevel = l; } save(); startGame({ mode: 'solo', me, level: l, clock: t ? { 0: t, 1: t, t } : null }, exit); };
}
async function duo() { if (!await over1()) return; const v = await modal(`<h3>Игра за двама</h3><p>Играете един срещу друг на това устройство. Как предпочитате?</p><div class="col">${vbtn('a', 'Дъската се завърта след всеки ход', 'pri')}${vbtn('s', 'Дъската стои на място', 'sec')}</div>`, { cls: 'mid' }); if (v) startGame({ mode: 'duo', me: 0, auto: v === 'a' }, exit); }
acts.rose = () => { const s = stage(), W = Object.values(S.levels).reduce((a, r) => a + r.w, 0); modal(`<div class="end">${plant(s.n, 'huge')}<h3>${STAGE[s.n]}</h3><p>${s.next ? `Розата расте, когато учиш и играеш. Още ${s.next} точки до „${STAGE[s.n + 1]}“.` : 'Твоята роза разцъфна напълно. Стигна до самия връх!'}</p><div class="nums"><span><b>${Object.keys(S.lessons).length}</b>урока</span><span><b>${Object.keys(S.puzzles).length}</b>задачи</span><span><b>${W}</b>победи</span><span><b>${S.best || '–'}</b>най-високо ниво</span></div><div class="growth">${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<span class="${n <= s.n ? 'on' : ''}">${plant(n)}<small>${STAGE[n]}</small></span>`).join('')}</div><div class="col">${vbtn('', 'Продължавам да раста', 'pri')}</div></div>`); };

// ---------- Изглед на дъската ----------
const LOOK = 1; // вдига се, когато има нов изглед, който си струва да се покаже веднъж
const looks = () => `<div class="looks" role="radiogroup" aria-label="Изглед на дъската">${[['3d', '3D', 'Като на истинска маса', ART.look3d], ['2d', '2D', 'Най-ясно за четене', ART.look2d]].map(([v, t, d, u]) => `<label><input type="radio" name="vw" value="${v}" ${(V.two ? '2d' : '3d') === v ? 'checked' : ''}><span><i style="background-image:url(${u})"></i><b>${t}</b><small>${d}</small></span></label>`).join('')}</div>`;
const bindLooks = () => $$('[name=vw]').forEach(i => i.onchange = () => { if ((V.two ? '2d' : '3d') !== i.value) { if (V.active) acts.view(); else { S.view = i.value; save(); } } sfx('tap'); });
const scenes = c => `<div class="scenes">${Object.entries(THEMES).map(([k, t]) => `<label><input type="radio" name="th" value="${k}" ${k === c ? 'checked' : ''}><span style="background-image:url(${ART[k].land})"><img src="${ART[k].w5}" alt=""><img src="${ART[k].b5}" alt=""></span><b>${t.name}</b></label>`).join('')}</div>`;
const bindScenes = () => $$('[name=th]').forEach(i => i.onchange = () => setScene(i.value));
// Веднъж: при първо пускане и след обновяване с нов изглед. Старата сцена остава, докато не се избере друга
async function pickLook(old) {
  const p = modal(`<h3>Как да изглежда дъската?</h3><p>${old ? 'Има нова сцена „Класика“ и по-ясен 2D изглед. ' : ''}Можеш да сменяш по всяко време с бутона „3D 2D“ горе в играта.</p>${looks()}<h4>Сцена</h4>${scenes(S.theme)}<div class="col">${vbtn('ok', 'Готово', 'pri')}</div>`, { lock: true });
  bindLooks(); bindScenes(); await p; S.look = LOOK; save();
}

// ---------- Настройки ----------
acts.scene = () => { const k = Object.keys(THEMES), n = k[(k.indexOf(S.theme) + 1) % k.length]; setScene(n); toast(`${THEMES[n].name}: ${THEMES[n].note.toLowerCase()}`); };
function setScene(n) { V.setTheme(n); save(); meta(); $$('img[src]').forEach(i => { const a = i.alt, t = Object.keys(ART).find(t => ART[t].w1 && Object.values(ART[t]).includes(i.src)); if (t && t !== n) { const k = Object.keys(ART[t]).find(k => ART[t][k] === i.src); i.src = ART[n][k]; i.alt = a; } }); }
const meta = () => { $('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--sky').trim(); };
acts.settings = () => {
  const sw = (k, t, d) => `<label class="sw"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" data-s="${k}" ${S[k] ? 'checked' : ''}><i></i></label>`;
  modal(`<div class="sh"><h3>Настройки</h3><button class="ib" data-v="" aria-label="Затвори">${ic.close}</button></div>${V.s3 ? `<h4>Дъска</h4>${looks()}` : ''}<h4>Сцена</h4>${scenes(S.theme)}
    <label class="fld"><span>Твоето име</span><input id="nm" maxlength="24" autocomplete="off" value="${esc(S.name)}" placeholder="Как да те наричам?"></label>
    ${sw('sound', 'Звуци', 'Потропване на фигурите и камбанки')}${sw('music', 'Музика', 'Тиха музикална кутия')}${window.Android || navigator.vibrate ? sw('haptics', 'Вибрация', 'Леко докосване при ход') : ''}${V.s3 ? (THEMES[S.theme].decor === false ? '' : sw('petals', 'Летящи листенца', 'Изключи ги, за да пестиш батерия')) + `<label class="sw"><span><b>Най-красива графика</b><small>Отражения и лак. Изключи я, ако телефонът се бави</small></span><input type="checkbox" id="ql" ${S.quality === 'high' ? 'checked' : ''}><i></i></label>` : ''}
    <div class="col">${vbtn('gift', 'Подари играта на някого', 'sec')}${vbtn('upd', 'Провери за обновяване', 'sec')}${vbtn('reset', 'Изтрий прогреса', 'txt')}</div><p class="ver">Царица ${U.VERSION}</p>`).then(async v => { if (v === 'gift') acts.gift(); if (v === 'upd') { toast('Проверявам…'); upd = await U.check(); if (upd) acts.update(); else toast(navigator.onLine === false ? 'Няма интернет' : 'Няма по-нова версия'); } if (v === 'reset' && await modal(`<h3>Да изтрия ли всичко?</h3><p>Уроците, задачите и победите ще се нулират. Това не може да се върне.</p><div class="row">${vbtn('y', 'Изтрий', 'pri')}${vbtn('', 'Не', 'sec')}</div>`, { cls: 'mid' }) === 'y') { reset(); music(false); home(); toast('Започваме отначало'); } if (app.className === 'home') { const p = $('.title p'); if (p) p.innerHTML = hello(); } });
  bindLooks(); bindScenes(); $('#nm').oninput = e => { S.name = e.target.value.trim(); save(); }; $$('[data-s]').forEach(i => i.onchange = () => { const k = i.dataset.s; S[k] = i.checked; if (k === 'music') music(i.checked); if (k === 'petals' && V.s3) { V.s3.ambient = i.checked; V.s3.dirty = true; } save(); sfx('tap'); }); const q = $('#ql'); if (q) q.onchange = () => { S.quality = q.checked ? 'high' : 'lite'; V.s3.setQuality(S.quality); save(); };
};

// ---------- Подарък ----------
acts.gift = async () => {
  const g = S.gift; if (g.text && g.seen && g.to && !S.giftEdit) { const v = await showGift(); if (v !== 'edit') return; } else if (g.text && !S.giftEdit) S.giftEdit = false;
  const p = modal(`<h3>Подари играта на някого</h3><p>Напиши посвещение. То ще се отвори красиво, когато играта се пусне следващия път.</p><label class="fld"><span>За кого е</span><input id="g1" maxlength="24" autocomplete="off" value="${esc(g.to || S.name)}" placeholder="Име"></label><label class="fld"><span>Послание</span><textarea id="g2" rows="4" maxlength="400" placeholder="За теб, с обич…">${esc(g.text)}</textarea></label><label class="fld"><span>От кого</span><input id="g3" maxlength="30" autocomplete="off" value="${esc(g.from)}" placeholder="Твоето име"></label><div class="col">${vbtn('ok', 'Запази изненадата', 'pri')}${vbtn('see', 'Виж как изглежда', 'sec')}${vbtn('', 'Отказ', 'txt')}</div>`); let d = {}; const m = over.lastElementChild; m.addEventListener('click', e => { if (e.target.closest('[data-v]')) d = { to: $('#g1', m).value.trim(), text: $('#g2', m).value.trim(), from: $('#g3', m).value.trim() }; }, true); const v = await p; if (!v) return; if (!d.text) d.text = 'Подарявам ти една игра, която ще расте заедно с теб.'; S.gift = { ...d, seen: v === 'see' }; if (d.to) S.name = d.to; S.first = false; save(); if (v === 'see') { await showGift(); } else { toast('Готово! Изненадата ще се покаже при следващото отваряне.'); home(); }
};
async function showGift() {
  const g = S.gift; document.body.classList.add('gifting'); V.shower(); sfx('promo'); const v = await modal(`<div class="gift"><button class="env" aria-label="Отвори подаръка"><span class="flap"></span><span class="seal">${plant(5)}</span></button><div class="card"><img src="${ART[S.theme].rose}" alt=""><h2>${esc(g.to || S.name || 'За теб')}</h2><p>${esc(g.text).replace(/\n/g, '<br>')}</p>${g.from ? `<em>${esc(g.from)}</em>` : ''}<div class="col">${vbtn('go', 'Да играем', 'pri')}${g.seen ? vbtn('edit', 'Промени посвещението', 'txt') : ''}</div></div></div>`, { cls: 'giftm', lock: !g.seen }); document.body.classList.remove('gifting'); S.gift.seen = true; S.first = false; save(); return v;
}
document.addEventListener('click', e => { const b = e.target.closest('.env'); if (b) { b.parentNode.classList.add('open'); sfx('win'); V.shower(); } });

// ---------- Обновяване ----------
acts.update = async () => {
  if (!upd) return; if (upd.needApk) { await modal(`<h3>Нова версия ${esc(upd.version)}</h3><p>Това е голямо обновяване и телефонът трябва да инсталира приложението наново. Прогресът ти се запазва.</p><div class="col"><a class="btn pri" href="${U.apkUrl}" target="_blank" rel="noopener" data-v="1">Изтегли приложението</a>${vbtn('', 'По-късно', 'txt')}</div>`, { cls: 'mid' }); return; }
  const v = await modal(`<h3>Нова версия ${esc(upd.version)}</h3>${(upd.notes || []).length ? `<ul class="notes">${upd.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}<p>Размер: ${(upd.size / 1048576).toFixed(1)} MB. Прогресът ти остава непокътнат.</p><div class="col">${vbtn('y', U.native() ? 'Обнови сега' : 'Изтегли новия файл', 'pri')}${vbtn('', 'По-късно', 'txt')}</div>`, { cls: 'mid' }); if (v !== 'y') return;
  const p = modal('<h3>Обновявам…</h3><div class="bar big"><i id="up"></i></div><p id="upt">Изтегляне</p>', { cls: 'mid', lock: true }), m = over.lastElementChild; try { const r = await U.install(upd, k => { $('#up').style.width = k * 100 + '%'; $('#upt').textContent = k < 1 ? `Изтегляне: ${Math.round(k * 100)}%` : 'Готово!'; }); if (r === 'file') { m.close(null); await modal('<h3>Новият файл е изтеглен</h3><p>Сложи „Tsaritsa.html“ на мястото на стария файл, със същото име, и го отвори. Така прогресът остава.</p><div class="col">' + vbtn('', 'Разбрах', 'pri') + '</div>', { cls: 'mid' }); } } catch (e) { m.close(null); toast('Обновяването не успя. Опитай пак по-късно.'); console.warn(e); } await p;
};
async function checkQuiet() { if (navigator.onLine === false) return; upd = await U.check(); if (!upd) return; if (app.className === 'home') { home(); if (S.skipVersion !== upd.version && !over.childElementCount) { S.skipVersion = upd.version; save(); acts.update(); } } }

// ---------- Старт ----------
// Отстояния от изреза за камерата, подадени от приложението
window.onAndroidInsets = () => { const v = window.Android?.insets?.(); if (!v) return; v.split(',').forEach((n, i) => root.style.setProperty(['--at', '--ar', '--ab', '--al'][i], (+n || 0) + 'px')); };
async function boot() {
  window.onAndroidInsets();
  if (EMBED && !raw() && EMBED.text) { S.gift = { ...EMBED, seen: false }; S.name = EMBED.to || ''; }
  root.dataset.scene = S.theme; V.init($('#gl'), $('#b2host')); meta(); home(); document.body.classList.add('ready'); window.Android?.bootOk?.(); addEventListener('pointerdown', wake); if (S.music) wake();
  if (S.gift.text && !S.gift.seen) { await wait(700); await showGift(); home(); }
  else if (S.first) { await wait(500); const p = modal(`<div class="mh"><div class="beeb">${bee}</div><div><h3>Здравей! Аз съм Жужи.</h3><p>Ще ти помогна да се научиш да играеш шах, ход по ход.</p></div></div><label class="fld"><span>Как да те наричам?</span><input id="wn" maxlength="24" autocomplete="off" placeholder="Твоето име"></label><div class="col">${vbtn('l', 'Започвам с първия урок', 'pri')}${vbtn('h', 'Първо ще разгледам', 'sec')}</div>`, { lock: true }); const m = over.lastElementChild; m.addEventListener('click', e => { if (e.target.closest('[data-v]')) S.name = $('#wn', m).value.trim(); }, true); const v = await p; S.first = false; save(); home(); if (V.s3) await pickLook(false); if (v === 'l') acts.learn(); }
  else if (S.look < LOOK && V.s3) { await wait(600); await pickLook(true); }
  setTimeout(checkQuiet, 1200);
}
const raw = () => { try { return localStorage.getItem('tsaritsa.v1'); } catch { return null; } };
window.__v = V;
boot();
