// 存檔：舊進度要能繼續用，壞資料不能讓遊戲打不開
const test=require('node:test'),A=require('node:assert/strict');
const{D,K,at}=require('./helpers.js'),G=require('../engine/game.js'),Save=require('../engine/save.js');
const ref=i=>K.CARDS[i].ref;
// 第一版的門徒起始牌組，裡面是腓立比書 4:4，不是傳道書 4:12
const V1_START=['約翰一書 4:7','哥林多前書 15:10','詩篇 23:6','詩篇 28:7','馬太福音 5:16','哥林多前書 13:13','哥林多後書 12:10','腓立比書 4:4','馬太福音 16:16','詩篇 16:11','以賽亞書 41:10','約翰福音 14:27'];
// 第一版網頁實際寫進瀏覽器的格式：沒有 v、crown、pk
const v1=(o={})=>({seen:1,own:[...V1_START,...G.GIFT.map(ref),'創世記 12:2','以弗所書 2:8','馬太福音 28:20'],heroes:['peter','paul','john','abraham'],deck:{heroes:['peter','paul','john'],deck:V1_START.slice(),mine:0},goals:{0:[1,1,1],1:[1,0,0]},silver:['詩篇 23:6'],gold:['約翰一書 4:7'],days:{'2026-12-27':{r:'4 比 2',a:4,b:2,w:true,m:'none',l:[0,1,0]}},full:['2026-12-20'],plays:9,wins:6,snd:0,isNew:0,plain:1,...o});
const load=o=>Save.unpack(JSON.parse(JSON.stringify(o)));

test('第一版存檔：燈、卡、銀卡金卡、每日戰績和設定都保留',()=>{
  const s=load(v1());A.equal(s.v,2);A.deepEqual(s.goals,{0:[1,1,1],1:[1,0,0]});
  for(const r of v1().own)A.ok(s.own.includes(at(r)),r);A.deepEqual(s.heroes,v1().heroes);
  A.deepEqual(s.silver.map(ref),['詩篇 23:6']);A.deepEqual(s.gold.map(ref),['約翰一書 4:7']);A.equal(s.days['2026-12-27'].r,'4 比 2');A.deepEqual(s.full,['2026-12-20']);
  A.deepEqual([s.plays,s.wins,s.snd,s.plain],[9,6,0,1]);
});
test('第一版的第三盞燈（打贏高手）保留，另外補一頂皇冠，並說明一次規則更新',()=>{
  const s=load(v1());A.deepEqual(s.crown,{0:1});A.equal(s.goals[0][2],1);A.equal(s.news,1);
});
test('第一版的門徒起始牌組直接換成新的，不說它不合規則',()=>{
  const s=load(v1());A.deepEqual(s.deck.deck.slice().sort(),G.START.deck.slice().sort());A.ok(G.isStarter(s.deck));A.ok(!s.capd);A.ok(s.own.includes(at('傳道書 4:12')));
});
test('自己組的牌合規則就原封不動',()=>{
  const own=[...G.START.deck,...G.GIFT],d=D.build(['peter','paul','john'],G.CAP,own).map(ref),s=load(v1({own:own.map(ref),deck:{heroes:['peter','paul','john'],deck:d,mine:1}}));
  A.deepEqual(s.deck,{heroes:['peter','paul','john'],deck:d.map(at),mine:1});
});
test('自組牌 ★ 超過 2 張：同樣的人物重新配經文，不會少卡，並標示要說明',()=>{
  const h=['peter','abraham','john'],own=[...G.START.deck,...G.GIFT,...G.STAGES.slice(0,3).flatMap(s=>s.get)],s=load(v1({own:own.map(ref),heroes:['peter','paul','john','abraham'],deck:{heroes:h,deck:D.build(h,6,own).map(ref)}}));
  A.deepEqual(s.deck.heroes,h);A.ok(G.legal(s.deck));A.equal(s.capd,1);for(const i of own)A.ok(s.own.includes(i));
});
test('第二版存檔存進去再讀出來完全一樣，不會再說明一次',()=>{
  const s=load(v1());s.news=0;s.pk={...s.pk,d:'2026-12-28',n:2,x:1,pt:3,ch:['renew'],on:'renew',got:{'詩篇 23:6':2}};
  const t=load(Save.pack(s));A.deepEqual(t,s);A.equal(t.news,0);
});
test('壞資料：回到能玩的狀態，不會丟出錯誤',()=>{
  for(const o of [null,3,'x',[],{},{own:['亂寫'],heroes:['x'],seen:1},{own:{},heroes:7}]){const s=load(o);A.ok(G.legal(s.deck));A.equal(s.own.length,16);A.equal(s.heroes.length,3)}
  A.equal(load({own:['亂寫'],seen:1}).seen,1);
});
test('只壞一格就只還原那一格，其他進度保留',()=>{
  const bad=[{goals:{0:null,1:[1,0,0],99:[1,1,1]}},{goals:'x'},{crown:3},{pk:'x'},{pk:{n:'9',pt:-4,ch:'watch',on:'rise',got:null}},{deck:null},{deck:{heroes:'peter',deck:{}}},{days:null},{days:{'2026-12-27':null}},{full:3},{silver:{},gold:0},{heroes:['peter','paul','john','abraham','constructor']}];
  for(const b of bad){const s=load({...v1(),v:2,...b});A.ok(G.legal(s.deck),JSON.stringify(b));A.ok(s.own.includes(at('創世記 12:2')),JSON.stringify(b));A.equal(s.heroes.length,4);A.ok(Array.isArray(s.full)&&typeof s.days==='object'&&s.days);A.ok(s.pk.pt>=0&&s.pk.n>=0&&Array.isArray(s.pk.ch));A.equal(s.pk.on,null);load(Save.pack(s))}
  A.deepEqual(load({...v1(),v:2,...bad[0]}).goals,{1:[1,0,0]});
});
test('沒玩教學但打過一局的存檔，也算玩過；完全沒玩過的不算',()=>{A.equal(load(v1({seen:0,plays:1})).seen,1);A.equal(load(v1({seen:0,plays:0})).seen,0)});
test('備份碼：帶得走全部進度，貼上時多了空白或換行也沒關係',()=>{
  const s=load(v1());s.pk.pt=5;const c=Save.toCode(s);A.match(c,/^JF2\.[\w-]+\.[0-9a-z]{6}$/);A.deepEqual(Save.fromCode(c),s);A.deepEqual(Save.fromCode(` ${c.slice(0,40)}\n${c.slice(40)} `),s);
});
test('備份碼少一段、改一個字、亂貼都回傳 null',()=>{
  const c=Save.toCode(load(v1()));for(const x of [c.slice(0,-3),c.slice(0,50)+(c[50]==='A'?'B':'A')+c.slice(51),c.slice(0,60)+c.slice(61),'','JF2..000000','hello',null])A.equal(Save.fromCode(x),null);
});
