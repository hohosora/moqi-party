'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('app.js','utf8');
const segment=src.split('// P3_ADMISSION_HELPERS_START')[1].split('// P3_ADMISSION_HELPERS_END')[0]+src.split('// HOST_VOTE_SYNC_START')[1].split('// HOST_VOTE_SYNC_END')[0];
function setup(){
  let now=0,watched=0,calls=0,updates=0;
  const state={mode:'online',roomCode:'ABC234',room:{roundIndex:1,phase:'voting'},watchedRound:1,players:[{}, {}, {}],hostVoteSync:null,autoRevealing:false,host:true};
  const document={visibilityState:'visible'};
  let resolve,reject;
  state.firebase={dbLib:{query:(c,w)=>[c,w],where:(...a)=>a,getCountFromServer:()=>{calls++;return new Promise((res,rej)=>{resolve=res;reject=rej;});}}};
  const api=new Function('state','isHost','currentVoteCount','performance','document','votesCollection','voteReceiptsCollection','updateVoteStatusUI','console',segment+';return {refreshHostVoteCount,displayVoteCount,voteSyncMessage};')(state,()=>state.host,()=>watched,{now:()=>now},document,c=>'votes/'+c,c=>'receipts/'+c,()=>updates++,{warn:()=>{}});
  return {state,document,...api,advance:n=>{now+=n},watch:n=>{watched=n},resolve:n=>resolve({data:()=>({count:n})}),reject:()=>reject({code:'unavailable'}),calls:()=>calls,updates:()=>updates};
}
test('host server count arrives before listener; older watch cannot lower it',async()=>{
  const x=setup();const p=x.refreshHostVoteCount();x.resolve(2);await p;
  assert.equal(x.displayVoteCount(),2);assert.equal(x.updates(),1);x.watch(1);assert.equal(x.displayVoteCount(),2);x.watch(3);assert.equal(x.displayVoteCount(),3);
  x.advance(3000);await x.refreshHostVoteCount();assert.equal(x.calls(),1);
});
test('single in-flight, 2-second throttle and stop at full roster',async()=>{
  const x=setup();const p=x.refreshHostVoteCount();await x.refreshHostVoteCount();assert.equal(x.calls(),1);x.resolve(1);await p;
  x.advance(1999);await x.refreshHostVoteCount();assert.equal(x.calls(),1);
  x.advance(1);const q=x.refreshHostVoteCount();x.resolve(3);await q;x.advance(2000);await x.refreshHostVoteCount();assert.equal(x.calls(),2);
});
test('no polling for players, demo, hidden tab, reveal or settlement',async()=>{
  const x=setup();x.state.host=false;await x.refreshHostVoteCount();x.state.host=true;x.state.mode='demo';await x.refreshHostVoteCount();x.state.mode='online';x.document.visibilityState='hidden';await x.refreshHostVoteCount();x.document.visibilityState='visible';x.state.room.phase='reveal';await x.refreshHostVoteCount();x.state.room.phase='voting';x.state.autoRevealing=true;await x.refreshHostVoteCount();assert.equal(x.calls(),0);
});
test('stale round and cleared session results cannot update current display',async()=>{
  const x=setup();const p=x.refreshHostVoteCount();x.state.room.roundIndex=2;x.state.watchedRound=2;x.state.hostVoteSync=null;x.resolve(2);await p;assert.equal(x.updates(),0);assert.equal(x.displayVoteCount(),0);
  const q=x.refreshHostVoteCount();x.state.hostVoteSync=null;x.resolve(3);await q;assert.equal(x.updates(),0);
});
test('fallback failure preserves live count and allows retry',async()=>{
  const x=setup();x.watch(1);const p=x.refreshHostVoteCount();x.reject();await p;assert.equal(x.displayVoteCount(),1);assert.match(x.voteSyncMessage(),/延遲/);
  x.advance(2000);const q=x.refreshHostVoteCount();x.resolve(2);await q;assert.equal(x.displayVoteCount(),2);assert.match(x.voteSyncMessage(),/伺服器確認/);
});
test('count bounded and per-round attempts limited',async()=>{
  const x=setup();for(let i=0;i<24;i++){const p=x.refreshHostVoteCount();x.resolve(i===0?21:0);await p;x.advance(2000);}
  await x.refreshHostVoteCount();assert.equal(x.calls(),24);assert.equal(x.displayVoteCount(),0);
});
test('settlement continues to use server vote documents, not aggregate count',()=>{
  const start=src.indexOf('// PRIVATE_SETTLEMENT_HELPERS_START'),end=src.indexOf('function maybeAutoReveal()',start);
  assert.ok(start>=0&&end>start);const reveal=src.slice(start,end);
  assert.match(reveal,/getDocsFromServer/);assert.match(reveal,/evaluateRound\(state.room,state.players,votes\)/);assert.match(reveal,/evaluateRound\(room,players,votes\)/);assert.match(reveal,/runTransaction/);assert.doesNotMatch(reveal,/displayVoteCount|getCountFromServer/);
});

