// 資料：卡片數量、編號、獎勵與關卡設定不能互相矛盾
const test=require('node:test'),A=require('node:assert/strict');
const K=require('../data/cards.js'),D=require('../engine/duel.js'),G=require('../engine/game.js');
const at=r=>K.CARDS.findIndex(c=>c.ref===r);

test('12 位人物、48 節經文，id 與出處都不重複',()=>{
  A.equal(K.HEROES.length,12);A.equal(K.CARDS.length,48);
  A.equal(new Set(K.HEROES.map(h=>h.id)).size,12);A.equal(new Set(K.CARDS.map(c=>c.ref)).size,48);
});
test('每節經文有四個 0 到 9 的整數',()=>{
  for(const c of K.CARDS){A.equal(c.p.length,4,c.ref);for(const n of c.p)A.ok(Number.isInteger(n)&&n>=0&&n<=9,c.ref)}
});
test('每位人物有兩種不同的光，剛好一節本命經文',()=>{
  for(const h of K.HEROES){A.notEqual(h.l[0],h.l[1],h.id);A.equal(K.CARDS.filter(c=>c.sig===h.id).length,1,h.id)}
});
test('四副起始牌組各 3 位人物、12 節經文，合起來不重複',()=>{
  const all=[0,1,2,3].flatMap(t=>{const s=D.starter(t);A.equal(s.heroes.length,3);A.equal(s.deck.length,12);A.ok(G.legal(s));return s.deck});
  A.equal(new Set(all).size,48);
});
test('傳道書 4:12 在門徒隊、腓立比書 4:4 在應許隊',()=>{
  A.equal(K.CARDS[at('傳道書 4:12')].d,3);A.equal(K.CARDS[at('腓立比書 4:4')].d,0);
});
test('起始、教學贈送、十關獎勵加起來剛好 48 節，沒有重複',()=>{
  const all=[...G.START.deck,...G.GIFT,...G.STAGES.flatMap(s=>s.get)].filter(i=>i!=null);
  A.equal(all.length,48);A.equal(new Set(all).size,48);
});
test('十關走完，12 位人物都會加入',()=>{
  A.equal(new Set([...G.START.heroes,...G.STAGES.map(s=>s.id)]).size,12);
});
test('每一關的對手（一般和高手）都是合法牌組，規則也都存在',()=>{
  G.STAGES.forEach((s,k)=>{A.ok(G.MODS[s.mod],s.name);for(const [x,n] of [[0,0],[1,0],[1,48]]){const d=G.foeDeck(k,x,n);A.equal(new Set(d.deck).size,12,`第 ${k+1} 關`);A.ok(d.deck.filter(D.star).length<=G.CAP,`第 ${k+1} 關`)}});
});

test('人物時刻：12 位各三段，字數手機放得下，文字和 MOMENTS.md 一致',()=>{
  const M=require('../data/moments.js'),K=require('../data/cards.js'),A=require('node:assert/strict'),md=require('node:fs').readFileSync(__dirname+'/../MOMENTS.md','utf8');
  A.deepEqual(Object.keys(M).sort(),K.HEROES.map(h=>h.id).sort());
  for(const h of K.HEROES){A.equal(M[h.id].length,3);for(const m of M[h.id]){A.ok(m.t.length<=42&&m.ref);A.ok(md.includes(`${m.t}（${m.ref}）`),m.t)}A.ok(K.CARDS.some(c=>c.sig===h.id));A.ok(md.includes(`${h.a} → ${h.b}`))}
});
