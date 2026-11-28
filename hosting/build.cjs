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

// A pre-existing directory might contain old or private files. Never publish it.
fs.mkdirSync(out);
for (const [name, data] of files) {
  const destination = path.join(out, name);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, data);
}
console.log('Prepared ' + files.size + ' Cloudflare Pages files.');
