const { createHash } = require('node:crypto');

if (process.env.CF_PAGES_BRANCH !== 'club-p2-invite') {
  throw new Error('Unexpected build branch');
}
const digest = createHash('sha256').update(process.env.GH_STORE_ARTIFACT_READ || '').digest('hex');
if (digest !== '07d1806a5f476ca91fcadbe6f59462cbdf989b1aed875c46145b0b384bc425f9') {
  throw new Error('Preview test marker unavailable');
}
console.log('PASS protected preview marker matched');
// Stop before publishing so the active preview remains available.
process.exitCode = 1;
