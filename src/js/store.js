// Запазен прогрес и настройки (само на това устройство)
const KEY = 'tsaritsa.v1';
const DEF = { name: '', gift: { from: '', text: '', to: '', seen: true }, first: true, tipZoom: false, look: 0, theme: 'wood', view: '3d', sound: true, music: false, haptics: true, quality: 'high', petals: true,
  help: { warn: true, colors: true, threats: true, ask: true }, ask: { lv: 0, run: 0, n: 0 }, eye: {}, mini: {}, debut: {}, fame: {}, log: [], miss: [], pend: [], fixed: 0, lessons: {}, puzzles: {}, daily: {}, levels: {}, coachLevel: 1, soloLevel: 1, row: 0, game: null, played: 0, best: 0, skipVersion: '' };
// Началните стойности се копират, за да не ги променя самата игра
const merge = (def, s) => { const d = JSON.parse(JSON.stringify(def)), o = { ...d }; for (const k in s) o[k] = d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]) && s[k] && typeof s[k] === 'object' ? { ...d[k], ...s[k] } : s[k]; return o; };
let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* няма достъп до паметта */ }
export const S = merge(DEF, raw || {});
if (raw && !raw.theme) S.theme = 'dawn'; // преди „Класика“ играта започваше със „Зора“
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* играта работи и без запис */ } };
export const reset = () => { const keep = { name: S.name, gift: S.gift, theme: S.theme, view: S.view, look: S.look, tipZoom: S.tipZoom, first: false }; for (const k in S) delete S[k]; Object.assign(S, merge(DEF, keep)); save(); };

// Точки -> етап на розата (1..8)
const STEP = [0, 8, 24, 48, 84, 130, 190, 270];
export const points = () => Object.values(S.lessons).reduce((a, n) => a + 2 + n, 0) + Object.keys(S.puzzles).length + S.fixed + 2 * [...Object.values(S.mini), ...Object.values(S.debut), ...Object.values(S.fame)].reduce((a, n) => a + n, 0) + Object.values(S.eye).reduce((a, e) => a + Math.min(8, e.best || 0), 0) + Object.entries(S.levels).reduce((a, [l, r]) => a + (r.w ? l * 5 + Math.min(4, r.w - 1) : 0), 0);
export const stage = (p = points()) => { let i = 0; while (i < 7 && p >= STEP[i + 1]) i++; const a = STEP[i], b = STEP[i + 1] ?? STEP[7]; return { n: i + 1, p, next: i < 7 ? b - p : 0, k: i < 7 ? (p - a) / (b - a) : 1 }; };
export const STAGE = ['', 'Семенце', 'Кълн', 'Листенце', 'Пъпка', 'Цвят', 'Бодил', 'Градинар', 'Царица'];
