'use strict';
// Actual rendered client with deterministic SDK stubs, no production network.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {createCollector}=require('./p0-capacity/sla-evidence.cjs');
const AxeBuilder=require('@axe-core/playwright').default;
const root=path.resolve(__dirname,'..'),mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png'};
const server=http.createServer((req,res)=>{
 const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/^\/$/,'/index.html'));
 if(!p.startsWith(root+path.sep)){res.writeHead(403);return res.end();}
 fs.readFile(p,(e,data)=>{if(e){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);});
});
const modules={
 'firebase-app.js':'export function getApps(){return []} export function initializeApp(){return {}}',
 'firebase-app-check.js':'export class ReCaptchaEnterpriseProvider{} export function initializeAppCheck(){return {}} export async function getToken(){return {token:"test"}}',
 'firebase-auth.js':'const auth={currentUser:{uid:"p1"}};export function getAuth(){return auth} export function onAuthStateChanged(a,cb){queueMicrotask(cb);return ()=>{}}',
 'firebase-firestore.js':[
  'const m=window.__recoveryMock;',
  'export function getFirestore(){return {}}',
  'export function doc(db,...p){return p.join("/")}',
  'export function collection(db,...p){return p.join("/")}',
  'export function where(...p){return p}',
  'export function query(ref,w){return {ref,round:w[2]}}',
  'export async function getDoc(ref){return m.roomSnap(false)}',
  'export async function getDocFromServer(ref){if(ref.includes("/deadlineChecks/")){m.deadlineReads++;if(m.realNow()<m.room.roundStartedAt+m.room.seconds*1000+4000)throw Object.assign(Error("early deadline"),{code:"permission-denied"});return {exists:()=>false,metadata:m.meta(false)}}if(ref.includes("/clockSamples/")){if(m.clockFails>0){m.clockFails--;throw Object.assign(Error("temporary clock read"),{code:"unavailable"})}return {exists:()=>!!m.clockSample,data:()=>m.clockSample&&({...m.clockSample,sampledAt:{toMillis:()=>m.clockSample.sampledAt}})}};if(ref.includes("/privateBallots/")){const v=m.votes.find(v=>v.uid+"_"+v.roundIndex===ref.split("/").at(-1));return {metadata:m.meta(false),exists:()=>!!v,data:()=>structuredClone(v)}}if(m.joinDenied&&ref.includes("/players/"))return {exists:()=>false};if(ref.startsWith("roomInvites/"))return {exists:()=>m.room.votePrivacy===1,data:()=>m.joinDenied?{count:19,phase:"lobby",seats:Object.fromEntries(Array.from({length:19},(_,i)=>[String(i+1),true]))}:{count:20,phase:"voting"}};return m.roomSnap(false)}',
  'export async function getDocs(ref){return m.listSnap(m.players,false)}',
  'export async function getDocsFromServer(ref){if(typeof ref==="string"&&ref.endsWith("/players"))return m.listSnap(m.players,false);if(m.room.votePrivacy===1){m.rawReads++;if(m.room.hostUid!=="p1"||!["settling","reveal","finished"].includes(m.room.phase))throw Object.assign(Error("raw ballot denied"),{code:"permission-denied"});}return m.listSnap(m.votes.filter(v=>v.roundIndex===ref.round),false)}',
  'export async function getCountFromServer(ref){if(m.room.votePrivacy===1&&!ref.ref.endsWith("/voteReceipts"))throw Error("raw aggregation denied");return {data:()=>({count:m.votes.filter(v=>v.roundIndex===ref.round).length})}}',
  'export async function updateDoc(ref,patch){m.updates.push({ref,patch});Object.assign(m.room,patch);m.send(m.live("room"))}',
  'export function setDoc(ref,payload){if(ref.includes("/clockSamples/")){m.clockWrites++;m.clockSample={...payload,sampledAt:m.realNow()};return Promise.resolve();}return new Promise((resolve,reject)=>m.writes.push({ref,payload,resolve,reject}))}',
  'export function serverTimestamp(){return m.realNow()}',
  'export async function runTransaction(db,fn){const updates=[];const result=await fn({get:async ref=>m.joinDenied?getDocFromServer(ref):ref.includes("/players/")?{exists:()=>true}:m.roomSnap(false),update:(ref,patch)=>updates.push({ref,patch}),set:(ref,patch)=>updates.push({ref,patch})});if(m.joinDenied&&updates.length){m.joinDenials++;throw Object.assign(Error("maintenance"),{code:"permission-denied"})}for(const {ref,patch} of updates)await updateDoc(ref,patch);return result}',
  'export function writeBatch(){const entries=[];return {set:(ref,payload)=>entries.push({ref,payload}),commit:()=>new Promise((resolve,reject)=>m.writes.push({...entries[0],receipt:entries[1],resolve,reject}))}}',
  'export function onSnapshot(ref,opts,next,fail){const k=typeof ref==="object"?(ref.ref.endsWith("/voteReceipts")?"receipts":"votes"):ref.endsWith("/players")?"players":(ref.includes("/votes/")||ref.includes("/privateBallots/"))?"own-vote":"room";const a={k,ref,next,fail,off:false};m.subs.push(a);queueMicrotask(()=>{if(!a.off)m.send(a)});return ()=>{a.off=true}}'
 ].join('\n')
};
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const privateCases=['party','panel','minimal'].flatMap(theme=>[320,1280].flatMap(width=>[true,false].map(host=>({width,host,privateRoom:true,theme}))));
  privateCases.push({width:390,host:true,privateRoom:true,theme:'party',lateClock:true});
  privateCases.push({width:390,host:true,privateRoom:true,theme:'panel',lateClock:true,exhaustedClock:true});
  privateCases.push({width:390,host:false,privateRoom:true,theme:'party',joinDenied:true});
  for(const reloadStage of ['before-submit','pending-absent','committed-no-ack','after-ack'])privateCases.push({width:390,host:false,privateRoom:true,theme:'party',reloadStage});
  for(const theme of ['party','panel','minimal'])for(const capacity of [30,50])for(const host of [true,false])privateCases.push({width:320,host,privateRoom:true,theme,capacity,largeRoom:true});
  for(const capacity of [30,50])privateCases.push({width:390,host:false,privateRoom:true,capacity,slaCase:true});
  const cases=process.env.MOQI_R30_DIRECTED==='1'?privateCases.filter(c=>c.capacity===30&&(c.largeRoom||c.slaCase)):[{width:390,host:false},{width:1280,host:false},{width:390,host:true},...privateCases];
  if(process.env.MOQI_R30_DIRECTED==='1')assert.equal(cases.length,7);
  for(const {width,host,privateRoom=false,theme='party',lateClock=false,exhaustedClock=false,joinDenied=false,reloadStage=null,capacity=20,largeRoom=false,slaCase=false} of cases){
   const ctx=await browser.newContext({viewport:{width,height:844}}),page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   await ctx.addInitScript(({host,privateRoom,theme,lateClock,exhaustedClock,joinDenied,capacity,largeRoom,slaCase})=>{
    const players=Array.from({length:capacity},(_,i)=>({uid:'p'+i,name:largeRoom?'長暱稱ABCDEFGHI'+String(i).padStart(2,'0'):'玩家'+i,emoji:'😎',joinedAt:i}));
    if(privateRoom)players[0].name='測試長暱稱ABCDEFGHI';
    const m=window.__recoveryMock={players,writes:[],updates:[],subs:[],rawReads:0,votes:(host||privateRoom)?[{uid:'p0',roundIndex:0,choice:0,guess:0,double:false,at:Date.now()}]:[],room:{hostUid:host?'p1':'p0',phase:'voting',roundIndex:0,totalRounds:6,seconds:45,questions:Array.from({length:6},(_,i)=>({q:'測試題 '+i,a:['A','B','C','D'],talk:'分享'})),scores:Object.fromEntries(players.map(p=>[p.uid,0])),streaks:{},usedDoubles:{},lastResult:null,deadline:Date.now()+60000,theme}};
    if(largeRoom){m.room.maxPlayers=capacity;m.room.phase='lobby';m.room.roundIndex=-1;}
    if(slaCase){m.room.maxPlayers=capacity;m.room.totalRounds=12;m.room.questions=Array.from({length:12},(_,i)=>({q:'測試題 '+i,a:['A','B','C','D'],talk:'分享'}));m.online=true;Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>m.online});}
    // Synthetic backend state is carried across navigation separately from app state.
    const fixture=JSON.parse(sessionStorage.getItem('moqi-recovery-test-fixture')||'null');
    if(fixture)m.votes=fixture;
    m.realNow=Date.now.bind(Date);m.clockFails=lateClock&&!exhaustedClock?1:0;m.deadlineReads=0;m.clockWrites=0;m.joinDenied=joinDenied;m.joinDenials=0;
    if(exhaustedClock){m.clockSample={sampledAt:m.realNow()-15000,roundIndex:0,count:3};m.votes=[];}
    if(privateRoom){m.room.protocol=3;m.room.votePrivacy=1;m.room.roundStartedAt=Date.now()-(lateClock?60000:0);m.room.settlingReason=null;m.room.questions[0].a[0]='長答案'.repeat(16)+'ABCDEFGHIJKLMNOPQRSTUVWXYZ';Date.now=()=>m.realNow()+(theme==='party'?60000:theme==='panel'?-60000:0);}
    m.meta=cache=>({fromCache:cache,hasPendingWrites:false});
    m.roomSnap=(cache,missing=false)=>({metadata:m.meta(cache),exists:()=>!missing,data:()=>{const room=structuredClone(m.room);if(room.votePrivacy===1){const start=room.roundStartedAt;room.roundStartedAt={toMillis:()=>start};}return room;}});
    m.listSnap=(arr,cache)=>({size:arr.length,metadata:m.meta(cache),docs:arr.map(v=>({id:v.uid,data:()=>structuredClone(v),metadata:m.meta(cache)}))});
    m.send=a=>{if(!a||a.off)return;if(a.k==='room')a.next(m.roomSnap(false));else if(a.k==='players')a.next(m.listSnap(m.players,false));else if(a.k==='own-vote'){const v=m.votes.find(v=>v.uid+'_'+v.roundIndex===a.ref.split('/').at(-1));a.next({metadata:m.meta(false),exists:()=>!!v,data:()=>structuredClone(v)});}else if(a.k==='receipts')a.next(m.listSnap(m.votes.filter(v=>v.roundIndex===a.ref.round).map(({uid,roundIndex})=>({uid,roundIndex})),false));else a.next(m.listSnap(m.votes.filter(v=>v.roundIndex===a.ref.round),false));};
    m.live=k=>m.subs.filter(a=>a.k===k&&!a.off).at(-1);
   },{host,privateRoom,theme,lateClock,exhaustedClock,joinDenied,capacity,largeRoom,slaCase});
   await ctx.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===url){if(slaCase&&u.pathname==='/app.js'){const source=fs.readFileSync(path.join(root,'app.js'),'utf8');const marker="const diagnosticsEnabled=location.hostname==='moqi-party-staging.web.app'&&new URLSearchParams(location.search).get('diagnostics')==='1';";assert.equal(source.split(marker).length,2);return r.fulfill({status:200,contentType:'text/javascript',body:source.replace(marker,'const diagnosticsEnabled=true;')});}return r.continue();}const key=u.pathname.split('/').at(-1);if(u.hostname==='www.gstatic.com'&&modules[key])return r.fulfill({status:200,contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:modules[key]});return r.abort();});
   await page.goto(url+'/?room=ABC234',{waitUntil:'domcontentloaded'});
   await page.locator('[name="nickname"]').fill('測試玩家');
   await page.locator('[data-action="join"]').click();
   if(joinDenied){
    const notice=page.locator('.notice[role="alert"]');await notice.waitFor();
    assert.match(await notice.innerText(),/可能正在維護/);assert.match(await notice.innerText(),/原瀏覽器及原房號/);
    assert.equal(await page.locator('[data-action="join"]').isDisabled(),false);
    assert.equal(await page.locator('[name="nickname"]').inputValue(),'測試玩家');
    const denied=await page.evaluate(()=>{const m=window.__recoveryMock;return {denials:m.joinDenials,updates:m.updates.length,writes:m.writes.length,clockWrites:m.clockWrites}});
    assert.deepEqual(denied,{denials:1,updates:0,writes:0,clockWrites:0});
    // Model an existing member on the same client, not a newly admitted player.
    await page.evaluate(()=>{window.__recoveryMock.joinDenied=false});
    await page.locator('[data-action="join"]').click();
    await page.waitForFunction(()=>document.getElementById('room-connection-status')?.textContent.includes('房間已同步'));
    assert.deepEqual(errors,[]);console.log('PASS join denial: maintenance guidance, unchanged count, existing member rejoin');await ctx.close();continue;
   }
   await page.waitForFunction(()=>document.getElementById('room-connection-status')?.textContent.includes('房間已同步'));
   if(slaCase){
    // Single synthetic room per capacity: all observations are correlated.
    // A driver timing starts before trigger, finishes only after the expected
    // rendered round and server-confirmed slot readiness. No cloud requests.
    const plan=['sync','reconnect'].flatMap(kind=>Array.from({length:10},(_,i)=>({kind,id:i+1,group:1})));
    const collector=createCollector(plan,()=>performance.now());
    async function waitReady(round){
     await page.waitForFunction(expected=>window.__GAME_TEST__.getRoom()?.roundIndex===expected&&document.getElementById('room-connection-status')?.textContent.includes('房間已同步')&&document.querySelector('[data-choice]'),round,{timeout:10000});
    }
    async function observe(kind,id,trigger,round){
     collector.begin(kind,id);
     try{await trigger();await waitReady(round);collector.finish(kind,id,'ok');}
     catch(e){collector.finish(kind,id,e.name==='TimeoutError'?'timeout':'error');throw e;}
    }
    try{
     for(let i=1;i<=10;i++){
      await observe('sync',i,()=>page.evaluate(round=>{const m=window.__recoveryMock;m.room.roundIndex=round;m.room.roundStartedAt=m.realNow();m.send(m.live('room'));},i),i);
      await page.evaluate(()=>{const m=window.__recoveryMock;m.online=false;window.dispatchEvent(new Event('offline'));});
      await page.waitForFunction(()=>document.getElementById('room-connection-status')?.textContent.includes('網路暫時中斷'));
      await observe('reconnect',i,()=>page.evaluate(()=>{const m=window.__recoveryMock;m.online=true;window.dispatchEvent(new Event('online'));for(const k of ['room','players','own-vote'])m.send(m.live(k));}),i);
     }
     const diagnostic=await page.evaluate(()=>window.__MOQI_CONNECTION_DIAGNOSTICS__());
     assert.ok(diagnostic.length>0&&diagnostic.length<=100);
     assert.ok(diagnostic.some(x=>x.stage==='room-first'&&x.outcome==='ok'));
     assert.ok(diagnostic.every(x=>Object.keys(x).sort().join(',')==='ms,outcome,stage'));
     const summary=collector.summary();
     for(const kind of ['sync','reconnect']){assert.equal(summary.kinds[kind].planned,10);assert.equal(summary.kinds[kind].outcomes.ok,10);assert.equal(summary.kinds[kind].independenceVerified,false);}
     assert.equal(summary.statisticalPass,false,'mock same-room observations cannot establish real SLA');
     assert.deepEqual(errors,[]);
     // Do not gate CI on timing of a loaded runner: record engineering result,
     // but never represent this as production network timing or release approval.
     console.log('PASS SLA fixture capacity='+capacity+' (mock SDK, not cloud SLA)');
    }finally{console.log(JSON.stringify({measurement:'mock-browser-not-cloud-sla',capacity,summary:collector.summary()}));}
    await ctx.close();continue;
   }
   if(largeRoom){
    const fits=async(selector)=>assert.ok(await page.locator(selector).evaluateAll(els=>els.length>0&&els.every(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth+1)),theme+' '+capacity+' '+selector+' horizontal overflow');
    const scrollable=async(kind,count,rows)=>{
     const list=page.locator('[data-large-list="'+kind+'"]');await list.waitFor();
     assert.equal(await list.locator(rows).count(),count);
     assert.ok(await list.evaluate(el=>el.scrollHeight>el.clientHeight&&el.clientHeight<=440));
     await list.evaluate(el=>{el.scrollTop=el.scrollHeight;});
     assert.ok(await list.evaluate(el=>el.scrollTop>0));
     await fits(rows);
    };
    await scrollable('roster',capacity,'.avatar-pill');
    assert.equal(await page.locator('[data-action="start"]').count(),host?1:0);
    await page.evaluate(()=>{const m=window.__recoveryMock;m.send(m.live('players'));});
    assert.ok(await page.locator('[data-large-list="roster"]').evaluate(el=>el.scrollTop>0),'Roster scroll survives same-phase snapshot');
    await page.evaluate(()=>{const m=window.__recoveryMock;m.room.phase='voting';m.room.roundIndex=0;m.room.roundStartedAt=m.realNow();m.send(m.live('room'));});
    await page.locator('#timer').waitFor();
    assert.equal(await page.locator('.named-vote-entry,[data-action="named-votes"]').count(),0);
    // Settle through the real client for host; guest receives authoritative mock result.
    if(host){
     await page.locator('.host-vote-tools summary').click();
     await page.locator('[data-action="reveal"]').click();
     await page.locator('[data-action="next"]').waitFor();
     assert.equal(await page.locator('.named-vote-entry').count(),0);
     await page.locator('[data-action="named-votes"]').click();
     await scrollable('named',capacity,'.named-vote-entry');
     assert.equal(await page.evaluate(()=>window.__recoveryMock.rawReads),1);
     await page.locator('[data-action="anonymous-votes"]').click();
     assert.equal(await page.locator('.named-vote-entry').count(),0);
    }else{
     await page.evaluate(()=>{const m=window.__recoveryMock;m.room.phase='reveal';m.room.lastResult={counts:[1,0,0,0],top:[0],cold:[],totalVotes:1,gains:{}};m.send(m.live('room'));});
     await page.locator('.quick-ranking').waitFor();
     assert.equal(await page.locator('.named-vote-entry,[data-action="named-votes"]').count(),0);
     assert.equal(await page.evaluate(()=>window.__recoveryMock.rawReads),0);
    }
    await page.locator('.full-rank-toggle summary').click();
    await scrollable('ranking',capacity,'.rank-item');
    await page.evaluate(()=>{const m=window.__recoveryMock;m.send(m.live('players'));});
    assert.equal(await page.locator('.full-rank-toggle').evaluate(el=>el.open),true);
    assert.ok(await page.locator('[data-large-list="ranking"]').evaluate(el=>el.scrollTop>0));
    await page.evaluate(()=>{const m=window.__recoveryMock;m.room.phase='finished';m.send(m.live('room'));});
    await page.getByText('最終排行榜',{exact:false}).waitFor();await scrollable('ranking',capacity,'.rank-item');
    assert.deepEqual(errors,[]);
    console.log('PASS large-room UI '+capacity+' '+theme+' '+(host?'host':'guest')+' '+width+'px (mock SDK)');
    await ctx.close();continue;
   }
   if(reloadStage){
    const choose=async()=>{await page.locator('[data-choice="1"]').click();await page.locator('[data-guess="2"]').click();};
    await choose();
    if(reloadStage!=='before-submit'){
     await page.locator('[data-action="submit"]').click();await page.waitForFunction(()=>window.__recoveryMock.writes.length===1);
     if(reloadStage!=='pending-absent')await page.evaluate(stage=>{const m=window.__recoveryMock;m.votes.push(m.writes[0].payload);sessionStorage.setItem('moqi-recovery-test-fixture',JSON.stringify(m.votes));if(stage==='after-ack'){m.send(m.live('own-vote'));m.writes[0].resolve();}},reloadStage);
     if(reloadStage==='after-ack')await page.locator('.submitted').getByText('答案已成功送達',{exact:false}).waitFor();
    }
    await page.reload({waitUntil:'domcontentloaded'});await page.locator('[data-action="join"]').click();
    await page.waitForFunction(()=>document.getElementById('room-connection-status')?.textContent.includes('房間已同步'));
    if(reloadStage==='before-submit'){
     await page.locator('[data-choice="1"]').waitFor();assert.equal(await page.locator('.submitted').count(),0);
    }else if(reloadStage==='pending-absent'){
     await page.locator('.submitted').getByText('送達尚未確認',{exact:false}).waitFor();
     assert.equal(await page.locator('[data-action="submit"]').count(),0);
     await page.locator('[data-action="check-vote"]').click();await page.getByText('目前尚無已確認的答案',{exact:false}).waitFor();
     await page.evaluate(()=>{const m=window.__recoveryMock;m.votes.push({uid:'p1',roundIndex:0,choice:1,guess:2,double:false,at:Date.now()});m.send(m.live('own-vote'));});
     await page.locator('.submitted').getByText('答案已成功送達',{exact:false}).waitFor();
    }else{
     await page.locator('.submitted').getByText('答案已成功送達',{exact:false}).waitFor();
     assert.equal(await page.locator('[data-action="submit"]').count(),0);
    }
    assert.equal(await page.evaluate(()=>window.__recoveryMock.writes.length),0,'Reload must never automatically resubmit');
    await page.evaluate(()=>{const m=window.__recoveryMock;m.room.roundIndex=1;m.room.roundStartedAt=m.realNow();m.send(m.live('room'));});
    await page.locator('[data-choice="1"]').waitFor();assert.deepEqual(errors,[]);
    console.log('PASS reload '+reloadStage+' (synthetic SDK state, not real Firebase)');await ctx.close();continue;
   }
   if(exhaustedClock){
    await page.locator('[data-action="next"]').waitFor({timeout:25000});
    const evidence=await page.evaluate(()=>{const m=window.__recoveryMock;return {clockWrites:m.clockWrites,deadlineReads:m.deadlineReads,updates:m.updates.map(x=>x.patch.phase),votes:m.room.lastResult.totalVotes}});
    assert.deepEqual(evidence,{clockWrites:0,deadlineReads:1,updates:['settling','reveal'],votes:0});
    await page.locator('[data-action="next"]').click();
    await page.waitForFunction(()=>window.__recoveryMock.clockWrites===1&&window.__GAME_TEST__.getRoom().roundIndex===1);
    console.log('PASS exhausted clock: zero votes, read-only timeout, next round calibration');
    assert.deepEqual(errors,[]);await ctx.close();continue;
   }
   if(lateClock){
    await page.getByText('時間同步中',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>window.__recoveryMock.updates.length),0,'Unsynced host does not close using a fake countdown');
    await page.locator('.host-vote-tools summary').click();
    const dialog=page.waitForEvent('dialog');const clicking=page.locator('[data-action="reveal"]').click();const warning=await dialog;assert.match(warning.message(),/確定現在開獎/);await warning.dismiss();await clicking;
    assert.equal(await page.evaluate(()=>window.__recoveryMock.updates.length),0,'Cancelled uncertain manual reveal does not close');
    await page.locator('[data-action="next"]').waitFor({timeout:25000});
    assert.deepEqual(await page.evaluate(()=>window.__recoveryMock.updates.map(x=>[x.patch.phase,x.patch.settlingReason])),[['settling','timeout'],['reveal',undefined]]);
    assert.equal(await page.evaluate(()=>window.__recoveryMock.rawReads),1);
    console.log('PASS late clock rejoin: unknown countdown, retry, exactly one timeout settlement');
    await ctx.close();continue;
   }
   if(privateRoom){
    assert.equal(await page.locator('[data-action="named-votes"],.named-vote-entry').count(),0,'No named data during voting');
    assert.equal(await page.evaluate(()=>window.__recoveryMock.rawReads),0);
    await page.waitForFunction(()=>{const n=Number(document.getElementById('timer')?.textContent.match(/(\d+) 秒/)?.[1]);return n>=30&&n<=45;});
    if(host){
     await page.locator('.host-vote-tools summary').click();
     await page.locator('[data-action="reveal"]').click();
     await page.locator('[data-action="next"]').waitFor();
     assert.deepEqual(await page.evaluate(()=>window.__recoveryMock.updates.map(x=>x.patch.phase)),['settling','reveal']);
     assert.equal(await page.evaluate(()=>window.__recoveryMock.rawReads),1);
     assert.equal(await page.locator('.named-vote-entry').count(),0,'Anonymous by default');
     await page.locator('[data-action="named-votes"]').click();
     await page.locator('.named-vote-entry').first().waitFor();
     assert.equal(await page.locator('.named-vote-entry').count(),20);
     assert.equal(await page.evaluate(()=>window.__recoveryMock.rawReads),1,'Reuse locked ballots from settlement');
     assert.match(await page.locator('.named-vote-entry').first().innerText(),/選自己[\s\S]*猜大家/);
     assert.ok(await page.locator('.named-vote-entry').evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth+1)),'All named results fit viewport');
     await page.locator('[data-action="anonymous-votes"]').click();
     assert.equal(await page.locator('.named-vote-entry').count(),0);
     await page.locator('[data-action="named-votes"]').click();
     await page.locator('.named-vote-entry').first().waitFor();
     assert.equal(await page.evaluate(()=>window.__recoveryMock.rawReads),1,'Repeated toggle makes no raw query');
     await page.locator('[data-action="next"]').click();
     await page.waitForFunction(()=>window.__GAME_TEST__.getRoom().roundIndex===1);
     assert.equal(await page.locator('.named-vote-entry,[data-action="named-votes"]').count(),0);
     await page.evaluate(()=>{const m=window.__recoveryMock;m.votes.push({uid:'p0',roundIndex:1,choice:2,guess:2,double:false,at:Date.now()});m.send(m.live('receipts'));});
     await page.locator('.host-vote-tools summary').click();
     await page.locator('[data-action="reveal"]').click();
     await page.locator('[data-action="named-votes"]').waitFor();
     assert.equal(await page.locator('.named-vote-entry').count(),0,'New round resets to anonymous');
    }else{
     assert.match(await page.locator('#vote-count').innerText(),/個人作答/);
     assert.equal(await page.evaluate(()=>window.__recoveryMock.subs.filter(x=>x.k==='receipts').length),0);
     await page.locator('[data-choice="1"]').click();await page.locator('[data-guess="2"]').click();await page.locator('[data-action="submit"]').click();
     await page.waitForFunction(()=>window.__recoveryMock.writes.length===1);
     assert.equal(await page.evaluate(()=>window.__recoveryMock.writes[0].ref),'rooms/ABC234/privateBallots/p1_0');
     const receipt=await page.evaluate(()=>window.__recoveryMock.writes[0].receipt);
     assert.deepEqual(receipt,{ref:'rooms/ABC234/voteReceipts/p1_0',payload:{uid:'p1',roundIndex:0}});
     await page.evaluate(()=>{const m=window.__recoveryMock;m.votes.push(m.writes[0].payload);m.send(m.live('own-vote'));m.send(m.live('receipts'));m.writes[0].reject({code:'unavailable'});});
     await page.locator('.submitted').getByText('答案已成功送達',{exact:false}).waitFor();
     assert.match(await page.locator('#vote-count').innerText(),/已完成作答/);
     assert.equal(await page.evaluate(()=>window.__recoveryMock.subs.filter(x=>x.k==='receipts').length),0);
     await page.evaluate(()=>{const m=window.__recoveryMock;m.room.phase='settling';m.send(m.live('room'));});
     await page.getByText('作答已截止，正在結算').waitFor();
     assert.equal(await page.locator('[data-action="reveal"]').count(),0);
     await page.evaluate(()=>{const m=window.__recoveryMock;m.room.phase='reveal';m.room.lastResult={counts:[1,1,0,0],top:[0,1],cold:[],totalVotes:2,gains:{}};m.send(m.live('room'));});
     await page.locator('.quick-ranking').waitFor();
     assert.equal(await page.locator('[data-action="named-votes"],.named-vote-entry').count(),0,'Guest never sees host-only view');
     assert.equal(await page.evaluate(()=>window.__recoveryMock.rawReads),0);
    }
    assert.deepEqual(errors,[]);
    console.log('PASS private '+theme+' '+width+'px '+(host?'host named toggle and round reset':'guest receipt and privacy'));
    await ctx.close();continue;
   }
   if(host){
    assert.equal(await page.locator('.tutorial-guide,.tutorial-tools').count(),0);
    await page.locator('.host-vote-tools summary').click();
    const audit=await new AxeBuilder({page}).include('.host-vote-tools').withRules(['color-contrast']).analyze();
    assert.deepEqual(audit.violations.map(v=>v.id),[],'online host controls remain readable');
    await page.locator('[data-action="reveal"]').click();
    await page.locator('[data-action="next"]').waitFor();
    assert.equal(await page.evaluate(()=>window.__recoveryMock.updates.length),1);
    assert.equal(await page.evaluate(()=>window.__GAME_TEST__.getRoom().lastResult.totalVotes),1);
    await page.locator('[data-action="next"]').click();
    await page.waitForFunction(()=>window.__GAME_TEST__.getRoom().roundIndex===1);
    assert.equal(await page.locator('.tutorial-guide,.tutorial-tools').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS: authenticated host role, host controls contrast, authoritative reveal and next round, no tutorial leakage');
    await ctx.close();continue;
   }
   const submit=async()=>{await page.locator('[data-choice="0"]').click();await page.locator('[data-guess="1"]').click();await page.locator('[data-action="submit"]').click();};
   await submit();
   await page.waitForFunction(()=>window.__recoveryMock.writes.length===1);
   await page.locator('.submitted').getByText('送達尚未確認',{exact:false}).waitFor({timeout:10000});
   assert.equal(await page.evaluate(()=>window.__recoveryMock.writes[0].ref),'rooms/ABC234/votes/p1_0');
   await page.evaluate(()=>{const m=window.__recoveryMock;m.live('room').next(m.roomSnap(true,true));});
   assert.match(await page.locator('.question-text').innerText(),/測試題 0/);
   await page.evaluate(()=>{const m=window.__recoveryMock;m.old=m.live('room');m.old.fail({code:'unavailable'});m.old.next(m.roomSnap(false,true));});
   await page.waitForFunction(()=>window.__recoveryMock.subs.filter(x=>x.k==='room').length===2);
   await page.waitForFunction(()=>document.getElementById('room-connection-status')?.textContent.includes('房間已同步'));
   assert.equal(await page.evaluate(()=>window.__recoveryMock.writes.length),1);
   await page.evaluate(()=>{const m=window.__recoveryMock;m.room.roundIndex=1;m.room.deadline=Date.now()+60000;m.send(m.live('room'));m.writes[0].resolve();});
   await page.locator('[data-choice="0"]').waitFor();
   assert.match(await page.locator('.question-text').innerText(),/測試題 1/);
   assert.equal(await page.locator('.submitted').count(),0);
   await submit();
   await page.waitForFunction(()=>window.__recoveryMock.writes.length===2);
   await page.evaluate(()=>{const m=window.__recoveryMock;m.votes.push(m.writes[1].payload);m.send(m.live('votes'));m.writes[1].reject({code:'unavailable'});});
   await page.locator('.submitted').getByText('答案已成功送達',{exact:false}).waitFor();
   assert.equal(await page.evaluate(()=>window.__recoveryMock.writes.length),2);
   assert.match(await page.locator('#vote-count').innerText(),/1\s*\/\s*20/);
   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: lost ACK, cache miss, terminal watch recovery, stale ACK, authoritative confirmation, exactly two writes across rounds');
   await ctx.close();
  }
 }finally{await browser.close();await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);server.close();process.exitCode=1;});
