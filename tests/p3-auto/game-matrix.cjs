'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
// Set MOQI_TEST_CAPACITY to 20, 30, 50 or all for the opt-in 12-round suite.
function matrixCases(selection){
 const regression=selection===undefined;
 const directed=process.env.MOQI_R30_DIRECTED==='1';
 if(directed&&selection!=='30')throw Error('R30 directed matrix requires capacity 30');
 const players=regression?[2,5,10,15,20,30]:selection==='all'?[20,30,50]:[Number(selection)];
 if(!regression&&selection!=='all'&&!['20','30','50'].includes(selection))throw Error('MOQI_TEST_CAPACITY must be 20, 30, 50 or all');
 return players.map((n,k)=>({
  players:n,rounds:regression||directed?6:12,capacity:regression&&n!==30?undefined:n,
  code:regression&&n!==30?'ABCDE'+(k+2):({20:'BCDEF2',30:'BCDEF3',50:'BCDEF4'})[n],
  lastSeat:!regression||n===20||n===30
 }));
}
const edge=process.argv.find(arg=>arg.startsWith('--edge='))?.slice(7);
const edgeNames=['burst','last-seat','same-uid','start-join','lower-cap'];
if(edge!==undefined){
 assert.ok(edgeNames.includes(edge),'Unknown capacity edge');
 assert.ok((edge==='same-uid'?['20','30','50']:['30','50']).includes(process.env.MOQI_TEST_CAPACITY),'Choose a supported edge capacity');
 if(edge==='lower-cap')assert.equal(process.env.MOQI_TEST_CAPACITY,'50');
}
const cases=matrixCases(process.env.MOQI_TEST_CAPACITY);
if(process.argv.includes('--list-cases')){
 console.log(JSON.stringify(cases));
 return;
}
const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing');
const L=require('firebase/firestore');
const {performance}=require('node:perf_hooks');
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8081')throw Error('Loopback emulator required');
const src=fs.readFileSync('app.js','utf8');
const helpers=src.split('// P3_ADMISSION_HELPERS_START')[1].split('// P3_ADMISSION_HELPERS_END')[0];
const {p3Refs,p3CreateRoom,p3JoinRoom,p3StartRoom}=new Function(helpers+';return {p3Refs,p3CreateRoom,p3JoinRoom,p3StartRoom};')();
const score=src.slice(src.indexOf('  function evaluateRound('),src.indexOf('  function simulateBots('));
const evaluateRound=new Function(score+';return evaluateRound;')();
const settlementSrc=src.split('// PRIVATE_SETTLEMENT_HELPERS_START')[1].split('// PRIVATE_SETTLEMENT_HELPERS_END')[0];
const {closePrivateRound,commitPrivateResult,privateSettlementSteps}=new Function('evaluateRound',settlementSrc+';return {closePrivateRound,commitPrivateResult,privateSettlementSteps};')(evaluateRound);
const privateHelpers=src.split('// PRIVATE_ROUND_HELPERS_START')[1].split('// PRIVATE_ROUND_HELPERS_END')[0];
const {roundDeadlineMs,roundTimePatch,serverClockNow,advanceServerClock}=new Function(privateHelpers+';return {roundDeadlineMs,roundTimePatch,serverClockNow,advanceServerClock};')();
for(const skew of [-60000,60000]){
 const realStart=1000000,wall=realStart+skew,clock=advanceServerClock(null,realStart,500);
 assert.notEqual(wall,realStart);assert.equal(serverClockNow(clock,500),realStart);
 assert.equal(serverClockNow(clock,45500),realStart+45000);
 assert.equal(serverClockNow(advanceServerClock(clock,realStart+10000,45500),45500),realStart+45000);
}
assert.equal(serverClockNow(null,500),null);
assert.equal(roundDeadlineMs({votePrivacy:1,seconds:45,roundStartedAt:{toMillis:()=>1000},deadline:999999}),46000);
assert.equal(roundDeadlineMs({votePrivacy:1,seconds:45,deadline:999999}),null);
assert.equal(roundDeadlineMs({deadline:1234}),1234);
assert.deepEqual(roundTimePatch({serverTimestamp:()=> 'server'},{votePrivacy:1,seconds:45},1000),{deadline:46000,roundStartedAt:'server',settlingReason:null});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// A failed or stalled cleanup must fail CI, not print a misleading success.
async function bounded(label,work,ms=30000){
 let timer;try{return await Promise.race([Promise.resolve().then(work),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' timed out')),ms);})]);}
 finally{clearTimeout(timer);}
}
async function cleanup(env,label){
 console.log('CLEANUP START '+label);
 await bounded(label+' cleanup',()=>env.cleanup());
 console.log('CLEANUP COMPLETE '+label);
}
function waitFor(ref,accept,ms=15000){
 return new Promise((resolve,reject)=>{
  let stop=()=>{};const timer=setTimeout(()=>{stop();reject(Error('snapshot timeout'));},ms);
  stop=L.onSnapshot(ref,{includeMetadataChanges:true},snap=>{if(!snap.metadata.fromCache&&accept(snap)){clearTimeout(timer);stop();resolve(snap);}},err=>{clearTimeout(timer);stop();reject(err);});
 });
}

