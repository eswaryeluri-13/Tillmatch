// Synthetic ground truth for a mixed shift. Times cover import and matching,
// excluding fixture generation, assertions, rendering and network activity.
const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
const {readLedger, readCredits, reconcileShift} = require('../src/match.js');

const orders = [];
const transactions = [];
const approvals = new Map();
const expectedRows = new Map();
const totals = {expected: 0, received: 0, matched: 0, allocated: 0};
for (let block = 0; block < 1000; block++) {
  const base = 10000 + block * 1000;
  const sale = i => 'O-' + (block * 10 + i);
  const receipt = i => 'B-' + block + '-' + i;
  function add(index, amount, link, day = '2026-12-06', kind = 'credit', original = '') {
    transactions.push([day, (amount / 100).toFixed(2), receipt(index), link, kind, original].join(','));
  }
  function expectRow(i, status, amount, applied, receipts = []) {
    orders.push({id: block * 10 + i, paymentMode: 'upi', date: '06/12/2026', total: (amount / 100).toFixed(2)});
    expectedRows.set(sale(i), {status, applied, remaining: amount - applied, receipts});
  }

  add(0, base, sale(0));
  expectRow(0, 'matched', base, base, [receipt(0)]);
  add(1, base, sale(1), '2026-12-08');
  approvals.set(sale(1), [receipt(1)]);
  expectRow(1, 'confirmed', base, base, [receipt(1)]);
  add(2, base - 700, sale(2));
  add(3, 700, sale(2));
  approvals.set(sale(2), [receipt(2), receipt(3)]);
  expectRow(2, 'confirmed', base, base, [receipt(2), receipt(3)]);
  add(4, 1000, sale(3));
  approvals.set(sale(3), [receipt(4)]);
  expectRow(3, 'partial', base, 1000, [receipt(4)]);
  add(5, base, sale(4));
  add(6, base, '', '2026-12-07', 'reversal', receipt(5));
  expectRow(4, 'reversed', base, 0);
  add(7, base, sale(5));
  add(8, base, sale(5));
  expectRow(5, 'duplicate', base, 0);
  add(9, base + 1, '');
  expectRow(6, 'ambiguous', base + 1, 0);
  expectRow(7, 'ambiguous', base + 1, 0);
  expectRow(8, 'missing', base, 0);
  expectRow(9, 'missing', base, 0);

  totals.expected += 10 * base + 2;
  totals.received += 6 * base + 1001;
  totals.matched += 3 * base;
  totals.allocated += 3 * base + 1000;
}

function run(label, ledger, bank) {
  const json = JSON.stringify({orders: ledger});
  const csv = ['date,amount,receipt,ledger_ref,kind,original', ...bank].join('\n');
  const start = performance.now();
  const result = reconcileShift(readLedger(JSON.parse(json)), readCredits(csv), approvals);
  const elapsed = performance.now() - start;
  assert.equal(result.rows.length, 10000);
  assert.equal(bank.length, 10000);
  assert.equal(result.complete, false);
  assert.equal(result.unpaired.length, 3000);
  for (const [key, amount] of Object.entries(totals)) assert.equal(result[key], amount, key);
  for (const {id, status, receipts, remaining, applied} of result.rows) {
    assert.deepEqual({status, receipts, remaining, applied}, expectedRows.get(id), id);
  }
  assert.equal(result.allocated + result.unpaired.reduce((total, c) => total + c.netAmount, 0), result.received);
  assert.equal(result.allocated + result.rows.reduce((total, row) => total + row.remaining, 0), result.expected);
  console.log(label + ' · 10,000 ledger entries + 10,000 bank movements, 3,000 approvals, 10,000 rows verified in ' +
    elapsed.toFixed(1) + ' ms of import and reconciliation.');
}

run('Original order', orders, transactions);
run('Reverse order', orders.reverse(), transactions.reverse());
