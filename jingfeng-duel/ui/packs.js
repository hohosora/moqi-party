// 卡包、圖鑑裡的錦囊與對戰操作。進度及判定交給 Save、Pack 和 Duel。
function packInterface({state, battle, save, paint, unlocked, newLabel, refreshChoice, realm, suit, wsH, verseImage, ui}) {
  const {C,H,CHARMS}=Duel;
  const panel=document.querySelector('#pack-panel');
  const date=()=>Game.ymd(new Date());
  const points=()=>`<span class="points">技能點 <b>${state().pk.pt}</b></span>`;
  const foil='<img class="foil" alt="" src="assets/folio.svg">';
  const exit='<button class="btn o" data-do="leavePack">返回</button>';
  const skillLink='<button class="btn o" data-go="skills">查看錦囊</button>';

  // 啟動、還原與換日都用同一個日期，卡包和複習只存一次。
  function advance(s,today=date()) {
    Pack.tick(s,today);
    Memo.tick(s,today);
  }
  function tick(today=date()) {
    const s=state(),next={...s,pk:{...s.pk},mem:structuredClone(s.mem)};
    advance(next,today);
    if(s.pk.d===next.pk.d && s.pk.n===next.pk.n &&
       JSON.stringify(s.mem)===JSON.stringify(next.mem))return false;
    if(!save(next))return false;
    Object.assign(s,next);
    return true;
  }
  function banner() {
    const s=state(), today=date();
    tick(today);
    if(!s.seen)return `<section class="pack-strip stored" aria-label="每日卡包">
      <div class="parcel">${realm({id:'joseph',up:0})}${foil}</div>
      <div class="pack-copy"><h2>每日卡包</h2><p>打完今天的每日挑戰就能開，輸贏都可以。</p></div>
    </section>`;
    const {n,x}=s.pk, ready=Pack.ready(s,today), locked=n&&!s.days[today];
    const status=ready?'ready':locked?'stored':'empty';
    const headline=ready?`可以開 ${ready} 包`:locked?`已存 ${n} 包`:'今天已開完';
    const info=locked?`${ready?`另存 ${n} 包，`:''}打完今天的每日挑戰就能開，輸贏都可以。`:
      n?`每日卡包 ${n} 包，最多存 ${Pack.MAX} 包。`:'明天再來領每日卡包。';
    return `<section class="pack-strip ${status}" aria-label="每日卡包">
      <div class="parcel">${realm({id:'joseph',up:0})}${foil}</div>
      <div class="pack-copy"><div class="pack-label">每日卡包</div><h2>${headline}</h2>
        ${x?`<p class="extra">額外卡包 ${x} 包，隨時能開。打贏高手或用技能點都能取得。</p>`:''}
        <p>${info}</p></div>
      ${ready?`<button class="btn" data-do="openPack">開一包 ${ui('arrow')}</button>`:
        locked&&!document.body.matches('[data-view=daily]')?'<button class="btn o" data-go="daily">前往每日挑戰</button>':''}
    </section>`;
  }
  function modal(html) {
    panel.innerHTML=html;
    if(!panel.open)panel.showModal();
    panel.scrollTop=0;
    const title=panel.querySelector('h2');
    title.tabIndex=-1;
    title.focus({preventScroll:true});
  }
  // 存檔失敗就回到操作前，不揭牌也不顯示已扣點的結果。
  function commit(action) {
    const s=state(), before=structuredClone(s), result=action(s);
    if(!result)return null;
    if(!save()){
      Object.assign(s,before);
      modal(`<div class="pack-form"><h2>進度無法儲存</h2><p>這次操作已取消。請確認瀏覽器允許儲存資料，並檢查裝置空間。</p>${exit}</div>`);
      return null;
    }
    return result;
  }
  function verse(i) {
    return `<div class="pack-verse">${verseImage(i)}<h2>${C[i].ref}</h2>
      <p class="vt">${C[i].t}</p>${Art.nums(C[i].p)}</div>`;
  }
  function character(id) {
    const h=H[id], x={id,up:1};
    return `<div class="pack-hero">${realm(x)}<div class="display">${suit(x,'',false)}</div>
      <h2>${h.b}</h2>${wsH(h,true)}<p>${h.ref}</p></div>`;
  }
  function reveal() {
    const card=panel.querySelector('.opening');
    if(!card)return;
    card.classList.remove('opening');
    card.querySelector('.pack-front').inert=false;
    card.querySelector('h2').focus({preventScroll:true});
  }
  panel.addEventListener('animationend',event=>{
    if(event.animationName==='show-card')reveal();
  });
  function openPack(button) {
    if(!button.isConnected||button.disabled||panel.querySelector('.opening')||
       (panel.open!==panel.contains(button)))return;
    button.disabled=true;
    const today=date();
    tick(today);
    const card=commit(s=>Pack.open(s,today));
    if(!card){
      if(panel.querySelector('.pack-reveal'))panel.close();
      paint();
      return;
    }
    const {kind,i,id,isNew,point,left}=card;
    const animated=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    paint();
    modal(`<div class="pack-reveal ${animated?'opening':''}">
      <div class="pack-back">${foil}<button class="btn o" data-do="skipPack">略過動畫</button></div>
      <div class="pack-front" ${animated?'inert':''}>
        <header class="receipt"><strong>${isNew?'新卡':`重複，換成 ${point} 點`}</strong>${points()}</header>
        ${kind==='verse'?verse(i):character(id)}
        <div class="receipt-note">${isNew?'已加入圖鑑':'技能點已存入圖鑑'}${left?`　還能開 ${left} 包`:''}</div>
        <div class="pack-actions">${exit}${left?'<button class="btn" data-do="openPack" disabled>再開一包</button>':unlocked('skills')?skillLink:''}</div>
      </div></div>`);
    if(animated)panel.querySelector('[data-do=skipPack]').focus();
    // 快速點兩次（含減少動態時）不會打開第二包。永遠等玩家自己翻下一張。
    const next=panel.querySelector('[data-do=openPack]');
    if(next)setTimeout(()=>{next.disabled=false},550);
  }
  panel.addEventListener('close',()=>{
    if(!panel.open)panel.replaceChildren();
  });

  // 四個圖記分別為眼、循環、飛翼與降下的糧。
  const signs={
    watch:'M5 32Q32 1 59 32Q32 63 5 32Z M32 21a11 11 0 1 1 0 22a11 11 0 1 1 0-22 M32 8v6m0 36v6 M28 32l4-5 4 5-4 5Z',
    renew:'M12 30a20 20 0 0 1 34-12l4 5m1-13-1 13-13-1M52 34a20 20 0 0 1-34 12l-4-5m-1 13 1-13 13 1M32 23l7 9-7 9-7-9Z',
    rise:'M32 7 44 25l-12-6-12 6Z M32 56 24 40 9 32 5 18l20 12 7 12 7-12 20-12-4 14-15 8Z M32 27v5 M10 40l9 5m35-5-9 5',
    manna:'M32 5l3 10 10 3-10 3-3 10-3-10-10-3 10-3Z M11 24v9m42-9v9 M20 29l3 5-3 5-3-5Z M44 29l3 5-3 5-3-5Z M32 37l4 5-4 6-4-6Z M9 40l23 16 23-16'
  };
  const icon=id=>`<svg aria-hidden="true" class="insignia" viewBox="0 0 64 64" fill="none"
    stroke="currentColor" stroke-width="3" stroke-linejoin="round"><path d="${signs[id]}"/></svg>`;
  function albumLink() {
    const {on}=state().pk;
    return `<button class="skill-link" data-go="skills">${icon(on||'watch')}<strong>錦囊與兌換${newLabel('skills')}</strong>
      ${on?`<span>已帶上${CHARMS[on].n}</span>`:''}${points()}${ui('arrow')}</button>`;
  }
  function skill(id) {
    const c=CHARMS[id], {ch,on,pt}=state().pk, known=ch.includes(id), equipped=on===id;
    const missing=c.cost-pt;
    const label=equipped?'這局帶它':known?'學會了':missing>0?`還差 ${missing} 點`:'可以學習';
    return `<article class="skill ${id} ${equipped?'equipped':''}">
      <header>${realm({id:({watch:'john',renew:'joseph',rise:'david',manna:'sarah'})[id],up:1})}
        <div>${icon(id)}</div><h2>${c.n}</h2></header>
      <div class="skill-copy"><b>落後 ${c.gap} 盞才能用</b>
        <p>${c.say}</p><small>${c.ref}</small></div>
      <div class="skill-cost"><span>${c.cost} 點</span><b>${label}</b></div>
      <button class="btn ${equipped?'o':''}" data-id="${id}" data-do="${known?'equip':'learn'}"
        ${!known&&missing>0?'disabled':''}>${equipped?'不帶錦囊':known?'帶上場':'學會'+c.n}</button>
      </article>`;
  }
  function shop() {
    const s=state(),today=date(),can=Pack.canBuy(s,today);
    // 用同一個引擎判斷：假設點數足夠且今日還沒換過，仍不能換才是收齊。
    const complete=!can&&!Pack.canBuy({...s,pk:{...s.pk,pt:Pack.BUY,bd:''}},today);
    const why=complete?'卡包裡的卡都已收齊，不用再換卡包。':s.pk.bd===today?'今天已換過一包。':
      can?'每天可換一包，換到就能開。':'技能點不足，每天可換一包。';
    return `<section class="pack-shop">${foil}<div><h2>額外卡包</h2><p>${why}</p></div>
      <button class="btn" data-do="buyPack" ${can?'':'disabled'}>${Pack.BUY} 點換一包</button></section>`;
  }
  function buyPack() {
    if(!Pack.canBuy(state(),date()))return paint();
    modal(`<div class="pack-form">${points()}<h2>換一包額外卡包</h2>
      <p>花 ${Pack.BUY} 點，今天只能換一次。卡包可以留著，隨時能開。</p>
      <div class="pack-actions">${exit}<button class="btn" data-do="confirmPack">確認兌換</button></div></div>`);
  }
  function confirmPack(button) {
    if(!panel.open||!button.isConnected)return;
    const today=date();
    if(!Pack.canBuy(state(),today)){panel.close();paint();return}
    if(!commit(s=>Pack.buy(s,today)))return;
    paint();
    modal(`<div class="pack-form">${points()}<div class="purchased">${foil}</div><h2>已收到額外卡包</h2>
      <p>可在首頁或每日挑戰開啟。</p>
      <div class="pack-actions">${exit}<button class="btn" data-do="openPack">現在開包</button></div></div>`);
  }
  function skills() {
    const s=state();
    const list=C.map((c,i)=>s.own.includes(i)?'':`<button data-do="trade" data-i="${i}">${c.ref}${ui('arrow')}</button>`).join('');
    return `<div class="w skills">
      <div class="skill-top"><button data-go="album">‹ 回圖鑑</button>${points()}</div>
      <h1>錦囊與兌換</h1>
      ${shop()}
      <p>旅程和自由對戰，每局可帶一個錦囊。落後時才能用，每局限用一次。<br>教學和每日挑戰不帶錦囊。開到重複的卡可得技能點。</p>
      ${battle()&&battle().ph!=='over'?'<p>更換錦囊會從下一局開始生效。</p>':''}
      <div class="skill-grid">${Object.keys(CHARMS).map(skill).join('')}</div>
      ${list?`<section class="trade"><h2>換經文</h2><p>每節 ${Pack.TRADE} 點。點選出處，先看全文和四種光的數字。</p>
        <div class="trade-list">${list}</div></section>`:''}
      </div>`;
  }
  function confirmSpend(button) {
    const {id,i}=button.dataset, c=CHARMS[id], cost=c?c.cost:Pack.TRADE;
    const content=c?`<div class="skill-confirm ${id}">${icon(id)}<h2>學會${c.n}</h2>
      <p>${c.say}</p><small>${c.ref}</small></div>`:verse(+i);
    const enough=state().pk.pt>=cost;
    modal(`<div class="pack-form">${points()}${content}
      <p>${enough?`確定花 ${cost} 點${c?'學會這個錦囊':'換這節經文'}？點數無法退回。`:`還差 ${cost-state().pk.pt} 點。`}</p>
      <div class="pack-actions">${exit}<button class="btn" data-do="spend" ${c?`data-id="${id}"`:`data-i="${i}"`}
        ${enough?'':'disabled'}>${c?'確認學會':'確認兌換'}</button></div></div>`);
  }
  function spend(button) {
    const {id,i}=button.dataset;
    if(!panel.open||!commit(s=>id?Pack.learn(s,id):Pack.trade(s,+i)))return;
    panel.close();
    paint();
    if(id)document.querySelector(`[data-id="${id}"]`)?.focus({preventScroll:true});
    else modal(`<div class="pack-form"><h2>已加入圖鑑</h2><p>${C[+i].ref}</p>${points()}<div class="pack-actions">${exit}</div></div>`);
  }
  function equip(button) {
    const id=button.dataset.id;
    if(!commit(s=>Pack.equip(s,s.pk.on===id?null:id)))return;
    paint();
    document.querySelector(`[data-id="${id}"]`)?.focus({preventScroll:true});
  }

  function selecting() {
    const b=battle();
    return b&&['att','def'].includes(b.ph)&&b.g.ch[0];
  }
  function charmButton() {
    const id=selecting();
    if(!id)return '';
    const {g}=battle(), c=CHARMS[id], can=Duel.canCharm(g,0);
    let label=`落後 ${c.gap} 盞才能用`;
    if(can)label='可以使用';
    else if(id==='watch'&&g.mod.open)label='本關已明牌';
    else if(id==='rise'&&!g.p[0].heroes.some(h=>h.out))label='尚無退場人物';
    else if(['renew','manna'].includes(id)&&!g.p[0].deck.length)label='牌堆已空';
    return `<button class="use-charm ${id}" data-do="charm" ${can?'':'disabled'}
      aria-label="錦囊${c.n}，${label}" title="${c.say}落後 ${c.gap} 盞才能用">
      ${icon(id)}<b>${c.n}</b><span>${label}</span></button>`;
  }
  function hint() {
    const id=selecting();
    return id&&id!=='watch'&&Duel.canCharm(battle().g,0)?`也可以試試「${CHARMS[id].n}」。`:'';
  }
  function charm() {
    const id=selecting();
    if(!id||!Duel.canCharm(battle().g,0))return;
    const {g}=battle(), p=g.p[0], c=CHARMS[id];
    const pick=(v,label)=>`<button class="charm-choice" data-do="useCharm" data-value="${v}">${label}</button>`;
    let choices=`<button class="btn" data-do="useCharm">使用${c.n}</button>`;
    if(c.pick==='verse')choices=`<b>選一節要換掉的經文</b>${p.hand.map(v=>pick(v,
      `<b>${C[v].ref}</b><span class="vt">${C[v].t}</span>${Art.nums(LIGHTS.map((_,k)=>Duel.num(g,v,k)))}`)).join('')}`;
    if(c.pick==='hero')choices=`<b>選一位回到場上的人物</b>${p.heroes.map((x,i)=>x.out?
      pick(i,`${Art.portrait(x.id,0)}<b>${H[x.id].b} → ${H[x.id].a}</b>${wsH(H[x.id],false)}`):'').join('')}`;
    modal(`<div class="pack-form">${c.pick?`<button class="cancel-choice" aria-label="取消選擇" data-do="leavePack">${ui('close')}</button>`:''}
      <div class="skill-confirm ${id}">${icon(id)}<h2>${c.n}</h2>
      <p>${c.say}這局只能用一次。</p></div>
      <div class="charm-options">${choices}</div>${exit}</div>`);
  }
  function useCharm(button) {
    if(!panel.open||!selecting())return;
    const b=battle(), value=button.dataset.value;
    if(!Duel.charm(b.g,0,value==null?undefined:+value))return;
    panel.close();
    b.sv=-1;
    refreshChoice(); // 保留對手的出招
    paint();
    document.querySelector('.prompt').scrollIntoView({block:'nearest'});
  }
  return {commit,modal,points,advance,tick,banner,albumLink,skills,charmButton,hint,
    actions:{buyPack,confirmPack,openPack,skipPack:reveal,leavePack:()=>panel.close(),learn:confirmSpend,
      trade:confirmSpend,spend,equip,charm,useCharm}};
}
