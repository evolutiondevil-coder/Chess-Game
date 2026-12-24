// Обща обвивка над 3D и 2D дъската плюс управлението с пръст и мишка
import { Scene3D } from './scene3d.js'; import { Board2D } from './board2d.js'; import { S } from './store.js'; import { nm } from './core.js';
const MAXK = 2.8, NEAR = 1.7, chip = document.createElement('div'); chip.id = 'sqchip'; chip.hidden = true; document.body.append(chip);
export const V = {
  s3: null, b2: null, pieces: new Int8Array(128), marks: {}, flip: false, rect: null, input: null, active: false, zoom: { k: 1, x: 0, y: 0 },
  init(canvas, host) {
    try { this.s3 = new Scene3D(canvas, S.theme, { quality: S.quality }); this.s3.ambient = S.petals; } catch (e) { console.warn('Без 3D:', e); canvas.remove(); document.documentElement.classList.add('no3d'); S.view = '2d'; }
    this.b2 = new Board2D(host); this.b2.setTheme(S.theme); this.b2.setVisible(false); addEventListener('resize', () => { this.s3?.resize(); this.onresize?.(); });
  },
  get two() { return S.view === '2d' || !this.s3; }, get cur() { return this.two ? this.b2 : this.s3; },
  home(rect) { this.active = false; this.input = null; this.setZoom({ k: 1, x: 0, y: 0 }); this.b2.setVisible(false); if (this.s3) { this.s3.setVisible(true); this.s3.rect = rect; this.s3.setMarks({}); } },
  enter(rect) { this.active = true; this.rect = rect; this.setZoom({ k: 1, x: 0, y: 0 }); this.sync(); },
  sync() { const t = this.two; this.b2.setVisible(this.active && t); this.s3?.setVisible(!t || !this.active); if (this.s3) { this.s3.rect = this.rect; this.s3.setMode('play', this.s3.mode === 'home' ? 1500 : 400); } if (t) { this.b2.setRect(this.rect); this.b2.setFlip(this.flip); this.b2.setPieces(this.pieces); } else { this.s3.setFlip(this.flip, 0); this.s3.setPieces(this.pieces); } this.setMarks(this.marks); },
  layout(rect) { this.rect = rect; if (!this.active) { if (this.s3) { this.s3.rect = rect; this.s3.applyView(0); } return; } this.b2.setRect(rect); this.s3?.setRect(rect); if (this.zoom.k > 1) this.setZoom(this.clamp(this.zoom)); },
  toggle() { S.view = this.two ? '3d' : '2d'; this.setZoom({ k: 1, x: 0, y: 0 }); this.sync(); },
  setPieces(b, animate) { this.pieces = Int8Array.from(b); this.cur.setPieces(b, animate); },
  async move(m, after) { this.reveal([m.from, m.to]); this.pieces = Int8Array.from(after); await this.cur.move(m); },
  setMarks(m) { this.marks = m; if (this.active) this.cur.setMarks(m); }, setFlip(f, ms) { this.flip = f; this.cur.setFlip(f, ms); if (this.two) this.setMarks(this.marks); },
  project(s, h) { return this.cur.project(s, h); }, burst(s, n, k) { if (!this.two) this.s3.burst(s, this.s3.T.rose, n, k); }, shower() { this.s3?.shower(); },
  setTheme(t) { S.theme = t; document.documentElement.dataset.scene = t; this.s3?.setTheme(t); this.b2.setTheme(t); if (this.active) this.setMarks(this.marks); },

  // ---------- Доближаване ----------
  setZoom(z) { const was = this.zoom.k > 1; this.zoom = z; this.s3?.setZoom(z); this.b2.setZoom(z); if (was !== z.k > 1) this.onzoom?.(z.k > 1); },
  // Къде е дъската на екрана без доближаването
  base0() { const { k, x, y } = this.zoom, P = [0, 7, 112, 119].map(s => this.project(s)), u = Math.abs(P[0].x - P[1].x) / 14, X = P.map(p => p.x), Y = P.map(p => p.y); return { l: (Math.min(...X) - u - x) / k, r: (Math.max(...X) + u - x) / k, t: (Math.min(...Y) - u * 1.5 - y) / k, b: (Math.max(...Y) + u - y) / k }; },
  clamp({ k, x, y }) {
    if (k < 1.03) return { k: 1, x: 0, y: 0 }; k = Math.min(MAXK, k); const b = this.base0(), r = this.rect, m = 16, one = (v, lo, hi, a, w) => { const min = a + w - m - k * hi, max = a + m - k * lo; return min > max ? (min + max) / 2 : Math.max(min, Math.min(max, v)); };
    return { k, x: one(x, b.l, b.r, r.x, r.w), y: one(y, b.t, b.b, r.y, r.h) };
  },
  // Доближава към точка от екрана (fx, fy) и по желание я мести в (tx, ty)
  zoomAt(k, fx, fy, ms = 0, tx = fx, ty = fy) {
    const a = this.zoom; k = Math.max(1, Math.min(MAXK, k)); const px = (fx - a.x) / a.k, py = (fy - a.y) / a.k, to = this.clamp({ k, x: tx - k * px, y: ty - k * py }); cancelAnimationFrame(this.zr); if (!ms || document.hidden) return this.setZoom(to);
    const t0 = performance.now(), run = () => { const t = Math.min(1, (performance.now() - t0) / ms), q = 1 - (1 - t) ** 3, L = n => a[n] + (to[n] - a[n]) * q; this.setZoom(t < 1 ? { k: Math.max(1.001, L('k')), x: L('x'), y: L('y') } : to); if (t < 1) this.zr = requestAnimationFrame(run); }; run();
  },
  // Бутонът: доближава към избраната фигура или към страната на играещия, а после връща цялата дъска
  zoomToggle() { if (this.zoom.k > 1) return this.zoomAt(1, 0, 0, 320); const r = this.rect, sel = this.marks.sel, p = sel >= 0 ? this.project(sel) : { x: r.x + r.w / 2, y: this.project(this.flip ? 83 : 35).y }; this.zoomAt(NEAR, p.x, p.y, 320, r.x + r.w / 2, r.y + r.h / 2); },
  // При доближена дъска показва важните полета: премества изгледа или го отдалечава
  reveal(list) {
    if (this.zoom.k <= 1 || !this.active) return; const r = this.rect, P = list.filter(s => s >= 0).map(s => this.project(s)); if (!P.length) return; const m = 26, x0 = Math.min(...P.map(p => p.x)), x1 = Math.max(...P.map(p => p.x)), y0 = Math.min(...P.map(p => p.y)) - 12, y1 = Math.max(...P.map(p => p.y)); if (x0 > r.x + m && x1 < r.x + r.w - m && y0 > r.y + m && y1 < r.y + r.h - m) return;
    const f = Math.min((r.w - 2.4 * m) / Math.max(1, x1 - x0), (r.h - 2.4 * m) / Math.max(1, y1 - y0), 1); if (this.zoom.k * f < 1.15) return this.zoomAt(1, 0, 0, 260); this.zoomAt(this.zoom.k * f, (x0 + x1) / 2, (y0 + y1) / 2, 260, r.x + r.w / 2, r.y + r.h / 2);
  },

  // ---------- Посочване ----------
  // Най-близкото от позволените полета (own: и по тялото на фигурата). max е в ширини на поле
  snap(cx, cy, list, max, w = 1) { let best = -1, bd = 1e9; const u = Math.abs(this.project(51).x - this.project(52).x); for (const s of list) for (const h of this.cur.body(s) ? [0, this.cur.body(s)] : [0]) { const p = this.project(s, h), d = Math.hypot(p.x - cx, p.y - cy) * w; if (d < bd) { bd = d; best = s; } } return bd < u * max ? [best, bd] : [-1, 1e9]; },

  // input: { own:[квадрати], targets(sq):[{sq,cap,grade}], move(from,to), tap(sq) }
  bind(el) {
    let sel = -1, tg = [], d = null, pinch = null; const me = this, F = new Map();
    const select = s => { sel = s; tg = s >= 0 ? me.input.targets(s) : []; me.input.select?.(s); me.setMarks({ ...me.base, sel: s, targets: tg }); }; this.select = select; this.reselect = () => { if (sel >= 0 && me.input) select(sel); }; this.clearSel = () => { sel = -1; tg = []; drop(); };
    // Свети полето, на което ще падне фигурата, а при пръст изписва и името му над пръста
    const hint = (s, e) => { const touch = e && e.pointerType !== 'mouse'; me.cur.hover(s, touch); chip.hidden = !(s >= 0 && touch && !me.input?.tap); if (!chip.hidden) { chip.textContent = nm(s); chip.style.transform = `translate(${Math.max(30, Math.min(innerWidth - 30, e.clientX))}px,${Math.max(54, e.clientY - (d?.mode === 'drag' ? 118 : 74))}px) translate(-50%,-50%)`; } };
    const near = (e, max) => me.snap(e.clientX, e.clientY, tg.map(t => t.sq), max)[0], drop = () => { if (d?.mode === 'drag') me.cur.undrag(d.s); hint(-1); d = null; };
    const mid = () => { const [a, b] = [...F.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }; };
    el.addEventListener('pointerdown', e => {
      if (e.button || F.size > 1) return; el.setPointerCapture?.(e.pointerId); F.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (F.size === 2) { drop(); pinch = { ...mid(), k: me.zoom.k }; return; }
      const I = me.input, x = e.clientX, y = e.clientY; d = { x, y, lx: x, ly: y, s: -1, mode: 'bg' }; if (!I) return;
      if (I.tap) { d.s = me.cur.at(x, y); if (d.s >= 0) { d.mode = 'tap'; hint(d.s, e); } return; }
      const [t, dt] = me.snap(x, y, tg.map(t => t.sq), .8), [o, od] = me.snap(x, y, I.own, .8, sel >= 0 ? 1.2 : 1);
      if (sel >= 0 && t >= 0 && dt <= od) { d.mode = 'aim'; d.t = t; hint(t, e); return; }
      const s = o >= 0 ? o : me.cur.at(x, y); if (I.own.includes(s)) { d.s = s; d.was = sel === s; d.mode = 'piece'; if (!d.was) select(s); }
    });
    el.addEventListener('pointermove', e => {
      const f = F.get(e.pointerId); if (!f) return; f.x = e.clientX; f.y = e.clientY;
      if (pinch) { if (F.size < 2) return; const m = mid(); me.zoomAt(me.zoom.k * m.r / pinch.r, pinch.x, pinch.y, 0, m.x, m.y); Object.assign(pinch, m); return; }
      if (!d) return; const x = e.clientX, y = e.clientY; if (!d.moved) { if (Math.hypot(x - d.x, y - d.y) < 9) return; d.moved = true; }
      if (d.mode === 'tap') { d.s = me.cur.at(x, y); hint(d.s, e); return; } if (d.mode === 'aim') { d.t = near(e, 1.1); hint(d.t, e); return; }
      if (d.mode === 'piece') d.mode = 'drag'; if (d.mode === 'drag') { me.cur.drag(d.s, x, y, e.pointerType !== 'mouse'); d.t = near(e, 1.1); hint(d.t, e); return; }
      if (me.zoom.k > 1) me.zoomAt(me.zoom.k, d.lx, d.ly, 0, x, y); else if (!me.two) me.s3.orbitBy(x - d.lx, y - d.ly); d.lx = x; d.ly = y;
    });
    const up = e => {
      if (!F.delete(e.pointerId)) return; if (pinch) { if (!F.size) pinch = null; return; } if (!d) return; const q = d, I = me.input, ok = e.type === 'pointerup'; if (!ok || !I) return drop();
      if (q.mode === 'tap') { drop(); if (q.s >= 0) I.tap(q.s); return; }
      if ((q.mode === 'aim' || q.mode === 'drag') && q.t >= 0) { const f = q.mode === 'drag' ? q.s : sel; d = null; hint(-1); sel = -1; tg = []; I.move(f, q.t, q.mode === 'drag'); return; }
      drop(); if (q.mode === 'piece' && q.was || q.mode === 'bg' && !q.moved && sel >= 0) select(-1);
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { if (!me.active) return; e.preventDefault(); me.zoomAt(me.zoom.k * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? .012 : .004)), e.clientX, e.clientY); }, { passive: false });
    el.addEventListener('dblclick', () => { if (!me.two && me.zoom.k <= 1 && !me.input?.own?.length) me.s3.resetOrbit(); });
    this.ro?.disconnect(); if (window.ResizeObserver) { this.ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(), q = me.rect; if (!me.active || !q || !r.width || Math.abs(r.width - 8 - q.w) + Math.abs(r.height - 8 - q.h) + Math.abs(r.top + 4 - q.y) < 3) return; me.layout({ x: r.left + 4, y: r.top + 4, w: Math.max(80, r.width - 8), h: Math.max(80, r.height - 8) }); }); this.ro.observe(el); }
  },
  base: {}, setBase(m) { this.base = m; this.clearSel?.(); this.setMarks(m); if (m.arrows?.length || m.focus?.length) this.reveal([...(m.focus || []), ...(m.arrows || []).flatMap(a => [a.from, a.to])]); },
};
