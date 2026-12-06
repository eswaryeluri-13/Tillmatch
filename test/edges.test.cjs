const test = require('node:test');
const assert = require('node:assert/strict');
const {readLedger,readCredits,paise,reconcile} = require('../src/match');
const header = 'date,amount,receipt,ledger_ref\n';
const sale = {id:1,date:'29/02/2024',paymentMode:'upi',total:1.01};
const ledger = readLedger({orders:[sale]});
const credits = rows => readCredits(header + rows);
test('legacy status, leap date, BOM, quotes and missing settlements', () => {
  assert.deepEqual(ledger[0],{id:'O-1',date:'2024-02-29',amount:101,type:'Sale'});
  assert.equal(readCredits('\uFEFF' + header + '2024-02-29,1.01,"UPI,1",O-1')[0].id,'UPI,1');
});
test('strict amounts and calendar dates fail visibly', () => {
  for (const amount of [0,-1,'1.005','1e3',NaN,'',null]) assert.throws(() => paise(amount));
  for (const date of ['29/02/2023','2024-02-30','yesterday']) assert.throws(() => readLedger({orders:[{...sale,date}]}));
});
test('duplicate IDs, malformed records and malformed CSV fail the batch', () => {
  assert.throws(() => readLedger({orders:[sale,sale]}),/Repeated/);
  assert.throws(() => readLedger({orders:[{...sale,id:null}]}),/ID/);
  assert.throws(() => credits('2024-02-29,1,a,\n2024-02-29,2,a,'),/Repeated/);
  assert.throws(() => credits('2024-02-29,1,"a,'),/line 2/);
  assert.throws(() => credits('2024-02-29,1,a'),/four columns/);
});
test('equal totals and unknown references can leave both sides open', () => {
  const r = reconcile(ledger,credits('2024-02-29,1.01,B,O-99'));
  assert.equal(r.expected,r.received);
  assert.equal(r.matched,0);
  assert.equal(r.unpaired.length,1);
});
test('duplicate references and date mismatches are quarantined from suggestions', () => {
  for (const csv of ['2024-03-01,1.01,B,O-1','2024-02-29,1.01,B,O-1\n2024-02-29,1.01,C,O-1']) {
    const r = reconcile(ledger,credits(csv));
    assert.equal(r.rows[0].status,'conflict');
    assert.equal(r.matched,0);
  }
});
test('a bank receipt cannot be claimed twice or reassigned across dates', () => {
  const batch = readLedger({orders:[sale,{...sale,id:2}]});
  const bank = credits('2024-02-29,1.01,B,');
  assert.throws(() => reconcile(batch,bank,new Map([['O-1','B'],['O-2','B']])));
  assert.throws(() => reconcile(ledger,credits('2024-03-01,1.01,B,'),new Map([['O-1','B']])));
});
test('pending, cancelled, cash and credit sales are excluded', () => {
  assert.equal(readLedger({orders:[{...sale,status:'pending'},{...sale,status:'cancelled'},{...sale,paymentMode:'cash'},{...sale,paymentMode:'khata'}]}).length,0);
});
test('unpaired money and matched money conserve both sides across input permutations', () => {
  for (let size = 1; size <= 30; size++) {
    const rows = Array.from({length:size},(_,i) => ({...sale,id:i+1,total:5+i%3}));
    const l = readLedger({orders:rows});
    const c = rows.map((r,i) => ({id:'B'+i,date:'2024-02-29',amount:r.total*100,ref:i%2 ? 'O-'+r.id : ''}));
    const r = reconcile(l,c);
    const reversed = reconcile([...l].reverse(),[...c].reverse());
    assert.equal(r.matched,reversed.matched);
    assert.equal(r.matched + r.unpaired.reduce((n,b) => n+b.amount,0),r.received);
    assert.equal(r.matched + r.rows.filter(x => !x.receipt).reduce((n,x) => n+x.amount,0),r.expected);
  }
});
