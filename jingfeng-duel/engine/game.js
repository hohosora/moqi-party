// 經鋒相對：旅程、每日挑戰、收集進度的資料與規則（畫面在 index.html，存檔在 save.js，卡包在 pack.js）
const Game=(()=>{
const D=typeof module!=='undefined'?require('./duel.js'):Duel,K=typeof module!=='undefined'?require('../data/cards.js'):{HEROES,CARDS};
const at=r=>{const i=K.CARDS.findIndex(c=>c.ref===r);if(i<0)throw Error(r);return i};
// 關卡規則：一句話講完
const MODS={
  none:{},wait:{n:'輸的人多抽一節',lose:1,say:'這一局每次輸的人，都多抽一節經文。'},up:{n:'一開始就是金色面',up:1,goal:3,say:'大家一開始就是金色面，輸一次就退場。先點亮 3 盞獲勝。'},open:{n:'看得見對手的手牌',open:1,say:'你看得見對手的手牌。'},
  power:{n:'力的數字加 1',light:3,say:'所有「力」的數字都加 1，卡上已經加好。'},rev:{n:'數字小的贏',rev:1,hand:2,say:'這一局倒過來，數字小的贏。兩邊起手都只有 2 節經文，先出招的人多 1 節。'},few:{n:'起手只有 3 節',hand:3,say:'兩邊起手都只有 3 節經文，先出招的人多 1 節。'},
  lead:{foeLamp:1,ab:1,say:'對手一開始就亮著一盞燈。'},hide:{hide:1,ab:1,say:'對手出招時數字會蓋住，只告訴你是大、中或小。'},
  gift:{ab:1,say:'得了新名的人物，開始有自己的能力。'},few2:{hand:3,ab:1,say:'兩邊起手都只有 3 節經文，先出招的人多 1 節。'},story:{ab:1,sig:1,say:'人物讀到自己故事裡的經文，數字加 1。'}};
// 新名的由來：不是每一位都是神賜新名，照實寫
const BY={abraham:'神替他改的名，因為要立他作多國的父。',sarah:'神替她改的名。',israel:'摔跤到天亮以後，得到的新名。',joshua:'摩西替他改的名。',gideon:'他拆毀巴力的壇以後，人們這樣稱呼他。',david:'這不是改名，是身分改變：牧童作了以色列的王。',
  esther:'同一個人的兩個名字，哈大沙就是以斯帖。',naomi:'她本名就是拿俄米。喪夫喪子以後，要人叫她瑪拉，意思是苦。翻面是從苦回到甜。',joseph:'這不是改名，是身分改變：奴僕作了埃及的宰相。',peter:'耶穌替他起的名。',paul:'聖經說「掃羅又名保羅」，兩個都是他的名字。',john:'「雷子」是耶穌起的名。「耶穌所愛的」那位門徒，傳統認為就是他。'};
const TURN={abraham:'得了新名',sarah:'得了新名',israel:'得了新名',joshua:'得了新名',gideon:'有了新的稱呼',david:'換了身分',esther:'也叫',naomi:'回到本名',joseph:'換了身分',peter:'得了新名',paul:'也叫',john:'也被稱為'};
// 十關，依照聖經的先後。foe 對手的人物，star 對手的 ★ 張數，get 得到的經文：前兩格過關、第三格第二盞燈、第四格第三盞燈（第一節是本命經文，null 是沒有）
const STAGES=[
  {id:'abraham',name:'離開本地',tale:'神叫亞伯蘭離開家鄉，他不知道往哪裡去，還是出發了。',ref:'創世記 12:1–4；希伯來書 11:8',mod:'none',foe:['abraham','sarah','israel'],get:['創世記 12:2','以弗所書 2:8','馬太福音 28:20','希伯來書 11:6']},
  {id:'sarah',name:'等到了',tale:'撒拉九十歲才生以撒，等了一輩子，終於笑了。',ref:'創世記 17:17；21:1–7',mod:'wait',foe:['sarah','abraham','esther'],get:['創世記 21:6','詩篇 37:4','馬太福音 11:28','羅馬書 15:13']},
  {id:'israel',name:'摔跤到天亮',tale:'雅各整夜摔跤，瘸了腿也不放手，得到新名以色列。',ref:'創世記 32:24–30',mod:'up',foe:['israel','sarah','joseph'],get:['創世記 28:15','箴言 27:17','羅馬書 8:28','約翰福音 11:25']},
  {id:'joseph',name:'解夢的人',tale:'約瑟被哥哥賣掉，坐過牢，後來替法老解夢，作了宰相。',ref:'創世記 37 章；39–41 章',mod:'open',foe:['joseph','israel','naomi'],get:['創世記 50:20','詩篇 23:4','以賽亞書 60:1','約翰福音 8:12']},
  {id:'joshua',name:'剛強壯膽',tale:'摩西死了，約書亞要帶全體百姓過約旦河。',ref:'約書亞記 1:1–9',mod:'gift',foe:['joshua','joseph','gideon'],get:['約書亞記 1:9',null,'申命記 31:6','詩篇 46:10']},
  {id:'gideon',name:'三百人',tale:'三萬二千人減到三百人，神用最少的人得勝。',ref:'士師記 7:2–7',mod:'rev',foe:['gideon','joshua','david'],get:['士師記 6:12',null,'腓立比書 4:7','詩篇 119:11']},
  {id:'naomi',name:'空空地回來',tale:'拿俄米失去丈夫和兒子，空空地回鄉，路得一路陪著她。',ref:'路得記 1 章',mod:'few2',foe:['naomi','david','joseph'],get:['路得記 4:14',null,'腓立比書 4:4','約翰福音 13:34']},
  {id:'david',name:'面對巨人',tale:'全軍都怕歌利亞，牧童大衛拿著機弦走出去。',ref:'撒母耳記上 17 章',mod:'lead',foe:['david','joshua','abraham'],get:['撒母耳記上 16:7',null,'西番雅書 3:17','約翰福音 14:6']},
  {id:'esther',name:'現今的機會',tale:'以斯帖隱藏身分進宮，最後冒死去見王，救了全族。',ref:'以斯帖記 2:10；4:13–16；8 章',mod:'hide',foe:['esther','naomi','israel'],get:['以斯帖記 4:14','羅馬書 5:8','約翰福音 3:16','約翰一書 4:16']},
  {id:'paul',name:'跑盡當跑的路',tale:'保羅晚年說：那美好的仗我已經打過了。',ref:'提摩太後書 4:7',mod:'story',foe:['paul','john','peter'],get:[]}
].map(s=>({...s,get:s.get.map(x=>x&&at(x))}));
// 各關對手的 ★ 張數，依模擬調整；X 是挑戰「高手」時的張數（兩格：平常、玩家收集多了以後），高手會推演整局，所以牌少一點。最後一關的電腦比前面聰明
const STAR=[1,1,1,2,1,2,1,1,2,1],STARX=[[1,2],[2,2],[2,2],[1,2],[2,2],[2,2],[2,2],[1,1],[1,2],[2,2]],LV=k=>k===9?1:0,CAP=2; // CAP 自己組的牌最多幾張 ★，跟印刷版規則一樣；對手也遵守
const START=D.starter(3);
// 教學後多送四節好背的短經文，信、望、愛、力各一節：都不是 ★，讓玩家一開始就湊得出 10 張普通經文、2 張 ★ 的牌組
const GIFT=['馬太福音 7:7','詩篇 119:105','箴言 17:17','腓立比書 4:13'].map(at);
// 自己組的牌要守 ★ 上限；四副起始牌組照原樣用不受限
const isStarter=d=>[0,1,2,3].some(t=>{const s=D.starter(t);return s.heroes.every(h=>d.heroes.includes(h))&&s.deck.every(i=>d.deck.includes(i))});
const legal=d=>d.heroes.length===3&&d.deck.length===12&&(d.deck.filter(D.star).length<=CAP||isStarter(d));
// 三盞小燈：過關、對手少兩盞以上、沒有人物退場。一局就能拿滿；打贏高手另外得皇冠
const GOAL=['過關','對手少兩盞以上','沒有人物退場'];
const goals=g=>g.over===0?[1,+(g.p[1].lamps<=g.goal-2),+g.p[0].heroes.every(x=>!x.out)]:[0,0,0];
const REWARD=[[0,1],[2],[3]]; // 每盞燈對應 get 的哪幾格
// 對手的牌：★ 張數，再跳過最適合他們的幾節普通經文（SKIP 越大越弱）
const SKIP=[6,4,6,8,2,0,4,12,10,2],SKIPX=[[4,3],[9,5],[5,3],[3,3],[6,4],[0,0],[4,2],[8,1],[8,4],[7,7]];
const weak=(h,st,sk)=>{let pool=K.CARDS.map((_,i)=>i);for(let n=sk;n>0;){const t=D.build(h,0,pool).slice(0,Math.min(12,n));pool=pool.filter(i=>!t.includes(i));n-=t.length}return D.build(h,st,pool)};
// 高手有兩副牌：玩家收集到 RICH 節以後換成強的那副，這樣剛過關和收齊以後去挑戰都有得打。n 是玩家有幾節經文
const RICH=36,foeDeck=(k,x,n=0)=>{const t=+(n>=RICH);return{heroes:STAGES[k].foe,deck:weak(STAGES[k].foe,x?STARX[k][t]:STAR[k],x?SKIPX[k][t]:SKIP[k])}};
// 誰先出招：undefined 是隨機。第 2 關的高手固定讓玩家先出，因為「輸的人多抽一節」讓後出的人占太多便宜
const first=(k,x)=>x&&k===1?0:undefined;
// 自動配牌：先挑出看起來最好的幾副（也包括還沒拆的起始牌組），再對這一關的對手各試打幾十局，選贏最多的
const play=(me,foe,n,mod,lv=0)=>{let w=0;for(let i=0;i<n;i++){const g=D.create(me,foe,0,i&1,mod);while(g.over<0){const s=g.at,a=D.attack(g,lv),b=D.defend(g,a.a,a.v,lv);D.settle(g,D.clash(g,a.a,a.v,b.d,b.w))}w+=g.over===0}return w/n};
const odds=(d,k,n=300)=>{D.seed(7);const r=play(d,foeDeck(k),n,MODS[STAGES[k].mod]);D.seed();return r};
function bestDeck(k,hs,own,must){
  const L=[];for(const x of hs)for(const y of hs)for(const z of hs)if(x<y&&y<z){const t=[x,y,z];if(must&&!t.includes(must))continue;const l=t.map(h=>D.H[h].l);if(new Set(l.map(q=>q[0])).size<3&&hs.length>3)continue;const d=D.build(t,CAP,own);if(d.length<12)continue;
    L.push({heroes:t,deck:d,sc:l.reduce((n,q)=>n+d.map(i=>K.CARDS[i].p[q[0]]).sort((a,b)=>b-a).slice(0,4).reduce((a,b)=>a+b)+.3*Math.max(...d.map(i=>K.CARDS[i].p[q[1]])),0)})}
  const c=L.sort((a,b)=>b.sc-a.sc).slice(0,8);
  for(const d of c)d.r=odds(d,k,60);const f=c.sort((a,b)=>b.r-a.r).slice(0,3);
  for(const t of [0,1,2,3]){const q=D.starter(t);if(q.heroes.every(h=>hs.includes(h))&&q.deck.every(i=>own.includes(i))&&(!must||q.heroes.includes(must)))f.push(q)} // 起始牌組一定進決選，自動配牌才不會配出比它差的
  for(const d of f)d.r=odds(d,k,300);
  const b=f.sort((a,b)=>b.r-a.r)[0];return b?{heroes:b.heroes,deck:b.deck,r:b.r}:null}
// 每日挑戰：日期決定牌局。先讓電腦試打，雙方勝率接近的才採用
const hash=t=>{let h=2166136261;for(const c of t)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const DM=['none','wait','open','rev','power','few','up'];
const dayMod=day=>DM[hash(day)%DM.length];
function daily(day){
  for(let n=0;;n++){
    D.seed(hash(day+'#'+n));const pick=()=>{const h=D.shuffle(K.HEROES.slice()),r=[];for(const x of h)if(r.length<3&&!r.some(y=>y.l[0]===x.l[0]))r.push(x);return r.map(x=>x.id)};
    const c=D.shuffle(K.CARDS.map((_,i)=>i)),me={heroes:pick(),deck:c.slice(0,12)},foe={heroes:pick(),deck:c.slice(12,24)},mod=dayMod(day),first=n&1;let w=0;
    for(let i=0;i<60;i++){const g=D.create(me,foe,0,first,MODS[mod]);while(g.over<0){const a=D.attack(g,0),b=D.defend(g,a.a,a.v,0);D.settle(g,D.clash(g,a.a,a.v,b.d,b.w))}w+=g.over===0}
    D.seed();if((w>=27&&w<=42)||n>40)return{me,foe,mod,first,seed:hash(day+'!'+n),rate:w/60};
  }
}
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const week=d=>[0,1,2,3,4,5,6].map(i=>ymd(new Date(d.getFullYear(),d.getMonth(),d.getDate()-d.getDay()+i))); // 週日到週六
// 接經文：遮住一句，從三個裡面選
const parts=t=>t.match(/[\u4e00-\u9fff‧·─－]+/g)||[];
const SAID=/說$/; // 「耶穌說」這種只是開頭，不拿來考
const alike=(x,a)=>[...new Set(x)].filter(c=>a.includes(c)).length/Math.max(x.length,a.length);
function quiz(i,hard){ // hard：已經是銀卡或金卡，只給前文、四選一
  const t=K.CARDS[i].t,p=parts(t);let ok=p.map((x,k)=>k).filter(k=>p[k].length>=3&&p[k].length<=11&&!SAID.test(p[k]));if(hard&&ok.some(k=>k>0))ok=ok.filter(k=>k>0);else hard=0;
  const k=ok.length?ok[Math.floor(Math.random()*ok.length)]:0,a=p[k],all=[...new Set(K.CARDS.filter((c,j)=>j!==i&&c.t!==t).flatMap(c=>parts(c.t)))].filter(x=>x!==a&&x.length>=3&&!SAID.test(x)&&!t.includes(x)&&!x.includes(a)).sort(()=>Math.random()-.5).sort((x,y)=>Math.abs(x.length-a.length)-Math.abs(y.length-a.length)),near=all.slice(0,40).sort((x,y)=>alike(y,a)-alike(x,a)).slice(0,6).sort(()=>Math.random()-.5);
  let pos=0;for(let n=0;n<=k;n++)pos=t.indexOf(p[n],n?pos+p[n-1].length:0);
  return{i,a,hard,pos,opt:[a,...(hard?near.slice(0,3):[near[0],all.find(x=>x!==near[0])])].sort(()=>Math.random()-.5)};
}
// 帶著打的第一局：牌序固定，前四回合照劇本。你先出招，所以起手 6 節
const T0={me:{heroes:['peter','paul','john'],deck:['希伯來書 11:6','西番雅書 3:17','約翰一書 4:16','詩篇 37:4','馬太福音 28:20','詩篇 23:6','約翰福音 3:16','約翰一書 4:7','哥林多前書 15:10','約翰福音 13:34','申命記 31:6','以弗所書 2:8'].map(at)},
  foe:{heroes:['joshua','gideon','david'],deck:['詩篇 119:105','約翰福音 14:27','約書亞記 1:9','以賽亞書 41:10','詩篇 23:4','傳道書 4:12','馬太福音 11:28','詩篇 119:11','羅馬書 8:28','路得記 4:14','箴言 27:17','創世記 21:6'].map(at)}};
// 五回合：比大小 → 贏不了就聰明地輸 → 用新的光贏回來 → 一樣大就接得住 → 自己收尾。f 是對手照劇本出的人物和經文
const TUT=[{f:[1,'詩篇 119:105']},{f:[0,'約書亞記 1:9']},{f:[2,'約翰福音 14:27']},{f:[1,'傳道書 4:12']}].map(t=>({h:t.f[0],v:at(t.f[1])})),FIRST=at('希伯來書 11:6'),TOSS=at('詩篇 37:4');
return{RICH,first,GOAL,REWARD,goals,BY,TURN,dayMod,T0,TUT,FIRST,TOSS,CAP,MODS,STAGES,LV,STAR,STARX,START,GIFT,isStarter,legal,weak,foeDeck,play,odds,bestDeck,daily,ymd,week,quiz};
})();
if(typeof module!=='undefined')module.exports=Game;
