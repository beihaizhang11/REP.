<script setup lang="ts">
import {useLog} from '../store'
import {validate} from '../domain/repository'
import {dateKey} from '../domain/workout'
import RepIcon from './Icon.vue'
defineOptions({options:{styleIsolation:'apply-shared'}})
const log=useLog()
function notify(title:string){uni.showToast({title,icon:'none'})}
function reset(){
  uni.showModal({title:'清除习惯数据？',content:'保留所有训练，历史默认值和动作排序将从现在重新学习。',success:r=>{
    if(r.confirm)try{log.settings({since:Date.now()});notify('已重置')}catch{notify('设置保存失败')}
  }})
}
function toggle(){
  try{log.settings({vibrate:!log.prefs.vibrate})}catch{notify('设置保存失败')}
}
function backup(){
  const json=JSON.stringify({version:1,prefs:log.prefs,sessions:log.sessions})
  const name='REP-'+dateKey()+'.json'
  // #ifdef H5
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([json],{type:'application/json'}))
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),2000)
  // #endif
  // #ifdef MP-WEIXIN
  const wxApi=(wx as any)
  const filePath=wxApi.env.USER_DATA_PATH+'/'+name
  wxApi.getFileSystemManager().writeFile({filePath,data:json,encoding:'utf8',success(){
    if(wxApi.shareFileMessage)wxApi.shareFileMessage({filePath,fileName:name,fail:()=>notify('未分享备份')})
    else uni.setClipboardData({data:json,fail:()=>notify('请升级微信后重试')})
  },fail:()=>notify('导出失败，请检查存储空间')})
  // #endif
}
function preview(raw:string){
  try{
    const data=validate(JSON.parse(raw))
    uni.showModal({title:'用备份替换本机记录？',content:'已校验 '+data.sessions.length+' 场训练、'+data.prefs.custom.length+' 个自定义动作。替换会覆盖全部本机数据和草稿，请先备份。',confirmText:'确认替换',success:r=>{
      if(r.confirm)try{log.restore(data);notify('已导入')}catch{notify('导入失败，请检查可用空间')}
    }})
  }catch{notify('备份格式或内容无效')}
}
function restore(){
  // #ifdef H5
  const input=document.createElement('input')
  input.type='file';input.accept='.json'
  input.onchange=()=>input.files?.[0]?.text().then(preview).catch(()=>notify('读取失败'))
  input.click()
  // #endif
  // #ifdef MP-WEIXIN
  const api=wx as any
  api.chooseMessageFile({count:1,type:'file',extension:['json'],success(r:any){
    api.getFileSystemManager().readFile({filePath:r.tempFiles[0].path,encoding:'utf8',success:(res:any)=>preview(res.data),fail:()=>notify('读取失败')})
  }})
  // #endif
}
</script>
<template>
  <view v-if="!log.error" class="section">训练偏好</view>
  <view v-if="!log.error" class="panel">
    <view class="row item" @tap="toggle">滚轮轻触反馈<view class="switch" :class="{yes:log.prefs.vibrate}"><view/></view></view>
    <view class="row item" @tap="reset">重置输入习惯<RepIcon name="right" :size="17"/></view>
  </view>
  <view class="section">本地数据</view>
  <view class="panel">
    <view v-if="!log.error" class="row item" @tap="backup">导出 JSON 备份<RepIcon name="upload"/></view>
    <view class="row item" @tap="restore">从备份导入<RepIcon name="download"/></view>
  </view>
  <view class="meta top">训练记录仅保存在此设备。清除缓存、卸载或换机可能导致数据丢失，请定期备份。导出包含未结束的训练和草稿。</view>
  <view class="section">记录口径</view>
  <view class="meta">单只 × 2 适用于双手同时训练。容量按总重量 × 次数计算，单侧、自重和辅助重量不计入。递减组的所有片段合计为一组。</view>
  <view class="kicker top">REP.　/　0.3.0</view>
</template>
<style scoped>
.switch{background:#373a3d;width:44px;border-radius:20px;padding:3px}
.switch view{height:20px;width:20px;background:white;border-radius:50%}
.yes{background:#c1fb49}.yes view{margin-left:auto;background:#111}
</style>
