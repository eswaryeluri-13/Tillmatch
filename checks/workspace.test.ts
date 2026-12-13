import {expect, it, vi} from 'vitest'
import Dexie from 'dexie'
import {sample, decide, restore, review, toCSV, totalsByDay, fingerprint, removeShift, snapshots, saveShift} from '../src/workspace'
it('restores decisions, undo and the full audit trail',()=>{
  const pending = sample()
  const matched = decide(pending,'O-305',['UPI-8105'])
  expect(review(matched).matched - review(pending).matched).toBe(32000)
  const restored = restore(JSON.stringify(matched))
  expect(review(restored)).toEqual(review(matched))
  const undone = decide(restored,'O-305',[])
  expect(review(undone)).toEqual(review(pending))
  expect(undone.history).toHaveLength(2)
})
it('rejects an inconsistent saved decision',()=>{
  const draft=sample()
  draft.history.push({at:new Date().toISOString(),id:'O-304',receipts:['UPI-8101']})
  expect(()=>restore(JSON.stringify(draft))).toThrow()
})
it('rejects a malformed backup',()=>{
  expect(()=>restore('{"version":1}')).toThrow()
})
it('blocks a spreadsheet formula in a receipt ID',()=>{
  const draft=sample()
  draft.credits[0].id='=1+1'
  expect(toCSV(review(draft))).toContain("'=1+1")
})
it('identifies a repeated batch independently of file order',async()=>{
  const a=sample()
  const b=sample()
  b.ledger.reverse()
  b.credits.reverse()
  expect(await fingerprint(a)).toBe(await fingerprint(b))
})
it('aggregates actual receipts including adjustments by bank posting date',()=>{
  const draft=sample()
  const days=totalsByDay(draft)
  expect(days.reduce((sum,d)=>sum+d.received,0)).toBe(review(draft).received)
  expect(days.reduce((sum,d)=>sum+d.expected,0)).toBe(review(draft).expected)
})
it.each([
  ['unknown receipt', 'O-302', ['unknown']],
  ['unknown sale', 'O-UNKNOWN', ['UPI-8102']],
  ['mismatched reference', 'O-302', ['UPI-8104']],
  ['twice-applied receipt', 'O-302', ['UPI-8102','UPI-8102']],
  ['unavailable reversed receipt', 'O-404', ['UPI-8405']],
  ['excess cumulative amount', 'O-402', ['UPI-8403','UPI-8404']],
  ['already matched sale', 'O-301', ['UPI-8101']]
] as const)('rejects a historical %s even after an undo',(_,id,receipts)=>{
  const draft=sample()
  const at=new Date().toISOString()
  draft.history.push({id,receipts:[...receipts],at},{id,receipts:[],at})
  expect(()=>restore(JSON.stringify(draft))).toThrow()
})
it('rejects transient receipt reuse across entries',()=>{
  const draft=decide(sample(),'O-302',['UPI-8102'])
  const at=new Date().toISOString()
  draft.history.push({id:'O-303',receipts:['UPI-8102'],at},{id:'O-303',receipts:[],at})
  expect(()=>restore(JSON.stringify(draft))).toThrow()
})
it('releases an undone receipt and supports additive partial approvals',()=>{
  let shift=decide(sample(),'O-302',['UPI-8102'])
  shift=decide(shift,'O-302',[])
  shift=decide(shift,'O-303',['UPI-8102'])
  shift=decide(shift,'O-401',['UPI-8401'])
  shift=decide(shift,'O-401',['UPI-8401','UPI-8402'])
  expect(restore(JSON.stringify(shift))).toEqual(shift)
})
it('rejects undo without an active manual approval',()=>{
  expect(()=>decide(sample(),'O-301',[])).toThrow()
  const draft=sample()
  draft.history.push({id:'O-305',receipts:[],at:new Date().toISOString()})
  expect(()=>restore(JSON.stringify(draft))).toThrow()
})
it('credits with optional fields have the same identity as the four-column CSV',async()=>{
  const draft=sample()
  const explicit=sample()
  explicit.credits[0]={...explicit.credits[0],original:'',kind:'credit'}
  expect(await fingerprint(draft)).toBe(await fingerprint(explicit))
})
it('exports an unmatched refund as numeric INR and protects text IDs',()=>{
  const draft=sample()
  draft.credits.push({id:'-orphan',amount:2550,kind:'refund',original:'lost',date:'2026-12-07',ref:''})
  const csv=toCSV(review(draft))
  expect(csv).toContain("'-orphan")
  expect(csv).toContain('-25.50')
  expect(csv).not.toContain("'-25.50")
})
it('rejects stale deletes and protects saves made within a single millisecond',async()=>{
  const shift=sample()
  const id=await fingerprint(shift)
  const saved='2026-12-08T13:10:04.183Z'
  const original={id,shift,saved}
  vi.useFakeTimers().setSystemTime(new Date(saved))
  try {
    vi.spyOn(snapshots.db,'transaction').mockImplementation((...args:unknown[])=>{
      const run=args.at(-1) as ()=>Promise<unknown>
      return Dexie.Promise.resolve(run())
    })
    const get=vi.spyOn(snapshots,'get').mockResolvedValue(original)
    vi.spyOn(snapshots,'put').mockResolvedValue(id)
    const del=vi.spyOn(snapshots,'delete').mockResolvedValue(undefined)
    const latest=await saveShift(shift,original)
    expect(latest.saved).not.toBe(saved)
    get.mockResolvedValue(latest)
    await expect(removeShift(original)).rejects.toThrow()
    expect(del).not.toHaveBeenCalled()
    await removeShift(latest)
    expect(del).toHaveBeenCalledWith(id)
  } finally {
    vi.restoreAllMocks()
    vi.useRealTimers()
  }
})
