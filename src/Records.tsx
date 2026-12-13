import {useState} from 'react'
import {FileDown, Save, RotateCcw, Trash2, Play, Search} from 'lucide-react'
import {download, restore, type Shift, type Snapshot, type Translate, totalsByDay} from './workspace'
import {money,monthText} from './visuals'
import type {Result, Row} from './match.js'

export function Bank({r,t,select}:{r:Result;t:Translate;select:(row:Row)=>void}) {
  const [filter,setFilter]=useState(0)
  const [query,setQuery]=useState('')
  const [limit,setLimit]=useState(40)
  const unpaired=new Set(r.unpaired.map(c=>c.id))
  const all=r.credits.concat(r.unpaired.filter(c=>c.netAmount<0))
  const rows=filter===0?r.unpaired:filter===1?all:all.filter(c=>c.adjustments?.length||c.netAmount<0)
  const filtered=rows.filter(row=>[row.id,row.ref,row.original,...(row.adjustments??[]).map(a=>a.id)].some(s=>s?.toLowerCase().includes(query.trim().toLowerCase())))
  const index=new Map(r.rows.map(row=>[row.id,row]))
  const applied=new Map(r.rows.flatMap(row=>row.receipts.map(id=>[id,row] as const)))
  return <section className="card list">
    <div className="filters"><div className="segmented">{[t('Unpaired','बेमेल'),t('All credits','सभी जमा'),t('Adjustments','समायोजन')].map((s,i)=><button key={i} aria-pressed={filter===i} onClick={()=>{setFilter(i);setQuery('')}}>{s}</button>)}</div>
    <label className="search"><Search size={16}/><input type="search" placeholder={t('Search bank receipts','रसीद खोजें')} aria-label={t('Search bank receipts','रसीद खोजें')} value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
    {filtered.slice(0,limit).map(c=>{
      const linked=applied.get(c.id)??index.get(c.ref)
      return <div className="bankline" key={c.id}><div><b>{c.id}</b><small>{c.date} · {c.ref||c.original||t('No reference','कोई संदर्भ नहीं')}</small></div>
      <div className="grow">{unpaired.has(c.id)?t(c.reason??'Unpaired receipt','बेमेल रसीद'):c.netAmount===0?t('Fully reversed','पूरी वापसी'):t('Applied','लागू')}
        {c.adjustments?.map(a=><small key={a.id}>{a.date} · {a.kind} · {a.id} · −{money(a.amount)}</small>)}</div>
      {linked&&<button className="link" onClick={()=>select(linked)}>{linked.id}</button>}<b>{money(c.netAmount)}</b></div>})}
    {!filtered.length&&<p className="empty">{t('No bank records in this view','कोई रसीद नहीं मिली')}</p>}
    {filtered.length>limit&&<button className="more" onClick={()=>setLimit(limit+40)}>{t('Show more','और देखें')}</button>}
  </section>
}

