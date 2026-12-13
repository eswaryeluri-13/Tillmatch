import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  readBankFile, readLedgerFile, mapBankFile, suggestMapping, templateCSV, templateJSON
} from '../src/imports.ts';

function mapped(csv: string) {
  const file = readBankFile(csv);
  return mapBankFile(file, suggestMapping(file.headers));
}

const header = 'Date,Amount,UTR\n';
const date = '2026-12-06';

test('the supplied ShopLedger and bank examples still import', () => {
  const example = (file: string) => readFileSync(join(process.cwd(), 'examples', file), 'utf8');
  const ledger = readLedgerFile(example('ledger.json'));
  assert.equal(ledger.filter(row => row.id === 'O-301').length, 1);
  assert.ok(ledger.some(row => row.id === 'S-81'));
  assert.equal(mapped(example('credits.csv')).find(row => row.id === 'UPI-8101')?.ref, 'O-301');
});

test('the downloadable CSV and ledger templates correspond to each other', () => {
  const ledger = readLedgerFile(templateJSON);
  const bank = mapped(templateCSV);
  assert.ok(ledger.length > 1);
  assert.deepEqual(bank.map(row => [row.ref, row.amount]), ledger.map(row => [row.id, row.amount]));
});

test('bank aliases, UTF-8 BOM, quoted INR grouping, and leading zeros survive mapping', () => {
  const [credit] = mapped('\uFEFFTxn ID,Credit Amount (INR),Transaction Date,Unused\r\n00123,"₹1,23,456.70",06/12/2026,test');
  assert.equal(credit.id, '00123');
  assert.equal(credit.date, date);
  assert.equal(credit.amount, 12345670);
  assert.equal(credit.ref, '');
});

test('embedded commas and escaped quotation marks survive flexible mapping', () => {
  const [credit] = mapped(header + date + ',1.50,"R,""A"""');
  assert.equal(credit.id, 'R,"A"');
});

test('custom columns can be assigned manually, including the optional reference', () => {
  const file = readBankFile('When,Value,Key,Invoice no\n06/12/2026,3,abc,O-301');
  const mapping = {...suggestMapping(file.headers), date:0, amount:1, receipt:2, ledger_ref:3};
  assert.equal(mapBankFile(file, mapping)[0].ref, 'O-301');
});

test('ambiguous amount aliases require manual selection', () => {
  const mapping = suggestMapping(['Date', 'Amount', 'Credit', 'UTR']);
  assert.equal(mapping.amount, -1);
});

test('one column cannot serve as both the amount and receipt', () => {
  const file = readBankFile(header + date + ',1,2');
  assert.throws(() => mapBankFile(file, {...suggestMapping(file.headers), receipt:1}), /different|once/i);
});

test('receipt IDs cannot be imported twice, even if their amounts differ', () => {
  assert.throws(() => mapped(header + date + ',1,R\n' + date + ',2,R'), /Repeated|duplicate/i);
});

test('reversals preserve the original receipt ID and normalized kind', () => {
  const csv = 'Date,UTR,Amount,Type,Original Receipt\n' + date + ',R,100,credit,\n' + date + ',V,100,REVERSAL,R';
  const row = mapped(csv)[1];
  assert.equal(row.kind, 'reversal');
  assert.equal(row.original, 'R');
});

test('refunds must identify the affected receipt', () => {
  assert.throws(() => mapped('Date,Amount,UTR,kind\n' + date + ',12,R,refund'), /original/i);
});

test('unmapped columns never leak customer information into the result', () => {
  const csv = 'Date,Amount,UTR,Contact\n' + date + ',2,ABC,omit-me';
  assert.ok(!JSON.stringify(mapped(csv)).includes('omit-me'));
});

test('unrecognized transaction types fail instead of becoming credits', () => {
  assert.throws(() => mapped('Date,Amount,UTR,Type\n' + date + ',2,ABC,debit'));
});

test('clearing the transaction type cannot turn a refund into income', () => {
  const file = readBankFile('Date,Amount,UTR,Type,Original\n' + date + ',2,ABC,refund,ORIG');
  assert.throws(() => mapBankFile(file, {...suggestMapping(file.headers), kind:-1, original:-1}), /type/i);
});

test('ambiguous references stay explicit until the user selects a column', () => {
  const file = readBankFile('Date,Amount,UTR,Order ID,Ledger Ref\n' + date + ',2,ABC,O-4,O-6');
  const mapping = suggestMapping(file.headers);
  assert.throws(() => mapBankFile(file, mapping), /reference/i);
  assert.equal(mapBankFile(file, {...mapping, ledger_ref: 4})[0].ref, 'O-6');
});

test('financial totals accept grouped INR values in both common grouping styles', () => {
  const data = header + date + ',"INR 1,234,567.80",R1\n' + date + ',"12,34,567.80",R2';
  assert.deepEqual(mapped(data).map(item => item.amount), [123456780, 123456780]);
});

test('the importer accepts a 10,000-record shift and refuses an extra row', () => {
  const data = header + Array.from({ length: 10000 }, (_, i) => date + ',1,R' + i).join('\n');
  assert.equal(mapped(data).length, 10000);
  assert.throws(() => mapped(data + '\n' + date + ',1,R10000'), /10,000/);
});

for (const [name, value] of [
  ['empty input', ''], ['missing fields', 'bad header'], ['duplicate columns', 'Date,Amount,date,UTR\n1,2,3,4'],
  ['blank header', 'Date,,UTR\n1,2,3'], ['header without rows', header],
  ['short row', header + date + ',1'], ['wide row', header + date + ',1,R,extra'],
  ['invalid date', header + '31/02/2026,1,R'], ['negative credit', header + date + ',-5,R'],
  ['three decimals', header + date + ',10.123,R'], ['malformed grouping', header + date + ',"12,34",R'],
  ['empty receipt', header + date + ',1,'], ['unterminated quotation', header + date + ',1,"A']
]) {
  test('CSV rejects ' + name, () => assert.throws(() => mapped(value)));
}

for (const [name, data] of [
  ['invalid JSON', '{'], ['missing orders', '{}'], ['invalid array', '{"orders":[null]}'],
  ['invalid payment mode', '{"orders":[{"paymentMode":false}]}'],
  ['repeated ID', JSON.stringify({orders:[1,1].map(id => ({id, date, total:1, paymentMode:'upi'}))})]
]) {
  test('ShopLedger rejects ' + name, () => assert.throws(() => readLedgerFile(data)));
}

test('cash-only ledgers remain valid when investigating unexplained credits', () => {
  assert.deepEqual(readLedgerFile('{"orders":[{"paymentMode":"cash"}]}'), []);
});
