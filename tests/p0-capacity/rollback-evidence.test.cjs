'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {evaluateRollback}=require('./rollback-evidence.cjs');
function fixture(){
 const project='moqi-party-staging',active={20:{rooms:0,members:0,ballots:0,receipts:0,settledRounds:0},30:{rooms:1,members:29,ballots:29,receipts:29,settledRounds:1},50:{rooms:1,members:50,ballots:100,receipts:100,settledRounds:2}};
 const flags={createEnabled:true,legacyEnabled:false,maintenance:false,maxPlayers:50,maxPlayersPresent:true};
 const before={project,database:'(default)',readAtMs:1000,verified:true,inventoryComplete:true,controls:flags,rulesSha256:'a'.repeat(64),assetsSha256:'b'.repeat(64),appCheck:'ENFORCED',anonymousAuth:true,spark:true,billingEnabled:false,active};
 const after=JSON.parse(JSON.stringify(before));after.readAtMs=2000;after.controls={...flags,createEnabled:false,maintenance:true,maxPlayers:20};
 const probe=v=>({verified:v,rejoin:v,vote:v,settleOnce:v,rank:v,capacityPreserved:v});
 return {project,targetCapacity:20,window:{startMs:500,endMs:3000,nowMs:2500,quietVerified:true},before,after,proofs:{verified:true,newCreateDenied:true,newAdmissionDenied:true,byCapacity:{20:probe(null),30:probe(true),50:probe(true)}}};
}
test('quiet control-only freeze preserves 30 and 50 rooms and separates occupied capacity proofs',()=>{
 const a=fixture();assert.deepEqual(evaluateRollback(a),{status:'EVIDENCE_MATCH',reasons:[]});
 assert.equal(a.after.active[50].members,50);assert.equal(a.after.controls.maxPlayers,20);
});
test('reject capacity increase, re-open, legacy, or wrong control field',()=>{
 let a=fixture();a.targetCapacity=50;a.before.controls.maxPlayers=30;a.after.controls.maxPlayers=50;assert.ok(evaluateRollback(a).reasons.includes('CAPACITY_INCREASE'));
 a=fixture();a.after.controls.createEnabled=true;assert.ok(evaluateRollback(a).reasons.includes('FREEZE_NOT_CONFIRMED'));
 a=fixture();a.after.controls.legacyEnabled=true;assert.ok(evaluateRollback(a).reasons.includes('INVALID_CONTROLS'));
 a=fixture();a.after.controls.maxPlayersPresent=false;assert.ok(evaluateRollback(a).reasons.includes('FREEZE_NOT_CONFIRMED'));
});
test('reject changed rules/assets, weakened security, stale or cross-project readback',()=>{
 let a=fixture();a.after.assetsSha256='c'.repeat(64);assert.ok(evaluateRollback(a).reasons.includes('RULES_OR_ASSET_DRIFT'));
 a=fixture();a.after.appCheck='UNENFORCED';assert.ok(evaluateRollback(a).reasons.includes('SECURITY_OR_BILLING_DRIFT'));
 a=fixture();a.after.project='moqi-party';assert.ok(evaluateRollback(a).reasons.includes('SCOPE_OR_INVENTORY_UNVERIFIED'));
 a=fixture();a.after.readAtMs=4000;assert.ok(evaluateRollback(a).reasons.includes('STALE_OR_INVALID_READBACK'));
});
test('unknown inventory or quiet-window drift never passes',()=>{
 let a=fixture();a.before.inventoryComplete=false;assert.ok(evaluateRollback(a).reasons.includes('SCOPE_OR_INVENTORY_UNVERIFIED'));
 a=fixture();a.after.active[50].members--;assert.ok(evaluateRollback(a).reasons.includes('QUIET_INVENTORY_DRIFT'));
 a=fixture();a.after.active[50].receipts--;assert.ok(evaluateRollback(a).reasons.includes('INVALID_AGGREGATE'));
 a=fixture();a.window.quietVerified=false;assert.ok(evaluateRollback(a).reasons.includes('WINDOW_UNVERIFIED'));
});
test('missing ordinary player denial, rejoin or settlement proof holds; extra personal fields rejected',()=>{
 let a=fixture();a.proofs.newAdmissionDenied=false;assert.ok(evaluateRollback(a).reasons.includes('PROBE_EVIDENCE_MISSING'));
 a=fixture();a.proofs.byCapacity[50].settleOnce=null;assert.ok(evaluateRollback(a).reasons.includes('EXISTING_ROOM_PROOF_MISSING_50'));
 a=fixture();a.before.uid='synthetic';assert.ok(evaluateRollback(a).reasons.includes('MISSING_OR_EXTRA_SNAPSHOT_FIELDS'));
});
