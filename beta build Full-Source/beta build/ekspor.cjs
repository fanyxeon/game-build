// Jalankan dengan "node ekspor.cjs" dari folder proyek. Hanya memakai modul bawaan Node.js.
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const license = read('vendor/three-LICENSE.txt');
const html = read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) =>
    '<style>\n' + read(file) + '\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
    const header = file === 'vendor/three.js' ? '/*\n' + license + '\n*/\n' : '';
    const js = read(file).replace(/<\/script/gi, '<\\/script');
    return '<script>\n' + header + js + '\n</script>';
  });
const target = path.join(__dirname, 'dist', 'Lembah-Peri-3D-v8-edit.html');
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, html);
console.log('Selesai — ' + target);