test('private host aggregation uses receipts rather than restricted raw ballots',async()=>{
  const x=setup();x.state.room.votePrivacy=1;let requested;
  x.state.firebase.dbLib.getCountFromServer=async q=>{requested=q;return {data:()=>({count:2})}};
  await x.refreshHostVoteCount();assert.equal(requested[0],'receipts/ABC234');assert.equal(x.displayVoteCount(),2);
});
test('private host skips redundant COUNT only while authoritative receipt watch is fresh',async()=>{
  const x=setup();x.state.room.votePrivacy=1;x.state.voteReceiptWatchAt=0;
  let live=true;x.state.recovery={ready:keys=>live&&keys.includes('votes')};
  await x.refreshHostVoteCount();x.advance(3999);await x.refreshHostVoteCount();assert.equal(x.calls(),0);
  x.advance(1);const p=x.refreshHostVoteCount();x.resolve(1);await p;assert.equal(x.calls(),1);
  x.advance(2000);x.state.voteReceiptWatchAt=6000;await x.refreshHostVoteCount();assert.equal(x.calls(),1);
  live=false;const q=x.refreshHostVoteCount();x.resolve(2);await q;assert.equal(x.calls(),2);
  assert.equal(x.displayVoteCount(),2);
});
test('private fresh stream suppresses polling across a round; stale stream restores bounded fallback',async()=>{
  const x=setup();x.state.room.votePrivacy=1;x.state.recovery={ready:()=>true};
  let time=0;for(let i=0;i<30;i++){x.state.voteReceiptWatchAt=time;await x.refreshHostVoteCount();x.advance(1000);time+=1000;}
  assert.equal(x.calls(),0);x.advance(3000);const p=x.refreshHostVoteCount();x.resolve(1);await p;assert.equal(x.calls(),1);
  x.state.room.roundIndex=2;x.state.watchedRound=2;x.state.hostVoteSync=null;x.state.voteReceiptWatchAt=null;
  const q=x.refreshHostVoteCount();x.resolve(0);await q;assert.equal(x.calls(),2);
});
test('automatic settlement attempts are bounded and old callbacks are ignored',async()=>{
  const start=src.indexOf('function maybeAutoReveal()'),end=src.indexOf('function currentTimeTick()',start);
  assert.ok(start>=0&&end>start);
  const state={busy:false,autoRevealing:false,autoRevealAttempts:0,nextAutoRevealAt:0,sessionGeneration:1,room:{roundIndex:0,phase:'voting'}};
  let now=0,calls=0,renders=0;
  const run=new Function('state','isHost','onlineReady','performance','revealRound','friendlyError','render',src.slice(start,end)+';return maybeAutoReveal;')(state,()=>true,()=>true,{now:()=>now},async reason=>{assert.equal(reason,'timeout');calls++;throw Error('offline')},e=>e.message,()=>renders++);
  for(let i=0;i<5;i++){run();await Promise.resolve();now+=10000;}
  assert.equal(calls,3);assert.equal(renders,3);assert.match(state.error,/手動開獎/);
  state.autoRevealAttempts=0;state.nextAutoRevealAt=0;run();state.sessionGeneration++;await Promise.resolve();
  assert.equal(calls,4);assert.equal(renders,3);
});

