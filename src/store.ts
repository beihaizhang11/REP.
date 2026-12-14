import {defineStore} from 'pinia'
import {builtin} from './domain/catalog'
import {Repository, defaults, type Backup, type Preferences} from './domain/repository'
import {sortSessions,type Session} from './domain/workout'
const repo=new Repository({
  keys:()=>uni.getStorageInfoSync().keys,
  read:k=>uni.getStorageSync(k),
  write:(k,v)=>uni.setStorageSync(k,v),
  remove:k=>uni.removeStorageSync(k)
})
export const clone=<T>(v:T):T=>JSON.parse(JSON.stringify(v))
export const useLog=defineStore('log',{
  state:()=>({ sessions:[] as Session[],prefs:defaults(),error:false }),
  getters:{
    history:s=>s.sessions.filter(w=>w.completed).sort(sortSessions),
    live:s=>s.sessions.find(w=>!w.completed&&w.live),
    past:s=>s.sessions.find(w=>!w.completed&&!w.live),
    catalog:s=>[...s.prefs.custom,...builtin]
  },
  actions:{
    apply(data:Backup){this.sessions=data.sessions;this.prefs=data.prefs;this.error=false},
    load(){try{this.apply(repo.read())}catch{this.error=true}},
    restore(data:Backup){this.apply(repo.replace(data))},
    settings(changes:Partial<Preferences>){
      const next={...this.prefs,...changes}
      repo.settings(next);this.prefs=next
    },
    commit(w:Session){
      if(this.error) throw Error('读取失败，请先重新加载')
      if(!w.completed&&this.sessions.some(x=>!x.completed&&x.live===w.live&&x.id!==w.id)) throw Error('请先恢复已有训练')
      repo.put(w)
      const i=this.sessions.findIndex(item=>item.id===w.id)
      if(i<0)this.sessions.push(w)
      else this.sessions[i]=w
    },
    remove(id:string){repo.drop(id);this.sessions=this.sessions.filter(w=>w.id!==id)}
  }
})
