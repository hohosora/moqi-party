'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{test}=require('node:test');
const src=fs.readFileSync('app.js','utf8').split('// P3_ADMISSION_HELPERS_START')[1].split('// P3_ADMISSION_HELPERS_END')[0];
const join=new Function(src+';return p3JoinRoom;')();
const snap=data=>({exists:()=>data!==null,data:()=>data});
function mock(latest,existing=false){
 let calls=0,reads=0,write;
 const denial=Object.assign(new Error('denied'),{code:'permission-denied'});
 const initial={phase:'lobby',count:1,seats:{'1':true}};
 const L={doc:(_db,...p)=>p.join('/'),
 runTransaction:async(_db,fn)=>{
  calls++;const g=calls===1?initial:latest;
  await fn({get:async ref=>ref.includes('/players/')?snap(null):snap(g),update:(_r,v)=>{write=v},set:()=>{}});
  if(calls===1)throw denial;
 },
 getDocFromServer:async ref=>{reads++;return ref.includes('/players/')?snap(existing?{}:null):ref.startsWith('roomInvites/')?snap(latest):snap({phase:'lobby'});}
 };
 return {L,denial,calls:()=>calls,reads:()=>reads,write:()=>write};
}
const player={uid:'test',name:'test',emoji:'x',joinedAt:1};
test('retry only when fresh occupancy advanced',async()=>{
 const m=mock({phase:'lobby',count:2,seats:{'1':true,'2':true}});
 await join(m.L,{},'ABCDEF',player);assert.equal(m.calls(),2);assert.equal(m.write().count,3);assert.equal(m.write().seats['3'],true);
});
test('unchanged occupancy preserves permission denial without retry',async()=>{
 const m=mock({phase:'lobby',count:1,seats:{'1':true}});
 await assert.rejects(join(m.L,{},'ABCDEF',player),e=>e===m.denial);assert.equal(m.calls(),1);
});
test('full room after contention does not retry',async()=>{
 const m=mock({phase:'lobby',count:20,seats:{}});
 await assert.rejects(join(m.L,{},'ABCDEF',player),/20 人/);assert.equal(m.calls(),1);
});
test('started room after contention does not retry',async()=>{
 const m=mock({phase:'voting',count:2,seats:{}});
 await assert.rejects(join(m.L,{},'ABCDEF',player),/已經開始/);assert.equal(m.calls(),1);
});
test('same uid already committed remains idempotent',async()=>{
 const m=mock({phase:'lobby',count:2,seats:{}},true);
 await join(m.L,{},'ABCDEF',player);assert.equal(m.calls(),1);
});

test('large-room fallback uses one atomic batch after proven collision',async()=>{
 const gate={phase:'lobby',maxPlayers:50,count:2,seats:{'1':true,'2':true}};
 const m=mock(gate),writes=[],trace=[];
 m.L.writeBatch=()=>({update:(ref,v)=>writes.push([ref,v]),set:(ref,v)=>writes.push([ref,v]),commit:async()=>{}});
 await join(m.L,{},'ABCDEF',player,k=>trace.push(k));
 assert.equal(m.calls(),1);assert.equal(writes.length,2);assert.equal(writes[0][1].count,3);assert.equal(writes[1][1].seat,'3');
 assert.deepEqual(trace,['transaction-attempt','transaction-collision','batch-attempt','batch-committed']);
});
test('large-room unchanged batch denial remains final',async()=>{
 const gate={phase:'lobby',maxPlayers:50,count:2,seats:{'1':true,'2':true}};
 const m=mock(gate);let batches=0;
 m.L.writeBatch=()=>({update:()=>{},set:()=>{},commit:async()=>{batches++;throw m.denial;}});
 await assert.rejects(join(m.L,{},'ABCDEF',player),e=>e===m.denial);
 assert.equal(batches,1);
});

test('adaptive spread window stays bounded and shrinks as seats fill',()=>{
 const window=new Function(src+';return p3JoinWindow;')();
 assert.equal(window(50,1),5880);assert.equal(window(50,49),500);assert.equal(window(30,1),3480);assert.equal(window(50,0),6000);
});

