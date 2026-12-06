// Run the starter's own Express handlers in this tab. Reads are snapshots, and
// only a call to store.write commits a change, as with the starter's JSON store.
let database;
const handlers = new Map();
const router = {
  get(path, handler) { handlers.set('GET ' + path, handler); },
  post(path, handler) { handlers.set('POST ' + path, handler); }
};
const memoryStore = {
  read() { return structuredClone(database); },
  write(next) { database = structuredClone(next); },
  appendAudit(db, action, detail) { db.auditLog.push({action, detail}); }
};
const cache = new Map([
  ['config', publicConfig], ['lib/store', memoryStore], ['express', {Router: () => router}]
]);
function loadModule(id) {
  if (cache.has(id)) return cache.get(id);
  const module = {exports: {}};
  const resolve = name => {
    if (name.startsWith('../')) return loadModule(name.slice(3));
    if (name.startsWith('./')) return loadModule(id.split('/')[0] + '/' + name.slice(2));
    return loadModule(name);
  };
  factories[id](resolve, module, module.exports);
  cache.set(id, module.exports);
  return module.exports;
}
loadModule('routes/orders');
loadModule('routes/customers');
const invoice = loadModule('lib/invoice');
const inventory = loadModule('lib/inventory');
function runRoute(key, {params = {}, body = {}, query = {}} = {}) {
  let status = 200;
  let result;
  const response = {
    status(code) { status = code; return this; },
    json(payload) { result = payload; }
  };
  handlers.get(key)({params, body, query}, response);
  if (status >= 400) throw Error(result.error);
  return result;
}
