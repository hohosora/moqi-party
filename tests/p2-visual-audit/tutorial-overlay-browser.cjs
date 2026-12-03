'use strict';
// Directed regression only: actual local product UI, mock SDK, no real Firebase.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),base='956387b2023cfa28f1ef61175e3d984f38c89bd0',out=process.env.MOQI_OVERLAY_OUT;
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
const read=p=>fs.readFileSync(path.join(root,p),'utf8'),prior=p=>git('show',base+':'+p);
assert(out);fs.mkdirSync(out,{recursive:true});
assert.equal(git('rev-parse','HEAD').trim(),process.env.GITHUB_SHA);
const expected=['app.js','ui-clarity.css','index.html','tests/p2-visual-audit/tutorial-overlay-browser.cjs','tests/p2-visual-audit/release-core-browser.cjs','tests/p2-visual-audit/final-probe.cjs','.github/workflows/p2-tutorial-overlay-fix.yml'].sort();
assert.deepEqual(git('diff','--name-only',base,'HEAD').trim().split('\n').sort(),expected);
const oldBlock="/* P2-01 stage 1: UI-G-01/G-02 — local tutorial, never a modal or a new input gate.\n   In-flow guide and target remain keyboard/pointer accessible. The existing\n   container decorative ::after is temporarily replaced only during guidance.\n   Non-tutorial play retains the original sticky submit and theme decoration. */\nhtml[data-theme] main.container:has(> .tutorial-guide)::after{\n  content:\"\";display:block;position:fixed;inset:0;z-index:20;\n  width:auto;height:auto;border:0;border-radius:0;box-shadow:none;\n  transform:none;opacity:1;background:rgba(0,0,0,.6);pointer-events:none;\n}\nhtml[data-theme] main.container:has(> .tutorial-guide) > .tutorial-guide{\n  position:relative;z-index:40;\n}\nhtml[data-theme] main.container:has(> .tutorial-guide) > .sticky-submit{\n  position:relative;bottom:auto;z-index:10;\n}\nhtml[data-theme] main.container:has(> .tutorial-guide) > .tutorial-focus,\nhtml[data-theme] main.container:has(> .tutorial-guide) > :has(.tutorial-focus){\n  position:relative;z-index:30;\n}\n/* Preserve a readable focus area even when the target is inside the vote\n   section. No pointer-events:none on real controls; no focus trap. */\nhtml[data-theme] main.container:has(> .tutorial-guide) > .tutorial-focus:focus-within,\nhtml[data-theme] main.container:has(> .tutorial-guide) > :has(.tutorial-focus):focus-within{\n  z-index:30;\n}\n\n",newBlock="/* P2-01 stage 1: UI-G-01/G-02 — local tutorial, never a modal or a new input gate.\n   Keep the same in-flow guide and exact focus target above a viewport backdrop.\n   A body-level pseudo-element avoids the mechanical chassis' clipping and\n   stacking context, and is removed automatically when the guide is removed. */\nhtml[data-theme] body:has(#app main.container > .tutorial-guide)::after{\n  content:\"\";display:block;position:fixed;inset:0;z-index:20;\n  width:auto;height:100vh;height:100dvh;min-height:100%;\n  background:#000;opacity:.6;will-change:opacity;pointer-events:none;\n}\nhtml[data-theme] main.container:has(> .tutorial-guide){\n  z-index:auto;isolation:auto;\n}\nhtml[data-theme] main.container:has(> .tutorial-guide)::after{content:none}\nhtml[data-theme] main.container:has(> .tutorial-guide) > .tutorial-guide{\n  position:relative;z-index:40;\n}\nhtml[data-theme] main.container:has(> .tutorial-guide) > .sticky-submit{\n  position:relative;bottom:auto;z-index:10;\n}\n/* Do not promote a whole parent section when its child is the target.\n   Release only the ancestor stacking contexts on the focus path. */\nhtml[data-theme] main.container:has(> .tutorial-guide) :has(.tutorial-focus){\n  z-index:auto;isolation:auto;\n}\nhtml[data-theme] main.container:has(> .tutorial-guide) .tutorial-focus{\n  position:relative;z-index:30;\n}\n\n";
assert.equal(prior('ui-clarity.css').split(oldBlock).length,2);
assert.equal(read('ui-clarity.css'),prior('ui-clarity.css').replace(oldBlock,()=>newBlock)+"\n/* F11: keep selected self-answer ink on a continuous light cyan surface.\n   Separate the text from the chassis gradient, inset shadow and indicator. */\nhtml[data-theme=\"panel\"] .vote-area.vote-step-choice .option.selected > span:last-child{\n  position:relative;z-index:1;color:#103339;background:#b9f5f5;text-shadow:none;\n}\n"+"\n/* TUT: the minimal theme's external soft-raised shadow paints beyond the\n   focused element above the viewport backdrop. Keep the gold focus outline\n   and surface; suppress only that external shadow during active guidance. */\nhtml[data-theme=\"minimal\"] main.container:has(> .tutorial-guide) .tutorial-focus{\n  box-shadow:none;\n}\n");
const oldTarget="target:'.sticky-submit'",newTarget="target:'.sticky-submit > button[data-action=\"submit\"]'";
assert.equal(prior('app.js').split(oldTarget).length,2);
assert.equal(read('app.js'),prior('app.js').replace(oldTarget,()=>newTarget));
let expectedIndex=prior('index.html');
for(const p of ['app.js','ui-clarity.css']){
 const old=p+'?v=git-'+git('rev-parse',base+':'+p).trim(),next=p+'?v=git-'+git('hash-object',p).trim();
 assert.equal(expectedIndex.split(old).length,2);expectedIndex=expectedIndex.replace(old,next);
}
assert.equal(read('index.html'),expectedIndex);
console.log('P2_OVERLAY_SCOPE_PASS '+process.env.GITHUB_SHA);
const source=read('tests/host-create-browser.cjs'),marker='async function main(){',temp=path.join(root,'tests/.p2-overlay-temporary.cjs');
assert.equal(source.split(marker).length,2);assert(!fs.existsSync(temp));
async function main(){
 const cp=require('node:child_process'),{webkit}=require('playwright'),base='956387b2023cfa28f1ef61175e3d984f38c89bd0',out=process.env.MOQI_OVERLAY_OUT,results=[],errors=[],failures=[];
 const diagnostic=process.env.MOQI_TUT_DIAG_ONLY==='1',focused=process.env.MOQI_TUT_FOCUS_ONLY==='1',guideDiag=process.env.MOQI_TUT_GUIDE_DIAG==='1',targetFocus=process.env.MOQI_TUT_TARGET_ONLY==='1';
 assert(!(diagnostic&&focused),'diagnostic and verification must be separate');
 const prior=Object.fromEntries(['app.js','ui-clarity.css','index.html'].map(p=>[p,cp.execFileSync('git',['show',base+':'+p],{cwd:root})]));
 const allowed=new Set(['index.html','app.js','styles.css','retro-mechanical.css','ui-clarity.css','emoji-compat.js','assets/white-dog-hd.svg','assets/white-dog-pixel-hd.svg','assets/white-dog.webp']);
 const type=p=>p.endsWith('.css')?'text/css':p.endsWith('.js')?'text/javascript':'text/html';
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{
 for(const [engine,kind,viewport] of [['webkit',webkit,{width:390,height:844}],['chromium',chromium,{width:320,height:568}]]){
  if((diagnostic||focused||guideDiag)&&engine!=='webkit')continue;
  if(targetFocus&&engine!=='chromium')continue;
  const browser=await kind.launch(engine==='chromium'?{headless:true,args:['--no-sandbox']}:{headless:true});
  try{
  for(const theme of ['party','panel','minimal'])for(const side of ['before','after']){
   if((diagnostic||focused||guideDiag)&&(theme!=='minimal'||side!=='after'))continue;
   if(targetFocus&&(theme!=='panel'||side!=='after'))continue;
   const ctx=await browser.newContext({viewport,screen:viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'}),page=await ctx.newPage();
   try{
    page.on('pageerror',e=>errors.push({engine,theme,side,error:String(e)}));
    await ctx.addInitScript(()=>{let seed=22127;Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};const gate=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};window.__hostMock={events:[],token:gate(),room:gate(),host:gate(),failRoom:false};});
    await ctx.route('**/*',route=>{
     const u=new URL(route.request().url()),p=u.pathname==='/'?'index.html':u.pathname.slice(1);
     if(u.origin===origin){
      if(p==='firebase-config.js')return route.fulfill({contentType:'text/javascript',body:'window.GAME_FIREBASE_CONFIG={apiKey:"mock-only",projectId:"demo-moqi-overlay",appId:"1:123:web:mock",authDomain:"localhost"};'});
      if(p==='app-check-config.js')return route.fulfill({contentType:'text/javascript',body:'window.GAME_APP_CHECK_SITE_KEY="mock-only";'});
      if(side==='before'&&Object.hasOwn(prior,p))return route.fulfill({contentType:type(p),body:prior[p]});
      return allowed.has(p)?route.continue():route.abort();
     }
     const key=u.pathname.split('/').at(-1);
     if(u.origin==='https://www.gstatic.com'&&u.pathname==='/firebasejs/11.10.0/'+key&&Object.hasOwn(modules,key))return route.fulfill({contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:modules[key]});
     return route.abort();
    });
    const tap=a=>page.locator('[data-action="'+a+'"]').first().tap();
    await page.clock.install();
    await page.goto(origin+'/',{waitUntil:'domcontentloaded'});await page.locator('.brand-title').waitFor();
    if(theme!=='party'){await tap('open-host');await tap('choose-host-custom');await page.locator('[data-action="choose-theme"][data-theme-id="'+theme+'"]').tap();await tap('brand-home');}
    await page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme);
    const capture=async(step,tag=step,view='target')=>{
     const guide=page.locator('[data-tutorial-step="'+step+'"]'),target=page.locator('.tutorial-focus');
     await guide.waitFor();assert.equal(await target.count(),1);
     let retryTrace=null;
     if(view==='target-retry'){
      // Preserve the first capture. A new view must show the exact same
      // target and tutorial step, without advancing or modifying the UI.
      retryTrace=[];
      for(let attempt=0;attempt<3;attempt++){
       const before=await target.evaluate(e=>{const r=e.getBoundingClientRect();return {y:r.y,h:r.height,scrollY,viewport:innerHeight};});
       await target.scrollIntoViewIfNeeded();
       await target.evaluate(e=>{const r=e.getBoundingClientRect();window.scrollTo({top:Math.round(scrollY+r.top-Math.max(0,(innerHeight-r.height)/2)),behavior:'instant'});});
       await page.waitForTimeout(250);
       await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
       const after=await target.evaluate(e=>{const r=e.getBoundingClientRect(),g=document.querySelector('.tutorial-guide').getBoundingClientRect();const visible=Math.max(0,Math.min(innerHeight,r.bottom-5)-Math.max(0,r.top+5));return {y:r.y,h:r.height,scrollY,viewport:innerHeight,visible,guideY:g.y,guideH:g.height};});
       retryTrace.push({attempt,before,after});
       if(after.visible>=20)break;
      }
     }else if(view==='top')await page.evaluate(()=>window.scrollTo(0,0));
     else await (view==='guide'?guide:target).evaluate(e=>{const r=e.getBoundingClientRect();window.scrollTo(0,Math.round(scrollY+r.top-Math.max(0,(innerHeight-r.height)/2)));});
     // Wait for real rendering and touch-scroll momentum to settle; no
     // mutation of the tested guide, target, layout or background pixels.
     await page.waitForTimeout(250);
     if(!diagnostic&&!guideDiag)await page.mouse.move(0,0);
     await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     const state=await page.evaluate(()=>{
      const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};
      const g=document.querySelector('.tutorial-guide'),t=document.querySelector('.tutorial-focus'),m=document.querySelector('main.container'),body=getComputedStyle(document.body,'::after'),old=getComputedStyle(m,'::after');
      return {guide:rect(g),target:rect(t),targetTag:t.tagName,targetAction:t.dataset.action||null,width:innerWidth,height:innerHeight,visualHeight:visualViewport?.height,scrollY,body:{content:body.content,position:body.position,z:body.zIndex,background:body.backgroundColor,opacity:body.opacity,width:body.width,height:body.height},old:{content:old.content,background:old.backgroundColor,z:old.zIndex},guideZ:getComputedStyle(g).zIndex,targetZ:getComputedStyle(t).zIndex,mainZ:getComputedStyle(m).zIndex,mainIsolation:getComputedStyle(m).isolation};
     });
     const filename=engine+'-'+theme+'-'+side+'-'+tag+'.png';
     // Freeze incidental theme transitions without altering layout or z-index.
     const freeze=await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}'});
     // Flush style changes and compositor frames before each capture. Without
     // this WebKit can return a prior frame after changing the pseudo element.
     const settled=()=>page.evaluate(()=>new Promise(r=>{getComputedStyle(document.body,'::after').backgroundColor;requestAnimationFrame(()=>requestAnimationFrame(r));}));
     // Compare the same input state. Touch emulation retains a synthetic hover
     // on the last tapped button; WebKit may recompute it on a style mutation.
     // Move the pointer to the noninteractive viewport corner, not onto a
     // control, and assert actual hover/filter/geometry on every frame.
     const inputState=()=>page.evaluate(()=>[...document.querySelectorAll('.tutorial-guide button,.tutorial-focus,.tutorial-focus button')].map(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {hover:e.matches(':hover'),active:e.matches(':active'),filter:s.filter,transform:s.transform,x:r.x,y:r.y,w:r.width,h:r.height};}));
     const neutral=async()=>{if(!diagnostic&&!guideDiag){await page.mouse.move(1,1);await page.mouse.move(0,0);}await settled();await page.waitForTimeout(200);};
     await neutral();
     const inputOn=await inputState();
     if(!diagnostic&&!guideDiag)assert(inputOn.every(s=>!s.hover&&!s.active),'screenshot has retained input state');
     const on=await page.screenshot({path:path.join(out,filename),animations:'disabled',scale:'css'});
     let pixels=null;
     if(side==='after'){
      assert.equal(state.body.position,'fixed');assert.equal(state.body.z,'20');assert.equal(state.body.background,'rgb(0, 0, 0)');assert.equal(state.body.opacity,'0.6');assert.equal(state.old.content,'none');
      assert(parseFloat(state.body.height)>=state.height-1);assert(parseFloat(state.body.width)>=state.width-1);
      assert(+state.guideZ>20&&+state.targetZ>20);assert.equal(state.mainZ,'auto');assert.equal(state.mainIsolation,'auto');
      if(step==='submit'){assert.equal(state.targetTag,'BUTTON');assert.equal(state.targetAction,'submit');}
      // Compare actual rendered pixels with the *same* viewport and layout,
      // disabling only the backdrop for the reference image.
      const style=await page.addStyleTag({content:'html[data-theme] body:has(#app main.container > .tutorial-guide)::after{opacity:0!important}'});
      let off,inputOff;try{await neutral();inputOff=await inputState();off=await page.screenshot({animations:'disabled',scale:'css'});}finally{await style.evaluate(e=>e.remove());}
      await neutral();
      const inputRepeat=await inputState();
      const repeat=await page.screenshot({animations:'disabled',scale:'css'});
      if(!diagnostic&&!guideDiag){assert.deepEqual(inputOff,inputOn,'reference input geometry/filter changed');assert.deepEqual(inputRepeat,inputOn,'repeat input geometry/filter changed');}
      if(guideDiag&&step==='submit'){
       fs.writeFileSync(path.join(out,filename.replace('.png','-off.png')),off);
       fs.writeFileSync(path.join(out,filename.replace('.png','-repeat.png')),repeat);
       const shots={on:on.toString('base64'),off:off.toString('base64'),repeat:repeat.toString('base64')};
       const backdrop='html[data-theme] body:has(#app main.container > .tutorial-guide)::after';
       const take=async(key,rule)=>{
        const style=await page.addStyleTag({content:rule});
        try{await settled();await page.waitForTimeout(200);const buf=await page.screenshot({path:path.join(out,filename.replace('.png','-'+key+'.png')),animations:'disabled',scale:'css'});shots[key]=buf.toString('base64');}
        finally{await style.evaluate(e=>e.remove());await settled();}
       };
       // Same geometry; reference retains the compositor layer's opacity.
       await take('transparent',backdrop+'{background:transparent!important}');
       await take('transparentRepeat',backdrop+'{background:transparent!important}');
       // Negative control: put the actual guide under the actual backdrop.
       await take('negative','.tutorial-guide{z-index:19!important}');
       // Independently isolate potential product compositor effects.
       for(const [key,rule] of [['isolated','.tutorial-guide{isolation:isolate!important}'],['promoted','.tutorial-guide{transform:translateZ(0)!important}']]){
        await take(key+'On',rule);
        await take(key+'Off',rule+backdrop+'{opacity:0!important}');
       }
       const guideReport=await page.evaluate(async({shots,state})=>{
        const decode=async data=>{const i=new Image();i.src='data:image/png;base64,'+data;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);return {w:c.width,h:c.height,p:x.getImageData(0,0,c.width,c.height).data}};
        const all=Object.fromEntries(await Promise.all(Object.entries(shots).map(async([k,v])=>[k,await decode(v)])));
        const rgb=(k,x,y)=>Array.from(all[k].p.slice((y*all[k].w+x)*4,(y*all[k].w+x)*4+3));
        const same=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<=5);
        const dim=(a,b)=>a.every((v,i)=>Math.abs(v*.4-b[i])<=5);
        const rect=(x,y,r,p)=>x>r.x-p&&x<r.x+r.w+p&&y>r.y-p&&y<r.y+r.h+p;
        const count={guide:{total:0,original:0,transparent:0,transparentStable:0,negativeSame:0,negativeDim:0,isolated:0,promoted:0},outside:{total:0,original:0,transparent:0},target:{total:0,original:0,transparent:0}},bad=[];
        const styleOf=e=>{const s=getComputedStyle(e);return {tag:e.tagName,cls:String(e.className),text:(e.childElementCount===0?e.textContent:'').slice(0,100),z:s.zIndex,position:s.position,opacity:s.opacity,shadow:s.boxShadow,textShadow:s.textShadow,filter:s.filter,backdropFilter:s.backdropFilter,background:s.backgroundColor,transform:s.transform,isolation:s.isolation};};
        for(let y=2;y<all.on.h-1;y+=7)for(let x=2;x<all.on.w-1;x+=7){
         const on=rgb('on',x,y),off=rgb('off',x,y);if(Math.max(...off)<24)continue;
         const trans=rgb('transparent',x,y),guide=rect(x,y,state.guide,-5),target=rect(x,y,state.target,-5)&&!rect(x,y,state.guide,5),outside=!rect(x,y,state.guide,12)&&!rect(x,y,state.target,12);
         if(guide){
          const g=count.guide;g.total++;if(same(on,off))g.original++;if(same(on,trans))g.transparent++;if(same(trans,rgb('transparentRepeat',x,y)))g.transparentStable++;
          if(same(on,rgb('negative',x,y)))g.negativeSame++;if(dim(on,rgb('negative',x,y)))g.negativeDim++;
          if(same(rgb('isolatedOn',x,y),rgb('isolatedOff',x,y)))g.isolated++;
          if(same(rgb('promotedOn',x,y),rgb('promotedOff',x,y)))g.promoted++;
          if(!same(on,off))bad.push({x,y,on,off,repeat:rgb('repeat',x,y),transparent:trans,negative:rgb('negative',x,y),isolatedOn:rgb('isolatedOn',x,y),isolatedOff:rgb('isolatedOff',x,y),promotedOn:rgb('promotedOn',x,y),promotedOff:rgb('promotedOff',x,y),hit:document.elementsFromPoint(x,y).map(styleOf)});
         }
         if(outside){const o=count.outside;o.total++;if(dim(off,on))o.original++;if(dim(trans,on))o.transparent++;}
         if(target){const o=count.target;o.total++;if(same(off,on))o.original++;if(same(trans,on))o.transparent++;}
        }
        return {count,bad};
       },{shots,state});
       fs.writeFileSync(path.join(out,filename.replace('.png','-guide-diagnosis.json')),JSON.stringify({state,...guideReport},null,2));
       console.log('P2_GUIDE_DIAG '+JSON.stringify({filename,count:guideReport.count,bad:guideReport.bad.length,examples:guideReport.bad.slice(0,3)}));
      }
      pixels=await page.evaluate(async({on,off,repeat,state})=>{
       const decode=async data=>{const i=new Image();i.src='data:image/png;base64,'+data;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);return {w:c.width,h:c.height,p:x.getImageData(0,0,c.width,c.height).data}};
       const a=await decode(on),b=await decode(off),c=await decode(repeat),inRect=(x,y,r,pad)=>x>r.x-pad&&x<r.x+r.w+pad&&y>r.y-pad&&y<r.y+r.h+pad;
       let dark=0,total=0,targetBright=0,targetTotal=0,guideBright=0,guideTotal=0,bottom=0,bottomTotal=0,unstable=0,eligible=0;
       const stability={guide:{eligible:0,unstable:0},target:{eligible:0,unstable:0},outside:{eligible:0,unstable:0},bottom:{eligible:0,unstable:0}};
       for(let y=2;y<a.h-1;y+=7)for(let x=2;x<a.w-1;x+=7){
        const k=(y*a.w+x)*4,old=[b.p[k],b.p[k+1],b.p[k+2]],next=[a.p[k],a.p[k+1],a.p[k+2]];
        if(Math.max(...old)<24)continue;eligible++;
        const inGuide=inRect(x,y,state.guide,-5),inTarget=inRect(x,y,state.target,-5)&&!inRect(x,y,state.guide,5),outside=!inRect(x,y,state.target,12)&&!inRect(x,y,state.guide,12);
        const regions=[...(inGuide?['guide']:[]),...(inTarget?['target']:[]),...(outside?['outside']:[]),...(outside&&y>a.h-36?['bottom']:[])];
        for(const region of regions)stability[region].eligible++;
        const stable=!next.some((v,i)=>Math.abs(v-c.p[k+i])>5);if(!stable){unstable++;for(const region of regions)stability[region].unstable++;}
        const same=stable&&old.every((v,i)=>Math.abs(v-next[i])<=5);
        if(inGuide){guideTotal++;if(same)guideBright++;}
        if(inTarget){targetTotal++;if(same)targetBright++;}
        if(outside){total++;const ok=stable&&old.every((v,i)=>Math.abs(v*.4-next[i])<=5);if(ok)dark++;if(y>a.h-36){bottomTotal++;if(ok)bottom++;}}
       }
       return {dark,total,targetBright,targetTotal,guideBright,guideTotal,bottom,bottomTotal,unstable,eligible,stability};
      },{on:on.toString('base64'),off:off.toString('base64'),repeat:repeat.toString('base64'),state});
     }
     if(diagnostic&&side==='after'){
      const normalOff=await page.addStyleTag({content:'html[data-theme] body:has(#app main.container > .tutorial-guide)::after{opacity:0!important}'});
      await settled();await page.waitForTimeout(200);
      const rawOff=await page.screenshot({path:path.join(out,filename.replace('.png','-off.png')),animations:'disabled',scale:'css'});
      await normalOff.evaluate(e=>e.remove());await settled();
      const layers=await page.evaluate(()=>{
       const nodes=[...document.querySelectorAll('.tutorial-guide,.tutorial-focus,.tutorial-focus *, .tutorial-guide *')];
       const describe=e=>{const r=e.getBoundingClientRect();const read=p=>{const s=getComputedStyle(e,p);return Object.fromEntries(['position','zIndex','opacity','boxShadow','textShadow','filter','backdropFilter','mixBlendMode','isolation','backgroundColor','backgroundImage','outline','outlineOffset','content','width','height','transform','overflow','pointerEvents'].map(k=>[k,s[k]]));};return {tag:e.tagName,cls:String(e.className),rect:{x:r.x,y:r.y,w:r.width,h:r.height},style:read(null),before:read('::before'),after:read('::after')};};
       return {nodes:nodes.map(describe),body:describe(document.body),main:describe(document.querySelector('main.container'))};
      });
      const images={on:on.toString('base64'),off:rawOff.toString('base64')};
      // Counterfactuals isolate paint contributors without changing layout,
      // each sampled with the actual backdrop on and off.
      for(const [key,rule] of [
       ['targetShadow','.tutorial-focus{box-shadow:none!important}'],
       ['guideShadow','.tutorial-guide{box-shadow:none!important}'],
       ['bothShadows','.tutorial-focus,.tutorial-guide{box-shadow:none!important}'],
       ['targetOutline','.tutorial-focus{outline:none!important}']
      ]){
       const control=await page.addStyleTag({content:rule});
       await settled();await page.waitForTimeout(200);
       const con=await page.screenshot({path:path.join(out,filename.replace('.png','-'+key+'-on.png')),animations:'disabled',scale:'css'});
       const offStyle=await page.addStyleTag({content:'html[data-theme] body:has(#app main.container > .tutorial-guide)::after{opacity:0!important}'});
       await settled();await page.waitForTimeout(200);
       const coff=await page.screenshot({path:path.join(out,filename.replace('.png','-'+key+'-off.png')),animations:'disabled',scale:'css'});
       await offStyle.evaluate(e=>e.remove());await control.evaluate(e=>e.remove());await settled();
       images[key+'On']=con.toString('base64');images[key+'Off']=coff.toString('base64');
      }
      const diagnosis=await page.evaluate(async({images,state})=>{
       const decode=async data=>{const i=new Image();i.src='data:image/png;base64,'+data;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);return {w:c.width,h:c.height,p:x.getImageData(0,0,c.width,c.height).data}};
       const all=Object.fromEntries(await Promise.all(Object.entries(images).map(async([key,v])=>[key,await decode(v)])));
       const a=all.on,b=all.off,rect=(x,y,r,p)=>x>r.x-p&&x<r.x+r.w+p&&y>r.y-p&&y<r.y+r.h+p;
       const rgb=(im,x,y)=>Array.from(im.p.slice((y*im.w+x)*4,(y*im.w+x)*4+3));
       const keys=['targetShadow','guideShadow','bothShadows','targetOutline'],bad=[],counts=Object.fromEntries(['original',...keys,'negative'].map(k=>[k,{pass:0,total:0}]));
       const ok=(on,off)=>off.every((v,i)=>Math.abs(v*.4-on[i])<=5);
       for(let y=2;y<a.h-1;y+=7)for(let x=2;x<a.w-1;x+=7){
        if(rect(x,y,state.target,12)||rect(x,y,state.guide,12))continue;
        const old=rgb(b,x,y),actual=rgb(a,x,y);if(Math.max(...old)<24)continue;
        counts.original.total++;if(ok(actual,old))counts.original.pass++;
        counts.negative.total++;if(ok(old,old))counts.negative.pass++;
        const controls={};for(const key of keys){const on=rgb(all[key+'On'],x,y),off=rgb(all[key+'Off'],x,y);const pass=ok(on,off);counts[key].total++;if(pass)counts[key].pass++;controls[key]={on,off,pass};}
        if(!ok(actual,old))bad.push({x,y,actual,off:old,expected:old.map(v=>v*.4),delta:actual.map((v,i)=>v-old[i]*.4),hit:document.elementsFromPoint(x,y).map(e=>({tag:e.tagName,cls:String(e.className)})),controls});
       }
       return {counts,bad};
      },{images,state});
      fs.writeFileSync(path.join(out,filename.replace('.png','-diagnosis.json')),JSON.stringify({state,layers,...diagnosis},null,2));
      console.log('P2_TUT_DIAG '+JSON.stringify({filename,counts:diagnosis.counts,bad:diagnosis.bad.length,first:diagnosis.bad.slice(0,2),target:layers.nodes.find(x=>x.cls.includes('tutorial-focus')),guide:layers.nodes.find(x=>x.cls.includes('tutorial-guide'))}));
     }
     await freeze.evaluate(e=>e.remove());
     const entry={engine,theme,side,step,tag,view,filename,state,pixels,inputOn,retryTrace};results.push(entry);
     console.log('P2_OVERLAY_SAMPLE '+JSON.stringify({engine,theme,side,step,tag,view,pixels}));
     return entry;
    };
    const snap=async(step,tag=step)=>{
     const records=[await capture(step,tag)];
     // A long target can fill the viewport; obtain non-target samples at a
     // separate scroll position instead of failing an empty sample or
     // calling the obscured region a pass.
     if(step==='welcome'||step==='submit'||(side==='after'&&records[0].pixels.total<20))records.push(await capture(step,tag+'-top','top'));
     if(side!=='after'||diagnostic||guideDiag)return;
     if(!records.some(r=>r.pixels.guideTotal>=20))records.push(await capture(step,tag+'-guide','guide'));
     // Independent regions need independent views. The guide and backdrop
     // can already pass while the actual target is entirely off-screen.
     // Add evidence, never discard existing records or weaken a gate.
     if(records.reduce((n,r)=>n+r.pixels.targetTotal,0)<20){
      const extra=await capture(step,tag+'-target-retry','target-retry');
      records.push(extra);
      console.log('P2_TARGET_RECAPTURE '+JSON.stringify({engine,theme,step,tag,first:records[0].state,target:extra.state,trace:extra.retryTrace,pixels:extra.pixels}));
     }
     const sum=k=>records.reduce((n,r)=>n+r.pixels[k],0);
     const label=engine+'/'+theme+'/'+step+'/'+tag+' ';
     try{
     assert(sum('total')>=20,label+' no non-target sample');
     for(const r of records){
      const p=r.pixels;
      // Separate essential backdrop/guide/submit samples from incidental
      // animation or compositing inside the choice grid and translucent lists.
      // Never count unstable pixels as successes; require 95% stability in
      // the regions actually used to certify the two reported defects.
      assert(p.eligible>0,label+' empty screenshot');
      for(const region of ['outside','bottom','guide',...(step==='submit'?['target']:[])]){
       const s=p.stability[region];
       if(s.eligible>=20)assert(s.unstable/s.eligible<=.05,label+' unstable '+region+' '+JSON.stringify(s));
      }
      if(p.total>=20)assert(p.dark/p.total>=.95,label+JSON.stringify(p)+' non-target coverage');
      if(p.bottomTotal>=20)assert(p.bottom/p.bottomTotal>=.95,label+JSON.stringify(p)+' bottom coverage');
     }
     assert(sum('guideTotal')>=20&&sum('guideBright')/sum('guideTotal')>=.95,label+' guide paint');
     assert(sum('targetTotal')>=20,label+' no target sample');
     // Only the submit button is guaranteed to be a solid painted surface.
     // Transparent grid/list gaps legitimately show the dimmed background;
     // retain the real pixel counts and verify that some actual target paint
     // is unchanged, with the same z-index/DOM assertions for every step.
     if(step==='submit')assert(sum('targetBright')/sum('targetTotal')>=.95,label+' submit paint');
     else assert(sum('targetBright')>=20,label+' no undimmed target paint');
     }catch(e){if(focused||targetFocus)throw e;failures.push({label,error:String(e)});console.error('P2_TUT_GATE_FAIL '+JSON.stringify(failures.at(-1)));}
    };
    await tap('demo');if(!targetFocus)await snap('welcome');if(diagnostic){const events=await page.evaluate(()=>window.__hostMock.events.slice());assert(!events.includes('signin')&&!events.includes('batch-write'));continue;}await tap('tutorial-continue');
    if(side==='after')await snap('choice');
    if(targetFocus){const events=await page.evaluate(()=>window.__hostMock.events.slice());assert(!events.includes('signin')&&!events.includes('batch-write'));continue;}
    await page.locator('[data-choice="0"]').tap();
    if(side==='after')await snap('guess');await page.locator('[data-guess="1"]').tap();
    if(side==='after')await snap('double');await tap('tutorial-continue');await snap('submit');
    if(guideDiag||focused){const events=await page.evaluate(()=>window.__hostMock.events.slice());assert(!events.includes('signin')&&!events.includes('batch-write'));continue;}
    if(side==='after'){
     await page.setViewportSize({width:viewport.width,height:viewport.height-120});await snap('submit','submit-short-viewport');await page.setViewportSize(viewport);
     await tap('submit');await snap('wait');await tap('tutorial-continue');await page.clock.fastForward(10000);await snap('result');await tap('tutorial-continue');
     for(let round=1;round<3;round++){
      assert.equal(await page.evaluate(()=>window.__GAME_TEST__.getRoom().roundIndex),round);
      await page.locator('[data-choice="0"]').tap();await page.locator('[data-guess="1"]').tap();await tap('submit');await page.clock.fastForward(10000);await tap('tutorial-next');
     }
     await snap('final');await tap('tutorial-continue');assert.equal(await page.locator('.tutorial-guide,.tutorial-focus').count(),0);
     assert.equal(await page.evaluate(()=>getComputedStyle(document.body,'::after').content),'none');
     await tap('tutorial-exit');await page.locator('.simple-home-hero').waitFor();await tap('demo');await tap('tutorial-skip-all');
     assert.equal(await page.locator('.tutorial-guide,.tutorial-focus').count(),0);assert.equal(await page.evaluate(()=>getComputedStyle(document.body,'::after').content),'none');
     await tap('tutorial-help');await snap('choice','help');
    }
    const events=await page.evaluate(()=>window.__hostMock.events.slice());assert(!events.includes('signin')&&!events.includes('batch-write'),'tutorial must not authenticate or write');
   }finally{await ctx.close();}
  }
  }finally{await browser.close();}
 }
 assert.deepEqual(errors,[]);assert.deepEqual(failures,[],'one or more original TUT gates failed');console.log((diagnostic||guideDiag?'P2_DIAGNOSTIC_COMPLETE_NOT_RELEASE_PASS ':targetFocus?'P2_TUT_TARGET_PASS ':focused?'P2_TUT_FOCUS_PASS ':'P2_OVERLAY_PASS ')+JSON.stringify({screens:results.length,scope:diagnostic||guideDiag?'single failure diagnostic only':targetFocus?'Chromium panel choice verification with original gates':focused?'welcome and submit verification with original gates':'WebKit and Chromium mobile emulation; not physical Safari'}));
 }finally{fs.writeFileSync(path.join(out,'overlay-evidence.json'),JSON.stringify({head:process.env.GITHUB_SHA,base,scope:'offline SDK mock, mobile browser emulation, not physical devices',results,errors,failures},null,2));await new Promise(r=>server.close(r));}
}
try{fs.writeFileSync(temp,source.split(marker)[0]+'\n('+main.toString()+')().catch(e=>{console.error(e);server.close();process.exitCode=1});\n',{flag:'wx'});cp.execFileSync(process.execPath,[temp],{cwd:root,stdio:'inherit',timeout:12*60*1000});}finally{fs.rmSync(temp,{force:true});}
