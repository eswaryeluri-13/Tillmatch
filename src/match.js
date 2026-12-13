'use strict';

const Tillmatch = (() => {
  function paise(value) {
    if (typeof value !== 'number' && typeof value !== 'string') throw Error('Expected a numeric INR amount.');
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
    if (rows.length > 10000) throw Error('Split the shift into batches of at most 10,000 ' + label + ' records.');
    const seen = new Set();
    for (const row of rows) {
      if (typeof row?.id !== 'string' || !row.id.trim() || row.id !== row.id.trim()) {
        throw Error('Invalid ' + label + ' ID.');
      }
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

  // These interchange fields are single-line scalars, with standard CSV quote escaping.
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

  function bankFields(kind = '', original = '') {
    if (typeof kind !== 'string' || typeof original !== 'string') throw Error('Invalid adjustment fields.');
    kind = kind.trim().toLowerCase() || 'credit';
    original = original.trim();
    if (kind === 'credit') {
      if (original) throw Error('Only refunds and reversals may specify an original receipt.');
      return {};
    }
    if (!['refund', 'reversal'].includes(kind)) throw Error('Expected credit, refund or reversal.');
    if (!original) throw Error('A refund or reversal needs its original receipt ID.');
    return {kind, original};
  }

  function readCredits(csv) {
    const lines = csv.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
    const header = cells(lines.shift());
    const required = ['date','amount','receipt','ledger_ref'];
    const allowed = [...required, 'kind', 'original'];
    if (new Set(header).size !== header.length || required.some(key => !header.includes(key)) ||
        header.some(key => !allowed.includes(key))) {
      throw Error('CSV header must contain date, amount, receipt, ledger_ref. Optional fields: kind, original.');
    }
    const rows = [];
    for (const [index, line] of lines.entries()) {
      if (!line.trim()) continue;
      try {
        const fields = cells(line);
        if (fields.length !== header.length) {
          throw Error('Expected ' + (header.length === 4 ? 'four' : header.length) + ' columns.');
        }
        const entry = Object.fromEntries(header.map((key, i) => [key, fields[i]]));
        if (!entry.receipt) throw Error('Receipt ID is required.');
        rows.push({id: entry.receipt, date: dateKey(entry.date), amount: paise(entry.amount),
          ref: entry.ledger_ref, ...bankFields(entry.kind, entry.original)});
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
    if (credits.some(row => row.kind && row.kind !== 'credit')) throw Error('Use reconcileShift for bank adjustments.');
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
  function checkedTotal(records, field) {
    let total = 0;
    for (const row of records) {
      total += row[field];
      if (!Number.isSafeInteger(total)) throw Error('This batch exceeds the supported total.');
    }
    return total;
  }

  function moneyRow({id, date, amount}) {
    if (!Number.isSafeInteger(amount) || amount <= 0) throw Error(id + ': expected positive integer paise.');
    return {id, date: dateKey(date), amount};
  }

  // Index before applying debits so descending bank statements work too.
  function settleBank(bank) {
    const credits = [];
    const debits = [];
    for (const transaction of unique(bank, 'receipt')) {
      const {kind, original, ref = ''} = transaction;
      if (typeof ref !== 'string') throw Error('Expected a text ledger reference.');
      const item = {...moneyRow(transaction), ref: ref.trim(), ...bankFields(kind, original)};
      if (item.original) debits.push(item);
      else credits.push({...item, kind: 'credit', netAmount: item.amount, adjustments: []});
    }
    const byId = new Map(credits.map(c => [c.id, c]));
    const debitIds = new Set(debits.map(item => item.id));
    const orphans = [];
    for (const debit of debits) {
      const credit = byId.get(debit.original);
      if (debitIds.has(debit.original)) throw Error(debit.id + ': adjustments must refer to a credit.');
      if (!credit) {
        orphans.push({...debit, netAmount: -debit.amount, reason: 'Original credit missing from the bank statement.'});
        continue;
      }
      if (debit.date < credit.date) throw Error(debit.id + ': adjustment predates the original credit.');
      if (debit.ref && debit.ref !== credit.ref) throw Error(debit.id + ': adjustment reference differs from credit.');
      if (debit.amount > credit.netAmount) throw Error(debit.id + ': adjustments exceed the original credit.');
      credit.netAmount -= debit.amount;
      credit.adjustments.push(debit);
    }
    const received = checkedTotal(credits, 'amount') - checkedTotal(debits, 'amount');
    return {credits, byId, orphans, received};
  }

  const dayNumber = iso => Date.parse(iso + 'T00:00:00Z') / 86400000;
  const maxDelay = 7;
  const previewLimit = 50;
  function inWindow(row, credit) {
    const delay = dayNumber(credit.date) - dayNumber(row.date);
    return delay >= 0 && delay <= maxDelay;
  }

  // Eligibility is only for deliberate operator selection, never automatic matching.
  function canApply(row, credit) {
    if (!credit || (credit.kind && credit.kind !== 'credit')) return false;
    const amount = credit.netAmount ?? credit.amount;
    return amount > 0 && amount <= row.remaining && (!credit.ref || credit.ref === row.id) &&
      !row.receipts.includes(credit.id) && inWindow(row, credit);
  }

  function setEvidence(row, options, status, reason) {
    row.status = status;
    row.reason = reason;
    row.candidateCount = options.length;
    row.candidates = options.slice(0, previewLimit).map(item => item.id);
  }

  function referencedEvidence(row, references) {
    const available = references.filter(c => c.netAmount > 0);
    if (!available.length) {
      setEvidence(row, references, 'reversed', 'Refunds or reversals offset the entire referenced payment.');
    } else if (available.length > 1 && checkedTotal(available, 'netAmount') > row.remaining) {
      setEvidence(row, available, 'duplicate', 'Multiple credits claim this entry and exceed its value. Check for a duplicate.');
    } else if (available.some(c => !canApply(row, c))) {
      setEvidence(row, available, 'conflict', 'Referenced credit exceeds the amount due or falls outside the seven-day window.');
    } else if (checkedTotal(available, 'netAmount') < row.remaining) {
      setEvidence(row, available, 'partial', 'Referenced funds fall short. Check the receipts before applying a partial payment.');
    } else if (available.length > 1) {
      setEvidence(row, available, 'split', 'These credits together cover the entry. Verify each part before confirming.');
    } else if (available[0].date !== row.date) {
      setEvidence(row, available, 'delayed', 'The referenced payment arrived after the ledger date. Confirm the delay.');
    } else {
      setEvidence(row, available, 'suggested', 'The net amount agrees after a bank adjustment. Verify the statement.');
    }
  }

  // Group by outstanding amount and calendar day. A crowded bucket is scanned
  // once, even if thousands of ledger entries share all the same candidates.
  function suggestUnreferenced(rows, available) {
    const byDay = (date, amount) => dayNumber(date) + '/' + amount;
    const bankGroups = group(available, c => byDay(c.date, c.netAmount));
    const openGroups = group(rows, row => byDay(row.date, row.remaining));
    const claims = new Map();
    const suggestions = [];
    for (const entries of openGroups.values()) {
      const row = entries[0];
      const buckets = [];
      for (let delay = 0; delay <= maxDelay; delay++) {
        const key = (dayNumber(row.date) + delay) + '/' + row.remaining;
        const candidates = bankGroups.get(key);
        if (candidates) {
          buckets.push(candidates);
          claims.set(candidates, (claims.get(candidates) ?? 0) + entries.length);
        }
      }
      if (buckets.length) suggestions.push({entries, buckets});
    }
    for (const {entries, buckets} of suggestions) {
      const candidates = buckets.flat();
      const ambiguous = candidates.length > 1 || claims.get(buckets[0]) > 1;
      const late = candidates[0].date !== entries[0].date;
      const preview = candidates.slice(0, previewLimit).map(c => c.id);
      for (const row of entries) {
        row.candidateCount = candidates.length;
        row.candidates = preview;
        if (row.applied > 0) continue;
        if (ambiguous) {
          row.status = 'ambiguous';
          row.reason = 'More than one pairing is possible. Verify the receipt against the sale or repayment.';
        } else if (late) {
          row.status = 'delayed';
          row.reason = 'An equal credit arrived within seven days. Check its date and receipt.';
        } else {
          row.status = 'suggested';
          row.reason = 'One same-day credit matches this amount. Verify its receipt.';
        }
      }
    }
  }

  function reconcileShift(ledger, bank, approvals = new Map()) {
    const {credits, byId, orphans, received} = settleBank(bank);
    const rows = unique(ledger, 'ledger').map(item => ({
      ...moneyRow(item), type: item.type, applied: 0, remaining: item.amount,
      receipts: [], receipt: null, candidates: [], candidateCount: 0,
      status: 'missing', reason: 'No matching payment was found. Check for a split or missing receipt.'
    }));
    const expected = checkedTotal(rows, 'amount');
    const references = group(credits.filter(c => c.ref), c => c.ref);
    const entries = new Map(rows.map(row => [row.id, row]));
    const used = new Set();
    function apply(row, c) {
      used.add(c.id);
      row.receipts.push(c.id);
      row.applied += c.netAmount;
      row.remaining -= c.netAmount;
      if (row.remaining === 0) row.receipt = row.receipts[0];
    }
    for (const row of rows) {
      const refs = references.get(row.id);
      if (refs?.length !== 1) continue;
      const [c] = refs;
      if (!c.adjustments.length && c.date === row.date && c.netAmount === row.amount) {
        apply(row, c);
        row.status = 'matched';
        row.reason = 'Ledger reference, date and amount agree.';
      }
    }
    for (const [id, ids] of approvals) {
      const row = entries.get(id);
      if (!row || !Array.isArray(ids) || !ids.length) throw Error('Invalid review decision for ' + id + '.');
      for (const receipt of ids) {
        const c = byId.get(receipt);
        if (used.has(receipt) || !canApply(row, c)) throw Error('Cannot apply ' + receipt + ' to ' + id + '.');
        apply(row, c);
      }
      if (row.remaining) {
        row.status = 'partial';
        row.reason = 'Part of this entry is confirmed. Verify the outstanding amount before closing.';
      } else {
        row.status = 'confirmed';
        row.reason = 'Operator verified the selected receipts.';
      }
    }
    const infer = [];
    for (const row of rows) {
      if (!row.remaining) continue;
      const refs = (references.get(row.id) ?? []).filter(c => !used.has(c.id));
      if (row.applied > 0) {
        const next = refs.filter(c => canApply(row, c));
        if (next.length) setEvidence(row, next, row.status, row.reason);
        else infer.push(row);
      } else if (refs.length) referencedEvidence(row, refs);
      else infer.push(row);
    }
    const available = credits.filter(c => c.netAmount && !used.has(c.id));
    suggestUnreferenced(infer, available.filter(c => !c.ref));
    const unpaired = available.map(c => {
      let reason = 'Available for manual verification against an open entry.';
      if (c.ref && !entries.has(c.ref)) reason = 'Referenced ledger ID is absent from the eligible entries.';
      else if (c.ref && !entries.get(c.ref).remaining) reason = 'Referenced entry is already covered. Check for a duplicate.';
      else if (c.ref) reason = 'Check this credit against its referenced ledger entry.';
      return {...c, reason};
    }).concat(orphans);
    const matched = checkedTotal(rows.filter(row => !row.remaining), 'amount');
    const allocated = checkedTotal(rows, 'applied');
    const complete = rows.length > 0 && matched === expected && !unpaired.length;
    return {rows, credits, unpaired, expected, received, matched, allocated, complete};
  }

  return {paise, dateKey, cells, readLedger, readCredits, reconcile, reconcileShift, canApply};
})();
if (typeof module !== 'undefined') module.exports = Tillmatch;
