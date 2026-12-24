// Шахматно ядро: правила, генериране на ходове, оценка и търсене.
// Дъска 0x88: квадрат = ред*16 + колона, a1 = 0, h8 = 119.

export const WHITE = 0, BLACK = 1;
export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const VAL = [0, 100, 320, 330, 500, 950, 20000];
export const MATE = 30000;

const CH = { P, N, B, R, Q, K };
const LET = ' PNBRQK';
const F_NONE = 0, F_DOUBLE = 1, F_EP = 2, F_CASTLE = 3;

const DIAG = [15, 17, -15, -17], ORTH = [1, -1, 16, -16];
const ALL8 = [...DIAG, ...ORTH];
const KN = [31, 33, 14, 18, -31, -33, -14, -18];

export const sq = s => s.charCodeAt(0) - 97 + (s.charCodeAt(1) - 49) * 16;
export const nm = s => String.fromCharCode(97 + (s & 7)) + ((s >> 4) + 1);
export const fileOf = s => s & 7;
export const rankOf = s => s >> 4;
export const colorOf = p => p >> 3;
export const typeOf = p => p & 7;
export const isDark = s => ((s & 7) + (s >> 4)) % 2 === 0;

// Ход: from | to<<7 | flag<<14 | promo<<16
export const mFrom = m => m & 127;
export const mTo = m => (m >> 7) & 127;
export const mFlag = m => (m >> 14) & 3;
export const mPromo = m => (m >> 16) & 7;
const mk = (f, t, fl = 0, pr = 0) => f | t << 7 | fl << 14 | pr << 16;
export const uci = m => nm(mFrom(m)) + nm(mTo(m)) + (mPromo(m) ? LET[mPromo(m)].toLowerCase() : '');

// ---- Zobrist ----
let seed = 0x9e3779b9;
const rnd32 = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const ZL = new Int32Array(16 * 128), ZH = new Int32Array(16 * 128);
for (let i = 0; i < ZL.length; i++) { ZL[i] = rnd32(); ZH[i] = rnd32(); }
const ZCL = new Int32Array(16), ZCH = new Int32Array(16), ZEL = new Int32Array(8), ZEH = new Int32Array(8);
for (let i = 0; i < 16; i++) { ZCL[i] = rnd32(); ZCH[i] = rnd32(); }
for (let i = 0; i < 8; i++) { ZEL[i] = rnd32(); ZEH[i] = rnd32(); }
const ZSL = rnd32(), ZSH = rnd32();

// ---- Таблици за позиционна оценка (от гледна точка на белите, ред 8 най-горе) ----
const T = {};
T[P] = [[0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,27,27,10,5,5,0,0,0,25,25,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-25,-25,10,10,5,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,90,90,90,90,90,90,90,90,50,50,50,50,50,50,50,50,28,28,28,28,28,28,28,28,14,14,14,14,14,14,14,14,6,6,6,6,6,6,6,6,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]];
const tn = [-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,12,15,15,12,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-38,-30,-30,-30,-30,-38,-50];
const tb = [-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,7,0,0,0,0,7,-10,-20,-10,-12,-10,-10,-12,-10,-20];
const tr = [0,0,0,0,0,0,0,0,8,12,12,12,12,12,12,8,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,3,6,6,3,0,0];
const tq = [-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-2,-5,-10,-10,-20];
const kmg = [-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,-5,-10,-10,-5,20,20,20,32,12,-5,0,8,34,20];
const keg = [-50,-40,-30,-20,-20,-30,-40,-50,-30,-20,-10,0,0,-10,-20,-30,-30,-10,20,30,30,20,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,20,30,30,20,-10,-30,-30,-30,0,0,0,0,-30,-30,-50,-30,-30,-30,-30,-30,-30,-50];
T[N] = [tn, tn]; T[B] = [tb, tb]; T[R] = [tr, tr]; T[Q] = [tq, tq]; T[K] = [kmg, keg];
const MGV = [0, 90, 325, 335, 490, 960, 0], EGV = [0, 115, 305, 330, 530, 960, 0];
const PMG = new Int16Array(16 * 128), PEG = new Int16Array(16 * 128);
for (let t = P; t <= K; t++) for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
  const w = (7 - r) * 8 + f, s = r * 16 + f, b = (7 - r) * 16 + f;
  PMG[(t << 7) + s] = MGV[t] + T[t][0][w]; PEG[(t << 7) + s] = EGV[t] + T[t][1][w];
  PMG[((t | 8) << 7) + b] = MGV[t] + T[t][0][w]; PEG[((t | 8) << 7) + b] = EGV[t] + T[t][1][w];
}
const PHASE = [0, 0, 1, 1, 2, 4, 0];
const PASSED = [0, 5, 12, 22, 40, 70, 110, 0];
const CMASK = new Uint8Array(128).fill(15);
CMASK[sq('a1')] = 13; CMASK[sq('e1')] = 12; CMASK[sq('h1')] = 14;
CMASK[sq('a8')] = 7; CMASK[sq('e8')] = 3; CMASK[sq('h8')] = 11;