export function Reports({shift,r,t,hi}:{shift:Shift;r:Result;t:Translate;hi:boolean}){
  const days=totalsByDay(shift)
  const [monthly,setMonthly]=useState(false)
  const totals=new Map<string,{expected:number,received:number}>()
  for(const day of days){
    const key=monthly?day.date.slice(0,7):day.date
    const values=totals.get(key)??{expected:0,received:0}
    values.expected+=day.expected
    values.received+=day.received
    totals.set(key,values)
  }
  return <>
  <section className="card box"><div className="line"><h2>{r.complete?t('Ready to close','समापन के लिए तैयार'):t('Review in progress','जाँच जारी')}</h2>
    <div className="segmented"><button aria-pressed={!monthly} onClick={()=>setMonthly(false)}>{t('Daily','दैनिक')}</button><button aria-pressed={monthly} onClick={()=>setMonthly(true)}>{t('Monthly','मासिक')}</button></div></div>
    <p>{t('Allocated including partial payments','आंशिक भुगतान सहित मिलान')} {money(r.allocated)} · {t('Outstanding','बकाया')} {money(r.expected-r.allocated)} · {r.unpaired.length} {t('unpaired bank records','बेमेल रसीदें')}</p>
    <div className="tableScroll"><table><thead><tr>{[t('Period','अवधि'),t('Ledger','बही'),t('Bank','बैंक'),t('Difference','अंतर')].map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>
    {[...totals].reverse().map(([k,v])=><tr key={k}><td>{monthly?monthText(k,hi):k}</td><td>{money(v.expected)}</td><td>{money(v.received)}</td><td>{money(v.received-v.expected)}</td></tr>)}</tbody></table></div>
  </section>
  <section className="card box"><h2>{t('Outstanding payments','बकाया भुगतान')}</h2>{r.rows.filter(o=>o.remaining).map(o=><div className="bankline" key={o.id}><b>{o.id}</b><span className="grow">{o.date} · {o.status}</span><b>{money(o.remaining)}</b></div>)}
    {r.allocated===r.expected&&<p>{t('All ledger entries covered.','सभी प्रविष्टियों का मिलान हुआ।')}</p>}</section>
  {!!r.unpaired.length&&<section className="card box"><h2>{t('Unpaired bank records','बेमेल रसीदें')}</h2>
    {r.unpaired.map(c=><div className="bankline" key={c.id}><b>{c.id}</b><span className="grow">{c.date} · {c.ref||t('No reference','कोई संदर्भ नहीं')}</span><b>{money(c.netAmount)}</b></div>)}
  </section>}
  <section className="card box"><h2>{t('Decision history','निर्णय इतिहास')}</h2>
    {!shift.history.length&&<p>{t('Your confirmations and reversals will appear here.','आपके निर्णय यहाँ दिखेंगे।')}</p>}
    {[...shift.history].reverse().map((e,i)=><div className="bankline" key={i}><b>{e.id}</b><span className="grow">{e.receipts.join(' + ')||t('Confirmation undone','पुष्टि हटाई गई')}</span><small>{new Date(e.at).toLocaleString(hi?'hi-IN':'en-IN')}</small></div>)}
  </section></>
}

interface StorageProps {
  shift:Shift;t:Translate;saved:Snapshot[];unavailable:boolean
  save:()=>void;open:(s:Shift,snap?:Snapshot)=>void;remove:(s:Snapshot)=>void;warn:(s:string)=>void
}
export function Storage({shift,t,saved,unavailable,save,open,remove,warn}:StorageProps){
  return <>
    <section className="card box"><h2>{t('Keep your work','काम सहेजें')}</h2>
    <p>{t('Save a snapshot in this browser or download a portable backup. Save again after each review session.','इस ब्राउज़र में सहेजें या बैकअप डाउनलोड करें। हर बार बदलाव के बाद सहेजें।')}</p>
    <div className="actions"><button disabled={unavailable} className="primary" onClick={save}><Save size={16}/>{t('Save shift','शिफ्ट सहेजें')}</button>
      <button onClick={()=>download('Tillmatch-backup.json',JSON.stringify(shift))}><FileDown size={16}/>{t('Download backup','बैकअप डाउनलोड करें')}</button>
      <label className="btn fileBtn"><RotateCcw size={16}/>{t('Restore backup','बैकअप खोलें')}<input type="file" accept=".json" onChange={async e=>{
        const file=e.target.files?.[0];e.target.value=''
        if(!file)return
        try{
          if(file.size>64000000)throw Error('Backup exceeds 64 MB.')
          open(restore(await file.text()))
        }catch{warn(t('Invalid backup. Choose a valid Tillmatch 2 backup.','सही बैकअप फ़ाइल चुनें।'))}
      }}/></label></div>
    </section>
    <section className="card box"><h2>{t('On this device','इस डिवाइस पर')}</h2>
      {unavailable?<p>{t('Local storage unavailable. Use Download backup to keep your work.','स्थानीय संग्रहण उपलब्ध नहीं है। बैकअप डाउनलोड करें।')}</p>:!saved.length&&<p>{t('No shifts saved in this browser yet.','कोई शिफ्ट सहेजी नहीं गई।')}</p>}
      {saved.map(s=><div className="bankline" key={s.id}><div className="grow"><b>{s.shift.name}</b><small>{new Date(s.saved).toLocaleString()} · {s.shift.ledger.length} {t('entries','प्रविष्टियाँ')} · {s.id.slice(0,8)}</small></div>
        <button onClick={()=>open(restore(JSON.stringify(s.shift)),s)}><Play size={14}/>{t('Open saved shift','सहेजी गई शिफ्ट खोलें')}</button><button aria-label={t('Delete saved shift','शिफ्ट हटाएँ')} onClick={()=>remove(s)}><Trash2 size={16}/></button></div>)}
    </section>
  </>
}
