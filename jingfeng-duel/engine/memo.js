// 經鋒相對：背經。只有規則，沒有畫面；S 是玩家進度，背經的部分放在 S.mem
// 三階段：接對一句是銀卡 → 把短句排回整節是金卡 → 隔天不看提示再背一次，得到「記住了」。之後照間隔再複習
const Memo=(()=>{
const node=typeof module!=='undefined',C=(node?require('./duel.js'):Duel).C,PH=node?require('../data/phrases.js'):PHRASES;
const GAP=[1,3,7,14],DAY=3,POINT=1; // 每次複習隔幾天、一天最多幾節、當天複習完給幾點
// v：每節 {n 複習過幾次, d 下次日期, ok 記住了, rf 說得出出處}；d 今天、q 還沒背的、miss 今天背錯過的、all 今天共幾節、paid 今天給過點數
const fresh=()=>({v:{},d:'',q:[],miss:[],all:0,paid:0});
const key=i=>C[i].ref,ix=r=>C.findIndex(c=>c.ref===r);
const add=(d,n)=>new Date(Date.parse(d+'T00:00Z')+n*864e5).toISOString().slice(0,10),isDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d+'T00:00Z'));
const limit=n=>n<=5?2:3; // 錯幾次重來：短的經文容易猜，5 段以下只能錯 1 次
const mix=(a,rnd)=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
// 切好的短句：x 是要排的字，a、z 是前後標點，畫面照樣顯示
const split=i=>PH[key(i)].split('|').map(s=>{const m=/^([^\u4e00-\u9fff]*)(.*?)([^\u4e00-\u9fff]*)$/.exec(s);return{a:m[1],x:m[2],z:m[3]}});

/* 排短句。hard：複習用，多放兩段別節的短句 */
function puzzle(i,hard=0,rnd=Math.random){
  const show=split(i),l=show.map(s=>s.x),t=l.slice();
  if(hard){const o=mix([...new Set(C.flatMap((_,j)=>j===i?[]:split(j).map(s=>s.x)))].filter(x=>x.length>1&&!C[i].t.includes(x)),rnd).sort((x,y)=>like(y,l)-like(x,l));t.push(...o.slice(0,2))}
  let m=mix(t.slice(),rnd);for(let n=0;n<9&&l.every((x,k)=>m[k]===x);n++)m=mix(t.slice(),rnd); // 不要剛好就是答案的順序
  return{i,hard:hard?1:0,show,tiles:m.map(x=>({x,used:0})),at:0,max:limit(show.length),wrong:0,done:0,fail:0};
}
const like=(x,l)=>Math.max(...l.map(y=>[...new Set(x)].filter(c=>y.includes(c)).length/Math.max(x.length,y.length)));
// 點第 k 塊。回傳 ok 對、no 錯、fail 錯滿 p.max 次要重來、done 整節排完、null 不能點
function tap(p,k){
  const t=p.tiles[k];if(!t||t.used||p.done||p.fail)return null;
  if(t.x!==p.show[p.at].x){if(++p.wrong>=p.max){p.fail=1;return'fail'}return'no'}
  t.used=1;if(++p.at===p.show.length){p.done=1;return'done'}return'ok';
}

/* 換金卡：要先是銀卡 */
const canGold=(S,i)=>S.own.includes(i)&&S.silver.includes(i)&&!S.gold.includes(i);
function gold(S,p,today){if(!p||!p.done||!canGold(S,p.i))return false;S.gold.push(p.i);S.silver=S.silver.filter(x=>x!==p.i);S.mem.v[key(p.i)]={n:0,d:add(today,GAP[0]),ok:0,rf:0};return true}

