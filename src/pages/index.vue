<script setup lang="ts">
import {ref,computed,onUnmounted} from 'vue'
import {onShow,onHide} from '@dcloudio/uni-app'
import LaunchDial from '../components/LaunchDial.vue'
import ArcPicker from '../components/ArcPicker.vue'
import RepIcon from '../components/Icon.vue'
import Insights from '../components/Insights.vue'
import Settings from '../components/Settings.vue'
import {useLog,clone} from '../store'
import {bases,muscles,type Basis,type Exercise} from '../domain/catalog'
import {entries,summary,uid,dateKey,clock,kg,display,sessionName,makeSession,select,makeDraft,recent,save,
  rank,last,frequentWeights,leaveBlock,finish,move,pad,validParts,validDate,type Entry,type Session,type Draft} from '../domain/workout'

const log=useLog()
const tabs=['训练','历史','数据','设置']
const icons=['training','history','data','settings']
const tab=ref(0),screen=ref<'main'|'work'|'detail'|'summary'|'append'>('main')
const sheet=ref<'custom'|'meta'|'entry'|'number'|'list'|''>('')
const sys=uni.getSystemInfoSync()
let safeTop=10
// #ifdef MP-WEIXIN
const capsule=uni.getMenuButtonBoundingClientRect()
safeTop=capsule.bottom+6 || (sys.statusBarHeight||24)+46
// #endif
const now=ref(Date.now())
let timer:ReturnType<typeof setInterval>|undefined
function pause(){clearInterval(timer)}
onShow(()=>{pause();now.value=Date.now();timer=setInterval(()=>now.value=Date.now(),1000)})
onHide(pause)
onUnmounted(pause)
const today=computed(()=>dateKey(new Date(now.value)))
const calendar=computed(()=>['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][new Date(now.value).getMonth()]+' '+today.value.slice(-2))
const id=ref('')
const workout=computed(()=>log.sessions.find(w=>w.id===id.value)!)
const block=computed(()=>last(workout.value.blocks)!)
const draft=computed(()=>workout.value?.draft)
const exercise=computed(()=>block.value.exercise)
const isReps=computed(()=>draft.value?.phase==='reps')
const step=computed(()=>isReps.value?1:exercise.value.step)
const amount=computed(()=>isReps.value?draft.value!.reps:draft.value!.grams)
const sliding=ref<number|null>(null)
const displayValue=computed(()=>isReps.value?String(sliding.value??amount.value):kg(sliding.value??amount.value))
const stats=computed(()=>summary(workout.value))
const sets=computed(()=>entries(workout.value))
const previous=computed(()=>recent(workout.value,log.history,exercise.value,log.prefs.since))
const number=computed(()=>sets.value.filter(x=>x.block.exercise.id===exercise.value.id).length+1)
const weights=computed(()=>frequentWeights(exercise.value,[workout.value,...log.history],log.prefs.since))
const undoId=ref(''),undoUntil=ref(0)
const elapsed=computed(()=>workout.value.live?clock((now.value-workout.value.createdAt)/1000):'补录 · '+workout.value.date.slice(5))
const lastTime=computed(()=>last(sets.value)?.set.recordedAt)
const query=ref(''),group=ref(''),month=ref('')
const history=computed(()=>log.history.filter(w=>w.date.startsWith(month.value)))
const choices=computed(()=>rank(log.catalog,log.history,workout.value,log.prefs.since).filter(e=>
  (!group.value||e.muscle===group.value)&&(e.name+' '+(e.aliases||'')).toLowerCase().includes(query.value.trim().toLowerCase())))
function toast(title:string){uni.showToast({title,icon:'none',duration:1800})}
function ask(title:string,content:string,confirmText:string,action:()=>void){
  uni.showModal({title,content,confirmText,cancelText:'取消',success:r=>{if(r.confirm)action()}})
}
function resetSearch(){query.value='';group.value=''}
function home(){screen.value='main';sheet.value='';id.value='';undoId.value=''}
function open(w:Session){resetSearch();id.value=w.id;screen.value=w.completed?'detail':'work';now.value=Date.now()}
function lookup(key:string){open(log.sessions.find(w=>w.id===key)!)}
function persist(w:Session){
  try{log.commit(w);return true}
  catch{toast('写入失败，请检查存储空间后重试');return false}
}
function change(fn:(w:Session)=>void){
  const next=clone(workout.value)
  try{fn(next)}catch(e){toast((e as Error).message);return false}
  return persist(next)
}
function start(){
  if(log.live)return open(log.live)
  const w=makeSession(true)
  if(persist(w))open(w)
}
function remove(){
  try{log.remove(id.value);home()}catch{toast('删除失败，请重试')}
}
function exit(end:boolean){
  const proceed=()=>{
    if(end&&!sets.value.length){remove();return}
    if(change(w=>{leaveBlock(w);if(end)finish(w)})){
      undoId.value='';resetSearch()
      if(end)screen.value='summary'
    }
  }
  if(draft.value?.dirty)ask('还有未确认的输入',end&&!sets.value.length?'放弃草稿并结束空训练？':'继续将放弃当前草稿。取消可继续编辑。','放弃草稿',proceed)
  else if(end&&!sets.value.length)ask('放弃空训练？','尚未记录任何组，不会生成历史。','放弃',proceed)
  else proceed()
}
function choose(e:Exercise){
  if(screen.value==='append'){editSet(e);return}
  change(w=>select(w,e,log.history,log.prefs.since))
}
const customName=ref(''),muscle=ref(0),basis=ref(0),increment=ref('2.5')
const basisKeys=Object.keys(bases) as Basis[]
const basisLabels=Object.values(bases)
function add(){
  customName.value=query.value.trim();muscle.value=Math.max(0,muscles.indexOf(group.value));basis.value=0;increment.value='2.5'
  sheet.value='custom'
}
function createExercise(){
  const name=customName.value.trim()
  if(!name||log.catalog.some(e=>e.name===name))return toast('请输入不重复的动作名')
  const unit=basisKeys[basis.value],g=unit==='none'?1000:toGrams(increment.value)
  if(!g||g<0)return toast('请输入有效的重量步长')
  const e={id:uid(),name,muscle:muscles[muscle.value],basis:unit,step:g,custom:true}
  try{log.settings({custom:[e,...log.prefs.custom]})}catch{return toast('动作未保存，请检查可用空间')}
  sheet.value='';choose(e)
}
function updateDraft(fn:(d:Draft)=>void){
  return change(w=>{fn(w.draft!);w.draft!.dirty=true})
}
function adjust(n:number){
  if(n<(isReps.value?1:0)||n>(isReps.value?9999:9999999)||!Number.isInteger(n))return false
  return updateDraft(d=>{if(isReps.value)d.reps=n;else d.grams=n})
}
const input=ref('')
function direct(){input.value=isReps.value?String(amount.value):kg(amount.value);sheet.value='number'}
function toGrams(s:string){return /^\d{1,4}(\.\d{1,3})?$/.test(s)?Math.round(Number(s)*1000):-1}
function numberSave(){
  const n=isReps.value?(/^\d{1,4}$/.test(input.value)?Number(input.value):-1):toGrams(input.value)
  if(n<(isReps.value?1:0))return toast(isReps.value?'次数须为 1–9999 的整数':'重量支持 0–9999.999 kg')
  if(adjust(n))sheet.value=''
}
let lockedUntil=0
function confirmSet(repeat=false){
  const d=draft.value,at=Date.now()
  if(!d||at<lockedUntil)return
  lockedUntil=at+310
  if(!repeat&&!isReps.value){updateDraft(x=>x.phase='reps');return}
  if(repeat&&(!previous.value||d.dirty))return
  if(change(w=>save(w,d.id,repeat?previous.value:undefined))){
    now.value=at;undoId.value=d.id;undoUntil.value=at+6000
  }
}
function backWeight(){updateDraft(d=>d.phase='weight')}
function resetInput(){change(w=>{w.draft=makeDraft(exercise.value,previous.value)})}
function addPart(){
  updateDraft(d=>{
    d.parts.push({grams:d.grams,reps:d.reps})
    d.phase='weight'
    d.grams=Math.max(0,d.grams-exercise.value.step)
  })
}
function popPart(){
  updateDraft(d=>{Object.assign(d,d.parts.pop());d.phase='reps'})
}
function undo(){
  if(undoId.value)deleteEntry(undoId.value)
}
const when=ref(''),duration=ref(''),title=ref(''),creating=ref(false)
function meta(create:boolean){
  if(create&&log.past)return open(log.past)
  creating.value=create
  when.value=create?today.value:workout.value.date
  const secs=create?undefined:workout.value.duration
  duration.value=secs===undefined?'':String(Math.floor(secs/60))
  title.value=create?'':workout.value.title
  sheet.value='meta'
}
function metaSave(){
  if(!validDate(when.value))return toast('请选择有效的日期')
  if(duration.value&&!/^\d{1,6}$/.test(duration.value))return toast('时长须为非负整数')
  const secs=duration.value===''?undefined:Number(duration.value)*60
  if(creating.value){
    const w=makeSession(false,when.value,secs)
    w.title=title.value.trim()
    if(!persist(w))return
    open(w)
  }else if(!change(w=>{
    w.title=title.value.trim();w.date=when.value
    if(!w.live)w.duration=secs
  }))return
  month.value='';sheet.value=''
}
const editing=ref<Exercise>(),setId=ref(''),rows=ref<{weight:string,reps:string}[]>([])
function editSet(e:Exercise,s?:Entry){
  editing.value=e;setId.value=s?.id||''
  rows.value=(s?.segments||[{grams:0,reps:1}]).map(p=>({weight:kg(p.grams),reps:String(p.reps)}))
  sheet.value='entry'
}
function returnSheet(){
  sheet.value=screen.value==='work'&&sheet.value==='entry'?'list':''
}
function refresh(w:Session){
  if(w.draft&&!w.draft.dirty){
    const e=last(w.blocks)!.exercise
    w.draft=makeDraft(e,recent(w,log.history,e,log.prefs.since))
  }
}
function saveEntry(){
  const e=editing.value!
  const parts=rows.value.map(r=>({grams:toGrams(r.weight),reps:/^\d{1,4}$/.test(r.reps)?Number(r.reps):0}))
  if(!validParts(parts,e))return toast('重量最多三位小数，次数为正整数')
  if(change(w=>{
    if(setId.value){
      const set=entries(w).find(x=>x.set.id===setId.value)!.set
      set.segments=parts;set.editedAt=Date.now();refresh(w)
    }else{
      let b=last(w.blocks)
      if(!b||b.exercise.id!==e.id){b={id:uid(),exercise:e,sets:[]};w.blocks.push(b)}
      b.sets.push({id:uid(),recordedAt:Date.now(),segments:parts})
    }
  })){
    if(screen.value==='append')screen.value='detail'
    returnSheet()
  }
}
function deleteEntry(key:string){
  if(workout.value.completed&&sets.value.length===1){remove();return}
  if(change(w=>{
    for(const b of w.blocks)b.sets=b.sets.filter(s=>s.id!==key)
    w.blocks=w.blocks.filter(b=>b.sets.length||(w.draft&&b===last(w.blocks)))
    refresh(w)
  })){undoId.value='';returnSheet()}
}
function confirmDelete(){
  ask('删除这一组？',workout.value.completed&&sets.value.length===1?'这是最后一组，整场记录也会删除。':'此操作无法撤销。','删除',()=>deleteEntry(setId.value))
}
function reorder(key:string,d:number){change(w=>move(w,key,d))}
</script>
<template>
  <view class="app" :style="{paddingTop:safeTop+'px'}">
    <scroll-view v-if="log.error" scroll-y class="scroll pad">
      <view class="empty">本机数据读取失败，已暂停写入以保护原记录。</view>
      <button class="primary" @tap="log.load()">重新读取</button>
      <Settings/>
    </scroll-view>
    <template v-else-if="screen==='main'">
      <view class="row header">
        <view v-if="tab===0" class="logo">REP<text class="lime">.</text></view>
        <view v-else class="headline">{{tabs[tab]}}</view>
        <view v-if="tab===0" class="date" @tap="tab=1"><RepIcon name="calendar" :size="17" color="#bbc0bc"/>{{calendar}}</view>
        <button v-if="tab===1" class="compact accent" @tap="meta(true)"><RepIcon :name="log.past?'edit':'plus'" :size="17" color="#c1fb49"/>{{log.past?'继续补录':'补录'}}</button>
        <text v-if="tab>1" class="kicker">{{tab===2?'INSIGHTS':'SETTINGS'}}</text>
      </view>
      <view v-if="tab===0" class="home">
        <view class="hero">
          <LaunchDial :resume="!!log.live" @tap="start"/>
          <view class="motto">{{log.live?'训练中　·　'+clock((now-log.live.createdAt)/1000):'NO PLANS. JUST REPS.'}}</view>
        </view>
        <view class="recent">
          <view class="row recent-label"><view class="kicker">LAST SESSION</view><view class="link" @tap="tab=1">训练历史 <RepIcon name="right" color="#9da2a4" :size="14"/></view></view>
          <view v-if="log.history.length" class="row panel session" @tap="open(log.history[0])">
            <view class="tile"><RepIcon name="training" color="#c1fb49"/></view>
            <view class="grow"><view class="bold truncate">{{sessionName(log.history[0])}}</view><text class="meta">{{log.history[0].date}}　·　{{summary(log.history[0]).count}} 组</text></view>
            <text v-if="log.history[0].duration!==undefined" class="bold">{{clock(log.history[0].duration)}}</text><RepIcon name="right" color="#939898" :size="16"/>
          </view>
          <view v-else class="row panel session" @tap="meta(true)">
            <view class="tile"><RepIcon name="history" color="#c1fb49" :size="24"/></view>
            <view class="grow"><view class="bold">{{log.past?'继续补录训练':'暂无训练记录'}}</view><text class="meta">{{log.past?log.past.date:'已完成训练？在这里补录'}}</text></view>
            <RepIcon name="plus" color="#c1fb49"/>
          </view>
        </view>
      </view>
      <scroll-view v-else scroll-y class="scroll" :key="tab">
        <view class="pad">
          <template v-if="tab===1">
            <view class="row">
              <picker mode="date" fields="month" :value="month||today" :end="today" @change="month=$event.detail.value.slice(0,7)">
                <view class="link"><RepIcon name="calendar" :size="18"/> {{month||'全部月份'}} ﹀</view>
              </picker>
              <text class="meta" @tap="month=''">{{month?'清除筛选 · ':''}}{{history.length}} 场</text>
            </view>
            <view v-if="!history.length" class="empty">暂无训练记录</view>
            <view v-for="w in history" :key="w.id" class="panel gap" @tap="open(w)">
              <view class="row"><text class="meta">{{w.date}} {{w.live?'':' · 补录'}}</text><RepIcon name="right" color="#929695" :size="17"/></view>
              <view class="bold mid">{{sessionName(w)}}</view>
              <view class="meta">{{summary(w).exercises}} 个动作　·　{{summary(w).count}} 组　·　{{summary(w).reps}} 次 <text v-if="w.duration!==undefined">　·　{{clock(w.duration)}}</text></view>
            </view>
          </template>
          <Insights v-else-if="tab===2" @open="lookup"/>
          <Settings v-else/>
        </view>
      </scroll-view>
      <view class="nav">
        <view v-for="(item,i) in tabs" :key="item" class="tab" :class="{lime:tab===i}" @tap="tab=i">
          <RepIcon :name="icons[i]" :color="tab===i?'#c1fb49':'#909598'" :size="23"/>{{item}}
        </view>
      </view>
    </template>
    <template v-else-if="screen==='work'||screen==='append'">
      <view class="row header">
        <button v-if="screen==='append'" class="circle" @tap="screen='detail'"><RepIcon name="left"/></button>
        <template v-else>
          <button class="circle" aria-label="返回首页，保留训练" @tap="home"><RepIcon name="back"/></button>
          <view class="timer"><view class="dot"/>{{elapsed}}</view>
          <button class="compact" aria-label="结束训练" @tap="exit(true)">END</button>
        </template>
      </view>
      <template v-if="!draft">
        <view class="pad search-area">
          <view class="row"><view class="headline">{{screen==='append'?'补录一组':'选择动作'}}</view>
            <button class="compact accent" @tap="add"><RepIcon name="plus" :size="18" color="#c1fb49"/>新增</button>
          </view>
          <view class="search"><RepIcon name="search" color="#94999b" :size="19"/>
            <input class="grow" v-model="query" placeholder="搜索动作" maxlength="48"/>
            <view v-if="query" @tap="query=''"><RepIcon name="close" :size="17"/></view>
          </view>
          <scroll-view scroll-x class="strip" :show-scrollbar="false">
            <text v-for="m in ['全部',...muscles]" :key="m" :class="['chip',{sel:m===(group||'全部')}]" @tap="group=m==='全部'?'':m">{{m}}</text>
          </scroll-view>
        </view>
        <scroll-view scroll-y class="scroll" :key="group+query">
          <view class="pad">
            <view v-for="e in choices" :key="e.id" class="row choice" @tap="choose(e)">
              <view class="muscle">{{e.muscle}}</view><view class="grow bold">{{e.name}}</view>
              <text class="meta">{{bases[e.basis]}}</text><RepIcon name="right" color="#888e90" :size="15"/>
            </view>
            <view v-if="!choices.length" class="empty" @tap="add">没有匹配动作，点击新增</view>
          </view>
        </scroll-view>
        <button v-if="sets.length&&screen==='work'" class="bottom" @tap="sheet='list'">已记录 {{sets.length}} 组 · 查看明细</button>
      </template>
      <template v-else>
        <scroll-view scroll-y class="scroll">
          <view class="console" :style="{minHeight:'calc(100vh - '+(safeTop+136)+'px - var(--safe))'}">
            <view>
              <view class="row"><view class="headline grow truncate">{{exercise.name}}</view>
                <button class="compact" @tap="sheet='list'">明细 · {{sets.length}}</button>
              </view>
              <view class="meta mid"><text class="lime kicker">SET {{pad(number)}}</text>　{{bases[exercise.basis]}}
                <text v-if="isReps&&exercise.basis!=='none'" @tap="backWeight">　·　{{kg(draft.grams)}} kg　修改</text>
              </view>
              <view v-if="draft.parts.length" class="meta" @tap="popPart">{{display(exercise,draft.parts)}}　<text class="lime">退回上一段</text></view>
            </view>
            <view class="control">
              <view class="kicker">{{isReps?'完成次数':'实际重量'}}</view>
              <view class="row digits">
                <button class="circle" aria-label="减小" @tap="adjust(amount-step)">−</button>
                <view class="value" :class="{tight:displayValue.length>5}" @tap="direct">{{displayValue}}</view>
                <button class="circle" aria-label="增加" @tap="adjust(amount+step)">+</button>
              </view>
              <view class="unit" @tap="direct">{{isReps?'REPS':'KG'}} <RepIcon name="edit" :size="13" color="#a3a7a6"/></view>
              <view class="presets">
                <text v-for="g in (!isReps?weights:[])" :key="g" class="preset" @tap="adjust(g)">{{kg(g)}}</text>
              </view>
              <ArcPicker :key="draft.id+draft.phase" :value="amount" :step="step" :reps="isReps" :vibrate="log.prefs.vibrate" @preview="sliding=$event" @change="adjust"/>
              <button class="primary" @tap="confirmSet(false)">CONFIRM <text>{{isReps?'保存这一组':'确认重量'}}</text></button>
            </view>
            <view>
              <view class="row last">
                <view class="grow">
                  <view v-if="previous" class="meta">上组　<text class="white">{{display(exercise,previous.segments)}}</text></view>
                  <view v-else class="meta">左右滑动刻度或点击数字输入</view>
                  <view v-if="workout.live&&lastTime" class="meta">记录后　{{clock((now-lastTime)/1000)}}</view>
                </view>
                <button v-if="previous&&!draft.dirty" class="compact accent" aria-label="重复上一组" @tap="confirmSet(true)"><RepIcon name="repeat" color="#c1fb49" :size="16"/> RECORD</button>
              </view>
              <view v-if="undoId&&now<undoUntil" class="row undo" @tap="undo"><text>✓ 已保存一组</text><text>撤销</text></view>
            </view>
          </view>
        </scroll-view>
        <view class="row bottom">
          <button v-if="isReps&&exercise.basis!=='none'" class="plain" @tap="addPart">＋ 递减组</button>
          <button v-else-if="draft.dirty" class="plain" @tap="resetInput">重置输入</button>
          <view v-else/>
          <button class="plain lime" aria-label="切换动作" @tap="exit(false)">NEXT <RepIcon name="arrow" color="#c1fb49" :size="19"/></button>
        </view>
      </template>
    </template>
    <template v-else>
      <view class="row header">
        <button class="circle" @tap="home"><RepIcon name="left"/></button>
        <text class="kicker">{{screen==='summary'?'SUMMARY':'训练详情'}}</text>
        <button class="circle" aria-label="编辑训练" @tap="meta(false)"><RepIcon name="edit" :size="18"/></button>
      </view>
      <scroll-view class="scroll" scroll-y>
        <view class="pad">
          <view v-if="screen==='summary'" class="lime kicker top">✓　训练已保存</view>
          <view class="headline mid">{{sessionName(workout)}}</view>
          <view class="meta">{{workout.date}} <text v-if="workout.duration!==undefined">　·　{{clock(workout.duration)}}</text></view>
          <view class="panel top">
            <view class="metrics"><view><text>{{stats.exercises}}</text>动作</view><view><text>{{stats.count}}</text>组数</view><view><text>{{stats.reps}}</text>次数</view></view>
            <view class="row volume"><text class="meta">外部负重容量</text><text class="lime bold">{{stats.volume}} kg·次</text></view>
          </view>
          <view class="meta mid">仅统计总重量与双手同时训练的单只重量 × 2。</view>
          <view class="section">训练明细 · 点击组可编辑</view>
          <view v-for="(x,i) in sets" :key="x.set.id">
            <view class="row mid" v-if="i===0||sets[i-1].block.id!==x.block.id">
              <text class="bold">{{x.block.exercise.name}}</text><text class="meta">{{bases[x.block.exercise.basis]}}</text>
            </view>
            <view class="row item">
              <view class="grow" @tap="editSet(x.block.exercise,x.set)"><text class="meta">{{pad(i+1)}}　</text>{{display(x.block.exercise,x.set.segments)}}</view>
              <button class="plain" :disabled="i===0" aria-label="上移" @tap="reorder(x.set.id,-1)">↑</button>
              <button class="plain" :disabled="i===sets.length-1" aria-label="下移" @tap="reorder(x.set.id,1)">↓</button>
            </view>
          </view>
          <button class="accent top" @tap="resetSearch();screen='append'">＋ 补录一组</button>
        </view>
      </scroll-view>
      <view class="footer"><button class="primary" @tap="home">DONE <text>完成</text></button></view>
    </template>
    <view v-if="sheet" class="overlay" @tap.self="returnSheet">
      <view class="sheet">
        <view class="row"><view class="bold">{{sheet==='custom'?'新增动作':sheet==='list'?'本场训练':sheet==='number'?(isReps?'完成次数':'重量 · kg'):sheet==='entry'?editing?.name:creating?'补录训练':'编辑训练'}}</view>
          <button class="circle" aria-label="关闭" @tap="returnSheet"><RepIcon name="close" :size="17"/></button>
        </view>
        <scroll-view scroll-y class="sheet-scroll">
          <template v-if="sheet==='custom'">
            <input v-model="customName" class="field" placeholder="动作名称" maxlength="32"/>
            <picker :range="muscles" :value="muscle" @change="muscle=Number($event.detail.value)"><view class="row item">主要肌群<text>{{muscles[muscle]}} ﹀</text></view></picker>
            <picker :range="basisLabels" :value="basis" @change="basis=Number($event.detail.value)"><view class="row item">计重方式<text>{{basisLabels[basis]}} ﹀</text></view></picker>
            <view v-if="basisKeys[basis]!=='none'" class="row item">步长 (kg)<input v-model="increment" class="small-input" type="digit"/></view>
            <button class="primary top" @tap="createExercise">添加并选择</button>
          </template>
          <template v-else-if="sheet==='meta'">
            <input v-model="title" class="field" placeholder="训练名称（留空自动生成）" maxlength="40"/>
            <picker mode="date" :end="today" :value="when" @change="when=$event.detail.value"><view class="row item">训练日期<text>{{when}} ﹀</text></view></picker>
            <view v-if="creating||!workout?.live" class="row item">时长（分钟）<input type="number" class="small-input" v-model="duration" placeholder="可留空" maxlength="6"/></view>
            <button class="primary top" @tap="metaSave">{{creating?'开始补录':'保存修改'}}</button>
          </template>
          <template v-else-if="sheet==='number'">
            <input class="field num" :type="isReps?'number':'digit'" v-model="input" :focus="true" :select-all="true" @confirm="numberSave"/>
            <button class="primary top" @tap="numberSave">使用此值</button>
          </template>
          <template v-else-if="sheet==='list'">
            <view v-if="!sets.length" class="empty">还没有已保存的组</view>
            <view v-for="(x,i) in sets" :key="x.set.id" class="row item" @tap="editSet(x.block.exercise,x.set)">
              <view class="grow">{{pad(i+1)}}　{{x.block.exercise.name}}<view class="meta">{{display(x.block.exercise,x.set.segments)}}</view></view><RepIcon name="edit" :size="16"/>
            </view>
          </template>
          <template v-else-if="sheet==='entry'&&editing">
            <view class="meta mid">{{bases[editing.basis]}} · {{editing.basis==='none'?'次数':'重量 (kg) × 次数'}}</view>
            <view v-for="(r,i) in rows" :key="i" class="row">
              <template v-if="editing.basis!=='none'"><input class="field grow" type="digit" v-model="r.weight"/> × </template>
              <input class="field grow" type="number" v-model="r.reps"/>
              <button class="plain" v-if="rows.length>1" @tap="rows.splice(i,1)">−</button>
            </view>
            <button class="plain lime" v-if="editing.basis!=='none'" @tap="rows.push({weight:'0',reps:'1'})">＋ 递减片段</button>
            <button class="primary top" @tap="saveEntry">保存这一组</button>
            <button class="plain danger" v-if="setId" @tap="confirmDelete">删除此组</button>
          </template>
        </scroll-view>
      </view>
    </view>
  </view>
</template>
