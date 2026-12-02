'use strict';
// Reuse existing host mock harness; exact real app rendering, no cloud requests.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),source=fs.readFileSync(path.join(root,'tests/host-create-browser.cjs'),'utf8'),target=path.join(root,'tests/.p2-f07-temporary.cjs');
const marker='async function main(){';assert.equal(source.split(marker).length,2);assert(!fs.existsSync(target));
const prefix=source.split(marker)[0];
async function main(){
 const AxeBuilder=require('@axe-core/playwright').default,results=[],errors=[],previous='76357a797eb85ed5a4fd9788cf67f3251a43341c',report=path.join(process.env.MOQI_PREFLIGHT_OUT,'f07-aria.json');
 const priorApp=require('node:child_process').execFileSync('git',['show',previous+':app.js']);
 const allowed=new Set(['index.html','app.js','styles.css','retro-mechanical.css','ui-clarity.css','cozy-3d.css','emoji-compat.js','assets/white-dog-hd.svg','assets/white-dog-pixel-hd.svg','assets/white-dog.webp']);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  for(const theme of ['party','panel','minimal'])for(const viewport of [{width:320,height:568},{width:1440,height:900}]){
   const pair=[];
   for(const side of ['before','after']){
    const ctx=await browser.newContext({viewport,deviceScaleFactor:1,serviceWorkers:'block'}),page=await ctx.newPage();
    try{
     page.on('pageerror',e=>errors.push({theme,viewport,side,error:String(e)}));
     await ctx.addInitScript(()=>{const gate=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};window.__hostMock={events:[],token:gate(),room:gate(),host:gate(),failRoom:false};});
     await ctx.route('**/*',route=>{const u=new URL(route.request().url()),file=u.pathname==='/'?'index.html':u.pathname.slice(1);
      if(u.origin===origin){
       if(file==='firebase-config.js')return route.fulfill({contentType:'text/javascript',body:'window.GAME_FIREBASE_CONFIG={apiKey:"mock-only",projectId:"demo-moqi-f07",appId:"1:123:web:mock",authDomain:"localhost"};'});
       if(file==='app-check-config.js')return route.fulfill({contentType:'text/javascript',body:'window.GAME_APP_CHECK_SITE_KEY="mock-only";'});
       if(file==='app.js'&&side==='before')return route.fulfill({contentType:'text/javascript',body:priorApp});
       return allowed.has(file)?route.continue():route.abort();
      }
      const key=u.pathname.split('/').at(-1);
      if(u.origin==='https://www.gstatic.com'&&u.pathname==='/firebasejs/11.10.0/'+key&&Object.hasOwn(modules,key))return route.fulfill({status:200,contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:modules[key]});
      return route.abort();
     });
     const click=a=>page.locator('[data-action="'+a+'"]').first().click();
     await page.goto(origin+'/',{waitUntil:'domcontentloaded'});await page.locator('.brand-title').waitFor();
     if(theme!=='party'){await click('open-host');await click('choose-host-custom');await page.locator('[data-action="choose-theme"][data-theme-id="'+theme+'"]').click();await click('brand-home');}
     await page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme);
     async function keyboard(selector,key){
      const el=page.locator(selector);await el.waitFor();let hit=false,trace=[];
      for(let i=0;i<80;i++){await page.keyboard.press('Tab');const s=await el.evaluate(e=>({hit:e===document.activeElement,focusVisible:document.activeElement.matches(':focus-visible'),active:document.activeElement.tagName}));trace.push(s);if(s.hit){hit=true;break;}}
      assert(hit,'keyboard unreachable '+selector);assert(trace.at(-1).focusVisible,'focus not visible '+selector);
      await page.keyboard.press(key);return trace;
     }
     const outer='details.how-to-play',inner='.scoring-rule-details';
     const openTrace=await keyboard(outer+' > summary','Enter');assert(await page.locator(outer).evaluate(e=>e.open));
     const group=page.locator('.scoring-rules');assert.equal(await group.count(),1);assert.equal(await group.getAttribute('aria-label'),'遊戲計分方式');
     assert.equal(await group.getAttribute('role'),side==='after'?'group':null);
     const aria=await group.ariaSnapshot();
     const cdp=await ctx.newCDPSession(page);await cdp.send('Accessibility.enable');const {root:dom}=await cdp.send('DOM.getDocument');const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:dom.nodeId,selector:'.scoring-rules'});
     const {node}=await cdp.send('DOM.describeNode',{nodeId});const ax=await cdp.send('Accessibility.getPartialAXTree',{backendNodeId:node.backendNodeId,fetchRelatives:false});const actual=ax.nodes.find(n=>n.backendDOMNodeId===node.backendNodeId);assert(actual,'AX node not found');
     if(side==='after'){assert.equal(actual.ignored,false);assert.equal(actual.role.value,'group');assert.equal(actual.name.value,'遊戲計分方式');assert.equal(await page.getByRole('group',{name:'遊戲計分方式',exact:true}).count(),1);}
     const html=await group.evaluate(e=>e.innerHTML),text=await group.textContent();for(const x of ['+100 分','+40 分','+0 分','連勝','零票','雙倍王牌'])assert(text.includes(x),'missing '+x);
     const detailsTrace=await keyboard(inner+' > summary','Space');assert(await page.locator(inner).evaluate(e=>e.open));const expanded=await group.ariaSnapshot();assert(expanded.includes('零票不算冷門'));assert(expanded.includes('雙倍王牌'));
     const axe=await new AxeBuilder({page}).include('.scoring-rules').withRules(['aria-prohibited-attr','aria-allowed-attr','aria-valid-attr','aria-valid-attr-value']).analyze();
     const relevant=x=>x.flatMap(v=>v.nodes.map(n=>({rule:v.id,target:n.target,summary:n.failureSummary})));
     const violations=relevant(axe.violations),incomplete=relevant(axe.incomplete);if(side==='after'){assert.equal(violations.length,0);assert.equal(incomplete.filter(x=>JSON.stringify(x.target).includes('scoring-rules')).length,0);}
     await page.keyboard.press('Enter');assert.equal(await page.locator(inner).evaluate(e=>e.open),false,'keyboard collapse');
     const geometry=await group.evaluate(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height,scrollWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth}});
     assert(geometry.scrollWidth<=geometry.clientWidth+1,'horizontal overflow');
     pair.push({side,html,text,aria,expanded,role:actual.role?.value,name:actual.name?.value,ignored:actual.ignored,violations,incomplete,openTrace,detailsTrace,geometry});
    }finally{await ctx.close();}
   }
   assert.equal(pair[0].html,pair[1].html,'scoring children byte-equivalent rendered HTML');assert.equal(pair[0].text,pair[1].text,'scoring text identical');assert.deepEqual(pair[0].geometry,pair[1].geometry,'role must not alter geometry');
   results.push({theme,viewport,before:pair[0],after:pair[1]});
  }
  assert.equal(results.length,6);assert.deepEqual(errors,[]);console.log('P2_F07_PASS '+JSON.stringify({pairs:results.length,axGroup:6,keyboardActionsPerSide:18,afterAriaViolations:0,afterAriaIncomplete:0,unchangedChildren:6,unchangedGeometry:6}));
 }finally{fs.writeFileSync(report,JSON.stringify({head:process.env.GITHUB_SHA,previous,scope:'loopback mock Chromium; not actual VoiceOver/NVDA',results,errors},null,2));if(browser)await browser.close();await new Promise(r=>server.close(r));}
}
try{
 fs.writeFileSync(target,prefix+'\n('+main.toString()+')().catch(e=>{console.error(e);process.exitCode=1;});\n',{flag:'wx'});
 cp.execFileSync(process.execPath,[target],{cwd:root,stdio:'inherit',timeout:180000});
}finally{fs.rmSync(target,{force:true});}
