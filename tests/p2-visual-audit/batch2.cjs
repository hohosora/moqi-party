'use strict';
(function batch2Main(){
 const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process');
 const {OUT}=require('./capture.cjs'),root=path.resolve(__dirname,'../..'),source=fs.readFileSync(path.join(root,'tests/host-create-browser.cjs'),'utf8'),target=path.join(root,'tests/.p2-batch2-temporary.cjs');
 assert.equal(process.env.MOQI_AUDIT_BATCH,'2');assert(!fs.existsSync(target));assert(!fs.existsSync(OUT));
 for(const d of ['screenshots','records','reports'])fs.mkdirSync(path.join(OUT,d),{recursive:true});
 const split='async function main(){';assert.equal(source.split(split).length,2);
 let prefix=source.split(split)[0];
 const needle="fs.readFile(p,(e,data)=>{";assert.equal(prefix.split(needle).length,2);
 prefix=prefix.replace(needle,()=>`const rel=path.relative(root,p).split(path.sep).join('/');
 const allowed=new Set(['index.html','app.js','styles.css','retro-mechanical.css','ui-clarity.css','cozy-3d.css','emoji-compat.js','assets/white-dog-hd.svg','assets/white-dog-pixel-hd.svg','assets/white-dog.webp']);
 if(rel==='firebase-config.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end('window.GAME_FIREBASE_CONFIG={apiKey:"mock-only",projectId:"demo-moqi-visual-audit",appId:"1:123:web:mock",authDomain:"localhost"};');}
 if(rel==='app-check-config.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end('window.GAME_APP_CHECK_SITE_KEY="mock-only";');}
 if(!allowed.has(rel)){res.writeHead(404);return res.end();}
 fs.readFile(p,(e,data)=>{`);
 async function main(){
  const {capture}=require('./p2-visual-audit/capture.cjs'),{themes,widths,height,flows,keep}=require('./p2-visual-audit/batch2-plan.cjs');
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  try{
   for(const theme of themes)for(const width of widths)for(const flow of flows(theme,width)){
    const ctx=await browser.newContext({viewport:{width,height:height(width)},deviceScaleFactor:1,serviceWorkers:'block'}),page=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await ctx.addInitScript(({seeded})=>{if(seeded){let seed=22127;Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};}const gate=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};window.__hostMock={events:[],token:gate(),room:gate(),host:gate(),failRoom:false};},{seeded:process.env.MOQI_FINAL==='1'});
    await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===url)return route.continue();const key=u.pathname.split('/').at(-1);if(u.origin==='https://www.gstatic.com'&&u.pathname==='/firebasejs/11.10.0/'+key&&Object.hasOwn(modules,key))return route.fulfill({status:200,contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:modules[key]});return route.abort();});
    const final=process.env.MOQI_FINAL==='1',keys=require('./p2-visual-audit/final-probe.cjs');
    const click=action=>final&&['demo','tutorial-continue','tutorial-skip-all','tutorial-help','tutorial-next'].includes(action)?keys.activate(page,'[data-action="'+action+'"]',theme+'-'+width+'-'+action):page.locator('[data-action="'+action+'"]').first().click();
    const home=()=>click('brand-home'),snap=(scene,sel)=>keep(scene,width)?capture(page,{theme,host:flow!=='onboarding',flow:flow==='onboarding'?'onboarding-local-tutorial':'host-create-mock',focusSelector:['1','2','3','4'].includes(process.env.MOQI_STAGE)&&scene.startsWith('tutorial-')?sel:null},scene,sel):Promise.resolve();
    const themeReady=()=>page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme);
    const events=()=>page.evaluate(()=>window.__hostMock.events.slice());
    const resolve=k=>page.evaluate(k=>window.__hostMock[k].resolve(),k);
    const waitEvent=e=>page.waitForFunction(e=>window.__hostMock.events.includes(e),e);
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.locator('.brand-title').waitFor();
    if(theme!=='party'){await click('open-host');await click('choose-host-custom');await page.locator('[data-action="choose-theme"][data-theme-id="'+theme+'"]').click();await themeReady();await home();}
    await themeReady();
    if(flow==='onboarding'){
     await snap('home','.simple-home-hero');await page.locator('main.container > details.how-to-play > summary').click();await snap('how-to-play','main.container > details.how-to-play[open]');
     await click('open-join');await snap('join','[data-action="join"]');await home();
     await click('open-host');await snap('host-choice','.host-mode-grid');await click('choose-host-custom');await click('manage');
     await snap('manager-custom','[data-action="bank-tab"][data-tab="custom"]');
     await page.locator('[data-action="bank-tab"][data-tab="ai"]').click();await snap('manager-gemini','[data-action="bank-tab"][data-tab="ai"]');
     await page.locator('[data-action="bank-tab"][data-tab="classic"]').click();await snap('manager-classic','[data-action="bank-tab"][data-tab="classic"]');
     await home();await click('demo');
     await snap('tutorial-welcome','[data-tutorial-step="welcome"]');await click('tutorial-continue');
     await snap('tutorial-choice','[data-tutorial-step="choice"]');if(final)await keys.activate(page,'[data-choice="0"]',theme+'-'+width+'-tutorial-choice');else await page.locator('[data-choice="0"]').click();
     await snap('tutorial-guess','[data-tutorial-step="guess"]');if(final)await keys.activate(page,'[data-guess="1"]',theme+'-'+width+'-tutorial-guess');else await page.locator('[data-guess="1"]').click();
     await snap('tutorial-double','[data-tutorial-step="double"]');await click('tutorial-continue');await snap('tutorial-submit','[data-tutorial-step="submit"]');
     if(final)await keys.activate(page,'[data-action="submit"]',theme+'-'+width+'-tutorial-submit');else await click('submit');await snap('tutorial-wait','[data-tutorial-step="wait"]');await click('tutorial-continue');
     await page.locator('[data-tutorial-step="result"]').waitFor({timeout:25000});await snap('tutorial-result','[data-tutorial-step="result"]');
     if(final){await click('tutorial-continue');for(let round=1;round<3;round++){assert.equal(await page.evaluate(()=>window.__GAME_TEST__.getRoom().roundIndex),round);await keys.activate(page,'[data-choice="0"]',theme+'-'+width+'-round'+round+'-choice');await keys.activate(page,'[data-guess="1"]',theme+'-'+width+'-round'+round+'-guess');await keys.activate(page,'[data-action="submit"]',theme+'-'+width+'-round'+round+'-submit');await page.locator('[data-action="tutorial-next"]').waitFor({timeout:25000});await click('tutorial-next');}await page.locator('[data-tutorial-step="final"]').waitFor({timeout:10000});assert.equal(await page.evaluate(()=>window.__GAME_TEST__.getRoom().phase),'finished');await snap('tutorial-final','[data-tutorial-step="final"]');await click('tutorial-continue');assert.equal(await page.locator('.tutorial-guide,.tutorial-focus').count(),0);await snap('tutorial-complete','.tutorial-tools');}
     // Completed games exit without a dialog; unfinished games must still
     // show the exact confirmation. Exercise both paths in final coverage.
     const exitUnfinished=async()=>{
      assert.notEqual(await page.evaluate(()=>window.__GAME_TEST__.getRoom().phase),'finished');
      const [dialog]=await Promise.all([page.waitForEvent('dialog',{timeout:10000}).then(async d=>{const info={type:d.type(),message:d.message()};if(info.type==='confirm'&&info.message.includes('這場示範局的進度將不會保留'))await d.accept();else await d.dismiss();return info;}),click('tutorial-exit')]);
      assert.equal(dialog.type,'confirm');assert.match(dialog.message,/這場示範局的進度將不會保留/);
     };
     if(final){
      assert.equal(await page.evaluate(()=>window.__GAME_TEST__.getRoom().phase),'finished');
      const dialogs=[],unexpected=async d=>{dialogs.push({type:d.type(),message:d.message()});await d.dismiss();};
      page.on('dialog',unexpected);
      try{await click('tutorial-exit');await page.locator('.simple-home-hero').waitFor();assert.deepEqual(dialogs,[],'finished exit must not prompt');}finally{page.off('dialog',unexpected);}
     }else await exitUnfinished();
     await page.locator('.simple-home-hero').waitFor();await click('demo');await click('tutorial-skip-all');await snap('tutorial-skip','.tutorial-tools');
     await click('tutorial-help');await snap('tutorial-help','[data-tutorial-step="choice"]');
     if(final){await exitUnfinished();await page.locator('.simple-home-hero').waitFor();console.log('P2_FINAL_EXIT_PASS '+theme+' '+width+' finished-direct and unfinished-confirmed');}
     assert(!(await events()).includes('signin'),'onboarding and tutorial never authenticate');
     assert(!(await events()).includes('batch-write'),'onboarding and tutorial never write');
    }else{
     await click('open-host');await waitEvent('appcheck-start');await click('choose-host-'+flow);await themeReady();
     await page.locator('[name="nickname"]').fill('測試主持');await snap(flow+'-setup','[data-action="host"]');await click('host');
     const stage=page.locator('.host-create-stage'),code=page.locator('.code-digits');await stage.waitFor();
     assert.match(await stage.innerText(),/安全驗證/);assert.equal(await code.count(),0);assert(await page.locator('[data-action="host"]').isDisabled());await snap(flow+'-preparing','.host-create-stage');
     await resolve('token');await waitEvent('batch-write');assert.match(await stage.innerText(),/房間與主持人/);assert.equal(await code.count(),0);await snap(flow+'-writing','.host-create-stage');
     await resolve('room');assert.equal(await code.count(),0);await resolve('host');await code.waitFor();
     assert.match(await code.innerText(),/^[A-HJ-NP-Z2-9]{6}$/);assert((await events()).includes('batch-ack'));await snap(flow+'-lobby','.code-digits');
     const entries=await page.evaluate(()=>window.__hostMock.entries);assert.equal(entries.length,3);assert.equal(entries[1].data.protocol,3);assert.equal(entries[1].data.quickMode,flow==='quick');
    }
    assert.deepEqual(errors,[]);console.log('P2_B2_CASE_PASS '+theme+' '+width+' '+flow);await ctx.close();
   }
  }finally{await browser.close();await new Promise(r=>server.close(r));}
 }
 try{fs.writeFileSync(target,prefix+'\n('+main.toString()+')().catch(e=>{console.error(e);server.close();process.exitCode=1});\n',{flag:'wx'});cp.execFileSync(process.execPath,['--check',target],{stdio:'inherit'});cp.execFileSync(process.execPath,[target],{stdio:'inherit',timeout:24*60*1000});}finally{fs.rmSync(target,{force:true});}
})();
