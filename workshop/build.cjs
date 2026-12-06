// Build from the local starter after applying docs/workshop/all-three-tickets.patch.
const fs = require('node:fs');
const path = require('node:path');
const source = process.argv[2];
if (!source) throw Error('Usage: node workshop/build.cjs <patched ShopLedger directory>');
const starter = path.resolve(source);
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const local = name => read(path.join(__dirname, name));
const libNames = ['pricing', 'coupons', 'tax', 'dates', 'inventory', 'ledger', 'orders', 'invoice'];
const files = [...libNames.map(name => 'lib/' + name), 'routes/orders', 'routes/customers'];
const factories = files.map(id =>
  JSON.stringify(id) + ': function(require, module, exports) {\n' + read(path.join(starter, id + '.js')) + '\n}'
);
const {tax, coupons, inventory} = require(path.join(starter, 'config.js'));
const config = {tax, coupons, inventory, shop: {
  name: 'ShopLedger · Demo store', address: 'Workshop sample', phone: '—', gstin: '—', stateCode: 'Maharashtra'
}};
const script = [
  '(() => {', 'const publicConfig = ' + JSON.stringify(config) + ';',
  'const factories = {\n' + factories.join(',\n') + '\n};',
  local('runtime.js'), local('fixtures.js'), local('desk.js'), '})();'
].join('\n').replace(/<\/script/gi, '<\\/script');
const html = local('desk.html').replace('/* WORKSHOP_CSS */', () => local('desk.css'))
  .replace('/* WORKSHOP_JS */', () => script);
const dest = path.join(__dirname, '..', 'release', 'workshop');
fs.mkdirSync(dest, {recursive: true});
fs.writeFileSync(path.join(dest, 'index.html'), html);
