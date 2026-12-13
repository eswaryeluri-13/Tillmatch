const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

test('CURRENT BEHAVIOUR: history and bounds', () => {
  const db = {orders: ['28/12/2021', '30/01/2022', '15/03/2022'].map((date, id) => ({id, date}))};
  const list = filters => orders.list(db, filters).map(order => order.id);
  assert.deepEqual(list({}), [1, 0, 2]);
  assert.deepEqual(list({from: '2022-01-01', to: '2022-01-31'}), [1, 0, 2]);
  assert.deepEqual(list({from: '2022-01-30', to: '2022-03-15'}), []);
  assert.equal(dates.normalizeDateKey('2021-12-28'), '28/12/2021');
  assert.equal(dates.normalizeDateKey('28/12/2021'), '28/12/2021');
});

function account() {
  return {
    customers: [{id: 1, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01}],
    nextSettlementId: 1
  };
}

test('CURRENT BEHAVIOUR: numeric and text settlements', () => {
  const numeric = ledger.recordSettlement(account(), 1, 500);
  const text = ledger.recordSettlement(account(), 1, '500');
  assert.deepEqual([numeric.customer.totalSettled, numeric.customer.balance], [1700, 732.01]);
  assert.deepEqual([text.customer.totalSettled, text.customer.balance], ['1200500', -1198067.99]);
  assert.equal(text.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero, negative and nonnumeric amounts', () => {
  for (const amount of [0, -10]) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
  const invalid = ledger.recordSettlement(account(), 1, 'abc');
  assert.equal(invalid.ok, true);
  assert.equal(invalid.customer.totalSettled, '1200abc');
  assert.ok(Number.isNaN(invalid.customer.balance));
});
