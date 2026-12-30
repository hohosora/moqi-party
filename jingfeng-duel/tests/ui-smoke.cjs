// 另以 Playwright + Chromium 驗收實際網頁。獨立瀏覽器，所有資料只在測試期間存在。
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');

async function openLocal(page,errors) {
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
}

async function verify(page) {
  const click = selector => page.locator(selector).first().click();
  const text = selector => page.locator(selector).innerText();
  const count = selector => page.locator(selector).count();
  const errors = [];
  await openLocal(page,errors);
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
      el.textContent='招冠皇頂檔核《》嗎哪錦囊備份進度還原確認蓋裝置複製預覽段復儲存敗錯整錄排句複習記住隔卷標點簡寫冤勒吧哭問堂塊媳扭抱捉探搶曾村枉氣漁火爭痛石磯祝禁紀羊肯胞莊裔諒趕躲迦逃酒醡革食養騙魚麥';
      el.style.font='700 24px '+family;
      document.body.append(el);
      await document.fonts.ready;
    },family);
    const {root}=await cdp.send('DOM.getDocument');
    const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#font-check'});
    const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
    assert.equal(fonts.length,1);
    assert.ok(fonts[0].isCustomFont && fonts[0].familyName.includes(family));
    assert.equal(fonts[0].glyphCount,91);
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
    assert.equal(await count('.flip-hint'),side==='right'?1:0);
    if(side==='right')assert.equal(await text('.flip-hint'),'輸了，但多一種光');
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
    if(firstWin)await page.evaluate(()=>{
      const quiz=Game.quiz;
      Game.quiz=()=>window.postgame=quiz(Save.ix('詩篇 119:105'),0);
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
    if(firstWin){
      const k=await page.evaluate(()=>{
        const set=Storage.prototype.setItem;
        Storage.prototype.setItem=function(){Storage.prototype.setItem=set;throw Error('quota')};
        return postgame.opt.indexOf(postgame.a);
      });
      await click(`.qz [data-q="${k}"]`);
      assert.match(await text('.qz'),/儲存失敗/);
      await click(`.qz [data-q="${k}"]`);
      assert.match(await text('.qz'),/升級成銀卡/);
      assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem(Save.KEY)).silver),['詩篇 119:105']);
    }else await click('.qz button');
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
  assert.equal(await count('.pack-strip.stored'),1);
  assert.equal(await count('[data-do=openPack]'),0);
  await click('#bar [data-go=home]');
  await click('[data-do=tut]');
  assert.equal(await count('.use-charm'),0);
  await click('[data-do=quit]');
  await click('#bar [data-go=rules]');
  await click('.rule-more summary');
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
  const chooseBounds=()=>page.evaluate(async()=>{
    await document.fonts.ready;
    // 截圖會結束進行中的轉場。兩次都等導覽列從首頁縮到對戰高度再量。
    await Promise.allSettled(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished));
    return ['.hand','[data-do=fight]'].map(q=>document.querySelector(q).getBoundingClientRect().top);
  });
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


