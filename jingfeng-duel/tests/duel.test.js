// 對戰規則：平手、翻面退場、結算順序、人物能力、錦囊
const test=require('node:test'),A=require('node:assert/strict');
const{D,K,at,v,table}=require('./helpers.js'),G=require('../engine/game.js');
const F=(n,skip)=>v([n,null,null,null],skip); // 「信」是 n 的經文
const spare=skip=>K.CARDS.map((_,i)=>i).filter(i=>!skip.includes(i));

test('先出招的人起手多 1 節，兩邊補牌後都是 5 或 6 節',()=>{
  for(const first of [0,1]){const g=D.create(D.starter(0),D.starter(1),0,first);A.equal(g.p[first].hand.length,6);A.equal(g.p[1-first].hand.length,5);A.equal(g.at,first)}
});
test('進階規則（借光）兩邊都是 5 節，先出招的人不多抽',()=>{
  const g=D.create(D.starter(0),D.starter(1),1,0);A.deepEqual(g.p.map(p=>p.hand.length),[5,5]);
});
test('數字大的贏，不論誰先出',()=>{
  const a=F(4),b=F(9);
  for(const first of [0,1]){const g=table({me:{h:['peter'],hand:[a]},foe:{h:['abraham'],hand:[b]},at:first}),r=first?D.clash(g,0,b,0,a):D.clash(g,0,a,0,b);A.equal(r.win,1);A.equal(r.tie,false)}
});
test('一樣大算接招的贏',()=>{
  const a=F(4),b=F(4,[a]);
  for(const first of [0,1]){const g=table({me:{h:['peter'],hand:[a]},foe:{h:['abraham'],hand:[b]},at:first}),r=D.clash(g,0,first?b:a,0,first?a:b);A.equal(r.tie,true);A.equal(r.win,1-first)}
});
test('數字小的贏：小的贏，一樣大仍算接招的贏',()=>{
  const lo=F(2),hi=F(4),g=table({me:{h:['peter'],hand:[lo]},foe:{h:['abraham'],hand:[hi]},mod:{rev:1}});
  A.equal(D.clash(g,0,lo,0,hi).win,0);A.equal(D.clash(g,0,hi,0,lo).win,1);
  A.equal(D.clash(g,0,hi,0,F(4,[hi])).win,1);
});
test('第 6 關「數字小的贏」起手只有 2 節，先出招的人 3 節',()=>{
  const g=D.create(G.START,G.foeDeck(5,0),0,0,G.MODS[G.STAGES[5].mod]);A.deepEqual(g.p.map(p=>p.hand.length),[3,2]);
});
test('撒拉平手都贏：她出招時搶回平手，沒翻面或沒開能力時不算，兩邊都是撒拉照一般規則',()=>{
  const a=F(4),b=F(4,[a]),mk=(x,y,mod)=>table({me:{h:[x],hand:[a]},foe:{h:[y],hand:[b]},mod});
  const w=(x,y,mod)=>{const r=D.clash(mk(x,y,mod),0,a,0,b);return[r.tie,r.win]};
  // 撒拉翻面後有「望、信」兩種光；挑「望」不超過 4 的經文，保持平手
  A.ok(K.CARDS[a].p[1]<=4&&K.CARDS[b].p[1]<=4);
  A.deepEqual(w(['sarah',{up:1}],'peter',{ab:1}),[true,0]);
  A.deepEqual(w(['sarah',{up:1}],'peter',{}),[true,1]);
  A.deepEqual(w(['sarah',{up:1}],['sarah',{up:1}],{ab:1}),[true,1]);
  A.deepEqual(w('peter',['sarah',{up:1}],{ab:1}),[true,1]);
});
test('借光時兩邊看同一個數字，算讀出那節經文的人贏',()=>{
  const a=F(9),b=F(2),g=table({me:{h:['peter'],hand:[a]},foe:{h:['abraham'],hand:[b]},adv:1}),r=D.clash(g,0,a,0,b);
  A.equal(r.pd.c,a);A.equal(r.tie,true);A.equal(r.win,0);
});
test('結算：贏的點燈、輸的翻面、各補一節、換人先出',()=>{
  const a=F(4),b=F(9),[d0,d1]=spare([a,b]),g=table({me:{h:['peter','paul'],hand:[a],deck:[d0]},foe:{h:['abraham','david'],hand:[b],deck:[d1]}});
  D.settle(g,D.clash(g,0,a,0,b));
  A.deepEqual(g.p.map(p=>p.lamps),[0,1]);A.deepEqual(g.p[0].heroes.map(h=>[h.up,h.out]),[[1,0],[0,0]]);
  A.deepEqual(g.p.map(p=>p.hand),[[d0],[d1]]);A.equal(g.at,1);A.equal(g.round,2);A.equal(g.over,-1);
});
test('翻過面再輸就退場；沒有人在場時立刻結束，不必點滿燈',()=>{
  const a=v([0,null,null,0]),b=F(9),g=table({me:{h:[['peter',{up:1}]],hand:[a]},foe:{h:['abraham'],hand:[b]}});
  D.settle(g,D.clash(g,0,a,0,b));A.equal(g.p[0].heroes[0].out,1);A.equal(g.p[1].lamps,1);A.equal(g.over,1);
});
test('點滿 4 盞燈獲勝，「一開始就是金色面」那關是 3 盞',()=>{
  const a=F(9),b=F(4);
  for(const [mod,lamps] of [[{},3],[{goal:3},2]]){const g=table({me:{h:['peter'],hand:[a],lamps},foe:{h:['abraham','david'],hand:[b]},mod});D.settle(g,D.clash(g,0,a,0,b));A.equal(g.over,0)}
});
test('輸的人多抽一節：輸的補 2 節，贏的補 1 節',()=>{
  const a=F(4),b=F(9),r=spare([a,b]),g=table({me:{h:['peter'],hand:[a],deck:r.slice(0,3)},foe:{h:['abraham'],hand:[b],deck:r.slice(3,6)},mod:{lose:1}});
  D.settle(g,D.clash(g,0,a,0,b));A.deepEqual(g.p.map(p=>p.hand.length),[2,1]);
});
test('牌堆抽完就不再補，不會出錯',()=>{
  const a=F(4),b=F(9),g=table({me:{h:['peter'],hand:[a]},foe:{h:['abraham'],hand:[b]}});D.settle(g,D.clash(g,0,a,0,b));A.deepEqual(g.p.map(p=>p.hand.length),[0,0]);
});
test('彼得第一次該退場時留在場上，第二次才退場',()=>{
  const lo=v([0,null,null,0]),lo2=v([0,null,null,0],[lo]),a=F(9),b=F(8),g=table({me:{h:[['peter',{up:1}],'paul'],hand:[lo,lo2]},foe:{h:['abraham'],hand:[a,b]},mod:{ab:1}});
  D.settle(g,D.clash(g,0,lo,0,a));A.equal(g.p[0].heroes[0].out,0);
  D.settle(g,D.clash(g,0,b,0,lo2));A.equal(g.p[0].heroes[0].out,1);
});
test('大衛王讓對手的第二種光不算',()=>{
  const c=K.CARDS.findIndex(c=>c.p[3]>c.p[0]),o=F(4,[c]);
  const p=y=>{const g=table({me:{h:[['peter',{up:1}]],hand:[c]},foe:{h:[y],hand:[o]},mod:{ab:1}});return D.clash(g,0,c,0,o).pa.n};
  A.equal(p(['david',{up:1}]),K.CARDS[c].p[0]);A.equal(p('david'),K.CARDS[c].p[3]);
});

