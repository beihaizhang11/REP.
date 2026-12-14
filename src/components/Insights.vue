<script setup lang="ts">
import {computed,ref} from 'vue'
import {entries,kg,display} from '../domain/workout'
import {bases,muscles} from '../domain/catalog'
import {useLog} from '../store'
defineOptions({options:{styleIsolation:'apply-shared'}})
const log=useLog()
const days=computed(()=>new Set(log.history.map(w=>w.date)).size)
const emit=defineEmits<{open:[id:string]}>()
const all=computed(()=>log.history.flatMap(w=>entries(w).map(x=>({...x,w}))))
const used=computed(()=>Array.from(new Map(all.value.map(x=>[x.block.exercise.id,x.block.exercise])).values()))
const chosen=ref('')
const current=computed(()=>used.value.find(e=>e.id===chosen.value)||used.value[0])
const byMuscle=computed(()=>muscles.map(name=>{
  const sets=all.value.filter(x=>x.block.exercise.muscle===name)
  return {name,count:sets.length,days:new Set(sets.map(x=>x.w.date)).size}
}).filter(m=>m.count).sort((a,b)=>b.count-a.count))
const trend=computed(()=>log.history.map(w=>{
  const sets=entries(w).filter(x=>x.block.exercise.id===current.value.id).map(x=>x.set)
  const parts=sets.flatMap(s=>s.segments)
  const value=parts.reduce((m,p)=>Math.max(m,byReps.value?p.reps:p.grams),0)
  return {w,sets,value}
}).filter(x=>x.sets.length))
const byReps=computed(()=>['none','assisted'].includes(current.value.basis))
const best=computed(()=>trend.value.reduce((m,t)=>Math.max(t.value,m),0))
function metric(n:number){return byReps.value?n+' 次':kg(n)+' kg'}
const bars=computed(()=>trend.value.slice(0,7).reverse())
</script>
<template>
  <view v-if="!all.length" class="empty">完成一次训练后，查看动作趋势与个人纪录</view>
  <template v-else>
    <view class="metrics panel"><view><text>{{log.history.length}}</text>训练 / 场</view><view><text>{{all.length}}</text>训练组</view><view><text>{{days}}</text>训练日</view></view>
    <view class="section">单动作趋势</view>
    <view class="panel">
      <picker :range="used" range-key="name" @change="chosen=used[Number($event.detail.value)].id">
        <view class="row"><text class="bold">{{current.name}} ﹀</text><text class="meta">{{bases[current.basis]}}</text></view>
      </picker>
      <view class="meta top">{{byReps?'单段最多次数':'最大重量'}} · 个人纪录</view>
      <view class="headline lime">{{metric(best)}}</view>
      <view class="bars">
        <view v-for="t in bars" :key="t.w.id" class="column" @tap="emit('open',t.w.id)">
          <text>{{byReps?t.value:kg(t.value)}}</text>
          <view class="bar" :style="{height:(4+76*t.value/(best||1))+'px'}"/>
          <text>{{t.w.date.slice(5).replace('-','/')}}</text>
        </view>
      </view>
    </view>
    <view class="section">肌群分布 · 全部训练</view>
    <view class="panel">
      <view class="row item" v-for="m in byMuscle" :key="m.name">
        <text>{{m.name}}</text>
        <view class="track"><view :style="{width:(m.count/byMuscle[0].count*100)+'%'}"/></view>
        <text class="meta">{{m.days}} 天 · {{m.count}} 组</text>
      </view>
    </view>
    <view class="section">{{current.name}} · 历史</view>
    <view v-for="t in trend" :key="t.w.id" class="panel gap" @tap="emit('open',t.w.id)">
      <view class="row"><text>{{t.w.date}}</text><text class="lime">{{metric(t.value)}}</text></view>
      <view class="meta" v-for="s in t.sets" :key="s.id">{{display(current,s.segments)}}</view>
    </view>
  </template>
</template>
<style scoped>
.bars{display:flex;align-items:flex-end;justify-content:space-around;margin-top:22px}
.column{display:flex;flex-direction:column;align-items:center;color:#acb1b3;font-size:11px}
.bar{width:16px;background:#c1fb49;margin:7px 0;border-radius:4px}
.track{height:5px;flex:1;background:#36393d;border-radius:5px;margin:0 16px}
.track view{height:100%;border-radius:5px;background:#c1fb49}
</style>