export class Position {
  constructor(fen = START) { this.load(fen); }

  load(fen) {
    const [bd, side = 'w', ca = '-', ep = '-', hm = '0', fm = '1'] = fen.trim().split(/\s+/);
    this.b = new Int8Array(128); this.kings = [-1, -1]; this.stack = []; this.hist = [];
    this.castle = 0; this.ep = -1; this.half = +hm || 0; this.full = +fm || 1; this.side = side === 'b' ? 1 : 0;
    let r = 7, f = 0;
    for (const c of bd) {
      if (c === '/') { r--; f = 0; } else if (c >= '1' && c <= '8') f += +c;
      else { const t = CH[c.toUpperCase()], col = c === c.toUpperCase() ? 0 : 1; const s = r * 16 + f++; this.b[s] = t | col << 3; if (t === K) this.kings[col] = s; }
    }
    if (ca.includes('K')) this.castle |= 1; if (ca.includes('Q')) this.castle |= 2;
    if (ca.includes('k')) this.castle |= 4; if (ca.includes('q')) this.castle |= 8;
    // Рокадата е възможна само ако царят и топът са на местата си
    const b = this.b;
    if (b[4] !== K) this.castle &= 12; if (b[116] !== (K | 8)) this.castle &= 3;
    if (b[7] !== R) this.castle &= ~1; if (b[0] !== R) this.castle &= ~2;
    if (b[119] !== (R | 8)) this.castle &= ~4; if (b[112] !== (R | 8)) this.castle &= ~8;
    if (ep !== '-') this.ep = sq(ep);
    this.rehash();
    return this;
  }

  rehash() {
    let l = 0, h = 0;
    for (let s = 0; s < 120; s++) if (!(s & 0x88) && this.b[s]) { const i = this.b[s] << 7 | s; l ^= ZL[i]; h ^= ZH[i]; }
    l ^= ZCL[this.castle]; h ^= ZCH[this.castle];
    if (this.ep >= 0) { l ^= ZEL[this.ep & 7]; h ^= ZEH[this.ep & 7]; }
    if (this.side) { l ^= ZSL; h ^= ZSH; }
    this.hl = l; this.hh = h;
  }

