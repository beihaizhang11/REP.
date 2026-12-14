import { bases, builtin, muscles, type Exercise } from './catalog'
import { entries, last, segments, uid, validDate, validParts, type Session } from './workout'
export type Preferences={custom:Exercise[],vibrate:boolean,since:number}
export const defaults=():Preferences=>({custom:[],vibrate:true,since:0})
export type Backup={version:1,prefs:Preferences,sessions:Session[]}
export interface Storage {
  keys():string[]
  read(key:string):string
  write(key:string,value:string):void
  remove(key:string):void
}
function check(value:unknown):asserts value {
  if(!value) throw Error('数据格式无效，请检查版本、日期、动作和组数据')
}
const timestamp=(v:number)=>Number.isSafeInteger(v)&&v>=0
const label=(v:string)=>typeof v==='string'&&v.length<=48
export function validate(data:Backup) {
  check(data?.version===1&&Array.isArray(data.sessions))
  const p=data.prefs
  check(p&&Array.isArray(p.custom)&&typeof p.vibrate==='boolean'&&timestamp(p.since))
  const ids=new Set<string>()
  function unique(id:string) {
    check(typeof id==='string'&&/^[a-z0-9-]{1,70}$/.test(id)&&!ids.has(id))
    ids.add(id)
  }
  const catalog = new Map(builtin.map(e=>[e.id,e]))
  function exercise(e:Exercise){
    check(label(e.name)&&e.name.trim()&&muscles.includes(e.muscle)&&Object.keys(bases).includes(e.basis))
    check(Number.isInteger(e.step)&&e.step>0&&e.step<=9999999&&(e.aliases===undefined||typeof e.aliases==='string'))
  }
  for (const e of p.custom) {
    exercise(e);unique(e.id);check(!catalog.has(e.id));catalog.set(e.id,e)
  }
  const active=new Set<boolean>()
  for(const w of data.sessions) {
    unique(w.id)
    check(w.version===1&&validDate(w.date)&&label(w.title)&&timestamp(w.createdAt)&&Array.isArray(w.blocks))
    check(typeof w.live==='boolean'&&typeof w.completed==='boolean')
    check(w.duration===undefined||timestamp(w.duration))
    if(!w.completed){check(!active.has(w.live));active.add(w.live)}
    if(w.live&&w.completed) check(timestamp(w.endedAt!)&&timestamp(w.duration!))
    if(!w.live) check(w.endedAt===undefined)
    for(const b of w.blocks){
      unique(b.id);exercise(b.exercise)
      check(catalog.get(b.exercise.id)?.basis===b.exercise.basis&&Array.isArray(b.sets))
      check(b.sets.length||(w.draft&&b===last(w.blocks)))
      for(const s of b.sets) {
        unique(s.id);check(timestamp(s.recordedAt)&&validParts(s.segments,b.exercise))
      }
    }
    const d=w.draft
    if(d!==undefined){
      check(!w.completed&&w.blocks.length&&Array.isArray(d.parts)&&typeof d.dirty==='boolean')
      unique(d.id)
      check(['weight','reps'].includes(d.phase)&&validParts(segments(d),last(w.blocks)!.exercise))
    }
    if(w.completed) check(entries(w).length)
  }
  return data
}
const root='rep:v1:'
const pointer=root+'active'
export class Repository {
  constructor(private io:Storage){}
  prefix(){return root+(this.io.read(pointer)||'default')+':'}
  read(prefix=this.prefix()):Backup {
    const prefs=this.io.read(prefix+'prefs')
    const sessions=this.io.keys().filter(k=>k.startsWith(prefix+'s:')).map(k=>{
      const w=JSON.parse(this.io.read(k))
      check(k===prefix+'s:'+w.id)
      return w
    })
    return validate({version:1,prefs:prefs?JSON.parse(prefs):defaults(),sessions})
  }
  put(w:Session){this.io.write(this.prefix()+'s:'+w.id,JSON.stringify(w))}
  drop(id:string){this.io.remove(this.prefix()+'s:'+id)}
  settings(p:Preferences){this.io.write(this.prefix()+'prefs',JSON.stringify(p))}
  private cleanup(prefix:string){
    try{for(const key of this.io.keys()) if(key.startsWith(prefix)) this.io.remove(key)}catch{/* best effort */}
  }
  // Stage and verify every shard before changing the active namespace.
  replace(data:Backup) {
    validate(data)
    const old=this.prefix(),key=uid(),prefix=root+key+':'
    try {
      this.io.write(prefix+'prefs',JSON.stringify(data.prefs))
      for(const w of data.sessions) this.io.write(prefix+'s:'+w.id,JSON.stringify(w))
      const result=this.read(prefix)
      check(result.sessions.length===data.sessions.length)
      this.io.write(pointer,key)
      this.cleanup(old)
      return result
    } catch(e){this.cleanup(prefix);throw e}
  }
}
