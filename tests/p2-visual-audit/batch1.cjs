'use strict';
(function runnerMain(){
 const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),cp=require('node:child_process');
 const {OUT}=require('./capture.cjs'),root=path.resolve(__dirname,'../..'),base=path.join(root,'tests/connection-recovery-browser.cjs'),target=path.join(root,'tests/.p2-visual-audit-temporary.cjs');
 assert(!fs.existsSync(target));assert(!fs.existsSync(OUT),'fresh output required');
 for(const dir of ['screenshots','records','reports'])fs.mkdirSync(path.join(OUT,dir),{recursive:true});
 let source=require('./fixture.cjs').frozenRecovery();
 function replaceOnce(needle,replacement){assert.equal(source.split(needle).length,2,'fixture anchor changed: '+needle.slice(0,100));source=source.replace(needle,()=>replacement);}
 replaceOnce("const AxeBuilder=require('@axe-core/playwright').default;","const AxeBuilder=require('@axe-core/playwright').default;\nconst {capture}=require('./p2-visual-audit/capture.cjs');");
 replaceOnce("fs.readFile(p,(e,data)=>{",`const rel=path.relative(root,p).split(path.sep).join('/');
 const allowed=new Set(['index.html','app.js','styles.css','retro-mechanical.css','ui-clarity.css','cozy-3d.css','emoji-compat.js','assets/white-dog-hd.svg','assets/white-dog-pixel-hd.svg','assets/white-dog.webp']);
 if(rel==='firebase-config.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end('window.GAME_FIREBASE_CONFIG={apiKey:"mock-only",projectId:"demo-moqi-visual-audit",appId:"1:123:web:mock",authDomain:"localhost"};');}
 if(rel==='app-check-config.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end('window.GAME_APP_CHECK_SITE_KEY="mock-only";');}
 if(!allowed.has(rel)){res.writeHead(404);return res.end();}
 fs.readFile(p,(e,data)=>{`);
 replaceOnce("[{width:390,host:false},{width:1280,host:false},{width:390,host:true},...privateCases]","(['2','3','4'].includes(process.env.MOQI_STAGE)?require('./p2-visual-audit/stage2-b1-plan.cjs').cases:process.env.MOQI_AUDIT_SMOKE==='1'?[{theme:'party',width:320,host:false,privateRoom:true}]:['party','panel','minimal'].flatMap(theme=>[320,390,1440].flatMap(width=>[true,false].map(host=>({width,host,privateRoom:true,theme})))))");
 replaceOnce("viewport:{width,height:844}","viewport:{width,height:['2','3','4'].includes(process.env.MOQI_STAGE)?require('./p2-visual-audit/stage2-b1-plan.cjs').height(width):width===320?568:width===1440?900:844},deviceScaleFactor:1,serviceWorkers:'block'");
 replaceOnce("m.meta=cache=>",`m.room.roundIndex=5;m.room.seconds=60;m.room.roundStartedAt=m.realNow();m.room.deadline=m.realNow()+60000;
    m.room.questions[5]={q:'如果突然多出一天假期，你最想怎麼度過？',a:['在家放空，睡到自然醒','和朋友探索一個新地方','吃遍最想念的美食','找個安靜角落做自己的事'],talk:'分享一件讓你真正放鬆的小事。'};
    m.room.scores=Object.fromEntries(players.map((p,i)=>[p.uid,100+(i*137)%640]));
    m.room.streaks={p1:2};m.votes=players.filter(p=>p.uid!=='p1').slice(0,12).map((p,i)=>({uid:p.uid,roundIndex:5,choice:i<7?0:i<10?1:i===10?2:3,guess:i%2?0:2,double:false,at:m.realNow()}));
    m.meta=cache=>`);
 replaceOnce("if(u.hostname==='www.gstatic.com'&&modules[key])","if(u.origin==='https://www.gstatic.com'&&u.pathname==='/firebasejs/11.10.0/'+key&&Object.hasOwn(modules,key))");
 async function auditCase(page,meta,capture,assert){
  const {host}=meta,final=process.env.MOQI_FINAL==='1',keys=require('./p2-visual-audit/final-probe.cjs'),label=meta.theme+'-'+page.viewportSize().width+'-'+(host?'host':'guest'),snap=(scene,selector)=>!['2','3','4'].includes(process.env.MOQI_STAGE)||require('./p2-visual-audit/stage2-b1-plan.cjs').keep(scene)?capture(page,{...meta,focusSelector:['2','3','4'].includes(process.env.MOQI_STAGE)&&scene==='ready'?'.self-selection':null},scene,selector):Promise.resolve();
  await page.waitForFunction(()=>{const n=Number(document.getElementById('timer')?.textContent.match(/(\d+) 秒/)?.[1]);return n>=30&&n<=60;});
  await snap('choice','.vote-step-choice');
  if(final)await keys.activate(page,'[data-choice="1"]',label+'-choice');else await page.locator('[data-choice="1"]').click();assert(await page.locator('[data-action="submit"]').isDisabled());await snap('guess-disabled','.vote-step-guess');if(['2','3','4'].includes(process.env.MOQI_STAGE)){if(final)await keys.activate(page,'[data-action="edit-choice"]',label+'-edit');else await page.locator('[data-action="edit-choice"]').click();await page.locator('.vote-step-choice').waitFor();await page.locator('[data-choice="1"]').click();}
  if(final){await keys.activate(page,'[data-guess="0"]',label+'-guess');await keys.activate(page,'#double',label+'-double','Space');assert(await page.locator('#double').isChecked());}else{await page.locator('[data-guess="0"]').click();await page.locator('#double').check();}assert(!(await page.locator('[data-action="submit"]').isDisabled()));await snap('ready','[data-action="submit"]');
  if(final)await keys.activate(page,'[data-action="submit"]',label+'-submit');else await page.locator('[data-action="submit"]').click();await page.waitForFunction(()=>window.__recoveryMock.writes.length===1);await page.locator('.submitted').waitFor();assert(!(await page.locator('.submitted').innerText()).includes('答案已成功送達'),'premature success');await snap('sending','.submitted');
  await page.evaluate(()=>{const m=window.__recoveryMock;m.votes.push(m.writes[0].payload);m.send(m.live('own-vote'));m.send(m.live('receipts'));m.writes[0].resolve();});
  await page.locator('.submitted').getByText('答案已成功送達',{exact:false}).waitFor();await snap('confirmed','.submitted');
  if(host){
   await page.locator('.host-vote-tools summary').click();await snap('host-controls','.host-vote-tools[open]');await page.locator('[data-action="reveal"]').click();await page.locator('[data-action="next"]').waitFor();assert.equal(await page.evaluate(()=>window.__recoveryMock.rawReads),1);
  }else{
   await page.evaluate(()=>{const m=window.__recoveryMock;m.room.phase='settling';m.send(m.live('room'));});await snap('settling','h2.mini-heading');
   await page.evaluate(()=>{const m=window.__recoveryMock;Object.assign(m.room,window.__GAME_TEST__.evaluateRound(m.room,m.players,m.votes));m.send(m.live('room'));});
  }
  await page.locator('.quick-ranking').waitFor();assert.equal(await page.locator('.named-vote-entry').count(),0);await snap('reveal','.score-highlight');
  if(host){await page.locator('[data-action="named-votes"]').click();await page.locator('.named-vote-entry').first().waitFor();await snap('named-results','.named-vote-entry');await page.locator('[data-action="anonymous-votes"]').click();}
  else assert.equal(await page.locator('[data-action="named-votes"]').count(),0);
  if(final)await keys.activate(page,'.full-rank-toggle summary',label+'-ranking');else await page.locator('.full-rank-toggle summary').click();await snap('ranking','.full-rank-toggle[open]');
  if(host)await page.locator('[data-action="next"]').click();
  else await page.evaluate(()=>{const m=window.__recoveryMock;m.room.phase='finished';m.send(m.live('room'));});
  await page.getByText('最終排行榜',{exact:false}).waitFor();await snap('finished','.rank-item');
 }
 const anchors=source.match(/\n[ \t]+if\(largeRoom\)\{\n[ \t]+const fits=/g);assert.equal(anchors?.length,1);
 replaceOnce(anchors[0],"\n if(privateRoom){\n await ("+auditCase.toString()+")(page,{theme,host,capacity},capture,assert);\n assert.deepEqual(errors,[]);console.log('P2_CASE_PASS '+theme+' '+width+' '+(host?'host':'guest'));await ctx.close();continue;\n }\n"+anchors[0]);
 try{fs.writeFileSync(target,source,{flag:'wx'});cp.execFileSync(process.execPath,['--check',target],{stdio:'inherit'});cp.execFileSync(process.execPath,[target],{stdio:'inherit',timeout:24*60*1000});}finally{fs.rmSync(target,{force:true});}
})();
