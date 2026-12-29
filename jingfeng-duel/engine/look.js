// 經鋒相對：外觀。只換樣子，不影響勝負；S.look 是 {own 換到的, on 每一類用哪一個}
const Look=(()=>{
const SLOT={frame:'卡片邊框',base:'人物底座',turn:'翻面特效'};
const LOOKS={
  olive:{slot:'frame',n:'橄欖枝',cost:3,ref:'創世記 8:11'},lamp:{slot:'frame',n:'燈火',cost:4,ref:'詩篇 119:105'},
  scroll:{slot:'frame',n:'書卷',cost:4,ref:'詩篇 40:7'},stars:{slot:'frame',n:'眾星',cost:5,ref:'創世記 15:5'},
  water:{slot:'base',n:'活水',cost:3,ref:'約翰福音 7:38'},rock:{slot:'base',n:'磐石',cost:4,ref:'馬太福音 7:24'},
  harvest:{slot:'base',n:'莊稼',cost:4,ref:'約翰福音 4:35'},bush:{slot:'base',n:'荊棘火焰',cost:6,ref:'出埃及記 3:2'},
  dawn:{slot:'turn',n:'清晨的日光',cost:4,ref:'路加福音 1:78'},rainbow:{slot:'turn',n:'虹',cost:5,ref:'創世記 9:13'},wind:{slot:'turn',n:'大風',cost:6,ref:'使徒行傳 2:2'}};
const has=id=>typeof id==='string'&&Object.hasOwn(LOOKS,id);
const fresh=()=>({own:[],on:{frame:null,base:null,turn:null}});
const buy=(S,id)=>{if(!has(id)||S.look.own.includes(id)||S.pk.pt<LOOKS[id].cost)return false;S.pk.pt-=LOOKS[id].cost;S.look.own.push(id);S.look.on[LOOKS[id].slot]=id;return true}; // 換到就直接用上
const wear=(S,slot,id)=>{if(!Object.hasOwn(SLOT,slot)||(id!=null&&!(S.look.own.includes(id)&&LOOKS[id].slot===slot)))return false;S.look.on[slot]=id??null;return true}; // id 給 null 就換回原本的
const load=o=>{const f=fresh();if(!o||typeof o!=='object')return f;f.own=[...new Set(Array.isArray(o.own)?o.own:[])].filter(has);for(const s in f.on){const id=o.on&&o.on[s];if(f.own.includes(id)&&LOOKS[id].slot===s)f.on[s]=id}return f};
return{SLOT,LOOKS,fresh,buy,wear,load};
})();
if(typeof module!=='undefined')module.exports=Look;
