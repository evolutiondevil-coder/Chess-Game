// 3D сцената: пейзаж, маса, мраморна дъска, фигури, маркери, камера и листенца.
import * as THREE from 'three';
import { buildPieces, pieceMaterial, HEIGHT } from './pieces3d.js';
import { buildEnv, buildRose, roseGeometry, singlePetal } from './decor3d.js';
import { THEMES } from './themes.js';
import { ART } from './art.js';

const BW = 9.3, TAU = Math.PI * 2, TABLE_Y = -.5;
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const out3 = t => 1 - (1 - t) ** 3;
const lerp = (a, b, t) => a + (b - a) * t;
const X = s => (s & 7) - 3.5, Z = s => 3.5 - (s >> 4);

function canvasTex(n, draw) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const MARK = {
  fill: (g, n) => { const a = g.createRadialGradient(n / 2, n / 2, n * .1, n / 2, n / 2, n * .72); a.addColorStop(0, 'rgba(255,255,255,.55)'); a.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = a; g.fillRect(n * .015, n * .015, n * .97, n * .97); },
  glow: (g, n) => { const a = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n * .62); a.addColorStop(0, 'rgba(255,255,255,1)'); a.addColorStop(.45, 'rgba(255,255,255,.8)'); a.addColorStop(1, 'rgba(255,255,255,.12)'); g.fillStyle = a; g.fillRect(0, 0, n, n); },
  halo: (g, n) => { const a = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); a.addColorStop(0, 'rgba(255,255,255,.34)'); a.addColorStop(.84, 'rgba(255,255,255,.34)'); a.addColorStop(.86, 'rgba(255,255,255,1)'); a.addColorStop(.95, 'rgba(255,255,255,1)'); a.addColorStop(.97, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, n, n); },
  frame: (g, n) => { g.strokeStyle = '#fff'; g.lineWidth = n * .055; g.lineCap = 'round'; const a = n * .07, b = n - a, l = n * .2; for (const [x, y, u, v] of [[a, a, 1, 1], [b, a, -1, 1], [b, b, -1, -1], [a, b, 1, -1]]) { g.beginPath(); g.moveTo(x + u * l, y); g.lineTo(x, y); g.lineTo(x, y + v * l); g.stroke(); } },
  shadow: (g, n) => { const a = g.createRadialGradient(n / 2, n / 2, n * .12, n / 2, n / 2, n * .5); a.addColorStop(0, 'rgba(0,0,0,.62)'); a.addColorStop(.55, 'rgba(0,0,0,.36)'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(0, 0, n, n); },
};
const disc = (g, n, r, fill, rim) => { g.shadowColor = 'rgba(30,0,15,.55)'; g.shadowBlur = n * .05; g.beginPath(); g.arc(n / 2, n / 2, n * r, 0, 7); g.fillStyle = fill; g.fill(); g.shadowBlur = 0; g.lineWidth = n * .028; g.strokeStyle = rim; g.stroke(); };
const TARGET = {
  move: (g, n) => disc(g, n, .15, '#fffaf2', 'rgba(70,15,35,.55)'),
  good: (g, n) => { disc(g, n, .2, '#1f9d62', '#ffffff'); g.strokeStyle = '#fff'; g.lineWidth = n * .05; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(n * .41, n * .51); g.lineTo(n * .475, n * .575); g.lineTo(n * .59, n * .43); g.stroke(); },
  bad: (g, n) => { disc(g, n, .17, '#cf2e3f', '#ffffff'); g.strokeStyle = '#fff'; g.lineWidth = n * .045; g.lineCap = 'round'; g.beginPath(); g.moveTo(n * .44, n * .44); g.lineTo(n * .56, n * .56); g.moveTo(n * .56, n * .44); g.lineTo(n * .44, n * .56); g.stroke(); },
  cap: (g, n) => ringMark(g, n, '#fffaf2', 'rgba(70,15,35,.6)'), capgood: (g, n) => ringMark(g, n, '#1f9d62', '#ffffff'), capbad: (g, n) => ringMark(g, n, '#cf2e3f', '#ffffff'),
};
function ringMark(g, n, c, rim) { g.shadowColor = 'rgba(30,0,15,.5)'; g.shadowBlur = n * .04; g.lineWidth = n * .10; g.strokeStyle = rim; g.beginPath(); g.arc(n / 2, n / 2, n * .425, 0, 7); g.stroke(); g.shadowBlur = 0; g.lineWidth = n * .066; g.strokeStyle = c; g.beginPath(); g.arc(n / 2, n / 2, n * .425, 0, 7); g.stroke(); }

