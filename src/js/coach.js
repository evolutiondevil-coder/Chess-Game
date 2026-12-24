// Треньорът: чете позицията и я обяснява с думи.
import { Position, VAL, MATE, P, N, B, R, Q, K, mFrom, mTo, mPromo, mFlag, nm, uci, rankOf, fileOf } from './core.js';

export const NAME = ['', 'пешка', 'кон', 'офицер', 'топ', 'царица', 'цар'];
const DEF = ['', 'пешката', 'коня', 'офицера', 'топа', 'царицата', 'царя'];        // „нападаш коня“
const SUB = ['', 'пешката', 'конят', 'офицерът', 'топът', 'царицата', 'царят'];    // „конят напада“
const YOUR = ['', 'твоята пешка', 'твоя кон', 'твоя офицер', 'твоя топ', 'твоята царица', 'твоя цар'];
const PTS = [0, 1, 3, 3, 5, 9, 0];
export const pts = p => PTS[p & 7];
const cap = s => s[0].toUpperCase() + s.slice(1);
const pawns = n => n === 1 ? '1 точка' : `${n} точки`;
const list = a => a.length < 2 ? a[0] : a.slice(0, -1).join(', ') + ' и ' + a[a.length - 1];
export const side = c => c ? 'черните' : 'белите';

// Какво печели `by`, ако е на ход: незащитени или зле защитени фигури
export function hanging(p, victim) {
  const q = new Position(p.fen()), by = victim ^ 1, out = []; if (q.side !== by) { if (q.inCheck(victim)) return out; q.side = by; q.ep = -1; }
  const best = new Map();
  for (const m of q.legal()) { const c = q.captured(m); if (!c || (c & 7) === K) continue; const g = q.see(m); if (g > 50) { const t = mFlag(m) === 2 ? mTo(m) + (by ? 16 : -16) : mTo(m), o = best.get(t); if (!o || g > o.gain) best.set(t, { sq: t, piece: c, from: mFrom(m), attacker: q.b[mFrom(m)], gain: g, move: m, free: !q.attackers(t, victim).length }); } }
  return [...best.values()].sort((a, b) => b.gain - a.gain);
}

// Кон, офицер, топ или царица, които никой не пази
export const loose = (p, c) => { const o = []; for (let s = 0; s < 120; s++) { if (s & 0x88) continue; const v = p.b[s], t = v & 7; if (v && v >> 3 === c && t > P && t < K && !p.attackers(s, c).length) o.push(s); } return o; };
export const mateIn1 = p => p.legal().find(m => { p.make(m); const r = p.inCheck() && !p.hasLegal(); p.unmake(); return r; }) || 0;
// Заплашва ли противникът мат, ако сега му дадем още един ход
export function mateThreat(p) { if (p.inCheck()) return 0; const q = new Position(p.fen()); q.side ^= 1; q.ep = -1; q.rehash(); return q.kings[q.side] >= 0 && q.kings[q.side ^ 1] >= 0 ? mateIn1(q) : 0; }

const pinDirs = [15, 17, -15, -17, 1, -1, 16, -16];
export function motifs(p, m) {
  // Позиция преди хода -> списък от идеи, които ходът постига
  const us = p.side, them = us ^ 1, f = mFrom(m), t = mTo(m), pc = p.b[f], ty = pc & 7, tag = {}, c = p.captured(m);
  const hangBefore = hanging(p, us);
  tag.capture = c ? { piece: c, gain: p.see(m), free: !p.attackers(t, them).length } : null; tag.castle = mFlag(m) === 3; tag.promo = mPromo(m); tag.ep = mFlag(m) === 2;
  tag.saved = hangBefore.find(h => h.sq === f) || null;
  if (!p.make(m)) return tag;
  const np = p.b[t], nt = np & 7; tag.check = p.inCheck(); tag.mate = tag.check && !p.hasLegal(); tag.stale = !tag.check && !p.hasLegal();
  const ch = tag.check ? p.attackers(p.kings[them], us) : []; tag.double = ch.length > 1; tag.discover = tag.check && !ch.includes(t);
  // Вилица: движената фигура напада две ценни цели
  const safe = !p.legal().some(x => mTo(x) === t && p.see(x) > 0), hit = [];
  for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const v = p.b[s]; if (v && v >> 3 === them && p.attackers(s, us).includes(t)) { const vt = v & 7; if (vt === K || VAL[vt] > VAL[nt] + 50 || (vt > P && !p.attackers(s, them).length)) hit.push({ sq: s, piece: v }); } }
  if (hit.length > 1 && safe) tag.fork = hit;
  // Свръзка и рентген по линия
  if (safe && (nt === B || nt === R || nt === Q)) for (const d of pinDirs) {
    const dg = Math.abs(d) === 15 || Math.abs(d) === 17; if ((nt === B && !dg) || (nt === R && dg)) continue;
    let s = t + d, a = -1; while (!(s & 0x88)) { const v = p.b[s]; if (v) { if (a < 0) { if (v >> 3 === us) break; a = s; } else { if (v >> 3 === them) { const va = p.b[a] & 7, vb = v & 7; if (vb === K && va > P) tag.pin = { front: a, back: s, absolute: true }; else if (va === K && vb > P && VAL[vb] >= 300) tag.skewer = { front: a, back: s }; else if (VAL[vb] > VAL[va] && vb >= R && va > P && va !== nt) tag.pin ||= { front: a, back: s, absolute: false }; else if (VAL[va] > VAL[vb] + 50 && VAL[va] > VAL[nt] && vb > P) tag.skewer ||= { front: a, back: s }; } break; } } s += d; }
  }
  tag.threat = hanging(p, them).filter(h => !tag.check)[0] || null; tag.hang = hanging(p, us)[0] || null; tag.safe = safe;
  tag.develop = (ty === N || ty === B) && rankOf(f) === (us ? 7 : 0) && rankOf(t) !== (us ? 7 : 0);
  tag.center = [51, 52, 67, 68].includes(t) && ty === P; tag.pawnFar = ty === P && (us ? 7 - rankOf(t) : rankOf(t)) >= 5;
  tag.openfile = ty === R && fileOf(f) !== fileOf(t) && ![0, 1, 2, 3, 4, 5, 6, 7].some(r => (p.b[r * 16 + fileOf(t)] & 7) === P);
  p.unmake(); return tag;
}

