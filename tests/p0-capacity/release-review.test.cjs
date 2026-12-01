'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {paths,sha256Manifest}=require('./staging-fingerprint.cjs');
const {evaluateReview,manifestDigest}=require('./release-review.cjs');
const now=Date.parse('2026-12-01T08:15:00Z'),productSha='a'.repeat(40),candidateSha='b'.repeat(40),rules='c'.repeat(64);
function fixture(capacity=30){
 const prior=capacity===30?20:30,project='moqi-party-staging';
 const receipt=(n,ms)=>({project,productSha,capacity:n,verified:true,source:'real-cloud',completedMs:ms});
 const budgets={};
 for(const p of ['moqi-party',project]){
  const metrics={};
  for(const k of ['read','write','delete','storage','egress']){
   const daily=['read','write','delete'].includes(k),storage=k==='storage';
   metrics[k]={project:p,database:'(default)',verified:true,unit:daily?'operations':'bytes',period:daily?'pacific-day':storage?'point-in-time':'billing-month',source:daily?'cloud-quota':storage?'firestore-storage-monitoring':'official-usage',asOfMs:now-60000,periodStartMs:storage?null:Date.parse('2026-12-01T08:00:00Z'),periodEndMs:storage?null:Date.parse(daily?'2026-12-02T08:00:00Z':'2027-01-01T08:00:00Z'),used:100,background:100,lag:100,committed:100,planned:100};
  }
  budgets[p]={project:p,nowMs:now,metrics};
 }
 const liveAssets=Object.fromEntries(paths.map(p=>[p,Buffer.from('synthetic '+capacity+' '+p)]));
 const manifest={schema:'moqi-staging-assets-v1',project,sourceSha:productSha,capacity,files:sha256Manifest(liveAssets)};
 const plan=[],observations=[];for(const kind of ['sync','reconnect'])for(let id=1;id<=10;id++){plan.push({kind,id,group:1});observations.push({kind,id,outcome:'ok',elapsedMs:20});}
 const proofs=Object.fromEntries(['verified','realAppCheck','ordinaryPlayerNegative','normalFullGame','weakNetworkFullGame','sameUid','lastSeat','overCapacityDenied','lostAck','settlementUnique','privateBallotPermission','lowerCapacity','multipleRooms','longRun','leaderboardComplete','physicalDevices'].map(k=>[k,true]));
 const staging={scope:receipt(capacity,now-10000),rulesSha256:rules,manifest,liveAssets,proofs,sla:{verified:true,source:'real-cloud',plan,observations,independenceVerified:false}};
 const active=Object.fromEntries([20,30,50].map(n=>[n,{rooms:n===capacity?1:0,members:n===capacity?n:0,ballots:0,receipts:0,settledRounds:0}]));
 const before={project,database:'(default)',readAtMs:now-8000,verified:true,inventoryComplete:true,controls:{createEnabled:true,legacyEnabled:false,maintenance:false,maxPlayers:capacity,maxPlayersPresent:true},rulesSha256:rules,assetsSha256:manifestDigest(manifest),appCheck:'ENFORCED',anonymousAuth:true,spark:true,billingEnabled:false,active};
 const after=JSON.parse(JSON.stringify(before));after.readAtMs=now-7000;after.controls={createEnabled:false,legacyEnabled:false,maintenance:true,maxPlayers:prior,maxPlayersPresent:true};
 const probe=v=>({verified:v,rejoin:v,vote:v,settleOnce:v,rank:v,capacityPreserved:v});
 const evidence={project,targetCapacity:prior,window:{startMs:now-9000,endMs:now,nowMs:now-6000,quietVerified:true},before,after,proofs:{verified:true,newCreateDenied:true,newAdmissionDenied:true,byCapacity:Object.fromEntries([20,30,50].map(n=>[n,probe(n===capacity?true:null)]))}};
 return {capacity,candidateSha,productSha,expectedRulesSha256:rules,nowMs:now,ci:{candidateSha,productSha,productEquivalenceVerified:true,verified:true,tool:'success',rules:'success',ui:'success',p3:'success'},previous:{b0:receipt(20,now-30000),stage30:capacity===50?receipt(30,now-20000):null},budgets,staging,rollback:{scope:receipt(capacity,now-5000),evidence}};
}
test('30 and 50 synthetic complete evidence ready for review only; not statistical proof or authorization',()=>{
 for(const cap of [30,50]){const r=evaluateReview(fixture(cap));assert.equal(r.status,'READY_FOR_OWNER_REVIEW');assert.equal(r.authorizesRelease,false);assert.equal(r.statisticalSlaEstablished,false);}
});
test('missing monthly egress, stale budget or cross-project evidence holds',()=>{
 let a=fixture();delete a.budgets['moqi-party-staging'].metrics.egress;assert.ok(evaluateReview(a).reasons.includes('BOTH_PROJECT_BUDGETS'));
 a=fixture();a.budgets['moqi-party'].project='moqi-party-staging';assert.ok(evaluateReview(a).reasons.includes('BOTH_PROJECT_BUDGETS'));
 a=fixture();a.budgets['moqi-party'].nowMs--;assert.ok(evaluateReview(a).reasons.includes('BOTH_PROJECT_BUDGETS'));
});
test('different CI product SHA, capacity, missing prior 30 or stale asset never passes',()=>{
 let a=fixture();a.ci.candidateSha='d'.repeat(40);assert.ok(evaluateReview(a).reasons.includes('SAME_SHA_CI'));
 a=fixture(50);a.previous.stage30=null;assert.ok(evaluateReview(a).reasons.includes('PRIOR_STAGES'));
 a=fixture();a.staging.scope.capacity=50;assert.ok(evaluateReview(a).reasons.includes('STAGING_SCOPE'));
 a=fixture();a.staging.liveAssets['app.js']=Buffer.from('changed');assert.ok(evaluateReview(a).reasons.includes('ASSET_READBACK'));
});
test('mock, missing observation, missing physical or ordinary-player proof hold',()=>{
 let a=fixture();a.staging.sla.source='mock';assert.ok(evaluateReview(a).reasons.includes('OBSERVED_SLA'));
 a=fixture();a.staging.sla.observations.pop();assert.ok(evaluateReview(a).reasons.includes('OBSERVED_SLA'));
 a=fixture();a.staging.proofs.physicalDevices=false;assert.ok(evaluateReview(a).reasons.includes('CLOUD_GAME_EVIDENCE'));
 a=fixture();a.staging.proofs.ordinaryPlayerNegative=false;assert.ok(evaluateReview(a).reasons.includes('CLOUD_GAME_EVIDENCE'));
});
test('rollback wrong capacity, assets or security hold; invalid request never authorizes',()=>{
 let a=fixture();a.rollback.evidence.targetCapacity=50;assert.ok(evaluateReview(a).reasons.includes('CONTROL_ONLY_ROLLBACK'));
 a=fixture();a.rollback.evidence.before.assetsSha256='e'.repeat(64);assert.ok(evaluateReview(a).reasons.includes('CONTROL_ONLY_ROLLBACK'));
 a=fixture();a.rollback.evidence.after.appCheck='UNENFORCED';assert.ok(evaluateReview(a).reasons.includes('CONTROL_ONLY_ROLLBACK'));
 assert.equal(evaluateReview(null).authorizesRelease,false);
});
