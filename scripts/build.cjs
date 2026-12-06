const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
let html = read('src/shell.html');
for (const [marker, body] of [
  ['STYLE', read('src/style.css')], ['ENGINE', read('src/match.js')],
  ['LEDGER', JSON.stringify(JSON.parse(read('examples/ledger.json')))],
  ['BANK', JSON.stringify(read('examples/credits.csv'))], ['APP', read('src/app.js')]
]) html = html.replace('/* ' + marker + ' */', () => body);
fs.mkdirSync(path.join(root, 'release'), {recursive:true});
fs.writeFileSync(path.join(root, 'release', 'Tillmatch.html'), html);