  fen() {
    let o = '';
    for (let r = 7; r >= 0; r--) {
      let e = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.b[r * 16 + f];
        if (!p) { e++; continue; }
        if (e) { o += e; e = 0; }
        const c = LET[p & 7]; o += p >> 3 ? c.toLowerCase() : c;
      }
      if (e) o += e; if (r) o += '/';
    }
    const c = (this.castle & 1 ? 'K' : '') + (this.castle & 2 ? 'Q' : '') + (this.castle & 4 ? 'k' : '') + (this.castle & 8 ? 'q' : '');
    return `${o} ${this.side ? 'b' : 'w'} ${c || '-'} ${this.ep >= 0 ? nm(this.ep) : '-'} ${this.half} ${this.full}`;
  }

  clone() {
    const p = new Position(this.fen());
    p.hist = this.hist.slice();
    return p;
  }

  attacked(s, by) {
    const b = this.b;
    if (s < 0) return false;
    const pd = by === 0 ? -1 : 1, pawn = P | by << 3;
    let t = s + pd * 15; if (!(t & 0x88) && b[t] === pawn) return true;
    t = s + pd * 17; if (!(t & 0x88) && b[t] === pawn) return true;
    const kn = N | by << 3, kg = K | by << 3, bi = B | by << 3, ro = R | by << 3, qu = Q | by << 3;
    for (let i = 0; i < 8; i++) { t = s + KN[i]; if (!(t & 0x88) && b[t] === kn) return true; }
    for (let i = 0; i < 4; i++) {
      const d = DIAG[i]; t = s + d;
      if (!(t & 0x88) && b[t] === kg) return true;
      while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === bi || p === qu) return true; break; } t += d; }
    }
    for (let i = 0; i < 4; i++) {
      const d = ORTH[i]; t = s + d;
      if (!(t & 0x88) && b[t] === kg) return true;
      while (!(t & 0x88)) { const p = b[t]; if (p) { if (p === ro || p === qu) return true; break; } t += d; }
    }
    return false;
  }

  // Всички фигури от цвят `by`, които нападат квадрата
  attackers(s, by) {
    const out = [], b = this.b, pd = by === 0 ? -1 : 1;
    for (const o of [15, 17]) { const t = s + pd * o; if (!(t & 0x88) && b[t] === (P | by << 3)) out.push(t); }
    for (const o of KN) { const t = s + o; if (!(t & 0x88) && b[t] === (N | by << 3)) out.push(t); }
    for (const d of ALL8) {
      let t = s + d, first = true;
      const dg = d === 15 || d === 17 || d === -15 || d === -17;
      while (!(t & 0x88)) {
        const p = b[t];
        if (p) { if (p >> 3 === by) { const y = p & 7; if (y === Q || (dg ? y === B : y === R) || (first && y === K)) out.push(t); } break; }
        t += d; first = false;
      }
    }
    return out;
  }

  inCheck(c = this.side) { const k = this.kings[c]; return k >= 0 && this.attacked(k, c ^ 1); }

  gen(capsOnly = false, out = []) {
    const b = this.b, us = this.side, them = us ^ 1;
    const up = us ? -16 : 16, home = us ? 6 : 1, last = us ? 0 : 7;
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s]; if (!p || p >> 3 !== us) continue;
      const t = p & 7;
      if (t === P) {
        let to = s + up;
        if (!(to & 0x88) && !b[to]) {
          if (to >> 4 === last) { out.push(mk(s, to, 0, Q)); if (!capsOnly) out.push(mk(s, to, 0, N), mk(s, to, 0, R), mk(s, to, 0, B)); }
          else if (!capsOnly) { out.push(mk(s, to)); if (s >> 4 === home && !b[to + up]) out.push(mk(s, to + up, F_DOUBLE)); }
        }
        for (let d = -1; d <= 1; d += 2) {
          to = s + up + d; if (to & 0x88) continue;
          const c = b[to];
          if (c && c >> 3 === them) {
            if (to >> 4 === last) { out.push(mk(s, to, 0, Q)); if (!capsOnly) out.push(mk(s, to, 0, N), mk(s, to, 0, R), mk(s, to, 0, B)); }
            else out.push(mk(s, to));
          } else if (to === this.ep && !c) out.push(mk(s, to, F_EP));
        }
      } else if (t === N || t === K) {
        const D = t === N ? KN : ALL8;
        for (let i = 0; i < 8; i++) { const to = s + D[i]; if (to & 0x88) continue; const c = b[to]; if (c ? c >> 3 === them : !capsOnly) out.push(mk(s, to)); }
        if (t === K && !capsOnly) {
          const base = us ? 112 : 0;
          if (s === base + 4) {
            if (this.castle & (us ? 4 : 1) && !b[base + 5] && !b[base + 6] && !this.attacked(s, them) && !this.attacked(base + 5, them)) out.push(mk(s, base + 6, F_CASTLE));
            if (this.castle & (us ? 8 : 2) && !b[base + 3] && !b[base + 2] && !b[base + 1] && !this.attacked(s, them) && !this.attacked(base + 3, them)) out.push(mk(s, base + 2, F_CASTLE));
          }
        }
      } else {
        const D = t === B ? DIAG : t === R ? ORTH : ALL8;
        for (let i = 0; i < D.length; i++) {
          let to = s + D[i];
          while (!(to & 0x88)) { const c = b[to]; if (c) { if (c >> 3 === them) out.push(mk(s, to)); break; } if (!capsOnly) out.push(mk(s, to)); to += D[i]; }
        }
      }
    }
    return out;
  }

  // Връща false, ако ходът оставя собствения цар под шах (ходът се връща автоматично)
  make(m) {
    const b = this.b, us = this.side, f = m & 127, to = (m >> 7) & 127, fl = (m >> 14) & 3, pr = (m >> 16) & 7;
    const p = b[f]; let cs = to, cap = b[to];
    if (fl === F_EP) { cs = to + (us ? 16 : -16); cap = b[cs]; }
    this.stack.push(m, cap, this.castle, this.ep, this.half, this.hl, this.hh);
    this.hist.push(this.hl, this.hh);
    let l = this.hl, h = this.hh, i;
    if (cap) { b[cs] = 0; i = cap << 7 | cs; l ^= ZL[i]; h ^= ZH[i]; }
    b[f] = 0; i = p << 7 | f; l ^= ZL[i]; h ^= ZH[i];
    const np = pr ? pr | us << 3 : p;
    b[to] = np; i = np << 7 | to; l ^= ZL[i]; h ^= ZH[i];
    if ((p & 7) === K) {
      this.kings[us] = to;
      if (fl === F_CASTLE) {
        const rf = to > f ? to + 1 : to - 2, rt = to > f ? to - 1 : to + 1, rk = b[rf];
        b[rf] = 0; b[rt] = rk; i = rk << 7 | rf; l ^= ZL[i]; h ^= ZH[i]; i = rk << 7 | rt; l ^= ZL[i]; h ^= ZH[i];
      }
    }
    const nc = this.castle & CMASK[f] & CMASK[to];
    if (nc !== this.castle) { l ^= ZCL[this.castle] ^ ZCL[nc]; h ^= ZCH[this.castle] ^ ZCH[nc]; this.castle = nc; }
    if (this.ep >= 0) { l ^= ZEL[this.ep & 7]; h ^= ZEH[this.ep & 7]; this.ep = -1; }
    if (fl === F_DOUBLE) {
      // Ан пасан се записва само ако наистина има вражеска пешка, която може да вземе
      const ep = (f + to) >> 1, foe = P | (us ^ 1) << 3;
      if ((!((to + 1) & 0x88) && b[to + 1] === foe) || (!((to - 1) & 0x88) && b[to - 1] === foe)) { this.ep = ep; l ^= ZEL[ep & 7]; h ^= ZEH[ep & 7]; }
    }
    this.half = cap || (p & 7) === P ? 0 : this.half + 1;
    if (us) this.full++;
    this.side = us ^ 1; l ^= ZSL; h ^= ZSH; this.hl = l; this.hh = h;
    if (this.kings[us] >= 0 && this.attacked(this.kings[us], us ^ 1)) { this.unmake(); return false; }
    return true;
  }

  unmake() {
    const b = this.b, S = this.stack;
    this.hh = S.pop(); this.hl = S.pop(); this.half = S.pop(); this.ep = S.pop(); this.castle = S.pop();
    const cap = S.pop(), m = S.pop();
    this.hist.length -= 2;
    const us = this.side ^= 1; if (us) this.full--;
    const f = m & 127, to = (m >> 7) & 127, fl = (m >> 14) & 3, pr = (m >> 16) & 7;
    const p = pr ? P | us << 3 : b[to];
    b[to] = 0; b[f] = p;
    if (cap) b[fl === F_EP ? to + (us ? 16 : -16) : to] = cap;
    if ((p & 7) === K) {
      this.kings[us] = f;
      if (fl === F_CASTLE) { const rf = to > f ? to + 1 : to - 2, rt = to > f ? to - 1 : to + 1; b[rf] = b[rt]; b[rt] = 0; }
    }
  }

  makeNull() {
    this.stack.push(this.ep, this.hl, this.hh); this.hist.push(this.hl, this.hh);
    if (this.ep >= 0) { this.hl ^= ZEL[this.ep & 7]; this.hh ^= ZEH[this.ep & 7]; this.ep = -1; }
    this.side ^= 1; this.hl ^= ZSL; this.hh ^= ZSH;
  }
  unmakeNull() { const S = this.stack; this.hh = S.pop(); this.hl = S.pop(); this.ep = S.pop(); this.hist.length -= 2; this.side ^= 1; }

  legal(from = -1) {
    const out = [];
    for (const m of this.gen()) if ((from < 0 || (m & 127) === from) && this.make(m)) { this.unmake(); out.push(m); }
    return out;
  }
  hasLegal() { for (const m of this.gen()) if (this.make(m)) { this.unmake(); return true; } return false; }

  find(u) { return this.legal().find(m => uci(m) === u) || this.legal().find(m => uci(m) === u + 'q') || 0; }

  captured(m) { return mFlag(m) === F_EP ? P | (this.side ^ 1) << 3 : this.b[mTo(m)]; }
  isEp(m) { return mFlag(m) === F_EP; }
  isCastle(m) { return mFlag(m) === F_CASTLE; }

  repetitions() {
    let n = 1; const H = this.hist;
    for (let i = H.length - 4, k = 2; i >= 0 && k <= this.half; i -= 4, k += 2) if (H[i] === this.hl && H[i + 1] === this.hh) n++;
    return n;
  }

  insufficient() {
    let minor = 0, bis = [];
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const t = this.b[s] & 7; if (!t || t === K) continue;
      if (t === P || t === R || t === Q) return false;
      minor++; if (t === B) bis.push(isDark(s));
    }
    return minor <= 1 || (bis.length === minor && bis.every(x => x === bis[0]));
  }

  // null | {type:'mate'|'stalemate'|'fifty'|'repetition'|'material', winner}
  result() {
    if (!this.hasLegal()) return this.inCheck() ? { type: 'mate', winner: this.side ^ 1 } : { type: 'stalemate', winner: -1 };
    if (this.insufficient()) return { type: 'material', winner: -1 };
    if (this.half >= 100) return { type: 'fifty', winner: -1 };
    if (this.repetitions() >= 3) return { type: 'repetition', winner: -1 };
    return null;
  }

  san(m) {
    if (this.isCastle(m)) { const s = mTo(m) > mFrom(m) ? 'O-O' : 'O-O-O'; return s + this.suffix(m); }
    const f = mFrom(m), t = mTo(m), p = this.b[f] & 7, cap = this.captured(m);
    let s = '';
    if (p === P) { if (cap) s += nm(f)[0]; }
    else {
      s = LET[p];
      const same = this.legal().filter(x => mTo(x) === t && mFrom(x) !== f && (this.b[mFrom(x)] & 7) === p);
      if (same.length) {
        if (same.every(x => (mFrom(x) & 7) !== (f & 7))) s += nm(f)[0];
        else if (same.every(x => mFrom(x) >> 4 !== f >> 4)) s += nm(f)[1];
        else s += nm(f);
      }
    }
    if (cap) s += 'x'; s += nm(t);
    if (mPromo(m)) s += '=' + LET[mPromo(m)];
    return s + this.suffix(m);
  }
  suffix(m) {
    if (!this.make(m)) return '';
    const c = this.inCheck(), r = c ? (this.hasLegal() ? '+' : '#') : ''; this.unmake(); return r;
  }

  // Статична оценка на размяната върху квадрат: колко печели страната на ход
  see(m) {
    const f = mFrom(m), to = mTo(m), b = this.b, save = [];
    const gain = []; let side = this.side, d = 0, from = f;
    const cap = this.captured(m);
    let cur = mPromo(m) ? VAL[mPromo(m)] : VAL[b[f] & 7];
    gain[0] = (cap ? VAL[cap & 7] : 0) + (mPromo(m) ? VAL[mPromo(m)] - 100 : 0);
    const put = (s, v) => { save.push(s, b[s]); b[s] = v; };
    if (mFlag(m) === F_EP) put(to + (side ? 16 : -16), 0);
    put(to, b[f]);
    while (true) {
      put(from, 0); side ^= 1; d++;
      gain[d] = cur - gain[d - 1];
      const at = this.attackers(to, side); if (!at.length) break;
      let best = -1, bv = 1e9; for (const a of at) { const v = VAL[b[a] & 7]; if (v < bv) { bv = v; best = a; } }
      if (bv === VAL[K] && this.attackers(to, side ^ 1).some(a => a !== from)) break;
      from = best; cur = bv;
    }
    while (--d) gain[d - 1] = -Math.max(-gain[d - 1], gain[d]);
    for (let i = save.length - 2; i >= 0; i -= 2) b[save[i]] = save[i + 1];
    return gain[0];
  }

  eval() {
    const b = this.b; let mg = 0, eg = 0, ph = 0, nw = 0, nb = 0, bw = 0, bb = 0, mw = 0, mbk = 0, pc = 0;
    const pf = Position._pf; pf.fill(0);
    const pr = Position._pr; for (let i = 0; i < 8; i++) { pr[i] = 9; pr[i + 8] = -1; }
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s]; if ((p & 7) !== P) continue;
      const c = p >> 3, f = s & 7, r = s >> 4; pc++;
      pf[c * 8 + f]++;
      if (c) { if (r > pr[f + 8]) pr[f + 8] = r; } else if (r < pr[f]) pr[f] = r;
    }
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s]; if (!p) continue;
      const t = p & 7, c = p >> 3, i = p << 7 | s, sg = c ? -1 : 1, f = s & 7, r = s >> 4;
      let m = PMG[i], e = PEG[i]; ph += PHASE[t];
      if (t === P) {
        if (pf[c * 8 + f] > 1) { m -= 8; e -= 14; }
        const l = f ? pf[c * 8 + f - 1] : 0, rr = f < 7 ? pf[c * 8 + f + 1] : 0;
        if (!l && !rr) { m -= 10; e -= 12; }
        // проходна пешка
        let ok = true;
        for (let g = f ? f - 1 : 0; g <= (f < 7 ? f + 1 : 7) && ok; g++) {
          if (c === 0) { if (pf[8 + g] && pr[8 + g] > r) ok = false; } else if (pf[g] && pr[g] < r) ok = false;
        }
        if (ok) { const q = PASSED[c ? 7 - r : r]; m += q >> 1; e += q; }
      } else if (t === K) {
        // щит от пешки
        const df = c ? -16 : 16; let sh = 0;
        for (let d = -1; d <= 1; d++) { const x = s + df + d; if (!(x & 0x88)) { if (b[x] === (P | c << 3)) sh += 10; else { const y = x + df; if (!(y & 0x88) && b[y] === (P | c << 3)) sh += 5; } if (!pf[c * 8 + (x & 7)]) sh -= 8; } }
        m += sh;
      } else {
        if (c) mbk += VAL[t]; else mw += VAL[t];
        if (t === B) { if (c) bb++; else bw++; }
        if (t === N) { if (c) nb++; else nw++; }
        let mob = 0;
        if (t === N) { for (let k = 0; k < 8; k++) { const x = s + KN[k]; if (!(x & 0x88) && (!b[x] || b[x] >> 3 !== c)) mob++; } m += (mob - 4) * 4; e += (mob - 4) * 4; }
        else {
          const D = t === B ? DIAG : t === R ? ORTH : ALL8;
          for (let k = 0; k < D.length; k++) { let x = s + D[k]; while (!(x & 0x88)) { mob++; if (b[x]) break; x += D[k]; } }
          if (t === B) { m += (mob - 6) * 4; e += (mob - 6) * 4; }
          else if (t === R) { m += (mob - 7) * 2; e += (mob - 7) * 4; if (!pf[c * 8 + f]) m += pf[(c ^ 1) * 8 + f] ? 10 : 22; }
          else { m += (mob - 13); e += (mob - 13) * 2; }
        }
      }
      mg += sg * m; eg += sg * e;
    }
    if (bw > 1) { mg += 28; eg += 42; } if (bb > 1) { mg -= 28; eg -= 42; }
    if (ph > 24) ph = 24;
    // Гони самотния цар към ъгъла в печеливш ендшпил
    const diff = mw - mbk;
    if (this.kings[0] >= 0 && this.kings[1] >= 0 && pc <= 1 && (Math.abs(diff) >= 450) && Math.min(mw, mbk) < 400) {
      const w = diff > 0 ? 0 : 1, k = this.kings[w ^ 1], o = this.kings[w];
      const cd = Math.max(3 - (k & 7), (k & 7) - 4) + Math.max(3 - (k >> 4), (k >> 4) - 4);
      const kd = Math.abs((k & 7) - (o & 7)) + Math.abs((k >> 4) - (o >> 4));
      const x = cd * 14 + (14 - kd) * 6; eg += w ? -x : x;
    }
    let s = (mg * ph + eg * (24 - ph)) / 24 | 0;
    // без пешки и с малко предимство е трудно да се спечели
    if (!pc && Math.abs(diff) < 400) s = s >> 2;
    return (this.side ? -s : s) + 10;
  }
}
Position._pf = new Uint8Array(16); Position._pr = new Int8Array(16);

