'use strict';
// Actual Chromium HTTP cache, local-only. CDP blocks external HTTPS; no routing,
// which would disable browser caching. No Firebase emulator/cloud calls here.
const fs=require('node:fs'),cp=require('node:child_process'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{chromium}=require('playwright');
const p1='8637a2fc2be5d33cb09000fe6ce10418738a9f11';
const {paths}=require('../p0-capacity/staging-fingerprint.cjs'),names=['styles.css','retro-mechanical.css','ui-clarity.css','firebase-config.js','app-check-config.js','emoji-compat.js','app.js'];
const hash=b=>crypto.createHash('sha256').update(b).digest('hex'),fromGit=p=>cp.execFileSync('git',['show',p1+':'+p],{maxBuffer:16*1024*1024});
const previous='76357a797eb85ed5a4fd9788cf67f3251a43341c',prior=Object.fromEntries(paths.map(p=>[p,cp.execFileSync('git',['show',previous+':'+p],{maxBuffer:16*1024*1024})]));
const old=Object.fromEntries(paths.map(p=>[p,fromGit(p)])),next=Object.fromEntries(paths.map(p=>[p,fs.readFileSync(p)]));
let current=old;const requests=[],types={'.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.webp':'image/webp'};
const srv=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1'),p=u.pathname==='/'?'index.html':u.pathname.slice(1),b=current[p];
 if(!b){res.writeHead(404);return res.end();}
 requests.push({url:u.pathname+u.search,sha256:hash(b)});
 res.writeHead(200,{'Content-Type':types[p.slice(p.lastIndexOf('.'))]||'application/octet-stream','Cache-Control':p==='index.html'?'no-store':'public, max-age=86400, immutable'});res.end(b);
});
async function session(browser,origin){
 const ctx=await browser.newContext({serviceWorkers:'block'}),page=await ctx.newPage(),cdp=await ctx.newCDPSession(page);
 await cdp.send('Network.enable');await cdp.send('Network.setBlockedURLs',{urls:['https://*']});
 const loaded=[];cdp.on('Network.responseReceived',e=>{if(e.response.url.startsWith(origin+'/'))loaded.push({url:e.response.url.slice(origin.length),disk:!!e.response.fromDiskCache,serviceWorker:!!e.response.fromServiceWorker});});
 return {ctx,page,loaded};
}
async function visit(s,origin,assets,label){
 const start=requests.length,networkStart=s.loaded.length;
 await s.page.goto(origin+'/',{waitUntil:'load'});const urls=await s.page.evaluate(()=>[...document.querySelectorAll('link[rel="stylesheet"][href],script[src]')].map(e=>e.getAttribute(e.tagName==='LINK'?'href':'src')));
 assert.equal(urls.length,names.length);
 const checks=[];
 for(const name of names){
  const ref=urls.find(u=>u.split('?')[0]===name);assert(ref,'entry reference '+name);
  const data=await s.page.evaluate(async ref=>{const response=await fetch(ref);if(!response.ok)throw Error('asset response '+response.status);return Array.from(new Uint8Array(await response.arrayBuffer()));},ref);
  assert.equal(hash(Buffer.from(data)),hash(assets[name]),label+' '+name);checks.push({name,ref,sha256:hash(Buffer.from(data))});
 }
 const net=requests.slice(start),seen=s.loaded.slice(networkStart);
 assert(seen.every(x=>!x.serviceWorker),'unexpected service worker');
 return {label,checks,serverRequests:net,networkResponses:seen};
}
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+srv.address().port;
 let browser;try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
 const cold=await session(browser,origin);current=next;const c=await visit(cold,origin,next,'cold candidate');await cold.ctx.close();
 const warm=await session(browser,origin);current=old;const o=await visit(warm,origin,old,'old cache prime');
 current=next;const n=await visit(warm,origin,next,'upgrade with old cache');
 for(const name of ['app.js','ui-clarity.css']){
  const oldRef=o.checks.find(x=>x.name===name),newRef=n.checks.find(x=>x.name===name);
  assert.notEqual(oldRef.ref,newRef.ref);assert.notEqual(oldRef.sha256,newRef.sha256);
  assert(n.serverRequests.some(x=>x.url==='/'+newRef.ref&&x.sha256===newRef.sha256),'new changed asset must reach origin');
 }
 const reload=await visit(warm,origin,next,'warm candidate reload');
 for(const name of ['app.js','ui-clarity.css'])assert(!reload.serverRequests.some(x=>x.url==='/'+n.checks.find(c=>c.name===name).ref),'expected HTTP cache hit '+name);
 current=old;const rollback=await visit(warm,origin,old,'rollback to cached P1 entry');await warm.ctx.close();
 const f07=await session(browser,origin);current=prior;const prime=await visit(f07,origin,prior,'INT prior cache prime');
 current=next;const upgrade=await visit(f07,origin,next,'F07 upgrade with INT cache');
 for(const name of names){
  const a=prime.checks.find(x=>x.name===name),b=upgrade.checks.find(x=>x.name===name);
  assert.equal(a.ref===b.ref,name!=='app.js');assert.equal(a.sha256===b.sha256,name!=='app.js');
  if(name==='app.js')assert(upgrade.serverRequests.some(x=>x.url==='/'+b.ref&&x.sha256===b.sha256),'F07 new app reaches origin');
 }
 const again=await visit(f07,origin,next,'F07 warm reload');assert(!again.serverRequests.some(x=>x.url==='/'+upgrade.checks.find(x=>x.name==='app.js').ref),'F07 cache hit');
 current=prior;const back=await visit(f07,origin,prior,'F07 rollback to INT cached entry');await f07.ctx.close();
 const report={head:process.env.GITHUB_SHA,previous,scope:'loopback Chromium HTTP cache; not live Hosting or physical device',cases:[c,o,n,reload,rollback,prime,upgrade,again,back]};
 fs.writeFileSync(process.env.MOQI_PREFLIGHT_OUT+'/integration-cache.json',JSON.stringify(report,null,2));console.log('P2_INT_CACHE_PASS 9 visits / 63 byte checks (5 original + 4 F07)');
 }finally{if(browser)await browser.close();await new Promise(r=>srv.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
