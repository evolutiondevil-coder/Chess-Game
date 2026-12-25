import { bee, ic } from './draw.js'; import { V } from './view.js'; import { sfx } from './audio.js'; import { S, save } from './store.js';
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const app = $('#app'), over = $('#over');
export const acts = {}; let back = null;
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; const f = acts[b.dataset.act]; if (f) { if (!b.dataset.mute) sfx('tap'); f(b.dataset, b); } });
export const setBack = f => { back = f; };
export const goBack = () => { const m = over.lastElementChild; if (m) { if (m.dataset.lock) return true; m.close(null); return true; } if (back) { back(); return true; } return false; };
window.onAndroidBack = () => goBack(); addEventListener('keydown', e => { if (e.key === 'Escape') goBack(); });

export function screen(cls, html, stageSel = '.stage') { app.className = cls; app.innerHTML = html; app.scrollTop = 0; fit(); dock(); return $(stageSel, app); }
// Дълго заглавие се смалява, вместо да се реже
export const fit = () => { const h = $('.play .ht h2, .play .hd h2', app.parentNode); if (!h) return; h.style.fontSize = ''; for (let n = parseFloat(getComputedStyle(h).fontSize); n > 13 && h.scrollWidth > h.clientWidth; n--) h.style.fontSize = n - 1 + 'px'; };
export const rectOf = (el, pad = 0) => { const r = el.getBoundingClientRect(); return { x: r.left + pad, y: r.top + pad, w: Math.max(80, r.width - pad * 2), h: Math.max(80, r.height - pad * 2) }; };

// Прозорец: връща data-v на натиснатия бутон.
// Докосването, което го е отворило, праща и „click“ върху него: брои се само натискане, започнало в самия прозорец (detail 0 е клавиатура)
export function modal(html, { cls = '', lock = false } = {}) {
  return new Promise(res => { const d = document.createElement('div'); d.className = 'modal ' + cls; if (lock) d.dataset.lock = 1; d.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`; d.close = v => { d.classList.add('out'); setTimeout(() => d.remove(), 200); res(v); }; let own = false; d.addEventListener('pointerdown', () => { own = true; }); d.addEventListener('click', e => { if (!own && e.detail) return; const b = e.target.closest('[data-v]'); if (b) { sfx('tap'); d.close(b.dataset.v); } else if (e.target === d && !lock) d.close(null); }); over.append(d); ($('[autofocus]', d) || $('button', d))?.focus({ preventScroll: true }); });
}
export const closeAll = () => [...over.children].forEach(m => m.close?.(null));
let tt; export function toast(t, ms = 2600) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), ms); }

// ---------- Жужи ----------
const B = $('#bee'); B.innerHTML = bee; let home = null, flying = 0;
export function dock() { const s = $('.beeslot', app); home = s; if (!s) { B.className = 'hid'; return; } requestAnimationFrame(() => { if (flying) return; const r = s.getBoundingClientRect(); B.classList.remove('hid'); B.style.transform = `translate(${r.left + r.width / 2 - 34}px,${r.top + r.height / 2 - 32}px)`; }); }
export function mood(m) { B.dataset.mood = m || 'happy'; }
export async function fly(sq, ms = 1900) { if (!home) return; const id = ++flying, p = V.project(sq, 1.1); B.classList.add('fly'); B.style.transform = `translate(${p.x - 34}px,${p.y - 58}px)`; await wait(ms); if (id !== flying) return; flying = 0; B.classList.remove('fly'); dock(); }
export const land = () => { if (flying) { flying = 0; B.classList.remove('fly'); dock(); } };
export function say(text, { m = 'happy', btns = '', tag = '' } = {}) { const c = $('.coach', app); if (!c) return; mood(m); c.dataset.m = m; $('.say', c).innerHTML = `${tag ? `<b class="tag">${tag}</b>` : ''}<p>${text}</p>`; const b = $('.cbtn', c); b.innerHTML = btns; b.hidden = !btns; app.classList.toggle('ask', !!btns); const s = $('.say', c); s.classList.remove('sm', 'xs'); if (s.scrollHeight > s.clientHeight + 2) s.classList.add('sm'); if (s.scrollHeight > s.clientHeight + 2) s.classList.add('xs'); s.scrollTop = 0; s.style.animation = 'none'; void s.offsetWidth; s.style.animation = ''; dock(); }
export const coachBox = '<div class="coach" aria-live="polite"><div class="beeslot"></div><div class="cbody"><div class="say"></div><div class="cbtn" hidden></div></div></div>';
export const btn = (act, label, cls = '', data = '') => `<button class="btn ${cls}" data-act="${act}" ${data}>${label}</button>`;
export const vbtn = (v, label, cls = '') => `<button class="btn ${cls}" data-v="${v}">${label}</button>`;
export const ibtn = (act, icon, label, cls = '') => `<button class="ib ${cls}" data-act="${act}" aria-label="${label}" title="${label}">${ic[icon]}</button>`;
export const abtn = (act, icon, label, cls = '') => `<button class="ab ${cls}" data-act="${act}">${ic[icon]}<span>${label}</span></button>`;
export const head = (title, sub = '', right = '') => `<header class="hd">${ibtn('back', 'back', 'Назад')}<div class="ht"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div><div class="hr">${right}</div></header>`;
acts.back = () => goBack();
// Превключвател 3D | 2D: вижда се кое е включено
export const vsw = () => `<button class="vs" data-act="view" aria-label="${V.two ? 'Дъската е в 2D. Смени на 3D' : 'Дъската е в 3D. Смени на 2D'}">${V.s3 ? `<span class="${V.two ? '' : 'on'}">3D</span>` : ''}<span class="${V.two ? 'on' : ''}">2D</span></button>`;
acts.view = () => { if (!V.s3) return toast('Този уред показва само 2D'); V.toggle(); const b = $('.vs', app); if (b) b.outerHTML = vsw(); save(); };
// Бутонът „Доближи“ / „Цялата“
export const zbtn = () => { const z = V.isNear; return abtn('zoom', z ? 'far' : 'near', z ? 'Цялата' : 'Доближи', z ? 'on' : ''); };
acts.zoom = () => V.zoomToggle(); V.onzoom = () => { const b = $('[data-act=zoom]', app); if (b) b.outerHTML = zbtn(); };
// Веднъж: как се доближава дъската
export const zoomTip = () => { if (S.tipZoom || !matchMedia('(pointer:coarse)').matches) return; S.tipZoom = true; save(); setTimeout(() => toast('Можеш да доближиш дъската с два пръста', 5200), 2200); };
