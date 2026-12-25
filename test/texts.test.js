import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
// Играта говори на всеки: без обръщения само в женски или само в мъжки род
const BAD = ['добре дошъл', 'добре дошла', 'готова', 'готов', 'сама', 'сам', 'уверена', 'уверен', 'внимателна', 'внимателен', 'сигурна', 'сигурен', 'нейното', 'неговото', 'приятелка', 'победителка', 'победител', 'шахматистка', 'играчка', 'моето момиче', 'по-силна\\.', 'сладка', 'мила', 'мили', 'скъпа', 'скъпи', 'научила', 'научил', 'направила', 'направил', 'успяла', 'успял', 'спечелила', 'спечелил', 'загубила', 'загубил', 'видяла', 'видял', 'избрала', 'избрал', 'играла', 'играл', 'могла', 'могъл', 'искала', 'искал', 'решила', 'решил'];
test('обръщението е неутрално по пол', () => {
  const re = new RegExp(`(?<![а-яА-Я-])(${BAD.join('|')})(?![а-яА-Я])`, 'gi'), hits = [];
  for (const f of ['app', 'game', 'school', 'lessons', 'coach', 'ui', 'update', 'store', 'worker', 'draw', 'habit', 'eye', 'miss', 'train', 'mini', 'arena', 'debut', 'begin', 'famous', 'guess', 'grow', 'progress']) { const t = fs.readFileSync(`src/js/${f}.js`, 'utf8').replace(/^\s*\/\/.*$/gm, ''); for (const m of t.matchAll(re)) hits.push(`${f}: …${t.slice(Math.max(0, m.index - 40), m.index + 30).replace(/\n/g, ' ')}…`); }
  assert.deepEqual(hits.filter(h => !/армията ти по-силна/.test(h)), []);
});
