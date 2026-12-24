// Звуци и музика, синтезирани на място: порцелан върху мрамор и музикална кутия
import { S } from './store.js';
let A = null, out, rev, mus, timer = 0;
function ctx() {
  if (A) { if (A.state === 'suspended') A.resume(); return A; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; A = new C();
  out = A.createGain(); out.gain.value = .8; const c = A.createDynamicsCompressor(); out.connect(c).connect(A.destination);
  const n = A.sampleRate * 2.2, b = A.createBuffer(2, n, A.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
  rev = A.createConvolver(); rev.buffer = b; const rg = A.createGain(); rg.gain.value = .32; rev.connect(rg).connect(out); mus = A.createGain(); mus.gain.value = .0; mus.connect(out); mus.connect(rev); return A;
}
function tone(f, t, d, g, type = 'sine', to = out, wet = .3) { const o = A.createOscillator(), v = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .004); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v); v.connect(to); if (wet) { const w = A.createGain(); w.gain.value = wet; v.connect(w).connect(rev); } o.start(t); o.stop(t + d + .05); return o; }
function clack(t, g = 1, pitch = 1) {
  const n = A.sampleRate * .05 | 0, b = A.createBuffer(1, n, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 9);
  const s = A.createBufferSource(); s.buffer = b; const f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2300 * pitch; f.Q.value = 1.1; const v = A.createGain(); v.gain.value = .55 * g; s.connect(f).connect(v).connect(out); v.connect(rev); s.start(t);
  tone(210 * pitch, t, .09, .34 * g, 'sine', out, .1); tone(1480 * pitch, t, .06, .07 * g, 'triangle', out, .2); tone(3120 * pitch, t, .035, .04 * g);
}
const bell = (f, t, g = .16, d = 1.1) => { tone(f, t, d, g); tone(f * 2.76, t, d * .4, g * .22); tone(f * 5.4, t, d * .18, g * .1); };
const FX = {
  move: t => clack(t, 1, .95 + Math.random() * .12), take: t => { clack(t, 1.15, .82); clack(t + .07, .7, 1.25); }, castle: t => { clack(t, .9); clack(t + .16, 1, .85); },
  check: t => { clack(t); bell(740, t + .04, .13, .9); bell(988, t + .14, .11, 1); }, good: t => { bell(784, t, .1); bell(1175, t + .09, .1); }, best: t => [784, 988, 1319].forEach((f, i) => bell(f, t + i * .075, .1)),
  rose: t => { bell(1047, t, .1, .7); bell(1568, t + .06, .08, .8); }, bad: t => { tone(196, t, .35, .16, 'triangle'); tone(185, t + .13, .45, .14, 'triangle'); }, tap: t => tone(880, t, .05, .035, 'sine', out, .1),
  win: t => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { bell(f, t + i * .12, .13, 1.6); if (i > 2) bell(f / 2, t + i * .12, .07, 1.6); }), lose: t => [523, 466, 392, 349].forEach((f, i) => bell(f, t + i * .2, .1, 1.4)), promo: t => [659, 831, 988, 1319, 1661].forEach((f, i) => bell(f, t + i * .07, .1, 1.3)),
};
export function sfx(n) { if (!S.sound) return; try { if (ctx()) FX[n]?.(A.currentTime + .01); } catch { /* без звук */ } }
export function buzz(p) { if (!S.haptics) return; try { if (window.Android?.vibrate) window.Android.vibrate(Array.isArray(p) ? p.reduce((a, b) => a + b, 0) : p); else navigator.vibrate?.(p); } catch { /* няма вибрация */ } }
// Бавна мелодия в пентатоника; всеки такт се измисля в движение
const CH = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]], SC = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7, 1318.5];
let bar = 0, at = 0, last = 3;
function sched() {
  if (!A || document.hidden) return; while (at < A.currentTime + 1.2) { const c = CH[bar >> 1 & 3], q = .56; c.forEach((f, i) => { tone(f / 2, at + i * .03, 3.4, .045, 'triangle', mus, 0); }); for (let i = 0; i < 6; i++) if (i % 3 === 0 || Math.random() < .5) { last = Math.max(0, Math.min(7, last + Math.round((Math.random() - .5) * 4))); const f = SC[last], t = at + i * q + Math.random() * .012; tone(f, t, 1.8, .06 + Math.random() * .02, 'sine', mus, 0); tone(f * 3.01, t, .4, .009, 'sine', mus, 0); } at += 6 * q; bar++; }
}
export function music(on) { S.music = on; clearInterval(timer); if (!on) { if (A) mus.gain.linearRampToValueAtTime(0, A.currentTime + .6); return; } if (!ctx()) return; at = A.currentTime + .1; mus.gain.cancelScheduledValues(A.currentTime); mus.gain.linearRampToValueAtTime(.75, A.currentTime + 2); sched(); timer = setInterval(sched, 400); }
export const wake = () => { if (S.music && !timer) music(true); else if (A?.state === 'suspended' && !document.hidden) A.resume(); };
document.addEventListener('visibilitychange', () => { if (!A) return; if (document.hidden) A.suspend(); else { A.resume(); at = Math.max(at, A.currentTime + .1); } });
