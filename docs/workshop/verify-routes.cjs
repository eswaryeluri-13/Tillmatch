// Usage: node verify-routes.cjs /path/to/patched-starter
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {once} = require('node:events');

async function verifyOriginal(request) {
  const audit = await request('/api/reports/gst-reconciliation');
  assert.equal(audit.totalChecked, 8);
  assert.equal(audit.mismatchCount, 7);
  const invoice = audit.rows.find(row => row.orderId === 1002);
  assert.deepEqual([invoice.ledgerTotal, invoice.invoiceTotal, invoice.invoiceTax], [963.90, 1083.24, 183.60]);
  console.log('Original invoice: seven mismatches, #1002 printed 1083.24 against 963.90 billed.');

  const history = await request('/api/orders');
  assert.equal(history[0].id, 1004);
  const january = await request('/api/orders?from=2022-01-01&to=2022-01-31');
  assert.ok(january.some(row => row.id === 1001), 'December leaked into January');
  const accounts = await request('/api/customers');
  const customer = accounts.customers.find(row => row.balance === 1232.01 && row.totalSettled === 1200);
  const payment = await request('/api/customers/' + customer.id + '/settle', {amount: '500'}, 201);
  assert.deepEqual([payment.customer.totalSettled, payment.customer.balance], ['1200500', -1198067.99]);
  console.log('Original history: January included #1001, string payment produced -1198067.99.');

  const products = await request('/api/products');
  for (const sku of ['DRY-001', 'SPC-001']) {
    const product = products.find(row => row.sku === sku);
    assert.equal(product.sellable, 1);
    const response = await request('/api/orders', {items: [{id: product.id, qty: 1}]}, 409);
    assert.match(response.error, /out of stock/);
  }
  const order = await request('/api/orders/1007');
  assert.equal(order.status, 'pending');
  assert.ok(order.items.some(line => line.qty > 0));
  const cancelled = await request('/api/orders/1007/cancel', {});
  assert.equal(cancelled.status, 'cancelled');
  assert.deepEqual(await request('/api/products'), products);
  console.log('Original inventory: last-unit checkouts rejected, #1007 cancellation restored zero units.');
}

async function verify(app, checkBaseline) {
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
    if (checkBaseline) return await verifyOriginal(request);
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

    // One sale crosses all three tickets. Compute the expected figures independently
    // of checkout: 576 × 5% and 198 × 12% after a ten-percent discount.
    const catalogue = await products();
    const rice = catalogue.find(row => row.sku === 'GRN-001');
    const chilli = catalogue.find(row => row.sku === 'SPC-001');
    const creditSale = await request('/api/orders', {
      customerId: customer.id, paymentMode: 'khata', coupon: 'SAVE10',
      items: [{id: rice.id, qty: 1}, {id: chilli.id, qty: 1}]
    }, 201);
    assert.deepEqual(
      [creditSale.subtotal, creditSale.discount, creditSale.tax, creditSale.total],
      [860, 86, 52.56, 826.56]
    );
    const printed = await request('/orders/' + creditSale.id + '/invoice');
    assert.match(printed, /₹826\.56/);
    const saleAudit = await request('/api/reports/gst-reconciliation');
    const entry = saleAudit.rows.find(row => row.orderId === creditSale.id);
    assert.deepEqual([entry.invoiceDiscount, entry.invoiceTax, entry.invoiceTotal, entry.matched],
      [86, 52.56, 826.56, true]);
    const billed = (await accounts()).customers.find(row => row.id === customer.id);
    assert.equal(billed.balance, 1558.57);
    const remaining = (await products()).find(row => row.id === chilli.id);
    assert.deepEqual([remaining.stock, remaining.reserved, remaining.sellable], [3, 3, 0]);
    const cancelCreditSale = '/api/orders/' + creditSale.id + '/cancel';
    for (const expectedStatus of [200, 400]) {
      await request(cancelCreditSale, {}, expectedStatus);
      assert.deepEqual(await accounts(), after, 'Cancellation must reverse only the sale and preserve the payment');
      assert.deepEqual(await products(), catalogue, 'Cancellation must restore both product lines and their holds');
      assert.deepEqual(await request('/api/reports/gst-reconciliation'), audit);
    }
    console.log('Combined sale: mixed GST, coupon, printed invoice, khata debit and inventory reversal verified.');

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

function runCopy(source, original) {
  const dependencies = path.join(source, 'node_modules');
  if (!fs.existsSync(path.join(dependencies, 'express'))) throw Error('Install the workshop dependencies in the supplied starter first.');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'shopledger-route-test-'));
  try {
    for (const name of ['config.js', 'server.js', 'routes', 'lib', 'data']) {
      fs.cpSync(path.join(source, name), path.join(temp, name), {recursive: true});
    }
    const result = spawnSync(process.execPath, [__filename, '--verify-copy', original ? 'original' : 'fixed'], {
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
  verify(require(path.join(process.cwd(), 'server.js')), process.argv[3] === 'original')
    .catch(error => {console.error(error); process.exitCode = 1;});
} else if (process.argv[2] === '--original' && process.argv.length === 4) {
  runCopy(path.resolve(process.argv[3]), true);
} else if (process.argv.length === 3 && process.argv[2] !== '--verify-copy') {
  runCopy(path.resolve(process.argv[2]));
} else {
  console.error('Usage: node verify-routes.cjs [--original] /path/to/starter');
  process.exitCode = 1;
}
