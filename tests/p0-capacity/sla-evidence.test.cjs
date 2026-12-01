'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {summarize,exactLower,createCollector}=require('./sla-evidence.cjs');
function fixture(n,grouped=false){
 const plan=[],obs=[];
 for(const kind of ['sync','reconnect'])for(let i=1;i<=n;i++){
  plan.push({id:i,kind,group:grouped?1:i});obs.push({id:i,kind,outcome:'ok',elapsedMs:3000});
 }
 return {plan,obs};
}
test('missing, late, timeout and unknown fail planned denominator',()=>{
 const {plan,obs}=fixture(20);
 obs[0].elapsedMs=3001;obs[1].outcome='timeout';obs[1].elapsedMs=25000;
 obs[2].outcome='unknown';obs[2].elapsedMs=null;obs.splice(3,1);
 const r=summarize(plan,obs);
 assert.equal(r.kinds.sync.planned,20);assert.equal(r.kinds.sync.within3s,16);
 assert.equal(r.kinds.sync.outcomes.missing,1);assert.equal(r.kinds.sync.outcomes.timeout,1);
 assert.equal(r.kinds.sync.outcomes.unknown,1);assert.equal(r.kinds.sync.late,1);
 assert.equal(r.kinds.sync.successfulCompletionTiming.n,17);assert.equal(r.kinds.sync.successfulCompletionTiming.max,3001);
 assert.equal(r.kinds.reconnect.within3s,20);assert.equal(r.engineeringPass,false);
});
test('one-sided exact confidence at 58/59 and nonzero failures',()=>{
 const a=fixture(58),b=fixture(59);
 assert.equal(summarize(a.plan,a.obs,{independenceVerified:true}).statisticalPass,false);
 assert.equal(summarize(b.plan,b.obs,{independenceVerified:true}).statisticalPass,true);
 assert.ok(exactLower(58,59)<.95);assert.ok(Math.abs(exactLower(5,10)-.222441101)<1e-8);
});
test('same room and unverified independence do not prove statistical SLA',()=>{
 const a=fixture(59,true),b=fixture(59),c=fixture(9);
 assert.equal(summarize(a.plan,a.obs,{independenceVerified:true}).statisticalPass,false);
 assert.equal(summarize(b.plan,b.obs).statisticalPass,false);
 assert.equal(summarize(c.plan,c.obs).engineeringPass,false);
});
test('duplicate, unplanned, sensitive and malformed observations fail closed',()=>{
 const {plan,obs}=fixture(10);
 assert.throws(()=>summarize(plan,[...obs,obs[0]]),/duplicate/);
 assert.throws(()=>summarize(plan,[{id:99,kind:'sync',outcome:'ok',elapsedMs:1}]),/unplanned/);
 assert.throws(()=>summarize(plan,[{...obs[0],elapsedMs:-1}]),/invalid elapsed/);
 assert.throws(()=>summarize(plan,[{...obs[0],uid:'private'}]),/invalid observation/);
 assert.throws(()=>summarize(plan,[{...obs[0],elapsedMs:null}]),/success requires/);
});
test('driver collector preserves monotonic boundaries, missing and immutable snapshots',()=>{
 let now=10;const plan=[{id:1,kind:'sync',group:1},{id:2,kind:'sync',group:1},{id:1,kind:'reconnect',group:1}];
 const c=createCollector(plan,()=>now);c.begin('sync',1);now=3010;c.finish('sync',1,'ok');
 c.begin('sync',2);c.begin('reconnect',1);now=6011;c.finish('reconnect',1,'ok');
 const snap=c.snapshot();snap[0].elapsedMs=0;
 const s=c.summary();assert.equal(s.kinds.sync.within3s,1);assert.equal(s.kinds.sync.outcomes.missing,1);assert.equal(s.kinds.reconnect.late,1);
 assert.equal(c.snapshot()[0].elapsedMs,3000);
 assert.throws(()=>c.begin('sync',1),/duplicate start/);assert.throws(()=>c.finish('sync',1,'ok'),/invalid completion/);
 assert.throws(()=>c.begin('sync',3),/unplanned/);
 now=0;assert.throws(()=>c.finish('sync',2,'timeout'),/clock reversed/);
});
