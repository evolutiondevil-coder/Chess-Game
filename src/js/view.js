// Обща обвивка над 3D и 2D дъската плюс управлението с пръст и мишка
import { Scene3D } from './scene3d.js'; import { Board2D } from './board2d.js'; import { S } from './store.js'; import { nm } from './core.js'; import { ZOOM } from './zoom.js';
const chip = document.createElement('div'); chip.id = 'sqchip'; chip.hidden = true; document.body.append(chip);
export const V = {
  s3: null, b2: null, pieces: new Int8Array(128), marks: {}, flip: false, rect: null, input: null, active: false, zoom: { k: 1, x: 0, y: 0 },
  init(canvas, host) {
    try { this.s3 = new Scene3D(canvas, S.theme, { quality: S.quality }); this.s3.ambient = S.petals; } catch (e) { console.warn('Без 3D:', e); canvas.remove(); document.documentElement.classList.add('no3d'); S.view = '2d'; }
    this.b2 = new Board2D(host); this.b2.setTheme(S.theme); this.b2.setVisible(false); this.touches(); addEventListener('resize', () => { this.s3?.resize(); this.onresize?.(); });
  },
  get two() { return S.view === '2d' || !this.s3; }, get cur() { return this.two ? this.b2 : this.s3; },
  home(rect) { this.active = false; this.input = null; this.setZoom({ k: 1, x: 0, y: 0 }); this.b2.setVisible(false); if (this.s3) { this.s3.setVisible(true); this.s3.rect = rect; this.s3.setMarks({}); } },
  enter(rect) { this.active = true; this.rect = rect; this.setZoom({ k: 1, x: 0, y: 0 }); this.sync(); },
  sync() { const t = this.two; this.b2.setVisible(this.active && t); this.s3?.setVisible(!t || !this.active); if (this.s3) { this.s3.rect = this.rect; this.s3.setMode('play', this.s3.mode === 'home' ? 1500 : 400); } if (t) { this.b2.setRect(this.rect); this.b2.setFlip(this.flip); this.b2.setPieces(this.pieces); } else { this.s3.setFlip(this.flip, 0); this.s3.setPieces(this.pieces); } this.setMarks(this.marks); },
  layout(rect) { this.rect = rect; if (!this.active) { if (this.s3) { this.s3.rect = rect; this.s3.applyView(0); } return; } this.b2.setRect(rect); this.s3?.setRect(rect); if (this.zoom.k > 1 && !this.gesture) this.setZoom(this.clamp(this.zoom)); },
  toggle() { S.view = this.two ? '3d' : '2d'; this.setZoom({ k: 1, x: 0, y: 0 }); this.sync(); },
  setPieces(b, animate) { this.pieces = Int8Array.from(b); this.cur.setPieces(b, animate); },
  async move(m, after) { this.reveal([m.from, m.to]); this.pieces = Int8Array.from(after); await this.cur.move(m); },
  setMarks(m) { this.marks = m; if (this.active) this.cur.setMarks(m); }, setFlip(f, ms) { this.flip = f; this.cur.setFlip(f, ms); if (this.two) this.setMarks(this.marks); },
  project(s, h) { return this.cur.project(s, h); }, burst(s, n, k) { if (!this.two) this.s3.burst(s, this.s3.T.rose, n, k); }, shower() { this.s3?.shower(); },
  setTheme(t) { S.theme = t; document.documentElement.dataset.scene = t; this.s3?.setTheme(t); this.b2.setTheme(t); if (this.active) this.setMarks(this.marks); },

  ...ZOOM,

  // ---------- Посочване ----------
  // Най-близкото от позволените полета (own: и по тялото на фигурата). max е в ширини на поле
  snap(cx, cy, list, max, w = 1) { let best = -1, bd = 1e9; const u = Math.abs(this.project(51).x - this.project(52).x); for (const s of list) for (const h of this.cur.body(s) ? [0, this.cur.body(s)] : [0]) { const p = this.project(s, h), d = Math.hypot(p.x - cx, p.y - cy) * w; if (d < bd) { bd = d; best = s; } } return bd < u * max ? [best, bd] : [-1, 1e9]; },

  // input: { own:[квадрати], targets(sq):[{sq,cap,grade}], move(from,to), tap(sq), pick:[фигури, към които се лепи докосването] }
  bind(el) {
    this.el = el; let sel = -1, tg = [], d = null, wt = 0; const me = this;
    const select = s => { sel = s; tg = s >= 0 ? me.input.targets(s) : []; me.input.select?.(s); me.setMarks({ ...me.base, sel: s, targets: tg }); }; this.select = select; this.reselect = () => { if (sel >= 0 && me.input) select(sel); }; this.clearSel = () => { sel = -1; tg = []; drop(); };
    // Свети полето, на което ще падне фигурата, а при пръст изписва и името му над пръста
    const hint = (s, e) => { const touch = e && e.pointerType !== 'mouse'; me.cur.hover(s, touch); chip.hidden = !(s >= 0 && touch && !me.input?.tap); if (!chip.hidden) { chip.textContent = nm(s); chip.style.transform = `translate(${Math.max(30, Math.min(innerWidth - 30, e.clientX))}px,${Math.max(54, e.clientY - (d?.mode === 'drag' ? 118 : 74))}px) translate(-50%,-50%)`; } };
    const near = (e, max) => me.snap(e.clientX, e.clientY, tg.map(t => t.sq), max)[0], drop = () => { if (d?.mode === 'drag') me.cur.undrag(d.s); hint(-1); d = null; };
    // Дойде втори пръст: започнатото с първия се отменя, все едно не е било
    this.abort = () => { if (!d) return; const q = d; drop(); if (q.mode === 'orbit') { me.s3.az = q.az; me.s3.pitch = q.pitch; me.s3.applyView(0); } if (q.prev !== undefined && me.input && !me.input.tap && sel === q.s) select(q.prev); };
    const spot = (I, x, y) => I.pick ? me.snap(x, y, I.pick, .9)[0] : me.cur.at(x, y);
    el.addEventListener('pointerdown', e => {
      if (e.button || me.gesture) return; if (d) { if (d.moved || e.timeStamp - d.t0 < 350) return; drop(); } el.setPointerCapture?.(e.pointerId);
      const I = me.input, x = e.clientX, y = e.clientY; d = { id: e.pointerId, t0: e.timeStamp, x, y, lx: x, ly: y, s: -1, mode: 'bg' }; if (!I) return;
      if (I.tap) { d.s = spot(I, x, y); if (d.s >= 0) { d.mode = 'tap'; hint(d.s, e); } return; }
      const [t, dt] = me.snap(x, y, tg.map(t => t.sq), .8), [o, od] = me.snap(x, y, I.own, .8, sel >= 0 ? 1.2 : 1);
      if (sel >= 0 && t >= 0 && dt <= od) { d.mode = 'aim'; d.t = t; hint(t, e); return; }
      const s = o >= 0 ? o : me.cur.at(x, y); if (I.own.includes(s)) { d.s = s; d.was = sel === s; d.mode = 'piece'; if (!d.was) { d.prev = sel; select(s); } }
    });
    el.addEventListener('pointermove', e => {
      if (!d || e.pointerId !== d.id || me.gesture) return; const x = e.clientX, y = e.clientY; if (!d.moved) { if (Math.hypot(x - d.x, y - d.y) < 9) return; d.moved = true; }
      if (d.mode === 'tap') { if (me.input?.tap) d.s = spot(me.input, x, y); hint(d.s, e); return; } if (d.mode === 'aim') { d.t = near(e, 1.1); hint(d.t, e); return; }
      if (d.mode === 'piece') d.mode = 'drag'; if (d.mode === 'drag') { me.cur.drag(d.s, x, y, e.pointerType !== 'mouse'); d.t = near(e, 1.1); hint(d.t, e); return; }
      if (d.mode === 'bg') { if (me.zoom.k > 1) d.mode = 'pan'; else if (!me.two) { d.mode = 'orbit'; d.az = me.s3.az; d.pitch = me.s3.pitch; } }
      if (d.mode === 'pan') me.nudge(me.zoom.k, d.lx, d.ly, x, y); else if (d.mode === 'orbit') me.s3.orbitBy(x - d.lx, y - d.ly); d.lx = x; d.ly = y;
    });
    const up = e => {
      if (!d || e.pointerId !== d.id) return; const q = d, I = me.input; if (q.mode === 'pan') me.settle(); if (q.mode === 'orbit' && e.pointerType !== 'mouse') me.s3.resetOrbit(); if (e.type !== 'pointerup' || !I || me.gesture) return drop();
      if (q.mode === 'tap') { drop(); if (q.s >= 0) I.tap(q.s); return; }
      if ((q.mode === 'aim' || q.mode === 'drag') && q.t >= 0) { const f = q.mode === 'drag' ? q.s : sel; d = null; hint(-1); sel = -1; tg = []; I.move(f, q.t, q.mode === 'drag'); return; }
      drop(); if (q.mode === 'piece' && q.was || q.mode === 'bg' && !q.moved && sel >= 0) select(-1);
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { if (!me.active) return; e.preventDefault(); me.nudge(me.zoom.k * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? .012 : .004)), e.clientX, e.clientY); clearTimeout(wt); wt = setTimeout(() => me.settle(), 180); }, { passive: false });
    el.addEventListener('dblclick', () => { if (!me.two && me.zoom.k <= 1 && !me.input?.own?.length) me.s3.resetOrbit(); });
    this.ro?.disconnect(); if (window.ResizeObserver) { this.ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(), q = me.rect; if (!me.active || !q || !r.width || Math.abs(r.width - 8 - q.w) + Math.abs(r.height - 8 - q.h) + Math.abs(r.top + 4 - q.y) < 3) return; me.layout({ x: r.left + 4, y: r.top + 4, w: Math.max(80, r.width - 8), h: Math.max(80, r.height - 8) }); }); this.ro.observe(el); }
  },
  base: {}, setBase(m) { this.base = m; this.clearSel?.(); this.setMarks(m); if (m.arrows?.length || m.focus?.length) this.reveal([...(m.focus || []), ...(m.arrows || []).flatMap(a => [a.from, a.to])]); },
};
