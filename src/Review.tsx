import {useState, type ReactNode} from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import {ArrowRight, ChevronRight, Search, X, ReceiptText, Wallet, Undo2} from 'lucide-react'
import engine, {type Result,type Row} from './match.js'
import {type Translate} from './workspace'
import {money,dateText} from './visuals'

export function Modal({title,description,close,children,t}:{title:string;description:string;close:()=>void;children:ReactNode;t:Translate}){
  return <Dialog.Root open onOpenChange={v=>{if(!v)close()}}>
    <Dialog.Portal><Dialog.Overlay className="shade"/><Dialog.Content className="modal">
      <div className="line"><Dialog.Title>{title}</Dialog.Title><Dialog.Close className="iconBtn" aria-label={t('Close','बंद करें')}><X size={20}/></Dialog.Close></div>
      <Dialog.Description>{description}</Dialog.Description>{children}
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>
}
const labels:Record<string,[string,string]>={
  matched:['Auto-matched','स्वतः मिला'], confirmed:['Confirmed','पुष्टि हुई'], partial:['Partial','आंशिक'], ambiguous:['Ambiguous','एक से अधिक विकल्प'],
  suggested:['Suggested','सुझाव'], missing:['Missing','नहीं मिला'], split:['Split payment','विभाजित भुगतान'], delayed:['Delayed','देर से मिला'],
  conflict:['Conflict','अंतर'], reversed:['Reversed','वापस हुआ'], duplicate:['Possible duplicate','संभावित डुप्लिकेट']
}
const hindiReasons:Record<string,string>={
  matched:'संदर्भ, तारीख और रकम का मिलान हुआ।',confirmed:'आपने रसीद की पुष्टि की है।',partial:'अभी पूरी राशि का मिलान बाकी है।',
  ambiguous:'कई संभावित मिलान हैं। सही रसीद जाँचें।',suggested:'तारीख और रकम समान हैं। रसीद जाँचें।',missing:'समान भुगतान नहीं मिला। अन्य रसीदें जाँचें।',
  split:'कई रसीदों का योग जाँचें।',delayed:'रसीद बाद की तारीख पर मिली।',conflict:'रसीद की रकम या तारीख जाँचें।',
  reversed:'भुगतान वापस हो चुका है।',duplicate:'एक ही प्रविष्टि के लिए अतिरिक्त जमा की जाँच करें।'
}
function Status({row,t}:{row:Row;t:Translate}){
  return <span className={'status '+row.status}>{t(...labels[row.status])}</span>
}
export function Review({r,row,t,close,apply}:{r:Result;row:Row;t:Translate;close:()=>void;apply:(ids:string[])=>void}){
  const [checked,setChecked]=useState<string[]>([])
  const [more,setMore]=useState(false)
  const [search,setSearch]=useState('')
  const [limit,setLimit]=useState(30)
  const chosen=new Set(checked)
  const suggestions=new Set(row.candidates)
  const eligible=r.unpaired.filter(c=>engine.canApply(row,c))
  const remaining=row.remaining-eligible.reduce((sum,c)=>sum+(chosen.has(c.id)?c.netAmount:0),0)
  const candidates=eligible.filter(c=>(more||suggestions.has(c.id)||chosen.has(c.id))&&c.id.toLowerCase().includes(search.toLowerCase()))
  const evidence=r.credits.filter(c=>row.receipts.includes(c.id)||(c.ref===row.id&&!eligible.includes(c)))
  const competing=r.rows.filter(other=>other.id!==row.id&&other.candidates.some(id=>suggestions.has(id)))
  const hasMore=eligible.some(c=>!suggestions.has(c.id))
  return <Modal title={row.id+' · '+money(row.amount)} description={t(row.reason,hindiReasons[row.status])} close={close} t={t}>
    <div className="line"><span>{row.date} · {row.type}</span><Status row={row} t={t}/></div>
    {competing.length>0&&<p className="attention">{t('Also claimed by ','अन्य विकल्प ')}{competing.slice(0,6).map(o=>o.id).join(', ')}{competing.length>6?'…':''}</p>}
    {evidence.map(c=><div key={c.id} className="receipt"><div><b>{c.id}</b><small>{c.date} · {row.receipts.includes(c.id)?t('Applied','लागू'):t('Reference','संदर्भ')}</small>
      {c.adjustments?.map(a=><small key={a.id}>{a.kind} {a.id} · −{money(a.amount)}</small>)}</div><b>{money(c.netAmount)}</b></div>)}
    {!!row.remaining&&<>
      <h3>{t('Check bank receipts','बैंक की रसीदें जाँचें')}</h3>
      {hasMore&&<label className="check"><input type="checkbox" checked={more} onChange={e=>{setMore(e.target.checked);setSearch('')}}/>{t('Include other eligible credits within 7 days','7 दिनों के अन्य योग्य जमा दिखाएँ')}</label>}
      {(more||candidates.length>30||search)&&<input placeholder={t('Search by receipt ID','रसीद आईडी खोजें')} aria-label={t('Search receipts','रसीद खोजें')} value={search} onChange={e=>setSearch(e.target.value)}/>}
      {!candidates.length&&<p>{t('No matching receipts in this view. Leave the entry open until you have evidence.','इस सूची में कोई रसीद नहीं है। प्रमाण मिलने तक प्रविष्टि खुली रखें।')}</p>}
      {candidates.slice(0,limit).map(c=><label key={c.id} className="receipt"><input type="checkbox" aria-label={c.id} checked={chosen.has(c.id)} disabled={!chosen.has(c.id)&&c.netAmount>remaining}
        onChange={e=>setChecked(e.target.checked?[...checked,c.id]:checked.filter(id=>id!==c.id))}/>
        <div><b>{c.id}</b><small>{c.date} · {c.ref||t('No reference','कोई संदर्भ नहीं')}</small>
        {c.adjustments?.map(a=><small key={a.id}>{a.kind} {a.id} · −{money(a.amount)}</small>)}</div><b>{money(c.netAmount)}</b></label>)}
      {candidates.length>limit&&<button onClick={()=>setLimit(limit+30)}>{t('More receipts','अधिक रसीदें')}</button>}
      <div className="line sum"><span>{t('Remaining after selection','चयन के बाद शेष')}</span><b>{money(remaining)}</b></div>
      {checked.length>0&&<small>{checked.join(' + ')}</small>}
    </>}
    <div className="actions">
      {row.status!=='matched'&&row.receipts.length>0&&<button onClick={()=>apply([])}><Undo2 size={16}/>{t('Undo confirmation','पुष्टि हटाएँ')}</button>}
      {eligible.length>0&&<button className="primary" disabled={!checked.length} onClick={()=>apply([...row.receipts,...checked])}>
      {remaining&&checked.length?t('Apply partial payment','आंशिक भुगतान लागू करें'):t('Confirm match','मिलान की पुष्टि करें')}</button>}
    </div>
  </Modal>
}

