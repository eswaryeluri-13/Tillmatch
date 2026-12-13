const {test} = require('node:test');
const assert = require('node:assert/strict');
const {reconcileShift, readLedger, readCredits, paise, cells, canApply} = require('../src/match.js');

const date = '2026-12-29';
const entry = (id = 'O-1', amount = 10000) => ({id, amount, date, type: 'Sale'});
const credit = (id = 'B', amount = 10000, ref = 'O-1', paid = date) =>
  ({id, date: paid, amount, ref});
const adjustment = (id, amount, kind = 'refund', original = 'B') =>
  ({id, date, amount, ref: '', kind, original});
const approve = (...ids) => new Map([['O-1', ids]]);
const review = (bank, approval) => reconcileShift([entry()], bank, approval);

test('a referenced split still requires operator confirmation', () => {
  const bank = [credit('A', 3000), credit('B', 7000)];
  const draft = review(bank);
  assert.equal(draft.rows[0].status, 'split');
  assert.equal(draft.allocated, 0);
  assert.equal(draft.complete, false);
  const final = review(bank, approve('A', 'B'));
  assert.equal(final.complete, true);
  assert.equal(final.rows[0].status, 'confirmed');
  assert.deepEqual(final.rows[0].receipts, ['A', 'B']);
  assert.equal(final.matched, 10000);
  assert.equal(final.allocated, 10000);
  assert.equal(final.unpaired.length, 0);
});

test('a partial approval reserves money without marking the sale closed', () => {
  const bank = [credit('A', 3000), credit('B', 7000)];
  const progress = review(bank, approve('A'));
  const [row] = progress.rows;
  assert.equal(row.status, 'partial');
  assert.deepEqual(row.receipts, ['A']);
  assert.equal(row.receipt, null);
  assert.equal(row.applied, 3000);
  assert.equal(row.remaining, 7000);
  assert.equal(progress.allocated, 3000);
  assert.equal(progress.matched, 0);
  assert.equal(progress.complete, false);
  assert.deepEqual(progress.unpaired.map(c => c.id), ['B']);
  assert.deepEqual(row.candidates, ['B']);
  assert(canApply(row, progress.unpaired[0]));
});

test('a short referenced payment exposes evidence without allocating it', () => {
  const {rows, allocated} = review([credit('B', 9900)]);
  assert.equal(rows[0].status, 'partial');
  assert.equal(rows[0].remaining, 10000);
  assert.equal(allocated, 0);
});

test('approving a split involving an unreferenced credit preserves both receipt identities', () => {
  const r = review([credit('B', 7000), credit('X', 3000, '')], approve('X', 'B'));
  assert.equal(r.complete, true);
  assert.equal(r.rows[0].receipts.length, 2);
});

test('choosing one of two payments on a repeated reference leaves a bank exception', () => {
  const bank = [credit('first'), credit('second')];
  assert.equal(review(bank).rows[0].status, 'duplicate');
  const r = review(bank, approve('first'));
  assert.equal(r.matched, 10000);
  assert.equal(r.complete, false);
  assert.deepEqual(r.unpaired.map(c => c.id), ['second']);
});

test('removing a decision restores all candidates without mutating the input', () => {
  const bank = Object.freeze([Object.freeze(credit('B', 5000)), Object.freeze(credit('C', 5000))]);
  const original = review(bank);
  const approvals = approve('B', 'C');
  review(bank, approvals);
  approvals.clear();
  assert.deepEqual(review(bank, approvals), original);
});

test('a single equal unreferenced credit needs operator approval', () => {
  const bank = [credit('B', 10000, '')];
  assert.equal(review(bank).rows[0].status, 'suggested');
  assert.equal(review(bank, approve('B')).complete, true);
});

test('same-date ambiguity is preserved across sales and repayments', () => {
  const ledger = [entry(), {...entry('S-7'), type: 'Khata repayment'}];
  const bank = [credit('B', 10000, '')];
  assert.deepEqual(reconcileShift(ledger, bank).rows.map(r => r.status), ['ambiguous', 'ambiguous']);
  const r = reconcileShift(ledger, bank, approve('B'));
  assert.deepEqual(r.rows.map(row => row.status), ['confirmed', 'missing']);
});

test('one receipt cannot satisfy two independent partial approvals', () => {
  const approvals = new Map([['O-1', ['B']], ['O-2', ['B']]]);
  assert.throws(() => reconcileShift([entry(), entry('O-2')], [credit('B', 1000, '')], approvals));
});