// App-level SDK calls/transaction callback operations, NOT wire messages or billed reads.
// Each fault window owns a counter; verification outside that window is excluded.
function faultMeter(){
 const counts={serverDocReads:0,serverQueryReads:0,queryResultDocs:0,transactionCalls:0,transactionAttempts:0,transactionGets:0,transactionSets:0,transactionUpdates:0,transactionACKs:0,batchCalls:0,batchSets:0,batchUpdates:0,batchCommits:0,batchACKs:0};
 const add=k=>counts[k]++;
 const api={...L,
  getDocFromServer:async(...args)=>{add('serverDocReads');return L.getDocFromServer(...args);},
  getDocsFromServer:async(...args)=>{add('serverQueryReads');const s=await L.getDocsFromServer(...args);counts.queryResultDocs+=s.size;return s;},
  runTransaction:async(db,fn,...rest)=>{
   add('transactionCalls');
   const result=await L.runTransaction(db,tx=>{
    add('transactionAttempts');
    return fn({
     get:(...a)=>{add('transactionGets');return tx.get(...a);},
     set:(...a)=>{add('transactionSets');return tx.set(...a);},
     update:(...a)=>{add('transactionUpdates');return tx.update(...a);}
    });
   },...rest);
   add('transactionACKs');return result;
  },
  writeBatch:db=>{
   add('batchCalls');const batch=L.writeBatch(db);
   return {set:(...a)=>{add('batchSets');return batch.set(...a);},update:(...a)=>{add('batchUpdates');return batch.update(...a);},
    commit:async()=>{add('batchCommits');const result=await batch.commit();add('batchACKs');return result;}};
  }
 };
 return {api,counts};
}
function faultReport(kind,n,started,counts){
 console.log(JSON.stringify({measurement:'sdk-api-operations-not-billing',kind,capacity:n,elapsedMs:Math.ceil(performance.now()-started),...counts,status:'PASS'}));
}
async function legacyRecovery(env){
 const n=20,code='ABCDE7',ids=Array.from({length:n},(_,i)=>'legacy-recovery-'+i),dbs=ids.map(uid=>env.authenticatedContext(uid).firestore()),host=dbs[0];
 const rr=L.doc(host,'rooms',code),data={votePrivacy:1,hostUid:ids[0],phase:'lobby',roundIndex:-1,totalRounds:6,seconds:60,questions:Array.from({length:6},(_,i)=>({q:'測試題 '+i,a:['A','B','C','D'],talk:'分享'})),scores:{},streaks:{},usedDoubles:{},lastResult:null,deadline:null,createdAt:Date.now(),theme:'party'};
 await env.withSecurityRulesDisabled(ctx=>L.setDoc(L.doc(ctx.firestore(),'rolloutControls/p3Admission'),{createEnabled:true,legacyEnabled:false,maintenance:false}));
 const player=uid=>({uid,name:'測試',emoji:'😎',joinedAt:Date.now()});
 await p3CreateRoom(L,host,code,data,player(ids[0]));
 for(let i=1;i<n;i+=3)await Promise.all(dbs.slice(i,i+3).map((db,j)=>p3JoinRoom(L,db,code,player(ids[i+j]))));
 const initialScores=Object.fromEntries(ids.map(uid=>[uid,0]));
 await p3StartRoom(L,host,code,ids[0],{phase:'voting',roundIndex:0,...roundTimePatch(L,data),scores:initialScores,streaks:{},usedDoubles:{},lastResult:null});
 const q=L.query(L.collection(host,'rooms',code,'voteReceipts'),L.where('roundIndex','==',0)),offline=dbs.slice(1,6);
 const recoverySrc=src.split('// RECOVERY_HELPERS_START')[1].split('// RECOVERY_HELPERS_END')[0];
 const makeVoteDelivery=new Function(recoverySrc+';return makeVoteDelivery;')();
 await Promise.all(offline.map(db=>L.disableNetwork(db)));
 const votes=ids.map((uid,i)=>({uid,roundIndex:0,choice:i%4,guess:0,double:false,at:Date.now()}));
 const deliveryReports=Array.from({length:n},()=>[]);
 const writes=[];let resumed=false;
 const lostIndex=6, lostMeter=faultMeter(), offlineMeter=faultMeter(), faultStarted=performance.now();
 const deliveries=dbs.map((db,i)=>makeVoteDelivery({timeout:250,active:()=>true,report:s=>deliveryReports[i].push(s),
  ...(i===lostIndex?{readConfirmation:()=>lostMeter.api.getDocFromServer(L.doc(db,'rooms',code,'privateBallots',ids[i]+'_0')),acceptBallot:v=>v.uid===ids[i]&&v.roundIndex===0}:{}),
  write:()=>{
   const api=i===lostIndex?lostMeter.api:(i>=1&&i<=5?offlineMeter.api:L);
   const batch=api.writeBatch(db);batch.set(L.doc(db,'rooms',code,'privateBallots',ids[i]+'_0'),votes[i]);batch.set(L.doc(db,'rooms',code,'voteReceipts',ids[i]+'_0'),{uid:ids[i],roundIndex:0});
   const p=batch.commit();p.catch(()=>{});writes.push(p);
   return i===lostIndex?p.then(()=>{throw Object.assign(Error('injected lost vote ACK'),{code:'unavailable'});}):p;
  }
 }));
 try{
  deliveries.forEach(d=>d.start());
  await Promise.all(writes.filter((_,i)=>i===0||i>=6));
  await sleep(400);
  assert.equal((await L.getDocsFromServer(q)).size,15);
  for(let i=1;i<6;i++)assert.ok(deliveryReports[i].includes('unknown'),'offline vote stays unconfirmed');
  assert.ok(deliveryReports[lostIndex].includes('unknown'),'lost vote ACK stays unknown');
  await deliveries[lostIndex].check();assert.equal(deliveryReports[lostIndex].at(-1),'sent');
  assert.equal(lostMeter.counts.batchCommits,1);assert.equal(lostMeter.counts.batchACKs,1);assert.equal(lostMeter.counts.batchSets,2);assert.equal(lostMeter.counts.serverDocReads,1);
  faultReport('vote-committed-ack-lost',n,faultStarted,lostMeter.counts);
  const before=performance.now();
  await Promise.all(offline.map(db=>L.enableNetwork(db)));resumed=true;
  await Promise.all(writes);
  const elapsed=Math.round(performance.now()-before);
  assert.equal(offlineMeter.counts.batchCommits,5);assert.equal(offlineMeter.counts.batchACKs,5);assert.equal(offlineMeter.counts.batchSets,10);
  faultReport('offline-five-votes-reconnect',n,before,offlineMeter.counts);
  const presence=await L.getDocsFromServer(q);
  assert.equal(presence.size,n);assert.equal(new Set(presence.docs.map(d=>d.data().uid)).size,n);
  for(const d of presence.docs)assert.deepEqual(Object.keys(d.data()).sort(),['roundIndex','uid']);
  await assertFails(L.getDocsFromServer(L.query(L.collection(host,'rooms',code,'privateBallots'),L.where('roundIndex','==',0))));
  await L.updateDoc(rr,{phase:'settling',settlingReason:'manual'});
  const snap=await L.getDocsFromServer(L.query(L.collection(host,'rooms',code,'privateBallots'),L.where('roundIndex','==',0)));
  assert.equal(snap.size,n);
  for(let i=0;i<n;i++)assert.equal(deliveryReports[i].at(-1),'sent');
  for(let i=1;i<6;i++)await assertFails(L.setDoc(L.doc(dbs[i],'rooms',code,'privateBallots',ids[i]+'_0'),votes[i]));
  const result=evaluateRound({scores:initialScores,streaks:{},usedDoubles:{}},ids.map(uid=>({uid})),snap.docs.map(d=>d.data()));
  assert.equal(result.lastResult.totalVotes,n);
  await L.updateDoc(rr,result);
  const all=await Promise.all(dbs.map(db=>L.getDocFromServer(L.doc(db,'rooms',code))));
  for(const s of all){assert.equal(s.data().phase,'reveal');assert.deepEqual(s.data().scores,result.scores);}
  await L.updateDoc(rr,{phase:'voting',roundIndex:1,...roundTimePatch(L,data),lastResult:null});
  for(let i=1;i<6;i++){const s=await L.getDocFromServer(L.doc(dbs[i],'rooms',code,'players',ids[i]));assert.equal(s.exists(),true);}
  // Real round-1 close and result commit; suppress only the successful result ACK.
  // Recovery reads the authoritative room and never writes a second score.
  const settleMeter=faultMeter(),settleStart=performance.now();
  const api={...settleMeter.api,runTransaction:async(...args)=>{
   const result=await settleMeter.api.runTransaction(...args);
   if(settleMeter.counts.transactionACKs===2)throw Object.assign(Error('injected lost result ACK'),{code:'unavailable'});
   return result;
  }};
  const nextBallot={uid:ids[0],roundIndex:1,choice:0,guess:0,double:false,at:Date.now()};
  const nextBatch=L.writeBatch(host);nextBatch.set(L.doc(host,'rooms',code,'privateBallots',ids[0]+'_1'),nextBallot);nextBatch.set(L.doc(host,'rooms',code,'voteReceipts',ids[0]+'_1'),{uid:ids[0],roundIndex:1});await nextBatch.commit();
  const round1Query=L.query(L.collection(host,'rooms',code,'privateBallots'),L.where('roundIndex','==',1));
  const params={L:api,db:host,ref:rr,round:1,hostUid:ids[0],reason:'manual',readVotes:()=>settleMeter.api.getDocsFromServer(round1Query),players:ids.map(uid=>({uid})),current:()=>true,stillPlaying:()=>true,onVotes:()=>{}};
  await assert.rejects(()=>privateSettlementSteps({...params,recover:false}),e=>e.code==='unavailable');
  const recovered=await privateSettlementSteps({...params,recover:true});
  assert.equal(recovered.status,'awaiting');
  assert.equal(settleMeter.counts.transactionCalls,2);assert.equal(settleMeter.counts.transactionACKs,2);
  assert.equal(settleMeter.counts.transactionUpdates,2);assert.equal(settleMeter.counts.serverQueryReads,1);assert.equal(settleMeter.counts.queryResultDocs,1);assert.equal(settleMeter.counts.serverDocReads,1);
  const confirmed=(await L.getDocFromServer(rr)).data();const expected=evaluateRound(result,ids.map(uid=>({uid})),[nextBallot]);
  assert.equal(confirmed.phase,'reveal');assert.deepEqual(confirmed.scores,expected.scores);assert.equal(confirmed.lastResult.totalVotes,1);
  faultReport('settlement-committed-ack-lost',n,settleStart,settleMeter.counts);
  console.log(JSON.stringify({protocol:'private-vote-v3-admission',players:n,offlinePlayers:5,votes:snap.size,reconnectAndAckLocalMs:elapsed,status:'PASS'}));
 }finally{deliveries.forEach(d=>d.dispose());if(!resumed)await bounded('restore offline clients',()=>Promise.all(offline.map(db=>L.enableNetwork(db))));}
}

