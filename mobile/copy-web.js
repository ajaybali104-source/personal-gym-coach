/* Copy the root web app into mobile/www so the native wrapper bundles the
 * latest build. Run before `cap sync`. */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const WWW = path.join(__dirname, 'www');
const FILES = ['index.html', 'app.js', 'styles.css', 'gym-demo.js', 'manifest.webmanifest', 'sw.js'];

fs.mkdirSync(WWW, { recursive: true });
for (const f of FILES) fs.copyFileSync(path.join(ROOT, f), path.join(WWW, f));

// icons/
const iconsSrc = path.join(ROOT, 'icons');
const iconsDst = path.join(WWW, 'icons');
fs.mkdirSync(iconsDst, { recursive: true });
for (const f of fs.readdirSync(iconsSrc)) fs.copyFileSync(path.join(iconsSrc, f), path.join(iconsDst, f));

console.log('Copied web app into mobile/www (' + (FILES.length) + ' files + icons).');
