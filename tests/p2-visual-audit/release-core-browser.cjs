'use strict';
// Reuse the frozen recovery SDK fixture: 3 synthetic cap-20 host cases only.
// No live network, no real rooms, no product source instrumentation.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),out=process.env.MOQI_OVERLAY_OUT;
assert(out);fs.mkdirSync(out,{recursive:true});
assert.equal(cp.execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),process.env.GITHUB_SHA);
let source=require('./fixture.cjs').frozenRecovery();
function sub(a,b){assert.equal(source.split(a).length,2,'fixture anchor '+a.slice(0,100));source=source.replace(a,()=>b);}
sub("fs.readFile(p,(e,data)=>{",`const rel=path.relative(root,p).split(path.sep).join('/');
 const allowed=new Set(['index.html','app.js','styles.css','retro-mechanical.css','ui-clarity.css','emoji-compat.js','assets/white-dog-hd.svg','assets/white-dog-pixel-hd.svg','assets/white-dog.webp']);
 if(rel==='firebase-config.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end('window.GAME_FIREBASE_CONFIG={apiKey:"mock-only",projectId:"demo-moqi-core",appId:"1:123:web:mock",authDomain:"localhost"};');}
 if(rel==='app-check-config.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end('window.GAME_APP_CHECK_SITE_KEY="mock-only";');}
 if(!allowed.has(rel)){res.writeHead(404);return res.end();}
 fs.readFile(p,(e,data)=>{`);
