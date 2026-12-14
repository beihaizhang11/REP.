import type { Exercise } from './catalog'
export type Segment = { grams:number, reps:number }
export type Entry = { id:string, recordedAt:number, segments:Segment[], editedAt?:number }
export type Block = { id:string, exercise:Exercise, sets:Entry[] }
export type Draft = Segment & { id:string, parts:Segment[], phase:'weight'|'reps', dirty:boolean }
export type Session = {
  version:1, id:string, date:string, title:string, live:boolean, completed:boolean,
  createdAt:number, endedAt?:number, duration?:number, blocks:Block[], draft?:Draft
}
export const uid = () => Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12)
export const pad = (n:number) => String(n).padStart(2,'0')
export function dateKey(d = new Date()) {
  return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
}
export function validDate(s:string) {
  return typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) && dateKey(new Date(s+'T12:00:00'))===s && s<=dateKey()
}
export const clock = (n:number) => {
  const s=Math.max(0,Math.floor(n))
  return (s>=3600?pad(Math.floor(s/3600))+':':'')+pad(Math.floor(s/60)%60)+':'+pad(s%60)
}
export const kg = (grams:number) => String(grams/1000)
export function display(e:Exercise,parts:Segment[]) {
  return parts.map(p => e.basis==='none'?p.reps+' 次':(e.basis==='assisted'?'助力 ':'')+kg(p.grams)+' kg × '+p.reps).join('  +  ')
}
export function makeSession(live:boolean,date=dateKey(),duration?:number):Session {
  if (!validDate(date)) throw Error('请选择有效的训练日期')
  return { version:1,id:uid(),date,title:'',live,completed:false,createdAt:Date.now(),duration,blocks:[] }
}
export const last = <T>(items:T[]):T|undefined => items[items.length-1]
export function entries(w:Session) {
  return w.blocks.flatMap(block=>block.sets.map(set=>({set,block})))
}
export function sessionName(w:Session) {
  return w.title || [...new Set(w.blocks.filter(b=>b.sets.length).map(b=>b.exercise.muscle))].join(' · ') || '自由训练'
}
export const sortSessions = (a:Session,b:Session) => b.date.localeCompare(a.date)||b.createdAt-a.createdAt
export function summary(w:Session) {
  const unique=new Set<string>()
  let count=0,reps=0,volume=0,comparable=false
  for (const {set,block:{exercise:e}} of entries(w)) {
    unique.add(e.id); count++
    for(const p of set.segments) {
      reps+=p.reps
      if(e.basis==='total'||e.basis==='per_hand'){
        comparable=true
        volume+=p.grams*p.reps*(e.basis==='per_hand'?2:1)
      }
    }
  }
  return { exercises:unique.size,count,reps,volume:comparable?kg(volume):'—' }
}
export function validParts(parts:Segment[],e:Exercise) {
  return Array.isArray(parts) && parts.length>0 && parts.every(p=>
    Number.isInteger(p.grams)&&p.grams>=0&&p.grams<=9999999&&(e.basis!=='none'||p.grams===0)
    &&Number.isInteger(p.reps)&&p.reps>0&&p.reps<=9999)
}
export function recent(w:Session,history:Session[],e:Exercise,since:number) {
  for (const session of [w,...history]) {
    if(session.id!==w.id && session.date>w.date) continue
    for(let i=session.blocks.length-1;i>=0;i--){
      const b=session.blocks[i]
      if(b.exercise.id!==e.id || b.exercise.basis!==e.basis) continue
      const entry=last(b.sets.filter(s=>session.id===w.id||s.recordedAt>since))
      if(entry) return entry
    }
  }
}
export function makeDraft(e:Exercise,prev?:Entry):Draft {
  return { id:uid(),grams:prev?.segments[0].grams??0,reps:prev?.segments[0].reps??1,
    dirty:false,phase:e.basis==='none'?'reps':'weight',parts:[] }
}
export function select(w:Session,e:Exercise,history:Session[],since:number) {
  if(w.completed||w.draft) throw Error('请先结束当前动作')
  w.draft=makeDraft(e,recent(w,history,e,since))
  w.blocks.push({id:uid(),exercise:{...e},sets:[]})
}
export function leaveBlock(w:Session) {
  delete w.draft
  if(last(w.blocks)?.sets.length===0) w.blocks.pop()
}
export function segments(d:Draft) {
  return [...d.parts,{grams:d.grams,reps:d.reps}]
}
export function save(w:Session,id:string,repeat?:Entry) {
  const b=last(w.blocks),d=w.draft
  if(w.completed||!b||!d||d.id!==id||entries(w).some(x=>x.set.id===id)) throw Error('请勿重复确认')
  if(!repeat&&d.phase!=='reps') throw Error('请先确认重量')
  const parts=repeat?repeat.segments.map(p=>({...p})):segments(d)
  if(!validParts(parts,b.exercise)) throw Error('请检查重量和次数')
  const entry={id,recordedAt:Date.now(),segments:parts}
  b.sets.push(entry)
  w.draft=makeDraft(b.exercise,entry)
}
export function finish(w:Session,now=Date.now()) {
  if(w.completed||w.draft?.dirty) throw Error('请先处理草稿')
  leaveBlock(w)
  if(!entries(w).length) throw Error('空训练无需保存')
  w.completed=true
  if(w.live) {
    w.endedAt=now
    w.duration=Math.max(0,Math.floor((now-w.createdAt)/1000))
  }
}
// Each block keeps a snapshot. Splitting a block allows arbitrary interleaving.
export function move(w:Session,id:string,direction:number) {
  const list=entries(w),i=list.findIndex(x=>x.set.id===id),j=i+direction
  if(i<0||!list[j]||!w.completed) return
  ;[list[i],list[j]]=[list[j],list[i]]
  w.blocks=[]
  for(const {set,block} of list){
    let b=last(w.blocks)
    if(!b||b.exercise.id!==block.exercise.id||b.exercise.basis!==block.exercise.basis) {
      b={id:uid(),exercise:block.exercise,sets:[]}
      w.blocks.push(b)
    }
    b.sets.push(set)
  }
}
export function rank(all:Exercise[],sessions:Session[],current:Session|undefined,since:number) {
  const scores=new Map<string,number>()
  const context=current && last(entries(current))?.block.exercise.id
  for(const w of current?[current,...sessions]:sessions){
    let prior=''
    for(const b of w.blocks) {
      const s=last(b.sets.filter(x=>x.recordedAt>since))
      if(!s) continue
      const id=b.exercise.id
      const age=Math.max(0,Date.now()-new Date(w.date+'T00:00:00').getTime())/86400000
      scores.set(id,(scores.get(id)||0)+(1+(prior===context?3:0))/(1+age/21))
      prior=id
    }
  }
  return [...all].sort((a,b)=>(scores.get(b.id)||0)-(scores.get(a.id)||0))
}
export function frequentWeights(e:Exercise,sessions:Session[],since:number) {
  const hits=new Map<number,number>()
  for(const w of sessions) for (const b of w.blocks) if(b.exercise.id===e.id && b.exercise.basis===e.basis)
    for(const s of b.sets) if(s.recordedAt>since) for(const p of s.segments) hits.set(p.grams,(hits.get(p.grams)||0)+1)
  return [...hits.keys()].sort((a,b)=>hits.get(b)!-hits.get(a)!).slice(0,4)
}
