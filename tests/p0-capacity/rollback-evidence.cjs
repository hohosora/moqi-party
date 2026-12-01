'use strict';
// Offline evidence comparison for a control-only freeze/lower-cap rollback.
// No IAM, cloud calls, credentials, player identifiers, room codes or mutations.
// Does not authorize a rollback, certify evidence authenticity, or recover old assets.
const caps=[20,30,50], projects=['moqi-party','moqi-party-staging'];
const uint=x=>Number.isSafeInteger(x)&&x>=0;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const exact=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join('|')===[...keys].sort().join('|');
function control(c){
 if(!c||!exact(c,['createEnabled','legacyEnabled','maintenance','maxPlayers','maxPlayersPresent'])||typeof c.createEnabled!=='boolean'||c.legacyEnabled!==false||typeof c.maintenance!=='boolean'||typeof c.maxPlayersPresent!=='boolean'||!caps.includes(c.maxPlayers)||(!c.maxPlayersPresent&&c.maxPlayers!==20))return false;
 return true;
}
function validTotals(a){
 if(!exact(a,['20','30','50']))return false;
 return caps.every(n=>{
  const v=a[n];if(!exact(v,['rooms','members','ballots','receipts','settledRounds'])||!Object.values(v).every(uint))return false;
  return v.rooms===0?Object.values(v).every(x=>x===0):v.members>=v.rooms&&v.members/v.rooms<=n&&v.ballots===v.receipts;
 });
}
function evaluateRollback(input){
 const reasons=new Set(),fail=x=>reasons.add(x),result=()=>({status:reasons.size?'HOLD':'EVIDENCE_MATCH',reasons:[...reasons]});
 if(!exact(input,['project','targetCapacity','window','before','after','proofs'])||!projects.includes(input.project)||!caps.includes(input.targetCapacity)){fail('INVALID_REQUEST');return result();}
 const {project,targetCapacity,window,before,after,proofs}=input;
 if(!exact(window,['startMs','endMs','nowMs','quietVerified'])||![window.startMs,window.endMs,window.nowMs].every(uint)||window.startMs>=window.endMs||window.nowMs<window.startMs||window.nowMs>window.endMs||window.quietVerified!==true){fail('WINDOW_UNVERIFIED');return result();}
 const snapshotFields=['project','database','readAtMs','verified','inventoryComplete','controls','rulesSha256','assetsSha256','appCheck','anonymousAuth','spark','billingEnabled','active'];
 for(const x of [before,after]){
  if(!exact(x,snapshotFields)){fail('MISSING_OR_EXTRA_SNAPSHOT_FIELDS');return result();}
  if(x.project!==project||x.database!=='(default)'||x.verified!==true||x.inventoryComplete!==true)fail('SCOPE_OR_INVENTORY_UNVERIFIED');
  if(!uint(x.readAtMs)||x.readAtMs<window.startMs||x.readAtMs>window.nowMs)fail('STALE_OR_INVALID_READBACK');
  if(!sha(x.rulesSha256)||!sha(x.assetsSha256))fail('INVALID_FINGERPRINT');
  if(x.appCheck!=='ENFORCED'||x.anonymousAuth!==true||x.spark!==true||x.billingEnabled!==false)fail('SECURITY_OR_BILLING_DRIFT');
  if(!control(x.controls))fail('INVALID_CONTROLS');
  if(!validTotals(x.active))fail('INVALID_AGGREGATE');
 }
 if(reasons.size)return result();
 if(after.readAtMs<=before.readAtMs)fail('READBACK_ORDER');
 if(before.rulesSha256!==after.rulesSha256||before.assetsSha256!==after.assetsSha256)fail('RULES_OR_ASSET_DRIFT');
 if(targetCapacity>before.controls.maxPlayers)fail('CAPACITY_INCREASE');
 // First phase is intentionally maintenance, never legacy or automatic reopening.
 if(after.controls.createEnabled!==false||after.controls.maintenance!==true||after.controls.maxPlayers!==targetCapacity||after.controls.maxPlayersPresent!==true)fail('FREEZE_NOT_CONFIRMED');
 for(const n of caps)for(const k of ['rooms','members','ballots','receipts','settledRounds'])if(before.active[n][k]!==after.active[n][k])fail('QUIET_INVENTORY_DRIFT');
 // Separate preplanned, authorized probes on controlled rooms. Do not alter active
 // inventory during the quiet comparison; the evidence is a separate attestation.
 if(!exact(proofs,['verified','newCreateDenied','newAdmissionDenied','byCapacity'])||proofs.verified!==true||proofs.newCreateDenied!==true||proofs.newAdmissionDenied!==true||!exact(proofs.byCapacity,['20','30','50'])){fail('PROBE_EVIDENCE_MISSING');return result();}
 for(const n of caps){
  const p=proofs.byCapacity[n];
  if(!exact(p,['verified','rejoin','vote','settleOnce','rank','capacityPreserved'])){
   fail('INVALID_PROBE');continue;
  }
  // No live rooms is not evidence of compatibility. Require separate compatible
  // capacity probe for every capacity occupied before freeze, not an admin bypass.
  if(before.active[n].rooms>0&&Object.values(p).some(v=>v!==true))fail('EXISTING_ROOM_PROOF_MISSING_'+n);
  if(before.active[n].rooms===0&&Object.values(p).some(v=>v!==null&&v!==true&&v!==false))fail('INVALID_PROBE');
 }
 return result();
}
module.exports={evaluateRollback};
