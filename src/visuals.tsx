import {useState} from 'react'
import {Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts'
import {ArrowDownLeft, BadgeCheck, BookOpen, CircleAlert} from 'lucide-react'
import {type Result} from './match.js'
import {type Translate, type totalsByDay} from './workspace'

const inr = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'})
export const money=(n:number)=>inr.format(n/100)
export const dateText=(s:string,hi=false)=>new Date(s+'T12:00:00Z').toLocaleDateString(hi?'hi-IN':'en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
export const monthText=(s:string,hi=false)=>new Date(s.slice(0,7)+'-01T12:00:00Z').toLocaleDateString(hi?'hi-IN':'en-GB',{month:'long',year:'numeric',timeZone:'UTC'})

export function Metrics({r,t}:{r:Result,t:Translate}){
  const gap=r.received-r.expected
  const stats=[
    {title:t('Ledger total','बही का कुल'),value:r.expected,icon:BookOpen,note:r.rows.length+t(' entries',' प्रविष्टियाँ')},
    {title:t('Bank received','बैंक में प्राप्त'),value:r.received,icon:ArrowDownLeft,note:r.credits.length+t(' credits, net of refunds',' जमा, रिफ़ंड घटाकर')},
    {title:t('Reconciled','मिलान हुआ'),value:r.matched,icon:BadgeCheck,note:r.rows.filter(row=>!row.remaining).length+t(' verified entries',' सत्यापित प्रविष्टियाँ')},
    {title:t('Difference','अंतर'),value:Math.abs(gap),icon:CircleAlert,note:gap<0?t('Short in bank','बैंक में कम'):gap>0?t('Extra in bank','बैंक में अधिक'):t('Totals agree','कुल समान हैं')},
  ]
  return <section className="metrics" aria-label={t('Batch totals','कुल रकम')}>{stats.map(({title,value,icon:Icon,note},i)=>
    <div className={'card metric metric'+i} key={i}>
      <div className="metricTitle"><Icon size={17}/>{title}</div>
      <strong id={i===2?'matched':undefined}>{money(value)}</strong><small>{note}</small>
    </div>)}</section>
}
type Days=ReturnType<typeof totalsByDay>
export function Trends({days,r,t,hi}:{days:Days,r:Result,t:Translate,hi:boolean}){
  const [range,setRange]=useState('7')
  const last=Date.parse(days.at(-1)!.date+'T00:00:00Z')
  const byDay=new Map(days.map(d=>[d.date,d]))
  const plot=Array.from({length:Number(range)},(_,i)=>{
    const date=new Date(last-(Number(range)-1-i)*86400000).toISOString().slice(0,10)
    const record=byDay.get(date)
    return {date:dateText(date,hi),ledger:(record?.expected??0)/100,bank:(record?.received??0)/100}
  })
  const done=r.rows.filter(row=>!row.remaining).length
  const manual=r.rows.filter(row=>row.status==='confirmed').length
  const percentage=(n:number)=>r.rows.length?100*n/r.rows.length:0
  const legend=[[t('Auto-matched','स्वतः मिलान'),done-manual],[t('Confirmed','पुष्टि हुई'),manual],[t('Needs review','जाँच बाकी'),r.rows.length-done]] as const
  return <section className="charts">
    <div className="card chart"><div className="line"><h2>{t('Collection trends','संग्रह का रुझान')}</h2>
      <select aria-label={t('Chart range','चार्ट अवधि')} value={range} onChange={e=>setRange(e.target.value)}>
        {[7,30].map(n=><option key={n} value={n}>{t('Last '+n+' days','पिछले '+n+' दिन')}</option>)}
      </select></div>
      <div className="key"><span><i/>{t('Ledger','बही')}</span><span><i/>{t('Bank','बैंक')}</span></div>
      <div className="plot"><ResponsiveContainer width="100%" height="100%"><AreaChart data={plot} margin={{top:10,right:13,left:0,bottom:0}}>
        <defs><linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10a283" stopOpacity=".17"/><stop offset="100%" stopColor="#10a283" stopOpacity=".005"/></linearGradient></defs>
        <CartesianGrid stroke="#e9edeb" vertical={false} strokeDasharray="3 4"/>
        <XAxis dataKey="date" axisLine={false} tickLine={false} tickMargin={10} minTickGap={15} tick={{fill:'#596966',fontSize:11}}/>
        <YAxis axisLine={false} tickLine={false} width={49} tickMargin={9} tick={{fill:'#596966',fontSize:11}} tickFormatter={v=>'₹'+Intl.NumberFormat('en',{notation:'compact'}).format(v)}/>
        <Tooltip formatter={value=>money(Math.round(Number(value)*100))} contentStyle={{borderRadius:12,fontSize:13}}/>
        <Area type="monotone" isAnimationActive={false} dataKey="ledger" name={t('Ledger','बही')} strokeWidth={2.5} stroke="#087e68" fill="url(#trendFill)" dot={{r:3,strokeWidth:2,fill:'#fff'}}/>
        <Area type="monotone" isAnimationActive={false} dataKey="bank" name={t('Bank','बैंक')} strokeWidth={2.2} strokeDasharray="6 5" stroke="#de8c2b" fill="none"/>
      </AreaChart></ResponsiveContainer></div>
    </div>
    <div className="card progress"><h2>{t('Match progress','मिलान की प्रगति')}</h2>
      <div className="ring" style={{background:r.rows.length?'conic-gradient(#087a63 0 '+percentage(done-manual)+'%, #70cfb3 0 '+percentage(done)+'%, #fae1b1 0)':'#e9edeb'}}>
        <div><strong>{Math.floor(percentage(done))}%</strong><small id="shiftRatio">{done} / {r.rows.length} {t('matched','मिले')}</small></div>
      </div>
      <div className="legend">{legend.map(([label,value])=><div key={label}><i/>{label}<b>{value}</b></div>)}</div>
    </div>
  </section>
}
