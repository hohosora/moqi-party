'use strict';
// Review-only integration, not an authorization, deployment, or evidence authenticity service.
// All verified flags are external attestations. Never set them from mock or proxy evidence.
const {createHash}=require('node:crypto');
const {evaluateBudget}=require('./cloud-budget.cjs');
const {verifyReadback}=require('./staging-fingerprint.cjs');
const {summarize}=require('./sla-evidence.cjs');
const {evaluateRollback}=require('./rollback-evidence.cjs');
const projects=['moqi-party','moqi-party-staging'];
const sha40=v=>typeof v==='string'&&/^[0-9a-f]{40}$/.test(v);
const sha64=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const uint=v=>Number.isSafeInteger(v)&&v>=0;
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===[...ks].sort().join('|');
function manifestDigest(m){
 if(!m||!m.files)throw Error('missing asset manifest');
 const rows=Object.keys(m.files).sort().map(p=>[p,m.files[p].bytes,m.files[p].sha256]);
 if(rows.some(([,b,h])=>!uint(b)||!sha64(h)))throw Error('invalid asset manifest');
 return createHash('sha256').update(JSON.stringify(rows)).digest('hex');
}
function evaluateReview(input){
 const reasons=[],checks={};
 const check=(name,fn)=>{try{const ok=fn()===true;checks[name]=ok;if(!ok)reasons.push(name);}catch{checks[name]=false;reasons.push(name);}};
 const result=()=>({status:reasons.length?'HOLD':'READY_FOR_OWNER_REVIEW',reasons,checks,statisticalSlaEstablished:checks.statisticalSla===true,authorizesRelease:false});
 if(!exact(input,['capacity','candidateSha','productSha','expectedRulesSha256','nowMs','ci','previous','budgets','staging','rollback'])||![30,50].includes(input.capacity)||!sha40(input.candidateSha)||!sha40(input.productSha)||!sha64(input.expectedRulesSha256)||!uint(input.nowMs)){reasons.push('REQUEST_INVALID');return result();}
 const {capacity,candidateSha,productSha,expectedRulesSha256,nowMs,ci,previous,budgets,staging,rollback}=input;
 const prior=capacity===30?20:30;
 const receipt=(x,n)=>exact(x,['project','productSha','capacity','verified','source','completedMs'])&&x.project==='moqi-party-staging'&&x.productSha===productSha&&x.capacity===n&&x.verified===true&&x.source==='real-cloud'&&uint(x.completedMs)&&x.completedMs<=nowMs;
 check('SAME_SHA_CI',()=>exact(ci,['candidateSha','productSha','productEquivalenceVerified','verified','tool','rules','ui','p3'])&&ci.candidateSha===candidateSha&&ci.productSha===productSha&&ci.productEquivalenceVerified===true&&ci.verified===true&&['tool','rules','ui','p3'].every(k=>ci[k]==='success'));
 check('PRIOR_STAGES',()=>exact(previous,['b0','stage30'])&&receipt(previous.b0,20)&&(capacity===30?previous.stage30===null:receipt(previous.stage30,30)&&previous.stage30.completedMs>=previous.b0.completedMs));
 check('BOTH_PROJECT_BUDGETS',()=>exact(budgets,projects)&&projects.every(project=>{
  const b=budgets[project];return exact(b,['project','nowMs','metrics'])&&b.project===project&&b.nowMs===nowMs&&evaluateBudget(b).status==='WITHIN_BUDGET';
 }));
 const stagedKeys=['scope','rulesSha256','manifest','liveAssets','proofs','sla'];
 check('STAGING_SCOPE',()=>exact(staging,stagedKeys)&&receipt(staging.scope,capacity)&&checks.PRIOR_STAGES&&staging.scope.completedMs>=(capacity===30?previous.b0.completedMs:previous.stage30.completedMs)&&staging.rulesSha256===expectedRulesSha256);
 check('ASSET_READBACK',()=>checks.STAGING_SCOPE&&staging.manifest.sourceSha===productSha&&staging.manifest.capacity===capacity&&verifyReadback(staging.manifest,staging.liveAssets).matches===true);
 const proofKeys=['verified','realAppCheck','ordinaryPlayerNegative','normalFullGame','weakNetworkFullGame','sameUid','lastSeat','overCapacityDenied','lostAck','settlementUnique','privateBallotPermission','lowerCapacity','multipleRooms','longRun','leaderboardComplete','physicalDevices'];
 check('CLOUD_GAME_EVIDENCE',()=>checks.STAGING_SCOPE&&exact(staging.proofs,proofKeys)&&proofKeys.every(k=>staging.proofs[k]===true));
 let statistics=null;
 check('OBSERVED_SLA',()=>{if(!checks.STAGING_SCOPE||!exact(staging.sla,['verified','source','plan','observations','independenceVerified'])||staging.sla.verified!==true||staging.sla.source!=='real-cloud'||typeof staging.sla.independenceVerified!=='boolean')return false;statistics=summarize(staging.sla.plan,staging.sla.observations,{independenceVerified:staging.sla.independenceVerified});return statistics.engineeringPass;});
 // Statistical confidence is reported separately; insufficient independent samples
 // are disclosed for owner review, not silently treated as a statistical SLA pass.
 checks.statisticalSla=statistics?.statisticalPass===true;
 check('CONTROL_ONLY_ROLLBACK',()=>checks.ASSET_READBACK&&exact(rollback,['scope','evidence'])&&receipt(rollback.scope,capacity)&&rollback.scope.completedMs>=staging.scope.completedMs&&rollback.evidence.project==='moqi-party-staging'&&rollback.evidence.targetCapacity===prior&&rollback.evidence.before.controls.maxPlayers===capacity&&rollback.evidence.before.rulesSha256===expectedRulesSha256&&rollback.evidence.before.assetsSha256===manifestDigest(staging.manifest)&&rollback.evidence.after.readAtMs<=rollback.scope.completedMs&&evaluateRollback(rollback.evidence).status==='EVIDENCE_MATCH');
 return result();
}
module.exports={evaluateReview,manifestDigest};
