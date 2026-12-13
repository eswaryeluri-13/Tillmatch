export interface Entry {id:string; type:string; date:string; amount:number}
export interface Credit {id:string; date:string; amount:number; ref:string; kind?:string; original?:string}
export interface Payment extends Credit {netAmount:number; adjustments?:Credit[]; reason?:string}
export interface Row extends Entry {
  status:string; reason:string; candidates:string[]; candidateCount?:number
  receipt:string|null; receipts:string[]; applied:number; remaining:number
}
export interface Result {
  rows:Row[]; unpaired:Payment[]; credits:Payment[]
  expected:number; received:number; matched:number; allocated:number; complete:boolean
}
declare const engine:{
  cells:(line:string)=>string[]
  readLedger:(input:unknown)=>Entry[]
  readCredits:(csv:string)=>Credit[]
  reconcileShift:(ledger:Entry[],credits:Credit[],approvals?:Map<string,string[]>)=>Result
  canApply:(row:Row,credit:Payment)=>boolean
}
export default engine
