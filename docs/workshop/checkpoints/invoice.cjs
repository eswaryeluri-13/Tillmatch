const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// In-memory fixtures. The stored lines have HSN codes and omit gstRate.
const cases = [
  ['1001 mixed slabs', [[140, 2, '0902'], [165, 2, '0713']], '', 676.90, 719.80, 109.80, 0],
  ['5% and 12% without coupon', [[100, 1, '1006'], [100, 1, '0904']], '', 217, 236, 36, 0],
  ['1002 SAVE10', [[640, 1, '1006'], [190, 2, '1512']], 'SAVE10', 963.90, 1083.24, 183.60, 120.36],
  ['1004 capped SAVE10', [[1120, 2, '1508']], 'SAVE10', 2194.50, 2378.88, 403.20, 264.32],
  ['1008 control', [[140, 1, '0902'], [180, 2, '2106']], '', 590, 590, 90, 0]
];
for (const [name, basket, coupon, billed, printed, tax, discount] of cases) {
  test('CURRENT BEHAVIOUR: ' + name, () => {
    const items = basket.map(([price, qty, hsn], id) => ({
      id, price, qty, hsn, sku: 'SKU-' + id, name: 'Sample ' + id
    }));
    const checkout = pricing.computeTotals(items, coupon);
    const receipt = invoice.computeInvoiceFigures({items, coupon});
    assert.equal(checkout.total, billed);
    assert.deepEqual([receipt.total, receipt.tax, receipt.discount], [printed, tax, discount]);
    assert.deepEqual(receipt.rows.map(row => row.gstPercent), items.map(() => 18));
  });
}