// Real production clock functions: late rejoin must never treat the round start as now.
test('late rejoin, failed probe, periodic recovery, sleep and wall-clock skew',async()=>{
 const helpers=src.split('// PRIVATE_ROUND_HELPERS_START')[1].split('// PRIVATE_ROUND_HELPERS_END')[0];
 const start=src.indexOf('  function invalidateRoundClock()'),end=src.indexOf('  function renderVote()',start);
 assert.ok(start>=0&&end>start);
 let mono=0,wall=1120000,server=1060000,reads=0,writes=0,fail=true,record=null;
 const state={mode:'online',room:{votePrivacy:1,phase:'voting',roundIndex:0,seconds:45,roundStartedAt:{toMillis:()=>1000000}},roomCode:'ABC234',uid:'p1',sessionGeneration:1,serverClock:null,clockEpoch:0,clockLastTick:null,clockProbeAt:-Infinity,clockProbeCount:0,clockProbePending:false};
 const L={doc:()=>({}),serverTimestamp:()=>server,getDocFromServer:async()=>{reads++;if(fail){fail=false;throw Object.assign(Error('temporary'),{code:'unavailable'});}return {exists:()=>!!record,data:()=>record&&({...record,sampledAt:{toMillis:()=>record.sampledAt}})};},setDoc:async(_,data)=>{writes++;record=data;}};
 state.firebase={dbLib:L,db:{}};
 const f=new Function('state','performance','Date','navigator','document','console','setTimeout','clearTimeout',helpers+src.slice(start,end)+';return {sampleServerClock,roundNowMs,remainingRoundSeconds,clockUnsynced,observeClockContinuity,invalidateRoundClock,canManualReveal};')(state,{now:()=>mono},{now:()=>wall},{onLine:true},{visibilityState:'visible'},{warn:()=>{}},setTimeout,clearTimeout);
 assert.equal(f.clockUnsynced(),true);assert.equal(f.roundNowMs(),null);assert.equal(f.canManualReveal(0),true);
 await f.sampleServerClock();assert.equal(state.clockProbeCount,1);assert.equal(f.clockUnsynced(),true);assert.equal(writes,0);
 mono=11000;await f.sampleServerClock();assert.equal(reads,1);
 mono=12000;server+=12000;wall+=12000;await f.sampleServerClock();assert.equal(writes,1);assert.equal(f.roundNowMs(),1072000);assert.equal(f.remainingRoundSeconds(),0);assert.equal(f.clockUnsynced(),false);
 f.observeClockContinuity();wall-=120000;mono+=1000;f.observeClockContinuity();assert.equal(f.clockUnsynced(),true);
 mono=24000;server+=12000;await f.sampleServerClock();assert.equal(f.roundNowMs(),1084000);
 f.observeClockContinuity();mono+=20000;wall+=20000;f.observeClockContinuity();assert.equal(f.clockUnsynced(),true);
 state.clockProbeCount=4;await f.sampleServerClock();assert.equal(writes,2);
 state.room.roundIndex=1;state.clockProbeCount=0;state.clockProbeAt=-Infinity;server+=20000;await f.sampleServerClock();assert.equal(writes,3);assert.equal(record.count,1);assert.equal(record.roundIndex,1);
});

test('exhausted clock budget uses bounded read-only deadline proof, not early reveal',async()=>{
 const helpers=src.split('// PRIVATE_ROUND_HELPERS_START')[1].split('// PRIVATE_ROUND_HELPERS_END')[0];
 const start=src.indexOf('  function invalidateRoundClock()'),end=src.indexOf('  function renderVote()',start);
 let mono=0,expired=false,reads=0,writes=0,cache=false,host=true;
 const state={mode:'online',room:{votePrivacy:1,phase:'voting',roundIndex:0,seconds:45,roundStartedAt:{toMillis:()=>1000000}},roomCode:'ABC234',uid:'p1',sessionGeneration:1,serverClock:null,clockProbeCount:4,clockProbePending:false,deadlineVerified:false,deadlineProbeAt:-Infinity,deadlineProbeCount:0,deadlineProbePending:false};
 const L={doc:(db,...p)=>p.join('/'),getDocFromServer:async ref=>{reads++;assert.equal(ref,'rooms/ABC234/deadlineChecks/p1_'+state.room.roundIndex);if(!expired)throw Error('permission denied');return {exists:()=>false,metadata:{fromCache:cache,hasPendingWrites:false}};},setDoc:async()=>writes++};
 state.firebase={dbLib:L,db:{}};
 const f=new Function('state','performance','Date','navigator','document','console','setTimeout','clearTimeout','isHost','onlineReady',helpers+src.slice(start,end)+';return {checkExpiredDeadline,roundNowMs,clockStatusText};')(state,{now:()=>mono},{now:()=>-999999},{onLine:true},{visibilityState:'visible'},{warn:()=>{}},setTimeout,clearTimeout,()=>host,()=>true);
 assert.equal(f.clockStatusText(),'等待截止確認');
 host=false;await f.checkExpiredDeadline();assert.equal(reads,0);host=true;
 await f.checkExpiredDeadline();assert.equal(reads,1);assert.equal(state.deadlineVerified,false);
 mono=14999;await f.checkExpiredDeadline();assert.equal(reads,1);
 mono=15000;expired=true;cache=true;await f.checkExpiredDeadline();assert.equal(state.deadlineVerified,false);
 mono=30000;cache=false;await f.checkExpiredDeadline();assert.equal(state.deadlineVerified,true);assert.equal(f.roundNowMs(),1049000);assert.equal(writes,0);
 await f.checkExpiredDeadline();assert.equal(reads,3);
 state.deadlineVerified=false;state.deadlineProbeCount=6;mono=120000;await f.checkExpiredDeadline();assert.equal(reads,3);assert.equal(f.clockStatusText(),'時間暫不可用');
});

