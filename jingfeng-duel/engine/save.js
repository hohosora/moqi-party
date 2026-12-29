// 經鋒相對：存檔。存出處和人物 id，不存編號，所以加新卡或調整順序都不會弄亂舊進度
const Save=(()=>{
const node=typeof module!=='undefined',D=node?require('./duel.js'):Duel,G=node?require('./game.js'):Game,P=node?require('./pack.js'):Pack,M=node?require('./memo.js'):Memo,L=node?require('./look.js'):Look,C=D.C,H=D.H;
const KEY='jf3',VER=2; // 沿用原本的 localStorage 名稱；v 沒寫的是第一版規則的存檔
const ix=r=>C.findIndex(c=>c.ref===r),rf=i=>C[i].ref;
const fresh=()=>({v:VER,seen:0,own:[...G.START.deck,...G.GIFT],heroes:G.START.heroes.slice(),deck:{heroes:G.START.heroes.slice(),deck:G.START.deck.slice()},goals:{},crown:{},silver:[],gold:[],days:{},full:[],plays:0,wins:0,snd:1,isNew:0,plain:0,tip:0,pk:P.fresh(),mem:M.fresh(),look:L.fresh()});
const pack=S=>({...S,v:VER,own:S.own.map(rf),silver:S.silver.map(rf),gold:S.gold.map(rf),deck:{heroes:S.deck.heroes,deck:S.deck.deck.map(rf),mine:S.deck.mine||0}});
// 第一版的門徒起始牌組（腓立比書 4:4 後來換成傳道書 4:12）。還在用的人直接換成新的，不當成自己組的牌
const OLD_START=['約翰一書 4:7','哥林多前書 15:10','詩篇 23:6','詩篇 28:7','馬太福音 5:16','哥林多前書 13:13','哥林多後書 12:10','腓立比書 4:4','馬太福音 16:16','詩篇 16:11','以賽亞書 41:10','約翰福音 14:27'];
// 任何一格壞掉，只還原那一格，不讓整個遊戲打不開
const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),arr=x=>Array.isArray(x)?x:[],int=(x,max=1e6)=>Number.isInteger(x)&&x>=0?Math.min(x,max):0;
function unpack(o){
  const f=fresh();if(!obj(o))return f;
  const m=a=>[...new Set(arr(a).map(ix).filter(i=>i>=0))],old=!(o.v>=2),s={...f,...o,v:VER,own:m(o.own),silver:m(o.silver),gold:m(o.gold)};
  s.heroes=[...new Set(arr(o.heroes))].filter(h=>Object.hasOwn(H,h));
  if(s.own.length<12||s.heroes.length<3)return{...f,seen:s.seen?1:0};
  s.own=[...new Set([...s.own,...G.START.deck,...G.GIFT])];
  s.goals=Object.fromEntries(Object.entries(obj(o.goals)?o.goals:{}).filter(([k,q])=>G.STAGES[k]&&Array.isArray(q)).map(([k,q])=>[k,[0,1,2].map(i=>+!!q[i])]));
  s.crown=Object.fromEntries(Object.entries(obj(o.crown)?o.crown:{}).filter(([k,x])=>G.STAGES[k]&&x).map(([k])=>[k,1]));
  s.days=Object.fromEntries(Object.entries(obj(o.days)?o.days:{}).filter(([,x])=>obj(x)));s.full=arr(o.full);for(const k of ['plays','wins'])s[k]=int(o[k]);if(s.plays)s.seen=1; // 沒玩教學、直接開打的舊進度也算玩過
  
  const k0=obj(o.pk)?o.pk:{};s.pk={...f.pk,...k0,n:int(k0.n,P.MAX),got:obj(k0.got)?{...k0.got}:{},ch:[...new Set(arr(k0.ch))].filter(c=>Object.hasOwn(D.CHARMS,c))};for(const k of ['x','dry','pt'])s.pk[k]=int(k0[k]);if(!s.pk.ch.includes(s.pk.on))s.pk.on=null;
  if(typeof s.pk.bd!=='string')s.pk.bd='';s.mem=M.load(o.mem,s.gold);s.look=L.load(o.look);
  const d=obj(o.deck)?o.deck:{},refs=arr(d.deck);
  s.deck={heroes:[...new Set(arr(d.heroes))].filter(h=>s.heroes.includes(h)),deck:m(refs).filter(i=>s.own.includes(i)),mine:d.mine?1:0};
  if(old){ // 第一版：第三盞燈是「打贏高手」。燈保留，另外補一頂皇冠
    for(const k in s.goals)if(s.goals[k][2])s.crown[k]=1;
    if(refs.length===12&&OLD_START.every(r=>refs.includes(r))&&G.START.heroes.every(h=>s.deck.heroes.includes(h)))s.deck={heroes:G.START.heroes.slice(),deck:G.START.deck.slice(),mine:0};
    s.news=1} // 畫面看到 news 就說明一次規則改了，說完設回 0
  if(!G.legal(s.deck)){const h=s.deck.heroes,b=h.length===3?D.build(h,G.CAP,s.own):[];s.deck=b.length===12?{heroes:h,deck:b}:{heroes:G.START.heroes.slice(),deck:G.START.deck.slice()};s.capd=1}
  return s;
}
// 備份碼：換手機時把進度帶走。開頭 JF2. 是版本，最後六碼用來檢查有沒有複製完整
const enc=t=>btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const dec=t=>new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)));
const sum=t=>{let h=2166136261;for(let i=0;i<t.length;i++)h=Math.imul(h^t.charCodeAt(i),16777619);return(h>>>0).toString(36).padStart(7,'0').slice(-6)};
const toCode=S=>{const b=enc(JSON.stringify(pack(S)));return'JF2.'+b+'.'+sum(b)};
const fromCode=t=>{const x=/^JF2\.([\w-]+)\.([0-9a-z]{6})$/.exec(String(t).replace(/\s+/g,''));if(!x||sum(x[1])!==x[2])return null;try{return unpack(JSON.parse(dec(x[1])))}catch{return null}};
return{KEY,VER,ix,rf,fresh,pack,unpack,toCode,fromCode};
})();
if(typeof module!=='undefined')module.exports=Save;