// 使用兩個隔離的瀏覽器環境搬移合成進度，不讀寫系統剪貼簿。
async function verifyProgress(browser,width) {
  const errors=[];
  const viewport={width,height:width===390?844:900};
  const newDevice=async()=>{
    const page=await browser.newPage({viewport,timezoneId:'Asia/Taipei',reducedMotion:'reduce'});
    page.setDefaultTimeout(10000);
    await page.clock.setFixedTime(new Date('2026-12-26T03:00:00Z'));
    await openLocal(page,errors);
    return page;
  };
  const page=await newDevice();
  const click=q=>page.locator(q).first().click();
  const count=q=>page.locator(q).count();
  const get=(p=page)=>p.evaluate(()=>JSON.parse(localStorage.getItem(Save.KEY)));
  const rules=()=>click('#bar [data-go=rules]');
  const cancel=()=>click('#progress [data-do=cancelProgress]');
  const confirm='[data-do=confirmRestore]';
  const preview=async(code,p=page)=>{
    await p.locator('#restore-code').fill(code);
    await p.locator('[data-do=previewCode]').click();
  };
  async function check(name,p=page){
    await p.evaluate(()=>document.fonts.ready);
    assert.deepEqual(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      '.progress-tools,.progress-table,.progress-actions,dialog[open],.skiplinks,.pack-strip,.round'
    )].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className||e.tagName)),[],name);
    if(name&&process.env.JF_SHOTS){
      const dir=process.env.JF_SHOTS;
      require('node:fs').mkdirSync(dir,{recursive:true});
      await p.screenshot({path:path.join(dir,`${p.viewportSize().width}-${name}.jpg`),
        quality:91,animations:'disabled'});
    }
  }
  const fillDevice=async variant=>{
    await page.evaluate(variant=>{
      const s=Save.fresh(),today=Game.ymd(new Date());
      s.seen=1;s.plays=9;s.wins=5;s.snd=0;
      s.goals={0:[1,1,1],1:[1,1,0]};s.crown={0:1};
      s.heroes.push(variant?'abraham':'sarah');
      s.own.push(...(variant?[0,1,2,4,5,6,7,8,14]:[39,46,3,31,44,26,12,32,37]));
      s.silver=[s.own[0],s.own[1]];s.gold=[s.own[0]];
      s.days[today]={a:4,b:2,w:true,r:'4 比 2',m:'none',l:[0,0,1,0,1,0],v:Save.rf(s.own[0])};
      Object.assign(s.pk,{d:today,n:2,x:1,pt:7,ch:['watch','renew'],on:'renew',dry:2,got:{peter:1}});
      localStorage.setItem(Save.KEY,JSON.stringify(Save.pack(s)));
    },variant);
    await page.reload();
  };
  const codeOf=async()=>{
    await click('[data-do=backup]');
    const value=await page.inputValue('#backup-code');
    await cancel();
    return value;
  };
  const home='#bar [data-go=home]';
  assert.match(await page.innerText('.cover'),/打完每日挑戰，就能開卡包。/);
  await check('cover');
  if(width===390){
    await page.setViewportSize({width:320,height:568});
    await check('cover');
    assert.ok(await page.locator('.cover [data-do=restore]').evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;
    }));
    await page.setViewportSize(viewport);
  }
  assert.equal(await count('#bar [data-go=daily]'),0);
  // 沒有引導欄位的舊版進度仍能直接打開每日頁。
  await page.evaluate(()=>localStorage.setItem(Save.KEY,JSON.stringify(Save.pack(Save.fresh()))));
  await page.reload();
  await click('#bar [data-go=daily]');
  assert.match(await page.innerText('.pack-strip'),/打完今天的每日挑戰就能開/);
  assert.equal(await count('[data-do=openPack]'),0);
  await check('first-daily');
  await click(home);
  assert.equal(await count('.cover'),1);
  await fillDevice(false);
  const before=await get();
  await rules();
  await click('[data-do=backup]');
  const code=await page.inputValue('#backup-code');
  assert.ok(code.startsWith('JF2.'));
  assert.deepEqual(await page.evaluate(code=>Save.pack(Save.fromCode(code)),code),before);
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,
    value:{writeText:async value=>{window.copied=value}}}));
  await click('[data-do=copyCode]');
  assert.ok(await page.evaluate(()=>window.copied===document.querySelector('#backup-code').value));
  assert.equal(await page.innerText('.copy-note'),'已複製');
  await check('backup');
  await page.evaluate(()=>{navigator.clipboard.writeText=async()=>{throw Error('denied')}});
  await click('[data-do=copyCode]');
  assert.match(await page.innerText('.copy-note'),/長按/);
  assert.ok(await page.locator('#backup-code').evaluate(t=>t.selectionStart===0&&t.selectionEnd===t.value.length));
  await cancel();

  await click('[data-do=restore]');
  for(const bad of [code.slice(0,-8),code.slice(0,9)+(code[9]==='A'?'B':'A')+code.slice(10),'  \n','']){
    await preview(bad);
    assert.equal(await page.innerText('#restore-error'),'這段備份碼不完整，請整段重新複製。');
    assert.equal(await count(confirm),0);
    assert.deepEqual(await get(),before);
  }
  await check('error');
  await cancel();
  assert.ok(await codeOf()===code);

  // 清除舊進度，在開場頁重新匯入。對照所有存檔欄位。
  await click('[data-do=wipe]');
  await click('[data-do=wipe]');
  assert.equal(await count('.cover'),1);
  assert.equal((await get()).plays,0);
  await click('.cover [data-do=restore]');
  await preview('  '+code.slice(0,25)+'\n'+code.slice(25)+'  ');
  assert.equal(await count('.progress-table thead th'),2);
  await click(confirm);
  assert.deepEqual(await get(),before);
  await page.reload();
  assert.deepEqual(await get(),before);
  assert.equal(await count('.pack-strip'),1);

  const second=await newDevice();
  await second.locator('.cover [data-do=restore]').click();
  await preview(code,second);
  assert.equal(await second.innerText('.replace-note'),'確認後就能接著玩。');
  await check('transfer',second);
  await second.locator(confirm).click();
  assert.equal(await second.locator('.cover').count(),0);
  assert.equal(await second.locator('.pack-strip').count(),1);
  assert.deepEqual(await get(second),before);
  await second.close();
  console.log(width,'新玩家引導、複製與手動備用、錯誤碼、清除及跨裝置還原通過');

  // 模擬一份較舊的備份。預覽與失敗都不能改寫目前會話或中途的對戰。
  const older=await page.evaluate(()=>{
    const s=Save.fresh();
    s.seen=1;s.snd=0;s.goals={0:[1,1,0]};s.plays=1;
    Pack.tick(s,'2026-12-25');
    return Save.toCode(s);
  });
  await click('[data-do=launch]');
  await click('.hand .sv');
  await rules();
  await click('[data-do=restore]');
  await preview(older);
  assert.deepEqual(await page.locator('.progress-table td').allTextContents(),['4','3','25','16','5','2','1','0']);
  assert.match(await page.innerText('#progress'),/會蓋掉這台裝置現在的進度，不能復原/);
  await check('confirm');
  await cancel();
  assert.deepEqual(await get(),before);
  assert.ok(await codeOf()===code);
  await click('[data-do=restore]');
  await preview(older);
  await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(){Storage.prototype.setItem=set;throw Error('quota')};
  });
  await click(confirm);
  assert.match(await page.innerText('#restore-error'),/儲存失敗/);
  assert.deepEqual(await get(),before);
  await cancel();
  assert.ok(await codeOf()===code);
  await click('.back button');
  assert.equal(await count('.hand [aria-pressed=true]'),1);
  await rules();
  await click('[data-do=restore]');
  await preview(older);
  await click(confirm);
  assert.equal(await count('.back'),0);
  assert.equal(await count('.pack-strip'),1);
  assert.deepEqual([(await get()).plays,(await get()).pk.n],[1,2]);

  // 同數量但不同卡的兩份進度。先讓舊推薦留在快取，再復原，不能重用。
  await fillDevice(true);
  const other=await get();
  await rules();
  const otherCode=await codeOf();
  await fillDevice(false);
  const auto=async()=>{
    await click('#bar [data-go=journey]');
    await click('[data-st="0"]');
    await click('[data-do=auto]');
    await click('#dlg [data-do=close]');
    return (await get()).deck;
  };
  const first=await auto();
  assert.equal(other.heroes.length,before.heroes.length);
  assert.equal(other.own.length,before.own.length);
  assert.ok(first.heroes.some(h=>!other.heroes.includes(h))||first.deck.some(v=>!other.own.includes(v)));
  await rules();
  await click('[data-do=restore]');
  await preview(otherCode);
  await click(confirm);
  const newDeck=await auto();
  assert.ok(newDeck.heroes.every(h=>other.heroes.includes(h)));
  assert.ok(newDeck.deck.every(v=>other.own.includes(v)));
  console.log(width,'取消、儲存失敗、中途牌局、跨日及自動配牌快取通過');

  // 裝備更新時的可點區域，連同左右按鈕及下方燈列一起檢查。
  await fillDevice(false);
  await page.evaluate(()=>{
    const create=Duel.create;
    Duel.create=(me,foe,adv)=>{
      const g=create(me,foe,adv,0,{fix:1});
      g.p[1].lamps=2;
      return g;
    };
  });
  await click('[data-do=launch]');
  for(const w of width===390?[320,360,390]:[width]){
    await page.setViewportSize({width:w,height:viewport.height});
    await check('charm');
    const fit=await page.evaluate(()=>{
      const rect=q=>document.querySelector(q).getBoundingClientRect();
      const b=rect('.use-charm');
      return {height:b.height,clear:b.left>=rect('.round h1').right&&
        b.right<=rect('.quit').left&&b.bottom<=rect('.counts').top&&
        b.top>=rect('#bar').bottom,enabled:!document.querySelector('.use-charm').disabled};
    });
    assert.ok(fit.height>=44&&fit.clear&&fit.enabled,JSON.stringify({w,...fit}));
  }

  // 從第一回合走到真實結算。指定決勝一手，讓所有模式都能按「再打一次」。
  // 主動方由傳入的 first 和 Duel.create 決定，包含初局沒指定先手的情形。
  async function replay(kind){
    await page.evaluate(kind=>{
      const s=Save.fresh();
      s.snd=0;
      if(kind!=='free'){s.seen=1;s.goals={0:[1,1,1],1:[1,1,1]}}
      localStorage.setItem(Save.KEY,JSON.stringify(Save.pack(s)));
    },kind);
    await page.reload();
    if(kind==='day')await click('#bar [data-go=daily]');
    if(kind==='stage'||kind==='expert'){
      await click('#bar [data-go=journey]');
      await click('[data-st="1"]');
    }
    await page.evaluate(()=>{
      const create=Duel.create;
      window.openers=[];
      Duel.create=(me,foe,adv,first)=>{
        const g=create(Game.T0.me,Game.T0.foe,0,first,{fix:1});
        window.openers.push({specified:first??null,actual:g.at});
        g.p[0].hand=[20];g.p[0].heroes[1].up=1;
        g.p[1].hand=[3];g.p[1].lamps=g.goal-1;
        g.p[1].heroes.slice(1).forEach(x=>x.out=1);
        return g;
      };
    });
    await click(({free:'[data-do=launch]',day:'[data-do=day]',stage:'[data-play="1"]',expert:'[data-x="1"]'})[kind]);
    for(let game=0;game<3;game++){
      const opener=await page.evaluate(()=>window.openers.at(-1).actual);
      assert.equal(await page.innerText('.phase'),opener===0?'出招':'接招');
      await click('[data-h="1"]');
      await click('.hand .sv');
      await click('[data-do=fight]');
      await click('#ok');
      assert.equal(await count('.end'),1);
      if(game<2)await click('[data-do=again]');
    }
    const rounds=await page.evaluate(()=>window.openers);
    const first=rounds[0].actual;
    if(kind==='free'||kind==='stage'){
      assert.equal(rounds[0].specified,null);
      assert.deepEqual(rounds.map(x=>x.actual),[first,1-first,first]);
    }else{
      const fixed=kind==='expert'?0:first;
      assert.deepEqual(rounds.map(x=>x.specified),[fixed,fixed,fixed]);
      assert.deepEqual(rounds.map(x=>x.actual),[fixed,fixed,fixed]);
    }
    await click(home);
    assert.equal(await count('.pack-strip'),1);
    await check();
  }
  for(const mode of ['free','day','stage','expert'])await replay(mode);
  await page.close();
  assert.deepEqual(errors,[]);
  console.log(width,'錦囊點擊範圍、自由與旅程輪流、每日練習及第 2 關高手固定先手通過');
}


