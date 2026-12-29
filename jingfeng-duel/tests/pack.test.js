// 每日卡包、技能點、錦囊
const test=require('node:test'),A=require('node:assert/strict');
const{D,K}=require('./helpers.js'),Save=require('../engine/save.js'),P=require('../engine/pack.js');
const T='2026-12-28',mk=(o={})=>{const s=Save.fresh();Object.assign(s.pk,o);return s},played=s=>(s.days[T]={r:'4 比 2'},s);

test('第一天 1 包，過一天多 1 包，最多存 3 包',()=>{
  const s=mk();A.equal(P.tick(s,'2026-12-28'),1);A.equal(P.tick(s,'2026-12-28'),1);A.equal(P.tick(s,'2026-12-29'),2);A.equal(P.tick(s,'2027-01-09'),3);A.equal(P.tick(s,'2027-01-10'),3);
});
test('跨年、閏日、日光節約時間都只算一天',()=>{for(const [a,b] of [['2026-12-31','2027-01-01'],['2028-02-29','2028-03-01'],['2027-03-13','2027-03-14']]){const s=mk({d:a,n:0});A.equal(P.tick(s,b),1)}});
test('時鐘調到未來再調回來：不多發、不扣，隔天照常發',()=>{const s=mk({d:'2030-01-01',n:1});A.equal(P.tick(s,T),1);A.equal(P.tick(s,'2026-12-29'),2)});
test('還沒打今天的每日挑戰，每日卡包不能開；額外卡包隨時能開',()=>{
  const s=mk({n:2});A.equal(P.ready(s,T),0);A.equal(P.open(s,T),null);A.equal(s.pk.n,2);P.bonus(s);A.equal(P.ready(s,T),1);A.ok(P.open(s,T));A.deepEqual([s.pk.x,s.pk.n],[0,2]);A.equal(P.ready(played(s),T),2);
});
test('新卡加入收集；重複的變 1 點，卡不會多一張',()=>{
  const s=played(mk({n:2})),c=P.pool(s),nw=c.findIndex(x=>x.kind==='verse'&&!s.own.includes(x.i)),old=c.findIndex(x=>x.kind==='verse'&&s.own.includes(x.i)),r=i=>()=>(i+.5)/c.length;
  const a=P.open(s,T,r(nw));A.equal(a.isNew,true);A.ok(s.own.includes(a.i));A.equal(s.own.length,17);A.equal(s.pk.pt,0);
  const b=P.open(s,T,r(old));A.equal(b.isNew,false);A.equal(b.point,1);A.equal(s.pk.pt,1);A.equal(s.own.length,17);A.equal(b.left,0);
});
test('重複的人物換 2 點，回傳的點數和實際加的一樣',()=>{const s=played(mk({n:1})),l=P.pool(s),i=l.findIndex(c=>c.kind==='hero'),r=P.open(s,T,()=>(i+.5)/l.length);A.deepEqual([r.kind,r.isNew,r.point,s.pk.pt],['hero',false,2,2])});
test('連續 6 包沒有新卡，第 7 包一定是新卡',()=>{
  const s=played(mk({x:7}));let i=0;for(;i<6;i++)A.equal(P.open(s,T,()=>P.pool(s).findIndex(c=>c.kind==='verse'&&s.own.includes(c.i))/P.pool(s).length+1e-9).isNew,false);
  A.equal(P.open(s,T,()=>0).isNew,true);A.equal(s.pk.dry,0);
});
test('全部收齊以後照樣能開，每包都換成點數',()=>{let sum=0;const s=played(mk({x:20}));s.own=K.CARDS.map((_,i)=>i);s.heroes=K.HEROES.map(h=>h.id);for(let i=0;i<20;i++){const r=P.open(s,T);A.equal(r.isNew,false);sum+=r.point}A.equal(s.pk.pt,sum);A.equal(s.pk.dry,0)});
test('旅程還沒遇到的人物不會先抽到',()=>{const s=mk();A.deepEqual(P.pool(s).filter(c=>c.kind==='hero').map(c=>c.id).sort(),['john','paul','peter'])});
test('學錦囊：點數夠才學得到，不能重複學，第一個自動帶上',()=>{
  const s=mk({pt:3});A.equal(P.learn(s,'manna'),true);A.deepEqual([s.pk.pt,s.pk.on],[0,'manna']);A.equal(P.learn(s,'watch'),false);s.pk.pt=9;A.equal(P.learn(s,'manna'),false);A.equal(P.learn(s,'沒有'),false);A.equal(P.learn(s,'watch'),true);A.equal(s.pk.on,'manna');
});
test('只能帶學會的錦囊，也可以不帶',()=>{const s=mk({ch:['watch'],on:'watch'});A.equal(P.equip(s,'rise'),false);A.equal(P.equip(s,null),true);A.equal(s.pk.on,null);A.equal(P.equip(s,'watch'),true)});
test('3 點換一節指定的、還沒有的經文',()=>{const s=mk({pt:4}),i=K.CARDS.findIndex((_,i)=>!s.own.includes(i));A.equal(P.trade(s,s.own[0]),false);A.equal(P.trade(s,i),true);A.equal(s.pk.pt,1);A.ok(s.own.includes(i));A.equal(P.trade(s,K.CARDS.findIndex((_,i)=>!s.own.includes(i))),false)});
test('錦囊只有旅程和自由對戰能帶，教學和每日挑戰不行，對手沒有',()=>{const s=mk({ch:['watch'],on:'watch'});for(const [k,w] of [['stage','watch'],['free','watch'],['day',null],['tut',null]])A.deepEqual(P.bring(s,{},k).ch,[w,null],k)});
