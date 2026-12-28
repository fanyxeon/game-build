// Merakit HTML v8 dari kode sumber asli.
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const read = file => fs.readFileSync(path.resolve(__dirname, file), 'utf8').replace(/\r\n/g, '\n');
const input = ['art.js', 'hud.js', 'game.js'].map(read).join('');
const threeDir = path.resolve(path.dirname(require.resolve('three')), '..');
const bundle = esbuild.buildSync({
  stdin: { contents: input, sourcefile: 'vista.bundle.js', resolveDir: __dirname, loader: 'js' },
  bundle: true,
  minify: true,
  write: false
}).outputFiles[0].text;
const html = read('template.html') + '/*\n' + read(path.join(threeDir, 'LICENSE')) + '*/\n'
  + bundle + '</script></html>\n';
const target = path.join(__dirname, 'dist', 'Lembah-Peri-3D-v8.html');
fs.mkdirSync(path.dirname(target), {recursive:true});
fs.writeFileSync(target, html);
console.log('Selesai — ' + target);