test('deadline proof rejects pending/existing markers and ignores a delayed prior-round response',async()=>{
 const helpers=src.split('// PRIVATE_ROUND_HELPERS_START')[1].split('// PRIVATE_ROUND_HELPERS_END')[0];
 const start=src.indexOf('  function invalidateRoundClock()'),end=src.indexOf('  function renderVote()',start);
 assert.ok(start>=0&&end>start);
 let mono=0,reads=0,answer,release;
 const state={mode:'online',room:{votePrivacy:1,phase:'voting',roundIndex:0,seconds:45,roundStartedAt:{toMillis:()=>1000000}},roomCode:'ABC234',uid:'p1',sessionGeneration:1,serverClock:null,clockProbeCount:4,clockProbePending:false,deadlineVerified:false,deadlineProbeAt:-Infinity,deadlineProbeCount:0,deadlineProbePending:false};
 const L={doc:(db,...p)=>p.join('/'),getDocFromServer:async()=>{reads++;return answer;}};
 state.firebase={dbLib:L,db:{}};
 const f=new Function('state','performance','Date','navigator','document','console','setTimeout','clearTimeout','isHost','onlineReady',helpers+src.slice(start,end)+';return {checkExpiredDeadline,roundNowMs};')(state,{now:()=>mono},{now:()=>9999999},{onLine:true},{visibilityState:'visible'},{warn:()=>{}},setTimeout,clearTimeout,()=>true,()=>true);
 const snap=(exists,pending)=>({exists:()=>exists,metadata:{fromCache:false,hasPendingWrites:pending}});
 answer=snap(false,true);await f.checkExpiredDeadline();assert.equal(state.deadlineVerified,false);
 mono=15000;answer=snap(true,false);await f.checkExpiredDeadline();assert.equal(state.deadlineVerified,false);
 mono=30000;answer=new Promise(resolve=>{release=resolve;});const late=f.checkExpiredDeadline();
 assert.equal(state.deadlineProbePending,true);
 state.room={...state.room,roundIndex:1,roundStartedAt:{toMillis:()=>1100000}};state.deadlineProbeAt=-Infinity;state.deadlineProbeCount=0;state.deadlineProbePending=false;
 release(snap(false,false));await late;assert.equal(state.deadlineVerified,false);assert.equal(f.roundNowMs(),null);assert.equal(state.deadlineProbePending,false);
 answer=snap(false,false);await f.checkExpiredDeadline();assert.equal(state.deadlineVerified,true);assert.equal(f.roundNowMs(),1149000);assert.equal(reads,4);
});


