'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('app.js','utf8');
const segment=src.split('// HOST_VOTE_SYNC_START')[1].split('// HOST_VOTE_SYNC_END')[0];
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
