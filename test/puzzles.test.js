import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
import { Position, Engine, uci } from '../src/js/core.js';
const PZ = JSON.parse(fs.readFileSync(new URL('../src/data/puzzles.json', import.meta.url))), eng = new Engine();
const mates = p => p.legal().filter(m => { p.make(m); const r = p.inCheck() && !p.hasLegal(); p.unmake(); return r; });
test('мат в 1: точно едно решение', () => { for (const [f, s] of PZ.m1) { const p = new Position(f), m = mates(p); assert.deepEqual(m.map(uci), s, f); } });
test('мат в 2: ходът е принуждаващ и единствен', () => { for (const [f, s] of PZ.m2) { const p = new Position(f); assert.equal(mates(p).length, 0); const ok = p.legal().filter(m => { p.make(m); let r = p.hasLegal(); for (const x of p.legal()) { p.make(x); if (!mates(p).length) r = false; p.unmake(); if (!r) break; } p.unmake(); return r; }); assert.deepEqual(ok.map(uci), [s[0]], f); p.make(p.find(s[0])); const r = p.legal().find(m => uci(m) === s[1]); assert.ok(r); p.make(r); assert.ok(mates(p).map(uci).includes(s[2])); } });
for (const k of ['free', 'tac']) test(k + ': решението е най-силният ход', () => { for (const [f, s] of PZ[k]) { const a = eng.all(new Position(f), { depth: 5, time: 4000 }); assert.equal(uci(a[0].move), s[0], f); assert.ok(a[0].score - a[1].score > 90, `${f} ${a[0].score} ${a[1].score}`); } });
