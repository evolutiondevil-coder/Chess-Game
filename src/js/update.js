// Обновяване: при стартиране сравнява версията с тази в GitHub
import { VERSION, CODE } from './version.js';
const BASE = 'https://raw.githubusercontent.com/evolutiondevil-coder/Chess-Game/main/release/';
export { VERSION, CODE };
export const native = () => window.Android && typeof window.Android.saveUpdate === 'function';
export async function check() {
  try { const r = await fetch(BASE + 'version.json?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store' }); if (!r.ok) return null; const v = await r.json(); return v && Number.isInteger(v.code) && v.code > CODE && /^[0-9a-f]{64}$/.test(v.sha256 || '') ? { ...v, needApk: native() && window.Android.shell() < (v.minShell || 1) } : null; } catch { return null; }
}
export async function install(v, onProgress) {
  const r = await fetch(BASE + 'tsaritsa.html?v=' + v.code, { cache: 'no-store' }); if (!r.ok || !r.body) throw Error('Няма връзка с GitHub'); const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onProgress(Math.min(.99, n / v.size)); }
  const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  if (crypto.subtle) { const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(x => x.toString(16).padStart(2, '0')).join(''); if (h !== v.sha256) throw Error('Файлът пристигна непълен'); }
  if (native()) { const e = window.Android.saveUpdate(new TextDecoder().decode(buf), v.code, v.sha256); if (e) throw Error(e); onProgress(1); setTimeout(() => window.Android.restart(), 500); return 'restart'; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'text/html' })); a.download = 'Tsaritsa.html'; a.click(); onProgress(1); return 'file';
}
export const apkUrl = BASE + 'Tsaritsa.apk';
