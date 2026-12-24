// 3D фигурите: „пешката е пъпка, царицата е цъфналата роза“.
// Телата са точени профили, главите на коня и офицера идват от tools/sculpt.py.
import * as THREE from 'three';
import MESH from '../data/meshes.json';

const TAU = Math.PI * 2;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Catmull-Rom през точките [r, y]
function smooth(pts, per = 4) {
  if (pts.length < 3) return pts;
  const o = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i - 1] || pts[i], b = pts[i], c = pts[i + 1], d = pts[i + 2] || c;
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
    }
  }
  o.push(pts[pts.length - 1]);
  return o;
}

class Builder {
  constructor() { this.p = []; this.n = []; this.g = []; this.a = []; this.i = []; }
  // Повърхност fn(u,v) → [x,y,z]
  surf(fn, nu, nv, { gold = 0, ao = null, flip = false } = {}) {
    const base = this.p.length / 3, e = 1e-4;
    for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) {
      const U = u / nu, V = v / nv, p = fn(U, V);
      const V1 = Math.min(1, V + e), V0 = Math.max(0, V - e), a = fn(U + e, V), b = fn(U - e, V), c = fn(U, V1), d = fn(U, V0);
      const du = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dv = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
      let n = [dv[1] * du[2] - dv[2] * du[1], dv[2] * du[0] - dv[0] * du[2], dv[0] * du[1] - dv[1] * du[0]];
      let l = Math.hypot(...n); if (l < 1e-12) { n = [0, p[1] > .1 ? 1 : -1, 0]; l = 1; }
      const s = flip ? -1 : 1;
      this.p.push(...p); this.n.push(s * n[0] / l, s * n[1] / l, s * n[2] / l); this.g.push(gold); this.a.push(ao ? ao(U, V, p) : 1);
    }
    for (let v = 0; v < nv; v++) for (let u = 0; u < nu; u++) {
      const a = base + v * (nu + 1) + u, b = a + 1, c = a + nu + 1, d = c + 1;
      if (flip) this.i.push(a, b, c, b, d, c); else this.i.push(a, c, b, b, c, d);
    }
    return this;
  }
  // Точено тяло; mod(φ, y, r) може да вълнообразува радиуса
  lathe(pts, { seg = 36, gold = 0, mod = null, ao = null, raw = false } = {}) {
    const q = raw ? pts : smooth(pts), n = q.length - 1;
    const at = v => { const x = Math.min(n - 1e-6, Math.max(0, v * n)), i = Math.floor(x), t = x - i; return [q[i][0] + (q[i + 1][0] - q[i][0]) * t, q[i][1] + (q[i + 1][1] - q[i][1]) * t]; };
    return this.surf((u, v) => { let [r, y] = at(v); const f = u * TAU; if (mod) [r, y] = mod(f, y, r, v); return [Math.cos(f) * r, y, Math.sin(f) * r]; }, seg, n, { gold, ao });
  }
  ring(r, y, t, { gold = 1, seg = 36, k = 1 } = {}) {
    return this.surf((u, v) => { const f = u * TAU, g = -v * TAU; const R = r + Math.cos(g) * t; return [Math.cos(f) * R, y + Math.sin(g) * t * k, Math.sin(f) * R]; }, seg, 7, { gold });
  }
  ball(r, y, { gold = 0, sx = 1, sy = 1, seg = 22, x = 0, z = 0 } = {}) {
    return this.surf((u, v) => { const f = u * TAU, g = (v - .5) * Math.PI; return [x + Math.cos(f) * Math.cos(g) * r * sx, y + Math.sin(g) * r * sy, z + Math.sin(f) * Math.cos(g) * r * sx]; }, seg, 14, { gold });
  }
  raw(m, gold = 0) {
    const bin = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
    const p = new Int16Array(bin(m.p)), n = new Int8Array(bin(m.nr)), a = new Uint8Array(bin(m.ao)), ix = new Uint16Array(bin(m.i)), base = this.p.length / 3;
    for (let k = 0; k < p.length; k++) { this.p.push(p[k] / 16000); this.n.push(n[k] / 127); }
    for (let k = 0; k < m.n; k++) { this.g.push(gold); this.a.push(a[k] / 255); }
    for (const k of ix) this.i.push(base + k);
    return this;
  }
  // Изпъкнала плоча от контур (за кръста на царя)
  slab(outline, z, bev, gold = 1) {
    const c = [0, 0]; outline.forEach(p => { c[0] += p[0] / outline.length; c[1] += p[1] / outline.length; });
    const add = (p, n) => { this.p.push(...p); this.n.push(...n); this.g.push(gold); this.a.push(1); return this.p.length / 3 - 1; };
    const n = outline.length, inn = outline.map((p, i) => { const a = outline[(i + n - 1) % n], b = outline[(i + 1) % n]; const e1 = [p[0] - a[0], p[1] - a[1]], e2 = [b[0] - p[0], b[1] - p[1]]; const l1 = Math.hypot(...e1), l2 = Math.hypot(...e2); let nx = -(e1[1] / l1 + e2[1] / l2), ny = e1[0] / l1 + e2[0] / l2; const l = Math.hypot(nx, ny) || 1; const k = 2 / (l * l); return [p[0] + nx * bev * k, p[1] + ny * bev * k]; });
    for (const s of [1, -1]) {
      const cc = add([c[0], c[1], s * z], [0, 0, s]);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = inn[i], b = inn[j], A = outline[i], B = outline[j];
        const v1 = add([a[0], a[1], s * z], [0, 0, s]), v2 = add([b[0], b[1], s * z], [0, 0, s]);
        this.i.push(...(s > 0 ? [cc, v1, v2] : [cc, v2, v1]));
        const ex = B[0] - A[0], ey = B[1] - A[1], l = Math.hypot(ex, ey), nx = ey / l * .75, ny = -ex / l * .75, nn = [nx, ny, s * .66];
        const w1 = add([a[0], a[1], s * z], nn), w2 = add([b[0], b[1], s * z], nn), w3 = add([A[0], A[1], s * (z - bev)], nn), w4 = add([B[0], B[1], s * (z - bev)], nn);
        this.i.push(...(s > 0 ? [w1, w3, w2, w2, w3, w4] : [w1, w2, w3, w2, w4, w3]));
        if (s > 0) { const m = [ey / l, -ex / l, 0]; const q1 = add([A[0], A[1], z - bev], m), q2 = add([B[0], B[1], z - bev], m), q3 = add([A[0], A[1], bev - z], m), q4 = add([B[0], B[1], bev - z], m); this.i.push(q1, q3, q2, q2, q3, q4); }
      }
    }
    return this;
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    const d = new Float32Array(this.g.length * 2); this.g.forEach((v, i) => { d[i * 2] = v; d[i * 2 + 1] = this.a[i]; });
    g.setAttribute('aux', new THREE.BufferAttribute(d, 2));
    g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}

