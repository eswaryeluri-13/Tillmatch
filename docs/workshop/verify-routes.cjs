// Usage: node verify-routes.cjs /path/to/patched-starter
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {once} = require('node:events');

async function verify(app) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  async function request(route, body, expected = 200) {
    const options = body === undefined ? {} : {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)
    };
    const response = await fetch(base + route, {...options, signal: AbortSignal.timeout(5000)});
    assert.equal(response.status, expected, route);
    return response.headers.get('content-type').includes('json') ? response.json() : response.text();
  }
  const products = () => request('/api/products');
  try {
    const audit = await request('/api/reports/gst-reconciliation');
    assert.equal(audit.totalChecked, 8);
    assert.equal(audit.mismatchCount, 0);
    const invoice = await request('/orders/1002/invoice');
    assert.match(invoice, /₹963\.90/);
    assert.match(invoice, /₹45\.90/);
    console.log('Invoice: eight orders reconcile, and #1002 prints the billed total and GST.');

    const january = await request('/api/orders?from=2022-01-01&to=2022-01-31');
    assert.deepEqual(january.map(order => order.id), [1004, 1003, 1002]);
    const orders = await request('/api/orders');
    assert.equal(orders[0].id, 1008);
    const accounts = () => request('/api/customers');
    const before = await accounts();
    const customer = before.customers.find(row => row.balance === 1232.01 && row.totalSettled === 1200);
    assert.ok(customer, 'Expected the original workshop account');
    const settle = '/api/customers/' + customer.id + '/settle';
    await request(settle, {amount: 'bad'}, 400);
    assert.deepEqual(await accounts(), before);
    const payment = await request(settle, {amount: '500'}, 201);
    assert.equal(payment.settlement.amount, 500);
    const after = await accounts();
    const updated = after.customers.find(row => row.id === customer.id);
    assert.equal(updated.balance, 732.01);
    assert.equal(updated.totalSettled, 1700);
    assert.equal(after.settlements[0].id, payment.settlement.id);
    console.log('History and khata: January order, rejected payment, persisted balance and receipt verified.');

    for (const sku of ['DRY-001', 'SPC-001']) {
      const readProduct = async () => (await products()).find(product => product.sku === sku);
      const initial = await readProduct();
      assert.equal(initial.sellable, 1);
      const buy = qty => ({items: [{id: initial.id, qty}], status: 'pending'});
      await request('/api/orders', buy(2), 409);
      assert.deepEqual(await readProduct(), initial);
      const sale = await request('/api/orders', buy(1), 201);
      const sold = await readProduct();
      assert.equal(sold.sellable, 0);
      assert.equal(sold.stock, initial.stock - 1);
      assert.equal(sold.reserved, initial.reserved);
      await request('/api/orders', buy(1), 409);
      const cancel = '/api/orders/' + sale.id + '/cancel';
      await request(cancel, {});
      await request(cancel, {}, 400);
      assert.deepEqual(await readProduct(), initial);
    }
    const original = await request('/api/orders/1007');
    assert.equal(original.status, 'pending');
    const start = await products();
    const cancelled = await request('/api/orders/1007/cancel', {});
    assert.equal(cancelled.status, 'cancelled');
    const restored = await products();
    for (const product of start) {
      const units = original.items.filter(line => line.id === product.id).reduce((sum,line) => sum + line.qty, 0);
      const result = restored.find(row => row.id === product.id);
      assert.equal(result.stock, product.stock + units);
      assert.equal(result.reserved, product.reserved);
    }
    await request('/api/orders/1007/cancel', {}, 400);
    assert.deepEqual(await products(), restored);
    console.log('Stock: both last units sell, held stock stays reserved, and #1007 restores each line once.');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

function runCopy(source) {
  const dependencies = path.join(source, 'node_modules');
  if (!fs.existsSync(path.join(dependencies, 'express'))) throw Error('Install the workshop dependencies in the supplied starter first.');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'shopledger-route-test-'));
  try {
    for (const name of ['config.js', 'server.js', 'routes', 'lib', 'data']) {
      fs.cpSync(path.join(source, name), path.join(temp, name), {recursive: true});
    }
    const result = spawnSync(process.execPath, [__filename, '--verify-copy'], {
      cwd: temp, env: {...process.env, NODE_PATH: dependencies}, stdio: 'inherit', timeout: 45000
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 0, 'ShopLedger route verification failed');
  } finally {
    fs.rmSync(temp, {recursive: true, force: true});
  }
}

if (process.argv[2] === '--verify-copy' &&
    path.dirname(process.cwd()) === os.tmpdir() && path.basename(process.cwd()).startsWith('shopledger-route-test-')) {
  verify(require(path.join(process.cwd(), 'server.js'))).catch(error => {console.error(error); process.exitCode = 1;});
} else if (process.argv.length === 3 && process.argv[2] !== '--verify-copy') {
  runCopy(path.resolve(process.argv[2]));
} else {
  console.error('Usage: node verify-routes.cjs /path/to/patched-starter');
  process.exitCode = 1;
}