// Едно изречение: защо този ход е добър
export function whyGood(p, m, score = 0) {
  const T = motifs(p, m), us = p.side, them = us ^ 1, t = mTo(m), ty = p.b[mFrom(m)] & 7, at = s => DEF[p.b[s] & 7] || DEF[K];
  if (T.mate) return 'Това е мат! Царят е нападнат и няма къде да избяга.';
  if (score > MATE - 200) return `Това води до мат в ${Math.ceil((MATE - score) / 2)} ${Math.ceil((MATE - score) / 2) === 1 ? 'ход' : 'хода'}.`;
  if (T.promo) return `Пешката стига до края и разцъфва в ${T.promo === Q ? 'царица' : NAME[T.promo]}!`;
  if (T.fork) return `Вилица! ${cap(SUB[ty])} напада едновременно ${list(T.fork.slice(0, 3).map(h => DEF[h.piece & 7]))}, а противникът може да спаси само едното.`;
  if (T.discover) return 'Открит шах! Една фигура се отмества и отваря линията за друга зад нея.';
  const mt = mateThreat(p); if (mt && p.make(m)) { const still = mateIn1(p); p.unmake(); if (!still) return `Спираш заплахата за мат на ${nm(mTo(mt))}. Това беше най-важното.`; }
  if (T.capture && T.capture.gain > 50) return T.capture.free ? `Взимаш ${DEF[T.capture.piece & 7]} безплатно, защото никой не го пази.`.replace('го пази', (T.capture.piece & 7) === P || (T.capture.piece & 7) === Q ? 'я пази' : 'го пази') : `Печелиш материал: взимаш ${DEF[T.capture.piece & 7]} (${pawns(PTS[T.capture.piece & 7])}), а рискуваш по-малко.`;
  if (T.skewer) return `Рентген! Нападаш ${at(T.skewer.front)}, а зад нея стои ${SUB[p.b[T.skewer.back] & 7]}. Когато първата фигура се отмести, взимаш втората.`;
  if (T.pin) return `Свръзка! ${cap(SUB[p.b[T.pin.front] & 7])} не ${T.pin.absolute ? 'може' : 'иска'} да мръдне, защото зад него стои ${SUB[p.b[T.pin.back] & 7]}.`.replace('зад него', (p.b[T.pin.front] & 7) === Q || (p.b[T.pin.front] & 7) === P ? 'зад нея' : 'зад него');
  if (T.saved) return `Спасяваш ${YOUR[T.saved.piece & 7]}, защото противникът щеше да ${(T.saved.piece & 7) === P || (T.saved.piece & 7) === Q ? 'я' : 'го'} вземе.`;
  if (T.castle) return 'Рокада! Царят се скрива на сигурно, а топът влиза в играта.';
  if (T.capture && T.capture.gain >= -50) return `Равностойна размяна: даваш и взимаш фигури с почти еднаква стойност.`;
  if (T.check) return 'Шах! Противникът е длъжен да реагира, а ти водиш играта.';
  if (T.threat && T.threat.gain > 150) return `Заплашваш да вземеш ${DEF[T.threat.piece & 7]} на ${nm(T.threat.sq)}.`;
  if (T.develop) return `Развиваш ${DEF[ty]}. В началото изкарвай конете и офицерите, за да участват в играта.`;
  if (T.center) return 'Пешката заема центъра. Който държи центъра, има повече място за фигурите си.';
  if (T.openfile) return 'Топът застава на отворена линия без пешки, където е най-силен.';
  if (T.pawnFar) return 'Пешката е близо до последния ред. Още малко и става царица!';
  if (ty === K && endgame(p)) return 'В края на играта царят е силна фигура, така че го приближаваш към центъра.';
  if (ty === P) return 'Пешката печели място и отваря път за другите фигури.';
  return `${cap(SUB[ty])} отива на по-активно място, откъдето пази повече квадрати.`;
}
const endgame = p => { let n = 0; for (let s = 0; s < 120; s++) if (!(s & 0x88)) { const t = p.b[s] & 7; if (t > P && t < K) n += PTS[t]; } return n <= 14; };

