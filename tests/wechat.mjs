import automator from 'miniprogram-automator'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
mkdirSync('.test-output',{recursive:true})
const timeout=setTimeout(()=>{console.error('微信模拟器超时');process.exit(1)},35000)
const app=await automator.connect({wsEndpoint:'ws://127.0.0.1:9420'})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const shot=async name=>{await wait(400);await app.screenshot({path:'.test-output/wx-'+name+'.png'})}
let key
try{
  app.on('exception',console.error)
  const page=await app.currentPage()
  assert.equal(page.path,'pages/index')
  console.log('connected',page.path)
  await shot('home')
  const keys=async()=> (await app.callWxMethod('getStorageInfoSync')).keys.filter(k=>k.startsWith('rep:v1:'))
  assert.deepEqual(await keys(),[],'仅允许在无 REP. 数据的测试模拟器中执行')
  const tap=async(selector,i=0)=>{
    const elements=await page.$$(selector)
    assert.ok(elements[i],selector)
    await elements[i].tap()
    await wait(420)
    console.log('tap',selector)
  }
  await tap('launch-dial')
  key=(await keys()).find(k=>k.startsWith('rep:v1:default:s:'))
  await shot('select')
  await tap('.choice')
  await shot('weight')
  await tap('.digits .circle',1)
  await tap('.primary')
  await tap('.primary')
  await shot('saved')
  await tap('.header .compact')
  await shot('summary')
  assert.ok(key)
  const session=JSON.parse(await app.callWxMethod('getStorageSync',key))
  assert.equal(session.completed,true)
  assert.equal(session.blocks[0].sets[0].segments[0].grams,2500)
  assert.equal(session.blocks[0].sets.length,1)
  console.log('微信模拟器训练流程通过')
}finally{
  if(key){
    await app.callWxMethod('removeStorageSync',key)
    await app.reLaunch('/pages/index')
  }
  app.disconnect()
  clearTimeout(timeout)
}