export function LedgerTable({r,t,hi,select,all}:{r:Result;t:Translate;hi:boolean;select:(row:Row)=>void;all?:()=>void}){
  const [filter,setFilter]=useState(0)
  const [query,setQuery]=useState('')
  const [limit,setLimit]=useState(40)
  const search=query.trim().toLowerCase()
  const open=r.rows.filter(row=>row.remaining)
  const entries=filter===0?open:filter===1?r.rows.filter(row=>!row.remaining):r.rows
  const filtered=entries.filter(row=>!search||[row.id,row.type,row.date,row.status,String(row.amount/100),...row.candidates,...row.receipts].some(v=>v.toLowerCase().includes(search)))
  const visible=all?filtered.slice(0,5):filtered.slice(0,limit)
  return <section className="card list">
    {all?<div className="line listTitle"><h2>{t('Needs review','जाँच बाकी')} <span className="counter">{open.length}</span></h2><button className="link" onClick={all}>{t('View all','सभी देखें')}<ArrowRight size={15}/></button></div>:
    <div className="filters"><div className="segmented">{[t('Needs review','जाँच बाकी'),t('Reconciled','मिलान हुआ'),t('All entries','सभी')].map((n,i)=><button key={i} aria-pressed={i===filter} onClick={()=>{setFilter(i);setQuery('');setLimit(40)}}>{n}</button>)}</div>
      <label className="search"><Search size={16}/><input type="search" aria-label={t('Find a record','प्रविष्टि खोजें')} placeholder={t('Search ID, amount or status','आईडी या रकम खोजें')} value={query} onChange={e=>setQuery(e.target.value)}/></label></div>}
    <table><thead><tr>{[t('Ledger ID','बही आईडी'),t('Date','तारीख'),t('Type','प्रकार'),t('Status','स्थिति'),t('Amount','रकम')].map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{visible.map(row=><tr key={row.id} onClick={()=>select(row)} className="clickable">
      <td><button className="id" aria-label={row.id}>{row.type==='Sale'?<ReceiptText size={16}/>:<Wallet size={16}/>}{row.id}</button></td>
      <td>{dateText(row.date,hi)}</td><td>{row.type==='Sale'?t('UPI sale','यूपीआई बिक्री'):t('Khata repayment','खाता भुगतान')}</td>
      <td><Status row={row} t={t}/></td><td><b>{money(row.amount)}</b><ChevronRight size={15}/></td></tr>)}</tbody></table>
    {!visible.length&&<p className="empty">{search?t('No matching records','कोई प्रविष्टि नहीं'):t('No entries in this view','इस सूची में कोई प्रविष्टि नहीं')}</p>}
    {!all&&filtered.length>limit&&<button className="more" onClick={()=>setLimit(limit+40)}>{t('Show more','और देखें')}</button>}
  </section>
}