async function checkRoster(host,hr,code,expected){
 const gate=(await L.getDocFromServer(hr.gate)).data();
 const roster=await L.getDocsFromServer(L.collection(host,'rooms',code,'players'));
 assert.deepEqual(roster.docs.map(doc=>doc.id).sort(),[...expected].sort());
 assert.equal(gate.count,expected.length);
 assert.deepEqual(roster.docs.map(doc=>doc.data().seat).sort(),Object.keys(gate.seats).sort());
 return gate;
}

// Launch all calls before awaiting any, using the real admission helper's retry policy.
async function admissionEdge(env,n,code,ids,dbs,hr,player,data){
 const host=dbs[0],join=(db,uid)=>p3JoinRoom(L,db,code,player(uid));
 if(edge==='burst'){
  const traces=[],began=performance.now();
  const attempts=await Promise.allSettled(dbs.slice(1).map(async(db,i)=>{
   const start=performance.now(),events={};
   try{
    // Every caller starts concurrently; use the same fresh invite read as joinOnline.
    const gate=await L.getDocFromServer(p3Refs(L,db,code,ids[i+1]).gate);
    return await p3JoinRoom(L,db,code,player(ids[i+1]),(kind,value)=>{events[kind]=(events[kind]||0)+(kind==='initial-spread-ms'?value:1);},gate.data());
   }
   finally{traces.push({elapsedMs:Math.round(performance.now()-start),events});}
  }));
  const totals={};for(const t of traces)for(const [k,v] of Object.entries(t.events))totals[k]=(totals[k]||0)+v;
  console.log(JSON.stringify({edge:'burst',capacity:n,accepted:attempts.filter(x=>x.status==='fulfilled').length,rejected:attempts.filter(x=>x.status==='rejected').length,elapsedMs:Math.round(performance.now()-began),maxJoinMs:Math.max(...traces.map(t=>t.elapsedMs)),events:totals}));
  const accepted=[ids[0]],failures=[];
  attempts.forEach((entry,i)=>{
   if(entry.status==='fulfilled')accepted.push(ids[i+1]);
   else failures.push([ids[i+1],String(entry.reason)]);
  });
  await checkRoster(host,hr,code,accepted);
  assert.deepEqual(failures,[],'simultaneous admissions failed: '+JSON.stringify(failures));
 }else if(edge==='last-seat'){
  for(let i=1;i<n-1;i+=3)await Promise.all(dbs.slice(i,Math.min(i+3,n-1)).map((db,j)=>join(db,ids[i+j])));
  const racers=Array.from({length:n===30?5:10},(_,i)=>'last-'+i);
  const attempts=await Promise.allSettled(racers.map(uid=>join(env.authenticatedContext(uid).firestore(),uid)));
  const winners=racers.filter((_,i)=>attempts[i].status==='fulfilled');
  assert.equal(winners.length,1);
  for(const entry of attempts)if(entry.status==='rejected')assert.match(String(entry.reason),new RegExp(n+' 人'));
  await checkRoster(host,hr,code,[...ids.slice(0,-1),...winners]);
 }else if(edge==='same-uid'){
  const tabs=[dbs[1],env.authenticatedContext(ids[1]).firestore(),env.authenticatedContext(ids[1]).firestore()];
  await Promise.all(tabs.map(db=>join(db,ids[1])));
  await checkRoster(host,hr,code,ids.slice(0,2));
  // Use the real emulator transaction, then hold its ACK locally. Other
  // SDK clients with the same UID must observe one immutable seat only.
  let signalCommit,releaseAck;
  const committed=new Promise(resolve=>{signalCommit=resolve;});
  const ack=new Promise(resolve=>{releaseAck=resolve;});
  const measured=faultMeter(),faultStarted=performance.now();
  const fault={...measured.api,runTransaction:async(...args)=>{await measured.api.runTransaction(...args);signalCommit();await ack;throw Object.assign(Error('injected lost admission ACK'),{code:'unavailable'});}};
  const first=p3JoinRoom(fault,dbs[2],code,player(ids[2]));first.catch(()=>{});
  try{
   await bounded('same-uid real commit before simulated lost ACK',()=>committed);
   const peers=[env.authenticatedContext(ids[2]).firestore(),env.authenticatedContext(ids[2]).firestore()];
   await bounded('same-uid peers after commit',()=>Promise.all(peers.map(db=>join(db,ids[2]))));
   await checkRoster(host,hr,code,ids.slice(0,3));
  }finally{releaseAck();}
  await bounded('unknown ACK own-seat reconciliation',()=>first);
  await checkRoster(host,hr,code,ids.slice(0,3));
  assert.equal(measured.counts.transactionCalls,1);assert.equal(measured.counts.transactionACKs,1);assert.equal(measured.counts.batchCommits,0);assert.ok(measured.counts.serverDocReads>=2);
  faultReport('admission-committed-ack-lost',n,faultStarted,measured.counts);
 }else if(edge==='start-join'){
  await join(dbs[1],ids[1]);
  const start=members=>p3StartRoom(L,host,code,ids[0],{phase:'voting',roundIndex:0,...roundTimePatch(L,data),
   scores:Object.fromEntries(members.map(uid=>[uid,0])),streaks:{},usedDoubles:{},lastResult:null});
  const [started,joined]=await Promise.allSettled([start(ids.slice(0,2)),join(dbs[2],ids[2])]);
  assert.notEqual(started.status,joined.status,'exactly one operation must win with the two-member start roster');
  const members=ids.slice(0,joined.status==='fulfilled'?3:2);
  if(joined.status==='fulfilled'){
   // A join committed after the host read can invalidate the start at Rules evaluation.
   if(started.reason?.code!=='permission-denied')assert.match(String(started.reason),/名單仍在同步/);
   assert.equal((await checkRoster(host,hr,code,members)).phase,'lobby');
   await start(members);
  }else if(joined.reason?.code!=='permission-denied')assert.match(String(joined.reason),/已經開始/);
  assert.equal((await checkRoster(host,hr,code,members)).phase,'voting');
  const room=(await L.getDocFromServer(hr.room)).data();
  assert.equal(room.phase,'voting');assert.deepEqual(Object.keys(room.scores).sort(),[...members].sort());
 }
 console.log('PASS '+edge+' capacity='+n);
}

