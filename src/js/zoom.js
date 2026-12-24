// Доближаване на дъската: с два пръста, с колелцето и с бутона. Част от V (view.js)
// Състоянието е { k, x, y }: точка p от цялата дъска се вижда в k·p + (x, y)
const MAXK = 2.8, NEAR = 1.7;
export const ZOOM = {
  // live: по средата на жест. 2D дъската се мащабира бързо, а накрая се изчертава ясно
  setZoom(z, live) { this.zoom = z; this.s3?.setZoom(z); this.b2.setZoom(z, live); if (!live) this.told(z.k > 1); },
  told(on) { if (on !== !!this.isNear) { this.isNear = on; this.onzoom?.(on); } },
  // Къде е дъската на екрана без доближаването
  base0() { const { k, x, y } = this.zoom, P = [0, 7, 112, 119].map(s => this.project(s)), u = Math.abs(P[0].x - P[1].x) / 14, X = P.map(p => p.x), Y = P.map(p => p.y); return { l: (Math.min(...X) - u - x) / k, r: (Math.max(...X) + u - x) / k, t: (Math.min(...Y) - u * 1.5 - y) / k, b: (Math.max(...Y) + u - y) / k }; },
  // Държи дъската в мястото ѝ. soft: по време на жест, без прилепване и с леко пружиниране под цялата дъска
  clamp({ k, x, y }, soft, b = this.base0()) {
    if (!soft && k < 1.06) return { k: 1, x: 0, y: 0 }; k = k < 1 ? Math.max(.9, 1 - (1 - k) * .3) : Math.min(MAXK, k);
    const r = this.rect, m = 16, lim = (v, p, q) => Math.max(p, Math.min(q, v)), one = (v, lo, hi, a, w) => { const min = a + w - m - k * hi, max = a + m - k * lo; return min > max ? lim((1 - k) * (lo + hi) / 2, max, min) : lim(v, min, max); };
    return { k, x: one(x, b.l, b.r, r.x, r.w), y: one(y, b.t, b.b, r.y, r.h) };
  },
  // Точката (fx, fy) от екрана отива в (tx, ty) при увеличение k
  aim(k, fx, fy, tx, ty) { const a = this.zoom; return { k, x: tx - k * (fx - a.x) / a.k, y: ty - k * (fy - a.y) / a.k }; },
  nudge(k, fx, fy, tx = fx, ty = fy) { cancelAnimationFrame(this.zr); this.setZoom(this.clamp(this.aim(Math.max(1, Math.min(MAXK, k)), fx, fy, tx, ty), true), true); },
  settle() { if (this.zoom.k < 1.06) this.zoomAt(1, 0, 0, 160); else this.setZoom(this.clamp(this.zoom)); },
  // Плавно доближаване, по желание с преместване
  zoomAt(k, fx, fy, ms = 0, tx = fx, ty = fy) {
    const a = this.zoom, to = this.clamp(this.aim(Math.max(1, Math.min(MAXK, k)), fx, fy, tx, ty)); cancelAnimationFrame(this.zr); this.told(to.k > 1); if (!ms || document.hidden) return this.setZoom(to);
    const t0 = performance.now(), run = () => { const t = Math.min(1, (performance.now() - t0) / ms), q = 1 - (1 - t) ** 3, L = n => a[n] + (to[n] - a[n]) * q; if (t >= 1) return this.setZoom(to); this.setZoom({ k: L('k'), x: L('x'), y: L('y') }, true); this.zr = requestAnimationFrame(run); }; run();
  },
  // Щипването се следи за целия екран, за да работи и когато пръст е върху лентите или съвета.
  // Увеличението се смята спрямо началото на жеста, а не на стъпки: така не се губят малките движения
  touches() {
    let g = null, first = 0; const read = e => { const [a, b] = e.touches; return b ? { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, r: Math.max(24, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) } : { x: a.clientX, y: a.clientY, r: 0 }; };
    const grab = m => { const z = this.zoom; g = { ...g, m, k: z.k, r: m.r, px: (m.x - z.x) / z.k, py: (m.y - z.y) / z.k, b: this.base0() }; }, stop = () => { if (g?.on) this.settle(); g = null; this.gesture = false; };
    document.addEventListener('pointerdown', e => { if (e.isPrimary && e.pointerType === 'touch' && g) stop(); }, true);
    document.addEventListener('touchstart', e => {
      const n = e.touches.length, fresh = e.timeStamp - first < 350; if (n === 1) { first = e.timeStamp; return; } if (g) { if (g.on) grab(read(e)); return; }
      if (!this.active || !this.el?.isConnected || document.getElementById('over').childElementCount) return; if (e.cancelable) e.preventDefault();
      if (fresh) this.abort?.(); grab(read(e)); // палец, който само държи телефона, не пречи на докосването с другия пръст
    }, { passive: false });
    document.addEventListener('touchmove', e => {
      if (!g || !e.touches.length) return; if (e.cancelable) e.preventDefault(); const m = read(e);
      if (!g.on) { if (e.touches.length < 2 || Math.abs(m.r - g.m.r) < 4 && Math.hypot(m.x - g.m.x, m.y - g.m.y) < 7) return; this.abort?.(); cancelAnimationFrame(this.zr); g.on = this.gesture = true; }
      let k = g.r && m.r ? g.k * m.r / g.r : g.k; const top = Math.max(.7, Math.min(MAXK, k)); if (top !== k) { g.k = k = top; g.r = m.r; }
      const z = this.clamp({ k, x: m.x - k * g.px, y: m.y - k * g.py }, true, g.b); this.setZoom(z, true); if (!g.r) { g.px = (m.x - z.x) / z.k; g.py = (m.y - z.y) / z.k; } // само при местене с един пръст: при щипване опората не се мести, иначе дъската бяга
    }, { passive: false });
    const end = e => { if (!g) return; if (e.touches.length && g.on) grab(read(e)); else stop(); }; document.addEventListener('touchend', end); document.addEventListener('touchcancel', end); addEventListener('blur', stop);
  },
  // Бутонът: доближава към избраната фигура или към страната на играещия, а после връща цялата дъска
  zoomToggle() { if (this.zoom.k > 1) return this.zoomAt(1, 0, 0, 320); const r = this.rect, sel = this.marks.sel, p = sel >= 0 ? this.project(sel) : { x: r.x + r.w / 2, y: this.project(this.flip ? 83 : 35).y }; this.zoomAt(NEAR, p.x, p.y, 320, r.x + r.w / 2, r.y + r.h / 2); },
  // При доближена дъска показва важните полета: премества изгледа или го отдалечава
  reveal(list) {
    if (this.zoom.k <= 1 || !this.active || this.gesture) return; const r = this.rect, P = list.filter(s => s >= 0).map(s => this.project(s)); if (!P.length) return; const m = 26, x0 = Math.min(...P.map(p => p.x)), x1 = Math.max(...P.map(p => p.x)), y0 = Math.min(...P.map(p => p.y)) - 12, y1 = Math.max(...P.map(p => p.y)); if (x0 > r.x + m && x1 < r.x + r.w - m && y0 > r.y + m && y1 < r.y + r.h - m) return;
    const f = Math.min((r.w - 2.4 * m) / Math.max(1, x1 - x0), (r.h - 2.4 * m) / Math.max(1, y1 - y0), 1); if (this.zoom.k * f < 1.15) return this.zoomAt(1, 0, 0, 260); this.zoomAt(this.zoom.k * f, (x0 + x1) / 2, (y0 + y1) / 2, 260, r.x + r.w / 2, r.y + r.h / 2);
  },
};