// Exercise the actual recovery and vote subscription code with deterministic snapshots.
// Counts here are listener attachments/replays in a mock, not billed Firestore reads.
function setupSealedVoteReads({protocol=3,players=['p1','p2'],roomScores,hostUid='p1'}={}){
  let now=0,online=true;
  const timers=[],callbacks=new Map(),attaches=new Map(),detaches=new Map();
  const state={mode:'online',uid:'p1',roomCode:'ABC234',room:{protocol,hostUid,votePrivacy:1,phase:'voting',roundIndex:0,scores:roomScores??Object.fromEntries(players.map(id=>[id,0]))},players:players.map(uid=>({uid})),votes:[],voteReceipts:[],watchedRound:-1,pendingVote:{confirm(){}}};
  const recoveryCode=src.split('// RECOVERY_HELPERS_START')[1].split('// RECOVERY_HELPERS_END')[0];
  const watch=(key,next)=>{attaches.set(key,(attaches.get(key)||0)+1);callbacks.set(key,next);return ()=>{detaches.set(key,(detaches.get(key)||0)+1);if(callbacks.get(key)===next)callbacks.delete(key);};};
  const snap=(docs=[],metadata={fromCache:false,hasPendingWrites:false})=>({metadata,docs:docs.map(data=>({data:()=>data})),exists:()=>docs.length>0,data:()=>docs[0]});
  const recovery=new Function(recoveryCode+';return makeSnapshotRecovery;')()({now:()=>now,isOnline:()=>online,schedule:fn=>{timers.push(fn);return fn;},cancel:fn=>{const i=timers.indexOf(fn);if(i>=0)timers.splice(i,1);},random:()=>0});
  state.recovery=recovery;
  const L={doc:()=> 'own-vote',query:c=>c,where:()=>null,onSnapshot:(ref,opts,next)=>watch(ref,next)};
  state.firebase={dbLib:L,db:{}};
  const myVote=()=>state.votes.find(v=>v.uid===state.uid&&v.roundIndex===state.room.roundIndex);
  const begin=src.indexOf('  function sealCompletedReceiptWatch()'),end=src.indexOf('// HOST_VOTE_SYNC_START',begin);
  assert.ok(begin>=0&&end>begin);
  const api=new Function('state','connectionDiagnostics','voteReceiptsCollection','votesCollection','ballotCollectionName','performance','myVote','document','render','updateVoteStatusUI',src.slice(begin,end)+segment+';return {subscribeVotes,sealCompletedReceiptWatch,personalVoteProgress};')(state,{first:()=>()=>{}},()=> 'votes',()=> 'legacy-votes',()=> 'privateBallots',{now:()=>now},myVote,{getElementById:()=>true},()=>{},()=>{});
  for(const key of ['room','players']){recovery.watch(key,next=>watch(key,next),()=>{});callbacks.get(key)(snap());}
  api.subscribeVotes('ABC234',0);
  const emit=(key,docs,metadata)=>callbacks.get(key)?.(snap(docs,metadata));
  return {state,recovery,...api,emit,attached:key=>attaches.get(key)||0,detached:key=>detaches.get(key)||0,active:key=>callbacks.has(key),reconnect:(ms=13000)=>{online=false;recovery.offline();now+=ms;online=true;recovery.resume();while(timers.length)timers.shift()();}};
}
test('confirmed immutable private ballot and complete receipt roster seal; reconnect does not replay; next round reopens',()=>{
  const x=setupSealedVoteReads();
  x.emit('own-vote',[{uid:'p1',roundIndex:0}],{fromCache:true,hasPendingWrites:false});
  assert.equal(x.active('own-vote'),true);
  x.emit('own-vote',[{uid:'p1',roundIndex:0}],{fromCache:false,hasPendingWrites:true});
  assert.equal(x.active('own-vote'),true);
  x.emit('own-vote',[{uid:'p1',roundIndex:0}]);
  assert.equal(x.active('own-vote'),false);assert.equal(x.detached('own-vote'),1);
  x.emit('votes',[{uid:'p1',roundIndex:0}]);
  assert.equal(x.active('votes'),true);
  x.emit('votes',[{uid:'p1',roundIndex:0},{uid:'p2',roundIndex:0}]);
  assert.equal(x.active('votes'),false);assert.equal(x.recovery.ready(['votes','own-vote']),true);
  x.reconnect();assert.equal(x.attached('votes'),1);assert.equal(x.attached('own-vote'),1);
  x.state.room.roundIndex=1;x.state.voteReceipts=[];x.state.votes=[];
  x.subscribeVotes('ABC234',1);
  assert.equal(x.active('votes'),true);assert.equal(x.active('own-vote'),true);
  assert.equal(x.attached('votes'),2);assert.equal(x.attached('own-vote'),2);
});
test('incomplete, duplicate, wrong-round or unconfirmed receipt cannot seal; legacy roster cannot seal',()=>{
  const x=setupSealedVoteReads();
  for(const records of [[{uid:'p1',roundIndex:0}],[{uid:'p1',roundIndex:0},{uid:'p1',roundIndex:0}],[{uid:'p1',roundIndex:0},{uid:'p2',roundIndex:1}],[{uid:'p1',roundIndex:0},{uid:'outsider',roundIndex:0}]]){x.emit('votes',records);assert.equal(x.active('votes'),true);}
  x.emit('votes',[{uid:'p1',roundIndex:0},{uid:'p2',roundIndex:0}],{fromCache:true,hasPendingWrites:false});
  assert.equal(x.active('votes'),true);
  // Receipts have received server data; own ballot has not received its first snapshot.
  x.reconnect();assert.equal(x.attached('votes'),2);assert.equal(x.attached('own-vote'),1);
  assert.equal(x.recovery.ready(['own-vote']),false);
  x.reconnect(16999);assert.equal(x.attached('own-vote'),1);
  x.reconnect(1);assert.equal(x.attached('own-vote'),2);
  assert.equal(x.recovery.ready(['own-vote']),false);
  x.emit('own-vote',[]);assert.equal(x.recovery.ready(['own-vote']),true);
  assert.equal(x.active('own-vote'),true);assert.deepEqual(x.state.votes,[]);
  for(const opts of [{protocol:2},{roomScores:{p1:0,p3:0}}]){const y=setupSealedVoteReads(opts);y.emit('votes',[{uid:'p1',roundIndex:0},{uid:'p2',roundIndex:0}]);assert.equal(y.active('votes'),true);}
});
test('20 complete private sessions avoid receipt and own-ballot reattachment in modeled reconnect',()=>{
  const players=Array.from({length:20},(_,i)=>'p'+(i+1)),receipts=players.map(uid=>({uid,roundIndex:0}));
  for(let i=0;i<20;i++){const x=setupSealedVoteReads({players});x.emit('votes',receipts);x.emit('own-vote',[{uid:'p1',roundIndex:0}]);x.reconnect();assert.equal(x.attached('votes'),1);assert.equal(x.attached('own-vote'),1);}
});

