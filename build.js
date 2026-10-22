// Copy only the public app; retain existing files without deleting anything.
const fs = require('node:fs');
const path = require('node:path');
const out = path.join(__dirname, 'dist');
fs.mkdirSync(out, { recursive: true });
for (const name of ['index.html', 'app.js', 'styles.css', 'manifest.json', 'sw.js', 'icon-192.png', 'icon-512.png']) {
  fs.copyFileSync(path.join(__dirname, name), path.join(out, name));
}
fs.copyFileSync(path.join(__dirname, 'index.html'), path.join(out, 'demo.html'));
console.log('Built dist/index.html and dist/demo.html');
