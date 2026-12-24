// Нова версия: npm run release -- 1.1.0 "Какво е ново" "И още нещо"
// Вдига номера, сглобява играта и записва release/version.json. С --keep се презаписва текущата версия.
import fs from 'fs'; import crypto from 'crypto'; import { execFileSync } from 'child_process';
const args = process.argv.slice(2), keep = args.includes('--keep'), rest = args.filter(a => a !== '--keep'), [ver, ...notes] = keep ? [null, ...rest] : rest, f = 'src/js/version.js', cur = fs.readFileSync(f, 'utf8');
const VERSION = cur.match(/VERSION = '([^']+)'/)[1], CODE = +cur.match(/CODE = (\d+)/)[1];
if (!keep && !/^\d+\.\d+\.\d+$/.test(ver || '')) { console.error(`Напиши номер на версията, например: npm run release -- 1.1.0 "Нови задачи"\nСегашната е ${VERSION}.`); process.exit(1); }
if (!keep && !notes.length) { console.error('Напиши поне едно изречение какво е новото. То се показва на телефона.'); process.exit(1); }
const v = keep ? VERSION : ver, code = keep ? CODE : CODE + 1; fs.writeFileSync(f, `export const VERSION = '${v}';\nexport const CODE = ${code};\n`);
execFileSync('node', ['tools/build.mjs'], { stdio: 'inherit' }); const html = fs.readFileSync('release/tsaritsa.html'), J = 'release/version.json', old = fs.existsSync(J) ? JSON.parse(fs.readFileSync(J)) : {};
const out = { version: v, code, notes: notes.length ? notes : old.notes || [], sha256: crypto.createHash('sha256').update(html).digest('hex'), size: html.length, minShell: old.minShell || 1 }; fs.writeFileSync(J, JSON.stringify(out, null, 2) + '\n'); console.log(`Версия ${v} (${code}) е готова в release/. Качи я в клона main, за да стигне до телефона.`);
