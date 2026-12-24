// Създава задачите от партии на двигателя със самия себе си. Всяка се доказва: мат 1 и мат 2 с пълно търсене,
// печалбите с дълбок анализ и изискване решението да е единствено.
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads'; import fs from 'fs';
import { Position, Engine, uci, MATE, VAL, mTo, mFrom, mPromo } from '../src/js/core.js'; import { motifs } from '../src/js/coach.js';
if (!isMainThread) {
  let seed = workerData.seed; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; const eng = new Engine(), deep = new Engine(), out = [], seen = new Set(), end = Date.now() + workerData.ms;
  const mates1 = p => p.legal().filter(m => { p.make(m); const r = p.inCheck() && !p.hasLegal(); p.unmake(); return r; });
  const forced2 = (p, m) => { p.make(m); let ok = p.hasLegal(); for (const r of p.legal()) { p.make(r); const y = mates1(p).length > 0; p.unmake(); if (!y) { ok = false; break; } } p.unmake(); return ok; };
  while (Date.now() < end) {
    const p = new Position(); let ply = 0;
    while (ply < 110 && Date.now() < end && !p.result()) {
      const L = eng.all(p, { depth: 2, time: 200 }), top = L[0];
      if (ply > 9) {
        const key = p.fen().split(' ').slice(0, 2).join(' ');
        if (!seen.has(key)) {
          const m1 = top.score >= MATE - 1 ? mates1(p) : [];
          if (m1.length === 1) { seen.add(key); out.push({ k: 'm1', f: p.fen(), s: [uci(m1[0])], pc: p.b[mFrom(m1[0])] & 7, n: p.b.filter(Boolean).length }); }
          else if (!m1.length) {
            const d = deep.all(p, { depth: 4, time: 700 }), a = d[0], b = d[1];
            if (b && a.score >= MATE - 3 && b.score < MATE - 3) { const m2 = p.legal().filter(m => forced2(p, m)); if (m2.length === 1) { seen.add(key); p.make(m2[0]); const R = deep.all(p, { depth: 3, time: 400 })[0].move; p.make(R); const M = mates1(p); out.push({ k: 'm2', f: null, s: [uci(m2[0]), uci(R), uci(M[0])], n: 0, alt: M.length }); p.unmake(); p.unmake(); out[out.length - 1].f = p.fen(); out[out.length - 1].n = p.b.filter(Boolean).length; } }
            else if (b && Math.abs(a.score) < 1500 && a.score - b.score > 170 && a.score > 120 && b.score < 250 && b.score > -400) {
              const v = new Engine().all(p, { depth: 6, time: 5000 }); if (v[0].depth >= 5 && v[0].move === a.move && v[0].score - v[1].score > 160 && v[0].score > 120) {
                const T = motifs(p, a.move), gain = T.capture ? T.capture.gain : 0, th = T.fork ? 'fork' : T.discover ? 'disc' : T.skewer ? 'skewer' : T.pin ? 'pin' : T.capture && T.capture.free && gain >= 300 ? 'free' : gain > 150 ? 'win' : null; if (th) { seen.add(key); out.push({ k: th, f: p.fen(), s: [uci(a.move)], n: p.b.filter(Boolean).length, sc: v[0].score - v[1].score }); } } }
          }
        }
      }
      // шумна игра, за да възникват грешки
      const c = L.filter(e => top.score - e.score < 260), pick = rnd() < .22 ? c[Math.floor(rnd() * c.length)] : c[Math.min(c.length - 1, Math.floor(rnd() * rnd() * 3))]; p.make(pick.move); ply++;
    }
  }
  parentPort.postMessage(out);
} else {
  const ms = +(process.argv[2] || 50) * 1000, base = +(process.argv[3] || 1), all = (await Promise.all([1, 2, 3, 4].map(i => new Promise((r, j) => { const w = new Worker(new URL(import.meta.url), { workerData: { seed: base * 7919 + i * 104729, ms } }); w.on('message', r); w.on('error', j); })))).flat();
  const f = 'src/data/puzzle-pool.json', old = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : [], m = new Map([...old, ...all].map(x => [x.f.split(' ').slice(0, 2).join(' '), x])); fs.writeFileSync(f, JSON.stringify([...m.values()]));
  const c = {}; for (const x of m.values()) c[x.k] = (c[x.k] || 0) + 1; console.log(c);
}
