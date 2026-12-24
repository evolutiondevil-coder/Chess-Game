// Подбира разнообразни задачи от генерирания запас и ги подрежда от лесни към трудни
import fs from 'fs'; import { Position } from '../src/js/core.js';
const pool = JSON.parse(fs.readFileSync('src/data/puzzle-pool.json')), WANT = { m1: 90, free: 60, tac: 75, m2: 60 }, out = { m1: [], free: [], tac: [], m2: [] }, near = [];
const val = f => { const p = new Position(f); let a = 0; for (const x of p.b) a += [0, 1, 3, 3, 5, 9, 0][x & 7] * (x >> 3 === p.side ? 1 : -1); return a; };
const sig = f => [...new Position(f).b].filter((_, i) => !(i & 0x88)), diff = (a, b) => a.reduce((n, x, i) => n + (x !== b[i]), 0);
const rank = x => x.n + (x.k === 'fork' ? -4 : x.k === 'win' ? 4 : 0) + (x.s.length > 1 ? 0 : 0);
for (const x of pool.sort((a, b) => rank(a) - rank(b))) { const k = out[x.k] ? x.k : 'tac', s = sig(x.f); if (near.some(t => diff(t, s) < 9)) continue; const v = val(x.f); if (k === 'm1' && v > 22) continue; near.push(s); out[k].push(x); }
for (const k in out) { const a = out[k], n = Math.min(a.length, WANT[k]); out[k] = Array.from({ length: n }, (_, i) => a[Math.floor(i * a.length / n)]).map(x => [x.f, x.s, x.k]); }
fs.writeFileSync('src/data/puzzles.json', JSON.stringify(out)); console.log(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])));
