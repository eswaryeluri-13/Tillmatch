const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { readLedger, readCredits, reconcile, paise } = require('../src/match.js');
const example = name => fs.readFileSync(path.join(__dirname, '../examples', name), 'utf8');
const ledger = () => readLedger(JSON.parse(example('ledger.json')));
const credits = () => readCredits(example('credits.csv'));

test('includes UPI repayments and completed sales only', () => {
  assert.deepEqual(ledger().map(x => x.id), ['O-301','O-302','O-303','O-304','O-305','O-306','S-81']);
});
test('matches explicit IDs and balances both sides in paise', () => {
  const r = reconcile(ledger(), credits());
  assert.equal(r.matched, 289000);
  assert.equal(r.expected, 388000);
  assert.equal(r.received, 369900);
  assert.equal(r.rows.filter(x => x.status === 'matched').length, 3);
});
test('clashing same-amount receipts wait for human confirmation', () => {
  const r = reconcile(ledger(), credits());
  assert.deepEqual(r.rows.find(x => x.id === 'O-302').candidates, ['UPI-8102']);
  assert.equal(r.rows.find(x => x.id === 'O-303').status, 'ambiguous');
  const reviewed = reconcile(ledger(), credits(), new Map([['O-303', 'UPI-8102']]));
  assert.equal(reviewed.rows.find(x => x.id === 'O-302').status, 'missing');
  assert.equal(reviewed.rows.find(x => x.id === 'O-303').status, 'confirmed');
});
test('an explicit reference with a different amount stays in conflict', () => {
  const r = reconcile(ledger(), credits());
  assert.equal(r.rows.find(x => x.id === 'O-304').status, 'conflict');
  assert(r.unpaired.some(x => x.id === 'UPI-8104'));
});
