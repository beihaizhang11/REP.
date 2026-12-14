<script setup lang="ts">
import {computed,ref} from 'vue'
import {kg} from '../domain/workout'
const props=defineProps<{value:number,step:number,reps:boolean,vibrate:boolean}>()
const emit=defineEmits<{change:[value:number],preview:[value:number|null]}>()
const limit=(n:number)=>Math.max(props.reps?1:0,Math.min(props.reps?9999:9999999,n))
let x=0,initial=0,lastValue=0,feedback=0
const dragging=ref(false)
const preview=ref(0)
function start(e:any){
  x=e.touches[0].clientX
  initial=lastValue=preview.value=props.value
  dragging.value=true
}
function move(e:any){
  if(!dragging.value)return
  const offset=x-e.touches[0].clientX
  preview.value=limit(initial+Math.round(offset/28)*props.step)
  if(preview.value!==lastValue){
    lastValue=preview.value
    emit('preview',preview.value)
    if(props.vibrate&&Date.now()-feedback>72){
      feedback=Date.now()
      // #ifdef MP-WEIXIN
      uni.vibrateShort({type:'light'})
      // #endif
    }
  }
}
function end(){
  emit('preview',null)
  if(dragging.value&&preview.value!==props.value) emit('change',preview.value)
  dragging.value=false
}
const ticks=computed(()=>Array.from({length:33},(_,i)=>{
  const pos=(i-16)/4
  const v=(dragging.value?preview.value:props.value)+pos*props.step
  return {
    style:{left:(50+pos*15)+'%',top:Math.pow(pos,2)*3.9+'px',transform:'rotate('+(pos*9)+'deg)',opacity:v===limit(v)?1:0.13},
    label:i%4===0&&v===limit(v)?(props.reps?String(v):kg(v)):''
  }
}))
</script>
<template>
  <view class="arc" @touchstart="start" @touchmove.stop.prevent="move" @touchend="end" @touchcancel="end">
    <view v-for="(t,i) in ticks" :key="i" class="tick" :class="{major:i%4===0,center:i===16}" :style="t.style">
      <text v-if="t.label" class="tick-label">{{t.label}}</text>
    </view>
    <view class="pointer"/>
  </view>
</template>
<style scoped>
.arc{height:116px;position:relative;overflow:hidden;touch-action:none;mask-image:linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent)}
.tick{position:absolute;width:2px;background:#515655;height:11px;margin-top:24px;margin-left:-1px}
.major{height:21px;background:#a2a5a6}
.tick-label{position:absolute;top:27px;font-size:13px;color:#a7aaab;transform:translateX(-50%);font-weight:600}
.center{background:#c1fb49;height:23px;width:3px}
.center .tick-label{color:#c1fb49;font-size:16px}
.pointer{border:6px solid transparent;border-top:9px solid #c1fb49;position:absolute;top:10px;left:50%;margin-left:-6px}
</style>
