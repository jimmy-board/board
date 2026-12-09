// Writes the binary assets the build needs (fonts and the two board photos) to the exact paths
// standalone.css expects. They are stored in tools/embed-assets.json as base64 because the repo is
// edited through the GitHub web editor, which cannot upload binary files.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const bundle = JSON.parse(fs.readFileSync(path.join(__dirname, 'embed-assets.json'), 'utf8'));

for (const [target, b64] of Object.entries(bundle)) {
    const dest = path.join(root, target);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const buf = Buffer.from(b64, 'base64');
    fs.writeFileSync(dest, buf);
    console.log(target, buf.length, 'bytes');
}
console.log('done');
