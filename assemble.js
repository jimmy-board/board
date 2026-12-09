// Writes ./index.html (the file GitHub Pages serves) from the esbuild output in build/.
// Run the esbuild step first: see BUILD.md.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = __dirname;
const css = fs.readFileSync(path.join(root, 'build/app.css'), 'utf8');
let js = fs.readFileSync(path.join(root, 'build/app.js'), 'utf8');
js = js.split('</script').join('<\\/script');
const head = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Jimmy</title><style>';
const html = head + css + '</style></head><body><div id="root"></div><script>' + js + '</script></body></html>';
const out = html + '\n';
fs.writeFileSync(path.join(root, 'index.html'), out);
const sha = crypto.createHash('sha256').update(out).digest('hex');
console.log('wrote index.html', out.length, 'bytes');
console.log('sha256', sha);