// Халките: метални при фигурите рози, от същото дърво при „Стаунтън“
let TRIM = 1;
// Обща основа: широка стъпка, златен кант, „възглавничка“, извита талия
function foot(b, R, h) {
  const ao = (u, v, p) => .55 + .45 * ss(0, .09, p[1]);
  b.lathe([[0, 0], [R - .012, 0], [R, .012]], { raw: true, ao });
  b.lathe([[R, .012], [R + .004, .035], [R - .004, .062]], { ao });
  b.ring(R - .010, .072, .0165, { gold: TRIM });
  b.lathe([[R - .016, .082], [R - .022, .105], [R - .055, .138], [R - .1, .158]], { ao: () => .95 });
  b.lathe([[R - .1, .158], [R - .115, .164], [R - .122, .175 + h]], { ao: () => .8 });
}

function pawn() {
  const b = new Builder(); foot(b, .29, 0);
  b.lathe([[.168, .175], [.148, .215], [.112, .29], [.092, .37], [.092, .43], [.108, .468]], { ao: (u, v) => .82 + .18 * Math.sin(Math.min(1, v * 1.6) * Math.PI / 2) });
  b.ring(.128, .474, .016, { gold: TRIM });
  b.lathe([[.108, .468], [.14, .474], [.15, .487], [.13, .502], [.085, .512]], {});
  // Розова пъпка: стегнати листенца, усукани нагоре
  const bud = (f, y, r, v) => { const t = Math.max(0, (y - .5) / .3), w = Math.abs(Math.sin(1.5 * (f + t * 2.1))) ** .5; const k = ss(.12, .45, t) * (1 - ss(.97, 1.05, t) * .5); return [r * (1 - .085 * k * (1 - w) * 1.6 + .02 * k), y]; };
  b.lathe([[.07, .508], [.118, .54], [.146, .59], [.146, .648], [.122, .706], [.082, .752], [.038, .785], [0, .796]], { seg: 45, mod: bud, ao: (u, v) => .72 + .28 * ss(0, .3, v) });
  return b.done();
}

