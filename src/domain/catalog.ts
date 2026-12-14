export const bases = {
  total: '总重量', per_hand: '单只 × 2', per_side: '单侧', none: '自重', assisted: '辅助重量'
}
export type Basis = keyof typeof bases
export type Exercise = { id:string, name:string, muscle:string, basis:Basis, step:number, custom?:boolean, aliases?:string }
export const muscles = ['胸部','背部','腿部','臀部','肩部','手臂','核心','全身']
const rows: [string, number, Basis?, string?][] = [
  ['杠铃卧推',0,'total','卧推 bench press wl wotui'],['杠铃深蹲',2,'total','squat shendun'],['传统硬拉',1,'total','deadlift yingla'],
  ['引体向上',1,'none','pull up yinti'],['哑铃卧推',0,'per_hand'],['坐姿划船',1],['高位下拉',1],['杠铃划船',1],
  ['上斜哑铃卧推',0,'per_hand'],['上斜杠铃卧推',0],['蝴蝶机夹胸',0],['俯卧撑',0,'none'],['双杠臂屈伸',0,'none'],
  ['器械推胸',0],['辅助引体向上',1,'assisted'],['单臂哑铃划船',1,'per_side'],['反向飞鸟',1],
  ['罗马尼亚硬拉',3],['杠铃臀推',3],['臀桥',3,'none'],['腿举',2],['腿屈伸',2],['俯卧腿弯举',2],['哈克深蹲',2],['站姿提踵',2],
  ['哑铃推肩',4,'per_hand'],['杠铃推举',4],['哑铃侧平举',4,'per_hand'],['绳索面拉',4],
  ['杠铃弯举',5],['哑铃弯举',5,'per_hand'],['绳索下压',5],['仰卧臂屈伸',5],['锤式弯举',5,'per_hand'],
  ['卷腹',6,'none'],['悬垂举腿',6,'none'],['绳索卷腹',6],['健腹轮',6,'none'],['波比跳',7,'none']
]
// Stable identifiers are independent of display order.
export const builtin:Exercise[] = rows.map(([name,m,basis='total',aliases]) => ({
  id:'ex-'+name,name,muscle:muscles[m],basis,aliases,step:basis==='per_hand'||basis==='per_side'?1000:2500
}))