function admissionFault({writeError=null,selfExists=false,roomErrors=[],selfErrors=[],fallback=false,selfMeta={fromCache:false,hasPendingWrites:false}}={}){
 const counts={tx:0,batch:0,writes:0,room:0,self:0},trace=[];
 const gate={phase:'lobby',count:2,seats:{'1':true,'2':true},...(fallback?{maxPlayers:50}:{})};
 const first={...gate,count:1,seats:{'1':true}};
 const denial={code:'permission-denied'},room=snap({phase:'lobby'});
 const L={doc:(_db,...p)=>p.join('/'),
 runTransaction:async(_db,fn)=>{
  counts.tx++;
  await fn({get:async ref=>ref.includes('/players/')?snap(null):snap(first),update:()=>{},set:()=>{counts.writes++;}});
  if(fallback)throw denial;
  if(writeError)throw {code:writeError};
 },
 writeBatch:()=>({update:()=>{},set:()=>{counts.writes++;},commit:async()=>{
  counts.batch++;if(writeError)throw {code:writeError};
 }}),
 getDocFromServer:async ref=>{
  if(ref.includes('/players/')){
   counts.self++;
   if(selfErrors.length)throw {code:selfErrors.shift()};
   return {...snap(selfExists&&(!fallback||counts.batch>0)?{uid:'test',seat:'3'}:null),metadata:selfMeta};
  }
  if(ref.startsWith('roomInvites/'))return snap(gate);
  counts.room++;if(roomErrors.length)throw {code:roomErrors.shift()};return room;
 }};
 return {L,counts,trace,run:()=>join(L,{},'ABCDEF',player,k=>trace.push(k)),room};
}
test('committed transaction retries room read only, never rewrites a seat',async()=>{
 const m=admissionFault({roomErrors:['unavailable','deadline-exceeded']});
 assert.equal(await m.run(),m.room);assert.equal(m.counts.tx,1);assert.equal(m.counts.writes,1);assert.equal(m.counts.room,3);assert.equal(m.counts.self,0);
});
test('confirmed seat with exhausted transient room reads gives original-room recovery hint',async()=>{
 const m=admissionFault({roomErrors:['unavailable','unavailable','unavailable']});
 await assert.rejects(m.run(),/席位已確認.*原房號/);assert.equal(m.counts.room,3);assert.equal(m.counts.tx,1);
});
test('confirmed room read permission denial stops immediately',async()=>{
 const m=admissionFault({roomErrors:['permission-denied']});
 await assert.rejects(m.run(),e=>e.code==='permission-denied');assert.equal(m.counts.room,1);assert.equal(m.counts.tx,1);
});
test('unknown transaction ACK with server-confirmed own seat loads room without write retry',async()=>{
 const m=admissionFault({writeError:'unavailable',selfExists:true,selfErrors:['unavailable'],roomErrors:['aborted']});
 assert.equal(await m.run(),m.room);assert.equal(m.counts.tx,1);assert.equal(m.counts.writes,1);assert.equal(m.counts.self,2);assert.equal(m.counts.room,2);
 assert.ok(m.trace.includes('unknown-self-confirmed'));
});
test('unknown transaction ACK with absent own seat never resubmits',async()=>{
 const m=admissionFault({writeError:'aborted'});
 await assert.rejects(m.run(),/入房結果尚未確認/);assert.equal(m.counts.tx,1);assert.equal(m.counts.writes,1);assert.equal(m.counts.self,1);assert.equal(m.counts.room,0);
});
test('unknown transaction ACK with exhausted own-seat reads never resubmits',async()=>{
 const m=admissionFault({writeError:'deadline-exceeded',selfErrors:['unavailable','unavailable','unavailable']});
 await assert.rejects(m.run(),/入房結果尚未確認/);assert.equal(m.counts.tx,1);assert.equal(m.counts.self,3);assert.equal(m.counts.room,0);
});
test('unknown ACK with own-seat permission denial does not read room or retry write',async()=>{
 const m=admissionFault({writeError:'unavailable',selfErrors:['permission-denied']});
 await assert.rejects(m.run(),e=>e.code==='permission-denied');assert.equal(m.counts.tx,1);assert.equal(m.counts.self,1);assert.equal(m.counts.room,0);
});
test('committed large-room batch retries room read without another batch',async()=>{
 const m=admissionFault({fallback:true,roomErrors:['unavailable']});
 assert.equal(await m.run(),m.room);assert.equal(m.counts.tx,1);assert.equal(m.counts.batch,1);assert.equal(m.counts.room,2);
});
test('unknown large-room batch ACK with confirmed self loads room without another batch',async()=>{
 const m=admissionFault({fallback:true,writeError:'unavailable',selfExists:true});
 assert.equal(await m.run(),m.room);assert.equal(m.counts.tx,1);assert.equal(m.counts.batch,1);assert.equal(m.counts.room,1);
});
test('unknown large-room batch ACK without self never sends another batch',async()=>{
 const m=admissionFault({fallback:true,writeError:'unavailable'});
 await assert.rejects(m.run(),/入房結果尚未確認/);assert.equal(m.counts.tx,1);assert.equal(m.counts.batch,1);assert.equal(m.counts.room,0);
});
test('unknown ACK with cached or pending own-seat overlay does not confirm or resend',async()=>{
 for(const selfMeta of [{fromCache:true,hasPendingWrites:false},{fromCache:false,hasPendingWrites:true},{}]){
  const m=admissionFault({writeError:'unavailable',selfExists:true,selfMeta});
  await assert.rejects(m.run(),/入房結果尚未確認/);assert.equal(m.counts.tx,1);assert.equal(m.counts.room,0);
 }
});