// Защо ходът е грешка: какво ще отговори противникът (reply е uci)
export function whyBad(p, m, replyU, loss) {
  const us = p.side, before = hanging(p, us), T = motifs(p, m), ty = p.b[mFrom(m)] & 7, out = { text: '', arrow: null, squares: [] };
  if (T.stale) return { text: 'Внимание, пат! Противникът няма ход, но не е под шах, и партията завършва наравно.', arrow: null, squares: [] };
  if (!p.make(m)) return out; const r = p.find(replyU); if (!r) { p.unmake(); out.text = 'Има по-добър ход.'; return out; }
  const RT = motifs(p, r), rf = p.b[mFrom(r)] & 7, rt = mTo(r), vict = p.captured(r); out.arrow = { from: mFrom(r), to: rt, color: 'threat' }; out.squares = [rt];
  if (RT.mate) out.text = `Внимание! След този ход противникът прави мат с ${DEF[rf]} на ${nm(rt)}.`;
  else if (vict && RT.capture.gain > 50) {
    const moved = rt === mTo(m), v = vict & 7, was = before.some(h => h.sq === rt), she = v === P || v === Q;
    out.text = moved ? `Там ${SUB[v]} ще бъде ${she ? 'взета' : 'взет'}. ${cap(SUB[rf])} на противника напада този квадрат${RT.capture.free ? ' и никой не ' + (she ? 'я' : 'го') + ' пази' : ''}.` : was ? `${cap(SUB[v])} на ${nm(rt)} вече е ${she ? 'нападната' : 'нападнат'} и така остава без помощ. Противникът ще ${she ? 'я' : 'го'} вземе.` : `Така оставяш ${YOUR[v]} на ${nm(rt)} без защита и ${SUB[rf]} ще ${she ? 'я' : 'го'} вземе.`;
  } else if (RT.fork) out.text = `Противникът може да направи вилица с ${DEF[rf]} на ${nm(rt)} и да нападне ${list(RT.fork.slice(0, 2).map(h => DEF[h.piece & 7]))} едновременно.`;
  else if (RT.promo) out.text = 'Така пускаш вражеската пешка да стане царица.';
  else if (RT.pin) out.text = `Противникът ще върже ${YOUR[p.b[RT.pin.front] & 7]} на ${nm(RT.pin.front)} и той няма да може да се движи спокойно.`.replace('и той', [P, Q].includes(p.b[RT.pin.front] & 7) ? 'и тя' : 'и той');
  else if (loss > 5000) out.text = `Този ход пуска противника към мат. Силният му отговор е ${SUB[rf]} на ${nm(rt)}.`;
  else if (RT.threat && RT.threat.gain > 150) out.text = `След отговора на противника (${SUB[rf]} на ${nm(rt)}) ще бъде трудно да запазиш ${YOUR[RT.threat.piece & 7]}.`;
  else out.text = `Силният отговор на противника е ${SUB[rf]} на ${nm(rt)} и позицията ти се влошава.`;
  p.unmake(); return out;
}

