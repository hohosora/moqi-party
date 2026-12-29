// 經鋒相對：對戰引擎（網頁對戰與平衡模擬共用）。不用數字數，只比卡上印好的數字。
const Duel=(()=>{
const D=typeof module!=='undefined'?require('../data/cards.js'):{HEROES,CARDS};
const H=Object.fromEntries(D.HEROES.map(h=>[h.id,h])),C=D.CARDS;
// 亂數可以指定種子，讓「每日挑戰」每個人拿到同一局
let rnd=Math.random;
const seed=s=>{if(s==null)return rnd=Math.random;let a=s>>>0;rnd=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const lights=(x,cut)=>x.up&&!cut?H[x.id].l:H[x.id].l.slice(0,1);
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const starter=t=>({heroes:D.HEROES.filter(h=>h.t===t).map(h=>h.id),deck:C.map((c,i)=>c.d===t?i:-1).filter(i=>i>=0)});
// mod 關卡規則：hand 起手張數、goal 幾盞獲勝、up 一開始就是新名、foeLamp 對手先亮幾盞、lose 輸的人多抽一節、light 哪種光＋1、rev 數字小的贏、fix 不洗牌、ab 開啟人物能力、sig 開啟本命經文
function create(d0,d1,adv=0,first=rnd()<.5?0:1,mod={}){
  const side=(d,s)=>{const k=mod.fix?d.deck.slice().reverse():shuffle(d.deck.slice()),p={heroes:d.heroes.map(id=>({id,up:mod.up?1:0,out:0})),hand:[],deck:k,lamps:s?mod.foeLamp||0:0};for(let i=0;i<(mod.hand||5);i++)draw(p);return p};
  const g={adv,mod,goal:mod.goal||4,p:[side(d0,0),side(d1,1)],at:first,round:1,over:-1};if(!adv)draw(g.p[first]); // 平手算接招的贏，所以先出招的人多拿一張補回來
  return g;
}
const draw=p=>{if(p.deck.length)p.hand.push(p.deck.pop())};
const alive=p=>p.heroes.filter(x=>!x.out).length;
const num=(g,i,l)=>C[i].p[l]+(g.mod.light===l?1:0);
const AB=g=>g.adv||g.mod.ab,SIG=g=>g.adv||g.mod.sig; // AB 人物能力、SIG 本命經文；adv 兩樣都有，再加上借光
const sg=g=>g.mod.rev?-1:1;
// 入門：看自己讀的經文上，自己的光是幾。進階「借光」：對手的經文也能看。k 光，c 哪一張經文
function power(g,s,atk,me,op,mine,theirs){
  const ls=lights(me,AB(g)&&op&&op.id==='david'&&op.up),z=sg(g);let n=null,k=0,c=mine;
  for(const l of ls)for(const i of g.adv?[mine,theirs]:[mine])if(i!=null){const x=num(g,i,l)+(AB(g)&&me.id==='john'&&me.up&&l===2?z:0);if(n===null||x*z>n*z){n=x;k=l;c=i}}
  let plus=null;
  if(SIG(g)&&C[mine].sig===me.id)plus=['本命經文'];
  if(AB(g)){if(me.up&&((me.id==='joshua'&&atk)||(me.id==='esther'&&!atk)||(me.id==='israel'&&op&&op.up)||(me.id==='paul'&&g.p[s].lamps<g.p[1-s].lamps)||(me.id==='gideon'&&alive(g.p[s])<alive(g.p[1-s]))))(plus=plus||[]).push(H[me.id].b+'的能力')}
  return{n,k,c,plus,total:n+(plus?plus.length*z:0)};
}
function clash(g,a,v,d,w){ // 攻方人物序號、經文；守方人物序號、經文
  const s=g.at,x=g.p[s].heroes[a],y=g.p[1-s].heroes[d],pa=power(g,s,true,x,y,v,w),pd=power(g,1-s,false,y,x,w,v),df=(pa.total-pd.total)*sg(g);
  // 一樣大就是接住了，算接招的贏。例外：撒拉平手都贏；借光時兩邊看的是同一個數字，就算讀出那張經文的人贏
  const sa=z=>AB(g)&&z.id==='sarah'&&z.up,tie=!sa(y)&&(sa(x)||(g.adv&&pa.c===pd.c&&pa.c===v))?s:1-s;
  return{pa,pd,x,y,v,w,s,tie:!df,win:df>0?s:df<0?1-s:tie};
}
function settle(g,r){ // 點燈、翻面或退場、補牌、換人先出
  const A=g.p[r.s],B=g.p[1-r.s];A.hand.splice(A.hand.indexOf(r.v),1);B.hand.splice(B.hand.indexOf(r.w),1);
  g.p[r.win].lamps++;const L=g.p[1-r.win],ls=r.win===r.s?r.y:r.x,lv=r.win===r.s?r.w:r.v;
  if(!ls.up){ls.up=1;if(AB(g)&&ls.id==='naomi'){draw(L);draw(L)}}
  else if(AB(g)&&ls.id==='peter'&&!ls.saved)ls.saved=1;
  else ls.out=1;
  if(AB(g)&&ls.id==='joseph'&&ls.up)L.hand.push(lv);
  if(AB(g)&&r.x.id==='abraham'&&r.x.up)draw(A);
  if(g.mod.lose)draw(L);
  g.see=null;
  g.p.forEach(draw);g.at=1-g.at;g.round++;
  if(g.p[r.win].lamps>=g.goal||!alive(L))g.over=r.win;
}
// 錦囊：每局只能帶一個、用一次，落後 gap 盞以上時，在自己選牌的時候用。都不加數字，只多一點選擇。cost 學會要幾點
const CHARMS={
  watch:{n:'守望',cost:1,gap:1,say:'這回合看得見對手的手牌。',ref:'以賽亞書 62:6'},
  renew:{n:'更新',cost:2,gap:2,say:'選一張手牌放回牌堆最下面，再抽一節。',ref:'羅馬書 12:2',pick:'verse'},
  rise:{n:'興起',cost:2,gap:1,say:'一位退場的人物回來，回到沒翻過的那一面。',ref:'箴言 24:16',pick:'hero'},
  manna:{n:'嗎哪',cost:3,gap:2,say:'多抽一節經文。',ref:'出埃及記 16:31'}};
function canCharm(g,s){const id=g.ch&&g.ch[s],c=CHARMS[id],p=g.p[s];if(!c||g.over>=0||(id==='watch'&&g.mod.open)||g.p[1-s].lamps-p.lamps<c.gap)return false;return id==='rise'?p.heroes.some(x=>x.out):id==='watch'||p.deck.length>0}
function charm(g,s,v){ // 用掉 s 這一方的錦囊。v：更新要換掉的經文編號，或興起要叫回的人物（第幾位）。成功回傳錦囊代號，不能用回傳 null、什麼都不變
  if(!canCharm(g,s))return null;const id=g.ch[s],p=g.p[s];
  if(id==='renew'){const i=p.hand.indexOf(v);if(i<0)return null;p.hand.splice(i,1);draw(p);p.deck.unshift(v)}
  if(id==='rise'){const x=p.heroes[v];if(!x||!x.out)return null;x.out=0;x.up=0}
  if(id==='manna')draw(p);if(id==='watch')g.see=s;
  g.ch[s]=null;return id;
}
// 電腦：lv 0 只看自己的數字；lv 1 會估計對手接不接得住
const best=(g,x,i)=>Math.max(...lights(x).map(l=>num(g,i,l)*sg(g)));
function attack(g,lv=1){
  if(lv>1)return ponder(g);
  const s=g.at,A=g.p[s],B=g.p[1-s],unk=B.deck.concat(B.hand);let b=null;
  A.heroes.forEach((x,a)=>{if(!x.out)for(const v of A.hand){let q=0,sc;const o=best(g,x,v);
    if(lv){for(const w of unk)for(let d=0;d<3;d++)if(!B.heroes[d].out&&clash(g,a,v,d,w).win!==s){q++;break}sc=Math.pow(1-q/unk.length,B.hand.length)+o*.002}else sc=o;
    sc+=rnd()*.001;if(!b||sc>b.sc)b={sc,a,v}}});
  return b;
}
function defend(g,a,v,lv=1){
  if(lv>1)return ponder(g,a,v);
  const s=g.at,B=g.p[1-s],z=sg(g);let b=null;
  B.heroes.forEach((y,d)=>{if(!y.out)for(const w of B.hand){const r=clash(g,a,v,d,w),m=(r.pd.total-r.pa.total)*z;
    const keep=lv?B.heroes.reduce((n,x)=>n+(x.out?0:best(g,x,w)),0)*.05:0;
    const sc=(lv?(r.win!==s?100-m*.3-keep:m*.1-keep-(y.up?.3:0)):m)+rnd()*.001;if(!b||sc>b.sc)b={sc,d,w}}});
  return b;
}
// lv 2 高手：看不見的牌隨機補上，每個選項都把整局推演到底，選贏最多的。只用它本來就能知道的資訊
function ponder(g,a,v){
  const def=a!=null,s=def?1-g.at:g.at,me=g.p[s],o=[],end=Date.now()+300;me.heroes.forEach((x,h)=>{if(!x.out)for(const i of me.hand)o.push({h,i,w:0})});
  const copy=g=>({...g,p:g.p.map(p=>({...p,heroes:p.heroes.map(x=>({...x})),hand:p.hand.slice(),deck:p.deck.slice()}))});
  for(let n=0;n<40&&(n<8||Date.now()<end);n++){
    const b=copy(g),F=b.p[1-s],k=F.hand.length,u=shuffle(F.hand.concat(F.deck).filter(i=>!def||i!==v));shuffle(b.p[s].deck);F.hand=u.slice(0,def?k-1:k);F.deck=u.slice(F.hand.length);if(def)F.hand.push(v);
    for(const c of o){const q=copy(b);let r;if(def)r=clash(q,a,v,c.h,c.i);else{const d=defend(q,c.h,c.i,1);r=clash(q,c.h,c.i,d.d,d.w)}settle(q,r);
      while(q.over<0){const x=attack(q,0),y=defend(q,x.a,x.v,1);settle(q,clash(q,x.a,x.v,y.d,y.w))}c.w+=q.over===s}}
  const b=o.sort((p,q)=>q.w-p.w)[0];return def?{d:b.h,w:b.i}:{a:b.h,v:b.i};
}
// 自動組牌：★ 是有 6 以上數字的經文，max 為 ★ 上限，pool 為可以用的經文
const star=i=>Math.max(...C[i].p)>=6;
function build(ids,max=2,pool=C.map((_,i)=>i)){
  const L=ids.map(id=>H[id].l),f=i=>L.reduce((n,l)=>n+C[i].p[l[0]]+.5*Math.max(C[i].p[l[0]],C[i].p[l[1]]),0)/3+Math.max(...L.map(l=>C[i].p[l[0]]))*.8,r=[];let n=0;
  for(const i of pool.slice().sort((a,b)=>f(b)-f(a))){if(r.length===12)break;if(star(i)&&n>=max)continue;n+=star(i);r.push(i)}
  return r;
}
return{CHARMS,canCharm,charm,AB,H,C,seed,num,star,build,lights,shuffle,starter,create,power,clash,settle,attack,defend};
})();
if(typeof module!=='undefined')module.exports=Duel;
