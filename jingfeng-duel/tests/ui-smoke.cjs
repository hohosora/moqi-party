// 另以 Playwright + Chromium 驗收實際網頁。獨立瀏覽器，所有資料只在測試期間存在。
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');

async function verify(page) {
  const click = selector => page.locator(selector).first().click();
  const text = selector => page.locator(selector).innerText();
  const count = selector => page.locator(selector).count();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // 用本機檔案回應所有請求，不啟動網站，也不連公開網址。
  const base = 'http://localhost/jingfeng-duel/';
  await page.route('**/*', route => {
    const url = route.request().url();
    if (!url.startsWith(base)) return route.abort();
    const file = new URL(url).pathname.slice('/jingfeng-duel/'.length) || 'index.html';
    return route.fulfill({path:path.join(__dirname, '..', file)});
  });
  await page.goto(base);
  await click('[data-do=tut]');
  await page.evaluate(() => document.fonts.ready);

  // fonts.check 不能排除系統字型代打，直接查瀏覽器實際繪製的指定字元。
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  for (const family of ['Hei','Sung']) {
    await page.evaluate(async family => {
      const el=document.createElement('span');
      el.id='font-check';
      el.textContent='招冠皇頂檔核《》嗎哪錦囊';
      el.style.font='700 24px '+family;
      document.body.append(el);
      await document.fonts.ready;
    },family);
    const {root}=await cdp.send('DOM.getDocument');
    const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#font-check'});
    const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
    assert.equal(fonts.length,1);
    assert.ok(fonts[0].isCustomFont && fonts[0].familyName.includes(family));
    assert.equal(fonts[0].glyphCount,12);
    await page.locator('#font-check').evaluate(el=>el.remove());
  }
  await cdp.detach();

  async function checkHand(n) {
    assert.equal(await count('.hand [aria-pressed=false] .vt'), n);
    assert.ok(await page.locator('.hand .sv').evaluateAll(cards => cards.every(card => {
      const verse = card.querySelector('.vt'), rect = verse.getBoundingClientRect();
      const line = parseFloat(getComputedStyle(verse).lineHeight);
      if(innerWidth>900)return verse.textContent===CARDS[+card.dataset.v].t &&
          rect.width>0 && Math.abs(rect.height-2*line)<1;
        return verse.textContent === CARDS[+card.dataset.v].t && rect.width > 0 &&
        rect.left >= 0 && rect.right <= innerWidth && Math.abs(rect.height - line) < 1;
    })));
  }

  // 教學先輸的是對手，第二回合則輪到玩家。兩邊的原名、原光和場景必須同步。
  await checkHand(6);
  for (const [id,side] of [['gideon','right'],['paul','left']]) {
    if (side === 'left') await click('[data-h="1"]');
    const h = await page.evaluate(id => Duel.H[id], id);
    await click('.hand .hint');
    await click('[data-do=fight]');
    const selected = side === 'left' ? '.count:not(.rival)' : '.count.rival';
    assert.equal(await text(selected+' strong'), h.a);
    assert.equal(await count(selected+' .lb'), 1);
    assert.equal(await count('.field .'+side+' .'+id+'0'), 2); // 立繪與地面卡
    assert.equal(await count('.land .'+id+'0'), 1);
    assert.equal(await count('.squads .'+id+'1'), 0);
    assert.ok(!(await text('.outcome')).includes(h.b));
    await click('#ok');
    if (side === 'right') await click('.turn-scene .hold');
    assert.equal(await text('.turn-scene h2'), h.b);
    assert.equal(await count('.turn-lights .lb'), 2);
    assert.equal(await count('.turn-scene .realm.'+id+'1'), 1);
    if (side === 'right') await click('.turn-scene .dismiss');
    await page.locator('.turn-scene').waitFor({state:'detached',timeout:7000});
    assert.equal(await count('.squads .'+id+'1'), 1);
  }

  await page.evaluate(() => {
    const s=Save.fresh();
    s.seen=1;s.snd=0;
    for(let k=0;k<5;k++) s.goals[k]=[1,1,1];
    localStorage.setItem(Save.KEY,JSON.stringify(Save.pack(s)));
  });
  await page.reload();
  await page.emulateMedia({reducedMotion:'reduce'});
  await click('#bar [data-go=journey]');
  assert.equal(await count('.road .crown'),0);
  for (const first of [1,0]) {
    await click('[data-st="5"]');
    await page.evaluate(first => {
      const create=Duel.create;
      Duel.create=(me,foe,adv,_,mod)=>{
        Duel.create=create;
        return create(me,foe,adv,first,mod);
      };
    }, first);
    await click('[data-play="5"]');
    await checkHand(first===1?2:3);
    await click('.hand .sv');
    assert.ok(await text('.my .verse'));
    await click('[data-do=quit]');
  }

  // 第四關只排好決勝前的一手，對手剩約瑟。勝負、點燈及存檔走完整遊戲流程。
  for (const firstWin of [true,false]) {
    await click('[data-st="3"]');
    await page.evaluate(() => {
      const create=Duel.create;
      Duel.create=(_,foe,adv,first,mod)=>{
        Duel.create=create;
        const g=create(Game.T0.me,foe,adv,1,{...mod,fix:1});
        g.p[0].lamps=g.goal-1;
        g.p[1].hand=[Game.T0.foe.deck[0]];
        g.p[1].heroes.slice(1).forEach(h=>h.out=1);
        return g;
      };
    });
    await click('[data-x="3"]');
    await click('[data-h="0"]');
    await click('[data-v="'+await page.evaluate(()=>Game.FIRST)+'"]');
    await click('[data-do=fight]');
    assert.equal(await count('.land .joseph0'),1);
    await click('#ok');
    assert.equal(await count('.turn-scene .realm.joseph1'),1);
    assert.equal(await count('.turn-scene .hold:visible'),0);
    await click('.turn-scene .dismiss');
    assert.equal(await count('.coronation'),firstWin?1:0);
    assert.equal(await count('.qz'),1);
    await click('.qz button');
    await page.reload();
    await click('#bar [data-go=journey]');
    assert.equal(await count('.road .crown'),1);
    assert.ok(await page.locator('.road .crown').evaluate(img=>img.naturalWidth>0));
    assert.deepEqual(await page.evaluate(()=>{
      const s=Save.unpack(JSON.parse(localStorage.getItem(Save.KEY)));
      return [s.crown[3],s.pk.x];
    }),[1,1]);
  }
  // 圖鑑可以在不改存檔的情況下，逐張核對兩面立繪與卡上的小頭像。
  await click('#bar [data-go=album]');
  await click('#all');
  const cast = await page.evaluate(async () => {
    const poses = new Set(), sheets = new Set();
    const frame = el => {
      const css = getComputedStyle(el);
      sheets.add(css.backgroundImage);
      return [css.backgroundImage,css.backgroundPosition,css.backgroundSize].join(' ');
    };
    const dlg = document.querySelector('#dlg');
    for (const hero of HEROES) {
      document.querySelector(`[data-hd="${hero.id}"]`).click();
      for (const name of [hero.b,hero.a]) {
        const person = dlg.querySelector('.person');
        const box = person.getBoundingClientRect();
        const bounds = dlg.querySelector('.display').getBoundingClientRect();
        if (dlg.querySelector('.bio h2').textContent !== name ||
            !box.width || box.left < bounds.left-1 || box.right > bounds.right+1 ||
            box.top < bounds.top-1 || box.bottom > bounds.bottom+1 ||
            frame(person) !== frame(dlg.querySelector('.token .actor'))) {
          throw Error('立繪位置或身分錯誤 ' + name);
        }
        poses.add(frame(person));
        if (name === hero.b) dlg.querySelector('[data-hf]').click();
      }
      dlg.close();
    }
    await Promise.all(Array.from(sheets, url => {
      const image = new Image();
      image.src = url.match(/^url\("(.+)"\)$/)[1];
      return image.decode();
    }));
    return {count:poses.size,expected:HEROES.length*2};
  });
  assert.equal(cast.count,cast.expected);
  await verifyPacks(page);
  assert.deepEqual(errors,[]);
}