// Какво направи противникът с последния си ход (p е позицията преди хода му)
export function explainEnemy(p, m) {
  const T = motifs(p, m), us = p.side ^ 1, t = mTo(m), ty = p.b[mFrom(m)] & 7, c = p.captured(m) & 7; const o = { text: '', arrow: null, danger: [] };
  p.make(m); const h = hanging(p, us), chk = p.inCheck(), mt = mateThreat(p), mp = mt ? DEF[p.b[mFrom(mt)] & 7] : ''; p.unmake();
  const act = c ? `Противникът взе ${YOUR[c]} на ${nm(t)} с ${DEF[ty]}.` : T.castle ? 'Противникът направи рокада и скри царя си.' : T.promo ? 'Вражеската пешка стана царица!' : `Противникът премести ${DEF[ty]} на ${nm(t)}.`;
  o.act = act; if (chk) { o.text = `${act} Шах! Трябва да спасиш царя: премести го, закрий линията или вземи нападателя.`; return o; }
  if (mt) { o.danger = [p.kings[us]]; o.arrow = { from: mFrom(mt), to: mTo(mt), color: 'threat' }; o.text = `${act} Внимание, заплашва мат с ${mp} на ${nm(mTo(mt))}!`; return o; }
  const real = h.filter(x => x.gain >= 100);
  if (real.length) { const x = real[0], v = x.piece & 7, she = v === P || v === Q; o.danger = real.slice(0, 2).map(y => y.sq); o.arrow = { from: x.from, to: x.sq, color: 'threat' }; o.text = `${act} Внимание, ${SUB[v]} ти на ${nm(x.sq)} е ${she ? 'нападната' : 'нападнат'} от ${DEF[x.attacker & 7]}${x.free ? ' и е без защита' : ''}.`; return o; }
  o.text = act; return o;
}

const material = (p, us) => { let n = 0; for (let i = 0; i < 120; i++) if (!(i & 0x88) && p.b[i] && (p.b[i] & 7) !== K) n += VAL[p.b[i] & 7] * (p.b[i] >> 3 === us ? 1 : -1); return n; };
// Съвет според фазата на играта
export function tip(p, ply) {
  const us = p.side, h = us ? 112 : 0, b = p.b, mine = (s, t) => b[s] === (t | us << 3);
  const undeveloped = [1, 2, 5, 6].filter(f => mine(h + f, f === 1 || f === 6 ? N : B)).length, home = p.kings[us] === h + 4, can = p.castle & (us ? 12 : 3);
  if (ply < 2) return 'Започни с пешка към центъра. Ходовете e4 и d4 са любими на шахматистите.';
  if (ply < 24) {
    if (undeveloped >= 3) return ['Изкарай конете и офицерите. Всяка фигура, която стои вкъщи, не помага.', 'Конете обичат центъра: от c3 и f3 пазят най-много квадрати.'.replace('c3 и f3', us ? 'c6 и f6' : 'c3 и f3'), 'Старай се да не местиш една и съща фигура два пъти, докато другите още чакат.'][(ply >> 1) % 3];
    if (home && can && undeveloped <= 2) { const l = p.legal().find(m => mFlag(m) === 3); return l ? 'Можеш да направиш рокада! Докосни царя и го премести с две полета към топа.' : 'Подготви рокада: освободи квадратите между царя и топа.'; }
    if (undeveloped) return 'Почти всички фигури са в игра. Изкарай и последните.';
  }
  if (endgame(p)) { for (let s = 0; s < 120; s++) if (!(s & 0x88) && mine(s, P)) return 'Това е краят на играта. Придвижвай пешките напред и използвай царя активно.'; return 'Притисни вражеския цар към ръба на дъската, там матът е най-лесен.'; }
  return ['Преди всеки ход се питай: какво иска противникът и кои мои фигури са без защита?', 'Провери по ред: мога ли да дам шах, да взема нещо, да нападна нещо?', 'Коя твоя фигура прави най-малко? Намери ѝ по-добро място.', 'Когато имаш повече фигури, размените са в твоя полза.'][(ply >> 1) % (material(p, us) >= 200 ? 4 : 3)];
}

// Колко материал губи ходът: най-скъпата фигура под удар след него минус взетото
export function drops(p, m) { const us = p.side, c = VAL[p.captured(m) & 7] || 0; p.make(m); const h = hanging(p, us)[0]; p.unmake(); return (h ? h.gain : 0) - c; }
// Трябва ли учителят да спре този ход
export const serious = (p, m, g, loss) => g === 'blunder' || g === 'weak' && loss > 180 || g !== 'best' && loss > 90 && drops(p, m) >= 150;

// Царицата излиза твърде рано
export const earlyQueen = (p, m, ply) => { const h = p.side ? 112 : 0; return ply < 14 && (p.b[mFrom(m)] & 7) === Q && !p.captured(m) && [1, 2, 5, 6].filter(f => p.b[h + f] === ((f === 1 || f === 6 ? N : B) | p.side << 3)).length >= 3; };

export const describe = (p, m) => { const f = p.b[mFrom(m)] & 7; return mFlag(m) === 3 ? 'рокада' : `${NAME[f]} на ${nm(mTo(m))}`; };
export { SUB, DEF, YOUR, cap, list };

// Оценка на хода спрямо най-добрия
export function grade(loss, best, score) {
  if (best > MATE - 200 && score < MATE - 200) return score > 500 ? 'ok' : 'miss';
  if (loss <= 12) return 'best'; if (loss <= 50) return 'good'; if (loss <= 110) return 'ok'; if (loss <= 220) return 'weak'; return 'blunder';
}