// „Стаунтън“: гладка глава-топка, корона със зъбци и цепка на офицера, както на турнирите
function pawnS() {
  const b = new Builder(); foot(b, .29, 0); const ao = (u, v) => .8 + .2 * Math.sin(Math.min(1, v * 1.6) * Math.PI / 2);
  b.lathe([[.168, .175], [.146, .215], [.108, .29], [.084, .37], [.078, .43], [.09, .478]], { ao });
  b.lathe([[.09, .478], [.15, .486], [.166, .5], [.15, .515], [.1, .528]], { ao: () => .92 });
  b.ball(.152, .655, { seg: 34 }); return b.done();
}
function queenS() {
  const b = new Builder(); foot(b, .345, .005); const ao = (u, v) => .8 + .2 * Math.sin(Math.min(1, v * 1.6) * Math.PI / 2);
  b.lathe([[.223, .18], [.196, .225], [.146, .33], [.108, .47], [.092, .62], [.096, .73], [.12, .80]], { ao });
  b.ring(.150, .786, .018, { gold: TRIM }); b.ring(.126, .845, .014, { gold: TRIM });
  b.lathe([[.12, .80], [.166, .79], [.18, .806], [.158, .824], [.12, .834], [.112, .85], [.118, .87]], {});
  // Корона: разширена чаша с осем зъбеца
  const cut = (f, y, r) => { const t = ss(1.0, 1.115, y), w = Math.abs(Math.cos(4 * f)) ** .7; return [r * (1 - .035 * t * (1 - w)), y - .062 * ss(1.06, 1.12, y) * (1 - w)]; };
  b.lathe([[.118, .87], [.132, .93], [.166, 1.01], [.206, 1.08], [.232, 1.122], [.226, 1.134], [.204, 1.122], [.18, 1.085]], { seg: 96, mod: cut, ao: (u, v) => v > .8 ? .72 : .84 + .16 * v });
  b.lathe([[.19, 1.075], [.165, 1.125], [.115, 1.165], [.055, 1.184], [0, 1.188]], { ao: (u, v) => .62 + .38 * v });
  b.ball(.058, 1.222, { gold: 1 }); return b.done();
}

function rook() {
  const b = new Builder(); foot(b, .325, 0);
  b.lathe([[.203, .175], [.188, .215], [.17, .30], [.162, .40], [.166, .50], [.186, .56]], { ao: (u, v) => .82 + .18 * Math.sin(Math.min(1, v * 1.6) * Math.PI / 2) });
  b.ring(.204, .570, .018, { gold: TRIM });
  b.lathe([[.186, .56], [.215, .568], [.226, .582], [.226, .60]], {});
  b.lathe([[.226, .60], [.232, .612], [.236, .66], [.24, .70]], {});
  const Ro = .24, Ri = .158, y0 = .70, y1 = .815, n = 6, gap = .2;
  // Зъбци
  b.lathe([[Ro, y0], [Ri, y0]], { raw: true, ao: () => .7 });
  for (let k = 0; k < n; k++) {
    const a0 = (k + gap / 2) / n * TAU, a1 = (k + 1 - gap / 2) / n * TAU, A = u => a0 + (a1 - a0) * u, P = (r, f, y) => [Math.cos(f) * r, y, Math.sin(f) * r], bv = .012;
    const top = (r0, r1) => b.surf((u, v) => P(r0 + (r1 - r0) * v, A(u), y1), 8, 1);
    b.surf((u, v) => P(Ro, A(u), y0 + (y1 - bv - y0) * v), 8, 1);
    b.surf((u, v) => P(Ro - bv * v, A(u), y1 - bv + bv * v), 8, 1);
    top(Ro - bv, Ri + bv);
    b.surf((u, v) => P(Ri + bv - bv * v, A(u), y1 - bv * v), 8, 1);
    b.surf((u, v) => P(Ri, A(u), y1 - bv - (y1 - bv - .655) * v), 8, 1, { ao: (u, v) => 1 - .55 * v });
    for (const [f, fl] of [[a0, false], [a1, true]]) b.surf((u, v) => P(Ro + (Ri - Ro) * u, f, y0 + (y1 - bv - y0) * v), 1, 1, { flip: !fl, ao: (u, v) => .65 + .35 * v });
  }
  b.lathe([[Ri, y0], [Ri, .655]], { raw: true, ao: () => .55 });
  b.lathe([[Ri, .655], [0, .655]], { raw: true, gold: TRIM, ao: (u, v) => .5 + .4 * v });
  return b.done();
}

