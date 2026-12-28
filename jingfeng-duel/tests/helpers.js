// 測試共用：直接擺出一個牌局，不靠洗牌
const D=require('../engine/duel.js'),K=require('../data/cards.js');
const at=r=>{const i=K.CARDS.findIndex(c=>c.ref===r);if(i<0)throw Error(r);return i};
// 找一節指定數字的經文，例如 v([4,null,null,null]) 是「信」為 4 的經文；skip 排除已經用掉的
const v=(p,skip=[])=>{const i=K.CARDS.findIndex((c,i)=>!skip.includes(i)&&p.every((n,k)=>n==null||c.p[k]===n));if(i<0)throw Error('沒有這種經文 '+p);return i};
// me、foe：{h:[人物 id 或 [id,{up:1}]…], hand:[…], deck:[…], lamps}
function table({me,foe,mod={},adv=0,at:first=0}){
  const side=s=>({heroes:s.h.map(x=>Array.isArray(x)?{id:x[0],up:0,out:0,...x[1]}:{id:x,up:0,out:0}),hand:[...s.hand],deck:[...(s.deck||[])],lamps:s.lamps||0});
  return{adv,mod,goal:mod.goal||4,p:[side(me),side(foe)],at:first,round:1,over:-1};
}
module.exports={D,K,at,v,table};