const charmed=(id,lamps,o={})=>{const g=table({me:{h:['peter','paul'],hand:[1,2],deck:[3,4],...o},foe:{h:['abraham'],hand:[5],deck:[6],lamps}});g.ch=[id,null];return g};
test('錦囊落後夠多才能用，用過就沒有',()=>{
  for(const [id,gap] of [['watch',1],['renew',2],['manna',2]]){A.equal(D.canCharm(charmed(id,gap-1),0),false,id);const g=charmed(id,gap);A.equal(D.charm(g,0,1),id);A.equal(g.ch[0],null);A.equal(D.charm(g,0,1),null)}
});
test('守望：本來就看得見對手手牌的關卡不能用，免得白白用掉',()=>{const g=charmed('watch',1);g.mod={open:1};A.equal(D.canCharm(g,0),false);A.equal(D.charm(g,0),null);A.equal(g.ch[0],'watch')});
test('更新：換掉的經文放到牌堆最下面，手牌數不變',()=>{
  const g=charmed('renew',2);D.charm(g,0,1);A.deepEqual(g.p[0].hand,[2,4]);A.deepEqual(g.p[0].deck,[1,3]);
});
test('更新：選了不在手上的經文，什麼都不變',()=>{
  const g=charmed('renew',2),b=JSON.stringify(g);A.equal(D.charm(g,0,9),null);A.equal(JSON.stringify(g),b);
});
test('嗎哪：多抽一節；牌堆空了不能用',()=>{
  const g=charmed('manna',2);D.charm(g,0);A.equal(g.p[0].hand.length,3);A.equal(D.canCharm(charmed('manna',2,{deck:[]}),0),false);
});
test('興起：退場的人物回來，回到沒翻過的那一面；沒有人退場不能用',()=>{
  A.equal(D.canCharm(charmed('rise',1),0),false);
  const g=charmed('rise',1,{h:[['peter',{up:1,out:1}],'paul']});A.equal(D.charm(g,0,1),null);A.equal(D.charm(g,0,0),'rise');A.deepEqual([g.p[0].heroes[0].up,g.p[0].heroes[0].out],[0,0]);
});
test('守望：只有這一回合看得見，結算後失效',()=>{
  const a=F(4),b=F(9),g=table({me:{h:['peter'],hand:[a]},foe:{h:['abraham','david'],hand:[b],lamps:1}});g.ch=['watch',null];D.charm(g,0);A.equal(g.see,0);D.settle(g,D.clash(g,0,a,0,b));A.equal(g.see,null);
});
test('電腦打完整局：牌不會多也不會少，一定分得出勝負',()=>{
  G.STAGES.forEach((s,k)=>{for(let n=0;n<30;n++){const g=D.create(G.START,G.foeDeck(k,0),0,n&1,G.MODS[s.mod]);let r=0;
    while(g.over<0){A.ok(++r<=12,'打太久');A.ok(g.p.every(p=>p.hand.length>0),'沒有牌可以出');const a=D.attack(g,n%2),b=D.defend(g,a.a,a.v,n%2);D.settle(g,D.clash(g,a.a,a.v,b.d,b.w));for(const p of g.p){const c=[...p.hand,...p.deck];A.equal(new Set(c).size,c.length)}}}});
});
test('同一個種子發出同一局',()=>{
  const deal=()=>{D.seed(42);const g=D.create(D.starter(0),D.starter(1));D.seed();return JSON.stringify(g)};A.equal(deal(),deal());
});