sub("[{width:390,host:false},{width:1280,host:false},{width:390,host:true},...privateCases]","['party','panel','minimal'].map(theme=>({width:320,host:true,privateRoom:true,theme}))");
sub("viewport:{width,height:844}","viewport:{width,height:568},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'");
sub("if(privateRoom)players[0].name='測試長暱稱ABCDEFGHI';","if(privateRoom)players[0].name='一二三四五六七八九十甲乙丙丁';");
sub("if(u.hostname==='www.gstatic.com'&&modules[key])","if(u.origin==='https://www.gstatic.com'&&u.pathname==='/firebasejs/11.10.0/'+key&&Object.hasOwn(modules,key))");
async function directed(page,theme,assert){
 const fs=require('node:fs'),path=require('node:path'),out=process.env.MOQI_OVERLAY_OUT,results={theme,capacity:20,viewport:page.viewportSize(),sha:process.env.GITHUB_SHA};
 const tap=sel=>page.locator(sel).first().tap(),snap=name=>page.screenshot({path:path.join(out,'core-'+theme+'-'+name+'.png'),animations:'disabled',scale:'css'});
 const nickname='一二三四五六七八九十甲乙丙丁';
 const mock=fn=>page.evaluate(fn);
 // F11: actual selected self answer after modifying, ordinary online mock.
 await page.locator('#timer').waitFor();
 await tap('[data-choice="0"]');await tap('[data-action="edit-choice"]');
 const selected=page.locator('.vote-step-choice button.option.selected[data-choice="0"]');
 await selected.waitFor();assert.equal(await selected.getAttribute('aria-pressed'),'true');
 const sel='.vote-step-choice button.option.selected > span:not(.option-letter)';
 const measure=require('./p2-visual-audit/final-probe.cjs').contrastPixels;
 const colors=await measure(page,sel);
 results.F11=colors;await snap('F11-modified');
 console.log('P2_F11_SAMPLE '+JSON.stringify({theme,colors}));
 assert(colors.length===1&&colors[0].samples>0&&Number.isFinite(colors[0].min),'F11 missing sample');
 // Record exact result separately from hard gates so further cases are not lost.
 results.F11pass=colors[0].min>=4.5&&colors[0].blocked.length===0;
 if(process.env.MOQI_F11_ONLY==='1'){fs.writeFileSync(path.join(out,'core-'+theme+'.json'),JSON.stringify(results,null,2));return;}
 // G07: synthetic authoritative lobby, no new room or live database write.
 await mock(()=>{const m=window.__recoveryMock;m.room.phase='lobby';m.room.roundIndex=-1;m.send(m.live('room'));});
 await page.locator('.theme-grid').waitFor();
 results.G07=[];
 for(const next of ['party','panel','minimal']){
  const button=page.locator('[data-action="choose-theme"][data-theme-id="'+next+'"]');
  await button.scrollIntoViewIfNeeded();
  const box=await button.evaluate(e=>{const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {w:r.width,h:r.height,x:r.x,right:r.right,viewport:innerWidth,hit:e.contains(hit),scrollY};});
  assert(box.w>=44&&box.h>=44&&box.x>=-1&&box.right<=box.viewport+1&&box.hit,JSON.stringify(box));
  await button.tap();await page.waitForFunction(t=>document.documentElement.dataset.theme===t, next);
  await page.waitForFunction(t=>document.querySelector('[data-theme-id="'+t+'"]')?.getAttribute('aria-pressed')==='true',next);
  results.G07.push({next,...box});console.log('P2_G07_SAMPLE '+JSON.stringify({theme,next,...box}));await snap('G07-'+next);
 }
 // Return to case theme, then a synthetic settled reveal; use real named UI.
 await tap('[data-action="choose-theme"][data-theme-id="'+theme+'"]');
 await page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme);
 await mock(()=>{const m=window.__recoveryMock;m.room.roundIndex=0;Object.assign(m.room,window.__GAME_TEST__.evaluateRound(m.room,m.players,m.votes));m.send(m.live('room'));});
 await page.locator('.quick-ranking').waitFor();
 assert.equal(await page.locator('.named-vote-entry').count(),0);
 await tap('[data-action="named-votes"]');await page.locator('.named-vote-entry').first().waitFor();
 await tap('.full-rank-toggle summary');
 results.G09=[];
 for(const selector of ['.named-vote-player','.rank-name']){
  const name=page.locator(selector).filter({hasText:nickname}).first();
  await name.scrollIntoViewIfNeeded();assert((await name.textContent()).includes(nickname));
  // Real tap, then keyboard focus via Tab; both retained as distinct evidence.
  await name.tap();
  const get=()=>name.evaluate(e=>{
   const s=getComputedStyle(e),r=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);
   const rects=[...range.getClientRects()].map(b=>({left:b.left,right:b.right,top:b.top,bottom:b.bottom}));
   return {text:e.textContent,focused:e===document.activeElement,whiteSpace:s.whiteSpace,scroll:e.scrollWidth,client:e.clientWidth,rects,rect:{left:r.left,right:r.right,top:r.top,bottom:r.bottom},viewport:innerWidth,focusVisible:e.matches(':focus-visible')};
  });
  const touch=await get();
  await name.evaluate(e=>e.blur());
  let keyboard=null;
  for(let i=0;i<160;i++){await page.keyboard.press('Tab');const x=await get();if(x.focused){keyboard=x;break;}}
  assert(keyboard,'keyboard could not reach '+selector);
  const fits=x=>x.focused&&x.whiteSpace==='normal'&&x.scroll<=x.client+1&&x.rects.every(b=>b.left>=x.rect.left-1&&b.right<=x.rect.right+1&&b.top>=x.rect.top-1&&b.bottom<=x.rect.bottom+1);
  results.G09.push({selector,touch,keyboard,touchPass:fits(touch),keyboardPass:fits(keyboard)});
  console.log('P2_G09_SAMPLE '+JSON.stringify({theme,selector,touch,keyboard,touchPass:fits(touch),keyboardPass:fits(keyboard)}));
  await snap('G09-'+selector.slice(1));
 }
 results.G09pass=results.G09.every(x=>x.touchPass&&x.keyboardPass);
 fs.writeFileSync(path.join(out,'core-'+theme+'.json'),JSON.stringify(results,null,2));
 console.log('P2_RELEASE_CORE '+JSON.stringify({theme,F11:results.F11,F11pass:results.F11pass,G07:results.G07,G09:results.G09.map(x=>({selector:x.selector,touchPass:x.touchPass,keyboardPass:x.keyboardPass})),G09pass:results.G09pass}));
}
const anchor=source.match(/\n[ \t]+if\(largeRoom\)\{\n[ \t]+const fits=/g);assert.equal(anchor?.length,1);
sub(anchor[0],"\n await ("+directed.toString()+")(page,theme,assert);assert.deepEqual(errors,[]);await ctx.close();continue;\n"+anchor[0]);
const temp=path.join(root,'tests/.p2-release-core-temporary.cjs');
try{
 fs.writeFileSync(temp,source,{flag:'wx'});
 cp.execFileSync(process.execPath,[temp],{cwd:root,stdio:'inherit',timeout:8*60*1000});
 const reports=['party','panel','minimal'].map(theme=>JSON.parse(fs.readFileSync(path.join(out,'core-'+theme+'.json'),'utf8')));
 assert(reports.every(x=>x.F11pass&&(process.env.MOQI_F11_ONLY==='1'||x.G09pass)),'F11 or requested G09 unresolved; see evidence, not a PASS');
 console.log(process.env.MOQI_F11_ONLY==='1'?'P2_F11_PASS 3 themes cap20; G07/G09 historical evidence reused, not rerun':'P2_RELEASE_CORE_PASS 3 themes, cap20 only, mock browser not physical device');
}finally{fs.rmSync(temp,{force:true});}
