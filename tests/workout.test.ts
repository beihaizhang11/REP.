import test from 'node:test'
import assert from 'node:assert/strict'
import {builtin} from '../src/domain/catalog'
import {makeSession,select,save,leaveBlock,summary,finish,validParts,entries,move,recent,rank,frequentWeights,clock,dateKey,validDate,type Session} from '../src/domain/workout'
import {defaults,Repository,validate,type Storage,type Backup} from '../src/domain/repository'
const [bench,squat,,pull,dumbbell]=builtin
const assisted=builtin.find(e=>e.basis==='assisted')!
const single=builtin.find(e=>e.basis==='per_side')!
function record(w:Session,grams:number,reps:number){
  const d=w.draft!
  d.phase='reps';d.grams=grams;d.reps=reps
  save(w,d.id)
}
function memory(){
  const map=new Map<string,string>()
  const io:Storage={keys:()=>Array.from(map.keys()),read:k=>map.get(k)||'',write:(k,v)=>{map.set(k,v)},remove:k=>{map.delete(k)}}
  return {io,repo:new Repository(io),map}
}
function complete(){
  const w=makeSession(true)
  select(w,bench,[],0);record(w,70125,7);finish(w,w.createdAt+64000)
  return w
}
test('全新训练、重量确认、退出与恢复不会产生虚假记录',()=>{
  const {repo,io}=memory(),w=makeSession(true)
  assert.deepEqual(repo.read().sessions,[])
  assert.throws(()=>finish(w))
  select(w,bench,[],0)
  assert.throws(()=>save(w,w.draft!.id))
  Object.assign(w.draft!,{phase:'reps',dirty:true,grams:50555})
  repo.put(w)
  const restored=new Repository(io).read().sessions[0]
  assert.deepEqual(restored,JSON.parse(JSON.stringify(w)))
  assert.equal(summary(restored).count,0)
  assert.throws(()=>finish(restored))
  leaveBlock(restored)
  assert.equal(restored.blocks.length,0)
  repo.drop(w.id)
  assert.equal(repo.read().sessions.length,0)
})
test('同动作默认值、重复提交保护、A → B → A 与重新排序',()=>{
  const w=makeSession(true)
  select(w,bench,[],0)
  const id=w.draft!.id
  record(w,50000,5)
  assert.throws(()=>save(w,id))
  assert.equal(w.draft!.grams,50000)
  record(w,52500,3);leaveBlock(w)
  select(w,squat,[],0);record(w,70000,8);leaveBlock(w)
  select(w,bench,[],0)
  assert.equal(w.draft!.grams,52500)
  assert.equal(w.draft!.reps,3)
  record(w,53000,4)
  finish(w,w.createdAt+12000)
  assert.equal(w.duration,12)
  assert.deepEqual(summary(w),{exercises:2,count:4,reps:20,volume:'1179.5'})
  assert.deepEqual(w.blocks.map(b=>b.exercise.id),[bench.id,squat.id,bench.id])
  move(w,id,1)
  assert.equal(entries(w)[1].set.id,id)
  move(w,id,1)
  assert.equal(entries(w)[2].set.id,id)
  assert.equal(w.blocks.length,3)
  assert.equal(summary(w).count,4)
})
test('递减组原子保存，一键重复及删除后重算',()=>{
  const w=makeSession(true)
  select(w,bench,[],0)
  w.draft!.parts.push({grams:70000,reps:7})
  record(w,65000,2)
  assert.deepEqual(summary(w),{exercises:1,count:1,reps:9,volume:'620'})
  save(w,w.draft!.id,w.blocks[0].sets[0])
  assert.equal(summary(w).volume,'1240')
  w.blocks[0].sets[0].segments[0].reps=5
  assert.equal(summary(w).volume,'1100')
  w.blocks[0].sets.shift()
  assert.equal(summary(w).volume,'620')
})
test('区分单只、自重、单侧与辅助重量，拒绝非法片段',()=>{
  const w=makeSession(true)
  for(const e of [pull,single,assisted,dumbbell]){
    select(w,e,[],0);record(w,e===pull?0:20000,10);leaveBlock(w)
  }
  assert.equal(summary(w).volume,'400')
  for(const [grams,reps] of [[-1,1],[0,0],[1.1,1],[10,1.1],[NaN,8],[5,-1]]){
    assert.equal(validParts([{grams,reps}],bench),false)
  }
  assert.equal(validParts([],bench),false)
  assert.equal(validParts([{grams:1,reps:2}],pull),false)
})
test('补录与即时训练隔离，补录未提供时间则保持未知',()=>{
  const {repo}=memory(),live=makeSession(true),past=makeSession(false,'2024-02-29')
  repo.put(live)
  select(past,pull,[],0);record(past,0,10)
  repo.put(past)
  assert.equal(repo.read().sessions.length,2)
  finish(past)
  assert.equal(past.endedAt,undefined)
  assert.equal(past.duration,undefined)
  repo.put(past)
  assert.deepEqual(repo.read().sessions.find(w=>w.live),JSON.parse(JSON.stringify(live)))
  assert.equal(validDate('2023-02-29'),false)
  assert.equal(validDate(dateKey()),true)
  assert.equal(clock(3661),'01:01:01')
})
test('历史默认值、常用档位、排序与清除习惯',()=>{
  const w=complete(),current=makeSession(true)
  assert.equal(recent(current,[w],bench,0)?.segments[0].grams,70125)
  assert.deepEqual(frequentWeights(bench,[w],0),[70125])
  assert.equal(rank([squat,bench],[w],current,0)[0].id,bench.id)
  assert.equal(recent(current,[w],bench,Date.now()),undefined)
  assert.equal(rank([squat,bench],[w],current,Date.now())[0].id,squat.id)
  assert.equal(summary(w).count,1)
})
test('本地写入失败可恢复草稿，重试不重写旧会话',()=>{
  const {io,repo,map}=memory(),w=makeSession(true),old=complete()
  select(w,bench,[],0);Object.assign(w.draft!,{phase:'reps',dirty:true,grams:71234,reps:3})
  repo.put(old);repo.put(w)
  const oldKey=repo.prefix()+'s:'+old.id,snapshot=map.get(oldKey)
  const write=io.write
  io.write=()=>{throw Error('quota')}
  const next=structuredClone(w)
  save(next,next.draft!.id)
  assert.throws(()=>repo.put(next))
  const restored=repo.read().sessions.find(s=>s.id===w.id)!
  assert.equal(restored.draft!.grams,71234)
  assert.equal(summary(restored).count,0)
  io.write=write;repo.put(next)
  assert.equal(repo.read().sessions.find(s=>s.id===w.id)!.blocks[0].sets.length,1)
  assert.equal(map.get(oldKey),snapshot)
})
test('备份版本、重复 ID、非法次数、多活动会话与导入失败回滚',()=>{
  const {repo,io}=memory(),w=complete(),old=complete()
  repo.put(old)
  const data:Backup={version:1,prefs:defaults(),sessions:[w]}
  assert.throws(()=>validate({...data,version:2} as unknown as Backup))
  assert.throws(()=>validate({...data,sessions:[w,w]}))
  assert.throws(()=>validate({...data,sessions:[makeSession(true),makeSession(true)]}))
  const bad=structuredClone(data)
  bad.sessions[0].blocks[0].sets[0].segments[0].reps=0
  assert.throws(()=>repo.replace(bad))
  const write=io.write
  io.write=(key,v)=>{if(key.includes('s:')) throw Error('quota');write(key,v)}
  assert.throws(()=>repo.replace(data))
  assert.equal(repo.read().sessions[0].id,old.id)
  io.write=write;repo.replace(data)
  assert.deepEqual(repo.read(),JSON.parse(JSON.stringify(data)))
})
