// „Твоят напредък“: какъв вид са грешките, намаляват ли и какво помага. Не пипа екрана.
// Всяка партия оставя кратък запис в S.log. Сравняват се само партии от един и същ вид (с учител или без помощ).
import { MATE } from './core.js'; import * as C from './coach.js'; import * as D from './debut.js'; import { S, save } from './store.js';

const KEEP = 30, WIN = 5, LOSS = 150; // пазени партии, партии в едно сравнение, от каква загуба се брои грешка
export const MIN = 3; // толкова партии трябват за първата картина
// go: какво помага, по ред. Предлага се първото, което още няма три рози, а накрая последното
export const KINDS = [
  { id: 'mate', title: 'Заплахи за мат', icon: 'b6', why: 'Преди всеки ход провери какво заплашва твоя цар.', go: [['lesson', 'three'], ['lesson', 'backrank'], ['lesson', 'shield'], ['set', 'm1']] },
  { id: 'hang', title: 'Фигури без защита', icon: 'w2', why: 'Преди да пуснеш фигурата, виж кой напада това поле.', go: [['lesson', 'hanging'], ['lesson', 'three'], ['eye', 'att']] },
  { id: 'gift', title: 'Пропуснати подаръци', icon: 'b2', why: 'Противникът остави фигура без защита. Питай се: мога ли да взема нещо?', go: [['lesson', 'hanging'], ['eye', 'loose'], ['set', 'free']] },
  { id: 'fork', title: 'Вилици и свръзки', icon: 'b5', why: 'Един ход напада две фигури наведнъж. Търси го за себе си и пази твоите фигури от него.', go: [['lesson', 'fork'], ['lesson', 'pin'], ['lesson', 'skewer'], ['set', 'tac']] },
  { id: 'win', title: 'Изпуснат мат', icon: 'w5', why: 'Матът беше близо. Когато нападаш, провери всички шахове.', go: [['lesson', 'mate'], ['lesson', 'backrank'], ['set', 'm1']] },
  { id: 'rest', title: 'Други грешки', icon: 'w4', why: 'Преди да местиш, помисли как ще отговори противникът.', go: [['lesson', 'three'], ['lesson', 'plan'], ['set', 'tac']] }];
export const OPEN = { id: 'open', title: 'Началото', icon: 'w3', why: 'Центърът, фигурите и рокадата още чакат след десетия ход.', go: [['lesson', 'opening'], ['lesson', 'italian'], ['debut', '']] };
const kindOf = id => id === 'open' ? OPEN : KINDS.find(k => k.id === id);

// Какъв вид грешка е ходът. p е позицията преди него, list са оценките на всички ходове. null: не е грешка
export function kind(p, m, u, list) {
  const e = list?.find(x => x.move === u), top = list?.[0]; if (!e || list.length < 2) return null; const loss = top.score - e.score, near = MATE - 200;
  if (top.score > near) return e.score < near && MATE - top.score <= 3 && e.score < 900 ? 'win' : null; // мат до два хода; при огромна преднина не се брои
  if (loss < LOSS || top.score < -700 || e.score > 700) return null; if (e.score < -near) return 'mate';
  const best = C.motifs(p, p.find(top.move)), r = e.pv?.[1]; let R = null, q = null; if (r) { q = p.clone(); q.make(q.find(u)); const x = q.find(r); if (x) R = C.motifs(q, x); }
  const lost = C.drops(p, m), two = T => !!T && !!(T.fork || T.pin || T.skewer);
  if (best.capture?.gain >= 200 && lost < 150) return 'gift'; if (R?.capture?.gain > 50 || lost >= 150) return 'hang'; return two(R) || two(best) ? 'fork' : 'rest';
}
export const fresh = () => ({ n: 0, good: 0, k: {} });
// Записва един свой ход
export function note(log, p, m, u, list) {
  const e = list?.find(x => x.move === u); if (!e || list.length < 2) return null; const g = C.grade(list[0].score - e.score, list[0].score, e.score), k = kind(p, m, u, list);
  log.n++; if (g === 'best' || g === 'good') log.good++; if (k) log.k[k] = (log.k[k] || 0) + 1; return k;
}
// Целите на началото след десетия ход: 0..3. -1, ако партията е твърде кратка
export const opening = (moves, me) => { if (moves.length < 20) return -1; const g = D.goals(moves.slice(0, 20), me); return g.center + (g.out >= D.NEED) + g.castled; };
// Затваря партията. o: { id, d, mode, lv, me, moves, r }
export function add(log, o) {
  if (!log || log.n < 6 || S.log.some(x => x.id === o.id)) return false; S.log.push({ id: o.id, d: o.d, m: o.mode, lv: o.lv, r: o.r, n: log.n, good: log.good, k: log.k, o: opening(o.moves, o.me) }); if (S.log.length > KEEP) S.log.splice(0, S.log.length - KEEP); save(); return true;
}