const extra=new Function(src+';return {p3BoundJoin,p3RecoverSeat,p3JoinRoom};')();
function localClock(){let timer=null;return {schedule:fn=>{timer=fn;return 1;},cancel:()=>{timer=null;},expire:()=>timer?.()};}
async function drainAdmission(){for(let i=0;i<25;i++)await Promise.resolve();}
test('local deadline returns uncertain; late promise cannot publish its result',async()=>{
 const t=localClock();let release,continued=false;
 const p=extra.p3BoundJoin(async current=>{await new Promise(r=>release=r);continued=current();return 'late';},t);
 await drainAdmission();t.expire();assert.deepEqual(await p,{status:'uncertain'});
 release();await drainAdmission();assert.equal(continued,false);
});
test('transaction held before gate read cannot write after deadline',async()=>{
 const t=localClock();let release,writes=0,rooms=0;
 const L={doc:(_,...p)=>p.join('/'),runTransaction:async(_,fn)=>fn({get:async ref=>ref.includes('/players/')?snap(null):new Promise(r=>release=r),update:()=>writes++,set:()=>writes++}),getDocFromServer:async()=>{rooms++;return snap({});}};
 const p=extra.p3BoundJoin(current=>join(L,{},'ABCDEF',player,undefined,null,current),t);
 await drainAdmission();t.expire();assert.deepEqual(await p,{status:'uncertain'});
 release(snap({phase:'lobby',count:1,seats:{'1':true}}));await drainAdmission();assert.equal(writes,0);assert.equal(rooms,0);
});
test('transaction ACK held after writes cannot start a delayed room read or fallback',async()=>{
 const t=localClock();let release,writes=0,rooms=0;
 const L={doc:(_,...p)=>p.join('/'),runTransaction:async(_,fn)=>{await fn({get:async ref=>ref.includes('/players/')?snap(null):snap({phase:'lobby',count:1,seats:{'1':true}}),update:()=>writes++,set:()=>writes++});return new Promise(r=>release=r);},getDocFromServer:async()=>{rooms++;return snap({});}};
 const p=extra.p3BoundJoin(current=>join(L,{},'ABCDEF',player,undefined,null,current),t);
 await drainAdmission();assert.equal(writes,2);t.expire();assert.deepEqual(await p,{status:'uncertain'});
 release();await drainAdmission();assert.equal(writes,2);assert.equal(rooms,0);
});
test('late batch ACK cannot load room after deadline',async()=>{
 const t=localClock();let release,batches=0,rooms=0;
 const m=admissionFault({fallback:true});
 m.L.writeBatch=()=>({update:()=>{},set:()=>{},commit:()=>{batches++;return new Promise(r=>release=r);}});
 const oldRead=m.L.getDocFromServer;m.L.getDocFromServer=async ref=>{if(!ref.includes('/players/')&&!ref.startsWith('roomInvites/'))rooms++;return oldRead(ref);};
 const p=extra.p3BoundJoin(current=>join(m.L,{},'ABCDEF',player,undefined,null,current),t);
 // Use immediate injected backoff in harness; native runner permits actual randomized delay.
 for(let i=0;!release&&i<70;i++)await new Promise(r=>setTimeout(r,100));
 assert.equal(batches,1);t.expire();assert.deepEqual(await p,{status:'uncertain'});
 release();await drainAdmission();assert.equal(batches,1);assert.equal(rooms,0);
});
test('read-only recovery requires own server seat and confirmed V3 room',async()=>{
 const meta={fromCache:false,hasPendingWrites:false};let reads=[];
 const L={doc:(_,...p)=>p.join('/'),getDocFromServer:async ref=>{reads.push(ref);return {...snap(ref.includes('/players/')?{uid:'test',seat:'2'}:{protocol:3,phase:'voting'}),metadata:meta};}};
 const recovered=await extra.p3RecoverSeat(L,{},'ABCDEF','test');
 assert.equal(recovered.data().phase,'voting');assert.deepEqual(reads,['rooms/ABCDEF/players/test','rooms/ABCDEF']);
 for(const self of [null,{uid:'other',seat:'2'}]){
  reads=[];L.getDocFromServer=async ref=>{reads.push(ref);return {...snap(self),metadata:meta};};
  assert.equal(await extra.p3RecoverSeat(L,{},'ABCDEF','test'),null);assert.equal(reads.length,1);
 }
});
test('cached or pending own-seat proof cannot trigger room read',async()=>{
 for(const metadata of [{fromCache:true,hasPendingWrites:false},{fromCache:false,hasPendingWrites:true},{}]){
  let reads=0;const L={doc:(_,...p)=>p.join('/'),getDocFromServer:async()=>{reads++;return {...snap({uid:'test'}),metadata};}};
  assert.equal(await extra.p3RecoverSeat(L,{},'ABCDEF','test'),null);assert.equal(reads,1);
 }
});

