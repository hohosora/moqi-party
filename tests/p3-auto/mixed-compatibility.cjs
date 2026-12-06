'use strict';
// Historical, immutable client helpers against the current loopback Rules.
// Do not use production config, cloud credentials, or fetch runtime code.
const fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8081')throw Error('Loopback emulator required');
const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing'),L=require('firebase/firestore');
const source=fs.readFileSync('app.js','utf8');
const historical=sha=>execFileSync('git',['show',sha+':app.js'],{encoding:'utf8',maxBuffer:1024*1024});
function admission(src){
 const segment=src.split('// P3_ADMISSION_HELPERS_START')[1]?.split('// P3_ADMISSION_HELPERS_END')[0];
 assert.ok(segment);
 return new Function(segment+';return {p3Refs,p3CreateRoom,p3JoinRoom,p3StartRoom};')();
}
const old=admission(historical('81216f99299db59319ae596f3e68dca38b4ba259'));
const published=admission(historical('ba30784f967658eb27343f5a0a3fc752469b7d09'));
const current=admission(source);
const privateSrc=source.split('// PRIVATE_ROUND_HELPERS_START')[1].split('// PRIVATE_ROUND_HELPERS_END')[0];
const roundTimePatch=new Function(privateSrc+';return roundTimePatch;')();
const scoreSrc=source.slice(source.indexOf('  function evaluateRound('),source.indexOf('  function simulateBots('));
const evaluateRound=new Function(scoreSrc+';return evaluateRound;')();
const settlementSrc=source.split('// PRIVATE_SETTLEMENT_HELPERS_START')[1].split('// PRIVATE_SETTLEMENT_HELPERS_END')[0];
const {closePrivateRound,commitPrivateResult}=new Function('evaluateRound',settlementSrc+';return {closePrivateRound,commitPrivateResult};')(evaluateRound);
const player=uid=>({uid,name:'測試玩家',emoji:'😎',joinedAt:Date.now()});
async function bounded(label,work,ms=30000){let timer;try{return await Promise.race([Promise.resolve().then(work),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' timeout')),ms);})]);}finally{clearTimeout(timer);}}
async function run(env,cap,code){
 const ids=Array.from({length:cap},(_,i)=>'mixed-'+cap+'-'+i);
 const db=uid=>env.authenticatedContext(uid).firestore();
 const dbs=ids.map(db),host=dbs[0],r=current.p3Refs(L,host,code,ids[0]);
 const control=async(maxPlayers,maintenance=false)=>env.withSecurityRulesDisabled(ctx=>L.setDoc(L.doc(ctx.firestore(),'rolloutControls/p3Admission'),{createEnabled:true,legacyEnabled:false,maintenance,maxPlayers}));
 const join=(api,i)=>api.p3JoinRoom(L,dbs[i],code,player(ids[i]));
 const expected=[];
 async function verify(phase='lobby'){
  const gate=(await L.getDocFromServer(r.gate)).data(),room=(await L.getDocFromServer(r.room)).data();
  const roster=await L.getDocsFromServer(L.collection(host,'rooms',code,'players'));
  assert.equal(gate.count,expected.length);
  assert.equal(gate.phase,phase==='lobby'?'lobby':'voting');
  assert.equal(room.phase,phase);
  assert.deepEqual(roster.docs.map(d=>d.id).sort(),expected.slice().sort());
  const seats=roster.docs.map(d=>d.data().seat);
  assert.equal(new Set(seats).size,expected.length);
  assert.deepEqual(seats.sort(),Object.keys(gate.seats).sort());
  assert.equal(room.maxPlayers??20,cap);assert.equal(gate.maxPlayers??20,cap);
  if(cap===20){assert.equal(Object.hasOwn(room,'maxPlayers'),false);assert.equal(Object.hasOwn(gate,'maxPlayers'),false);}
 }
 await control(cap);
 const data={votePrivacy:1,hostUid:ids[0],phase:'lobby',roundIndex:-1,totalRounds:6,seconds:60,questions:Array.from({length:6},(_,i)=>({q:'測試題 '+i,a:['A','B','C','D'],talk:'分享'})),scores:{},streaks:{},usedDoubles:{},lastResult:null,deadline:null,createdAt:Date.now(),theme:'party',...(cap===20?{}:{maxPlayers:cap})};
 if(cap===30){
  await control(20);
  await assertFails(current.p3CreateRoom(L,host,code,data,player(ids[0])));
  assert.equal((await L.getDocFromServer(r.gate)).exists(),false);
  await control(30);
  await assertFails(current.p3CreateRoom(L,host,code,{...data,maxPlayers:50},player(ids[0])));
  assert.equal((await L.getDocFromServer(r.gate)).exists(),false);
  console.log('PASS server approval 20 denies 30; approval 30 denies 50');
 }
 await (cap===20?old:current).p3CreateRoom(L,host,code,data,player(ids[0]));expected.push(ids[0]);
 // Maintenance must deny new joins while seats remain, not merely when full.
 await join(old,1);expected.push(ids[1]);await verify();
 await control(cap,true);
 await Promise.all([join(old,1),join(published,0),join(current,1)]);await verify();
 for(const api of [old,published,current]){
  await assert.rejects(()=>join(api,2),e=>e?.code==='permission-denied');
  await verify();
 }
 const blockedCode=({20:'MNXAB2',30:'MNXAB3',50:'MNXAB4'})[cap];
 const blockedUid='mixed-blocked-host-'+cap,blockedDb=db(blockedUid);
 await assertFails(current.p3CreateRoom(L,blockedDb,blockedCode,{...data,hostUid:blockedUid},player(blockedUid)));
 assert.equal((await L.getDocFromServer(L.doc(blockedDb,'roomInvites',blockedCode))).exists(),false);
 await control(cap);
 // The denied identity can join after reopening, without a ghost seat.
 for(let i=2;i<20;i++){await join(i%2?published:current,i);expected.push(ids[i]);}
 console.log('PASS maintenance open-seat denial and recovery capacity='+cap);
 await verify();
 if(cap>20){
  await assert.rejects(()=>join(old,20),/已滿 20 人/);await verify();
  await join(published,20);expected.push(ids[20]);await verify();
  // Freeze new admission to an already-created large lobby without evicting members.
  await control(20);
  await Promise.all([join(old,1),join(published,20),join(current,0)]);await verify();
  await assert.rejects(()=>join(current,21),e=>e?.code==='permission-denied');await verify();
  await control(cap);
  for(let i=21;i<cap-1;i++){await join(i%2?published:current,i);expected.push(ids[i]);}
  const rival='mixed-rival-'+cap,rivalDb=db(rival);
  const race=await Promise.allSettled([join(current,cap-1),published.p3JoinRoom(L,rivalDb,code,player(rival))]);
  assert.equal(race.filter(x=>x.status==='fulfilled').length,1);
  assert.match(String(race.find(x=>x.status==='rejected').reason),new RegExp(cap+' 人'));
  expected.push(race[0].status==='fulfilled'?ids[cap-1]:rival);
 }
 await verify();
 // Existing member remains admitted during maintenance; a new member cannot join.
 await control(cap,true);
 await Promise.all([join(old,1),join(current,0)]);await verify();
 const stranger='mixed-stranger-'+cap;
 await assert.rejects(()=>current.p3JoinRoom(L,db(stranger),code,player(stranger)),new RegExp(cap+' 人'));
 // Start an existing full room under maintenance using a historical compatible host.
 const scores=Object.fromEntries(expected.map(uid=>[uid,0]));
 await (cap===20?old:published).p3StartRoom(L,host,code,ids[0],{phase:'voting',roundIndex:0,...roundTimePatch(L,data),scores,streaks:{},usedDoubles:{},lastResult:null});
 await verify('voting');
 await Promise.all([join(old,1),join(published,0),join(current,2)]);
 await assert.rejects(()=>current.p3JoinRoom(L,db(stranger),code,player(stranger)),/已經開始/);
 // Only isolated synthetic ballots, real immutable Rules and settlement.
 for(const i of [0,1,2]){
  const uid=ids[i],batch=L.writeBatch(dbs[i]);
  batch.set(L.doc(dbs[i],'rooms',code,'privateBallots',uid+'_0'),{uid,roundIndex:0,choice:0,guess:0,double:false,at:Date.now()});
  batch.set(L.doc(dbs[i],'rooms',code,'voteReceipts',uid+'_0'),{uid,roundIndex:0});
  await batch.commit();
 }
 await assertFails(L.setDoc(L.doc(dbs[1],'rooms',code,'privateBallots',ids[1]+'_0'),{uid:ids[1],roundIndex:0,choice:1,guess:1,double:false,at:Date.now()}));
 assert.equal(await closePrivateRound(L,host,r.room,0,ids[0],'manual'),true);
 const ballots=(await L.getDocsFromServer(L.query(L.collection(host,'rooms',code,'privateBallots'),L.where('roundIndex','==',0)))).docs.map(d=>d.data());
 assert.equal(ballots.length,3);
 assert.equal(await commitPrivateResult(L,host,r.room,0,ids[0],expected.map(uid=>({uid})),ballots),true);
 assert.equal(await commitPrivateResult(L,host,r.room,0,ids[0],expected.map(uid=>({uid})),ballots),false);
 await verify('reveal');
 const result=(await L.getDocFromServer(r.room)).data();
 assert.equal(result.lastResult.totalVotes,3);assert.equal(Object.keys(result.scores).length,cap);
 await L.updateDoc(r.room,{phase:'voting',roundIndex:1,...roundTimePatch(L,data),lastResult:null});
 await verify('voting');await join(old,1);await join(published,2);
 console.log('PASS mixed historical helpers capacity='+cap+'; original seat and capacity unchanged; one settlement');
}
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-moqi-party-p1',firestore:{host:'127.0.0.1',port:8081,rules:fs.readFileSync('firestore.rules','utf8')}});
 const directed=process.env.MOQI_R30_DIRECTED==='1';
 try{await run(env,20,'MJXAB2');await run(env,30,'MJXAB3');if(!directed)await run(env,50,'MJXAB4');}
 finally{await bounded('mixed compatibility cleanup',()=>env.cleanup());}
 console.log('PASS '+(directed?2:3)+' mixed historical capacity scenarios; isolated emulator cleanup complete');
}
main().then(()=>{process.exitCode=0;setImmediate(()=>process.exit(0));},e=>{console.error(e);process.exitCode=1;setImmediate(()=>process.exit(1));});
