// Връзка с нишката на двигателя (ако браузърът я забрани, смята на място)
import CODE from 'worker:./worker.js';
import { handle } from './worker.js';
let w = null, id = 0, dead = false; const wait = new Map();
function start() {
  try { w = new Worker(URL.createObjectURL(new Blob([CODE], { type: 'text/javascript' }))); w.onmessage = e => { const r = wait.get(e.data.id); wait.delete(e.data.id); r?.ok(e.data); }; w.onerror = () => { dead = true; for (const [, r] of wait) r.ok(handle(r.q)); wait.clear(); }; } catch { dead = true; }
}
export function ask(q) {
  if (!w && !dead) start();
  if (dead) return new Promise(r => setTimeout(() => r(handle(q)), 30));
  return new Promise(ok => { const i = ++id; wait.set(i, { ok, q }); w.postMessage({ ...q, id: i }); });
}
// Прекъсва дълго смятане (например при изход от партия)
export function abort() { if (w && wait.size) { w.terminate(); w = null; wait.clear(); } }
