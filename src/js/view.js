// Обща обвивка над 3D и 2D дъската плюс управлението с пръст и мишка
import { Scene3D } from './scene3d.js'; import { Board2D } from './board2d.js'; import { S } from './store.js';
export const V = {
  s3: null, b2: null, pieces: new Int8Array(128), marks: {}, flip: false, rect: null, input: null, active: false,
  init(canvas, host) {
    try { this.s3 = new Scene3D(canvas, S.theme, { quality: S.quality }); this.s3.ambient = S.petals; } catch (e) { console.warn('Без 3D:', e); canvas.remove(); document.documentElement.classList.add('no3d'); S.view = '2d'; }
    this.b2 = new Board2D(host); this.b2.setTheme(S.theme); this.b2.setVisible(false); addEventListener('resize', () => { this.s3?.resize(); this.onresize?.(); });
  },
  get two() { return S.view === '2d' || !this.s3; }, get cur() { return this.two ? this.b2 : this.s3; },
  home(rect) { this.active = false; this.input = null; this.b2.setVisible(false); if (this.s3) { this.s3.setVisible(true); this.s3.rect = rect; this.s3.setMarks({}); } },
  enter(rect) { this.active = true; this.rect = rect; this.sync(); },
  sync() { const t = this.two; this.b2.setVisible(this.active && t); this.s3?.setVisible(!t || !this.active); if (this.s3) { this.s3.rect = this.rect; this.s3.setMode('play', this.s3.mode === 'home' ? 1500 : 400); } if (t) { this.b2.setRect(this.rect); this.b2.setFlip(this.flip); this.b2.setPieces(this.pieces); } else { this.s3.setFlip(this.flip, 0); this.s3.setPieces(this.pieces); } this.setMarks(this.marks); },
  layout(rect) { this.rect = rect; if (!this.active) { if (this.s3) { this.s3.rect = rect; this.s3.applyView(0); } return; } this.b2.setRect(rect); this.s3?.setRect(rect); },
  toggle() { S.view = this.two ? '3d' : '2d'; this.sync(); },
  setPieces(b, animate) { this.pieces = Int8Array.from(b); this.cur.setPieces(b, animate); },
  async move(m, after) { this.pieces = Int8Array.from(after); await this.cur.move(m); },
  setMarks(m) { this.marks = m; if (this.active) this.cur.setMarks(m); }, setFlip(f, ms) { this.flip = f; this.cur.setFlip(f, ms); if (this.two) this.setMarks(this.marks); },
  project(s, h) { return this.cur.project(s, h); }, burst(s, n, k) { if (!this.two) this.s3.burst(s, this.s3.T.rose, n, k); }, shower() { this.s3?.shower(); },
  setTheme(t) { S.theme = t; document.documentElement.dataset.scene = t; this.s3?.setTheme(t); this.b2.setTheme(t); if (this.active) this.setMarks(this.marks); },

  // input: { own:[квадрати], targets(sq):[{sq,cap,grade}], move(from,to), tap(sq) }
  bind(el) {
    let sel = -1, tg = [], down = null; const me = this;
    const select = s => { sel = s; tg = s >= 0 ? me.input.targets(s) : []; me.input.select?.(s); me.setMarks({ ...me.base, sel: s, targets: tg }); }; this.select = select; this.reselect = () => { if (sel >= 0) select(sel); }; this.clearSel = () => { sel = -1; tg = []; };
    el.addEventListener('pointerdown', e => {
      if (e.button || down) return; el.setPointerCapture?.(e.pointerId); const I = me.input; down = { id: e.pointerId, x: e.clientX, y: e.clientY, s: -1, drag: false, orbit: false }; if (!I) return;
      if (I.tap) { down.s = me.cur.pick(e.clientX, e.clientY); return; } const s = me.cur.pick(e.clientX, e.clientY, I.own, tg.map(t => t.sq));
      if (sel >= 0 && tg.some(t => t.sq === s)) { const f = sel; down = null; sel = -1; tg = []; I.move(f, s); return; }
      if (I.own.includes(s)) { down.s = s; down.was = sel === s; select(s); } else if (sel >= 0) select(-1);
    });
    el.addEventListener('pointermove', e => {
      if (!down || e.pointerId !== down.id) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; if (!down.drag && !down.orbit && Math.hypot(dx, dy) < 9) return;
      if (!me.input?.tap && down.s >= 0 && sel === down.s) { down.drag = true; me.cur.drag(down.s, e.clientX, e.clientY); } else if (!me.two) { down.orbit = true; me.s3.orbitBy(e.clientX - (down.lx ?? down.x), e.clientY - (down.ly ?? down.y)); down.lx = e.clientX; down.ly = e.clientY; }
    });
    const up = e => {
      if (!down || e.pointerId !== down.id) return; const d = down; down = null; const I = me.input; if (!I) return;
      if (I.tap) { if (!d.orbit && d.s >= 0) I.tap(d.s); return; }
      if (d.drag) { const s = me.cur.pick(e.clientX, e.clientY, [], tg.map(t => t.sq)); if (e.type === 'pointerup' && tg.some(t => t.sq === s)) { sel = -1; tg = []; I.move(d.s, s, true); } else me.cur.undrag(d.s); } else if (d.s >= 0 && d.was) select(-1);
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('dblclick', () => { if (!me.two && !me.input?.own?.length) me.s3.resetOrbit(); });
  },
  base: {}, setBase(m) { this.base = m; this.clearSel?.(); this.setMarks(m); },
};