// 在測試瀏覽器觀察引擎產生的題目，正式網頁不需要把正解寫進 DOM。
async function verifyMemory(browser,width) {
  const errors=[],page=await browser.newPage({
    viewport:{width,height:width===390?844:900},timezoneId:'Asia/Taipei'
  });
  page.setDefaultTimeout(10000);
  const date=async day=>{
    await page.clock.setFixedTime(new Date(day+'T04:00:00Z'));
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  };
  const get=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(Save.KEY)));
  const count=q=>page.locator(q).count();
  const click=q=>page.locator(q).first().click();
  const dialog=()=>page.innerText('#dlg');
  const album=()=>click('#bar [data-go=album]');
  const card=i=>click(`[data-vd="${i}"]`);
  const action=async k=>click(`${await count('#dlg[open]')?'#dlg':'#app'} [data-do="memory${k}"]`);
  const close=()=>click('#dlg [data-do=close]');
  const failSave=()=>page.evaluate(()=>{
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(){Storage.prototype.setItem=original;throw Error('quota')};
  });
  async function check(name) {
    await page.evaluate(()=>document.fonts.ready);
    assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      'dialog[open],.memo-strip,.memory,.memo-body,.memo-slots,.memo-choices,.memo-meter,.memo-form,.vc'
    )].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.tagName)),[],name);
    if(name&&process.env.JF_SHOTS){
      const dir=process.env.JF_SHOTS;
      require('node:fs').mkdirSync(dir,{recursive:true});
      await page.mouse.move(1,1);
      await page.screenshot({path:path.join(dir,`${width}-${name}.jpg`),quality:91,animations:'disabled'});
    }
  }
  async function reload() {
    await page.reload();
    await page.evaluate(()=>{
      window.trace={reviews:0,puzzles:0,saved:[]};
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){
        if(key===Save.KEY&&trace.reviews){
          trace.saved.push({pt:JSON.parse(value).pk.pt,stillPlaying:!!document.querySelector('#dlg .memo-slots')});
        }
        return write.call(this,key,value);
      };
      const {puzzle,review,source}=Memo, {quiz}=Game;
      Memo.puzzle=(...args)=>{trace.puzzles++;return trace.p=puzzle(...args)};
      Memo.review=(...args)=>{trace.reviews++;return review(...args)};
      Memo.source=(...args)=>trace.source=source(...args);
      Game.quiz=(...args)=>trace.quiz=quiz(...args);
    });
  }
  // 逐格驗證標點與已排短句。未排部分在畫面、DOM、無障礙樹都只能是空白。
  async function blanks(hard) {
    const {text,expected,answer,hidden,n,at}=await page.evaluate(()=>{
      const {show,at,i}=trace.p,box=document.querySelector('.memo-slots');
      const expected=show.map(({a,x,z},j)=>a+(j<at?x:'')+z).join('');
      const hidden=show.slice(at).map(v=>v.x).filter(x=>!expected.includes(x));
      return {text:box.textContent,expected,answer:CARDS[i].t,hidden,n:show.length,at};
    });
    assert.equal(text,expected);
    assert.equal(await count('.memo-gap'),n-at);
    assert.equal(await count('[data-do=memoryTap]'),n+(hard?2:0));
    const area=page.locator('.memory');
    const content=await area.evaluate(el=>{
      const copy=el.cloneNode(true);
      copy.querySelector('.memo-choices').remove();
      return copy.outerHTML;
    });
    const ax=await page.locator('.memo-slots').ariaSnapshot();
    assert.ok(!(await area.innerText()).includes(answer));
    for(const x of hidden)assert.ok(!content.includes(x)&&!ax.includes(x),x);
    assert.equal(await count('.memo-choices [aria-label],.memo-choices [title]'),0);
    if(hard)assert.equal(await count('.memory .memo-ref'),0);
    await check();
  }
  const choose=async (type,correct)=>{
    const k=await page.evaluate(({type,correct})=>{
      const q=trace[type];
      return q.opt.findIndex(x=>(x===q.a)===correct);
    },{type,correct});
    await click(`[data-do=memory${type==='quiz'?'Silver':'Source'}][data-k="${k}"]`);
  };
  const taps=(correct=true,limit=20)=>page.evaluate(({correct,limit})=>{
    const p=trace.p;
    for(let n=0;n<limit&&!p.fail&&!p.done;n++){
      const k=p.tiles.findIndex(t=>!t.used&&(t.x===p.show[p.at].x)===correct);
      document.querySelector(`[data-do=memoryTap][data-k="${k}"]`).click();
    }
  },{correct,limit});
  const john='約翰福音 14:27',lamp='詩篇 119:105',grace='哥林多前書 15:10';
  await date('2026-12-29');
  await openLocal(page,errors);
  const [i,j,k]=await page.evaluate(refs=>{
    const s=Save.fresh();
    s.seen=1;s.plays=4;s.snd=0;
    localStorage.setItem(Save.KEY,JSON.stringify(Save.pack(s)));
    return refs.map(Save.ix);
  },[grace,john,lamp]);
  await reload();
  await album();
  await card(i);
  assert.equal(await page.innerText('[data-do=memoryCard]'),'先接對一句');
  await action('Card');
  await choose('quiz',false);
  assert.deepEqual((await get()).silver,[]);
  await action('Card');
  await failSave();
  await choose('quiz',true);
  assert.match(await dialog(),/儲存失敗/);
  await close();
  await card(i);
  await action('Card');
  await choose('quiz',true);
  assert.deepEqual((await get()).silver,[grace]);
  assert.match(await dialog(),/得到銀卡/);
  await action('Card');
  await blanks(false);
  await taps(true,2);
  await blanks(false);
  await check('gold-puzzle');
  await taps(false,1);
  assert.match(await dialog(),/再試試/);
  await taps(false);
  assert.equal(await page.innerText('.memo-text'),await page.evaluate(i=>CARDS[i].t,i));
  assert.match(await dialog(),/重來/);
  assert.deepEqual((await get()).gold,[]);
  await check('retry');
  await action('Card');
  assert.deepEqual(await page.evaluate(()=>[trace.puzzles,trace.p.at,trace.p.wrong]),[2,0,0]);
  await failSave();
  await taps();
  assert.match(await dialog(),/儲存失敗/);
  assert.deepEqual((await get()).gold,[]);
  await close();
  await card(i);
  await action('Card');
  await taps();
  assert.match(await dialog(),/得到金卡/);
  await check('gold-earned');
  const earned=await get();
  assert.deepEqual([earned.gold,earned.silver,earned.mem.v[grace].d],[[grace],[],'2026-12-30']);
  await reload();
  assert.equal(await count('.memo-strip'),0);
  console.log(width,'普卡、銀卡、重排、金卡、讀屏防洩題與儲存失敗回復通過');

  // 一份尚無複習資料的舊存檔。四張金卡只排三節，另一節隔天還在。
  const old=[grace,john,lamp,'以賽亞書 41:10'];
  await page.evaluate(gold=>{
    const o=JSON.parse(localStorage.getItem(Save.KEY));
    delete o.mem;o.gold=gold;
    localStorage.setItem(Save.KEY,JSON.stringify(o));
  },old);
  await reload();
  assert.deepEqual((await get()).gold,old);
  assert.equal(await count('.memo-strip'),0);
  await date('2026-12-30');
  const start=await get();
  assert.deepEqual(start.mem.q,old.slice(0,3));
  assert.match(await page.innerText('.memo-strip'),/今天背 3 節，約一分鐘。/);
  await page.evaluate(()=>scrollTo(0,0));
  await check('memory-home');
  await click('#bar [data-go=daily]');
  assert.equal(await count('.memo-strip'),1);
  await action('Daily');
  await blanks(true);
  await taps(false);
  assert.deepEqual((await get()).mem.q,[john,lamp,grace]);
  assert.match(await dialog(),/排到最後/);
  assert.equal(await page.evaluate(()=>trace.reviews),1);
  await action('Daily');
  await blanks(true);
  await taps(true,2);
  await blanks(true);
  await check('daily-puzzle');
  await taps();
  const partial=await get();
  assert.deepEqual([partial.mem.q,partial.pk.pt,partial.mem.v[john].ok],[[lamp,grace],0,1]);
  assert.match(await dialog(),/記住了/);
  assert.equal(await page.evaluate(()=>trace.source.full),0);
  assert.match(await dialog(),/在哪一卷書/);
  assert.ok((await page.locator('[data-do=memorySource]').allTextContents()).every(x=>!/[0-9]/.test(x)));
  await check('remembered');
  await choose('source',false);
  assert.ok((await dialog()).includes(john));
  assert.deepEqual(await get(),partial);
  await action('Daily');
  await taps(true,1);
  await reload();
  assert.deepEqual(await get(),partial);
  await action('Daily');
  assert.equal(await page.evaluate(()=>trace.p.i),k);
  await taps();
  await choose('source',true);
  await action('Daily');
  const before=await get();
  await failSave();
  await taps();
  assert.match(await dialog(),/儲存失敗/);
  assert.deepEqual(await get(),before);
  await close();
  await action('Daily');
  assert.equal(await page.evaluate(()=>trace.p.i),i);
  await taps();
  assert.match(await dialog(),/今天複習完成/);
  assert.match(await dialog(),/技能點 \+1/);
  assert.equal(await page.evaluate(()=>trace.source.full),0);
  const end=await get();
  assert.deepEqual(await page.evaluate(()=>trace.saved.at(-1)),{pt:1,stillPlaying:true});
  assert.deepEqual([end.mem.q,end.pk.pt,end.mem.paid,end.mem.v[grace].ok],[[],1,1,0]);
  await check('memory-end');
  await reload();
  assert.deepEqual(await get(),end);
  assert.equal(await count('.memo-strip'),0);
  console.log(width,'舊金卡、每日上限、背錯重排、重整續背、兩種出處題與只給一次點數通過');

  // 自選挑戰答錯不扣分，成功後的出處和記號會保留。
  await album();
  await card(i);
  assert.equal(await count('#dlg [data-do=memoryName]'),0);
  await close();
  for(const [id,text] of [[j,john],[k,'詩119:105']]){
    await card(id);
    assert.equal(await count('#dlg .memo-seal'),1);
    await action('Name');
    assert.equal(await count('.memory .memo-ref'),0);
    if(id===j){
      await page.fill('#memo-ref','詩篇 1:1');
      await click('.memo-form button');
      assert.deepEqual(await get(),end);
      await action('Name');
    }
    await page.fill('#memo-ref',text);
    await page.press('#memo-ref','Enter');
    assert.match(await dialog(),/變成金色/);
    await close();
  }
  await reload();
  await album();
  for(const id of [j,k]){
    assert.equal(await count(`[data-vd="${id}"] .memo-ref.named`),1);
    assert.equal(await count(`[data-vd="${id}"] .memo-seal`),1);
  }
  await card(j);
  await check('named');
  await close();

  // 日期更新後同一節也可能仍在隊首，舊題完成不能扣掉新題或領點。
  await date('2026-12-31');
  await click('#bar [data-go=home]');
  assert.deepEqual((await get()).mem.q,[old[3],grace]);
  await action('Daily');
  await taps();
  await choose('source',true);
  await action('Daily');
  await taps(true,1);
  await date('2027-01-01');
  const midnight=await get();
  assert.deepEqual([midnight.mem.q,midnight.pk.pt],[[grace],1]);
  await taps();
  assert.match(await dialog(),/題目已更新/);
  assert.deepEqual(await get(),midnight);
  await action('Daily');
  await taps();
  assert.deepEqual([(await get()).mem.q,(await get()).pk.pt],[[],2]);
  await reload();
  assert.equal((await get()).pk.pt,2);
  assert.equal(await count('.memo-strip'),0);

  await date('2027-01-02');
  await action('Daily');
  assert.equal(await page.evaluate(()=>trace.p.i),j);
  await taps();
  assert.equal(await page.evaluate(()=>trace.source.full),1);
  assert.match(await dialog(),/經文的出處/);
  assert.ok((await page.locator('[data-do=memorySource]').allTextContents()).every(x=>x.includes(':')));
  await check('full-source');

  // 從開場直接進圖鑑的人，也能在開場複習，還原前也看得到覆蓋警告。
  const code=await page.evaluate(i=>{
    const s=Save.fresh();
    s.gold=[i];
    localStorage.setItem(Save.KEY,JSON.stringify(Save.pack(s)));
    return Save.toCode(Save.fresh());
  },k);
  await reload();
  await date('2027-01-03');
  assert.equal(await count('.cover .memo-strip'),1);
  await check();
  await click('.cover [data-do=restore]');
  await page.fill('#restore-code',code);
  await click('[data-do=previewCode]');
  assert.match(await page.innerText('.replace-note'),/會蓋掉/);
  await click('[data-do=cancelProgress]');
  await action('Daily');
  await blanks(true);
  await page.close();
  assert.deepEqual(errors,[]);
  console.log(width,'出處全名、簡寫、金色記號與跨午夜同節重排通過');
}

