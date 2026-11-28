// Run in the customer repository. Only release.json entries enter the static output.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const manifest = require('./release.json');
const root = path.resolve(process.argv[2] || '.');
const out = path.resolve(process.argv[3] || 'pages-output');
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const files = new Map();

for (const [name, digest] of Object.entries(manifest)) {
  const data = fs.readFileSync(path.join(root, name));
  if (hash(data) !== digest) throw new Error('Release digest mismatch: ' + name);
  files.set(name, data);
}

const script = [...files.keys()].find(name => /^scripts\/store\.[a-f0-9]+\.js$/.test(name));
const oldGate = "const measurementEnabled=liveStore;";
const newGate = `const cloudflareStore = location.origin === 'https://charlie-boutique-store.pages.dev' &&
  ['/', '/index', '/index.html'].includes(location.pathname);
const measurementEnabled=liveStore || cloudflareStore;`;

function replaceOnce(source, from, to) {
  if (source.split(from).length !== 2) throw new Error('Unexpected release reference: ' + from);
  return source.replace(from, to);
}
const updatedScript = replaceOnce(files.get(script).toString(), oldGate, newGate);
const updatedPath = 'scripts/store.' + hash(updatedScript).slice(0, 16) + '.js';
files.delete(script);
files.set(updatedPath, updatedScript);
files.set('index.html', replaceOnce(files.get('index.html').toString(), script, updatedPath));
files.set('_headers', fs.readFileSync(path.join(__dirname, '_headers')));

// A pre-existing directory might contain old or private files. Never publish it.
fs.mkdirSync(out);
for (const [name, data] of files) {
  const destination = path.join(out, name);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, data);
}
console.log('Prepared ' + files.size + ' Cloudflare Pages files.');