/* 複習 */
const left=r=>r.n<GAP.length;
// 每次打開遊戲呼叫。以前拿到的金卡沒有紀錄，從明天開始排進來；日期太遠是時鐘調過，拉回來
function tick(S,today){
  const m=S.mem;
  for(const i of S.gold){const r=m.v[key(i)];if(!r)m.v[key(i)]={n:0,d:add(today,GAP[0]),ok:0,rf:0};else if(left(r)&&r.d>add(today,GAP.at(-1)))r.d=add(today,GAP.at(-1))}
  if(m.d!==today){m.d=today;m.miss=[];m.paid=0;m.q=Object.keys(m.v).filter(k=>left(m.v[k])&&m.v[k].d<=today).sort((a,b)=>m.v[a].d<m.v[b].d?-1:m.v[a].d>m.v[b].d?1:0).slice(0,DAY);m.all=m.q.length}
  return m.q.length;
}
const next=S=>S.mem.q.length?ix(S.mem.q[0]):null; // 下一節要複習的編號，沒有就是 null
// 背完一節，p 是 puzzle(i,1)。第一次就背對才往下一個間隔；背錯退一步、明天再來，今天排到最後再背一次。金卡不會收回
function review(S,p,today){
  const m=S.mem,k=p&&C[p.i]&&key(p.i),r=m.v[k];if(!r||!p.hard||!(p.done||p.fail)||m.d!==today||!m.q.includes(k))return null;
  const o={pass:!!p.done,first:0,point:0,end:0};m.q=m.q.filter(x=>x!==k);
  if(p.fail){if(!m.miss.includes(k)){m.miss.push(k);r.n=Math.max(0,r.n-1);r.d=add(today,1)}m.q.push(k)}
  else if(!m.miss.includes(k)){if(!r.ok)o.first=r.ok=1;r.n++;r.d=left(r)?add(today,GAP[r.n]):''}
  if(!m.q.length){o.end=1;if(!m.paid){m.paid=1;S.pk.pt+=POINT;o.point=POINT}}
  return o;
}
const state=(S,i)=>{const r=S.mem.v[key(i)];return{tier:S.gold.includes(i)?2:S.silver.includes(i)?1:0,ok:!!(r&&r.ok),rf:!!(r&&r.rf),end:!!r&&!left(r),d:r?r.d:''}};

/* 出處：只在複習後問，答錯不影響進度 */
const OT=['創世記','約書亞記','士師記','路得記','撒母耳記上','以斯帖記','申命記','詩篇','箴言','傳道書','以賽亞書','西番雅書'];
const SHORT={創:'創世記',申:'申命記',書:'約書亞記',士:'士師記',得:'路得記',撒上:'撒母耳記上',斯:'以斯帖記',詩:'詩篇',箴:'箴言',傳:'傳道書',賽:'以賽亞書',番:'西番雅書',太:'馬太福音',約:'約翰福音',羅:'羅馬書',林前:'哥林多前書',林後:'哥林多後書',弗:'以弗所書',腓:'腓立比書',來:'希伯來書',約一:'約翰一書',約壹:'約翰一書'};
const book=r=>r.split(' ')[0];
// full 0：選書卷；1：選完整出處，同一卷書的優先當錯的選項
function source(i,full=0,rnd=Math.random){
  const r=key(i),b=book(r),same=x=>OT.includes(x)===OT.includes(b),a=full?r:b;
  const l=mix([...new Set(C.map(c=>full?c.ref:book(c.ref)))].filter(x=>x!==a),rnd),w=x=>full&&book(x)===b?2:same(book(x))?1:0;
  return{i,full:full?1:0,a,opt:mix([a,...l.sort((x,y)=>w(y)-w(x)).slice(0,2)],rnd)};
}
// 自選挑戰：自己打出處。全形、簡寫、「14章27節」都認得
function sameRef(i,text){
  const t=String(text).normalize('NFKC').replace(/\s+/g,''),m=/^([\u4e00-\u9fff]+?)第?(\d+)(?::|章|篇)第?(\d+)節?$/.exec(t);if(!m)return false;
  return`${SHORT[m[1]]||m[1]} ${+m[2]}:${+m[3]}`===key(i);
}
function nameRef(S,i,text){const r=S.mem.v[key(i)];if(!r||!r.ok||!sameRef(i,text))return false;r.rf=1;return true} // 記住了才能挑戰，獎勵只有外觀

/* 讀存檔：壞掉的只還原那一格 */
function load(o,gold){
  const f=fresh(),ob=x=>!!x&&typeof x==='object'&&!Array.isArray(x);if(!ob(o))return f;const g=new Set(gold.map(key)),v=ob(o.v)?o.v:{},l=a=>[...new Set(Array.isArray(a)?a:[])].filter(k=>f.v[k]);
  for(const k of Object.keys(v)){const r=v[k];if(!g.has(k)||!ob(r))continue;const n=Number.isInteger(r.n)&&r.n>=0?Math.min(r.n,GAP.length):0;if(n<GAP.length&&!isDay(r.d))continue;f.v[k]={n,d:n<GAP.length?r.d:'',ok:r.ok?1:0,rf:r.rf?1:0}}
  f.d=isDay(o.d)?o.d:'';f.q=l(o.q).slice(0,DAY);f.miss=l(o.miss);f.all=Number.isInteger(o.all)?Math.max(f.q.length,Math.min(DAY,o.all)):f.q.length;f.paid=o.paid?1:0;return f;
}
return{GAP,DAY,POINT,fresh,load,split,puzzle,tap,canGold,gold,tick,next,review,state,source,sameRef,nameRef};
})();
if(typeof module!=='undefined')module.exports=Memo;