// 只固定決勝一手和測試存檔。兌換、翻面與過關獎勵走遊戲原本的引擎。
async function verifyMoments(browser,width) {
  const errors=[],page=await browser.newPage({
    viewport:{width,height:width===390?844:900},timezoneId:'Asia/Taipei',reducedMotion:'reduce'
  });
  page.setDefaultTimeout(12000);
  await page.clock.setFixedTime(new Date('2027-02-12T03:00:00Z'));
  await openLocal(page,errors);
  const click=q=>page.locator(q).first().click(), count=q=>page.locator(q).count();
  const get=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(Save.KEY)));
  const go=key=>click(`#bar [data-go=${key}]`);
  const act=key=>click(`[data-do=${key}]`);
  const failSave=()=>page.evaluate(()=>{
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(){Storage.prototype.setItem=original;throw Error('quota')};
  });
  async function check(name) {
    await page.evaluate(()=>document.fonts.ready);
    assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(
      'dialog[open],.scene-page,.scene-text,.look-list,.look-preview,.look-info,.sample-card,.pack-shop,.rules-page,.album-tools,.deckline .sv,.pw'
    )].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.tagName)),[],name);
    if(name&&process.env.JF_SHOTS){
      const dir=process.env.JF_SHOTS;
      require('node:fs').mkdirSync(dir,{recursive:true});
      await page.mouse.move(1,1);
      await page.screenshot({path:path.join(dir,`${width}-${name}.jpg`),quality:91,animations:'disabled',fullPage:name==='rules'||name==='hand-first'});
    }
  }
  async function seed(pt,full=false) {
    await page.evaluate(({pt,full})=>{
      const s=Save.fresh();
      s.seen=1;s.snd=0;s.plays=8;s.pk.pt=pt;
      for(let k=0;k<9;k++)s.goals[k]=[1,1,1];
      if(full){s.own=Duel.C.map((_,i)=>i);s.heroes=Object.keys(Duel.H)}
      localStorage.setItem(Save.KEY,JSON.stringify(Save.pack(s)));
    },{pt,full});
    await page.reload();
  }
  async function stage(k,win=true) {
    await go('journey');
    await click(`[data-st="${k}"]`);
    await page.evaluate(win=>{
      const create=Duel.create;
      Duel.create=()=>{
        Duel.create=create;
        const g=create(Game.T0.me,Game.T0.foe,0,1,{fix:1});
        g.p[0].hand=win?[46,20,36,10,15]:[20,46,36,10,15];
        g.p[1].hand=[win?20:3];
        g.p[1].heroes.slice(1).forEach(x=>x.out=1);
        g.p[win?0:1].lamps=g.goal-1;
        return g;
      };
    },win);
    await click(`[data-play="${k}"]`);
    await click('[data-h="0"]');
    assert.equal(await count('.hand [data-light]'),k<2?5:0);
    if(k<2)assert.ok(await page.locator('.hand .sv').evaluateAll(cards=>cards.every(c=>{
      const on=c.querySelector('.on b'),dim=[...c.querySelectorAll('.pw .dim b')];
      return c.querySelectorAll('.pw .on').length===1&&dim.length===3&&
        on.closest('.on').classList.contains('k'+c.dataset.light)&&
        dim.every(d=>d.getBoundingClientRect().height>0&&parseFloat(getComputedStyle(d).fontSize)<parseFloat(getComputedStyle(on).fontSize));
    })));
    await click('.hand .sv');
  }
  const dismiss=async()=>{
    await click('.turn-scene .dismiss');
    await page.locator('.turn-scene').waitFor({state:'detached'});
  };
  const fight=async()=>{await act('fight');await click('#ok')};
  async function scene(id,n,shot) {
    await page.locator(`#story[open] [data-scene="${n}"]`).waitFor();
    const expected=await page.evaluate(({id,n})=>{
      const card=n===3?Duel.C.find(c=>c.sig===id):MOMENTS[id][n];
      return [Duel.H[id][n<2?'a':'b'],card.t,card.ref];
    },{id,n});
    assert.deepEqual(await page.locator('#story h2,#story p,#story small').allTextContents(),expected);
    assert.equal(await count(`#story .scene-page.${id}${n<2?0:1} .actor`),1);
    await check(shot);
  }
  const locked=async key=>assert.equal(await count(`[data-go=${key}]`),0);
  const fresh=async key=>assert.equal(await count(`[data-go=${key}] .new-tab`),1);
  for(const key of ['daily','album','deck','skills','looks'])await locked(key);
  await go('rules');
  assert.equal(await count('.five>div'),4);
  assert.equal(await count('.rules-page>.why h3'),3);
  assert.equal(await count('.rule-more[open]'),0);
  assert.match(await page.innerText('.edition-note'),/1919/);
  for(const key of ['backup','restore','wipe'])assert.ok(await page.isVisible(`[data-do=${key}]`));
  await check('rules');
  await click('.rule-more summary');
  assert.ok((await page.innerText('.rule-more')).includes(await page.evaluate(()=>Duel.C[Save.ix('箴言 27:17')].t)));
  await stage(0,false);
  await page.evaluate(()=>scrollTo(0,0));
  await check('hand-first');
  await fight();
  assert.equal(await count('.flip-hint'),1);
  await dismiss();
  await fresh('daily');await fresh('album');await locked('deck');
  await go('album');
  await locked('looks');await locked('skills');
  await page.reload();
  assert.equal(await count('#bar [data-go=album] .new-tab'),0);
  await fresh('daily');await locked('deck');
  await stage(0);
  await act('fight');
  const beforeWin=await get();
  await failSave();
  await click('#ok');
  assert.equal(await count('#story[open]'),0);
  assert.deepEqual(await get(),beforeWin);
  await act('retryResult');
  await scene('abraham',0,'moment-1');
  const won=await get();
  assert.ok(won.heroes.includes('abraham')&&won.goals[0][0]);
  const firstRewards=await page.evaluate(()=>Game.STAGES[0].get.slice(0,2).map(Save.rf));
  assert.ok(firstRewards.every(ref=>won.own.includes(ref)));
  assert.equal(await count('.end'),0);
  for(let n=1;n<=3;n++){
    await act('nextStory');
    await scene('abraham',n,n===3?'moment-verse':`moment-${n+1}`);
  }
  await click('.scene-nav [data-do=endStory]');
  assert.equal(await count('.end'),1);
  await fresh('deck');
  await go('deck');
  assert.equal(await count('#bar [data-go=deck] .new-tab'),0);
  await stage(0);
  await fight();
  assert.equal(await count('.flip-hint'),0);
  await dismiss();
  assert.equal(await count('#story[open]'),0);
  assert.equal(await count('.end'),1);

  // 第二關在第一張跳過，第三關播到一半重整，兩者都必須保存首次獎勵。
  for(const [k,id] of [[1,'sarah'],[2,'israel']]){
    await stage(k);
    await fight();await dismiss();await scene(id,0);
    const earned=await get();
    assert.ok(earned.heroes.includes(id)&&earned.goals[k][0]);
    const rewards=await page.evaluate(k=>Game.STAGES[k].get.slice(0,2).map(Save.rf),k);
    assert.ok(rewards.every(ref=>earned.own.includes(ref)));
    if(k===1){await click('.scene-top [data-do=endStory]');assert.equal(await count('.end'),1)}
    else{await act('nextStory');await scene(id,1)}
    await page.reload();
    assert.deepEqual(await get(),earned);
  }
  await go('album');
  await locked('looks');await locked('skills');
  // 新版存檔即使還在引導途中，從其他裝置還原時也應完整開放。
  const earlyCode=await page.evaluate(()=>Save.toCode(Save.unpack(JSON.parse(localStorage.getItem(Save.KEY)))));
  await go('daily');
  // 預先排入一包額外包，實際開到重複的經文後才解鎖。
  await page.evaluate(()=>{
    const s=Save.unpack(JSON.parse(localStorage.getItem(Save.KEY)));
    Pack.bonus(s);
    localStorage.setItem(Save.KEY,JSON.stringify(Save.pack(s)));
  });
  await page.reload();
  await page.evaluate(()=>{
    const open=Pack.open;
    Pack.open=(s,d)=>open(s,d,()=>0);
  });
  await act('openPack');
  await act('leavePack');
  await go('album');
  await fresh('looks');await fresh('skills');
  await click('[data-go=looks]');
  await go('album');
  assert.equal(await count('[data-go=looks] .new-tab'),0);
  console.log(width,'新分頁、規則、手牌、翻面提示、首次過關、略過與重整通過');

  await go('rules');
  await act('wipe');await act('wipe');
  await click('.cover [data-do=restore]');
  await page.fill('#restore-code',earlyCode);
  await act('previewCode');await act('confirmRestore');
  await page.reload();
  await go('album');
  for(const key of ['daily','album','deck','skills','looks'])assert.ok(await count(`[data-go=${key}]`));
  assert.equal(await count('.new-tab'),0);

  // 舊存檔即使沒點數，仍有所有頁面。兌換限制由引擎決定。
  const wallet=async()=>{
    await go('album');await click('.skill-link');
  };
  await seed(0);await wallet();
  assert.ok(await page.isDisabled('[data-do=buyPack]'));
  assert.match(await page.innerText('.pack-shop'),/不足/);
  await seed(90,true);await wallet();
  assert.ok(await page.isDisabled('[data-do=buyPack]'));
  assert.match(await page.innerText('.pack-shop'),/收齊/);
  await seed(90);await wallet();
  const old=await get();
  await act('buyPack');await failSave();await act('confirmPack');
  assert.match(await page.innerText('#pack-panel'),/無法儲存/);
  assert.deepEqual(await get(),old);
  await act('leavePack');await act('buyPack');await act('confirmPack');
  const bought=await get();
  assert.deepEqual([bought.pk.pt,bought.pk.bd,bought.pk.x],[old.pk.pt-await page.evaluate(()=>Pack.BUY),'2027-02-12',1]);
  await check('pack-buy');
  await page.reload();
  assert.deepEqual(await get(),bought);
  assert.equal(await count('.pack-strip [data-do=openPack]'),1);
  await wallet();
  assert.ok(await page.isDisabled('[data-do=buyPack]'));
  await page.clock.setFixedTime(new Date('2027-02-13T03:00:00Z'));
  await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  assert.ok(await page.isEnabled('[data-do=buyPack]'));
  await go('album');await click('[data-go=looks]');
  const products=await page.evaluate(()=>Object.entries(Look.LOOKS));
  assert.equal(products.length,11);
  let current;
  for(const [id,item] of products){
    if(item.slot!==current){
      await click(`[data-slot=${item.slot}]`);
      current=item.slot;
    }
    await click(`.look-list [data-look=${id}]`);
    assert.equal(await page.innerText('.look-info h2'),item.n);
    assert.equal(await page.innerText('.look-info span'),item.ref);
    assert.equal(await count(`.preview-art [data-${item.slot}=${id}]`),1);
    const before=await get();
    if(id==='olive'){
      await act('buyLook');await failSave();await act('confirmLook');
      assert.deepEqual(await get(),before);
      assert.match(await page.innerText('#pack-panel'),/無法儲存/);
      await act('leavePack');
    }
    await page.evaluate(()=>scrollTo(0,0));
    await check(['olive','bush','rainbow'].includes(id)?'look-'+item.slot:null);
    await act('buyLook');await act('confirmLook');
    const after=await get();
    assert.equal(after.pk.pt,before.pk.pt-item.cost);
    assert.equal(after.look.on[item.slot],id);
    assert.ok(after.look.own.includes(id));
    await act('wearLook');
    assert.equal((await get()).look.on[item.slot],null);
    await act('wearLook');
    assert.deepEqual(await get(),after);
  }
  const saved=await get();
  const on=saved.look.on;
  await page.reload();
  assert.deepEqual(await get(),saved);
  await go('album');
  assert.ok(await count(`.vc [data-frame=${on.frame}]`));
  await click('[data-hd=peter]');
  assert.equal(await count(`#dlg [data-base=${on.base}]`),1);
  await click('#dlg [data-do=close]');
  await go('rules');
  await act('backup');
  const code=await page.inputValue('#backup-code');
  await act('cancelProgress');
  await act('wipe');await act('wipe');
  await locked('album');
  await click('.cover [data-do=restore]');
  await page.fill('#restore-code',code);
  await act('previewCode');await act('confirmRestore');
  assert.deepEqual((await get()).look,saved.look);
  assert.equal(await count('#bar .new-tab'),0);
  await stage(0,false);
  assert.equal(await count(`.field .left [data-base=${on.base}]`),1);
  assert.equal(await count('.field .right [data-base],.theirteam [data-frame]'),0);
  assert.equal(await count(`.hand [data-frame=${on.frame}]`),5);
  assert.equal(await count('.hand .sv[aria-pressed=true] .card-trim:visible'),0);
  await check();
  await fight();
  assert.equal(await count(`.turn-art [data-turn=${on.turn}]`),1);
  assert.equal(await page.locator('.turn-art [data-turn] svg').evaluate(el=>getComputedStyle(el).animationName),'none');
  await check('turn-look');
  await dismiss();
  await stage(9);
  await fight();
  assert.equal(await count('.turn-art [data-turn],.turn-art [data-base]'),0);
  await dismiss();
  await scene('paul',0);
  await click('.scene-top [data-do=endStory]');
  assert.equal((await get()).goals[9][0],1);
  console.log(width,'額外卡包限制、11 款預覽與套用、備份、自己與對手的外觀、第十關保羅通過');

  // 圖鑑逐一重看，不改存檔，三幕和本命經文連同出處都逐字比對。
  await seed(0,true);
  await go('album');
  const unmoved=await get();
  for(const id of await page.evaluate(()=>Object.keys(MOMENTS))){
    await page.evaluate(id=>{
      document.querySelector(`[data-hd="${id}"]`).click();
      document.querySelector('[data-do=replayStory]').click();
    },id);
    for(let n=0;n<4;n++){
      await scene(id,n);
      await page.evaluate(()=>document.querySelector('.scene-nav button').click());
    }
    await page.evaluate(()=>document.querySelector('#dlg').close());
  }
  assert.deepEqual(await get(),unmoved);
  await page.close();
  assert.deepEqual(errors,[]);
  console.log(width,'12 位人物的三幕原文、出處與 1919 年和合本本命經文通過');
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for(const width of [390,1200]){
      await verifyMoments(browser,width);
      await verifyMemory(browser,width);
      await verifyProgress(browser,width);
      const page=await browser.newPage({viewport:{width,height:width===390?844:900},timezoneId:'Asia/Taipei'});
      page.setDefaultTimeout(10000);
      await verify(page);
      await page.close();
      console.log(width,'第一至四批介面全數通過。');
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