async function main(){
 const config={projectId:'demo-moqi-party-p1',firestore:{host:'127.0.0.1',port:8081,rules:fs.readFileSync('firestore.rules','utf8')}};
 const env=await initializeTestEnvironment(config);
 let voteTotal=0,roundTotal=0;
 try{
  await env.withSecurityRulesDisabled(ctx=>L.setDoc(L.doc(ctx.firestore(),'rolloutControls/p3Admission'),{createEnabled:true,legacyEnabled:false,maintenance:false}));
  for(const [k,{players:n,rounds,capacity,code,lastSeat}] of cases.entries()){
   const ids=Array.from({length:n},(_,i)=>'matrix-'+k+'-'+i), dbs=ids.map(uid=>env.authenticatedContext(uid).firestore()), host=dbs[0],hr=p3Refs(L,host,code,ids[0]);
   const player=uid=>({uid,name:'測試',emoji:'😎',joinedAt:Date.now()});
   const data={votePrivacy:1,hostUid:ids[0],phase:'lobby',roundIndex:-1,totalRounds:rounds,seconds:[30,45,60][k%3],questions:Array.from({length:rounds},(_,i)=>({q:'測試題 '+i,a:['A','B','C','D'],talk:'分享'})),scores:{},streaks:{},usedDoubles:{},lastResult:null,deadline:null,createdAt:Date.now(),theme:['party','panel','minimal'][k%3]};
   // Isolated admin fixture only; public default remains 20.
   if(capacity!==undefined){
    await env.withSecurityRulesDisabled(ctx=>L.setDoc(L.doc(ctx.firestore(),'rolloutControls/p3Admission'),{createEnabled:true,legacyEnabled:false,maintenance:false,maxPlayers:capacity}));
    if(capacity!==20)data.maxPlayers=capacity;
   }
   await p3CreateRoom(L,host,code,data,player(ids[0]));
   if(edge&&edge!=='lower-cap'){
    await admissionEdge(env,n,code,ids,dbs,hr,player,data);
    continue;
   }
   // Deterministic small waves limit contention while exercising concurrent joins.
   const raceLast=lastSeat&&edge!=='lower-cap';
   const limit=raceLast?n-1:n;
   for(let i=1;i<limit;i+=3)await Promise.all(dbs.slice(i,Math.min(i+3,limit)).map((db,j)=>p3JoinRoom(L,db,code,player(ids[i+j]))));
   if(raceLast){
    assert.equal((await L.getDocFromServer(hr.gate)).data().count,n-1);
    const rival='matrix-last-rival',extra=env.authenticatedContext(rival).firestore();
    const race=await Promise.allSettled([p3JoinRoom(L,dbs[n-1],code,player(ids[n-1])),p3JoinRoom(L,extra,code,player(rival))]);
    assert.equal(race.filter(x=>x.status==='fulfilled').length,1);
    assert.match(String(race.find(x=>x.status==='rejected').reason?.message),new RegExp(n+' 人'));
    if(race[1].status==='fulfilled'){ids[n-1]=rival;dbs[n-1]=extra;}
    // A fresh identity also fails after the race has fully settled.
    const overflow='matrix-overflow-'+n;
    await assert.rejects(()=>p3JoinRoom(L,env.authenticatedContext(overflow).firestore(),code,player(overflow)),new RegExp(n+' 人'));
    const overflowDb=env.authenticatedContext(overflow).firestore(),refs=p3Refs(L,overflowDb,code,overflow),gate=(await L.getDocFromServer(hr.gate)).data();
    const attack=L.writeBatch(overflowDb);attack.update(refs.gate,{count:n+1,seats:{...gate.seats,[String(n+1)]:true}});attack.set(refs.self,{...player(overflow),seat:String(n+1)});await assertFails(attack.commit());
    const roster=await L.getDocsFromServer(L.collection(host,'rooms',code,'players'));
    assert.deepEqual(roster.docs.map(doc=>doc.data().seat).sort(),Object.keys(gate.seats).sort());
    assert.deepEqual(roster.docs.map(doc=>doc.id).sort(),[...ids].sort());
    console.log('PASS private last-seat race: exactly one winner; game can start');
   }
   assert.equal((await L.getDocFromServer(hr.gate)).data().count,n);
   const alternate=lastSeat?env.authenticatedContext(ids[0]).firestore():null;
   const initialScores=Object.fromEntries(ids.map(uid=>[uid,0]));
   await p3StartRoom(L,host,code,ids[0],{phase:'voting',roundIndex:0,...roundTimePatch(L,data),scores:initialScores,streaks:{},usedDoubles:{},lastResult:null});
   let prior={scores:initialScores,streaks:{},usedDoubles:{}};
   const times=[];
   for(let round=0;round<rounds;round++){
    if(edge==='lower-cap'&&round===1){
     await env.withSecurityRulesDisabled(ctx=>L.updateDoc(L.doc(ctx.firestore(),'rolloutControls/p3Admission'),{maxPlayers:20}));
     await Promise.all(dbs.map((db,i)=>p3JoinRoom(L,db,code,player(ids[i]))));
     assert.equal((await checkRoster(host,hr,code,ids)).maxPlayers,50);
    }
    const col=L.collection(host,'rooms',code,'privateBallots'),q=L.query(col,L.where('roundIndex','==',round));
    const receiptQuery=L.query(L.collection(host,'rooms',code,'voteReceipts'),L.where('roundIndex','==',round));
    const observed=waitFor(receiptQuery,s=>s.size===n&&!s.metadata.hasPendingWrites);
    // Attach a rejection handler immediately; the awaited promise still propagates.
    observed.catch(()=>{});
    const t=performance.now();
    const votes=ids.map((uid,i)=>({uid,roundIndex:round,choice:capacity!==undefined&&round===0?0:(i+round)%4,guess:round%4,double:round===1,at:Date.now()}));
    await Promise.all(dbs.map(async(db,i)=>{
     await sleep((i%4)*15);
     const batch=L.writeBatch(db);batch.set(L.doc(db,'rooms',code,'privateBallots',ids[i]+'_'+round),votes[i]);batch.set(L.doc(db,'rooms',code,'voteReceipts',ids[i]+'_'+round),{uid:ids[i],roundIndex:round});await batch.commit();
    }));
    await observed;times.push(Math.round(performance.now()-t));
    assert.equal((await L.getDocsFromServer(receiptQuery)).size,n);
    await assertFails(L.getDocsFromServer(q));
    if(alternate&&(round===1||round===3)){
     let reason='manual';
     if(round===3){
      // Both authenticated host sessions see exhausted persisted clock budget.
      // Age only this emulator fixture AFTER all normal ballots have arrived.
      const marker=db=>L.doc(db,'rooms',code,'deadlineChecks',ids[0]+'_'+round);
      await assertFails(L.getDocFromServer(marker(host)));
      await assertFails(L.getDocFromServer(marker(alternate)));
      let fixtureStart;
      await env.withSecurityRulesDisabled(async ctx=>{
       const admin=ctx.firestore(),clockRef=L.doc(admin,'rooms',code,'clockSamples',ids[0]),roomRef=L.doc(admin,'rooms',code);
       // Derive the test fixture from the emulator clock, not the runner wall clock.
       await L.setDoc(clockRef,{sampledAt:L.serverTimestamp(),roundIndex:round,count:3});
       const sample=await L.getDocFromServer(clockRef);
       const serverMs=sample.data().sampledAt.toMillis();
       assert.ok(Number.isFinite(serverMs));
       fixtureStart=serverMs-(data.seconds+120)*1000;
       await L.updateDoc(roomRef,{roundStartedAt:L.Timestamp.fromMillis(fixtureStart)});
       assert.equal((await L.getDocFromServer(roomRef)).data().roundStartedAt.toMillis(),fixtureStart);
      });
      const hosts=[host,alternate];
      const aged=await Promise.all(hosts.map(db=>L.getDocFromServer(L.doc(db,'rooms',code))));
      for(const s of aged){
       assert.equal(s.metadata.fromCache,false);assert.equal(s.metadata.hasPendingWrites,false);
       assert.equal(s.data().phase,'voting');assert.equal(s.data().roundIndex,round);
       assert.equal(s.data().roundStartedAt.toMillis(),fixtureStart);
      }
      console.log('Deadline fixture: both hosts confirmed server-aged voting round, capacity='+n);
      let proofs;
      try{proofs=await Promise.all(hosts.map(db=>L.getDocFromServer(marker(db))));}
      catch(err){throw new Error('Server-aged deadline proof denied; capacity='+n+' code='+String(err?.code||'unknown'),{cause:err});}
      for(const p of proofs){assert.equal(p.exists(),false);assert.equal(p.metadata.fromCache,false);assert.equal(p.metadata.hasPendingWrites,false);}
      const clock=await L.getDocFromServer(L.doc(host,'rooms',code,'clockSamples',ids[0]));assert.equal(clock.data().count,3);
      reason='timeout';
     }
     const closes=await Promise.all([closePrivateRound(L,host,hr.room,round,ids[0],reason),closePrivateRound(L,alternate,L.doc(alternate,'rooms',code),round,ids[0],reason)]);
     assert.deepEqual(closes,[true,true]);
     if(round===3)assert.equal((await L.getDocFromServer(hr.room)).data().settlingReason,'timeout');
    }else assert.equal(await closePrivateRound(L,host,hr.room,round,ids[0],'manual'),true);
    const snap=await L.getDocsFromServer(q);
    assert.equal(snap.size,n);assert.equal(new Set(snap.docs.map(x=>x.data().uid)).size,n);
    await assertFails(L.setDoc(L.doc(dbs[1],'rooms',code,'privateBallots',ids[1]+'_'+round),{...votes[1],choice:(votes[1].choice+1)%4}));
    if(round===2){
     // Offline then online: recreate the read path using same anonymous identity.
     await L.disableNetwork(dbs[1]);await sleep(80);await L.enableNetwork(dbs[1]);
     await p3JoinRoom(L,dbs[1],code,player(ids[1]));
     assert.equal((await L.getDocFromServer(L.doc(dbs[1],'rooms',code,'privateBallots',ids[1]+'_'+round))).exists(),true);
     assert.equal((await L.getDocFromServer(hr.gate)).data().count,n);
    }
    const result=evaluateRound(prior,ids.map(uid=>({uid})),snap.docs.map(x=>x.data()));
    assert.equal(result.lastResult.totalVotes,n);
    if(capacity!==undefined&&round===0){assert.deepEqual(result.lastResult.counts,[n,0,0,0]);assert.ok(Object.values(result.scores).every(score=>score===100));}
    assert.deepEqual(result.lastResult.counts,votes.reduce((a,v)=>(a[v.choice]++,a),[0,0,0,0]));
    if(alternate&&(round===1||round===3)){
     const roster=ids.map(uid=>({uid})),ballots=snap.docs.map(x=>x.data());
     const settlements=await Promise.all([commitPrivateResult(L,host,hr.room,round,ids[0],roster,ballots),commitPrivateResult(L,alternate,L.doc(alternate,'rooms',code),round,ids[0],roster,ballots)]);
     assert.equal(settlements.filter(Boolean).length,1);
     console.log(round===3?'PASS two host deadline proofs: exhausted clock, one timeout settlement, no double scoring':'PASS two host sessions: one settlement, no double scoring');
    }else assert.equal(await commitPrivateResult(L,host,hr.room,round,ids[0],ids.map(uid=>({uid})),snap.docs.map(x=>x.data())),true);
    const remote=await Promise.all(dbs.map((db,i)=>L.getDocFromServer(p3Refs(L,db,code,ids[i]).room)));
    for(const s of remote){assert.equal(s.data().phase,'reveal');assert.deepEqual(s.data().scores,result.scores);}
    prior=result;voteTotal+=n;roundTotal++;
    if(round+1<rounds)await L.updateDoc(hr.room,{phase:'voting',roundIndex:round+1,...roundTimePatch(L,data),lastResult:null});
    else await L.updateDoc(hr.room,{phase:'finished',deadline:null});
   }
   const finished=await L.getDocFromServer(hr.room);assert.equal(finished.data().phase,'finished');assert.equal(Object.keys(finished.data().scores).length,n);
   console.log(JSON.stringify({players:n,rounds,votes:n*rounds,localSnapshotMs:times,maxLocalMs:Math.max(...times),status:'PASS'}));
  }
 }finally{await cleanup(env,'V3 matrix');}
 // Keep the five offline SDK clients in a separate test environment so
 // cleanup does not have to terminate both batches of transports at once.
 if(edge&&edge!=='lower-cap')return;
 if(process.env.MOQI_TEST_CAPACITY!==undefined){
  console.log('PASS: capacity matrix; '+roundTotal+' rounds; '+voteTotal+' votes; emulator cleanup complete');
  return;
 }
 const legacy=await initializeTestEnvironment(config);
 try{await legacyRecovery(legacy);}finally{await cleanup(legacy,'legacy recovery');}
 console.log('PASS: '+roundTotal+' complete private V3 emulator rounds; '+voteTotal+' votes; 21st player denied; private 20/20 recovery; both environments cleaned; no production requests');
}
// Once every assertion AND awaited cleanup succeeds, terminate this isolated
// test child; gRPC SDK handles must not keep firebase emulators:exec alive.
// Any rejection (including cleanup timeout) exits nonzero, never false PASS.
main().then(()=>{process.exitCode=0;setImmediate(()=>process.exit(0));},e=>{console.error(e);process.exitCode=1;setImmediate(()=>process.exit(1));});
