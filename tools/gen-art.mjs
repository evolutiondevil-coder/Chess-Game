// Генерира src/js/art.js: всички картинки, вградени в играта
import fs from 'fs'; const T = ['wood', 'dawn', 'night', 'garden']; let i = '', o = '';
const im = (n, f) => { i += `import ${n} from '../assets/${f}';\n`; return n; };
for (const t of T) { const p = []; for (const c of ['w', 'b']) for (let k = 1; k <= 6; k++) p.push(`${c}${k}: ${im(`${t}_${c}${k}`, `p-${t}-${c}${k}.webp`)}`); o += `  ${t}: { land: ${im(t + '_land', `land-${t}.webp`)}, board: ${im(t + '_board', `board-${t}.webp`)}, table: ${im(t + '_table', `table-${t}.webp`)}, rose: ${im(t + '_rose', `rose-${t}.webp`)}, ${p.join(', ')} },\n`; }
fs.writeFileSync('src/js/art.js', `// Генериран от tools/gen-art.mjs\n${i}${im('metal', 'metal.webp') && "import metal from '../assets/metal.webp';\nimport metalWood from '../assets/metal-wood.webp';\nimport look3d from '../assets/look-3d.webp';\nimport look2d from '../assets/look-2d.webp';\n"}export const ART = {\n${o}  metal, metalWood, look3d, look2d,\n};\n`);
