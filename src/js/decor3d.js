// Рози, листенца и светлинна среда за 3D сцената.
import * as THREE from 'three';
const TAU = Math.PI * 2;

export function buildEnv(renderer, T) {
  const s = new THREE.Scene(), E = T.env, geos = [];
  // Средата се приглушава към неутрално, за да остане порцеланът бял
  const col = (c, k) => { const q = new THREE.Color(c), l = q.r * .3 + q.g * .59 + q.b * .11; return q.lerp(new THREE.Color(l, l, l), .62).multiplyScalar(k); };
  s.background = col(E.sky, .8);
  const box = (c, k, x, y, z, w, h) => { const g = new THREE.PlaneGeometry(w, h); geos.push(g); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col(c, k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(E.key, E.keyK, -6, 6, 4, 4, 5); box(E.soft, 3, 7, 3.5, 2, 2.5, 8); box(E.soft, 3.6, 0, 9, 0, 6, 3); box(E.rim, 6, 1, 2.2, -8, 11, 2); box(E.floor, 1, 0, -5, 0, 30, 30); box(E.soft, 1.6, 0, 5, 9, 9, 3);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .035).texture; g.dispose(); geos.forEach(x => x.dispose()); return t;
}

// Едно листенце: огъната купичка с навит връх
function petalGeo(w, l, cup, curl, nu = 8, nv = 7) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = p.getY(i) + .5, wd = w * Math.sin(Math.PI * Math.min(1, .16 + v * .80)) ** .7 * (v > .97 ? .8 : 1), x = u * wd;
    const notch = -.07 * Math.exp(-u * u * 9) * v ** 6, a = cup * v, y = l * (Math.sin(a) / Math.max(cup, .01)) + notch * l, z = -l * (1 - Math.cos(a)) / Math.max(cup, .01) + curl * Math.max(0, v - .72) ** 2 * 9 * l - (1 - u * u) * wd * .35;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals(); return g;
}

const mergeInto = (list) => { // [geo, matrix, color, colorTip]
  const P = [], N = [], C = [], I = []; const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), c = new THREE.Color();
  for (const [g, m, c0, c1] of list) {
    const b = P.length / 3; nm.getNormalMatrix(m); const p = g.attributes.position, q = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); n.fromBufferAttribute(q, i).applyMatrix3(nm).normalize(); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); c.copy(c0).lerp(c1, uv ? uv.getY(i) ** 1.3 : 0); C.push(c.r, c.g, c.b); }
    for (let i = 0; i < g.index.count; i++) I.push(b + g.index.getX(i));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
};

// Цяла роза с радиус около 0.5
export function roseGeometry(T, leaves) {
  const deep = new THREE.Color(T.roseDeep), tip = new THREE.Color(T.rose).lerp(new THREE.Color('#fff'), .22), L = [], M = new THREE.Matrix4(), E = new THREE.Euler();
  const rings = [[3, .10, .27, 1.42, -.03, .015, .13], [4, .15, .33, 1.22, .00, .03, .10], [5, .20, .37, .98, .03, .05, .07], [6, .245, .41, .70, .06, .075, .035], [7, .27, .44, .40, .09, .10, .0]];
  let k = 0;
  for (const [n, w, l, tilt, curl, r, y] of rings) for (let i = 0; i < n; i++) {
    const a = i / n * TAU + k * .7 + Math.sin(i * 7 + k) * .08, g = petalGeo(w, l, .62, curl);
    E.set(-(Math.PI / 2 - tilt) * .92 + .12, 0, 0); const R = new THREE.Matrix4().makeRotationFromEuler(E); M.makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, y, r)).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeRotationX(0)).multiply(R);
    L.push([g, M.clone(), deep, tip.clone().lerp(deep, Math.max(0, .35 - k * .1))]); if (i === n - 1) k++;
  }
  if (leaves) { const c0 = new THREE.Color(T.leaf).multiplyScalar(.75), c1 = new THREE.Color(T.leaf).lerp(new THREE.Color('#fff'), .12); for (const a of [.6, 2.5, 4.4]) { const g = petalGeo(.13, .46, .5, -.02, 6, 6); M.makeRotationY(a).multiply(new THREE.Matrix4().makeTranslation(0, .03, .2)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2 - .12)); L.push([g, M.clone(), c0, c1]); } }
  return mergeInto(L);
}
export function buildRose(T, { leaves = false } = {}) {
  const m = new THREE.Mesh(roseGeometry(T, leaves), new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .55, sheen: .6, sheenRoughness: .5, sheenColor: new THREE.Color(T.rose) })); m.castShadow = m.receiveShadow = true; return m;
}
export const singlePetal = () => petalGeo(.085, .19, .9, .05, 5, 5);