test('V3 private guest never attaches global receipts; own ballot remains authoritative and next round reopens',()=>{
  const x=setupSealedVoteReads({hostUid:'p2'});
  assert.equal(x.personalVoteProgress(),true);assert.equal(x.attached('votes'),0);
  assert.equal(x.active('own-vote'),true);
  x.emit('own-vote',[{uid:'p1',roundIndex:0}],{fromCache:true,hasPendingWrites:false});
  assert.equal(x.active('own-vote'),true);
  x.emit('own-vote',[{uid:'p1',roundIndex:0}]);assert.equal(x.active('own-vote'),false);
  x.reconnect();assert.equal(x.attached('votes'),0);assert.equal(x.attached('own-vote'),1);
  x.state.room.roundIndex=1;x.state.votes=[];x.subscribeVotes('ABC234',1);
  assert.equal(x.attached('votes'),0);assert.equal(x.attached('own-vote'),2);
  const legacy=setupSealedVoteReads({protocol:2,hostUid:'p2'});
  assert.equal(legacy.attached('votes'),1);
});
test('private submission and host aggregation readiness are independent',()=>{
 const begin=src.indexOf('  function onlineReady('),end=src.indexOf('  function connectionMessage()',begin);
 const state={mode:'online',room:{protocol:3,votePrivacy:1},recovery:{ready:slots=>slots.every(k=>k!=='votes')}};
 const ready=new Function('state',src.slice(begin,end)+';return onlineReady;')(state);
 assert.equal(ready(true),true);state.room.protocol=2;assert.equal(ready(true),false);
 state.room.votePrivacy=0;assert.equal(ready(true),false);assert.equal(ready(false),true);
 const tick=src.slice(src.indexOf('  function currentTimeTick()'),src.indexOf('  async function copyInvite()'));
 assert.match(tick,/isHost\(\)&&onlineReady\(false\)&&navigator\.onLine!==false\)void refreshHostVoteCount/);
});

test('50-player host count accepts 50 and rejects 51',async()=>{
 const x=setup();x.state.room.maxPlayers=50;x.state.players=Array.from({length:50},()=>({}));
 const p=x.refreshHostVoteCount();x.resolve(49);await p;assert.equal(x.displayVoteCount(),49);
 x.advance(2000);const q=x.refreshHostVoteCount();x.resolve(51);await q;assert.equal(x.displayVoteCount(),49);
 x.advance(2000);const z=x.refreshHostVoteCount();x.resolve(50);await z;assert.equal(x.displayVoteCount(),50);
});

test('own ballot with first server proof of absence uses short stale-live recovery, not first-snapshot window',()=>{
 const x=setupSealedVoteReads();
 x.emit('own-vote',[]);assert.equal(x.recovery.ready(['own-vote']),true);
 x.reconnect(11999);assert.equal(x.attached('own-vote'),1);assert.equal(x.recovery.ready(['own-vote']),false);
 x.reconnect(1);assert.equal(x.attached('own-vote'),2);
 x.emit('own-vote',[{uid:'p1',roundIndex:0}]);assert.equal(x.active('own-vote'),false);assert.equal(x.recovery.ready(['own-vote']),true);
});