function knight() {
  const b = new Builder(); foot(b, .325, 0);
  b.lathe([[.203, .175], [.214, .19], [.21, .212], [.18, .222], [0, .226]], {});
  b.ring(.208, .194, .016, { gold: TRIM });
  b.raw(MESH.knight);
  return b.done();
}

function bishop() {
  const b = new Builder(); foot(b, .315, 0);
  b.lathe([[.193, .175], [.17, .215], [.128, .30], [.098, .41], [.088, .52], [.096, .585], [.116, .615]], { ao: (u, v) => .82 + .18 * Math.sin(Math.min(1, v * 1.6) * Math.PI / 2) });
  b.ring(.142, .616, .017, { gold: TRIM });
  b.lathe([[.116, .615], [.158, .622], [.17, .636], [.15, .652], [.1, .662], [.08, .675]], {});
  b.raw(MESH.bishop);
  b.ball(.040, 1.118, { gold: 1 });
  return b.done();
}

function queen() {
  const b = new Builder(); foot(b, .345, .005);
  b.lathe([[.223, .18], [.196, .225], [.148, .33], [.112, .47], [.096, .62], [.098, .73], [.12, .80]], { ao: (u, v) => .82 + .18 * Math.sin(Math.min(1, v * 1.6) * Math.PI / 2) });
  b.ring(.150, .786, .018, { gold: TRIM }); b.ring(.126, .845, .014, { gold: TRIM });
  b.lathe([[.12, .80], [.166, .79], [.18, .806], [.158, .824], [.12, .834], [.112, .85], [.12, .87]], {});
  // Корона: три венеца листенца на разцъфнала роза
  const layer = (n, ph, pts, lift, flare, cusp) => b.lathe(pts, {
    seg: n * 10,
    mod: (f, y, r, v) => { const w = Math.abs(Math.cos(n / 2 * (f + ph))), c = w ** .62, k = Math.max(0, Math.sin(v * Math.PI)) ** .8, edge = Math.exp(-(((v - .52) / .2) ** 2)); return [r * (1 - cusp * k * (1 - c)) + flare * edge * w, y + lift * edge * (c - .55)]; },
    ao: (u, v) => { const w = Math.abs(Math.cos(n / 2 * (u * TAU + ph))); return (v < .5 ? .72 + .28 * ss(0, .4, v) : 1 - .55 * ss(.55, .98, v)) * (.8 + .2 * w ** .4); }
  });
  layer(7, 0, [[.115, .865], [.158, .90], [.198, .962], [.226, 1.03], [.246, 1.075], [.243, 1.094], [.222, 1.086], [.196, 1.04], [.172, .985], [.14, .955]], .055, .022, .17);
  layer(5, .5, [[.13, .95], [.158, 1.0], [.176, 1.06], [.186, 1.112], [.18, 1.128], [.164, 1.12], [.145, 1.07], [.128, 1.02], [.1, .995]], .045, .008, .15);
  layer(3, .2, [[.1, .99], [.118, 1.04], [.125, 1.095], [.124, 1.145], [.115, 1.156], [.102, 1.146], [.09, 1.10], [.078, 1.06], [.05, 1.04]], .035, .004, .14);
  b.lathe([[.1, 1.03], [0, 1.05]], { raw: true, ao: () => .5 });
  b.ball(.056, 1.112, { gold: 1 });
  return b.done();
}

