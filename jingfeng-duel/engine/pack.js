// 經鋒相對：每日卡包與技能點。只有規則，沒有畫面；S 是玩家進度，卡包的部分放在 S.pk
const Pack=(()=>{
const D=typeof module!=='undefined'?require('./duel.js'):Duel,C=D.C;
const MAX=3,PITY=6,TRADE=3,BUY=2,POINT={verse:1,hero:2}; // 每日卡包最多存幾包、連續幾包沒有新卡就保證下一包是新卡、幾點換一節指定經文、幾點換一包、重複的經文和人物各給幾點
// d 上次發卡包的日期、n 每日卡包、x 額外卡包、dry 連續幾包沒有新卡、pt 技能點、ch 學會的錦囊、on 帶上場的錦囊、got 每張卡抽到幾次、bd 上次用點數換卡包的日期
const fresh=()=>({d:'',n:0,x:0,dry:0,pt:0,ch:[],on:null,got:{},bd:''});
const days=(a,b)=>Math.round((Date.parse(b+'T00:00Z')-Date.parse(a+'T00:00Z'))/864e5);
// 每次打開遊戲呼叫：過一天多一包，最多存 3 包。日期倒退（時鐘調錯又調回來）不發也不扣，從調回來的那天重新算
function tick(S,today){const k=S.pk;if(!k.d){k.d=today;k.n=1;return k.n}const n=days(k.d,today);if(n>0)k.n=Math.max(k.n,Math.min(MAX,k.n+n));k.d=today;return k.n}
// 今天打完每日挑戰，就能打開存著的每日卡包；額外卡包隨時能開
const ready=(S,today)=>S.pk.x+(S.days[today]?S.pk.n:0);
const bonus=S=>{S.pk.x++}; // 第一次打贏某一關的高手送一包
// 會抽到什麼：所有經文，加上已經加入的人物。旅程還沒遇到的人物不會先出現；標 pack 的人物（之後的新一季）可以直接抽到
const pool=S=>[...C.map((_,i)=>({kind:'verse',i})),...Object.values(D.H).filter(h=>S.heroes.includes(h.id)||h.pack).map(h=>({kind:'hero',id:h.id}))];
const has=(S,c)=>c.kind==='verse'?S.own.includes(c.i):S.heroes.includes(c.id),key=c=>c.kind==='verse'?C[c.i].ref:c.id;
function open(S,today,rnd=Math.random){ // 打開一包。沒有能開的回傳 null
  if(ready(S,today)<1)return null;const k=S.pk;if(k.x>0)k.x--;else k.n--;
  let l=pool(S);const nw=l.filter(c=>!has(S,c));if(nw.length&&k.dry>=PITY)l=nw;
  const c=l[Math.floor(rnd()*l.length)],isNew=!has(S,c);
  if(isNew){k.dry=0;if(c.kind==='verse')S.own.push(c.i);else S.heroes.push(c.id);S.isNew=1}else{k.dry=nw.length?k.dry+1:0;k.pt+=POINT[c.kind]}
  k.got[key(c)]=(k.got[key(c)]||0)+1;
  return{...c,isNew,point:isNew?0:POINT[c.kind],left:ready(S,today)};
}
// 用點數換一包，一天最多一次。都收齊了就不給換，免得白花點數
const canBuy=(S,today)=>S.pk.pt>=BUY&&S.pk.bd!==today&&pool(S).some(c=>!has(S,c));
const buy=(S,today)=>{if(!canBuy(S,today))return false;S.pk.pt-=BUY;S.pk.bd=today;S.pk.x++;return true};
const learn=(S,id)=>{const c=D.CHARMS[id],k=S.pk;if(!c||k.ch.includes(id)||k.pt<c.cost)return false;k.pt-=c.cost;k.ch.push(id);if(!k.on)k.on=id;return true};
const equip=(S,id)=>{if(id!=null&&!S.pk.ch.includes(id))return false;S.pk.on=id??null;return true};
const trade=(S,i)=>{if(!C[i]||S.own.includes(i)||S.pk.pt<TRADE)return false;S.pk.pt-=TRADE;S.own.push(i);S.isNew=1;return true};
// 旅程和自由對戰可以帶錦囊；教學和每日挑戰不行，因為每日挑戰大家要一樣
const allowed=kind=>kind==='stage'||kind==='free';
const bring=(S,g,kind)=>{g.ch=[allowed(kind)?S.pk.on:null,null];return g};
return{MAX,PITY,TRADE,BUY,canBuy,buy,POINT,fresh,tick,ready,bonus,pool,open,learn,equip,trade,allowed,bring};
})();
if(typeof module!=='undefined')module.exports=Pack;