for (const [name, bank, approvals] of [
  ['over-allocation', [credit('A', 6000), credit('B', 4500)], approve('A', 'B')],
  ['duplicate selection', [credit('B', 3500)], approve('B', 'B')],
  ['unknown receipt', [credit('B', 3500)], approve('absent')],
  ['unknown ledger entry', [credit('B', 3500)], new Map([['O-99', ['B']]])],
  ['empty selection', [], approve()],
  ['another entry’s credit', [credit('B', 900, 'O-99')], approve('B')],
  ['already paired reference', [credit()], approve('B')],
  ['empty approval string', [credit('B', 900)], new Map([['O-1', '']])],
  ['debit as a receipt', [credit(), adjustment('D', 1000)], approve('D')],
  ['fully reversed payment', [credit(), adjustment('D', 10000)], approve('B')],
  ['payment before sale', [credit('B', 10000, '', '2026-12-28')], approve('B')],
  ['payment eight days late', [credit('B', 10000, 'O-1', '2027-01-06')], approve('B')]
]) test('reject ' + name, () => assert.throws(() => review(bank, approvals)));

for (const ref of ['O-1', '']) {
  const description = ref ? 'referenced' : 'unreferenced';
  for (const [label, paid] of [['one day', '2026-12-30'], ['seven days', '2027-01-05']]) {
    test(description + ' payment delayed by ' + label + ' needs confirmation', () => {
      const bank = [credit('B', 10000, ref, paid)];
      const r = review(bank);
      assert.equal(r.rows[0].status, 'delayed');
      assert.deepEqual(r.rows[0].candidates, ['B']);
      assert.equal(r.matched, 0);
      assert.equal(review(bank, approve('B')).complete, true);
    });
  }
}

test('receipt before sale is retained as conflicting evidence', () => {
  const r = review([credit('B', 10000, 'O-1', '2026-12-28')]);
  assert.equal(r.rows[0].status, 'conflict');
  assert.equal(canApply(r.rows[0], r.unpaired[0]), false);
});

test('late and same-day candidates sharing one amount remain ambiguous', () => {
  const r = review([credit('B', 10000, ''), credit('C', 10000, '', '2026-12-31')]);
  assert.equal(r.rows[0].status, 'ambiguous');
  assert.deepEqual(r.rows[0].candidates, ['B', 'C']);
});

test('a refund reduces the available cash even when listed before the credit', () => {
  const bank = [adjustment('F', 125), credit()];
  const r = review(bank);
  assert.equal(r.rows[0].status, 'partial');
  assert.equal(r.received, 9875);
  assert.equal(r.credits[0].netAmount, 9875);
  assert.equal(r.credits[0].adjustments[0].id, 'F');
  const after = review(bank, approve('B'));
  assert.equal(after.rows[0].remaining, 125);
  assert.equal(after.allocated, 9875);
  assert.equal(after.complete, false);
});

test('a refund plus replacement payment can close a sale with explicit review', () => {
  const bank = [credit(), adjustment('F', 125), credit('C', 125)];
  const r = review(bank, approve('B', 'C'));
  assert.equal(r.complete, true);
  assert.equal(r.matched, 10000);
  assert.equal(r.received, r.matched);
});

test('refund-adjusted exact totals cannot bypass operator review', () => {
  const bank = [credit('B', 10500), adjustment('F', 500)];
  assert.equal(review(bank).matched, 0);
  assert.equal(review(bank, approve('B')).complete, true);
});

test('full reversal blocks the sale and leaves a trace', () => {
  const r = review([credit(), adjustment('D', 10000, 'reversal')]);
  assert.equal(r.rows[0].status, 'reversed');
  assert.equal(r.received, 0);
  assert.equal(r.credits[0].adjustments.length, 1);
  assert.equal(r.allocated, 0);
  assert.equal(r.complete, false);
});

test('multiple adjustments net to exactly zero with no floating residual', () => {
  const r = review([credit(), adjustment('x', 3333), adjustment('y', 6667, 'reversal')]);
  assert.equal(r.received, 0);
  assert.equal(r.rows[0].status, 'reversed');
});

test('an adjustment outside this shift is an identifiable negative bank exception', () => {
  const r = review([adjustment('D', 1800), credit('A')]);
  assert.equal(r.unpaired[0].netAmount, -1800);
  assert.equal(r.received, 8200);
  assert.equal(r.complete, false);
});

