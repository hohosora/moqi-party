'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('app.js','utf8');
const segment=src.split('// RECOVERY_HELPERS_START')[1].split('// RECOVERY_HELPERS_END')[0];
const {makeVoteDelivery,makeSnapshotRecovery}=new Function(segment+';return {makeVoteDelivery,makeSnapshotRecovery};')();
function clock(){let now=0,id=0;const tasks=new Map();return {now:()=>now,schedule:(fn,delay)=>{tasks.set(++id,{fn,at:now+delay});return id;},cancel:i=>tasks.delete(i),advance(ms){const end=now+ms;while(true){const a=[...tasks].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!a)break;tasks.delete(a[0]);now=a[1].at;a[1].fn();}now=end;},size:()=>tasks.size};}
const flush=()=>Promise.resolve();
const server={metadata:{fromCache:false,hasPendingWrites:false}};
const cache={metadata:{fromCache:true,hasPendingWrites:false}};
const optimistic={metadata:{fromCache:false,hasPendingWrites:true}};
test('lost/delayed ACK releases UI call, reports unknown, never resends; server confirms',async()=>{
 const t=clock(),reports=[];let resolve,writes=0;
 const v=makeVoteDelivery({...t,write:()=>{writes++;return new Promise(r=>resolve=r)},active:()=>true,report:x=>reports.push(x)});
 assert.equal(v.start(),undefined);v.start();t.advance(5000);
 assert.deepEqual(reports,['sending','unknown']);assert.equal(writes,1);v.confirm();resolve();await flush();
 assert.deepEqual(reports,['sending','unknown','sent']);assert.equal(t.size(),0);
});
test('old round and disposed sessions ignore delayed ACK or rejection',async()=>{
 const t=clock(),reports=[];let active=true,resolve,reject;
 const a=makeVoteDelivery({...t,write:()=>new Promise(r=>resolve=r),active:()=>active,report:x=>reports.push(x)});
 a.start();active=false;t.advance(6000);resolve();await flush();assert.deepEqual(reports,['sending']);
 active=true;const b=makeVoteDelivery({...t,write:()=>new Promise((_,r)=>reject=r),active:()=>active,report:x=>reports.push(x)});
 b.start();b.dispose();reject({code:'permission-denied'});await flush();assert.deepEqual(reports,['sending','sending']);
});
test('server ACK wins over later error and no ambiguous resend',async()=>{
 const t=clock(),reports=[];let reject;
 const a=makeVoteDelivery({...t,write:()=>new Promise((_,r)=>reject=r),active:()=>true,report:x=>reports.push(x)});
 a.start();a.confirm();reject({code:'permission-denied'});await flush();assert.deepEqual(reports,['sending','sent']);
 const b=makeVoteDelivery({...t,write:()=>Promise.reject({code:'permission-denied'}),active:()=>true,report:x=>reports.push(x)});
 b.start();await flush();assert.equal(reports.at(-1),'rejected');
});
function watches(){const t=clock(),attempts=[],accepted=[];let online=true;const r=makeSnapshotRecovery({...t,random:()=>0,isOnline:()=>online});const watch=(key)=>r.watch(key,(next,fail)=>{const a={key,next,fail,off:false};attempts.push(a);return ()=>{a.off=true};},s=>accepted.push([key,s]));return {t,r,watch,attempts,accepted,setOnline:v=>{online=v}};}
test('cache miss and optimistic snapshots are never accepted as server state',()=>{
 const x=watches();x.watch('room');const a=x.attempts[0];a.next(cache);a.next(optimistic);
 assert.equal(x.accepted.length,0);assert.equal(x.r.ready(['room']),false);
 a.next(server);assert.equal(x.accepted.length,1);assert.equal(x.r.ready(['room']),true);
 a.next(cache);assert.equal(x.accepted.length,1);assert.equal(x.r.ready(['room']),false);
});
test('terminal transient error retries at most 3 times, stale callbacks ignored',()=>{
 const x=watches();x.watch('room');for(const wait of [1000,2000,4000]){const a=x.attempts.at(-1);a.fail({code:'unavailable'});a.next(server);assert.equal(a.off,true);x.t.advance(wait);}
 const a=x.attempts.at(-1);a.fail({code:'unavailable'});x.t.advance(60000);x.r.resume();
 assert.equal(x.attempts.length,4);assert.equal(x.accepted.length,0);assert.deepEqual(x.r.state(),['blocked']);
});
test('permission failure does not retry; changing round invalidates old watch',()=>{
 const x=watches();x.watch('votes');const a=x.attempts[0];a.fail({code:'permission-denied'});x.t.advance(60000);x.r.resume();assert.equal(x.attempts.length,1);
 x.watch('votes');a.next(server);x.attempts[1].next(server);assert.equal(x.accepted.length,1);
 x.r.dispose();x.attempts[1].next(server);assert.equal(x.accepted.length,1);
});
test('offline pauses retry; resume schedules one retry, healthy foreground does not reconnect',()=>{
 const x=watches();x.watch('room');x.setOnline(false);x.attempts[0].fail({code:'unavailable'});x.t.advance(60000);assert.equal(x.attempts.length,1);
 x.setOnline(true);x.r.resume();x.r.resume();x.t.advance(1000);assert.equal(x.attempts.length,2);
 x.attempts[1].next(server);x.t.advance(60000);x.r.resume();assert.equal(x.attempts.length,2);assert.equal(x.r.ready(['room']),true);
});
test('stale cached foreground watch refreshes without duplicating listeners',()=>{
 const x=watches();x.watch('room');x.attempts[0].next(server);x.attempts[0].next(cache);x.t.advance(12000);x.r.resume();x.r.resume();x.t.advance(1000);
 assert.equal(x.attempts.length,2);assert.equal(x.attempts[0].off,true);x.attempts[0].next(server);assert.equal(x.accepted.length,1);
 x.attempts[1].next(server);assert.equal(x.accepted.length,2);
});
test('production wiring uses same vote ID, never awaits ACK in submitVote and gates settlement',()=>{
 const start=src.indexOf('async function submitVote(){'),end=src.indexOf('async function revealRound(',start);
 assert.ok(start>=0&&end>start);const submit=src.slice(start,end);
 assert.match(submit,/uid\+'_' \+round|uid\+'_'\+round/);
 assert.doesNotMatch(submit,/await L\.setDoc/);assert.match(submit,/delivery\.start\(\)/);assert.match(submit,/writeBatch/);assert.match(submit,/voteReceipts/);assert.match(submit,/batch\.commit\(\)/);
 assert.match(src,/visibilitychange',\(\)=>\{resumeOnline\(\)/);assert.match(src,/disposePendingVote\(\);state\.choice=null/);
 assert.match(src,/if\(!onlineReady\(true\)\)throw new Error/);
});

test('offline invalidates last known live status; healthy server event restores it',()=>{
 const x=watches();x.watch('room');x.attempts[0].next(server);assert.equal(x.r.ready(['room']),true);
 x.setOnline(false);x.r.offline();assert.equal(x.r.ready(['room']),false);
 x.setOnline(true);x.r.resume();assert.equal(x.r.ready(['room']),false);
 x.attempts[0].next(server);assert.equal(x.r.ready(['room']),true);x.t.advance(60000);x.r.resume();assert.equal(x.attempts.length,1);
});
test('a closed roster uses only verified session data and still requires a live room',()=>{
 const x=watches();x.watch('room');x.watch('players');
 const [room,players]=x.attempts;
 players.next(cache);assert.equal(x.r.seal('players'),false);
 players.next(server);room.next(server);assert.equal(x.r.seal('players'),true);
 assert.equal(players.off,true);
 const count=x.accepted.length;players.next(server);assert.equal(x.accepted.length,count);
 x.setOnline(false);x.r.offline();assert.equal(x.r.ready(['room','players']),false);
 x.setOnline(true);x.r.resume();assert.equal(x.r.ready(['room','players']),false);
 room.next(server);assert.equal(x.r.ready(['room','players']),true);
 x.watch('players');assert.equal(x.r.ready(['room','players']),false);
 x.attempts.at(-1).next(server);assert.equal(x.r.ready(['room','players']),true);
});

test('slow first server snapshots at 11, 13 and 20 seconds survive foreground polling',()=>{
 for(const delay of [11000,13000,20000]){
  for(const initialCache of [false,true]){
   const x=watches();x.watch('room');const a=x.attempts[0];
   if(initialCache)a.next(cache);
   x.t.schedule(()=>{if(!a.off)a.next(server)},delay);
   for(let i=0;i<90;i++){x.t.advance(1000);x.r.resume();}
   assert.equal(x.attempts.length,1);assert.equal(x.accepted.length,1);
   assert.equal(x.r.ready(['room']),true);
  }
 }
});
test('never-confirmed watch has bounded retries even with cache updates',()=>{
 const x=watches();x.watch('room');
 for(let i=0;i<140;i++){x.attempts.at(-1).next(cache);x.t.advance(1000);x.r.resume();}
 assert.equal(x.attempts.length,4);assert.equal(x.accepted.length,0);
 assert.deepEqual(x.r.state(),['blocked']);assert.equal(x.t.size(),0);
});
test('fresh connection after stale live watch receives a full first-snapshot window',()=>{
 const x=watches();x.watch('room');x.attempts[0].next(server);x.attempts[0].next(cache);
 x.t.advance(12000);x.r.resume();x.t.advance(1000);
 const a=x.attempts[1];a.next(cache);
 x.t.schedule(()=>{if(!a.off)a.next(server)},20000);
 for(let i=0;i<21;i++){x.t.advance(1000);x.r.resume();}
 assert.equal(x.attempts.length,2);assert.equal(x.accepted.length,2);assert.equal(x.r.ready(['room']),true);
});

function voteCheckFixture({readConfirmation,acceptBallot=()=>true,writeError='unavailable'}={}){
 const t=clock(),reports=[],updates=[];let writes=0,reads=0,active=true;
 const delivery=makeVoteDelivery({...t,active:()=>active,report:s=>reports.push(s),
  write:()=>{writes++;return Promise.reject({code:writeError});},
  readConfirmation:()=>{reads++;return readConfirmation();},acceptBallot,
  onCheck:()=>updates.push('check')});
 return {delivery,reports,updates,writes:()=>writes,reads:()=>reads,deactivate:()=>{active=false;}};
}
const ownProof=()=>({...server,exists:()=>true,data:()=>({uid:'self',roundIndex:0,choice:0,guess:1})});
test('explicit own-ballot proof resolves unknown delivery without another write',async()=>{
 let ballot;const x=voteCheckFixture({readConfirmation:async()=>ownProof(),acceptBallot:v=>{ballot=v;return true;}});
 x.delivery.start();await flush();
 assert.equal(x.delivery.checkState().available,true);await x.delivery.check();
 assert.deepEqual(x.reports,['sending','unknown','sent']);assert.equal(x.writes(),1);assert.equal(x.reads(),1);assert.equal(ballot.uid,'self');
 await x.delivery.check();assert.equal(x.reads(),1);
});
test('server absence never unlocks or resends; explicit checks bounded per delivery',async()=>{
 const x=voteCheckFixture({readConfirmation:async()=>({...server,exists:()=>false})});
 x.delivery.start();await flush();for(let i=0;i<5;i++)await x.delivery.check();
 assert.deepEqual(x.reports,['sending','unknown']);assert.equal(x.writes(),1);assert.equal(x.reads(),3);
 assert.equal(x.delivery.checkState().available,false);assert.equal(x.delivery.checkState().result,'absent');
});
test('cached pending or wrong own ballot cannot confirm delivery',async()=>{
 for(const s of [cache,optimistic,server]){
  const x=voteCheckFixture({readConfirmation:async()=>({...s,exists:()=>true,data:()=>({uid:'other'})}),acceptBallot:()=>false});
  x.delivery.start();await flush();await x.delivery.check();
  assert.deepEqual(x.reports,['sending','unknown']);assert.equal(x.delivery.checkState().result,'unverified');assert.equal(x.writes(),1);
 }
});
test('explicit vote check is single-flight and ignores old round response',async()=>{
 let resolve;const x=voteCheckFixture({readConfirmation:()=>new Promise(r=>resolve=r)});
 x.delivery.start();await flush();const first=x.delivery.check();await x.delivery.check();
 assert.equal(x.reads(),1);assert.equal(x.delivery.checkState().pending,true);
 x.deactivate();resolve(ownProof());await first;
 assert.deepEqual(x.reports,['sending','unknown']);assert.equal(x.writes(),1);
});
test('own-ballot read permission denial blocks further checks without resending',async()=>{
 const x=voteCheckFixture({readConfirmation:async()=>{throw {code:'permission-denied'};}});
 x.delivery.start();await flush();await x.delivery.check();await x.delivery.check();
 assert.equal(x.reads(),1);assert.equal(x.delivery.checkState().result,'denied');assert.equal(x.delivery.checkState().available,false);assert.equal(x.writes(),1);
});
test('late ACK wins over concurrent explicit vote check absence',async()=>{
 let resolve;const x=voteCheckFixture({readConfirmation:()=>new Promise(r=>resolve=r)});
 x.delivery.start();await flush();const first=x.delivery.check();x.delivery.confirm();
 resolve({...server,exists:()=>false});await first;
 assert.deepEqual(x.reports,['sending','unknown','sent']);assert.equal(x.writes(),1);assert.equal(x.delivery.checkState().available,false);
});
test('lost ACK timeout allows one explicit read but never automatically resends',async()=>{
 const t=clock(),reports=[];let writes=0,reads=0;
 const v=makeVoteDelivery({...t,active:()=>true,report:s=>reports.push(s),write:()=>{writes++;return new Promise(()=>{});},
 readConfirmation:async()=>{reads++;return ownProof();},acceptBallot:()=>true});
 v.start();t.advance(5000);assert.equal(v.checkState().available,true);assert.equal(reads,0);
 await v.check();assert.deepEqual(reports,['sending','unknown','sent']);assert.equal(writes,1);assert.equal(reads,1);
});
test('explicit check action is wired outside global busy lock and only reads the fixed own document',()=>{
 assert.match(src,/data-action="check-vote"/);
 assert.match(src,/if\(action==='check-vote'\).*void state\.pendingVote\?\.check\(\);return;/);
 assert.match(src,/readConfirmation:canReadOwn\?\(\)=>L\.getDocFromServer\(ref\):undefined/);
 assert.match(src,/if\(state\.room\.protocol===3&&wasSubmitted&&!snap\.exists\(\)\)return;/);
});

const settlementSrc=src.split('// PRIVATE_SETTLEMENT_HELPERS_START')[1].split('// PRIVATE_SETTLEMENT_HELPERS_END')[0];
const settlementAPI=()=>new Function('evaluateRound',settlementSrc+';return {boundPrivateSettlement,privateSettlementSteps};')((room,players,votes)=>({phase:'reveal',scores:{p1:(room.scores?.p1||0)+100}}));
function settlementFixture({hang,proofPhase,proofMeta=server.metadata}={}){
 const t=clock(),calls={close:0,read:0,commit:0,proof:0,score:0},late={};let active=true,room={hostUid:'p1',roundIndex:0,votePrivacy:1,phase:'voting',scores:{p1:0}},reason='timeout';
 const snap=()=>({metadata:server.metadata,exists:()=>true,data:()=>({...room})});
 const wait=(key)=>new Promise((resolve,reject)=>{late[key]={resolve,reject};});
 const L={getDocFromServer:async()=>{calls.proof++;return {metadata:proofMeta,exists:()=>true,data:()=>({...room,...(proofPhase?{phase:proofPhase}:{})})};},
 runTransaction:async(_,fn)=>{
  const phase=room.phase,kind=phase==='voting'?'close':'commit';
  // A no-op close transaction while already settling is distinguished by its patch.
  const patches=[];const result=await fn({get:async()=>snap(),update:(_,patch)=>patches.push(patch)});
  if(!patches.length)return result;
  const k=patches[0].phase==='settling'?'close':'commit';calls[k]++;
  if(hang===k&&calls[k]===1){await wait(k);}
  // Model Firestore compare-and-set at the transaction commit boundary.
  if(room.phase!==phase||room.roundIndex!==0)return false;
  Object.assign(room,patches[0]);if(k==='commit')calls.score++;
  return result;
 }};
 const readVotes=async()=>{calls.read++;if(hang==='read'&&calls.read===1)await wait('read');return {...server,docs:[{data:()=>({uid:'p1',roundIndex:0})}]};};
 const api=settlementAPI();
 const run=recover=>api.boundPrivateSettlement(current=>api.privateSettlementSteps({L,db:{},ref:'room',round:0,hostUid:'p1',reason,recover,readVotes,players:[{uid:'p1'}],current,stillPlaying:()=>active&&['voting','settling'].includes(room.phase),onVotes:()=>{}}),{active:()=>active,...t,timeout:20000});
 return {t,calls,late,run,getRoom:()=>room,setRoom:patch=>Object.assign(room,patch),deactivate:()=>{active=false;}};
}
async function drain(){for(let i=0;i<30;i++)await Promise.resolve();}
test('normal private settlement completes without proof read and applies one score',async()=>{
 const x=settlementFixture();assert.equal((await x.run(false)).status,'complete');
 assert.deepEqual(x.calls,{close:1,read:1,commit:1,proof:0,score:1});assert.equal(x.t.size(),0);
});
test('hung close expires, late close cannot continue to read, explicit recovery reuses phase and reason',async()=>{
 const x=settlementFixture({hang:'close'});const old=x.run(false);await drain();
 assert.equal(x.calls.close,1);x.t.advance(20000);assert.equal((await old).status,'uncertain');
 x.late.close.resolve();await drain();assert.equal(x.calls.read,0);
 assert.equal(x.getRoom().phase,'settling');assert.equal((await x.run(true)).status,'complete');
 assert.equal(x.calls.proof,1);assert.equal(x.calls.close,1);assert.equal(x.calls.score,1);assert.equal(x.getRoom().settlingReason,'timeout');
});
test('hung ballot read expires; late read never launches result commit',async()=>{
 const x=settlementFixture({hang:'read'});const old=x.run(false);await drain();assert.equal(x.calls.read,1);
 x.t.advance(20000);assert.equal((await old).status,'uncertain');
 x.late.read.resolve();await drain();assert.equal(x.calls.commit,0);
 assert.equal((await x.run(true)).status,'complete');assert.equal(x.calls.score,1);assert.equal(x.calls.proof,1);
});
test('hung result transaction can race explicit recovery but phase guard applies score once',async()=>{
 const x=settlementFixture({hang:'commit'});const old=x.run(false);await drain();assert.equal(x.calls.commit,1);
 x.t.advance(20000);assert.equal((await old).status,'uncertain');
 assert.equal((await x.run(true)).status,'complete');x.late.commit.resolve();await drain();
 assert.equal(x.calls.commit,2);assert.equal(x.calls.score,1);assert.equal(x.getRoom().scores.p1,100);
});
test('confirmed reveal after a lost ACK requires no new write or ballot read',async()=>{
 const x=settlementFixture({hang:'commit'});const old=x.run(false);await drain();x.t.advance(20000);await old;
 x.late.commit.resolve();await drain();assert.equal(x.calls.score,1);
 assert.equal((await x.run(true)).status,'awaiting');assert.equal(x.calls.close,1);assert.equal(x.calls.commit,1);assert.equal(x.calls.read,1);assert.equal(x.calls.proof,1);
});
test('cache/pending proof refuses recovery writes; wrong round/host cannot be used',async()=>{
 for(const proofMeta of [cache.metadata,optimistic.metadata]){
  const x=settlementFixture({proofMeta});assert.equal((await x.run(true)).status,'uncertain');assert.equal(x.calls.close,0);
 }
 const x=settlementFixture();x.setRoom({roundIndex:1});assert.equal((await x.run(true)).status,'awaiting');assert.equal(x.calls.close,0);
 const y=settlementFixture();y.setRoom({hostUid:'other'});assert.equal((await y.run(true)).status,'denied');assert.equal(y.calls.close,0);
});
test('old session and late rejection after local deadline cannot start another stage',async()=>{
 const x=settlementFixture({hang:'read'});const old=x.run(false);await drain();x.deactivate();x.t.advance(20000);
 assert.equal((await old).status,'uncertain');x.late.read.reject({code:'unavailable'});await drain();assert.equal(x.calls.commit,0);
});
test('private manual recovery bypasses global busy, preserves reason and suppresses auto replay',()=>{
 assert.match(src,/if\(action==='reveal'&&state.mode==='online'&&state.room\?\.votePrivacy===1\)/);
 assert.match(src,/void revealRound\(\)\.catch/);
 assert.match(src,/reason=state\.settlementRecovery\.reason/);
 assert.match(src,/state\.autoRevealing\|\|state\.settlementRecovery\|\|!onlineReady/);
 assert.match(src,/state\.settlementRecoveryAttempts>=2/);
});

test('tab-local marker stores only round and room creation time, isolates room and UID, and tolerates storage errors',()=>{
 const {makeVoteAttemptMarker}=new Function(segment+';return {makeVoteAttemptMarker};')();
 const map=new Map(),storage={setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)??null,removeItem:k=>map.delete(k)};
 const old=makeVoteAttemptMarker(storage,'ABC234','self',0,100);
 assert.equal(old.pending(),false);old.mark();assert.equal(old.pending(),true);
 assert.deepEqual([...map.values()],['100:0']);
 assert.equal(makeVoteAttemptMarker(storage,'ABC234','self',1,100).pending(),false);
 assert.equal(makeVoteAttemptMarker(storage,'ABC234','self',0,101).pending(),false);
 assert.equal(makeVoteAttemptMarker(storage,'ABC234','other',0,100).pending(),false);
 assert.equal(makeVoteAttemptMarker(storage,'XYZ234','self',0,100).pending(),false);
 const next=makeVoteAttemptMarker(storage,'ABC234','self',1,100);next.mark();old.retire();assert.equal(next.pending(),true);next.retire();assert.equal(next.pending(),false);
 const broken=makeVoteAttemptMarker({getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}},'ABC234','self',0,100);
 assert.equal(broken.mark(),false);assert.equal(broken.pending(),false);broken.retire();
 assert.equal(makeVoteAttemptMarker(undefined,'ABC234','self',0,100).mark(),false);
});
test('restored unknown delivery cannot send even if start called; absence stays unknown then late proof confirms',async()=>{
 const t=clock(),reports=[];let writes=0,reads=0;
 const v=makeVoteDelivery({...t,active:()=>true,report:s=>reports.push(s),write:()=>{writes++;},readConfirmation:async()=>{reads++;return reads===1?{...server,exists:()=>false}:ownProof();},acceptBallot:()=>true});
 v.restoreUnknown();v.start();v.restoreUnknown();
 await v.check();assert.deepEqual(reports,['unknown']);assert.equal(writes,0);
 await v.check();assert.deepEqual(reports,['unknown','sent']);assert.equal(writes,0);
});
test('reload marker precedes dispatch and restoration is wired before own-ballot subscription',()=>{
 assert.match(src,/if\(canReadOwn\)privateVoteMarker\(code,uid,round\)\.mark\(\);\s*delivery\.start\(\)/);
 assert.match(src,/restorePrivateVoteAttempt\(code,state\.room\.roundIndex\);subscribeVotes/);
 assert.match(src,/state\.pendingVote=delivery;delivery\.restoreUnknown\(\)/);
 assert.match(src,/recoveredWithoutAnswers/);
});