function king() {
  const b = new Builder(); foot(b, .355, .01);
  b.lathe([[.233, .185], [.208, .235], [.162, .35], [.128, .50], [.112, .67], [.116, .80], [.142, .885]], { ao: (u, v) => .82 + .18 * Math.sin(Math.min(1, v * 1.6) * Math.PI / 2) });
  b.ring(.170, .874, .019, { gold: TRIM }); b.ring(.144, .94, .015, { gold: TRIM });
  b.lathe([[.142, .885], [.186, .878], [.202, .896], [.178, .916], [.138, .928], [.13, .945], [.14, .965]], {});
  // Чашка на короната с плитки ребра
  const rib = (f, y, r) => { const t = ss(.98, 1.1, y) * (1 - ss(1.19, 1.215, y)); return [r * (1 - .035 * t * (1 - Math.abs(Math.cos(4 * f)) ** .6)), y]; };
  b.lathe([[.14, .965], [.158, 1.03], [.186, 1.11], [.204, 1.175], [.206, 1.2]], { seg: 48, mod: rib, ao: (u, v) => .8 + .2 * v });
  b.ring(.2, 1.206, .018, { gold: TRIM });
  b.lathe([[.196, 1.212], [.18, 1.245], [.138, 1.285], [.082, 1.312], [.04, 1.322]], {});
  b.ring(.046, 1.325, .017, { gold: TRIM });
  // Кръст с разширени рамене
  const a = .017, w = .044, c = [], y = 1.448, L = .098, D = .118;
  const arm = (dx, dy, l) => { const px = -dy, py = dx; for (const [s, k] of [[-a, a], [-w, l], [w, l], [a, a]]) c.push([dx * k + px * s, y + dy * k + py * s]); };
  arm(0, -1, D); arm(1, 0, L); arm(0, 1, L); arm(-1, 0, L);
  b.slab(c.filter((p, i) => { const q = c[(i + 1) % c.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; }), .026, .009);
  return b.done();
}

export const HEIGHT = [0, .80, 1.12, 1.16, .82, 1.17, 1.56];
export function buildPieces(set = 'rose') { const w = set === 'staunton'; TRIM = w ? 0 : 1; return [null, w ? pawnS() : pawn(), knight(), bishop(), rook(), w ? queenS() : queen(), king()]; }

// Един материал за цялата фигура: атрибутът aux.x превключва между порцелан и метал, aux.y е засенчване
export function pieceMaterial({ color, rough = .28, coat = .6, coatRough = .12, sheen = 0, sheenColor = '#ffffff', metal = '#d9a65a', metalRough = .22, env = 1, grain = 0, edge = 0 }) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, clearcoat: coat, clearcoatRoughness: coatRough, envMapIntensity: env, side: THREE.FrontSide });
  if (sheen) { m.sheen = sheen; m.sheenColor = new THREE.Color(sheenColor); m.sheenRoughness = .5; }
  m.userData.metal = { value: new THREE.Color(metal) }; m.userData.mr = { value: metalRough }; m.userData.gr = { value: grain }; m.userData.ed = { value: edge };
  m.onBeforeCompile = s => {
    s.uniforms.uMetal = m.userData.metal; s.uniforms.uMR = m.userData.mr; s.uniforms.uGrain = m.userData.gr; s.uniforms.uEdge = m.userData.ed;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aux; varying vec2 vAux; varying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAux = aux; vObj = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAux; varying vec3 vObj; uniform vec3 uMetal; uniform float uMR, uGrain, uEdge;')
      // Ръбът отделя фигурата от поле със същия цвят: по-тъмен при белите, по-светъл при черните
      .replace('#include <opaque_fragment>', 'float ef = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 2.2); outgoingLight *= 1. - max(uEdge, 0.) * ef; outgoingLight += max(-uEdge, 0.) * ef * vec3(1., .93, .84);\n#include <opaque_fragment>')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (uGrain > 0.) { vec3 q = vObj; float w = q.x + q.z * .45 + .05 * sin(q.y * 4.6 + q.z * 5.) + .025 * sin(q.y * 11. + q.x * 9.); float g = .5 + .5 * sin(w * 58.), h = .5 + .5 * sin(w * 21. + 1.7 + sin(q.y * 3.)); diffuseColor.rgb *= 1. + uGrain * (.35 - .75 * g * g * h - .35 * h); }\nfloat gk = step(.5, vAux.x); diffuseColor.rgb = mix(diffuseColor.rgb, uMetal, gk) * mix(vec3(1.), vec3(vAux.y), .75);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, uMR, gk);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 1., gk);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vAux.y; reflectedLight.indirectSpecular *= mix(1., vAux.y, .8);\n#if defined(USE_CLEARCOAT)\nclearcoatSpecularIndirect *= vAux.y * (1. - gk);\n#endif');
  };
  return m;
}
