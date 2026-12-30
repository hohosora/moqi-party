// 外觀只產生展示用的圖形，卡牌、人物和對戰物件都不帶外觀欄位。
function lookInterface({state,packs,paint,realm,suit,ui,verseImage,nums,newLabel}) {
  const {LOOKS,SLOT}=Look;
  const ids=slot=>Object.keys(LOOKS).filter(id=>LOOKS[id].slot===slot);
  const active=()=>state().look.on;
  const art=(id,view,body)=>`<svg aria-hidden="true" class="motif" data-art="${id}" viewBox="${view}" fill="none"
    stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const star=(x,y,r)=>`<path transform="translate(${x} ${y}) scale(${r})" d="M0 -1 .19 -.22 1 0 .19 .22 0 1 -.19 .22 -1 0 -.19 -.22Z" stroke="none" fill="currentColor"/>`;
  // 邊角的小圖也用在選單上，中心留空，選取時保留原本的亮綠色外框。
  const signs={
    olive:'M5 28Q19 21 26 5M11 24Q5 19 8 13Q14 16 11 24M16 20Q24 15 29 19Q23 24 16 20M18 15Q13 11 16 5Q22 9 18 15M23 10Q22 4 29 3Q30 8 23 10',
    lamp:'M16 3Q18 10 13 14Q12 11 9 10Q5 20 16 21Q29 21 16 3ZM3 21H29L23 26H10ZM11 29H22M4 9L2 7M24 9L27 6',
    scroll:'M6 10H2V7Q2 4 6 4H24Q27 4 27 8V22M10 28H26Q30 28 30 24V22H13Q14 29 9 28Q6 28 6 25V5M11 11H22M11 16H18',
    stars:'M13 3L15 12L24 15L15 17L13 27L10 17L2 15L10 12ZM25 3V11M21 7H29M24 20V28M20 24H28',
    water:'M16 2C13 9 6 14 6 19A10 10 0 0 0 26 19C26 14 19 9 16 2ZM10 20Q11 24 16 25',
    rock:'M2 21L7 10L19 4L26 10L30 23L17 28ZM7 10L14 14L19 4M14 14L17 28L23 15L26 10M23 15L14 14',
    harvest:'M5 29L26 6M20 12Q18 5 29 3Q29 13 20 12M14 17Q7 11 12 5Q17 10 14 17M16 19Q24 14 28 19Q23 25 16 19M9 24Q2 21 5 14Q11 16 9 24M10 25Q16 21 21 27Q14 30 10 25',
    bush:'M16 2Q19 10 12 15L7 9Q-1 29 16 29Q31 29 27 12L23 17Q24 8 16 2ZM16 29L16 16M16 25L11 20M16 27L23 21',
    dawn:'M2 23H30M6 27H26M8 21A8 8 0 0 1 24 21M16 3V9M4 8L8 12M28 8L24 12',
    rainbow:'M2 25A14 19 0 0 1 30 25M6 25A10 15 0 0 1 26 25M10 25A6 11 0 0 1 22 25',
    wind:'M3 11H18A4 4 0 1 0 14 7M5 16H26A4 4 0 1 0 23 10M3 21H19A4 4 0 1 1 15 25'
  };
  const icon=id=>art(id,'0 0 32 32',`<path stroke-width="1.9" d="${signs[id]}"/>`);
  function trim(id=active().frame) {
    return id?`<span class="card-trim" data-frame="${id}" aria-hidden="true">${icon(id)}${icon(id)}</span>`:'';
  }
  function base(id) {
    if(!id)return '';
    let shape='';
    if(id==='water')shape=repeat(5,i=>`<ellipse cy="${62-i*3}" rx="${156-i*26}" ry="${29-i*4}" stroke-width="${i%2?3:1}" opacity="${.9-i*.12}"/>`)+
      '<path d="M-148 49Q-107 5 -68 35Q-111 15 -133 51M118 42Q142 5 163 17Q141 19 145 54" fill="currentColor"/>';
    if(id==='rock')shape='<path fill="#322754" stroke-width="2" d="M-147 46 -91 34 0 31 91 34 147 46 121 77 37 93 -52 87 -124 72Z"/><path fill="#9378d3" d="M-147 46 -91 34 0 31 91 34 147 46 72 63 -70 61Z"/><path d="M-147 46 -74 60 -122 73 -92 35M-74 60 -52 87 0 62 38 92 72 63 121 77 91 34"/>';
    if(id==='harvest')shape=repeat(2,k=>`<g transform="scale(${k?-1:1},1)"><path d="M22 87Q142 87 155 10" stroke-width="3"/>${repeat(7,i=>`<path transform="translate(${65+18*i-0.7*i*i} ${83-i*i*1.44}) rotate(${-i*10})" d="M0 0Q-17 -4 -15 -18Q-1 -17 0 0Q6 14 19 10Q16 0 0 0" fill="currentColor"/>`)}</g>`);
    if(id==='bush')shape=repeat(2,k=>`<g transform="scale(${k?-1:1},1)"><path stroke-width="3" d="M6 85 81 72 109 48 131 52 158 21M80 72 132 69 159 46M132 52 125 31"/>${repeat(6,i=>`<path transform="translate(${52+18*i} ${79-i*i*1.12}) scale(${1+i%3*.44})" fill="${i%2?'#ff6c30':'#ffbb45'}" d="M0 0Q-10 -6 -5 -17L-1 -12Q5 -16 2 -26Q17 -8 0 0"/>`)}</g>`);
    return `<span data-base="${id}">${art(id,'-170 0 340 108','<ellipse cy="56" rx="146" ry="26" stroke-width="2"/>'+shape)}</span>`;
  }
  function effect(id) {
    if(!id)return '';
    let shape='';
    if(id==='dawn')shape=`<circle r="98" fill="#ffe0a1" opacity=".48"/><circle r="105" stroke-width="3"/>${repeat(34,i=>`<path transform="rotate(${i*360/34})" d="M0 117L0 ${185+i%4*42}" stroke-width="${i%2?1:4}"/>`)}`;
    if(id==='rainbow')shape=['#ff716c','#ffac55','#fff491','#96fcbf','#70deff','#8584ff','#e7a3ff'].map((c,i)=>`<circle r="${177+i*10}" stroke="${c}" stroke-width="7" stroke-dasharray="630 120 180 72" transform="rotate(${i*5+92})"/>`).join('');
    if(id==='wind')shape=repeat(9,i=>`<path transform="rotate(-24) translate(0 ${(i-4)*31})" d="M-300 24 Q-227 -40 2 0T315 -36" stroke-width="${i%3+1}" stroke-dasharray="${190+i*7} 55" />`);
    return `<span data-turn="${id}" aria-hidden="true">${art(id,'-265 -265 530 530',shape+repeat(11,i=>star(Math.cos(i*4)*202,Math.sin(i*4)*202,4+i%4*2)))}</span>`;
  }
  const albumLink=()=>`<button data-go="looks" class="look-link">${icon(active().frame||'stars')}<strong>外觀${newLabel('looks')}</strong>${ui('arrow')}</button>`;
  let slot='frame',choice=null;
  function preview(id) {
    const s=state(),item=LOOKS[id],frame=slot==='frame',x={id:'joseph',up:1};
    const i=Save.ix('詩篇 119:105'),c=Duel.C[i],owned=s.look.own.includes(id),wearing=active()[slot]===id;
    const image=frame?`<article class="sample-card">${verseImage(i)}<b>${c.ref}</b><p>${c.t}</p>${nums(c.p)}${trim(id)}</article>`:
      `<div class="display">${slot==='turn'?effect(id):''}${suit(x,'',false,slot==='base'?id:active().base)}</div>`;
    return `<section class="look-preview">${realm(x)}<div class="preview-art">${image}</div>
      <div class="look-info"><div><h2>${item.n}</h2><span>${item.ref}</span></div>
      ${owned?`<button class="btn ${wearing?'o':''}" data-do="wearLook">${wearing?'換回原本':'使用'}</button>`:
        `<button class="btn" data-do="buyLook" ${s.pk.pt<item.cost?'disabled':''}>${item.cost} 點兌換</button>`}
      </div></section>`;
  }
  function looks() {
    const group=ids(slot);
    if(!group.includes(choice))choice=active()[slot]||group[0];
    return `<div class="w looks skills">
      <div class="skill-top"><button data-go="album">‹ 回圖鑑</button>${packs.points()}</div>
      <h1>外觀</h1><p>先選一款預覽。兌換後只改變你的卡，不影響勝負。</p>
      <div class="look-tabs">${Object.entries(SLOT).map(([key,n])=>`<button data-do="lookTab" data-slot="${key}" aria-pressed="${key===slot}">${n}</button>`).join('')}</div>
      <div class="look-grid">${preview(choice)}
      <div class="look-list">${group.map(id=>{
        const item=LOOKS[id],mine=state().look.own.includes(id);
        return `<button data-do="previewLook" data-look="${id}" aria-pressed="${id===choice}">
          ${icon(id)}<span><b>${item.n}</b><small>${item.ref}</small></span>
          <strong>${active()[slot]===id?'使用中':mine?'已擁有':`${item.cost} 點`}</strong></button>`;
      }).join('')}<p role="status">${state().look.own.includes(choice)||state().pk.pt>=LOOKS[choice].cost?'':'目前技能點不足。'}</p></div></div></div>`;
  }
  function redraw(selector,message='') {
    paint();
    document.querySelector(selector)?.focus({preventScroll:true});
    const preview=document.querySelector('.look-preview');
    if(preview.getBoundingClientRect().top<0)preview.scrollIntoView({block:'nearest'});
    if(message)document.querySelector('.look-list [role=status]').textContent=message;
  }
  function buyLook() {
    const item=LOOKS[choice];
    packs.modal(`<div class="pack-form">${packs.points()}<h2>兌換${item.n}</h2>
      <p>${item.ref}</p><p>花 ${item.cost} 點兌換，立即用在你的${SLOT[slot]}。</p>
      <div class="pack-actions"><button class="btn o" data-do="leavePack">取消</button>
      <button class="btn" data-do="confirmLook" data-look="${choice}">確認兌換</button></div></div>`);
  }
  function confirmLook(b) {
    const panel=b.closest('dialog');
    if(!panel?.open||b.dataset.look!==choice||!packs.commit(s=>Look.buy(s,choice)))return;
    panel.close();
    redraw('[data-do=wearLook]',`已使用${LOOKS[choice].n}。`);
  }
  function wearLook() {
    const id=active()[slot]===choice?null:choice;
    if(packs.commit(s=>Look.wear(s,slot,id)))redraw('[data-do=wearLook]',id?`已使用${LOOKS[id].n}。`:'已換回原本的外觀。');
  }
  return {trim,base,effect,albumLink,looks,actions:{buyLook,confirmLook,wearLook,
    lookTab:b=>{slot=b.dataset.slot;choice=null;redraw(`[data-slot="${slot}"]`)},
    previewLook:b=>{choice=b.dataset.look;redraw(`[data-look="${choice}"]`)}
  }};
}
