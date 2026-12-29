// 旅程、三盞小燈、組牌、教學、每日挑戰
const test=require('node:test'),A=require('node:assert/strict');
const{D,K,at}=require('./helpers.js'),G=require('../engine/game.js');
const end=(over,foe,outs=[0,0,0],goal=4)=>({over,goal,p:[{lamps:goal,heroes:outs.map(out=>({out}))},{lamps:foe,heroes:[]}]});

test('三盞小燈各自獨立：過關、對手少兩盞以上、沒有人物退場',()=>{
  A.deepEqual(G.goals(end(0,2)),[1,1,1]);A.deepEqual(G.goals(end(0,3)),[1,0,1]);A.deepEqual(G.goals(end(0,2,[0,1,0])),[1,1,0]);A.deepEqual(G.goals(end(0,3,[1,0,0])),[1,0,0]);
});
test('輸了一盞都不亮；先點亮 3 盞的關卡，對手要剩 1 盞以下',()=>{
  A.deepEqual(G.goals(end(1,4)),[0,0,0]);A.equal(G.goals(end(0,1,[0,0,0],3))[1],1);A.equal(G.goals(end(0,2,[0,0,0],3))[1],0);
});
test('★ 上限：自組最多 2 張，起始牌組照原樣不受限',()=>{
  const s=D.starter(3);A.ok(s.deck.filter(D.star).length>G.CAP);A.ok(G.legal(s));
  const i=s.deck.findIndex(i=>!D.star(i)),d={heroes:s.heroes,deck:s.deck.slice()};d.deck[i]=G.GIFT[0];A.equal(G.legal(d),false);
  A.equal(G.legal({heroes:s.heroes,deck:s.deck.slice(1)}),false);
});
test('自動配牌：每一關都配得出合法的牌，只用手上有的卡，也比起始牌組好打',()=>{
  let own=[...G.START.deck,...G.GIFT],hs=G.START.heroes.slice();
  G.STAGES.forEach((s,k)=>{const b=G.bestDeck(k,hs,own);A.ok(G.legal(b),`第 ${k+1} 關`);A.ok(b.deck.every(i=>own.includes(i)));A.ok(b.heroes.every(h=>hs.includes(h)));A.ok(b.r>=G.odds(G.START,k,300)-1e-9,`第 ${k+1} 關`);
    own=own.concat(s.get.slice(0,2).filter(i=>i!=null));if(!hs.includes(s.id))hs.push(s.id)});
});
test('自動配牌可以指定一定要上場的人物',()=>{A.ok(G.bestDeck(1,[...G.START.heroes,'abraham'],[...G.START.deck,...G.GIFT,...G.STAGES[0].get],'abraham').heroes.includes('abraham'))});

test('高手：收集到 36 節才換強的牌；一般對手不受收集影響',()=>{
  A.equal(G.RICH,36);
  G.STAGES.forEach((s,k)=>{A.deepEqual(G.foeDeck(k,1,35),G.foeDeck(k,1));A.deepEqual(G.foeDeck(k,1,36),G.foeDeck(k,1,48));A.deepEqual(G.foeDeck(k,0,48),G.foeDeck(k,0))});
  A.ok(G.STAGES.some((s,k)=>JSON.stringify(G.foeDeck(k,1,48))!==JSON.stringify(G.foeDeck(k,1))));
});

test('只有第 2 關的高手固定讓玩家先出，其他隨機',()=>{G.STAGES.forEach((s,k)=>{A.equal(G.first(k,1),k===1?0:undefined);A.equal(G.first(k),undefined)});const g=D.create(G.START,G.foeDeck(1,1),0,G.first(1,1),G.MODS.wait);A.equal(g.at,0)});
// 教學：發牌固定，走完四個帶著打的回合，不論玩家在允許範圍內怎麼選都接得下去
test('教學劇本：第一回合贏、第二回合一定輸、第三回合贏、第四回合有一樣大的牌可以接',()=>{
  const T=G.T0,win=(g,x)=>{const q=[];g.p[0].heroes.forEach((h,a)=>{if(!h.out)for(const v of g.p[0].hand){const r=D.clash(g,x.h,x.v,a,v);q.push(r)}});return q};
  for(let who=0;who<3;who++)for(let n=0;n<6;n++){
    const g=D.create(T.me,T.foe,0,0,{fix:1});A.equal(g.p[0].hand.length,6);
    let r=D.clash(g,0,G.FIRST,G.TUT[0].h,G.TUT[0].v);A.equal(r.win,0);D.settle(g,r);
    A.ok(win(g,G.TUT[1]).every(r=>r.win===1),'第二回合應該怎麼出都輸');A.ok(g.p[0].hand.includes(G.TOSS));
    r=D.clash(g,G.TUT[1].h,G.TUT[1].v,who,g.p[0].hand[n%g.p[0].hand.length]);D.settle(g,r);
    const val=v=>D.power(g,0,true,g.p[0].heroes[who],g.p[1].heroes[0],v,null).total,best=g.p[0].hand.slice().sort((a,b)=>val(b)-val(a))[0];
    A.ok(g.p[1].hand.includes(G.TUT[2].v));r=D.clash(g,who,best,G.TUT[2].h,G.TUT[2].v);A.equal(r.win,0,`第三回合 ${who}/${n}`);D.settle(g,r);
    A.ok(g.p[1].hand.includes(G.TUT[3].v));const q=win(g,G.TUT[3]);A.ok(q.some(r=>r.win===0),`第四回合 ${who}/${n}`);
  }
});
test('每日挑戰：同一天每次都一樣，雙方 24 節不重複，30 天都產得出來',()=>{
  A.deepEqual(G.daily('2027-01-03'),G.daily('2027-01-03'));
  for(let i=1;i<=30;i++){const d=G.daily(`2027-01-${String(i).padStart(2,'0')}`);A.equal(new Set([...d.me.deck,...d.foe.deck]).size,24);A.ok(d.rate>=.4&&d.rate<=.75,`${i} 日 ${d.rate}`);A.ok(G.MODS[d.mod])}
});
test('接經文：答案在選項裡，選項不重複，遮住的位置正確',()=>{
  K.CARDS.forEach((c,i)=>{for(const hard of [0,1]){const q=G.quiz(i,hard);A.ok(q.opt.includes(q.a));A.equal(new Set(q.opt).size,q.opt.length);A.equal(c.t.slice(q.pos,q.pos+q.a.length),q.a,c.ref)}});
});
