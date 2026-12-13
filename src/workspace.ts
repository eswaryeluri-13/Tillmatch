import Dexie from 'dexie'
import {z} from 'zod'
import engine, {type Entry, type Credit, type Result} from './match.js'
import exampleLedger from '../examples/ledger.json'
import csv from '../examples/credits.csv?raw'

const identifier = z.string().trim().min(1)
const record = z.object({id:identifier, date:z.iso.date(), amount:z.number().int().positive()})
const shiftSchema = z.object({
  version:z.literal(2), name:identifier, demo:z.boolean(),
  ledger:z.array(record.extend({type:z.enum(['Sale','Khata repayment'])})).max(10000),
  credits:z.array(record.extend({ref:z.string(), kind:z.enum(['credit','refund','reversal']).optional(), original:z.string().optional()})).max(10000),
  history:z.array(z.object({at:z.iso.datetime(), id:identifier, receipts:z.array(identifier)}))
})
export type Shift = z.infer<typeof shiftSchema>
export type Translate = (english:string,hindi:string)=>string
export function createShift(ledger:Entry[],credits:Credit[],name:string,demo=false):Shift {
  const shift=shiftSchema.parse({version:2,ledger,credits,name,demo,history:[]})
  if(!ledger.length && !credits.length) throw Error('No UPI transactions found.')
  review(shift)
  return shift
}
export function sample():Shift {
  const ledger=engine.readLedger(exampleLedger)
  const credits=engine.readCredits(csv)
  const sale=(id:number,day:number,amount:number)=>{
    ledger.push({id:'O-'+id,date:'2026-12-0'+day,amount:amount*100,type:'Sale'})
  }
  const pay=(id:number,day:number,amount:number,ref:string)=>{
    credits.push({id:'UPI-'+id,date:'2026-12-0'+day,amount:amount*100,ref})
  }
  // Delayed deposits move actual collections to a different day on the chart.
  const earlier=[3200,5400,4100,6800,5350,0,7200]
  earlier.forEach((total,index)=>{
    if(!total) return
    const day=index+1
    const parts=[Math.floor(total*0.48),Math.floor(total*0.32)]
    parts.push(total-parts[0]-parts[1])
    parts.forEach((value,k)=>{
      const id=200+day*10+k
      sale(id,day,value)
      pay(8000+id,day+(k===2 && (day===2||day===4)?1:0),value,'O-'+id)
    })
  })
  sale(401,7,900)
  pay(8401,7,550,'O-401')
  pay(8402,7,350,'O-401')
  sale(402,7,460)
  pay(8403,7,460,'O-402')
  pay(8404,7,460,'O-402')
  sale(403,7,1250)
  sale(404,7,380)
  pay(8405,7,380,'O-404')
  credits.push({id:'REV-8405',date:'2026-12-07',amount:38000,ref:'',kind:'reversal',original:'UPI-8405'})
  return createShift(ledger,credits,'Sample shift',true)
}
export function review(shift:Shift) {
  const approvals=new Map<string,string[]>()
  for(const event of shift.history) {
    if(event.receipts.length) approvals.set(event.id,event.receipts)
    else if(!approvals.delete(event.id)) throw Error('Nothing to undo for '+event.id+'.')
  }
  return engine.reconcileShift(shift.ledger,shift.credits,approvals)
}
export function decide(shift:Shift,id:string,receipts:string[]) {
  const next={...shift,history:[...shift.history,{id,receipts,at:new Date().toISOString()}]}
  review(next)
  return next
}
// Validate the entire audit trail once at the file boundary. An undo must not
// conceal an impossible allocation. Index the baseline once, then visit each
// recorded receipt once per event, without recalculating the whole shift.
function checkHistory(shift:Shift) {
  const baseline=engine.reconcileShift(shift.ledger,shift.credits)
  if(!shift.history.length) return
  const entries=new Map(baseline.rows.map(row=>[row.id,row]))
  const available=new Map(baseline.unpaired.map(credit=>[credit.id,credit]))
  const active=new Map<string,string[]>()
  const reserved=new Set<string>()
  for(const {id,receipts} of shift.history){
    const row=entries.get(id)
    const previous=active.get(id)
    if(!row || !row.remaining || (!receipts.length && !previous)) {
      throw Error('Invalid decision history for '+id+'.')
    }
    // Each decision contains the full selection, including earlier parts.
    for(const receipt of previous ?? []) reserved.delete(receipt)
    if(!receipts.length){
      active.delete(id)
      continue
    }
    let remaining=row.amount
    for(const receipt of receipts){
      const credit=available.get(receipt)
      if(!credit || reserved.has(receipt) || !engine.canApply({...row,remaining},credit)){
        throw Error('Invalid receipt '+receipt+' in the history for '+id+'.')
      }
      remaining-=credit.netAmount
      reserved.add(receipt)
    }
    active.set(id,receipts)
  }
}
export function restore(json:string) {
  const result=shiftSchema.safeParse(JSON.parse(json))
  if(!result.success) throw Error('Choose a Tillmatch 2.0 backup file.')
  const shift=result.data
  if(!shift.ledger.length && !shift.credits.length) throw Error('Empty backup.')
  checkHistory(shift)
  return shift
}
export async function fingerprint(shift:Shift) {
  function sorted<T extends Entry|Credit>(rows:T[]) {
    return [...rows].sort((a,b)=>a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  }
  const ledger=sorted(shift.ledger).map(({id,date,amount,type})=>({id,date,amount,type}))
  const credits=sorted(shift.credits).map(({id,date,amount,ref,kind,original})=>{
    const row={id,date,amount,ref:ref.trim()}
    return kind==='refund' || kind==='reversal' ? {...row,kind,original:original?.trim()} : row
  })
  const payload=JSON.stringify([ledger,credits])
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload))
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
}
export function totalsByDay(shift:Shift) {
  const days=new Map<string,{date:string,expected:number,received:number}>()
  function bucket(date:string){
    if(!days.has(date))days.set(date,{date,expected:0,received:0})
    return days.get(date)!
  }
  for(const row of shift.ledger) bucket(row.date).expected+=row.amount
  for(const row of shift.credits) bucket(row.date).received+=row.kind==='refund'||row.kind==='reversal'?-row.amount:row.amount
  return [...days.values()].sort((a,b)=>a.date.localeCompare(b.date))
}
export function toCSV(result:Result){
  function quote(value:string|number){
    if(typeof value==='number') return '"'+(value/100).toFixed(2)+'"'
    const text=/^\s*[=+@-]/.test(value)?"'"+value:value
    return '"'+text.replaceAll('"','""')+'"'
  }
  const lines:(string|number)[][]=[['record','date','type','status','amount_inr','applied_inr','remaining_inr','receipts','reason']]
  for(const row of result.rows) lines.push([row.id,row.date,row.type,row.status,row.amount,row.applied,row.remaining,row.receipts.join(' | '),row.reason])
  for(const credit of result.unpaired) lines.push([credit.id,credit.date,'Bank','unpaired',credit.netAmount,'',credit.netAmount,'',credit.reason??''])
  return '\uFEFF'+lines.map(row=>row.map(quote).join(',')).join('\r\n')
}
export function download(file:string,body:string,mime='application/json'){
  const url=URL.createObjectURL(new Blob([body],{type:mime}))
  const link=document.createElement('a')
  link.href=url
  link.download=file
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),15000)
}

const db=new Dexie('tillmatch-local-v2')
db.version(1).stores({snapshots:'id'})
export type Snapshot={id:string; saved:string; shift:Shift}
export const snapshots=db.table<Snapshot,string>('snapshots')
export async function saveShift(shift:Shift,previous?:Snapshot) {
  const id=await fingerprint(shift)
  return db.transaction('rw',snapshots,async()=>{
    const current=await snapshots.get(id)
    if(current?.saved!==previous?.saved || (previous && previous.id!==id))throw Error('This shift has another saved version. Open it in Saved shifts first.')
    const timestamp=current ? Math.max(Date.now(),Date.parse(current.saved)+1) : Date.now()
    const next={id,shift,saved:new Date(timestamp).toISOString()}
    await snapshots.put(next)
    return next
  })
}
export async function removeShift(snapshot:Snapshot) {
  await db.transaction('rw',snapshots,async()=>{
    const current=await snapshots.get(snapshot.id)
    if(current?.saved!==snapshot.saved) throw Error('This saved shift changed. Refresh Saved shifts before deleting.')
    await snapshots.delete(snapshot.id)
  })
}
