import { useMemo, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, CheckCircle2, Download, FileJson, FileSpreadsheet, LockKeyhole, X } from 'lucide-react';
import {
  columns, mapBankFile, readBankFile, readLedgerFile, requiredColumn, suggestMapping, templateCSV, templateJSON
} from './imports';
import type { BankFile, Column, Mapping } from './imports';
import './import.css';

type Ledger = ReturnType<typeof readLedgerFile>;
type Bank = ReturnType<typeof mapBankFile>;
type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lang?: 'en' | 'hi';
  onImport: (ledger: Ledger, credits: Bank, label: string) => void | Promise<void>;
};
type FileSlot = 'ledger' | 'bank';
const fieldNames: Record<Column, [string, string]> = {
  date: ['Date', 'तारीख'],
  amount: ['Amount (₹)', 'राशि (₹)'],
  receipt: ['Receipt ID', 'रसीद आईडी'],
  ledger_ref: ['Ledger reference', 'खाता संदर्भ'],
  kind: ['Transaction type', 'लेनदेन का प्रकार'],
  original: ['Original receipt ID', 'मूल रसीद आईडी']
};

function message(error: unknown) {
  return error instanceof Error ? error.message : 'Unable to read the file.';
}

function ImportForm({ lang, onImport, onOpenChange }: Props) {
  const hi = lang === 'hi';
  const tr = (en: string, hindi: string) => hi ? hindi : en;
  const [ledger, setLedger] = useState<Ledger | null>(null);
  const [bank, setBank] = useState<BankFile | null>(null);
  const [mapping, setMapping] = useState<Mapping>(() => suggestMapping([]));
  const [names, setNames] = useState({ ledger: '', bank: '' });
  const [errors, setErrors] = useState({ ledger: '', bank: '' });
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const revisions = useRef({ ledger: 0, bank: 0 });
  const { credits, mappingError } = useMemo(() => {
    if (!bank) return { credits: null, mappingError: '' };
    try {
      return { credits: mapBankFile(bank, mapping), mappingError: '' };
    } catch (error) {
      return { credits: null, mappingError: message(error) };
    }
  }, [bank, mapping]);

  async function read(slot: FileSlot, file?: File) {
    if (!file || saving) return;
    const revision = ++revisions.current[slot];
    setSubmitError('');
    setNames(current => ({ ...current, [slot]: file.name }));
    setErrors(current => ({ ...current, [slot]: '' }));
    if (slot === 'ledger') setLedger(null);
    else setBank(null);
    try {
      if (file.size > 10_000_000) throw Error(tr('Maximum file size is 10 MB.', 'फ़ाइल 10 MB या उससे छोटी होनी चाहिए।'));
      const contents = new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer());
      // File reads may finish out of order when the user replaces a selection.
      if (revisions.current[slot] !== revision) return;
      if (slot === 'bank') {
        const parsed = readBankFile(contents);
        setMapping(suggestMapping(parsed.headers));
        setBank(parsed);
      } else {
        setLedger(readLedgerFile(contents));
      }
    } catch (error) {
      if (revisions.current[slot] === revision) {
        setErrors(current => ({ ...current, [slot]: message(error) }));
      }
    }
  }

  function fileField(slot: FileSlot) {
    const isLedger = slot === 'ledger';
    const name = isLedger ? tr('ShopLedger export', 'ShopLedger निर्यात') : tr('Bank credits', 'बैंक जमा');
    const type = isLedger ? 'JSON' : 'CSV';
    const Icon = isLedger ? FileJson : FileSpreadsheet;
    const ready = isLedger ? ledger !== null : bank !== null;
    const sample = isLedger ? templateJSON : templateCSV;
    const mime = isLedger ? 'application/json' : 'text/csv';
    return <div className="im-field">
      <label className={'im-file' + (ready ? ' im-valid' : '')}
        onDragOver={event => event.preventDefault()}
        onDrop={event => { event.preventDefault(); void read(slot, event.dataTransfer.files[0]); }}>
        <input type="file" id={slot + 'File'} aria-label={name} disabled={saving}
          accept={isLedger ? '.json,application/json' : '.csv,text/csv'}
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            void read(slot, file);
            event.currentTarget.value = '';
          }} />
        <Icon size={23} aria-hidden="true"/>
        <span>
          <strong>{name}</strong>
          <span title={names[slot]}>{names[slot] || tr('Choose or drop a ', 'चुनें या छोड़ें · ') + type + tr(' file', '')}</span>
        </span>
        {ready && <CheckCircle2 size={18} aria-hidden="true"/>}
      </label>
      <a download={isLedger ? 'ShopLedger-example.json' : 'Bank-example.csv'}
        href={'data:' + mime + ';charset=utf-8,' + encodeURIComponent(sample)}>
        <Download size={14} aria-hidden="true"/> {tr('Download sample ', 'नमूना डाउनलोड करें · ')}{type}
      </a>
    </div>;
  }

  const error = errors.ledger || errors.bank || mappingError || submitError;
  return <form className="im-form" onSubmit={async event => {
    event.preventDefault();
    if (!ledger || !credits || saving) return;
    setSaving(true);
    setSubmitError('');
    try {
      await onImport(ledger, credits, tr('Imported batch', 'आयातित बैच'));
      onOpenChange(false);
    } catch (error) {
      setSubmitError(message(error));
    } finally {
      setSaving(false);
    }
  }}>
    <div className="im-top">
      <Dialog.Title>{tr('Import files', 'फ़ाइलें आयात करें')}</Dialog.Title>
      <Dialog.Close type="button" disabled={saving} aria-label={tr('Close import', 'आयात बंद करें')}><X size={20}/></Dialog.Close>
    </div>
    <Dialog.Description className="im-intro">
      {tr('Choose a ledger and a bank statement for the same period. Use UTF-8 files up to 10 MB each.',
        'एक ही अवधि की खाता बही और बैंक स्टेटमेंट चुनें। प्रत्येक UTF-8 फ़ाइल 10 MB तक की हो सकती है।')}
    </Dialog.Description>
    <div className="im-grid">{fileField('ledger')}{fileField('bank')}</div>

    {bank && <section className="im-mapping">
      <h3>{tr('Check bank columns', 'बैंक के कॉलम जाँचें')}</h3>
      <p>{tr('Match each field to its CSV column. For refunds or reversals, include the type and original receipt ID.',
        'हर फ़ील्ड का CSV कॉलम चुनें। रिफ़ंड या रिवर्सल के लिए प्रकार और मूल रसीद आईडी शामिल करें।')}</p>
      <div className="im-options">
        {columns.map(column => {
          const required = requiredColumn(bank.headers, column);
          return <label key={column}>
            {fieldNames[column][hi ? 1 : 0]}
            <select value={mapping[column]} disabled={saving} aria-required={required}
              onChange={event => {
                setSubmitError('');
                setMapping({ ...mapping, [column]: Number(event.target.value) });
              }}>
              <option value={-1}>{required ? tr('Choose column', 'कॉलम चुनें') : tr('Skip (optional)', 'वैकल्पिक')}</option>
              {bank.headers.map((header, index) => <option key={index} value={index}>{header}</option>)}
            </select>
          </label>;
        })}
      </div>
      {credits && <div className="im-preview">
        <table>
          <caption>{tr('Preview', 'पूर्वावलोकन')} · {credits.length} {tr('bank records', 'बैंक रिकॉर्ड')}</caption>
          <thead><tr>{(['date', 'receipt', 'kind', 'amount'] as const).map(field =>
            <th key={field} scope="col">{fieldNames[field][hi ? 1 : 0]}</th>)}</tr></thead>
          <tbody>{credits.slice(0, 3).map(row => <tr key={row.id}>
            <td>{row.date}</td><td>{row.id}</td><td>{row.kind ?? 'credit'}</td>
            <td>{(row.amount / 100).toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>}
    {error && <div role="alert" className="im-error">{hi && 'फ़ाइल और कॉलम जाँचें। '}{error}</div>}
    <div className="im-bottom">
      <span role="status">{ledger && credits
        ? tr(ledger.length + ' ledger entries · ' + credits.length + ' bank records', ledger.length + ' खाता प्रविष्टियाँ · ' + credits.length + ' बैंक रिकॉर्ड')
        : <><LockKeyhole size={14} aria-hidden="true"/>{tr('Files stay on this device', 'फ़ाइलें इसी डिवाइस पर रहती हैं')}</>}</span>
      <Dialog.Close type="button" disabled={saving}>{tr('Cancel', 'रद्द करें')}</Dialog.Close>
      <button type="submit" disabled={!ledger || !credits || saving}>{tr('Load files', 'फ़ाइलें लोड करें')}<ArrowRight size={16} aria-hidden="true"/></button>
    </div>
  </form>;
}

export function ImportDialog(props: Props) {
  return <Dialog.Root open={props.open} onOpenChange={props.onOpenChange}>
    <Dialog.Portal>
      <Dialog.Overlay className="im-overlay" />
      <Dialog.Content className="im-panel" lang={props.lang ?? 'en'}>
        <ImportForm {...props} />
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

export default ImportDialog;
