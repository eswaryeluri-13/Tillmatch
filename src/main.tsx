import {useState,useEffect,useMemo,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutDashboard, ArrowLeftRight, Landmark, ChartColumn, FolderClock, ArrowUpRight, CirclePlay, Upload, Download, ChevronDown, CalendarDays, Languages, ShieldCheck, Store, Menu, RotateCcw, CheckCheck, ArrowRight, X, Printer, FileText, FileSpreadsheet, ListChecks} from 'lucide-react'
import {Metrics, Trends, dateText, money} from './visuals'
import {ImportDialog} from './ImportDialog'
import {LedgerTable, Modal, Review} from './Review'
import {Bank, Storage, Reports} from './Records'
import {createShift, sample, totalsByDay, decide, toCSV, review, saveShift, snapshots, fingerprint, removeShift, type Snapshot, type Shift, download} from './workspace'
import {type Row} from './match.js'
import './style.css'

const workshop='https://eswaryeluri-13.github.io/Tillmatch/workshop/#invoice'
function App(){
  const [shift,setShift]=useState(sample)
  const [screen,setScreen]=useState(0)
  const [showNav,setShowNav]=useState(false)
  const [hi,setHi]=useState(false)
  const [tour,setTour]=useState(-1)
  const [row,setRow]=useState<Row>()
  const [importing,setImporting]=useState(false)
  const [saved,setSaved]=useState<Snapshot[]>([])
  const [origin,setOrigin]=useState<Snapshot>()
  const [unavailable,setUnavailable]=useState(false)
  const [notice,setNotice]=useState('')
  const [exporting,setExporting]=useState(false)
  const exportWrap=useRef<HTMLDivElement>(null)
  const t=(en:string,hindi:string)=>hi?hindi:en
  const unsaved=shift.history.length>0&&origin?.shift!==shift
  const r=useMemo(()=>review(shift),[shift])
  const days=useMemo(()=>totalsByDay(shift),[shift.credits,shift.ledger])
  const first=days[0].date,last=days.at(-1)!.date
  const period=(first===last?'':dateText(first,hi)+(first.slice(0,4)===last.slice(0,4)?'':' '+first.slice(0,4))+' – ')+dateText(last,hi)+' '+last.slice(0,4)
  const nav=[t('Overview','अवलोकन'),t('Match desk','मिलान'),t('Bank activity','बैंक गतिविधि'),t('Reports','रिपोर्ट'),t('Saved shifts','सहेजी गई शिफ्ट')]
  const icons=[LayoutDashboard,ArrowLeftRight,Landmark,ChartColumn,FolderClock]
  const steps=[
    [t('Compare the totals','रकम की तुलना करें'),t('Compare bank receipts with UPI sales and khata repayments. The gap is the net difference. Two errors can cancel each other out.','बिक्री और खाता भुगतान की बैंक जमा से तुलना करें। दो गलतियाँ एक दूसरे को छिपा सकती हैं।')],
    [t('Check the evidence','रसीदें जाँचें'),shift.demo?t('Open O-305 and verify UPI-8105 against the ₹320 sale. Try O-401 to combine two payments. O-302 and O-303 share a possible receipt.','O-305 के लिए ₹320 की रसीद UPI-8105 जाँचें। O-401 में दो भुगतान जोड़ें। O-302 और O-303 की संभावित रसीद एक है।'):t('Open an unpaid entry and compare its reference, amount and date with each deposit. Leave uncertain receipts open.','बकाया प्रविष्टि खोलें और संदर्भ, राशि और तारीख की तुलना हर जमा से करें। संदेह होने पर पुष्टि न करें।')],
    [t('Keep a record','रिकॉर्ड रखें'),t('Undo any manual decision in Match desk. Check Bank activity for stray credits. Save your shift before leaving, then export the close report.','मिलान में निर्णय बदलें। शेष जमा जाँचें। निकलने से पहले शिफ्ट सहेजें और रिपोर्ट निकालें।')]
  ]
  function go(index:number){
    setScreen(index);setShowNav(false);setExporting(false);setNotice('');window.scrollTo(0,0)
  }
  function load(next:Shift,snap?:Snapshot){
    if(unsaved&&!window.confirm(t('Replace this shift and discard unsaved decisions?','बिना सहेजे इस शिफ्ट को बदलें?')))return false
    setShift(next);setOrigin(snap?{...snap,shift:next}:undefined);setRow(undefined);go(0)
    return true
  }
  async function refresh(){
    try{setSaved((await snapshots.toArray()).sort((a,b)=>b.saved.localeCompare(a.saved)));setUnavailable(false)}
    catch{setUnavailable(true)}
  }
  useEffect(()=>{if(screen===4)void refresh()},[screen])
  useEffect(()=>{document.documentElement.lang=hi?'hi':'en'},[hi])
  useEffect(()=>{
    function dismiss(e:MouseEvent){if(!exportWrap.current?.contains(e.target as Node))setExporting(false)}
    function escape(e:KeyboardEvent){if(e.key==='Escape'){setExporting(false);setShowNav(false)}}
    document.addEventListener('click',dismiss)
    document.addEventListener('keydown',escape)
    return ()=>{document.removeEventListener('click',dismiss);document.removeEventListener('keydown',escape)}
  },[])
  useEffect(()=>{
    if(!unsaved)return
    function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[unsaved])
  async function storageAction(action:()=>Promise<void>){
    try{await action()}catch(e){setNotice(e instanceof Error?e.message:'Storage unavailable.')}
    await refresh()
  }
  function exportAs(index:number){
    setExporting(false)
    if(index===0) download('Tillmatch-close.json',JSON.stringify({version:2,unit:'paise',currency:'INR',source:shift.name,generatedAt:new Date().toISOString(),...r,history:shift.history},null,2))
    if(index===1) download('Tillmatch-close.csv',toCSV(r),'text/csv;charset=utf-8')
    if(index===2){go(3);requestAnimationFrame(()=>requestAnimationFrame(()=>window.print()))}
  }
  const status=shift.demo?t('Sample shift','नमूना शिफ्ट'):t('Imported batch','आयातित बैच')
  const outstanding=r.rows.filter(o=>o.remaining).length
  return <div className="app">
    {showNav&&<button className="scrim" aria-label={t('Close menu','मेनू बंद करें')} onClick={()=>setShowNav(false)}/>}
    <aside className={showNav?'shown':''}>
      <div className="logo"><span><CheckCheck size={25} strokeWidth={2.7}/></span>Tillmatch</div>
      <div className="shop"><Store size={18}/><div><b>{shift.demo?t('Kirana Store','किराना स्टोर'):t('My workspace','मेरा कार्यक्षेत्र')}</b><small>{status}</small></div></div>
      <nav aria-label={t('Workspace','कार्यक्षेत्र')}>{nav.map((name,i)=>{
        const Icon=icons[i]
        return <button key={i} aria-current={screen===i?'page':undefined} onClick={()=>go(i)}><Icon size={18}/>{name}
          {i===1&&outstanding>0&&<span className="count">{outstanding}</span>}{i===4&&unsaved&&<i className="dot"/>}</button>
      })}</nav>
      <div className="bottom">
        <button onClick={()=>{setShowNav(false);setTour(0)}}><CirclePlay size={18}/>{t('Quick tour','त्वरित परिचय')}</button>
        <a href={workshop}><ArrowUpRight size={18}/>{t('ShopLedger workshop','ShopLedger कार्यशाला')}</a>
        <div className="privacy"><ShieldCheck size={18}/><span>{t('Local processing','स्थानीय प्रोसेसिंग')}<small>{t('Files stay on this device','फ़ाइलें यहीं रहती हैं')}</small></span></div>
      </div>
    </aside>
    <main id="main">
      <header><div className="crumb"><button className="hamburger iconBtn" aria-label={t('Open menu','मेनू खोलें')} onClick={()=>setShowNav(true)}><Menu size={21}/></button>
        <span className="dest">{t('Workspace','कार्यक्षेत्र')}<span>/</span></span><b>{nav[screen]}</b></div>
        <div className="headerRight">
          {unsaved&&<button className="link unsaved" onClick={()=>go(4)}>{t('Unsaved changes','बदलाव सहेजें')}</button>}
          <button className="link language" onClick={()=>setHi(!hi)}><Languages size={16}/>{hi?'English':'हिन्दी'}</button>
          <span className="local"><i/>{status}</span>
        </div>
      </header>
      <div className="content">
        <div className="heading line"><div><h1>{screen===0?t('Shift overview','शिफ्ट का अवलोकन'):nav[screen]}</h1><div className="period"><CalendarDays size={15}/>{period}</div></div>
          <div className="actions">
            <button className="outline" onClick={()=>setImporting(true)}><Upload size={16}/>{t('Import files','आयात करें')}</button>
            <div className="export" ref={exportWrap}><button className="primary" aria-expanded={exporting} onClick={()=>setExporting(!exporting)}><Download size={16}/>{t('Export report','रिपोर्ट लें')}<ChevronDown size={14}/></button>
              {exporting&&<div className="menu">{[t('JSON report','JSON रिपोर्ट'),t('CSV report','CSV रिपोर्ट'),t('Print / PDF','प्रिंट / PDF')].map((n,i)=>{
                const Icon=[FileText,FileSpreadsheet,Printer][i]
                return <button key={i} onClick={()=>exportAs(i)}><Icon size={16}/>{n}</button>
              })}</div>}</div>
          </div>
        </div>
        {notice&&<div className="notice" role="status">{notice}<button className="iconBtn" aria-label={t('Dismiss','बंद करें')} onClick={()=>setNotice('')}><X size={16}/></button></div>}
        {(screen===0||screen===3)&&<Metrics r={r} t={t}/>}
        {screen===0&&<><Trends days={days} r={r} t={t} hi={hi}/><LedgerTable r={r} t={t} hi={hi} select={setRow} all={()=>go(1)}/></>}
        {screen===1&&<LedgerTable r={r} t={t} hi={hi} select={setRow}/>}
        {screen===2&&<Bank r={r} t={t} select={setRow}/>}
        {screen===3&&<Reports r={r} shift={shift} hi={hi} t={t}/>}
        {screen===4&&<><Storage shift={shift} t={t} open={load} saved={saved} unavailable={unavailable} warn={setNotice}
          save={()=>storageAction(async()=>{setOrigin(await saveShift(shift,origin));setNotice(t('Shift saved on this device.','शिफ्ट सहेजी गई।'))})}
          remove={s=>storageAction(async()=>{
            if(!confirm(t('Delete this saved snapshot from this device?','सहेजी गई शिफ्ट हटाएँ?')))return
            await removeShift(s)
            if(origin?.id===s.id)setOrigin(undefined)
            setNotice(t('Snapshot deleted.','शिफ्ट हटाई गई।'))
          })}/><button className="outline" onClick={()=>load(sample())}><RotateCcw size={15}/>{t('Load fresh sample','नया नमूना खोलें')}</button></>}
      </div>
    </main>
    <ImportDialog open={importing} onOpenChange={setImporting} lang={hi?'hi':'en'} onImport={async(ledger,credits,label)=>{
      const next=createShift(ledger,credits,label)
      const id=await fingerprint(next)
      if(id===await fingerprint(shift))throw Error(t('This batch is already open.','यह बैच पहले से खुला है।'))
      const existing=await snapshots.get(id).catch(()=>undefined)
      if(existing)throw Error(t('This batch is already in Saved shifts. Open it there.','यह बैच पहले ही सहेजा गया है।'))
      if(!load(next))throw Error(t('Import cancelled.','आयात रद्द हुआ।'))
    }}/>
    {row&&<Review row={row} r={r} t={t} close={()=>setRow(undefined)} apply={ids=>{
      setShift(decide(shift,row.id,ids));setRow(undefined)
      setNotice(row.id+' · '+(ids.length?t('Receipt selection applied.','रसीदें लागू हुईं।'):t('Confirmation undone.','पुष्टि हटाई गई।')))
    }}/>}
    {tour>=0&&<Modal title={steps[tour][0]} description={steps[tour][1]} close={()=>setTour(-1)} t={t}>
      <div className="tour"><ListChecks size={21}/>{tour+1} / 3 · {t('Quick tour','त्वरित परिचय')}</div>
      <div className="actions">{tour>0&&<button onClick={()=>setTour(tour-1)}>{t('Back','पीछे')}</button>}
        <button className="primary" onClick={()=>{if(tour<2)setTour(tour+1);else{setTour(-1);go(1)}}}>{tour<2?t('Next step','आगे'):t('Start review','जाँच शुरू करें')}<ArrowRight size={15}/></button></div>
    </Modal>}
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
if(location.protocol==='https:' || location.hostname==='localhost'){
  const manifest=document.createElement('link')
  manifest.rel='manifest'
  manifest.href='./manifest.webmanifest'
  document.head.append(manifest)
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>console.warn('Offline cache unavailable.'))
}
