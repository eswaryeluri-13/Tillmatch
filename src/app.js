'use strict';
const el = id => document.getElementById(id);
const format = new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR'});
const money = n => format.format(n / 100);
const labels = {matched:'Exact match', confirmed:'Confirmed', conflict:'Ref conflict', suggested:'Suggested', ambiguous:'Ambiguous', missing:'Missing', bank:'Unpaired'};
let ledger = Tillmatch.readLedger(demoLedger);
let credits = Tillmatch.readCredits(demoCredits);
let decisions = new Map();
let filter = 'open';
let selected = 'O-304';
let source = 'Sample shift';
let result;
function part(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function details(row) {
  const panel = el('detail');
  panel.replaceChildren(part('p','Record detail','eyebrow'));
  if (!row) { panel.append(part('h2','No record selected')); return; }
  const isBank = filter === 'bank';
  panel.append(part('h2',row.id), part('p',row.reason));
  const dl = part('dl');
  for (const [key, value] of [['Source', isBank ? 'Bank credit' : row.type],['Date',row.date],['Amount',money(row.amount)]]) dl.append(part('dt',key),part('dd',value));
  panel.append(dl);
  if (isBank && row.ref) panel.append(part('p','Ledger reference · ' + row.ref));
  if (row.status === 'ambiguous') {
    const peers = result.rows.filter(other => other !== row && other.status === 'ambiguous' && other.date === row.date && other.amount === row.amount);
    if (peers.length) panel.append(part('p','Also eligible for this credit: ' + peers.map(other => other.id).join(', ')));
  }
  const related = row.receipt ? [row.receipt] : (row.candidates ?? []);
  if (related.length) {
    panel.append(part('h3', 'Compare bank evidence'));
    for (const id of related) {
      const credit = creditMap.get(id);
      const card = part('div',undefined,'receipt');
      card.append(part('small',id),part('strong',money(credit.amount)),part('small',credit.date));
      if (credit.amount !== row.amount) card.append(part('b',money(Math.abs(credit.amount-row.amount)) + (credit.amount < row.amount ? ' below ledger' : ' above ledger'),'variance'));
      panel.append(card);
    }
  }
  if (row.status === 'suggested' || row.status === 'ambiguous') {
    const select = part('select');
    select.id = 'choice';
    const label = part('label','Verified receipt');
    label.htmlFor = select.id;
    select.append(new Option('Select a receipt…',''));
    for (const id of row.candidates) select.append(new Option(id,id));
    const confirm = part('button','Confirm match','primary');
    confirm.disabled = true;
    select.onchange = () => { confirm.disabled = !select.value; };
    confirm.onclick = () => {
      decisions.set(row.id,select.value);
      el('notice').textContent = row.id + ' paired with ' + select.value + '. Undo is available under Reconciled.';
      render();
    };
    panel.append(label,select,confirm);
  }
  if (row.status === 'confirmed') {
    const undo = part('button','Undo confirmation');
    undo.onclick = () => { decisions.delete(row.id); el('notice').textContent = row.id + ' returned to review.'; render(); };
    panel.append(undo);
  }
}
let creditMap;
function render() {
  result = Tillmatch.reconcile(ledger, credits, decisions);
  creditMap = new Map(credits.map(row => [row.id,row]));
  const paired = result.rows.filter(r => r.receipt !== null);
  const open = result.rows.filter(r => r.receipt === null);
  const queue = filter === 'open' ? open : filter === 'paired' ? paired : result.unpaired;
  const term = el('query').value.trim().toLowerCase();
  const visible = queue.filter(row => [row.id,row.ref,row.receipt,row.type,labels[row.status],money(row.amount),String(row.amount/100),...(row.candidates ?? [])].some(value => String(value ?? '').toLowerCase().includes(term)));
  const ready = ledger.length > 0 && !open.length && !result.unpaired.length;
  el('shiftTitle').textContent = ready ? 'Shift reconciled' : ledger.length || credits.length ? 'Shift in review' : 'Empty shift';
  el('shiftNote').textContent = ready ? 'All receipts are accounted for. Export your close report.' : open.length + ' open ledger entries · ' + result.unpaired.length + ' unpaired bank credits';
  el('shiftBar').max = ledger.length || 1;
  el('shiftBar').value = paired.length;
  el('shiftRatio').textContent = paired.length + ' of ' + ledger.length + ' entries paired';
  el('reviewNext').hidden = !open.some(row => row.status === 'suggested');
  el('source').textContent = source;
  for (const key of ['expected','received','matched']) el(key).textContent = money(result[key]);
  el('gap').textContent = money(result.received - result.expected);
  el('ledgerCount').textContent = ledger.length + ' ledger entries';
  el('bankCount').textContent = credits.length + ' bank credits';
  el('pairedCount').textContent = paired.length + ' verified pairs';
  el('progress').textContent = open.length + ' ledger entries open';
  for (const button of document.querySelectorAll('[data-filter]')) button.setAttribute('aria-pressed',String(button.dataset.filter === filter));
  if (!visible.some(row => row.id === selected)) selected = visible[0]?.id;
  const body = el('queue');
  body.replaceChildren();
  for (const row of visible) {
    const tr = part('tr');
    if (row.id === selected) tr.className = 'selected';
    const name = part('td');
    const button = part('button',row.id,'record');
    button.setAttribute('aria-pressed',String(row.id === selected));
    button.onclick = () => { selected = row.id; render(); el('detail').focus({preventScroll:true}); el('detail').scrollIntoView({block:'nearest'}); };
    name.append(button,part('small',row.type ?? 'Bank credit'));
    const state = row.status ?? 'bank';
    const badge = part('td');
    badge.append(part('span',labels[state],'pill ' + state));
    tr.append(name,badge,part('td',money(row.amount),'num'));
    body.append(tr);
  }
  el('empty').hidden = visible.length > 0;
  el('empty').textContent = term ? 'No matching records in this view. Try another search.' : {open:'Every eligible ledger entry has a pair.',paired:'No verified pairs yet.',bank:'Every bank credit has a pair.'}[filter];
  details(visible.find(row => row.id === selected));
}
for (const button of document.querySelectorAll('[data-filter]')) button.onclick = () => { filter = button.dataset.filter; el('query').value = ''; selected = null; render(); };
el('query').oninput = render;
el('reviewNext').onclick = () => {
  selected = result.rows.find(row => row.status === 'suggested')?.id;
  filter = 'open';
  el('query').value = '';
  render();
  el('choice')?.focus();
};
el('import').onclick = () => { el('error').textContent = ''; el('files').showModal(); };
el('dismiss').onclick = () => el('files').close();
el('importForm').onsubmit = async event => {
  event.preventDefault();
  const submit = event.submitter;
  submit.disabled = true;
  try {
    const files = [el('ledgerFile').files[0],el('bankFile').files[0]];
    if (files.some(file => file.size > 2_000_000)) throw Error('Each file must be 2 MB or smaller.');
    const [json,csv] = await Promise.all(files.map(file => file.text()));
    const nextLedger = Tillmatch.readLedger(JSON.parse(json));
    const nextCredits = Tillmatch.readCredits(csv);
    Tillmatch.reconcile(nextLedger, nextCredits);
    ledger = nextLedger; credits = nextCredits; decisions = new Map();
    el('query').value = ''; source = 'Imported batch'; filter = 'open'; selected = null;
    el('notice').textContent = 'Loaded ' + files[0].name + ' and ' + files[1].name + '.';
    render(); el('files').close(); el('importForm').reset();
  } catch (error) { el('error').textContent = error.message; }
  finally { submit.disabled = false; }
};
el('export').onclick = () => {
  const report = {version:1, source, generatedAt:new Date().toISOString(), currency:'INR', unit:'paise', complete:ledger.length > 0 && result.rows.every(r => r.receipt !== null) && !result.unpaired.length, ...result, credits};
  const url = URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
  const link = part('a'); link.href = url; link.download = 'Tillmatch-close.json'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
render();
