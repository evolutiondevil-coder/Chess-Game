// „Твоят напредък“: екранът. Сметките и съветите са в grow.js
import { ask } from './brain.js'; import { S } from './store.js'; import { $, $$, app, acts, screen, setBack, btn, head } from './ui.js'; import { piece, LV } from './game.js'; import { lesson, pset, SETS } from './school.js'; import { eye } from './train.js'; import { debuts } from './begin.js';
import { LESSONS } from './lessons.js'; import { EYES } from './eye.js'; import { collect, date } from './miss.js'; import * as Grow from './grow.js'; import { ic } from './draw.js';

const code = i => (i[0] === 'b' ? 8 : 0) | +i[1], games = n => `${n} ${n === 1 ? 'партия' : 'партии'}`, when = g => date(g.d) + (g.lv ? `, ниво ${g.lv} „${LV[g.lv][0]}“` : ''), num = x => x.toFixed(1).replace('.', ',').replace(',0', '');
const TREND = { down: ['down', 'Намалява'], up: ['up', 'Зачести'], same: ['same', 'Повтаря се'] }, RES = { w: 'победа', d: 'равенство', l: 'загуба' };
const goal = ([t, x]) => t === 'lesson' ? `Урок „${LESSONS.find(l => l.id === x).title}“` : t === 'eye' ? `Упражнение „${EYES.find(e => e.id === x).title}“` : t === 'set' ? `Задачи „${SETS.find(s => s[0] === x)[1]}“` : 'Упражнение „Първите 8 хода“';

export function progress(exit) {
  const v = Grow.look(), back = () => progress(exit), wait = S.pend.length; setBack(exit);
  const busy = wait ? '<p class="end-note" id="gwait">Жужи разглежда последната партия…</p>' : '';
  if (!v.enough) {
    const need = Grow.MIN - v.total; screen('page grow', `${head('Твоят напредък', 'Жужи гледа как играеш')}<div class="scroll"><div class="gcard empty"><div class="slots" aria-hidden="true">${[0, 1, 2].map(i => `<i class="${i < v.total ? 'on' : ''}">${i < v.total ? ic.check : i + 1}</i>`).join('')}</div><h3>Още ${games(need)}</h3><p>След това тук ще се вижда кои грешки се повтарят, кои намаляват и кой урок помага. Броят се партиите с учител и без помощ.</p>${btn('coach', 'Играй с Жужи', 'pri')}</div>${busy}</div>`);
  } else {
    const how = v.mode === 'solo' ? 'без помощ' : 'с учител', two = v.was.length > 0, max = Math.max(1, ...v.rows.flatMap(r => [r.was, r.now])), a = v.focus && Grow.advice(v.focus), bars = (n, c, t) => `<span class="gb2 ${c}"><i style="width:${n / max * 100}%"></i><b>${n}</b><span class="vh">${t}</span></span>`;
    const tile = (t, x, w) => `<div class="tile"><small>${t}</small><b>${x}</b><small>${w}</small></div>`;
    screen('page grow', `${head('Твоят напредък', `Според последните ${games(v.now.length)} ${how}`)}<div class="scroll">
      ${a ? `<button class="daily" data-act="gogo">${piece(code(a.icon))}<span><small>Това помага най-много сега</small><b>${goal(a.to)}</b><small>${a.why}</small></span>${ic.next}</button>` : ''}
      <p class="gword">${Grow.word(v)}</p>
      <div class="gcols"><section class="gcard"><h4>Силни ходове</h4><div class="tiles">${tile('Сега', v.good + '%', two ? `преди ${v.before}%` : 'от всички ходове')}${v.open !== null ? tile('Цели в началото', num(v.open) + ' от 3', v.openWas !== null ? `преди ${num(v.openWas)}` : 'център, фигури, рокада') : ''}</div>
        <div class="cols" role="group" aria-label="Силни ходове по партии"><span class="mid50"><i>50%</i></span>${v.games.map((g, i) => `<button data-act="gcol" data-i="${i}" data-mute="1" aria-label="${when(g)}: ${g.pct}% силни ходове"><i style="height:${Math.max(3, g.pct)}%"></i></button>`).join('')}</div><p class="gnote" aria-live="polite"></p></section>
      <section class="gcard"><h4>Големи грешки</h4>${v.rows.length ? `${two ? `<p class="legend"><span class="was"><i></i>предишните ${games(v.was.length)}</span><span class="now"><i></i>последните ${games(v.now.length)}</span></p>` : ''}<ul class="glist">${v.rows.map(r => { const T = TREND[r.trend]; return `<li><span class="gt"><b>${r.title}</b>${T ? `<em class="${T[0]}">${ic[T[0] === 'down' ? 'check' : 'eye']}${T[1]}</em>` : ''}</span>${two ? bars(r.was, 'was', 'преди') : ''}${bars(r.now, 'now', 'сега')}</li>`; }).join('')}</ul>` : '<p>Няма нито една. Чудесно!</p>'}</section></div>
      ${busy}<p class="end-note">Сравняват се само партии ${how}, за да е честно. Грешка е ход, който губи поне пешка и половина.</p></div>`);
    acts.gogo = () => { const [t, x] = a.to; if (t === 'lesson') lesson(x, back); else if (t === 'eye') eye(x, back); else if (t === 'set') pset(x, back); else debuts(back); };
    const pick = i => { const g = v.games[i]; $$('.cols button', app).forEach((b, k) => b.classList.toggle('on', k === i)); $('.gnote', app).textContent = `${when(g)}: ${g.pct}% силни ходове${RES[g.r] ? `, ${RES[g.r]}` : ''}`; }; acts.gcol = d => pick(+d.i); pick(v.games.length - 1);
  }
  // Последната партия може още да се разглежда: щом е готова, картината се обновява
  if (wait) { const el = $('.scroll', app); let left = 3; const go = () => collect(ask).then(() => { if (!el.isConnected) return; if (S.pend.length < wait) progress(exit); else if (--left) go(); else $('#gwait', app)?.remove(); }); go(); }
}
