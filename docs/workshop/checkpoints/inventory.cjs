const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

const item = {id: 1, sku: 'SPC-001', name: 'Chilli', hsn: '0904', price: 220, qty: 1};
test('CURRENT BEHAVIOUR: last unit, excess and zero', () => {
  for (const product of [{id: 1, stock: 1, reserved: 0}, {id: 1, stock: 4, reserved: 3}]) {
    assert.equal(inventory.getSellableStock(product), 1);
    const accepted = [1, 2, 0].map(qty => inventory.check([product], [{...item, qty}]).ok);
    assert.deepEqual(accepted, [false, false, true]);
  }
});

test('CURRENT BEHAVIOUR: reserve and cancel a pending order', () => {
  const product = {id: 1, stock: 4, reserved: 3};
  const db = {products: [product], orders: [{id: 7, status: 'pending', items: [item]}]};
  const counts = () => [product.stock, product.reserved];
  assert.deepEqual(counts(), [4, 3]);
  inventory.reserve(db.products, [item]);
  assert.deepEqual(counts(), [3, 3]);
  assert.equal(orders.cancel(db, 7).ok, true);
  assert.deepEqual(counts(), [3, 3]);
  assert.equal(orders.cancel(db, 7).ok, false);
  assert.deepEqual(counts(), [3, 3]);
});
