'use strict';
// TUT-LIVE-01/02: real input, local SDK mock only, never physical-device proof.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),base='687257d54aa014e5c55a21c2c2d78fd078b1e981',out=process.env.MOQI_OVERLAY_OUT;
assert(out);fs.mkdirSync(out,{recursive:true});
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD'),process.env.GITHUB_SHA);
assert.deepEqual(git('diff','--name-only',base,'HEAD').split('\n').sort(),['app.js','ui-clarity.css','index.html','tests/p2-visual-audit/tutorial-live-browser.cjs'].sort());
let expectedIndex=cp.execFileSync('git',['show',base+':index.html'],{cwd:root,encoding:'utf8'});
for(const p of ['app.js','ui-clarity.css'])expectedIndex=expectedIndex.replace(p+'?v=git-'+git('rev-parse',base+':'+p),p+'?v=git-'+git('hash-object',p));
assert.equal(fs.readFileSync(path.join(root,'index.html'),'utf8'),expectedIndex);
const source=fs.readFileSync(path.join(root,'tests/host-create-browser.cjs'),'utf8'),marker='async function main(){',temp=path.join(root,'tests/.p2-live-temporary.cjs');
assert.equal(source.split(marker).length,2);
async function main(){
 const {webkit}=require('playwright'),results=[],failures=[],errors=[],out=process.env.MOQI_OVERLAY_OUT;
 const webkitMobileOnly=process.env.MOQI_TUT_LIVE_WEBKIT_MOBILE_ONLY==='1';
 const allowed=new Set(['index.html','app.js','styles.css','retro-mechanical.css','ui-clarity.css','emoji-compat.js','assets/white-dog-hd.svg','assets/white-dog-pixel-hd.svg','assets/white-dog.webp']);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{
 for(const [engine,kind] of [['webkit',webkit],['chromium',chromium]]){
  if(webkitMobileOnly&&engine!=='webkit')continue;
  const browser=await kind.launch(engine==='chromium'?{headless:true,args:['--no-sandbox']}:{headless:true});
  try{for(const theme of ['party','panel','minimal'])for(const width of [320,390,1280]){
   if(webkitMobileOnly&&width>=1000)continue;
   const mobile=width<1000,viewport={width,height:width===320?568:width===390?844:800};
   const context=await browser.newContext({viewport,screen:viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
   const page=await context.newPage(),label=engine+'-'+theme+'-'+width,entry={label,observations:[],samples:[]};
   results.push(entry);
   try{
    page.on('pageerror',e=>errors.push({label,error:String(e)}));
    page.on('dialog',d=>d.accept());
    await context.addInitScript(()=>{let seed=22127;Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};const gate=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};window.__hostMock={events:[],token:gate(),room:gate(),host:gate(),failRoom:false};});
    await context.route('**/*',route=>{
     const u=new URL(route.request().url()),p=u.pathname==='/'?'index.html':u.pathname.slice(1);
     if(u.origin===origin){
      if(p==='firebase-config.js')return route.fulfill({contentType:'text/javascript',body:'window.GAME_FIREBASE_CONFIG={apiKey:"mock-only",projectId:"demo-moqi-overlay",appId:"1:123:web:mock",authDomain:"localhost"};'});
      if(p==='app-check-config.js')return route.fulfill({contentType:'text/javascript',body:'window.GAME_APP_CHECK_SITE_KEY="mock-only";'});
      return allowed.has(p)?route.continue():route.abort();
     }
     const key=u.pathname.split('/').at(-1);
     if(u.origin==='https://www.gstatic.com'&&u.pathname==='/firebasejs/11.10.0/'+key&&Object.hasOwn(modules,key))return route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:modules[key]});
     return route.abort();
    });
    const action=a=>page.locator('[data-action="'+a+'"]').first();
    const press=async locator=>mobile?locator.tap():locator.click();
    const tap=a=>press(action(a));
    const settled=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const state=()=>page.evaluate(()=>{
     const rect=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};
     const mask=document.querySelector('.tutorial-viewport-backdrop'),guide=document.querySelector('.tutorial-guide'),target=document.querySelector('.tutorial-focus'),vv=visualViewport;
     const v={x:vv?.offsetLeft||0,y:vv?.offsetTop||0,w:vv?.width||innerWidth,h:vv?.height||innerHeight};
     const t=rect(target),m=rect(mask),s=mask&&getComputedStyle(mask);
     const targetVisible=t&&t.x>=v.x-1&&t.y>=v.y-1&&t.x+t.w<=v.x+v.w+1&&t.y+t.h<=v.y+v.h+1;
     const hit=targetVisible&&target.contains(document.elementFromPoint(t.x+t.w/2,t.y+t.h/2));
     return {viewport:v,scrollY,docHeight:document.documentElement.scrollHeight,docWidth:document.documentElement.scrollWidth,guide:rect(guide),target:t,mask:m,targetVisible,hit,targetAction:target?.dataset.action,step:guide?.dataset.tutorialStep,maskCount:document.querySelectorAll('.tutorial-viewport-backdrop').length,maskStyle:s&&{position:s.position,opacity:s.opacity,pointerEvents:s.pointerEvents,z:s.zIndex},guideZ:guide&&getComputedStyle(guide).zIndex,targetZ:target&&getComputedStyle(target).zIndex};
    });
    const checkMask=s=>{
     assert.equal(s.maskCount,1);assert.equal(s.maskStyle.position,'fixed');assert.equal(s.maskStyle.opacity,'0.6');assert.equal(s.maskStyle.pointerEvents,'none');
     assert(s.mask.x<=s.viewport.x&&s.mask.y<=s.viewport.y&&s.mask.x+s.mask.w>=s.viewport.x+s.viewport.w-1&&s.mask.y+s.mask.h>=s.viewport.y+s.viewport.h-1,'mask geometry '+JSON.stringify(s));
     assert(+s.guideZ>+s.maskStyle.z&&+s.targetZ>+s.maskStyle.z);
     assert(s.docWidth<=s.viewport.w+1,'horizontal overflow');
    };
    const checkText=async(step)=>{
     const info=await page.evaluate(()=>{
      const guide=document.querySelector('.tutorial-guide'),vv=visualViewport,v={x:vv?.offsetLeft||0,y:vv?.offsetTop||0,w:vv?.width||innerWidth,h:vv?.height||innerHeight};
      const inspect=e=>{if(!e)return null;const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {text:e.textContent,x,y,visible:r.width>0&&r.height>0&&r.left>=v.x-1&&r.right<=v.x+v.w+1&&r.top>=v.y-1&&r.bottom<=v.y+v.h+1,hit:e.contains(document.elementFromPoint(x,y)),checked:e.checked,disabled:e.disabled}};
      return {step:guide?.dataset.tutorialStep,kicker:inspect(guide?.querySelector('.tutorial-kicker')),title:inspect(guide?.querySelector('h2')),body:inspect(guide?.querySelector('p')),next:inspect(guide?.querySelector('[data-action="tutorial-continue"]')),skip:inspect(guide?.querySelector('[data-action="tutorial-skip-step"]')),check:inspect(document.getElementById('double')),power:inspect(document.querySelector('.powerup')),submit:inspect(document.querySelector('[data-action="submit"]')),timer:document.querySelector('#timer')?.getAttribute('aria-label')};
     });
     const expected=step==='double'?['雙倍王牌（選用）','每場只能用一次。猜中熱門或冷門時加倍，猜錯也會消耗；不加倍連勝分。你可以勾選，也可以保留。','4 / 8']:['確認送出才算完成','選好兩個答案後，按確認送出。畫面顯示答案已成功送達，才代表完成本題。','5 / 8'];
     assert.equal(info.step,step);assert(info.kicker.text.includes(expected[2]));
     assert.equal(info.title.text,expected[0]);assert.equal(info.body.text,expected[1]);
     for(const k of ['kicker','title','body'])assert(info[k].visible&&info[k].hit,'guide not fully visible '+step+' '+k+' '+JSON.stringify(info));
     assert.equal(info.timer,'教學暫停');
     if(step==='double'){assert(info.check.visible&&info.check.hit&&!info.check.disabled);assert(info.power.visible);assert(info.submit.disabled,'early submit must be disabled');assert(info.next.visible&&info.next.hit);}
     else assert(info.submit.visible&&info.submit.hit&&!info.submit.disabled);
     entry.observations.push({tag:'text-'+step,...info});
     console.log('TUT_LIVE_TEXT '+JSON.stringify({label,step,info}));
     return info;
    };
    const pointPress=async p=>mobile?page.touchscreen.tap(p.x,p.y):page.mouse.click(p.x,p.y);
    const doubleCheck=async(tag,leaveChecked=false,skip=false)=>{
     await settled();await page.waitForTimeout(200);
     const s=await state();checkMask(s);assert.equal(s.step,'double');assert(s.targetVisible&&s.hit);
     const info=await checkText('double');assert.equal(info.check.checked,false);
     await page.screenshot({path:path.join(out,label+'-'+tag+'-double.png'),animations:'disabled',scale:'css'});
     await pointPress(info.check);const checked=await checkText('double');assert.equal(checked.check.checked,true);
     if(!leaveChecked){await pointPress(checked.check);assert.equal((await checkText('double')).check.checked,false);}
     const final=await checkText('double');await pointPress(skip?final.skip:final.next);
    };
    const observe=async(tag,mustSee=true)=>{
     await settled();await page.waitForTimeout(200);
     const s=await state();entry.observations.push({tag,...s});checkMask(s);
     assert.equal(s.step,'submit');assert.equal(s.targetAction,'submit');
     if(mustSee){assert(s.targetVisible&&s.hit,'submit not visible/hittable without scrolling '+JSON.stringify(s));await checkText('submit');}
     return s;
    };
    // Screenshot the actual mask on/off/repeat, with identical geometry.
    // Each edge must have independent eligible outside pixels; guide/target
    // samples are accumulated across views, never silently ignored.
    const capture=async(tag)=>{
     await page.mouse.move(0,0);
     const freeze=await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important}'});
     try{
      await settled();await page.waitForTimeout(120);
      const s=await state();checkMask(s);
      const on=await page.screenshot({path:path.join(out,label+'-'+tag+'.png'),animations:'disabled',scale:'css'});
      const offRule=await page.addStyleTag({content:'body > .tutorial-viewport-backdrop{opacity:0!important}'});
      let off;try{await settled();await page.waitForTimeout(120);off=await page.screenshot({animations:'disabled',scale:'css'});}finally{await offRule.evaluate(e=>e.remove());}
      await settled();await page.waitForTimeout(120);
      const repeat=await page.screenshot({animations:'disabled',scale:'css'});
      const counts=await page.evaluate(async({on,off,repeat,s})=>{
       const decode=async data=>{const i=new Image();i.src='data:image/png;base64,'+data;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);return {w:c.width,h:c.height,p:x.getImageData(0,0,c.width,c.height).data}};
       const a=await decode(on),b=await decode(off),c=await decode(repeat),rect=(x,y,r,p)=>r&&x>r.x-p&&x<r.x+r.w+p&&y>r.y-p&&y<r.y+r.h+p;
       const n=Object.fromEntries(['outside','top','bottom','left','right','guide','target'].map(k=>[k,{pass:0,total:0}]));
       for(let y=2;y<a.h-1;y+=5)for(let x=2;x<a.w-1;x+=5){
        const k=(y*a.w+x)*4,old=Array.from(b.p.slice(k,k+3)),now=Array.from(a.p.slice(k,k+3));
        if(Math.max(...old)<24)continue;
        const stable=now.every((v,i)=>Math.abs(v-c.p[k+i])<=5),dim=stable&&old.every((v,i)=>Math.abs(v*.4-now[i])<=5),same=stable&&old.every((v,i)=>Math.abs(v-now[i])<=5);
        const outside=!rect(x,y,s.guide,16)&&!rect(x,y,s.target,16);
        const keys=outside?['outside',...(y<24?['top']:[]),...(y>a.h-25?['bottom']:[]),...(x<16?['left']:[]),...(x>a.w-17?['right']:[])]:[];
        if(rect(x,y,s.guide,-5))keys.push('guide');
        if(rect(x,y,s.target,-5)&&!rect(x,y,s.guide,5))keys.push('target');
        for(const key of keys){n[key].total++;if(key==='guide'||key==='target'?same:dim)n[key].pass++;}
       }return n;
      },{on:on.toString('base64'),off:off.toString('base64'),repeat:repeat.toString('base64'),s});
      entry.samples.push({tag,counts});console.log('TUT_LIVE_SAMPLE '+JSON.stringify({label,tag,counts}));
      for(const [k,v] of Object.entries(counts))if(v.total>=20)assert(v.pass/v.total>=.95,label+' '+tag+' '+k+' '+JSON.stringify(v));
     }finally{await freeze.evaluate(e=>e.remove());}
    };
    await page.goto(origin+'/',{waitUntil:'domcontentloaded'});await page.locator('.brand-title').waitFor();
    if(theme!=='party'){await tap('open-host');await tap('choose-host-custom');await press(page.locator('[data-action="choose-theme"][data-theme-id="'+theme+'"]'));await tap('brand-home');}
    await page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme);
    await tap('demo');await tap('tutorial-continue');await press(page.locator('[data-choice="0"]'));await press(page.locator('[data-guess="1"]'));
    await doubleCheck('first',theme==='panel');
    // No locator scroll, click, or scripted scroll before this assertion.
    await observe('auto-submit');await capture('auto-submit');
    await page.setViewportSize({width,height:viewport.height-120});await observe('short');await capture('short');
    await page.setViewportSize(mobile?{width:viewport.height,height:viewport.width}:viewport);await observe('rotated');await capture('rotated');
    await page.setViewportSize(viewport);const current=await observe('restored');
    const x=current.target.x+current.target.w/2,y=current.target.y+current.target.h/2;
    if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
    await page.locator('[data-tutorial-step="wait"]').waitFor();assert.equal(await page.locator('.tutorial-focus').count(),1);assert.equal(await page.locator('#timer').getAttribute('aria-label'),'教學暫停');await tap('tutorial-continue');assert.notEqual(await page.locator('#timer').getAttribute('aria-label'),'教學暫停');
    await tap('tutorial-exit');await page.locator('.simple-home-hero').waitFor();assert.equal((await state()).maskCount,0);
    await tap('demo');await tap('tutorial-continue');await press(page.locator('[data-choice="0"]'));await press(page.locator('[data-guess="1"]'));await doubleCheck('second',false,true);await observe('second-auto');
    // User interaction cancels following. Scroll manually to inspect the
    // guide and all edges; this is AFTER the actual auto-scroll assertions.
    if(engine==='webkit'&&mobile){
     // Mobile WebKit has no mouse wheel support. Use a real trusted touch
     // at a noninteractive point, not a synthetic DOM event or a control.
     // The existing manual-view scroll below is intentionally AFTER both
     // independent auto-submit checks; it cannot satisfy either of them.
     const point=await page.evaluate(()=>{
      const blocked='button,a,input,select,textarea,label,summary,[role="button"],[data-action],[data-choice],[data-guess],[contenteditable]';
      for(const x of [8,innerWidth-8,Math.floor(innerWidth/2)]){
       for(const y of [8,Math.floor(innerHeight/4),Math.floor(innerHeight/2),Math.floor(innerHeight*3/4),innerHeight-8]){
        const e=document.elementFromPoint(x,y);
        if(e&&!e.closest(blocked)){
         window.__tutLiveTrustedTouch=false;
         window.addEventListener('touchstart',event=>{window.__tutLiveTrustedTouch=event.isTrusted;},{capture:true,once:true,passive:true});
         return {x,y,tag:e.tagName};
        }
       }
      }
      return null;
     });
     assert(point,'no inert visible point for trusted touch');
     await page.touchscreen.tap(point.x,point.y);
     const trusted=await page.evaluate(()=>window.__tutLiveTrustedTouch===true);
     assert(trusted,'mobile WebKit touchstart must be trusted');
     const afterTouch=await state();assert.equal(afterTouch.step,'submit');assert.equal(afterTouch.targetAction,'submit');
     entry.touchCancellation={point,trusted,step:afterTouch.step};
     console.log('TUT_LIVE_TRUSTED_TOUCH '+JSON.stringify({label,...entry.touchCancellation}));
    }else await page.mouse.wheel(0,-3000);
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'auto'}));await settled();
    await capture('user-top');const top=await state();assert(top.scrollY<5);
    await page.setViewportSize({width,height:viewport.height-40});await settled();await page.waitForTimeout(200);assert((await state()).scrollY<5,'resize stole user scroll');
    await tap('tutorial-skip-all');assert.equal((await state()).maskCount,0);assert.equal(await page.locator('.tutorial-focus').count(),0);
    await tap('tutorial-help');await observe('help-submit');await tap('tutorial-exit');await page.locator('.simple-home-hero').waitFor();assert.equal((await state()).maskCount,0);
    await tap('demo');await tap('tutorial-continue');await press(page.locator('[data-choice="0"]'));await press(page.locator('[data-guess="1"]'));await settled();await page.waitForTimeout(200);await checkText('double');
    await tap('tutorial-skip-all');assert.equal((await state()).maskCount,0);assert.equal(await page.locator('[data-action="submit"]').isEnabled(),true);await tap('submit');assert.equal(await page.locator('.submitted').count(),1);await tap('tutorial-exit');await page.locator('.simple-home-hero').waitFor();
    for(const k of ['top','bottom','left','right','outside','guide','target']){
     const sum=entry.samples.reduce((a,r)=>({pass:a.pass+r.counts[k].pass,total:a.total+r.counts[k].total}),{pass:0,total:0});
     assert(sum.total>=20&&sum.pass/sum.total>=.95,label+' missing/failed '+k+' '+JSON.stringify(sum));
    }
    const events=await page.evaluate(()=>window.__hostMock.events.slice());assert(!events.includes('signin')&&!events.includes('batch-write')&&!events.includes('code-read'));
    entry.pass=true;console.log('TUT_LIVE_PASS '+label);
   }catch(e){failures.push({label,error:String(e)});console.error('TUT_LIVE_FAIL '+JSON.stringify(failures.at(-1)));}finally{await context.close();}
  }}finally{await browser.close();}
 }
 assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);const expected=webkitMobileOnly?6:18;assert.equal(results.length,expected);assert.equal(results.filter(r=>r.pass).length,expected);console.log('TUT_LIVE_DIRECTED_PASS '+expected+'/'+expected+'; local '+(webkitMobileOnly?'mobile WebKit':'Chromium/WebKit')+' only');
 }finally{fs.writeFileSync(path.join(out,'tutorial-live-evidence.json'),JSON.stringify({head:process.env.GITHUB_SHA,scope:'offline SDK mock; browser emulation not physical device',results,failures,errors},null,2));await new Promise(r=>server.close(r));}
}
try{fs.writeFileSync(temp,source.split(marker)[0]+'\n('+main.toString()+')().catch(e=>{console.error(e);server.close();process.exitCode=1});\n',{flag:'wx'});cp.execFileSync(process.execPath,[temp],{cwd:root,stdio:'inherit',timeout:14*60*1000});}finally{fs.rmSync(temp,{force:true});}
