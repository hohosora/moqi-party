'use strict';
// These tests run only against the local Firebase Emulator. They NEVER reach production.
// Run after npm install: npm run test:rules
const fs = require('node:fs');
const {initializeTestEnvironment, assertSucceeds, assertFails} = require('@firebase/rules-unit-testing');
const L=require('firebase/firestore');
const {doc,collection,setDoc,updateDoc,getDoc,getDocs,query,where,deleteDoc}=L;
const assert=require('node:assert/strict');
const source=fs.readFileSync('app.js','utf8');
const helpers=source.split('// P3_ADMISSION_HELPERS_START')[1].split('// P3_ADMISSION_HELPERS_END')[0];
const {p3Refs,p3CreateRoom,p3JoinRoom,p3StartRoom,P3_ADMISSION_READS_ENABLED,P3_ADMISSION_CREATE_ENABLED}=new Function(helpers+';return {p3Refs,p3CreateRoom,p3JoinRoom,p3StartRoom,P3_ADMISSION_READS_ENABLED,P3_ADMISSION_CREATE_ENABLED};')();
assert.equal(P3_ADMISSION_READS_ENABLED,true);
assert.equal(P3_ADMISSION_CREATE_ENABLED,true);

async function main(){
  const env=await initializeTestEnvironment({
    projectId:'demo-moqi-party-p1',
    firestore:{host:'127.0.0.1',port:8081,rules:fs.readFileSync('firestore.rules','utf8')}
  });
  let checks=0;
  const allow=async(p,label)=>{await assertSucceeds(p);checks++;console.log('ALLOW '+label)};
  const deny=async(p,label)=>{await assertFails(p);checks++;console.log('DENY  '+label)};
  const allowAndRead=async(p,label)=>{const result=await assertSucceeds(p);checks++;console.log('ALLOW '+label);return result;};
  try{
    const host=env.authenticatedContext('hostA').firestore();
    const guest=env.authenticatedContext('guestB').firestore();
    const nobody=env.unauthenticatedContext().firestore();
    const path='rooms/ABCDEF';
    const ref=doc(host,path);
    const questions=Array.from({length:6},(_,i)=>({
      q:'如果今天能送自己一份小禮物 '+(i+1)+'？',
      a:['一杯茶','一片蛋糕','散步一下','一本小說'],
      talk:'邀請一位朋友自願分享理由。'
    }));
    const room=()=>({
      hostUid:'hostA',phase:'lobby',roundIndex:-1,totalRounds:6,seconds:30,
      questions,scores:{},streaks:{},usedDoubles:{},lastResult:null,deadline:null,
      createdAt:Date.now(),heroImage:'',theme:'party',minimalHue:20,quickMode:true,quickScene:'general'
    });
    const rollout='rolloutControls/p3Admission';
    await deny(setDoc(doc(host,'rooms/ZJKLMN'),room()),'Missing control blocks all creation');
    await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),rollout),{createEnabled:false,legacyEnabled:true,maintenance:false}));
    await deny(getDoc(doc(nobody,path)),'Anonymous cannot read room');
    await deny(setDoc(doc(nobody,'rooms/BCDEFG'),room()),'Anonymous cannot create room');
    await allow(setDoc(ref,room()),'Host creates valid quick-mode room');
    for(const [roomCode,seconds] of [['ZABCDE',15],['ZBCDEF',45],['ZCDEFG',60]]){
      await allow(setDoc(doc(host,'rooms/'+roomCode),{...room(),seconds}),'Compatible room duration '+seconds);
      assert.equal((await getDoc(doc(host,'rooms/'+roomCode))).data().seconds,seconds);checks++;
    }
    for(const [roomCode,seconds] of [['ZDEFGH',20],['ZEFGHJ',61],['ZFGHJK',0],['ZGHJKL','60']]){
      await deny(setDoc(doc(host,'rooms/'+roomCode),{...room(),seconds}),'Invalid room duration '+String(seconds));
    }
    await allow(getDoc(doc(guest,path)),'Signed-in guest may look up invited room');
    await deny(getDocs(collection(host,'rooms')),'Room codes cannot be enumerated');
    // Explicitly cover every supported custom-host round count, not only quick start.
    for(const num of [8,10,12]){
      const roomCode={8:'BCDEFG',10:'CDEFGH',12:'DEFGHJ'}[num];
      const completeQuestions=Array.from({length:num},(_,i)=>({...questions[0],q:'新題 '+num+'-'+i}));
      await allow(setDoc(doc(host,'rooms/'+roomCode),{...room(),totalRounds:num,questions:completeQuestions}),'Valid '+num+'-question custom room');
    }
    await deny(setDoc(doc(host,'rooms/GHJKLN'),{...room(),unused:'injected'}),'Unknown room fields blocked');
    await deny(setDoc(doc(host,'rooms/HJKLMN'),{...room(),theme:'unknown'}),'Unknown style blocked');
    await deny(setDoc(doc(host,'rooms/JKLMNP'),{...room(),quickScene:'missing-scene'}),'Unknown quick scene blocked');
    await deny(setDoc(doc(host,'rooms/KMNPQR'),{...room(),questions:questions.slice(0,5)}),'Incorrect question count blocked');
    await deny(setDoc(doc(host,'rooms/MNPQRS'),{...room(),questions:questions.map((q,i)=>i? q:{...q,q:'A'.repeat(121)})}),'Oversized question blocked');
    await deny(setDoc(doc(host,'rooms/NPQRST'),{...room(),hostUid:'guestB'}),'Cannot claim another host ID');
    await allow(updateDoc(ref,{theme:'panel',minimalHue:50}),'Host may change theme and hue');
    await deny(updateDoc(doc(guest,path),{theme:'minimal'}),'Guest cannot change host theme');
    await deny(updateDoc(ref,{createdAt:1}),'Host cannot rewrite creation time');
    await deny(updateDoc(ref,{questions:[...questions].reverse()}),'Host cannot rewrite locked questions');
    await deny(updateDoc(ref,{scores:{hostA:999}}),'Host cannot arbitrarily edit scores in lobby');
    await deny(updateDoc(ref,{phase:'finished'}),'Cannot skip directly to finished');
    const self={uid:'hostA',name:'主辦人',emoji:'😎',joinedAt:Date.now()};
    await allow(setDoc(doc(host,path+'/players/hostA'),self),'Host adds own player document');
    await allow(setDoc(doc(guest,path+'/players/guestB'),{uid:'guestB',name:'小芳',emoji:'🐼',joinedAt:Date.now()}),'Guest joins lobby');
    await deny(setDoc(doc(guest,path+'/players/guestC'),{uid:'guestC',name:'冒名',emoji:'😎',joinedAt:Date.now()}),'Guest cannot forge identity');
    await deny(setDoc(doc(env.authenticatedContext('hostC').firestore(),path+'/players/hostC'),{uid:'hostC',name:'X'.repeat(30),emoji:'😎',joinedAt:Date.now()}),'Overlong nickname blocked');
    await deny(setDoc(doc(env.authenticatedContext('hostD').firestore(),path+'/players/hostD'),{uid:'hostD',name:'不合法',emoji:'😎',joinedAt:Date.now(),admin:true}),'Player document extra fields blocked');
    await allow(updateDoc(ref,{phase:'voting',roundIndex:0,deadline:Date.now()+30000,scores:{hostA:0,guestB:0},streaks:{},usedDoubles:{},lastResult:null}),'Host starts normal first round');
    await deny(updateDoc(ref,{roundIndex:3}),'Host cannot skip a live round');
    const vote={uid:'hostA',roundIndex:0,choice:1,guess:0,double:false,at:Date.now()};
    await allow(setDoc(doc(host,path+'/votes/hostA_0'),vote),'Player submits own vote');
    await deny(setDoc(doc(host,path+'/votes/hostA_1'),{...vote,roundIndex:1}),'Player cannot vote in wrong round');
    await deny(setDoc(doc(guest,path+'/votes/guestB_0'),{...vote,uid:'guestB',choice:5}),'Invalid option blocked');
    await deny(setDoc(doc(guest,path+'/votes/guestB_0'),{...vote,uid:'guestB',at:'not-a-date'}),'Invalid vote timestamp blocked');
    await deny(setDoc(doc(host,path+'/votes/hostA_0'),{...vote,guess:3}),'Vote cannot be overwritten');
    const lastResult={counts:[0,1,0,0],top:[1],cold:[],totalVotes:1,gains:{hostA:{total:0,guess:0,streakBonus:0,doubleUsed:false,correct:false,predictionType:'miss',basePoints:0,streak:0}}};
    await deny(updateDoc(ref,{phase:'reveal',lastResult:{foo:1}}),'Malformed result blocked');
    await allow(updateDoc(ref,{phase:'reveal',scores:{hostA:0,guestB:0},streaks:{hostA:0},usedDoubles:{},lastResult}),'Host reveals with bounded results');
    await deny(setDoc(doc(guest,path+'/votes/guestB_0'),{...vote,uid:'guestB'}),'No new votes after reveal');
    await deny(updateDoc(ref,{phase:'finished',deadline:null}),'Cannot finish before last round');
    await allow(updateDoc(ref,{phase:'voting',roundIndex:1,deadline:Date.now()+30000,lastResult:null}),'Host advances exactly one round');
    await deny(deleteDoc(ref),'Host cannot delete room');
    await env.withSecurityRulesDisabled(async ctx=>{
      await setDoc(doc(ctx.firestore(),path),{...room(),phase:'reveal',roundIndex:5,deadline:Date.now(),lastResult});
    });
    await allow(updateDoc(ref,{phase:'finished',deadline:null}),'Final reveal can finish game');
    // Private-vote rollout: both legacy admission and V3 can use an immutable privacy flag.
    const privateCode='PRVTAA',privatePath='rooms/'+privateCode,privateRoom=doc(host,privatePath);
    const privateOutsider=env.authenticatedContext('privateOutsider').firestore();
    await deny(setDoc(privateRoom,{...room(),votePrivacy:1}),'Private room requires atomic V3 admission');
    await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'rolloutControls/p3Admission'),{createEnabled:true,legacyEnabled:false,maintenance:false}));
    await allow(p3CreateRoom(L,host,privateCode,{...room(),votePrivacy:1},self),'Create private V3 room atomically');
    await deny(setDoc(doc(host,'rooms/PRVTAB'),{...room(),votePrivacy:2}),'Unknown privacy version blocked');
    await deny(updateDoc(privateRoom,{votePrivacy:0}),'Privacy cannot be disabled by host');
    await deny(setDoc(doc(guest,privatePath+'/players/guestB'),{...self,uid:'guestB'}),'Old client cannot join private room');
    await deny(getDoc(doc(guest,privatePath)),'Old client cannot read private room before admission');
    await allow(p3JoinRoom(L,guest,privateCode,{...self,uid:'guestB'}),'Private guest atomic admission');
    const startPatch={phase:'voting',roundIndex:0,deadline:Date.now()+30000,scores:{hostA:0,guestB:0},streaks:{},usedDoubles:{},lastResult:null};
    await deny(p3StartRoom(L,host,privateCode,'hostA',startPatch),'Private start requires server time');
    await deny(p3StartRoom(L,host,privateCode,'hostA',{...startPatch,roundStartedAt:L.Timestamp.fromMillis(Date.now()+3600000),settlingReason:null}),'Forged future round start blocked');
    await allow(p3StartRoom(L,host,privateCode,'hostA',{...startPatch,roundStartedAt:L.serverTimestamp(),settlingReason:null}),'Private start anchored to server time');
    await deny(updateDoc(privateRoom,{roundStartedAt:L.serverTimestamp()}),'Host cannot extend an active round');
    const clockRef=doc(guest,privatePath+'/clockSamples/guestB');
    await deny(setDoc(clockRef,{sampledAt:L.Timestamp.fromMillis(Date.now()+60000),roundIndex:0,count:1}),'Clock sample must be server generated');
    await allow(setDoc(clockRef,{sampledAt:L.serverTimestamp(),roundIndex:0,count:1}),'Member own server clock sample');
    await allow(getDoc(clockRef),'Member reads own clock sample');
    await deny(getDoc(doc(host,privatePath+'/clockSamples/guestB')),'Other member clock sample denied');
    await deny(setDoc(clockRef,{sampledAt:L.serverTimestamp(),roundIndex:0,count:2}),'Clock sample update rate limited');
    await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),privatePath+'/clockSamples/guestB'),{sampledAt:L.Timestamp.fromMillis(Date.now()-11000),count:3}));
    await deny(setDoc(clockRef,{sampledAt:L.serverTimestamp(),roundIndex:0,count:4}),'Server denies fourth sample in a round');
    await deny(setDoc(clockRef,{sampledAt:L.serverTimestamp(),roundIndex:0,count:1}),'Server denies count reset within a round');
    await deny(setDoc(doc(privateOutsider,privatePath+'/clockSamples/privateOutsider'),{sampledAt:L.serverTimestamp(),roundIndex:0,count:1}),'Outsider clock sample denied');
    await deny(updateDoc(privateRoom,{phase:'settling',settlingReason:'timeout'}),'Early automatic close blocked by server time');
    const deadlineRef=(db,uid,round)=>doc(db,privatePath+'/deadlineChecks/'+uid+'_'+round);
    await deny(getDoc(deadlineRef(host,'hostA',0)),'Early host deadline proof denied');
    await deny(setDoc(deadlineRef(host,'hostA',0),{proof:true}),'Deadline marker write denied');
    await deny(getDocs(collection(host,privatePath+'/deadlineChecks')),'Deadline marker list denied');
    const ballot=(db,uid,round=0)=>doc(db,privatePath+'/privateBallots/'+uid+'_'+round);
    const receipt=(db,uid,round=0)=>doc(db,privatePath+'/voteReceipts/'+uid+'_'+round);
    const pair=(db,uid,round=0,extra={})=>{
      const b=L.writeBatch(db);
      b.set(ballot(db,uid,round),{...vote,uid,roundIndex:round});
      b.set(receipt(db,uid,round),{uid,roundIndex:round,...extra});
      return b.commit();
    };
    await allow(getDoc(ballot(guest,'guestB')),'Own missing ballot may be watched');
    await deny(setDoc(ballot(host,'hostA'),vote),'Unpaired private ballot blocked');
    await deny(setDoc(receipt(guest,'guestB'),{uid:'guestB',roundIndex:0}),'Forged standalone receipt blocked');
    await deny(pair(guest,'guestB',0,{choice:1}),'Receipt cannot expose ballot');
    await allow(pair(host,'hostA'),'Atomic private host ballot and receipt');
    await allow(pair(guest,'guestB'),'Atomic private guest ballot and receipt');
    await allow(getDoc(ballot(guest,'guestB')),'Player can recover own ballot');
    await deny(getDoc(ballot(guest,'hostA')),'Player cannot read other ballot while voting');
    await deny(getDocs(query(collection(host,privatePath+'/privateBallots'),where('roundIndex','==',0))),'Host cannot query raw ballots before closing');
    await deny(getDocs(collection(guest,privatePath+'/privateBallots')),'Guest cannot list private ballots');
    await deny(getDocs(collection(privateOutsider,privatePath+'/voteReceipts')),'Outsider cannot read private presence');
    const presence=await allowAndRead(getDocs(query(collection(guest,privatePath+'/voteReceipts'),where('roundIndex','==',0))),'Member reads presence only');
    assert.equal(presence.size,2);for(const d of presence.docs)assert.deepEqual(Object.keys(d.data()).sort(),['roundIndex','uid']);checks++;
    await deny(updateDoc(doc(guest,privatePath),{phase:'settling'}),'Guest cannot close voting');
    await deny(updateDoc(privateRoom,{phase:'reveal',lastResult}),'Host cannot bypass close before reveal');
    await allow(updateDoc(privateRoom,{phase:'settling',settlingReason:'manual'}),'Host manually closes voting before raw settlement');
    await allow(getDocs(query(collection(host,privatePath+'/privateBallots'),where('roundIndex','==',0))),'Host may settle closed ballots');
    await deny(getDoc(ballot(guest,'hostA')),'Other ballot still private after close');
    await deny(pair(guest,'guestB'),'Closed ballot cannot be changed');
    await allow(updateDoc(privateRoom,{phase:'reveal',lastResult}),'Private host reveals closed result');
    await deny(getDocs(collection(guest,privatePath+'/privateBallots')),'Guest cannot read named results after reveal');
    await allow(updateDoc(privateRoom,{phase:'voting',roundIndex:1,deadline:Date.now()+30000,roundStartedAt:L.serverTimestamp(),settlingReason:null,lastResult:null}),'Private next round');
    await deny(getDocs(query(collection(host,privatePath+'/privateBallots'),where('roundIndex','==',1))),'Next round raw host query blocked');
    await allow(pair(guest,'guestB',1),'Private next-round atomic vote');
    await allow(setDoc(clockRef,{sampledAt:L.serverTimestamp(),roundIndex:1,count:1}),'Next round resets bounded server clock budget');
    // Only the emulator admin ages a round; no timing-dependent wait or production writes.
    await env.withSecurityRulesDisabled(async ctx=>{
      await updateDoc(doc(ctx.firestore(),privatePath),{roundStartedAt:L.Timestamp.fromMillis(Date.now()-60000),deadline:Date.now()+3600000});
    });
    await deny(pair(host,'hostA',1),'Late vote denied even when client deadline is in the future');
    const proof=await allowAndRead(getDoc(deadlineRef(host,'hostA',1)),'Expired host can verify cutoff without write');
    assert.equal(proof.exists(),false);checks++;
    await deny(getDoc(deadlineRef(host,'hostA',0)),'Old round deadline proof denied');
    await deny(getDoc(deadlineRef(guest,'guestB',1)),'Guest deadline proof denied');
    await deny(getDoc(deadlineRef(privateOutsider,'privateOutsider',1)),'Outsider deadline proof denied');
    await deny(getDocs(query(collection(host,privatePath+'/privateBallots'),where('roundIndex','==',1))),'Deadline alone does not unlock raw votes');
    await allow(updateDoc(privateRoom,{phase:'settling',settlingReason:'timeout'}),'Server permits timeout close after actual deadline');
    await deny(pair(host,'hostA',1),'Closed round rejects new vote');
    await deny(getDoc(deadlineRef(host,'hostA',1)),'Settling denies deadline probe');
    await deny(setDoc(clockRef,{sampledAt:L.serverTimestamp(),roundIndex:1,count:2}),'Settling denies clock samples');
    await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),privatePath),{phase:'finished'}));
    await deny(setDoc(clockRef,{sampledAt:L.serverTimestamp(),roundIndex:1,count:2}),'Finished room denies clock samples');
    await env.withSecurityRulesDisabled(ctx=>updateDoc(doc(ctx.firestore(),privatePath),{phase:'settling'}));
    await allow(getDocs(query(collection(host,privatePath+'/privateBallots'),where('roundIndex','==',1))),'Closed round permits settlement');
        await deny(setDoc(doc(host,privatePath+'/votes/hostA_1'),{...vote,roundIndex:1}),'Old vote namespace cannot accept private ballot');
    await deny(getDocs(collection(host,privatePath+'/votes')),'Private room never reads legacy vote namespace');
    await env.withSecurityRulesDisabled(ctx=>deleteDoc(doc(ctx.firestore(),'rolloutControls/p3Admission')));
    // Exercise the actual browser helpers with integrated candidate rules.
    const code='PQRSTU',ph=p3Refs(L,host,code,'hostA');
    const outsider=env.authenticatedContext('outsider').firestore(),po=p3Refs(L,outsider,code,'outsider');
    const player=uid=>({uid,name:'玩家',emoji:'😎',joinedAt:Date.now()});
    const v3room={...room(),votePrivacy:1,questions:Array.from({length:12},()=>questions[0]),totalRounds:12};
    // Only a privileged test setup can enable new V3 rooms. The control
    // document must not be accessible through authenticated client SDKs.
    const control='rolloutControls/p3Admission';
    await deny(setDoc(doc(host,control),{createEnabled:true,legacyEnabled:false,maintenance:false}),'V3 rollout control cannot be written by host');
    await deny(getDoc(doc(guest,control)),'V3 rollout control cannot be read by guest');
    await deny(p3CreateRoom(L,host,code,v3room,player('hostA')),'V3 disabled by default without control');
    assert.equal((await getDoc(ph.gate)).exists(),false);checks++;
    assert.equal((await getDoc(ph.self)).exists(),false);checks++;
    await env.withSecurityRulesDisabled(async ctx=>{
      await setDoc(doc(ctx.firestore(),control),{createEnabled:'true',legacyEnabled:false,maintenance:false});
    });
    await deny(p3CreateRoom(L,host,code,v3room,player('hostA')),'V3 string flag cannot enable creation');
    await env.withSecurityRulesDisabled(async ctx=>{
      await setDoc(doc(ctx.firestore(),control),{createEnabled:true,legacyEnabled:false,maintenance:false});
    });
    await deny(updateDoc(doc(guest,control),{createEnabled:false,legacyEnabled:false,maintenance:true}),'V3 rollout control cannot be changed by guest');
    await deny(setDoc(ph.room,{...v3room,protocol:3}),'V3 room without gate/host denied');
    await deny(setDoc(ph.gate,{phase:'lobby',count:1,seats:{'1':true}}),'V3 gate alone denied');
    // Both halves remain mandatory: invalid first or last question must reject
    // the whole transaction, with no orphan invitation or host player.
    for(const [badCode,badIndex] of [['QRSTUV',0],['RSTUVW',11]]){
      const broken={...v3room,questions:v3room.questions.map((q,i)=>i===badIndex?{...q,a:['invalid']}:q)};
      await deny(p3CreateRoom(L,host,badCode,broken,player('hostA')),'V3 rejects malformed question '+badIndex);
      const badRefs=p3Refs(L,host,badCode,'hostA');
      assert.equal((await getDoc(badRefs.gate)).exists(),false);checks++;
      assert.equal((await getDoc(badRefs.self)).exists(),false);checks++;
    }
    await deny(p3CreateRoom(L,host,'VWXZAB',{...v3room,votePrivacy:0},player('hostA')),'Private rollout rejects nonprivate V3');
    await allow(p3CreateRoom(L,host,code,v3room,player('hostA')),'V3 browser creates 12-question room atomically');
    await allow(getDoc(po.gate),'V3 outsider exact invite lookup');
    await deny(getDoc(po.room),'V3 outsider private room denied');
    await deny(getDocs(collection(outsider,'rooms',code,'players')),'V3 outsider roster denied');
    await deny(getDocs(collection(outsider,'rooms',code,'votes')),'V3 outsider votes denied');
    await deny(setDoc(po.self,player('outsider')),'V3 old client player write denied');
    await deny(updateDoc(po.gate,{count:2,seats:{'1':true,'2':true}}),'V3 unpaired gate denied');
    await deny(setDoc(po.self,{...player('outsider'),seat:'2'}),'V3 unpaired member denied');
    await allow(p3JoinRoom(L,guest,code,player('guestB')),'V3 browser joins');
    await allow(p3JoinRoom(L,guest,code,player('guestB')),'V3 rejoin');
    assert.equal((await getDoc(ph.gate)).data().count,2);checks++;
    const ids=['hostA','guestB'];
    for(let i=3;i<=19;i++){
      const uid='v3-player-'+i;ids.push(uid);
      await allow(p3JoinRoom(L,env.authenticatedContext(uid).firestore(),code,player(uid)),'V3 join '+i);
    }
    const rivals=['v3-last-a','v3-last-b'];
    const race=await Promise.allSettled(rivals.map(uid=>p3JoinRoom(L,env.authenticatedContext(uid).firestore(),code,player(uid))));
    assert.equal(race.filter(x=>x.status==='fulfilled').length,1);checks++;
    ids.push(rivals[race.findIndex(x=>x.status==='fulfilled')]);
    assert.equal((await getDoc(ph.gate)).data().count,20);checks++;
    assert.equal((await getDocs(collection(host,'rooms',code,'players'))).size,20);checks++;
    await assert.rejects(p3JoinRoom(L,outsider,code,player('outsider')),/20 人/);checks++;
    const bad=L.writeBatch(outsider),gate=(await getDoc(po.gate)).data();
    bad.update(po.gate,{count:21,seats:{...gate.seats,'21':true}});
    bad.set(po.self,{...player('outsider'),seat:'21'});
    await deny(bad.commit(),'V3 direct 21st seat denied');
    const patch={phase:'voting',roundIndex:0,deadline:Date.now()+30000,roundStartedAt:L.serverTimestamp(),settlingReason:null,scores:Object.fromEntries(ids.map(uid=>[uid,0])),streaks:{},usedDoubles:{},lastResult:null};
    await deny(updateDoc(ph.room,patch),'V3 start without gate denied');
    await deny(updateDoc(ph.gate,{phase:'voting'}),'V3 gate close without start denied');
    // Raw atomic starts must not smuggle scores or power-up state.
    const rawStart=p=>{const b=L.writeBatch(host);b.update(ph.gate,{phase:'voting'});b.update(ph.room,{...patch,...p});return b.commit();};
    await deny(rawStart({scores:{...patch.scores,hostA:1}}),'V3 nonzero starting score denied');
    await deny(rawStart({streaks:{hostA:1}}),'V3 preloaded streak denied');
    await deny(rawStart({usedDoubles:{hostA:true}}),'V3 preloaded double denied');
    await allow(p3StartRoom(L,host,code,'hostA',patch),'V3 browser starts game atomically');
    await allow(p3JoinRoom(L,guest,code,player('guestB')),'V3 existing player rejoin during voting');
    const v3pair=(db,uid,round)=>{const b=L.writeBatch(db);b.set(doc(db,'rooms',code,'privateBallots',uid+'_'+round),{...vote,uid,roundIndex:round});b.set(doc(db,'rooms',code,'voteReceipts',uid+'_'+round),{uid,roundIndex:round});return b.commit();};
    await allow(v3pair(host,'hostA',0),'V3 private host vote');
    await allow(v3pair(guest,'guestB',0),'V3 private member vote');
    await deny(getDocs(query(collection(host,'rooms',code,'privateBallots'),where('roundIndex','==',0))),'V3 raw ballots denied before close');
    await allow(updateDoc(ph.room,{phase:'settling',settlingReason:'manual'}),'V3 closes private voting');
    await allow(getDocs(query(collection(host,'rooms',code,'privateBallots'),where('roundIndex','==',0))),'V3 settlement query');
    await deny(getDocs(collection(outsider,'rooms',code,'votes')),'V3 outsider votes denied during voting');
    const rawResult=(r,extra={})=>updateDoc(ph.room,{phase:'reveal',scores:patch.scores,streaks:{hostA:0},usedDoubles:{},lastResult:{...lastResult,...r},...extra});
    for(const [label,r] of [
      ['negative count',{counts:[-1,2,0,0]}],['float count',{counts:[0,0.5,0,0]}],
      ['string count',{counts:[0,'1',0,0]}],['count sum mismatch',{counts:[20,20,0,0]}],
      ['invalid top index',{top:[4]}],['duplicate top',{top:[1,1]}],
      ['wrong top',{top:[0]}],['zero vote cold',{cold:[0]}],
      ['overlap top/cold',{cold:[1]}],['foreign gains',{gains:{outsider:{total:0}}}]
    ])await deny(rawResult(r),'V3 rejects '+label);
    await deny(rawResult({},{streaks:{outsider:1}}),'V3 rejects foreign streak');
    await deny(rawResult({},{usedDoubles:{outsider:true}}),'V3 rejects foreign double');
    await allow(rawResult({}),'V3 existing reveal');
    await allow(updateDoc(ph.room,{phase:'voting',roundIndex:1,deadline:Date.now()+30000,roundStartedAt:L.serverTimestamp(),settlingReason:null,lastResult:null}),'V3 next question');
    await deny(getDoc(po.room),'V3 outsider still denied');
    const maintenanceLobby='WXZABC';
    await allow(p3CreateRoom(L,host,maintenanceLobby,v3room,player('hostA')),'Prepare private lobby before maintenance');
    // Rolling back new creation must not strand an existing V3 game.
    await env.withSecurityRulesDisabled(async ctx=>{
      await setDoc(doc(ctx.firestore(),control),{createEnabled:false,legacyEnabled:false,maintenance:true});
    });
    const closedCode='TUVWXY';
    await deny(p3CreateRoom(L,host,closedCode,v3room,player('hostA')),'V3 creation disabled after rollback');
    await deny(p3JoinRoom(L,guest,maintenanceLobby,player('guestB')),'Maintenance blocks new V3 membership');
    await allow(p3JoinRoom(L,host,maintenanceLobby,player('hostA')),'Maintenance preserves existing V3 membership');
    assert.equal((await getDoc(p3Refs(L,host,closedCode,'hostA').gate)).exists(),false);checks++;
    await allow(p3JoinRoom(L,guest,code,player('guestB')),'V3 existing rejoin survives creation disable');
    await allow(v3pair(guest,'guestB',1),'V3 existing voting survives creation disable');
    await deny(getDocs(collection(outsider,'rooms',code,'votes')),'V3 outsider still denied after rollback');
    await deny(setDoc(doc(host,'rooms','UVWXYZ'),room()),'Maintenance does not reopen legacy creation');
    await deny(setDoc(doc(guest,'rooms','BCDEFG','players','guestB'),{...self,uid:'guestB'}),'Maintenance blocks new legacy membership');
    await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),control),{createEnabled:false,legacyEnabled:false,maintenance:false}));
    await deny(setDoc(doc(host,'rooms','UVWXYZ'),room()),'Disabled control does not reopen legacy creation');
    await deny(p3CreateRoom(L,host,'UVWXYZ',v3room,player('hostA')),'Disabled control denies private creation');
    await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),control),{createEnabled:true,legacyEnabled:true,maintenance:false}));
    await deny(p3CreateRoom(L,host,'UVWXYZ',v3room,player('hostA')),'Conflicting control denies private creation');
    await deny(setDoc(doc(host,'rooms','UVWXYZ'),room()),'Conflicting control denies legacy creation');
    await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),control),{createEnabled:false,legacyEnabled:false,maintenance:true}));
    await allow(p3JoinRoom(L,guest,privateCode,{...self,uid:'guestB'}),'Private member rejoin with rollout disabled');
    await deny(getDoc(doc(guest,privatePath+'/privateBallots/hostA_0')),'Compatible rollback preserves private isolation');
    await allow(getDocs(query(collection(host,privatePath+'/privateBallots'),where('roundIndex','==',1))),'Compatible rollback preserves host settlement');
    // Only the isolated emulator may approve larger rooms.
    const approve=cap=>env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),control),{createEnabled:true,legacyEnabled:false,maintenance:false,...(cap===undefined?{}:{maxPlayers:cap})}));
    await approve(undefined);
    const largeCode='YABCDE',large=p3Refs(L,host,largeCode,'hostA');
    const createRaw=(code,roomCap,gateCap)=>{
      const r=p3Refs(L,host,code,'hostA'),b=L.writeBatch(host);
      b.set(r.room,{...v3room,protocol:3,...(roomCap===undefined?{}:{maxPlayers:roomCap})});
      b.set(r.gate,{phase:'lobby',count:1,seats:{'1':true},...(gateCap===undefined?{}:{maxPlayers:gateCap})});
      b.set(r.self,{...player('hostA'),seat:'1'});return b.commit();
    };
    await deny(createRaw(largeCode,30,30),'Default approved capacity blocks 30');
    await approve(50);
    for(const cap of [null,'30',0,21,51,30.5])await deny(createRaw(largeCode,cap,cap),'Invalid capacity rejected');
    await deny(createRaw(largeCode,30,50),'Mismatched room and gate capacity denied');
    await deny(createRaw(largeCode,30,undefined),'Missing gate capacity denied');
    await deny(createRaw(largeCode,undefined,20),'Missing room capacity denied');
    await approve('50');
    await deny(createRaw(largeCode,20,20),'Invalid admin capacity fails closed');
    await approve(30);
    await deny(createRaw(largeCode,50,50),'30 approval blocks 50');
    await allow(p3CreateRoom(L,host,largeCode,{...v3room,maxPlayers:30},player('hostA')),'Explicit 30 capacity authorized');
    assert.equal((await getDoc(large.gate)).data().maxPlayers,30);checks++;
    await deny(updateDoc(large.room,{maxPlayers:50}),'Host cannot change room capacity');
    await deny(updateDoc(large.gate,{maxPlayers:50}),'Host cannot change gate capacity');
    await deny(updateDoc(large.room,{maxPlayers:L.deleteField()}),'Host cannot delete room capacity');
    await deny(updateDoc(large.gate,{maxPlayers:L.deleteField()}),'Host cannot delete gate capacity');
    await allow(p3JoinRoom(L,guest,largeCode,player('guestB')),'Authorized 30 room member join');
    await approve(20);
    await deny(p3JoinRoom(L,outsider,largeCode,player('outsider')),'Lowered approval blocks new large room member');
    await allow(p3JoinRoom(L,guest,largeCode,player('guestB')),'Lowered approval preserves existing member');
    await allow(p3StartRoom(L,host,largeCode,'hostA',{...patch,scores:{hostA:0,guestB:0},roundStartedAt:L.serverTimestamp()}),'Lowered approval preserves existing game start');
    await deny(updateDoc(large.room,{maxPlayers:20}),'Active room capacity remains immutable');
    await approve(50);
    await allow(p3CreateRoom(L,host,'YBCDEF',{...v3room,maxPlayers:50},player('hostA')),'Authorized 50 room 12-question atomic create');
    await approve(undefined);
    // Emergency old Rules deny the new namespace outright. This is a privacy-only test,
    // NOT a supported operational rollback: retain compatible Rules for active rooms.
    const rollback=await initializeTestEnvironment({projectId:'demo-moqi-party-p1',firestore:{host:'127.0.0.1',port:8081,rules:fs.readFileSync('tests/fixtures/pre-private-firestore.rules','utf8')}});
    try{
      for(const uid of ['hostA','guestB','privateOutsider']){
        const oldDb=rollback.authenticatedContext(uid).firestore();
        await deny(getDoc(doc(oldDb,privatePath+'/privateBallots/hostA_0')),'Old Rules deny private ballot '+uid);
        await deny(getDocs(collection(oldDb,privatePath+'/privateBallots')),'Old Rules deny private list '+uid);
        await deny(getDocs(collection(oldDb,privatePath+'/voteReceipts')),'Old Rules deny private receipts '+uid);
      }
    }finally{await rollback.cleanup();}
    console.log('PASS: '+checks+' Firestore security emulator assertions');
  } finally{
    await env.cleanup();
  }
}
main().catch(err=>{console.error(err);process.exitCode=1});
