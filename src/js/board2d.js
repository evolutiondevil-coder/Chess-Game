// Плоската дъска: ясна и бърза, със същите фигури
import { ART } from './art.js';
const BW = 9.3, C = (f, r) => [(f + .65) / BW * 100, (7 - r + .65) / BW * 100], U = 100 / BW;
export class Board2D {
  constructor(host) { this.el = document.createElement('div'); this.el.className = 'b2'; this.el.innerHTML = '<div class="b2bg"></div><div class="b2m"></div><div class="b2p"></div><svg class="b2a" viewBox="0 0 93 93"></svg><div class="b2c"></div>'; host.append(this.el); [this.bg, this.m, this.p, this.a, this.c] = this.el.children; this.zoom = { k: 1, x: 0, y: 0 }; this.pieces = new Map(); this.flip = false; this.theme = 'dawn'; }
  xy(s) { let f = s & 7, r = s >> 4; if (this.flip) { f = 7 - f; r = 7 - r; } return C(f, r); }
  put(e, s, k = 1) { const [x, y] = this.xy(s), w = U * k; e.style.width = e.style.height = w + '%'; e.style.left = x + (U - w) / 2 + '%'; e.style.top = y + (U - w) / 2 + '%'; }
  setTheme(t) { this.theme = t; this.bg.style.backgroundImage = `url(${ART[t].board})`; for (const p of this.pieces.values()) p.el.src = this.src(p.code); }
  src(c) { return ART[this.theme][(c >> 3 ? 'b' : 'w') + (c & 7)]; }
  // Когато полетата биха станали под 52 px, рамката излиза извън мястото, а буквите и числата влизат в полетата
  setRect(r) { const m = Math.min(r.w, r.h), crop = m / BW < 52, n = Math.floor(crop ? m / 8.08 * BW : m); this.box0 = { x: r.x + (r.w - n) / 2, y: r.y + (r.h - n) / 2, n }; const files = crop && r.h < n; if (crop !== this.crop || files !== this.files) { this.crop = crop; this.files = files; this.label(); } this.setZoom(this.zoom); }
  setZoom(z, live) {
    this.zoom = z; const b = this.box0; if (!b) return; const q = this.box = { x: z.k * b.x + z.x, y: z.k * b.y + z.y, n: z.k * b.n }, st = this.el.style;
    if (live && this.laid) { st.willChange = 'transform'; st.transform = `translate(${q.x - this.laid.x}px,${q.y - this.laid.y}px) scale(${q.n / this.laid.n})`; return; }
    this.laid = q; st.willChange = st.transform = ''; Object.assign(st, { width: q.n + 'px', height: q.n + 'px', left: q.x + 'px', top: q.y + 'px' });
  }
  label() { let h = ''; if (this.crop) for (let i = 0; i < 8; i++) { const [, y] = C(0, i), [x] = C(i, 0); h += `<b style="left:${C(0, 0)[0]}%;top:${y}%">${this.flip ? 8 - i : i + 1}</b>${this.files ? `<b class="f" style="left:${x}%;top:${C(0, 0)[1]}%">${'abcdefgh'[this.flip ? 7 - i : i]}</b>` : ''}`; } this.c.innerHTML = h; this.c.style.setProperty('--u', U + '%'); }
  hover(sq, touch) { if (sq === this.hovSq) return; this.hovSq = sq; if (!this.h) { this.h = document.createElement('div'); this.h.className = 'hov'; this.el.insertBefore(this.h, this.p); } this.h.hidden = sq < 0; if (sq >= 0) { this.h.classList.toggle('big', !!touch); this.put(this.h, sq); } }
  make(code, s) { const e = new Image(); e.draggable = false; e.src = this.src(code); e.className = 'pc'; const p = { code, el: e, sq: s }; this.put(e, s, 1.12); this.p.append(e); this.z(p); return p; }
  z(p) { p.el.style.zIndex = this.flip ? 10 + (p.sq >> 4) : 20 - (p.sq >> 4); }
  setPieces(b, animate) {
    const keep = new Map(this.pieces), want = []; for (let s = 0; s < 120; s++) if (!(s & 0x88) && b[s]) { const p = keep.get(s); if (p && p.code === b[s]) { keep.delete(s); this.put(p.el, s, 1.12); this.z(p); } else want.push(s); }
    for (const p of keep.values()) this.pieces.delete(p.sq); const pool = [...keep.values()]; for (const s of want) { const i = animate ? pool.findIndex(p => p.code === b[s]) : -1; let p; if (i >= 0) { p = pool.splice(i, 1)[0]; p.sq = s; this.put(p.el, s, 1.12); this.z(p); } else p = this.make(b[s], s); this.pieces.set(s, p); } for (const p of pool) p.el.remove();
  }
  async move(m) {
    const p = this.pieces.get(m.from); if (!p) return; const q = m.cap >= 0 ? this.pieces.get(m.cap) : null; this.pieces.delete(m.from); if (q) { this.pieces.delete(m.cap); q.el.classList.add('gone'); setTimeout(() => q.el.remove(), 320); } p.sq = m.to; this.pieces.set(m.to, p); p.el.classList.remove('drag'); p.el.style.transform = ''; p.el.style.zIndex = 40; this.put(p.el, m.to, 1.12);
    if (m.rook) { const r = this.pieces.get(m.rook[0]); if (r) { this.pieces.delete(m.rook[0]); r.sq = m.rook[1]; this.pieces.set(m.rook[1], r); this.put(r.el, r.sq, 1.12); this.z(r); } }
    await new Promise(r => setTimeout(r, 270)); this.z(p); if (m.promo) { p.el.remove(); const n = this.make(m.promo | p.code & 8, m.to); n.el.classList.add('bloom'); this.pieces.set(m.to, n); }
  }
  setMarks(M) {
    let h = ''; const add = (s, c, t = '') => { const [x, y] = this.xy(s); h += `<i class="${c}" style="left:${x}%;top:${y}%;width:${U}%;height:${U}%">${t}</i>`; };
    for (const s of M.last || []) add(s, 'last'); for (const s of M.good || []) add(s, 'okk'); for (const s of M.danger || []) add(s, 'dang'); for (const s of M.focus || []) add(s, 'foc'); if (M.check >= 0) add(M.check, 'chk'); if (M.sel >= 0) add(M.sel, 'sel'); this.m.innerHTML = h;
    h = ''; for (const s of M.roses || []) { const [x, y] = this.xy(s); h += `<img class="rs" src="${ART[this.theme].rose}" style="left:${x}%;top:${y}%;width:${U}%;height:${U}%">`; } for (const t of M.targets || []) add(t.sq, `tg ${t.cap ? 'cap' : ''} ${t.grade || ''}`, t.grade === 'good' ? '<svg viewBox="0 0 24 24"><path d="M5 12.800 9.800 17.500 19.500 7"/></svg>' : t.grade === 'bad' ? '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7 7 17"/></svg>' : '');
    this.t?.remove(); this.t = document.createElement('div'); this.t.className = 'b2t'; this.t.innerHTML = h; this.el.insertBefore(this.t, this.a);
    this.a.innerHTML = (M.arrows || []).map(a => { const [x1, y1] = this.xy(a.from), [x2, y2] = this.xy(a.to), k = .93, X1 = (x1 + U / 2) * k, Y1 = (y1 + U / 2) * k, X2 = (x2 + U / 2) * k, Y2 = (y2 + U / 2) * k, d = Math.hypot(X2 - X1, Y2 - Y1), ux = (X2 - X1) / d, uy = (Y2 - Y1) / d, ex = X2 - ux * 4.2, ey = Y2 - uy * 4.2; return `<g class="${a.color || 'hint'}"><path d="M${X1 + ux * 2.4} ${Y1 + uy * 2.4}L${ex} ${ey}" stroke-width="1.700"/><path d="M${X2 - ux * .6} ${Y2 - uy * .6}L${ex - uy * 2.3} ${ey + ux * 2.3}L${ex + uy * 2.3} ${ey - ux * 2.3}Z" class="h"/></g>`; }).join('');
    for (const [s, p] of this.pieces) p.el.classList.toggle('up', s === M.sel);
  }
  drag(s, cx, cy, touch) { const p = this.pieces.get(s); if (!p) return; const [x, y] = this.xy(s), n = this.box.n; p.el.classList.add('drag'); p.el.style.zIndex = 50; p.el.style.transform = `translate(${cx - this.box.x - (x + U / 2) / 100 * n}px,${cy - this.box.y - (y + U / 2) / 100 * n - n * (touch ? .13 : .05)}px) scale(${touch ? 1.45 : 1.18})`; }
  undrag(s) { const p = this.pieces.get(s); if (!p) return; p.el.classList.remove('drag'); p.el.style.transform = ''; this.z(p); }
  setFlip(f) { this.flip = f; this.label(); this.bg.style.transform = f ? 'rotate(180deg)' : ''; for (const [s, p] of this.pieces) { this.put(p.el, s, 1.12); this.z(p); } }
  project(s) { const [x, y] = this.xy(s), n = this.box.n; return { x: this.box.x + (x + U / 2) / 100 * n, y: this.box.y + (y + U / 2) / 100 * n }; }
  at(cx, cy) { const u = this.box.n / BW; let f = Math.floor((cx - this.box.x) / u - .65), r = 7 - Math.floor((cy - this.box.y) / u - .65); if (f < 0 || f > 7 || r < 0 || r > 7) return -1; if (this.flip) { f = 7 - f; r = 7 - r; } return r * 16 + f; }
  body() { return 0; }
  setVisible(v) { this.el.style.display = v ? '' : 'none'; }
}
