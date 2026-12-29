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

  // fonts.check 不能排除系統字型代打，直接查瀏覽器實際繪製的八個字。
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  for (const family of ['Hei','Sung']) {
    await page.evaluate(async family => {
      const el=document.createElement('span');
      el.id='font-check';
      el.textContent='招冠皇頂檔核《》';
      el.style.font='700 24px '+family;
      document.body.append(el);
      await document.fonts.ready;
    },family);
    const {root}=await cdp.send('DOM.getDocument');
    const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#font-check'});
    const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
    assert.equal(fonts.length,1);
    assert.ok(fonts[0].isCustomFont && fonts[0].familyName.includes(family));
    assert.equal(fonts[0].glyphCount,8);
    await page.locator('#font-check').evaluate(el=>el.remove());
  }
  await cdp.detach();

  async function checkHand(n) {
    assert.equal(await count('.hand [aria-pressed=false] .vt'), n);
    assert.ok(await page.locator('.hand .sv').evaluateAll(cards => cards.every(card => {
      const verse = card.querySelector('.vt'), rect = verse.getBoundingClientRect();
      const line = parseFloat(getComputedStyle(verse).lineHeight);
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
  assert.deepEqual(errors,[]);
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(6000);
    await verify(page);
    console.log('兩套字型、手機手牌、雙方翻面、高手皇冠、重新載入與人物圖鑑通過。');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