for (const [name, bank] of [
  ['adjustment before payment', [credit(), {...adjustment('F', 10), date: '2026-01-01'}]],
  ['adjustment referencing another adjustment', [adjustment('F', 10), adjustment('G', 1, 'refund', 'F')]],
  ['credit referencing itself as an adjustment', [adjustment('B', 10)]],
  ['excessive cumulative refund', [credit(), adjustment('X', 5000), adjustment('Y', 5001)]],
  ['contradictory adjustment reference', [credit(), {...adjustment('X', 5000), ref: 'O-2'}]],
  ['non-integer paise', [credit('B', 0.5)]],
  ['negative receipt', [credit('B', -100)]],
  ['unsafe individual amount', [credit('B', Number.MAX_SAFE_INTEGER + 1)]],
  ['unsafe sum', [credit('x', Number.MAX_SAFE_INTEGER), credit('y', 1)]],
  ['duplicate bank ID', [credit(), credit()]],
  ['invalid date', [credit('B', 10000, '', '2025-02-29')]],
  ['unsupported kind', [{...credit(), kind: 'transfer'}]],
  ['missing original', [adjustment('X', 10, 'reversal', '')]],
  ['original attached to ordinary credit', [{...credit(), original: 'X'}]]
]) test('invalid bank data refuses ' + name, () => assert.throws(() => review(bank)));

test('distinct ledger IDs required even on restored data', () => {
  assert.throws(() => reconcileShift([entry(), entry()], []), /Repeated/);
});

test('empty register is never a completed shift', () => {
  assert.equal(reconcileShift([], []).complete, false);
});

test('legacy input and extended bank columns can coexist', () => {
  const bank = readCredits('date,amount,receipt,ledger_ref,kind,original\n29/12/2026,100,B,O-1,,\n2026-12-30,5,R,,Refund,B');
  assert.equal(bank[1].kind, 'refund');
  assert.equal(review(bank).received, 9500);
});

test('reordered headers map adjustment types and escaped IDs', () => {
  const bank = readCredits('receipt,kind,original,date,amount,ledger_ref\n"R,1",credit,,2026-12-29,13.40,\nX,reversal,"R,1",2026-12-29,13.40,');
  assert.equal(bank[1].original, 'R,1');
  assert.equal(review(bank).received, 0);
  assert.deepEqual(cells('one,"two ""quoted""",'), ['one', 'two "quoted"', '']);
});

for (const [label, text] of [
  ['duplicate header', 'receipt,receipt,date,amount,ledger_ref'],
  ['unrecognized header', 'date,amount,receipt,ledger_ref,other'],
  ['unknown action', 'date,amount,receipt,ledger_ref,kind\n2026-01-01,1,B,,foo'],
  ['refund without target', 'date,amount,receipt,ledger_ref,kind\n2026-01-01,1,B,,refund'],
  ['unmatched quote', 'date,amount,receipt,ledger_ref\n"2026-01-01,1,B,']
]) test('bank reader rejects ' + label, () => assert.throws(() => readCredits(text)));

test('non-scalar values cannot masquerade as money', () => {
  assert.throws(() => paise([1]));
});

test('10,000 sales and credits with varied references conserve money in both orders', t => {
  const orders = Array.from({length: 10000}, (_, i) =>
    ({id: i, paymentMode: 'upi', date, total: i + 1}));
  const bank = orders.map((order, i) => credit('B' + i, order.total * 100, i % 2 ? '' : 'O-' + i));
  const start = performance.now();
  const ledger = readLedger({orders});
  const r = reconcileShift(ledger, bank);
  t.diagnostic('10,000 entries per side, ledger import + reconciliation in ' + (performance.now() - start).toFixed(1) + 'ms');
  assert.equal(r.matched, 2500000000);
  assert.equal(r.unpaired.length, 5000);
  assert.equal(r.allocated + r.unpaired.reduce((n,c) => n + c.netAmount, 0), r.received);
  assert.equal(r.allocated + r.rows.reduce((n,row) => n + row.remaining, 0), r.expected);
  assert.equal(reconcileShift(ledger.reverse(), bank.reverse()).matched, r.matched);
  assert.throws(() => readLedger({orders: orders.concat({...orders[0], id: 10000})}), /10,?000/);
});

test('dense duplicate amounts retain full ambiguity with a bounded preview', () => {
  const ledger = Array.from({length: 10000}, (_, i) => entry('O-' + i));
  const bank = ledger.map((_, i) => credit('C-' + i, 10000, ''));
  const r = reconcileShift(ledger, bank);
  assert.equal(r.rows[0].status, 'ambiguous');
  assert.equal(r.rows[0].candidateCount, 10000);
  assert.equal(r.rows[0].candidates.length, 50);
  assert.equal(r.unpaired.length, 10000);
});
