// Overlay the accepted Staging bundle in its temporary output directory.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
function build() {
  const bundle = require('../orders/store/build.cjs').build();
  const css = fs.readFileSync(path.join(__dirname, 'photo.css'));
  const name = 'styles/photo.' + crypto.createHash('sha256').update(css).digest('hex').slice(0,16) + '.css';
  fs.writeFileSync(path.join(bundle.out, name), css);
  const page = path.join(bundle.out, 'index.html');
  fs.writeFileSync(page, fs.readFileSync(page,'utf8').replace('</head>', '<link rel="stylesheet" href="./'+name+'">\n</head>'));
  bundle.files.push(name);
  return bundle;
}
module.exports = {build};
if (require.main === module) console.log(build().out);