// 只在瀏覽器測試中指定日期、抽到的卡及關鍵回合。網頁沒有測試入口。
async function verifyPacks(page) {
  const click = query => page.locator(query).first().click();
  const count = query => page.locator(query).count();
  const read = query => page.locator(query).innerText();
  const disabled = query => page.locator(query).isDisabled();
  const get = () => page.evaluate(()=>JSON.parse(localStorage.getItem(Save.KEY)));
  const width=page.viewportSize().width;
  const panel='#pack-panel[open]';
  const leave=()=>click(panel+' [data-do=leavePack]');
  const skills=async()=>{
    await click('#bar [data-go=album]');
    await click('.skill-link');
  };
  async function check(name,fullPage=false) {
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.all(Array.from(document.images,i=>i.decode()));
    });
    assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      'dialog[open],.pack-strip,.skill,.pack-verse,.pack-front,.round,.controls,.skill-link'
    )].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.tagName)),[],name);
    if(name&&process.env.JF_SHOTS){
      const dir=process.env.JF_SHOTS;
      require('node:fs').mkdirSync(dir,{recursive:true});
      await page.screenshot({path:path.join(dir,`${width}-${name}.jpg`),quality:90,fullPage,animations:'disabled'});
    }
  }
  async function seed(options={}) {
    await page.evaluate(({pk={},old=false,done=false,allBut,unseen,plays=unseen?0:4})=>{
      const s=Save.fresh(), today=Game.ymd(new Date());
      s.seen=unseen?0:1;s.plays=plays;s.snd=0;
      s.goals={0:[1,1,1],1:[1,1,0],2:[1,0,0]};
      if(!old)s.crown[1]=1;
      if(done)s.days[today]={a:3,b:4,r:'3 比 4',w:false,l:[1,0,0,1,0,1,1],m:'none'};
      if(allBut!=null)s.own=Duel.C.map((_,i)=>i).filter(i=>i!==allBut);
      Object.assign(s.pk,{d:today,n:1},pk);
      const raw=Save.pack(s);
      if(old){delete raw.v;delete raw.crown;delete raw.pk}
      localStorage.setItem(Save.KEY,JSON.stringify(raw));
    },options);
    await page.reload();
  }
  // 固定傳給 Pack.open 的亂數，實際卡池、收集、重複卡與扣包仍由引擎處理。
  async function draw(ref) {
    return page.evaluate(ref=>{
      const open=Pack.open;
      Pack.open=(s,d)=>{
        Pack.open=open;
        const pool=Pack.pool(s);
        const i=pool.findIndex(c=>c.kind==='hero'?c.id===ref:Duel.C[c.i].ref===ref);
        if(i<0)throw Error('找不到測試卡');
        return open(s,d,()=>(i+.5)/pool.length);
      };
      return Duel.C.find(c=>c.ref===ref);
    },ref);
  }
  const setDay=day=>page.clock.setFixedTime(new Date(`2026-12-${day}T12:00:00Z`));
  await setDay(23);
  // 沒玩教學、直接從「約瑟出戰」或每日挑戰開始的人，打過一局就看得到卡包。
  await seed({unseen:true,plays:1});
  assert.equal(await count('.pack-strip'),1);
  await seed({unseen:true,pk:{ch:['watch'],on:'watch'}});
  assert.equal(await count('.pack-strip'),0);
  await click('#bar [data-go=daily]');
  assert.equal(await count('.pack-strip'),0);
  await click('#bar [data-go=home]');
  await click('[data-do=tut]');
  assert.equal(await count('.use-charm'),0);
  await click('[data-do=quit]');
  await click('#bar [data-go=rules]');
  assert.match(await read('#app'),/每天一包，不賣錢/);
  assert.doesNotMatch(await read('#app'),/收集不靠抽卡|沒有隨機卡包/);

  // 第一版有舊的第三盞燈，第二版已有皇冠、額外包及錦囊。
  for(const old of [true,false]){
    await seed({old,pk:{d:'2026-12-22',x:2,pt:4,ch:['watch'],on:'watch'}});
    const s=await get();
    assert.equal(s.v,2);
    assert.deepEqual(s.goals,{0:[1,1,1],1:[1,1,0],2:[1,0,0]});
    assert.deepEqual(s.crown,old?{0:1}:{1:1});
    assert.deepEqual(s.own,await page.evaluate(()=>Save.pack(Save.fresh()).own));
    assert.deepEqual(s.heroes,await page.evaluate(()=>Game.START.heroes));
    assert.equal(s.pk.x,old?0:2);
    if(!old)assert.deepEqual([s.pk.n,s.pk.pt,s.pk.on],[2,4,'watch']);
  }
  await seed();
  assert.equal(await count('[data-do=openPack]'),0);
  await check('stored');
  // 台北午夜剛過，UTC 日期仍是前一天。
  await page.clock.setFixedTime(new Date('2026-12-23T16:00:01Z'));
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  assert.equal((await get()).pk.n,2);
  await setDay(25);
  await click('#bar [data-go=daily]');
  assert.equal((await get()).pk.n,3);
  await setDay(26);
  await click('#bar [data-go=home]');
  assert.equal((await get()).pk.n,3);
  await page.reload();
  assert.equal((await get()).pk.n,3);
  console.log(width,'舊進度、教學、跨日與每日卡包上限通過');

  await seed({pk:{x:1}});
  await click('#bar [data-go=daily]');
  assert.match(await read('.pack-strip'),/打贏高手/);
  await check('bonus');
  await draw('peter');
  await click('.pack-strip [data-do=openPack]');
  assert.equal(await count('.opening'),0);
  assert.equal(await count('.pack-hero .person'),1);
  assert.equal(await read('.pack-hero p'),await page.evaluate(()=>Duel.H.peter.ref));
  await check('hero');
  await leave();
  const pk=(await get()).pk;
  assert.deepEqual([pk.x,pk.n,pk.pt],[0,1,2]); // 重複的人物換 2 點
  assert.equal(await count('.pack-strip [data-do=openPack]'),0);

  for(const win of [true,false]){
    await seed({pk:{ch:['watch'],on:'watch'}});
    await click('#bar [data-go=daily]');
    assert.equal(await count('.pack-strip.stored'),1);
    // 安排每日最後一招，正常比光、結算和儲存戰績。
    await page.evaluate(win=>{
      const create=Duel.create;
      Duel.create=()=>{
        Duel.create=create;
        const g=create(Game.T0.me,Game.T0.foe,0,1,{fix:1});
        g.p[0].hand=[win?46:20];
        g.p[1].hand=[win?20:3];
        g.p[1].heroes.slice(1).forEach(x=>x.out=1);
        g.p[win?0:1].lamps=g.goal-1;
        return g;
      };
    },win);
    await click('[data-do=day]');
    assert.equal(await count('.use-charm'),0);
    await click('[data-h="0"]');
    await click('.hand .sv');
    await click('[data-do=fight]');
    await click('#ok');
    await click('.turn-scene .dismiss');
    assert.equal(Object.values((await get()).days)[0].w,win);
    assert.equal(await count('.end .pack-strip.ready'),1);
    await draw('詩篇 119:105');
    await click('.end [data-do=openPack]');
    await leave();
    assert.equal((await get()).pk.n,0);
    await click('#bar [data-go=home]');
    assert.equal(await count('.pack-strip.empty'),1);
  }
  await check('empty');
  await seed({pk:{n:3},done:true});
  await check('ready');
  await page.emulateMedia({reducedMotion:'no-preference'});
  const prev=await get();
  await draw('約翰福音 3:16');
  await page.locator('.pack-strip [data-do=openPack]').dblclick();
  assert.equal(await count('.opening'),1);
  const during=await get();
  assert.deepEqual(during.own,[...prev.own,'約翰福音 3:16']);
  assert.deepEqual([during.pk.n,during.pk.pt,during.pk.got['約翰福音 3:16']],[2,0,1]);
  await page.reload();
  assert.deepEqual(await get(),during);
  assert.equal(await count(panel),0);
  const card=await draw('詩篇 23:4');
  await click('.pack-strip [data-do=openPack]');
  await click('[data-do=skipPack]');
  assert.equal(await count('.opening'),0);
  assert.equal(await read('.receipt strong'),'新卡');
  assert.equal(await read('.pack-verse .vt'),card.t);
  assert.equal(await read('.pack-verse h2'),card.ref);
  await page.locator(panel+' [data-do=openPack]:enabled').waitFor();
  await check('new');
  const added=await get();
  assert.deepEqual(added.own,[...during.own,card.ref]);
  const repeat=await draw('詩篇 119:105');
  await click(panel+' [data-do=openPack]');
  await page.locator('.opening').waitFor({state:'detached'});
  assert.equal(await read('.receipt strong'),'重複，換成 1 點');
  assert.equal(await read('.pack-verse .vt'),repeat.t);
  assert.deepEqual((await get()).own,added.own);
  assert.deepEqual([(await get()).pk.n,(await get()).pk.pt],[0,1]);
  await check('repeat');
  await leave();
  await page.reload();
  assert.equal(await count('.pack-strip [data-do=openPack]'),0);
  await page.emulateMedia({reducedMotion:'reduce'});
  console.log(width,'每日輸贏、額外包、翻牌連點及中斷、收集與技能點通過');

  // 在無法寫入時不揭牌、不消耗，裝置恢復後再開。
  await seed({done:true});
  await page.evaluate(()=>{
    const save=Storage.prototype.setItem;
    Storage.prototype.setItem=function(){Storage.prototype.setItem=save;throw new Error('storage full')};
  });
  await click('.pack-strip [data-do=openPack]');
  assert.match(await read(panel),/無法儲存/);
  assert.equal((await get()).pk.n,1);
  await leave();
  await click('.pack-strip [data-do=openPack]');
  assert.equal((await get()).pk.n,0);
  await leave();

  await seed();
  await skills();
  assert.equal(await count('[data-do=learn]:disabled'),4);
  await click('[data-do=trade]');
  assert.ok(await disabled('[data-do=spend]'));
  await leave();
  await seed({pk:{pt:3}});
  await skills();
  await click('.watch [data-do=learn]');
  await leave();
  assert.equal((await get()).pk.pt,3);
  await click('.watch [data-do=learn]');
  await click('[data-do=spend]');
  await page.reload();
  await skills();
  let saved=(await get()).pk;
  assert.deepEqual([saved.pt,saved.ch,saved.on],[2,['watch'],'watch']);
  assert.equal(await count('.watch.equipped'),1);
  await check('skills',true);
  await click('.watch [data-do=equip]');
  await page.reload();
  await skills();
  assert.equal((await get()).pk.on,null);
  await click('.watch [data-do=equip]');
  await page.reload();
  assert.equal((await get()).pk.on,'watch');
  const trade=await page.evaluate(()=>Pack.TRADE);
  await seed({pk:{pt:trade},allBut:0});
  await skills();
  await click('[data-do=trade]');
  const first=await page.evaluate(()=>Duel.C[0]);
  assert.equal(await read('.pack-verse .vt'),first.t);
  assert.deepEqual(await page.locator('.pack-verse .pw b').allTextContents(),first.p.map(String));
  await check('trade');
  await leave();
  assert.equal((await get()).pk.pt,trade);
  await click('[data-do=trade]');
  await click('[data-do=spend]');
  await leave();
  await page.reload();
  await skills();
  assert.equal(await count('.trade'),0);
  assert.ok((await get()).own.includes(first.ref));
  assert.equal((await get()).pk.pt,0);
  console.log(width,'儲存失敗、學習、裝備、卸下、換經文通過');

  // 讓對手有兩位人物，出招確定後記下人和牌，並記錄引擎 attack 的呼叫次數。
  const opponent=()=>page.evaluate(()=>[
    document.querySelector('.count.rival strong').textContent,
    document.querySelector('.their [data-read]').dataset.read,window.attacks
  ]);
  for(const id of ['watch','renew','rise','manna']){
    await seed({pk:{on:id,ch:[id]}});
    await click('#bar [data-go=free]');
    await page.evaluate(id=>{
      const create=Duel.create,attack=Duel.attack;
      window.attacks=0;
      Duel.attack=(...args)=>{window.attacks++;return attack(...args)};
      Duel.create=()=>{
        Duel.create=create;
        const g=create(Game.T0.me,Game.T0.foe,0,1,{fix:1});
        const [me,foe]=g.p;
        foe.lamps=2;foe.hand=[3,20,23,29];
        me.hand=[14,16,40,15,36];me.deck=[12,30,46];
        if(id==='rise'){
          Object.assign(me.heroes[0],{out:1,up:1});
          me.hand[0]=46;
        }
        return g;
      };
    },id);
    await click('[data-do=free]');
    const before=await opponent();
    assert.equal(before[2],1);
    assert.ok(!await disabled('.use-charm'));
    assert.match(await read('.prompt'),/贏不了/);
    const name=await page.evaluate(id=>Duel.CHARMS[id].n,id);
    assert.equal((await read('.prompt')).includes(name),id!=='watch');
    if(id==='renew')await check('available');
    await click('.hand .sv');
    await click('.use-charm');
    if(id==='renew'||id==='rise')await click('.cancel-choice');
    else await leave();
    assert.equal(await count('.hand [aria-pressed=true]'),1);
    await click('.use-charm');
    if(id==='renew'){
      assert.equal(await count('.charm-choice'),5);
      await check('renew');
    }
    if(id==='rise')assert.equal(await count('.charm-choice'),1);
    await click('[data-do=useCharm]');
    assert.deepEqual(await opponent(),before);
    assert.equal(await count('.use-charm'),0);
    assert.equal(await count('.hand [aria-pressed=true]'),0);
    assert.ok(await disabled('[data-do=fight]'));
    assert.equal(await count('.spy .pw'),id==='watch'?4:0);
    assert.equal(await count('.hand .sv'),id==='manna'?6:5);
    if(id==='renew')assert.equal(await count('[data-v="14"]'),0);
    if(id==='watch')assert.match(await read('.prompt'),/贏不了/);
    else{
      assert.doesNotMatch(await read('.prompt'),/贏不了/);
      assert.equal(await count('[data-h="0"][aria-pressed=true]:enabled'),1);
      assert.equal(await count('[data-v="46"]'),1);
    }
    await check();
    await click('.hand .sv');
    await click('[data-do=fight]');
    assert.equal(await count('.use-charm'),0);
    await click('#ok');
    assert.equal(await count('.use-charm'),0);
    if(await count('.turn-scene'))await click('.turn-scene .dismiss');
    assert.equal(await count('.spy'),0);
    assert.equal(await count('.use-charm'),0);
  }
  await seed({pk:{on:'watch',ch:['watch']}});
  await click('#bar [data-go=journey]');
  await click('[data-st="3"]');
  await click('[data-play="3"]');
  assert.ok(await disabled('.use-charm'));
  assert.match(await read('.use-charm'),/明牌/);
  assert.equal(await count('.spy'),1);
  await click('[data-do=quit]');
  await seed({pk:{on:'renew',ch:['renew']}});
  await page.evaluate(()=>{
    const create=Duel.create;
    Duel.create=(me,foe,adv)=>create(me,foe,adv,0,{fix:1});
  });
  await click('[data-do=launch]');
  assert.ok(await disabled('.use-charm'));
  assert.match(await read('.use-charm'),/落後 2 盞才能用/);
  await check('unavailable');
  const chooseBounds=()=>page.evaluate(()=>['.hand','[data-do=fight]'].map(q=>document.querySelector(q).getBoundingClientRect().top));
  const withCharm=await chooseBounds();
  await click('[data-do=quit]');
  await skills();
  await click('.renew [data-do=equip]');
  await click('#bar [data-go=home]');
  await click('[data-do=launch]');
  assert.equal(await count('.use-charm'),0);
  assert.deepEqual(await chooseBounds(),withCharm);
  await click('[data-do=quit]');
  await skills();
  await click('.renew [data-do=equip]');
  await click('#bar [data-go=home]');
  await click('[data-do=launch]');
  await click('.hand .sv');
  await click('[data-do=fight]');
  assert.equal(await count('.use-charm'),0);
  await click('#ok');
  assert.equal(await count('.turn-scene'),1);
  await click('.turn-scene .dismiss');
  console.log(width,'四種錦囊、對手出招、預選、提示、第四關與比光通過');
}


(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for(const width of [390,1200]){
      const page=await browser.newPage({viewport:{width,height:width===390?844:900},timezoneId:'Asia/Taipei'});
      page.setDefaultTimeout(10000);
      await verify(page);
      await page.close();
      console.log(width,'第一批畫面、人物圖鑑與第二批全數通過。');
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