test('join recovery repeats the uncertain marker and authentication does not replace active game UID',async()=>{
 const full=fs.readFileSync('app.js','utf8');
 const begin=full.indexOf('  const uncertainJoinKeys=new Set();'),end=full.indexOf('  // RECOVERY_HELPERS_START',begin);
 const segment=full.slice(begin,end);
 const state={uid:'demo-me',firebase:{auth:{currentUser:{uid:'test'}},db:{},dbLib:{}}};
 let recoveries=0;
 const api=new Function('state','getFirebase','p3JoinCurrent','p3RecoverSeat',segment+';return {readJoinCandidate,uncertainJoinKeys};')(state,async()=>state.firebase,()=>{},async()=>{recoveries++;return null;});
 api.uncertainJoinKeys.add('ABCDEF_test');const attempt={key:null,mayHaveWritten:false};
 await assert.rejects(api.readJoinCandidate('guest','ABCDEF',()=>true,attempt),/本人席位尚未/);
 assert.equal(attempt.mayHaveWritten,true);assert.equal(state.uid,'demo-me');assert.equal(recoveries,1);
 const auth=full.slice(full.indexOf('  async function getFirebase('),full.indexOf('  // FIREBASE_PREPARE_END'));
 const get=new Function('state',auth+';return getFirebase;')(state);
 assert.equal(await get(),state.firebase);assert.equal(state.uid,'demo-me');
});