const sum = (a, f) => a.reduce((n, x) => n + f(x), 0), per = (a, f) => a.length ? 20 * sum(a, f) / sum(a, x => x.n) : 0;
// Картината: последните партии срещу предишните. rows са само видовете, които са се случвали
export function look(log = S.log) {
  const last = log.slice(-10), mode = sum(last, x => x.m === 'solo') * 2 >= last.length && last.length ? 'solo' : 'coach', all = log.filter(x => x.m === mode), w = all.length < 4 ? all.length : Math.min(WIN, all.length >> 1), now = all.slice(all.length - w), was = all.length < 4 ? [] : all.slice(all.length - 2 * w, all.length - w);
  const rows = KINDS.map(k => { const f = x => x.k[k.id] || 0, a = sum(was, f), b = sum(now, f), ra = per(was, f), rb = per(now, f); return { id: k.id, title: k.title, was: a, now: b, rate: rb, trend: !was.length || !a && !b ? '' : rb <= ra * .7 && b < a ? 'down' : rb >= ra * 1.4 && b > a ? 'up' : 'same' }; }).filter(r => r.was || r.now).sort((x, y) => y.now - x.now || y.was - x.was);
  const pct = a => a.length ? Math.round(100 * sum(a, x => x.good) / sum(a, x => x.n)) : null, goals = a => { const l = a.filter(x => x.o >= 0); return l.length ? sum(l, x => x.o) / l.length : null; }, open = goals(now);
  const first = rows.filter(r => r.id !== 'rest' && r.now >= 2)[0] || (open !== null && open < 2 ? { id: 'open' } : null) || rows.filter(r => r.now)[0] || null;
  return { mode, total: all.length, enough: all.length >= MIN, w, now, was, rows, open, openWas: goals(was), focus: first?.id || null, good: pct(now), before: pct(was), games: all.slice(-10).map(x => ({ ...x, pct: Math.round(100 * x.good / x.n) })) };
}
// Какво помага срещу този вид грешка сега: [вид, кое]
export const advice = id => { const k = kindOf(id); return { ...k, to: k.go.find(([t, x]) => t === 'lesson' && S.lessons[x] !== 3) || k.go[k.go.length - 1] }; };
// Едно изречение за най-важната промяна
export function word(v) {
  const d = v.rows.filter(r => r.trend === 'down').sort((a, b) => (b.was - b.now) - (a.was - a.now))[0], up = v.rows.find(r => r.trend === 'up'), low = s => s[0].toLowerCase() + s.slice(1);
  if (d) return `„${d.title}“ се случват по-рядко: преди ${d.was}, сега ${d.now}.`; if (!v.rows.some(r => r.now)) return 'В последните партии няма нито една голяма грешка. Чудесно!';
  if (up) return `Сега внимавай повече за ${low(up.title)}.`; return v.was.length ? 'Грешките са почти колкото преди. Един урок ще помогне да намалеят.' : 'Това е началото. След още няколко партии ще се вижда и какво се променя.';
}
