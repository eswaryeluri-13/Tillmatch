'use strict';

const Tillmatch = (() => {
  function paise(value) {
    const text = String(value).trim();
    if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(text)) throw Error('Expected a positive INR amount with at most two decimal places.');
    const [rupees, fraction = ''] = text.split('.');
    const amount = Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));
    if (amount === 0) throw Error('Amount must exceed zero.');
    return amount;
  }

  function dateKey(value) {
    const iso = String(value).trim().replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw Error('Use YYYY-MM-DD or DD/MM/YYYY for the date.');
    const date = new Date(iso + 'T12:00:00Z');
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) throw Error('Invalid calendar date: ' + iso);
    return iso;
  }

  function unique(rows, label) {
    if (rows.length > 500) throw Error('Split the shift into batches of at most 500 ' + label + ' records.');
    const seen = new Set();
    for (const row of rows) {
      if (seen.has(row.id)) throw Error('Repeated ' + label + ' ID: ' + row.id);
      seen.add(row.id);
    }
    return rows;
  }

  function readLedger(db) {
    if (!Array.isArray(db?.orders) || !Array.isArray(db.settlements ?? [])) throw Error('Expected ShopLedger orders and an optional settlements array.');
    const rows = [];
    function add(item, prefix, amount) {
      if (!['string', 'number'].includes(typeof item.id) || !String(item.id).trim()) throw Error('A UPI ledger entry has no ID.');
      const id = prefix + '-' + String(item.id).trim();
      try {
        rows.push({id, date: dateKey(item.date), amount: paise(amount), type: prefix === 'O' ? 'Sale' : 'Khata repayment'});
      } catch (error) { throw Error(id + ': ' + error.message); }
    }
    for (const item of db.orders) {
      if (item.paymentMode === 'upi' && (item.status ?? 'completed') === 'completed') add(item, 'O', item.total);
    }
    for (const item of db.settlements ?? []) {
      if (item.mode === 'upi') add(item, 'S', item.amount);
    }
    return unique(rows, 'ledger');
  }

  // The interchange format has no free-text field. All four columns are single-line scalars.
  function readCredits(csv) {
    const lines = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
    function cells(line) {
      const values = [];
      let cursor = 0;
      do {
        const match = /^(?:"((?:[^"]|"")*)"|([^",]*))(,|$)/.exec(line.slice(cursor));
        if (!match) throw Error('Invalid CSV quotation.');
        values.push((match[1]?.replace(/""/g, '"') ?? match[2]).trim());
        cursor += match[0].length;
        if (!match[3]) break;
      } while (cursor <= line.length);
      return values;
    }
    const header = cells(lines.shift());
    const required = ['date','amount','receipt','ledger_ref'];
    if (header.length !== 4 || required.some(key => !header.includes(key))) throw Error('CSV header must contain date, amount, receipt, ledger_ref.');
    const rows = [];
    for (const [index, line] of lines.entries()) {
      if (!line.trim()) continue;
      try {
        const fields = cells(line);
        if (fields.length !== 4) throw Error('Expected four columns.');
        const entry = Object.fromEntries(header.map((key, i) => [key, fields[i]]));
        if (!entry.receipt) throw Error('Receipt ID is required.');
        rows.push({id: entry.receipt, date: dateKey(entry.date), amount: paise(entry.amount), ref: entry.ledger_ref});
      } catch (error) { throw Error('CSV line ' + (index + 2) + ': ' + error.message); }
    }
    return unique(rows, 'receipt');
  }

  function group(rows, key) {
    const groups = new Map();
    for (const row of rows) {
      const id = key(row);
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(row);
    }
    return groups;
  }

  function reconcile(ledger, credits, decisions = new Map()) {
    const key = row => row.date + '/' + row.amount;
    const references = group(credits.filter(row => row.ref), row => row.ref);
    const byId = new Map(credits.map(row => [row.id, row]));
    const used = new Set();
    const rows = ledger.map(row => ({...row, status: 'missing', receipt: null, candidates: [], reason: 'No available credit for this date and amount.'}));
    const ledgerById = new Map(rows.map(row => [row.id, row]));
    function pair(row, credit, status, reason) {
      row.status = status;
      row.reason = reason;
      row.receipt = credit.id;
      used.add(credit.id);
    }
    for (const row of rows) {
      const refs = references.get(row.id) ?? [];
      if (refs.length === 1 && key(refs[0]) === key(row)) {
        pair(row, refs[0], 'matched', 'Ledger reference, date and amount agree.');
      } else if (refs.length) {
        row.status = 'conflict';
        row.reason = refs.length > 1 ? 'Several credits claim this ledger ID.' : 'Referenced credit differs in date or amount.';
        row.candidates = refs.map(credit => credit.id);
      }
    }
    for (const [id, receipt] of decisions) {
      const row = ledgerById.get(id);
      const credit = byId.get(receipt);
      if (row?.status !== 'missing' || !credit || credit.ref || used.has(receipt) || key(row) !== key(credit)) {
        throw Error('Review decision cannot pair ' + id + ' with ' + receipt + '.');
      }
      pair(row, credit, 'confirmed', 'Operator verified this receipt.');
    }
    const open = rows.filter(row => row.status === 'missing');
    const ledgerGroups = group(open, key);
    const bankGroups = group(credits.filter(row => !row.ref && !used.has(row.id)), key);
    for (const [bucket, entries] of ledgerGroups) {
      const options = bankGroups.get(bucket) ?? [];
      if (!options.length) continue;
      const ambiguous = options.length > 1 || entries.length > 1;
      const ids = options.map(credit => credit.id);
      for (const row of entries) {
        row.status = ambiguous ? 'ambiguous' : 'suggested';
        row.reason = ambiguous ? 'Multiple possible pairings share this date and amount.' : 'One same-day credit matches this amount. Verify its receipt.';
        row.candidates = ids;
      }
    }
    function sum(records) {
      const value = records.reduce((total, row) => total + row.amount, 0);
      if (!Number.isSafeInteger(value)) throw Error('This batch exceeds the supported total.');
      return value;
    }
    const unpaired = credits.filter(row => !used.has(row.id)).map(credit => {
      let reason = 'No open ledger entry has this date and amount.';
      if (credit.ref) reason = ledgerById.has(credit.ref)
        ? 'Referenced ledger entry has conflicting bank evidence.'
        : 'Referenced ledger ID is absent from the eligible entries.';
      else if (ledgerGroups.has(key(credit))) reason = 'Awaiting receipt confirmation against the ledger.';
      return {...credit, reason};
    });
    return {rows, unpaired, expected: sum(ledger), received: sum(credits), matched: sum(rows.filter(row => row.receipt !== null))};
  }
  return {paise, readLedger, readCredits, reconcile};
})();
if (typeof module !== 'undefined') module.exports = Tillmatch;
