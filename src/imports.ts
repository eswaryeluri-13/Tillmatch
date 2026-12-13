import { z } from 'zod';
import engine from './match.js';
import type { Entry as LedgerEntry, Credit as BankEntry } from './match.js';
export type { LedgerEntry, BankEntry };

export const templateJSON = JSON.stringify({
  orders: [{id: 101, paymentMode: 'upi', date: '06/12/2026', total: 145.50, status: 'completed'}],
  settlements: [{id: 31, mode: 'upi', date: '06/12/2026', amount: 500}]
}, null, 2);

export const templateCSV = [
  'date,amount,receipt,ledger_ref,kind,original',
  '2026-12-06,145.50,UPI-001,O-101,credit,',
  '2026-12-06,500.00,UPI-002,S-31,credit,'
].join('\r\n');

const id = z.union([z.string(), z.number().int()]).optional();
const amount = z.union([z.string(), z.number()]).optional();
const shopLedger = z.object({
  orders: z.array(z.object({
    paymentMode: z.string().trim().min(1).toLowerCase(),
    status: z.string().trim().toLowerCase().nullish(),
    id, date: z.string().optional(), total: amount
  })),
  settlements: z.array(z.object({
    mode: z.string().trim().min(1).toLowerCase(),
    id, date: z.string().optional(), amount
  })).nullish()
});

export function readLedgerFile(source: string): LedgerEntry[] {
  let data: unknown;
  try {
    data = JSON.parse(source.replace(/^\uFEFF/, ''));
  } catch {
    throw Error('ShopLedger export must be a valid JSON file.');
  }
  const result = shopLedger.safeParse(data);
  if (!result.success) {
    const field = result.error.issues[0].path.join('.') || 'orders';
    throw Error('Check the ShopLedger field ' + field + ' in your JSON file.');
  }
  return engine.readLedger(result.data);
}

export const columns = ['date', 'amount', 'receipt', 'ledger_ref', 'kind', 'original'] as const;
export type Column = typeof columns[number];
export type Mapping = Record<Column, number>;
export type BankFile = {headers: string[], rows: string[][]};

const aliases: Record<Column, string[]> = {
  date: ['date', 'valuedate', 'transactiondate', 'txndate', 'postingdate', 'paymentdate'],
  amount: ['amount', 'amountinr', 'creditamount', 'creditamountinr', 'credit', 'creditinr', 'deposit', 'depositamount', 'paidin'],
  receipt: ['receipt', 'receiptid', 'transactionid', 'txnid', 'utr', 'utrno', 'utrnumber', 'upiref', 'upireferenceno', 'upitransactionid', 'rrn', 'referenceno'],
  ledger_ref: ['ledgerref', 'ledgerreference', 'orderid', 'ledgerid', 'invoiceref'],
  kind: ['kind', 'type', 'transactiontype', 'txntype', 'crdr', 'drcr', 'creditdebit'],
  original: ['original', 'originalreceipt', 'originalreceiptid', 'originalutr', 'originaltransactionid']
};

function matchingColumns(headers: string[], field: Column) {
  return headers.flatMap((name, index) => {
    const key = name.toLowerCase().replace(/[\s_.()\-/₹]/g, '');
    return aliases[field].includes(key) ? [index] : [];
  });
}

export function requiredColumn(headers: string[], field: Column) {
  if (field === 'kind' || field === 'ledger_ref') return matchingColumns(headers, field).length > 0;
  return field !== 'original';
}

export function suggestMapping(headers: string[]): Mapping {
  const mapping = {} as Mapping;
  for (const field of columns) {
    // A guess between two plausible amount columns could change the closing balance.
    const matches = matchingColumns(headers, field);
    mapping[field] = matches.length === 1 ? matches[0] : -1;
  }
  return mapping;
}

export function readBankFile(source: string): BankFile {
  const lines = source.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const headers = engine.cells(lines[0]);
  if (headers.length < 3 || headers.length > 128 || headers.some((name: string) => !name)) {
    throw Error('CSV header must contain 3–128 named columns for date, amount and receipt.');
  }
  if (new Set(headers.map((name: string) => name.toLowerCase())).size !== headers.length) {
    throw Error('CSV header contains repeated column names.');
  }
  const rows: string[][] = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    if (rows.length >= 10_000) throw Error('Import up to 10,000 bank records at once.');
    let row: string[];
    try {
      row = engine.cells(lines[i]);
    } catch {
      throw Error('Check CSV quotation marks on line ' + (i + 1) + '.');
    }
    if (row.length !== headers.length) {
      throw Error('CSV line ' + (i + 1) + ' must have ' + headers.length + ' columns.');
    }
    rows.push(row);
  }
  if (!rows.length) throw Error('The bank file needs at least one transaction.');
  return {headers, rows};
}

function cleanAmount(amount: string) {
  const value = amount.replace(/^(?:₹|INR)\s*/i, '');
  if (!value.includes(',')) return value;
  // Permit either Indian or international thousands separators, never decimal commas.
  if (!/^(?:\d{1,2}(?:,\d{2})+|\d{1,3}(?:,\d{3})*),\d{3}(?:\.\d{1,2})?$/.test(value)) {
    throw Error('Invalid INR grouping in the Amount column.');
  }
  return value.replaceAll(',', '');
}

function csvField(value: string) {
  return '"' + value.replaceAll('"', '""') + '"';
}

export function mapBankFile(file: BankFile, mapping: Mapping): BankEntry[] {
  const selected = columns.map(column => mapping[column]).filter(index => index !== -1);
  if (selected.some(index => !Number.isInteger(index) || index < 0 || index >= file.headers.length)) {
    throw Error('Choose columns from the current bank file.');
  }
  if ([mapping.date, mapping.amount, mapping.receipt].includes(-1)) {
    throw Error('Select the date, amount and receipt columns.');
  }
  if (mapping.kind === -1 && requiredColumn(file.headers, 'kind')) {
    throw Error('Select the transaction type column to distinguish refunds from credits.');
  }
  if (mapping.ledger_ref === -1 && requiredColumn(file.headers, 'ledger_ref')) {
    throw Error('Select the ledger reference column to preserve explicit links.');
  }
  if (new Set(selected).size !== selected.length) throw Error('Choose a different column for each field.');

  // Use the same canonical CSV reader as the reconciliation engine for all validations.
  const records = file.rows.map((fields, index) => {
    let amount: string;
    try {
      amount = cleanAmount(fields[mapping.amount]);
    } catch {
      throw Error('Check INR grouping in bank record ' + (index + 1) + '.');
    }
    const rawKind = (fields[mapping.kind] ?? '').toLowerCase();
    const kind = rawKind === 'cr' ? 'credit' : rawKind;
    return [
      fields[mapping.date], amount, fields[mapping.receipt], fields[mapping.ledger_ref] ?? '',
      kind, fields[mapping.original] ?? ''
    ].map(csvField).join(',');
  });
  return engine.readCredits([columns.join(','), ...records].join('\n'));
}
