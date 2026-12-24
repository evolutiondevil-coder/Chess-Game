import pw from '/opt/node22/lib/node_modules/playwright/index.js'; import esbuild from 'esbuild'; import fs from 'fs';
const r = await esbuild.build({ entryPoints: ['tools/bake-page.js'], bundle: true, write: false, format: 'iife', loader: { '.json': 'json' } });
const font = f => fs.readFileSync(`node_modules/@fontsource/yeseva-one/files/yeseva-one-${f}-400-normal.woff2`).toString('base64');
const css = `<style>@font-face{font-family:"Yeseva One";src:url(data:font/woff2;base64,${font('latin')})}</style><p style="font-family:'Yeseva One'">abc</p>`;
const T = ['wood', 'dawn', 'night', 'garden'], jobs = {}; const only = process.argv[2] && new RegExp(process.argv[2]);
for (const t of T) { jobs[`land-${t}.webp`] = `land:${t}`; jobs[`board-${t}.webp`] = `board:${t}`; jobs[`table-${t}.webp`] = `table:${t}`; jobs[`rose-${t}.webp`] = `rose:${t}`; for (let k = 1; k <= 6; k++) for (const c of [0, 1]) jobs[`p-${t}-${c ? 'b' : 'w'}${k}.webp`] = `sprite:${t}:${k}:${c}`; }
jobs['metal.webp'] = 'metal'; jobs['metal-wood.webp'] = 'metal:wood'; jobs['icon-bg.png'] = 'icon:bg:432'; jobs['icon-fg.png'] = 'icon:fg:432';
let sum = 0; fs.mkdirSync('src/assets', { recursive: true });
const queue = Object.entries(jobs).filter(([f]) => !only || only.test(f)).sort((a, b) => /^p-/.test(a[0]) - /^p-/.test(b[0]));
// Няколко браузъра паралелно: рисуването е софтуерно и бавно
await Promise.all(Array.from({ length: 4 }, async () => {
  const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage();
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => !/GPU|GL Driver/.test(m.text()) && console.log(m.text().slice(0, 500)));
  await p.setContent(css); await p.addScriptTag({ content: r.outputFiles[0].text });
  for (let q; (q = queue.shift());) { const d = await p.evaluate(x => window.bake(x), q[1]), buf = Buffer.from(d.split(',')[1], 'base64'); fs.writeFileSync('src/assets/' + q[0], buf); sum += buf.length; }
  await b.close();
}));
console.log('общо', sum / 1024 | 0, 'KB');
