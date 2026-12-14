<script setup lang="ts">
const props=defineProps<{resume:boolean}>()
const marks=Array.from({length:120},(_,i)=>({transform:'rotate('+i*3+'deg)',opacity:i%5===0?1:0.54}))
</script>
<template>
  <view class="dial">
    <view class="track"/>
    <view v-for="(style,i) in marks" :key="i" class="mark" :style="style">
      <view :class="['line',{long:i%5===0,lit:i<=15||i>=105}]"/>
    </view>
    <view class="face" role="button" :aria-label="props.resume?'恢复训练':'开始训练'">
      <view class="play"/>
      <text class="launch" :class="{small:props.resume}">{{props.resume?'RESUME':'START'}}</text>
      <text class="hint">{{props.resume?'继续训练':'开始训练'}}</text>
    </view>
  </view>
</template>
<style scoped>
.dial{position:relative;width:min(77vw,40vh,354px);height:min(77vw,40vh,354px);font-size:min(7.7vw,4vh,35.4px);border-radius:50%;background:radial-gradient(circle,#243215 0,#141812 57%,transparent 71%)}
.track,.face{position:absolute;border-radius:50%}
.track{inset:6%;border:1px solid #3a412e;box-shadow:0 0 64px #baff3312,inset 0 0 22px #caff3812}
.mark{position:absolute;top:0;left:50%;height:50%;transform-origin:bottom center}
.line{width:1px;height:3.7%;background:#727972}
.long{height:7%;width:2px;background:#90978c}
.lit{background:#c1fb49}
.face{inset:9%;background:linear-gradient(155deg,#d5ff74,#baf83c 58%,#aaeb25);color:#101309;display:flex;align-items:center;justify-content:center;flex-direction:column;box-shadow:inset 0 1px 2px #f1ffbf,0 0 32px #c1fb4926}
.play{width:0;height:0;border-top:.34em solid transparent;border-bottom:.34em solid transparent;border-left:.55em solid #14190c;margin-bottom:.38em}
.launch{font-weight:1000;letter-spacing:-.065em;font-size:1.68em;line-height:1;transform:skew(-10deg);-webkit-text-stroke:.025em}
.small{font-size:1.39em}
.hint{font-size:.45em;letter-spacing:.16em;margin-top:1.05em;font-weight:bold}
.dial:active .face{transform:scale(.98)}
</style>
