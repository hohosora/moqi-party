'use strict';
(function captureModule(){
 const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
 const AxeBuilder=require('@axe-core/playwright').default;
 const OUT=path.resolve(process.env.MOQI_AUDIT_OUT||'visual-audit-output'),sha=process.env.MOQI_PRODUCT_SHA;
 assert.match(sha||'',/^[a-f0-9]{40}$/,'explicit product SHA required');
 const batch=Number(process.env.MOQI_AUDIT_BATCH||1);
 const plan=batch===3?require('./batch3-plan.cjs'):batch===2?require('./batch2-plan.cjs'):['2','3','4'].includes(process.env.MOQI_STAGE)?require('./stage2-b1-plan.cjs'):null;
 const supplementalFor=(scene,width)=>plan?plan.supplemental(scene,width):['ranking','finished','named-results'].includes(scene)||(width!==390&&['ready','host-controls'].includes(scene));
 const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
 async function capture(page,meta,scene,selector){
  assert.match(scene,/^[a-z0-9-]+$/);assert(['party','panel','minimal'].includes(meta.theme));
  const {width,height}=page.viewportSize(),id=[meta.theme,meta.host?'host':'guest',meta.capacity||20,width+'x'+height,scene].join('-');
  await page.locator(selector).first().waitFor({state:'visible',timeout:10000});
  await page.evaluate(()=>document.fonts.ready);if(!meta.preserveScroll)await page.evaluate(()=>window.scrollTo(0,0));if(meta.focusSelector)await page.locator(meta.focusSelector).first().scrollIntoViewIfNeeded();
  const inspect=()=>page.evaluate(()=>{
   const controls=[...document.querySelectorAll('button,summary,input,select,a[href]')].filter(el=>{const b=el.getBoundingClientRect(),s=getComputedStyle(el);return b.width>0&&b.height>0&&s.visibility!=='hidden'&&s.display!=='none';}).map(el=>{const b=el.getBoundingClientRect(),s=getComputedStyle(el);return {action:el.dataset.action||el.tagName.toLowerCase(),label:(el.getAttribute('aria-label')||el.textContent||'').trim().slice(0,100),width:Math.round(b.width*10)/10,height:Math.round(b.height*10)/10,disabled:!!el.disabled,focus:document.activeElement===el,transition:{property:s.transitionProperty,duration:s.transitionDuration,delay:s.transitionDelay,timing:s.transitionTimingFunction},animation:{name:s.animationName,duration:s.animationDuration}};});
   return {documentWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth+1,controls,phase:window.__GAME_TEST__?.getRoom()?.phase,round:window.__GAME_TEST__?.getRoom()?.roundIndex,timer:document.getElementById('timer')?.getAttribute('aria-label')||null,delivery:document.querySelector('.submitted strong')?.textContent||null,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches};
  });
  const layout=await inspect(),screenshots=[];if(['1','2','3','4'].includes(process.env.MOQI_STAGE))layout.stage1=await require('./stage1-probe.cjs').probe(page,scene);if(['2','3','4'].includes(process.env.MOQI_STAGE))layout.stage2=await require('./stage2-probe.cjs').probe(page,scene);if(['3','4'].includes(process.env.MOQI_STAGE))layout.stage3=await require('./stage3-probe.cjs').probe(page);if(process.env.MOQI_STAGE==='4')layout.stage4=await require('./stage4-probe.cjs').probe(page);if(batch===3){layout.scroll=await page.evaluate(()=>({pageY:scrollY,lists:[...document.querySelectorAll('[data-large-list]')].map(e=>({kind:e.dataset.largeList,top:e.scrollTop,height:e.clientHeight,scrollHeight:e.scrollHeight,rows:e.children.length}))}));}
  // Keep every viewport and every 320/1440 supplemental view. At 390px retain full ranking, finish and named results; ready and host-controls remain available in the original audit artifact.
  const supplemental=supplementalFor(scene,width);
  for(const fullPage of [false,...(supplemental?[true]:[])]){
   const name=id+(fullPage?'-full':'')+'.png',p=path.join(OUT,'screenshots',name);
   await page.screenshot({path:p,fullPage,animations:'disabled',caret:'hide',scale:'css',timeout:10000});
   screenshots.push({path:'screenshots/'+name,sha256:hash(p),bytes:fs.statSync(p).size,fullPage});
  }
  let reducedMotion=null;
  if(scene==='ready'){await page.emulateMedia({reducedMotion:'reduce'});reducedMotion=await inspect();await page.emulateMedia({reducedMotion:'no-preference'});}
  const simplify=v=>({id:v.id,impact:v.impact,description:v.description,help:v.help,helpUrl:v.helpUrl,nodes:v.nodes.map(n=>({target:n.target,impact:n.impact,failureSummary:n.failureSummary||null}))});
  let axe;
  try{const a=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();axe={status:'scanned',engine:a.testEngine,violations:a.violations.map(simplify),incomplete:a.incomplete.map(simplify),passes:a.passes.length,inapplicable:a.inapplicable.length};}
  catch(e){axe={status:'error',errorType:e.name};}
  if(process.env.MOQI_FINAL==='1')layout.final=await require('./final-probe.cjs').probe(page,scene);
  const record={id,productSha:sha,toolSha:process.env.GITHUB_SHA||'local-unverified',theme:meta.theme,role:meta.host?'host':'guest',capacity:meta.capacity||20,viewport:{width,height},browser:page.context().browser()?.version(),scene,environment:'loopback-mock-sdk',data:'synthetic',flow:meta.flow||'online-mock',capacityMeaning:batch===2?'public-build limit; tutorial actual players 13; host lobby actual 1':'synthetic room capacity',layout,reducedMotion,axe,screenshots};
  fs.writeFileSync(path.join(OUT,'records',id+'.json'),JSON.stringify(record,null,2));console.log('P2_CAPTURE '+id+' axe='+axe.status+' violations='+(axe.violations?.length??'unknown')+' overflow='+layout.overflow);
 }
 function pack(){
  const themes=['party','panel','minimal'],sizes=['320x568','390x844','1440x900'],common=['choice','guess-disabled','ready','sending','confirmed','reveal','ranking','finished'];
  const expected=plan?plan.expected:(process.env.MOQI_AUDIT_SMOKE==='1'?['party']:themes).flatMap(t=>(process.env.MOQI_AUDIT_SMOKE==='1'?['320x568']:sizes).flatMap(s=>(process.env.MOQI_AUDIT_SMOKE==='1'?['guest']:['host','guest']).flatMap(role=>[...common,...(role==='host'?['host-controls','named-results']:['settling'])].map(scene=>[t,role,20,s,scene].join('-')))));
  const records=fs.readdirSync(path.join(OUT,'records')).filter(n=>n.endsWith('.json')).map(n=>JSON.parse(fs.readFileSync(path.join(OUT,'records',n),'utf8'))),byId=new Map(records.map(r=>[r.id,r]));
  assert.equal(byId.size,records.length,'duplicate IDs');
  const missing=expected.filter(id=>!byId.has(id)),unexpected=records.filter(r=>!expected.includes(r.id)).map(r=>r.id),problems=[],used=new Set();
  for(const r of records){
   if(r.productSha!==sha||r.toolSha!==(process.env.GITHUB_SHA||'local-unverified')||r.environment!=='loopback-mock-sdk')problems.push(r.id+' provenance');
   for(const f of r.screenshots){assert.match(f.path,/^screenshots\/[a-z0-9-]+\.png$/);const p=path.join(OUT,f.path);if(!fs.existsSync(p)||hash(p)!==f.sha256)problems.push(f.path+' missing/hash');used.add(f.path);}
   const supplemental=supplementalFor(r.scene,r.viewport.width);
   const expectedPaths=[r.id+'.png',...(supplemental?[r.id+'-full.png']:[])].map(n=>'screenshots/'+n).sort();
   if(JSON.stringify(r.screenshots.map(f=>f.path).sort())!==JSON.stringify(expectedPaths))problems.push(r.id+' screenshot coverage');
   if(r.axe.status!=='scanned')problems.push(r.id+' axe scan error');
  }
  for(const n of fs.readdirSync(path.join(OUT,'screenshots')))if(!used.has('screenshots/'+n))problems.push(n+' unindexed');
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const totals={expected:expected.length,captured:records.length,missing,unexpected,problems,axeViolations:records.reduce((n,r)=>n+(r.axe.violations?.length||0),0),axeIncomplete:records.reduce((n,r)=>n+(r.axe.incomplete?.length||0),0),overflowScenes:records.filter(r=>r.layout.overflow).map(r=>r.id),pngs:used.size};
  fs.writeFileSync(path.join(OUT,'manifest.json'),JSON.stringify({batch,scope:process.env.MOQI_AUDIT_SMOKE==='1'?'compatibility-smoke':'batch',fixtureSha:batch===2?'3e96c57f42b3f5f1ec0eee86d27c194dbaefa6b7':'ca85249efdc59fa34e1a97141f7e1ba9bbba3040',productSha:sha,toolSha:process.env.GITHUB_SHA||'local-unverified',requestedTools:{node:process.version,playwright:'1.65.1',axePlaywright:'4.10.2'},totals,records},null,2));fs.writeFileSync(path.join(OUT,'reports','summary.json'),JSON.stringify(totals,null,2));
  fs.writeFileSync(path.join(OUT,'index.html'),'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>Moqi Visual Audit Batch '+batch+'</title><style>body{font:16px system-ui;margin:24px;background:#fafafa;color:#161616}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}article{background:white;border:1px solid #ccc;padding:12px;overflow-wrap:anywhere}img{max-width:100%;max-height:380px;object-fit:contain}small{display:block}</style><h1>Batch '+batch+' — '+(batch===3?'大房間、極端排版與恢復':batch===2?'進場、主持與教學':'核心遊玩與結算')+'</h1><p>合成資料；真實凍結前端；非雲端或實機測試。</p><p>'+esc(JSON.stringify(totals))+'</p><main>'+expected.filter(id=>byId.has(id)).map(id=>{const r=byId.get(id);return '<article><h3>'+esc(id)+'</h3>'+r.screenshots.map(f=>'<a href="'+esc(f.path)+'"><img loading="lazy" src="'+esc(f.path)+'" alt="'+esc(id)+(f.fullPage?' full page':' viewport')+'"></a>').join('')+'<small>axe: '+esc(r.axe.status)+' / violations '+(r.axe.violations?.length??'?')+'</small></article>';}).join('')+'</main></html>');
  fs.writeFileSync(path.join(OUT,'README.md'),'# Batch '+batch+(process.env.MOQI_AUDIT_SMOKE==='1'?' compatibility smoke':'')+'\nProduct '+sha+'\nSynthetic mock SDK only. Open index.html; originals in screenshots/. manifest.json includes per-scene axe, layout, button dimensions and computed transitions. Findings are not WCAG certification. 100ms response and actual hover/active behavior are not measured here. This pack covers only the named batch. Full-page captures do not represent a single viewport.\n');
  function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);}
  const files=walk(OUT).filter(p=>!p.endsWith('SHA256SUMS')).sort(),size=files.reduce((n,p)=>n+fs.statSync(p).size,0);
  fs.writeFileSync(path.join(OUT,'SHA256SUMS'),files.map(p=>hash(p)+'  '+path.relative(OUT,p)).join('\n')+'\n');console.log('P2_PACK '+JSON.stringify({...totals,bytes:size}));assert.equal(missing.length+unexpected.length+problems.length,0,'capture pack incomplete');assert(size<=100*1024*1024,'artifact budget exceeded');
 }
 module.exports={capture,OUT,pack};
 if(require.main===module)pack();
})();