export class Scene3D {
  constructor(canvas, theme, { quality = 'high' } = {}) {
    this.cv = canvas; this.themeName = theme; this.quality = quality; this.tweens = new Set(); this.pieces = new Map(); this.marks = []; this.arrows = []; this.roses = [];
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    this.maxPR = Math.min(window.devicePixelRatio || 1, 2); this.pr = this.maxPR;
    this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, .1, 200);
    this.loader = new THREE.TextureLoader();
    this.board = new THREE.Group(); this.s.add(this.board); this.pg = new THREE.Group(); this.board.add(this.pg);
    this.mir = new THREE.Group(); this.mir.scale.y = -1; this.board.add(this.mir);
    this.mg = new THREE.Group(); this.board.add(this.mg); this.dg = new THREE.Group(); this.s.add(this.dg);
    this.flip = false; this.show = true; this.ambient = true; this.dirty = true; this.shadowDirty = true; this.last = 0; this.frames = [];
    this.rect = { x: 0, y: 0, w: 1, h: 1 }; this.mode = 'home'; this.pitch = null; this.az = 0; this.view = null; this.orbit = false; this.zoom = { k: 1, x: 0, y: 0 }; this.crop = false;
    this.tex = {}; for (const k in MARK) this.tex[k] = canvasTex(128, MARK[k]); for (const k in TARGET) this.tex['t' + k] = canvasTex(160, TARGET[k]);
    this.plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.uRefl = { value: this.rt.texture }; this.uRes = { value: new THREE.Vector2(1, 1) }; this.uK = { value: 1 };
    this.build(); this.resize();
    const loop = t => { this.raf = requestAnimationFrame(loop); this.tick(t); }; this.raf = requestAnimationFrame(loop);
    document.addEventListener('visibilitychange', () => { this.last = 0; this.dirty = true; });
  }
  get T() { return THEMES[this.themeName]; }
  img(url, srgb = true) { const t = this.loader.load(url, () => { this.dirty = true; }); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

  build() {
    const T = this.T, s = this.s, A = ART[this.themeName]; this.r.toneMappingExposure = T.exposure;
    // Основата на царя заема около 3/4 от полето, както е по правилата на турнирите
    if (this.set !== (T.set || 'rose')) { this.set = T.set || 'rose'; (this.geo || []).forEach(g => g?.dispose()); this.geo = buildPieces(this.set).map(g => g && g.scale(1.1, 1.03, 1.1)); for (const p of this.pieces.values()) p.mesh.geometry = p.mir.geometry = this.geo[p.t]; }
    s.environment?.dispose?.(); s.environment = buildEnv(this.r, T); s.environmentIntensity = T.envK;
    if (!this.sun) {
      const L = this.sun = new THREE.DirectionalLight('#fff', 1); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); Object.assign(L.shadow.camera, { left: -8.2, right: 8.2, top: 8, bottom: -8, near: 1, far: 26 }); L.shadow.normalBias = .025; L.shadow.bias = -.0004; L.shadow.radius = 3.2; s.add(L, L.target);
      // Пейзажът е извит екран зад масата
      const R = 60, arc = 170 * Math.PI / 180, h = R * (100 * Math.PI / 180) / 2; const g = new THREE.CylinderGeometry(R, R, h, 48, 1, true, Math.PI - arc / 2, arc); g.scale(-1, 1, 1);
      this.back = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ toneMapped: false, depthWrite: false, fog: false })); this.back.position.y = h * .2 + 2.2; this.back.renderOrder = -10; s.add(this.back);
      // Маса, която се разтваря в пейзажа
      const tg = new THREE.CircleGeometry(24, 64).rotateX(-Math.PI / 2), p = tg.attributes.position, uv = tg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 22 + .5, .5 - p.getZ(i) / 22);
      const am = canvasTex(256, (g, n) => { g.fillStyle = '#000'; g.fillRect(0, 0, n, n); const a = g.createRadialGradient(n / 2, n / 2, n * .20, n / 2, n / 2, n * .49); a.addColorStop(0, '#fff'); a.addColorStop(.5, '#e4e4e4'); a.addColorStop(1, '#000'); g.fillStyle = a; g.fillRect(0, 0, n, n); }); am.colorSpace = THREE.NoColorSpace;
      this.tableM = new THREE.MeshStandardMaterial({ roughness: .62, transparent: true, depthWrite: false, envMapIntensity: .75 }); this.table = new THREE.Mesh(tg, this.tableM); this.table.position.y = TABLE_Y; this.table.receiveShadow = true; this.table.renderOrder = -5; s.add(this.table);
      const uvA = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uvA[i * 2] = p.getX(i) / 48 + .5; uvA[i * 2 + 1] = p.getZ(i) / 48 + .5; } tg.setAttribute('uv1', new THREE.BufferAttribute(uvA, 2)); am.channel = 1; this.tableM.alphaMap = am;
      // Дъска
      const sh = new THREE.Shape(), a = BW / 2 - .05, c = .09; sh.moveTo(-a + c, -a); sh.lineTo(a - c, -a); sh.quadraticCurveTo(a, -a, a, -a + c); sh.lineTo(a, a - c); sh.quadraticCurveTo(a, a, a - c, a); sh.lineTo(-a + c, a); sh.quadraticCurveTo(-a, a, -a, a - c); sh.lineTo(-a, -a + c); sh.quadraticCurveTo(-a, -a, -a + c, -a);
      const bg = new THREE.ExtrudeGeometry(sh, { depth: .40, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 4, curveSegments: 5 }).rotateX(-Math.PI / 2);
      this.boxM = new THREE.MeshPhysicalMaterial({ roughness: .35, clearcoat: .7, clearcoatRoughness: .15 }); this.box = new THREE.Mesh(bg, this.boxM); this.box.position.y = TABLE_Y + .045; this.box.castShadow = this.box.receiveShadow = true; this.board.add(this.box);
      this.lineM = new THREE.MeshStandardMaterial({ metalness: 1, roughness: .25 }); const lg = new THREE.ExtrudeGeometry(sh, { depth: .03, bevelEnabled: true, bevelThickness: .012, bevelSize: .062, bevelSegments: 2, curveSegments: 5 }).rotateX(-Math.PI / 2); this.line = new THREE.Mesh(lg, this.lineM); this.line.position.y = -.21; this.board.add(this.line);
      this.topM = new THREE.MeshPhysicalMaterial({ roughness: 1, metalness: 1, clearcoat: .35, clearcoatRoughness: .1 });
      this.topM.onBeforeCompile = q => {
        q.uniforms.tRefl = this.uRefl; q.uniforms.uRes = this.uRes; q.uniforms.uK = this.uK;
        q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tRefl; uniform vec2 uRes; uniform float uK;')
          .replace('#include <roughnessmap_fragment>', 'float gm = texture2D(metalnessMap, vMetalnessMapUv).r; float roughnessFactor = mix(roughness, .24, gm);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gm * metalness;')
          .replace('#include <opaque_fragment>', 'if (uK > 0.) { vec4 rf = texture2D(tRefl, gl_FragCoord.xy / uRes, 1.6); float fr = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 2.6); outgoingLight = mix(outgoingLight, rf.rgb / max(rf.a, .001), rf.a * (.13 + .50 * fr) * uK); }\n#include <opaque_fragment>');
      };
      this.top = new THREE.Mesh(new THREE.PlaneGeometry(BW - .1, BW - .1).rotateX(-Math.PI / 2), this.topM); this.top.position.y = 0; this.top.receiveShadow = true; this.board.add(this.top);
      const f = .05 / BW, u2 = this.top.geometry.attributes.uv; for (let i = 0; i < 4; i++) u2.setXY(i, lerp(f, 1 - f, u2.getX(i)), lerp(f, 1 - f, u2.getY(i)));
      this.mW = new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color() }, g: { value: new THREE.Color() } }, vertexShader: 'attribute vec2 aux; varying vec3 vN; varying vec2 vA; void main(){ vN = normal; vA = aux; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c, g; varying vec3 vN; varying vec2 vA; void main(){ vec3 n = normalize(vN); float l = .42 + .30 * n.y + .22 * max(0., n.x * -.5 + n.z * .5); gl_FragColor = vec4(mix(c, g, step(.5, vA.x)) * l * vA.y * 1.25, 1.); }' }); this.mB = this.mW.clone();
      this.blobM = new THREE.MeshBasicMaterial({ map: this.tex.shadow, transparent: true, depthWrite: false, toneMapped: false, opacity: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); this.blobG = new THREE.PlaneGeometry(1.06, 1.06).rotateX(-Math.PI / 2);
    }
    this.sun.color.set(T.sun.color); this.sun.intensity = T.sun.k; this.sun.position.set(...T.sun.pos);
    const sw = (m, k, url) => { m[k]?.dispose(); m[k] = this.img(url); m.needsUpdate = true; };
    sw(this.back.material, 'map', A.land); { const m = this.back.material.map; m.wrapS = THREE.MirroredRepeatWrapping; m.repeat.x = 1.7; m.offset.x = -.35; } sw(this.topM, 'map', A.board); { const m = T.board.wood ? ART.metalWood : ART.metal; if (this.metalUrl !== m) { this.metalUrl = m; this.topM.metalnessMap?.dispose(); this.topM.metalnessMap = this.img(m, false); } } this.topM.roughness = T.rough || .30; this.topM.metalness = T.board.wood ? .2 : 1; this.topM.clearcoat = T.board.wood ? .22 : .35; this.topM.clearcoatRoughness = T.board.wood ? .28 : .1; sw(this.tableM, 'map', A.table); this.tableM.map.wrapS = this.tableM.map.wrapT = THREE.MirroredRepeatWrapping;
    this.boxM.color.set(T.side); this.lineM.color.set(T.board.gold);
    const lite = this.quality === 'lite'; this.matW?.dispose(); this.matB?.dispose(); this.matW = pieceMaterial({ edge: .36, ...T.white, coat: lite ? 0 : .6 }); this.matB = pieceMaterial({ edge: -.16, ...T.black, coat: lite ? 0 : T.black.coat });
    for (const [m, q] of [[this.mW, T.white], [this.mB, T.black]]) { m.uniforms.c.value.set(q.color); m.uniforms.g.value.set(q.metal); }
    for (const p of this.pieces.values()) { p.mesh.material = p.c ? this.matB : this.matW; p.mir.material = p.c ? this.mB : this.mW; }
    // Рози и паднали листенца по масата
    while (this.dg.children.length) { const o = this.dg.children.pop(); o.geometry.dispose(); o.material.dispose(); o.parent = null; }
    const base = buildRose(T, { leaves: true }); if (T.decor !== false) [[-6.3, -4.3, 1.9, .3], [-5.0, -6.4, 1.45, 2.1], [6.5, -5.2, 2.0, 1.2], [5.3, -6.9, 1.3, 4], [2.2, -7.3, 1.25, 5], [-1.8, -8.2, 1.4, .8], [6.4, 4.7, 1.7, 3.3], [-6.6, 5.0, 1.5, 5.1], [-2.7, 6.7, 1.3, 1.9], [3.3, 7.2, 1.5, .2], [7.6, -1.2, 1.3, 2.4], [-7.9, .6, 1.4, 4.4]].forEach(([x, z, k, a]) => { const m = new THREE.Mesh(base.geometry, base.material); m.position.set(x, TABLE_Y + .02, z); m.scale.setScalar(k); m.rotation.set(Math.sin(a * 3) * .16, a, Math.cos(a * 5) * .16); m.castShadow = m.receiveShadow = true; this.dg.add(m); });
    this.petG ||= singlePetal(); const pm = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .6 });
    const st = new THREE.InstancedMesh(this.petG, pm, 70), o = new THREE.Object3D(), c = new THREE.Color(), c1 = new THREE.Color(T.petal), c2 = new THREE.Color(T.rose); let q = 7; const rn = () => { q = q * 16807 % 2147483647; return q / 2147483647; };
    for (let i = 0; i < 70; i++) { let x, z; do { x = (rn() - .5) * 19; z = (rn() - .5) * 19; } while (Math.max(Math.abs(x), Math.abs(z)) < 4.95); o.position.set(x, TABLE_Y + .03, z); o.rotation.set(-Math.PI / 2 + (rn() - .5) * .5, (rn() - .5) * .5, rn() * TAU, 'YXZ'); o.rotation.y = rn() * TAU; o.scale.setScalar(1 + rn() * .9); o.updateMatrix(); st.setMatrixAt(i, o.matrix); st.setColorAt(i, c.copy(c1).lerp(c2, rn())); } st.castShadow = st.receiveShadow = true; st.frustumCulled = false; if (T.decor !== false) this.dg.add(st); else st.dispose();
    // Летящи листенца: 0..AMB са постоянни, останалите са за празненства
    const N = this.N = 150; this.AMB = 22; const fl = this.fly = new THREE.InstancedMesh(this.petG, pm.clone(), N); fl.frustumCulled = false; fl.material.emissive = new THREE.Color(T.petal); fl.material.emissiveIntensity = .12; this.dg.add(fl);
    const old = this.P; this.P = Array.from({ length: N }, (_, i) => old?.[i] || { life: i < this.AMB ? 1 : 0, p: new THREE.Vector3((Math.random() - .5) * 15, Math.random() * 7, (Math.random() - .5) * 14), v: new THREE.Vector3(), r: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6), w: Math.random() * 6, s: .8 + Math.random() * .8 }); this.P.forEach((p, i) => fl.setColorAt(i, c.copy(c1).lerp(c2, Math.random() * .7)));
    this.roseG?.dispose(); this.roseG = roseGeometry(T, false); this.roseM?.dispose(); this.roseM = base.material.clone(); this.roseM.emissive = new THREE.Color(T.rose); this.roseM.emissiveIntensity = .18; for (const x of this.roses) { x.m.geometry = this.roseG; x.m.material = this.roseM; }
    this.dirty = this.shadowDirty = true;
  }
  setTheme(n) { if (n === this.themeName) return; this.themeName = n; this.build(); }
  setQuality(q) { this.quality = q; this.pr = q === 'lite' ? Math.min(1.25, this.maxPR) : this.maxPR; this.build(); this.resize(); }

  resize() {
    const w = innerWidth, h = innerHeight; if (!w || !h) return; this.W = w; this.H = h; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); this.cam.aspect = w / h;
    const d = this.r.getDrawingBufferSize(new THREE.Vector2()); this.uRes.value.copy(d); this.rt.setSize(d.x >> 1, d.y >> 1); this.applyView(0); this.dirty = true;
  }

  // ---------- Камера ----------
  setRect(r) { this.rect = r; this.applyView(this.mode === 'play' && this.view ? 350 : 0); }
  setMode(m, ms = 1500) { this.mode = m; if (m === 'home') { this.az = 0; this.pitch = null; } this.applyView(ms); }
  get tall() { return this.W / this.H < .85; }
  // raw: без доближаването. Доближаването е чисто екранно: точка p отива в k·p + (x, y)
  setCam(v, raw) {
    const c = this.cam, cp = Math.cos(v.pitch), z = raw || this.mode !== 'play' ? null : this.zoom, k = z ? z.k : 1, cx = this.W / 2, cy = this.H / 2, ox = z ? k * (cx + v.ox) + z.x - cx : v.ox, oy = z ? k * (cy + v.oy) + z.y - cy : v.oy;
    c.fov = v.fov; c.zoom = k; c.position.set(v.tx + Math.sin(v.az) * cp * v.d, v.ty + Math.sin(v.pitch) * v.d, v.tz + Math.cos(v.az) * cp * v.d); c.lookAt(v.tx, v.ty, v.tz); c.setViewOffset(this.W, this.H, -ox, -oy, this.W, this.H); c.updateMatrixWorld(); this.back.rotation.y = v.az * .9; this.back.position.x = v.tx;
  }
  setZoom(z) { this.zoom = z; this.dirty = true; }
  // Дъската запълва мястото. Когато полетата биха станали под 54 px, страничната рамка излиза извън екрана
  fit(pitch, az) {
    const v = { pitch, az, d: 20, tx: 0, ty: 0, tz: 0, ox: 0, oy: 0, fov: this.tall ? 20 : 28 }, P = new THREE.Vector3(), r = this.rect, span = (pts, ax) => { let a = 1e9, b = -1e9; for (const p of pts) { P.set(...p).project(this.cam); const q = ax ? (1 - P.y) / 2 * this.H : (P.x + 1) / 2 * this.W; a = Math.min(a, q); b = Math.max(b, q); } return [a, b]; };
    const solve = crop => {
      const e = crop ? 4.05 : 4.66, z = crop ? 4 : e, wide = [[-e, 0, -z], [e, 0, -z], [-e, 0, z], [e, 0, z], [-3.5, 1.15, -3.5], [3.5, 1.15, -3.5], [-3.5, 1.15, 3.5], [3.5, 1.15, 3.5]], x = crop && !az ? 0 : e, high = [[-x, 0, -4.4], [x, 0, -4.4], [-x, 0, 4.66], [x, 0, 4.66], [-Math.min(x, 3.5), 1.3, -3.5], [Math.min(x, 3.5), 1.3, -3.5]];
      let lo = 6, hi = 110, X0, Y0; v.ox = v.oy = 0; const box = () => { this.setCam(v, true); X0 = span(wide, 0); Y0 = span(high, 1); };
      for (let i = 0; i < 18; i++) { v.d = (lo + hi) / 2; box(); if (X0[1] - X0[0] > r.w || Y0[1] - Y0[0] > r.h) lo = v.d; else hi = v.d; }
      v.d = hi; box(); v.ox = r.x + r.w / 2 - (X0[0] + X0[1]) / 2; v.oy = r.y + r.h / 2 - (Y0[0] + Y0[1]) / 2; const q = span([[-4, 0, 4], [4, 0, 4]], 0); return { unit: (q[1] - q[0]) / 8, full: X0[1] - X0[0] > r.w - 3 };
    };
    let o = solve(false); v.crop = o.unit < 54; if (v.crop) o = solve(true); v.full = o.full; return v;
  }
  // На висок екран се избира ъгълът, при който дъската стига до двата края
  best() { if (this.pitch != null) return this.fit(this.pitch, this.az); if (!this.tall) return this.fit(50 * Math.PI / 180, this.az); let v; for (const a of [60, 57, 54, 51, 48]) { v = this.fit(a * Math.PI / 180, this.az); if (v.full) break; } return v; }
  homeView() {
    const tall = this.W / this.H < .85, r = this.rect;
    const v = tall ? { pitch: .12, az: .30, d: 9.2, tx: -.42, ty: 1.34, tz: 3.4, fov: 40 } : { pitch: .13, az: .30, d: 8.4, tx: -.3, ty: 1.02, tz: 3.2, fov: 34 };
    v.ox = r.x + r.w / 2 - this.W / 2; v.oy = r.y + r.h / 2 - this.H / 2; return v;
  }
  applyView(ms) {
    if (!this.W) return; const to = this.mode === 'home' ? this.homeView() : this.best(), from = this.view; this.viewTween?.stop(); if (this.mode === 'play') { this.crop = !!to.crop; this.label(); } delete to.crop; delete to.full;
    if (!ms || !from || document.hidden) { this.view = to; this.setCam(to); this.dirty = true; return; }
    const a = { ...from }; this.setCam(from); this.viewTween = this.tween(ms, t => { const k = ease(t); for (const q in to) this.view[q] = lerp(a[q], to[q], k); this.view = { ...this.view }; }); this.view = { ...from };
  }
  orbitBy(dx, dy) { if (this.mode === 'home') return; this.az = Math.max(-.6, Math.min(.6, this.az - dx * .006)); this.pitch = Math.max(.6, Math.min(1.5, (this.pitch ?? this.view.pitch) + dy * .005)); this.applyView(0); }
  resetOrbit() { this.az = 0; this.pitch = null; this.applyView(500); }

  // Числата на редовете, когато рамката с тях е извън екрана
  label() {
    if (!this.nums) { const mk = flip => { const c = document.createElement('canvas'); c.width = 128; c.height = 1024; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const draw = () => { const g = c.getContext('2d'); g.clearRect(0, 0, 128, 1024); g.font = '40px "Yeseva One", serif'; g.textBaseline = 'top'; g.lineWidth = 7; g.lineJoin = 'round'; for (let i = 0; i < 8; i++) { const n = flip ? i + 1 : 8 - i; g.strokeStyle = 'rgba(45,8,24,.62)'; g.strokeText(n, 9, i * 128 + 8); g.fillStyle = '#fffaf2'; g.fillText(n, 9, i * 128 + 8); } t.needsUpdate = true; this.dirty = true; }; draw(); document.fonts?.load('40px "Yeseva One"', '1').then(draw).catch(() => { }); const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.set(flip ? 3.5 : -3.5, .01, 0); if (flip) m.rotation.y = Math.PI; m.renderOrder = 2; this.board.add(m); return m; }; this.nums = [mk(false), mk(true)]; }
    this.nums[0].visible = this.crop && !this.flip; this.nums[1].visible = this.crop && this.flip; this.dirty = true;
  }

  // ---------- Фигури ----------
  makePiece(code, sq) {
    const t = code & 7, c = code >> 3, g = new THREE.Group(), mesh = new THREE.Mesh(this.geo[t], c ? this.matB : this.matW), mir = new THREE.Mesh(this.geo[t], c ? this.mB : this.mW); mesh.castShadow = mesh.receiveShadow = true; mir.layers.set(1);
    mesh.rotation.y = mir.rotation.y = this.turn(t);
    const blob = new THREE.Mesh(this.blobG, this.blobM); blob.position.y = .008; blob.renderOrder = 3; blob.scale.setScalar(t === 1 ? .82 : t > 4 ? 1.02 : .93); g.add(mesh, blob); g.position.set(X(sq), 0, Z(sq)); this.pg.add(g); this.mir.add(mir);
    return { code, t, c, g, mesh, mir, blob, sq, lift: 0 };
  }
  // Лицето на фигурата е винаги към играча, и когато дъската е обърната: конят гледа наляво и към него, прорезът на офицера също
  turn(t) { return (t === 2 ? Math.PI + .5 : t === 4 ? .26 : 0) - this.board.rotation.y; }
  faceAll() { for (const p of this.pieces.values()) p.mesh.rotation.y = p.mir.rotation.y = this.turn(p.t); }
  dropPiece(p) { this.pg.remove(p.g); this.mir.remove(p.mir); if (this.pieces.get(p.sq) === p) this.pieces.delete(p.sq); this.dirty = this.shadowDirty = true; }
  setPieces(b, animate = false) {
    const keep = new Map(this.pieces), want = []; for (let s = 0; s < 120; s++) if (!(s & 0x88) && b[s]) { const p = keep.get(s); if (p && p.code === b[s]) { keep.delete(s); this.place(p, s); } else want.push(s); }
    for (const p of keep.values()) this.pieces.delete(p.sq); const pool = [...keep.values()];
    for (const s of want) { let i = animate ? pool.findIndex(p => p.code === b[s]) : -1; if (i >= 0) { const p = pool.splice(i, 1)[0]; p.sq = s; this.pieces.set(s, p); this.slide(p, s, 420); } else { const p = this.makePiece(b[s], s); this.pieces.set(s, p); if (animate) { p.g.scale.setScalar(.01); this.tween(320, t => p.g.scale.setScalar(Math.max(.01, out3(t)))); } } }
    for (const p of pool) { this.pg.remove(p.g); this.mir.remove(p.mir); } this.dirty = this.shadowDirty = true;
  }
  place(p, s) { p.g.position.set(X(s), 0, Z(s)); p.g.scale.setScalar(1); p.lift = 0; }
  slide(p, s, ms, hop = .22) { const a = p.g.position.clone(), x = X(s), z = Z(s), y0 = a.y; return new Promise(r => this.tween(ms, t => { const k = ease(t); p.g.position.set(lerp(a.x, x, k), y0 * (1 - k) + Math.sin(Math.PI * k) * hop, lerp(a.z, z, k)); }, r)); }
  // Ход: {from,to,cap(квадрат)|-1,promo,rook:[от,до]}
  async move(m, fast = false) {
    const p = this.pieces.get(m.from); if (!p) return; const q = m.cap >= 0 ? this.pieces.get(m.cap) : null; this.pieces.delete(m.from); if (q) this.pieces.delete(m.cap); p.sq = m.to; this.pieces.set(m.to, p);
    const d = Math.hypot(X(m.from) - X(m.to), Z(m.from) - Z(m.to)), ms = fast ? 160 : 300 + d * 55;
    if (q) setTimeout(() => { this.burst(m.cap, q.c ? this.T.rose : this.T.petal, 16); this.tween(200, t => q.g.scale.setScalar(Math.max(.01, 1 - t)), () => { this.pg.remove(q.g); this.mir.remove(q.mir); this.shadowDirty = true; }); }, ms * .62);
    const jobs = [this.slide(p, m.to, ms, fast ? .05 : p.t === 2 ? .95 : q ? .55 : .2)];
    if (m.rook) { const r = this.pieces.get(m.rook[0]); if (r) { this.pieces.delete(m.rook[0]); r.sq = m.rook[1]; this.pieces.set(m.rook[1], r); jobs.push(this.slide(r, m.rook[1], ms + 120, .9)); } }
    await Promise.all(jobs);
    if (m.promo) { this.dropPiece(p); const n = this.makePiece(m.promo | p.c << 3, m.to); this.pieces.set(m.to, n); this.burst(m.to, this.T.rose, 40, 1.6); n.g.scale.setScalar(.2); await new Promise(r => this.tween(620, t => { const k = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; n.g.scale.setScalar(Math.max(.2, k)); n.mesh.rotation.y = this.turn(n.t) + (1 - out3(t)) * 5; }, r)); }
  }
  lift(sq) { if (this.up === sq) return; const o = this.pieces.get(this.up); this.up = sq; if (o && !o.drag) { const y = o.g.position.y; this.tween(140, t => { if (this.up !== o.sq && !o.drag) o.g.position.y = y * (1 - t); }); } const p = this.pieces.get(sq); if (p) { const y = p.g.position.y; this.tween(170, t => { if (this.up === p.sq && !p.drag) p.g.position.y = lerp(y, .24, out3(t)); }); } }
  drag(sq, cx, cy, touch) { const p = this.pieces.get(sq); if (!p) return; const w = this.ray(cx, cy - (touch ? 30 : 0), touch ? .6 : .35); if (!w) return; p.drag = true; p.g.position.set(w.x, touch ? .75 : .5, w.z); this.dirty = this.shadowDirty = true; }
  undrag(sq, back = true) { const p = this.pieces.get(sq); if (!p) return; p.drag = false; if (back) this.slide(p, sq, 200, .02); }

  // Полето, на което ще падне фигурата
  hover(sq, touch) {
    if (sq === this.hovSq) return; this.hovSq = sq; if (!this.hov) { const m = (tex, y, k, o, color) => { const q = new THREE.Mesh(this.plane, new THREE.MeshBasicMaterial({ map: this.tex[tex], color, transparent: true, opacity: o, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); q.position.y = y; q.scale.setScalar(k); q.renderOrder = 3; return q; }; this.hov = new THREE.Group(); this.hov.add(m('halo', .03, 2.5, .95, '#fff6d8'), m('fill', .026, 1, .7, '#ffcf4a'), m('frame', .034, 1.02, 1, '#ffffff')); this.board.add(this.hov); }
    this.hov.visible = sq >= 0; if (sq >= 0) { this.hov.position.set(X(sq), 0, Z(sq)); this.hov.children[0].visible = !!touch; } this.dirty = true;
  }

  // ---------- Маркери ----------
  mark(tex, sq, color, op, { y = .006, k = 1, order = 1 } = {}) { const m = new THREE.Mesh(this.plane, new THREE.MeshBasicMaterial({ map: this.tex[tex], color, transparent: true, opacity: op, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.set(X(sq), y, Z(sq)); m.scale.setScalar(k); m.renderOrder = order; this.mg.add(m); this.marks.push(m); return m; }
  setMarks(M) {
    for (const m of this.marks) { this.mg.remove(m); m.material.dispose(); } this.marks = []; const n = this.themeName === 'night';
    for (const s of M.last || []) this.mark('fill', s, n ? '#ffe9a8' : '#ffd23f', n ? .34 : .52);
    for (const s of M.good || []) this.mark('fill', s, '#23c47c', .55); for (const s of M.danger || []) this.mark('glow', s, '#ff3448', .62); for (const s of M.focus || []) { this.mark('fill', s, '#ffe27a', .42); this.mark('frame', s, '#fffbe8', 1, { y: .012 }); }
    if (M.check >= 0) this.mark('glow', M.check, '#ff1f3d', .85).userData.pulse = 1; if (M.sel >= 0) { this.mark('fill', M.sel, '#ffe27a', .55); this.mark('frame', M.sel, '#fffdf0', 1, { y: .012 }); }
    for (const t of M.targets || []) this.mark('t' + (t.cap ? 'cap' + (t.grade || '') : t.grade || 'move'), t.sq, '#ffffff', 1, { y: .02, k: t.cap ? 1.04 : 1.12, order: 4 }).material.depthTest = !(HEIGHT[this.pieces.get(t.sq + (this.flip ? 16 : -16))?.t] > 1);
    this.lift(M.sel ?? -1);
    for (const a of this.arrows) { this.mg.remove(a); a.traverse(o => { o.geometry?.dispose(); }); } this.arrows = (M.arrows || []).map(a => this.arrow(a)); this.dirty = this.shadowDirty = true;
    const R = new Set(M.roses || []); for (const x of [...this.roses]) if (!R.has(x.sq)) { this.roses.splice(this.roses.indexOf(x), 1); this.burst(x.sq, this.T.rose, 14, .8); this.tween(260, t => x.m.scale.setScalar(Math.max(.01, .62 * (1 - t))), () => this.board.remove(x.m)); }
    for (const s of R) if (!this.roses.some(x => x.sq === s)) { const m = new THREE.Mesh(this.roseG, this.roseM); m.position.set(X(s), .16, Z(s)); m.scale.setScalar(.01); m.castShadow = true; this.board.add(m); this.roses.push({ sq: s, m }); this.tween(420, t => m.scale.setScalar(Math.max(.01, .62 * out3(t)))); }
  }
  arrow({ from, to, color = 'hint' }) {
    const col = { hint: '#1fae6d', threat: '#e8263c', idea: '#f2a81d' }[color] || color, a = new THREE.Vector3(X(from), .12, Z(from)), b = new THREE.Vector3(X(to), .14, Z(to)), d = a.distanceTo(b), dir = b.clone().sub(a).normalize(), S = a.clone().addScaledVector(dir, .18), E = b.clone().addScaledVector(dir, -.02), mid = S.clone().lerp(E, .5); mid.y = .55 + d * .36;
    const cv = new THREE.QuadraticBezierCurve3(S, mid, E), end = cv.getPoint(1 - .34 / Math.max(d, 1)), cut = new THREE.QuadraticBezierCurve3(S, S.clone().lerp(mid, 1 - .3 / Math.max(d, 1)), end), m = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .45, roughness: .4 }), g = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.TubeGeometry(cut, 26, .062, 10), m), cone = new THREE.Mesh(new THREE.ConeGeometry(.19, .42, 20), m), dv = cv.getTangent(.97), pos = end.clone().addScaledVector(dv, .16); cone.position.copy(pos); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv); const ball = new THREE.Mesh(new THREE.SphereGeometry(.085, 14, 10), m); ball.position.copy(S); tube.castShadow = cone.castShadow = true; g.add(tube, cone, ball); g.renderOrder = 5; this.mg.add(g); return g;
  }
  burst(sq, color, n = 18, k = 1) {
    const w = this.board.localToWorld(new THREE.Vector3(X(sq), .5, Z(sq))), c = new THREE.Color(color); let done = 0;
    for (let i = this.AMB; i < this.N && done < n; i++) { const p = this.P[i]; if (p.life > 0) continue; done++; const a = Math.random() * TAU, v = (.8 + Math.random() * 1.6) * k; p.life = 1; p.p.copy(w); p.p.y += Math.random() * .5; p.v.set(Math.cos(a) * v, 1.6 + Math.random() * 2.2 * k, Math.sin(a) * v); p.s = .7 + Math.random() * .7; this.fly.setColorAt(i, c.clone().offsetHSL(0, 0, (Math.random() - .3) * .16)); }
    if (this.fly.instanceColor) this.fly.instanceColor.needsUpdate = true;
  }
  shower() { for (let i = this.AMB; i < this.N; i++) { const p = this.P[i]; p.life = 1; p.p.set((Math.random() - .5) * 11, 3.5 + Math.random() * 6, (Math.random() - .5) * 10); p.v.set((Math.random() - .5) * .8, -.6 - Math.random(), (Math.random() - .5) * .8); p.s = .9 + Math.random() * .9; } }

  setFlip(f, ms = 900) { if (f === this.flip) return; this.flip = f; if (this.nums) this.label(); const a = this.board.rotation.y, b = f ? Math.PI : 0; if (!ms) { this.board.rotation.y = b; this.faceAll(); this.dirty = this.shadowDirty = true; return; } this.tween(ms, t => { this.board.rotation.y = lerp(a, b, ease(t)); this.faceAll(); }); }
  setVisible(v) { this.show = v; this.board.visible = v; this.dirty = this.shadowDirty = true; }

  // ---------- Посочване ----------
  ray(cx, cy, y = 0) { const r = new THREE.Raycaster(); this.setCam(this.view); r.setFromCamera(new THREE.Vector2(cx / this.W * 2 - 1, 1 - cy / this.H * 2), this.cam); const o = new THREE.Vector3(); return r.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), o) ? this.board.worldToLocal(o) : null; }
  project(sq, h = 0) { const v = this.board.localToWorld(new THREE.Vector3(X(sq), h, Z(sq))); this.setCam(this.view); v.project(this.cam); return { x: (v.x + 1) / 2 * this.W, y: (1 - v.y) / 2 * this.H }; }
  // Точното поле под пръста
  at(cx, cy) { const w = this.ray(cx, cy); if (!w) return -1; const f = Math.floor(w.x + 4), r = Math.floor(4 - w.z); return f >= 0 && f < 8 && r >= 0 && r < 8 ? r * 16 + f : -1; }
  body(sq) { const p = this.pieces.get(sq); return p ? HEIGHT[p.t] * .55 : 0; }

  // ---------- Цикъл ----------
  tween(ms, fn, done) { const o = { t0: 0, ms, fn, done, stop: () => this.tweens.delete(o) }; this.tweens.add(o); this.dirty = true; if (document.hidden) { this.tweens.delete(o); fn(1); done?.(); } return o; }
  tick(t) {
    if (document.hidden || !this.W || this.paused) return; const busy = this.tweens.size > 0; let burst = false; for (let i = this.AMB; i < this.N; i++) if (this.P[i].life > 0) { burst = true; break; }
    const amb = this.mode === 'home' || this.ambient && this.T.decor !== false; if (!busy && !this.dirty && !burst && !amb) return; if (!busy && !this.dirty && !burst && t - this.last < 31) return;
    const dt = Math.min(.05, (t - (this.last || t)) / 1000); const raw = t - this.last; this.last = t; this.dirty = false;
    for (const o of [...this.tweens]) { if (!o.t0) o.t0 = t; const k = Math.min(1, (t - o.t0) / o.ms); o.fn(k); if (k >= 1) { this.tweens.delete(o); o.done?.(); } }
    if (busy) this.shadowDirty = true;
    this.petals(dt, t, amb && this.T.decor !== false); for (const x of this.roses) { x.m.rotation.y = t * .0009 + x.sq; x.m.position.y = .15 + Math.sin(t * .002 + x.sq) * .04; } for (const m of this.marks) if (m.userData.pulse) m.material.opacity = .62 + .28 * Math.sin(t * .006);
    for (const p of this.pieces.values()) this.sync(p);
    if (this.mode === 'home' && this.view && !this.viewTween_busy()) { const v = { ...this.view }; v.az += Math.sin(t * .00016) * .10; v.pitch += Math.sin(t * .00011 + 1) * .02; this.setCam(v); } else if (this.view) this.setCam(this.view);
    this.draw(); if (busy || burst) this.meter(raw);
  }
  viewTween_busy() { return this.viewTween && this.tweens.has(this.viewTween); }
  sync(p) { const y = p.g.position.y; p.mir.position.copy(p.g.position); p.mir.scale.copy(p.g.scale); p.mir.rotation.y = p.mesh.rotation.y; p.blob.position.y = .008 - y; p.blob.visible = y < .7; const k = p.t === 1 ? .82 : p.t > 4 ? 1.02 : .93; p.blob.scale.setScalar(k * (1 + y * .5)); }
  petals(dt, t, amb) {
    const o = this._o ||= new THREE.Object3D(), f = this.fly;
    for (let i = 0; i < this.N; i++) { const p = this.P[i], a = i < this.AMB; if (a ? !amb : p.life <= 0) { o.scale.setScalar(0); o.updateMatrix(); f.setMatrixAt(i, o.matrix); continue; }
      if (a) { p.v.set(.34 + Math.sin(t * .0007 + p.w) * .28, -.34 - Math.sin(p.w) * .1, .10 + Math.cos(t * .0006 + p.w * 2) * .22); if (p.p.y < TABLE_Y || p.p.x > 9) { p.p.set(-8 + Math.random() * 13, 4.5 + Math.random() * 3, (Math.random() - .5) * 13); } }
      else { p.v.y -= 3.2 * dt; p.v.multiplyScalar(1 - 1.1 * dt); if (p.v.y < -1.1) p.v.y = -1.1; p.v.x += Math.sin(t * .003 + i) * .7 * dt; const floor = Math.max(Math.abs(p.p.x), Math.abs(p.p.z)) < 4.6 ? .04 : TABLE_Y + .03; if (p.p.y <= floor) { p.p.y = floor; p.v.set(0, 0, 0); p.life -= dt * .55; } }
      p.p.addScaledVector(p.v, dt); const sp = p.v.y ? 1 : 0; p.r.x += dt * 1.4 * sp; p.r.y += dt * 1.9 * sp; p.r.z += dt * .8 * sp; o.position.copy(p.p); o.rotation.set(p.r.x, p.r.y, p.r.z); o.scale.setScalar(p.s * (a ? 1 : Math.min(1, p.life * 2.5))); o.updateMatrix(); f.setMatrixAt(i, o.matrix); }
    f.instanceMatrix.needsUpdate = true;
  }
  draw() {
    const r = this.r, refl = this.show && this.quality === 'high'; this.uK.value = refl ? this.T.refl || 1 : 0; if (this.shadowDirty) { r.shadowMap.needsUpdate = true; this.shadowDirty = false; }
    if (refl) { this.cam.layers.set(1); const sh = r.shadowMap.needsUpdate, env = this.s.environment; r.shadowMap.needsUpdate = false; r.setRenderTarget(this.rt); r.setClearColor(0, 0); r.clear(); r.render(this.s, this.cam); r.setRenderTarget(null); this.cam.layers.set(0); r.shadowMap.needsUpdate = sh; }
    r.render(this.s, this.cam);
  }
  // Ако телефонът се бори, качеството пада само
  meter(ms) { if (ms > 250 || this.locked) return; const F = this.frames; F.push(ms); if (F.length < 45) return; const a = F.reduce((x, y) => x + y) / F.length; this.frames = []; if (a > 34) { if (this.pr > 1.3) { this.pr = Math.max(1.25, this.pr - .4); this.resize(); } else if (this.quality === 'high') { this.quality = 'lite'; this.build(); } else if (this.pr > 1) { this.pr = 1; this.resize(); } else this.locked = true; } }
}
