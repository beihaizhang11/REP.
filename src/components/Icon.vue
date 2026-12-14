<script setup lang="ts">
import {computed} from 'vue'
const props=withDefaults(defineProps<{name:string,size?:number,color?:string}>(),{size:22,color:'currentColor'})
const paths:Record<string,string>={
  training:'M3 9v6m3-9v12m12-12v12m3-9v6M6 12h12M1 12h2m18 0h2',
  history:'M3 11a9 9 0 1 1 2.6 7.4M3 5v6h6m3-4v5l3 2',
  data:'M4 20v-6h3v6zm7 0V4h3v16zm7 0V9h3v11z',
  settings:'M9 4l1-2h4l1 2 2 1 2.4-.2 2 3.4-1.4 2v3.6l1.4 2-2 3.4L17 19l-2 1-1 2h-4l-1-2-2-1-2.4.2-2-3.4 1.4-2v-3.6l-1.4-2 2-3.4L7 5z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18M8 15h2m4 0h2',
  right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',arrow:'M3 12h18m-7-7 7 7-7 7',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  plus:'M4 12h16m-8-8v16',close:'M5 5l14 14M5 19 19 5',
  edit:'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
  upload:'M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6',
  download:'M12 3v12m-5-5 5 5 5-5M4 14v6h16v-6',
  check:'M4 12l5 5L20 6',back:'M5 9l7 7 7-7',repeat:'M20 9V6H4v5m16 2v5H4v-3M16 2l4 4-4 4M8 14l-4 4 4 4',
  time:'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 1h4m-2 8v5l3 1'
}
const src=computed(()=>{
  const color=props.color==='currentColor'?'#eff1ef':props.color
  const xml='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="'+color+'" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[props.name]+'"/></svg>'
  const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let out=''
  for(let i=0;i<xml.length;i+=3){
    const value=(xml.charCodeAt(i)<<16)|(xml.charCodeAt(i+1)<<8)|xml.charCodeAt(i+2)
    out+=chars[value>>18]+chars[(value>>12)&63]+(i+1<xml.length?chars[(value>>6)&63]:'=')+(i+2<xml.length?chars[value&63]:'=')
  }
  return 'data:image/svg+xml;base64,'+out
})
</script>
<template><image :style="{width:size+'px',height:size+'px',flexShrink:0,display:'block'}" :src="src"/></template>