// ================= Търсене =================
const TTB = 18, TTN = 1 << TTB;
export class Engine {
  constructor() {
    this.kl = new Int32Array(TTN); this.kh = new Int32Array(TTN); this.tm = new Int32Array(TTN);
    this.ts = new Int16Array(TTN); this.td = new Int8Array(TTN); this.tf = new Uint8Array(TTN);
    this.histo = new Int32Array(16 * 128); this.killers = new Int32Array(256);
    this.nodes = 0; this.stop = false; this.deadline = Infinity;
  }
  clear() { this.kl.fill(0); this.kh.fill(0); this.tm.fill(0); this.tf.fill(0); this.histo.fill(0); this.killers.fill(0); }

  tick() { if ((++this.nodes & 1023) === 0 && Date.now() > this.deadline) this.stop = true; }

  score(p, moves, tt, ply) {
    const b = p.b, sc = new Int32Array(moves.length), k1 = this.killers[ply * 2], k2 = this.killers[ply * 2 + 1];
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      if (m === tt) { sc[i] = 1 << 28; continue; }
      const c = p.captured(m), pr = mPromo(m);
      if (c || pr) sc[i] = (1 << 24) + (c ? VAL[c & 7] * 16 - VAL[b[m & 127] & 7] : 0) + (pr ? VAL[pr] * 8 : 0);
      else if (m === k1) sc[i] = 1 << 22; else if (m === k2) sc[i] = (1 << 22) - 1;
      else sc[i] = this.histo[b[m & 127] << 7 | (m >> 7) & 127];
    }
    return sc;
  }
  pick(mv, sc, i) {
    let bi = i; for (let j = i + 1; j < mv.length; j++) if (sc[j] > sc[bi]) bi = j;
    if (bi !== i) { const m = mv[i]; mv[i] = mv[bi]; mv[bi] = m; const s = sc[i]; sc[i] = sc[bi]; sc[bi] = s; }
    return mv[i];
  }

  quiesce(p, a, be, ply) {
    this.tick(); if (this.stop) return 0;
    const chk = p.inCheck(); let best = -MATE;
    if (!chk) { const e = p.eval(); if (e >= be) return e; best = e; if (e > a) a = e; }
    if (ply > 60) return best === -MATE ? p.eval() : best;
    const mv = p.gen(!chk), sc = this.score(p, mv, 0, ply); let legal = 0;
    for (let i = 0; i < mv.length; i++) {
      const m = this.pick(mv, sc, i);
      if (!chk) {
        const c = p.captured(m);
        if (best + (c ? VAL[c & 7] : 0) + (mPromo(m) ? 850 : 0) + 180 < a) continue;
        if (c && VAL[c & 7] < VAL[p.b[m & 127] & 7] && p.see(m) < 0) continue;
      }
      if (!p.make(m)) continue; legal++;
      const s = -this.quiesce(p, -be, -a, ply + 1); p.unmake();
      if (this.stop) return 0;
      if (s > best) { best = s; if (s > a) { a = s; if (s >= be) break; } }
    }
    if (chk && !legal) return -MATE + ply;
    return best;
  }

  search(p, d, a, be, ply, nul = true) {
    if (this.stop) return 0;
    if (ply && (p.half >= 100 || p.repetitions() >= 2)) return 0;
    const chk = p.inCheck(); if (chk) d++;
    if (d <= 0) return this.quiesce(p, a, be, ply);
    this.tick(); if (this.stop) return 0;
    const pv = be - a > 1, i0 = (p.hl ^ p.hh) & (TTN - 1); let tt = 0;
    if (this.tf[i0] && this.kl[i0] === p.hl && this.kh[i0] === p.hh) {
      tt = this.tm[i0];
      if (this.td[i0] >= d && ply && !pv) {
        let s = this.ts[i0]; if (s > MATE - 200) s -= ply; else if (s < -MATE + 200) s += ply;
        const f = this.tf[i0]; if (f === 1 || (f === 2 && s >= be) || (f === 3 && s <= a)) return s;
      }
    }
    let ev = 0;
    if (!chk && !pv && ply) {
      ev = p.eval();
      if (d <= 3 && ev - 110 * d >= be && Math.abs(be) < MATE - 200) return ev;
      if (nul && d >= 3 && ev >= be) {
        let big = false; const us = p.side; for (let s = 0; s < 120 && !big; s++) { if (s & 0x88) { s += 7; continue; } const q = p.b[s]; if (q && q >> 3 === us && (q & 7) > P && (q & 7) < K) big = true; }
        if (big) { p.makeNull(); const s = -this.search(p, d - 3 - (d > 6 ? 1 : 0), -be, -be + 1, ply + 1, false); p.unmakeNull(); if (this.stop) return 0; if (s >= be) return s > MATE - 200 ? be : s; }
      }
    }
    const mv = p.gen(), sc = this.score(p, mv, tt, ply), a0 = a; let best = -MATE, bm = 0, n = 0;
    for (let i = 0; i < mv.length; i++) {
      const m = this.pick(mv, sc, i), quiet = !p.captured(m) && !mPromo(m), pi = p.b[m & 127];
      if (!p.make(m)) continue; n++;
      let s, gives = p.inCheck();
      if (!chk && !pv && !gives && quiet && d <= 2 && n > 6 && ev + 130 * d < a && best > -MATE + 200) { p.unmake(); continue; }
      if (n === 1) s = -this.search(p, d - 1, -be, -a, ply + 1);
      else {
        let r = 0;
        if (d >= 3 && n > 3 && quiet && !chk && !gives) { r = 1 + (n > 10 ? 1 : 0) + (d > 6 ? 1 : 0); if (pv) r--; }
        s = -this.search(p, d - 1 - r, -a - 1, -a, ply + 1);
        if (s > a && (r || pv)) s = -this.search(p, d - 1, -be, -a, ply + 1);
      }
      p.unmake(); if (this.stop) return 0;
      if (s > best) {
        best = s; bm = m;
        if (s > a) { a = s; if (s >= be) { if (quiet && ply < 120) { const k = ply * 2; if (this.killers[k] !== m) { this.killers[k + 1] = this.killers[k]; this.killers[k] = m; } const hi = pi << 7 | (m >> 7) & 127; this.histo[hi] += d * d; if (this.histo[hi] > 1 << 20) for (let j = 0; j < this.histo.length; j++) this.histo[j] >>= 1; } break; } }
      }
    }
    if (!n) return chk ? -MATE + ply : 0;
    let st = best; if (st > MATE - 200) st += ply; else if (st < -MATE + 200) st -= ply;
    this.kl[i0] = p.hl; this.kh[i0] = p.hh; this.tm[i0] = bm; this.ts[i0] = st; this.td[i0] = Math.min(d, 100); this.tf[i0] = best >= be ? 2 : best > a0 ? 1 : 3;
    return best;
  }

  pvLine(p, m, n = 6) {
    const out = [m]; let made = 0;
    if (!p.make(m)) return out; made++;
    while (out.length < n) {
      const i = (p.hl ^ p.hh) & (TTN - 1); if (!this.tf[i] || this.kl[i] !== p.hl || this.kh[i] !== p.hh) break;
      const x = this.tm[i]; if (!x || !p.legal().includes(x) || p.repetitions() > 1) break;
      p.make(x); made++; out.push(x);
    }
    while (made--) p.unmake();
    return out;
  }

  // Най-добър ход с итеративно задълбочаване
  best(p, { depth = 64, time = 1000 } = {}) {
    this.stop = false; this.nodes = 0; this.deadline = Date.now() + time; this.killers.fill(0);
    let root = p.legal(); if (!root.length) return null;
    let res = { move: root[0], score: 0, depth: 0 };
    const t0 = Date.now();
    for (let d = 1; d <= depth; d++) {
      const s = this.search(p, d, -MATE, MATE, 0);
      if (this.stop) break;
      const i = (p.hl ^ p.hh) & (TTN - 1); let m = this.kl[i] === p.hl && this.kh[i] === p.hh ? this.tm[i] : 0;
      if (!m || !root.includes(m)) m = res.move;
      res = { move: m, score: s, depth: d };
      if (Math.abs(s) > MATE - 200 && MATE - Math.abs(s) <= d) break;
      if (Date.now() - t0 > time * 0.55) break;
      if (root.length === 1 && d >= 4) break;
    }
    res.pv = this.pvLine(p, res.move); res.nodes = this.nodes; return res;
  }

  // Точна оценка на всеки възможен ход (за треньора и за по-слабите нива)
  all(p, { depth = 4, time = 1500, window = 0 } = {}) {
    this.stop = false; this.nodes = 0; this.killers.fill(0);
    const root = p.legal(); let list = root.map(m => ({ move: m, score: 0, depth: 0 })); const end = Date.now() + time;
    for (let d = 1; d <= depth; d++) {
      const next = []; let top = -MATE;
      this.deadline = d === 1 ? Infinity : end;
      for (const e of list) {
        p.make(e.move);
        const a = window && top > -MATE ? Math.max(-MATE, top - window) : -MATE;
        let s = -this.search(p, d - 1, -MATE, -a, 1); p.unmake();
        if (this.stop) break;
        if (s > top) top = s; next.push({ move: e.move, score: s, depth: d });
      }
      if (this.stop) break;
      next.sort((x, y) => y.score - x.score); list = next;
      if (list[0].score > MATE - 200 && MATE - list[0].score <= d) break;
    }
    for (const e of list) e.pv = this.pvLine(p, e.move);
    return list;
  }
}
