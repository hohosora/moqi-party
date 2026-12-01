'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {evaluateBudget}=require('./cloud-budget.cjs');
const project='moqi-party-staging',nowMs=Date.parse('2026-12-01T08:15:00Z');
function fixture(){
 const metrics={};
 for(const key of ['read','write','delete','storage','egress']){
  const day=['read','write','delete'].includes(key),storage=key==='storage';
  metrics[key]={project,database:'(default)',verified:true,unit:day?'operations':'bytes',period:day?'pacific-day':storage?'point-in-time':'billing-month',
    source:day?'cloud-quota':storage?'firestore-storage-monitoring':'official-usage',asOfMs:nowMs-60000,
    periodStartMs:storage?null:Date.parse('2026-12-01T08:00:00Z'),periodEndMs:storage?null:Date.parse(day?'2026-12-02T08:00:00Z':'2027-01-01T08:00:00Z'),
    used:100,background:100,lag:100,committed:100,planned:100};
 }
 return {project,nowMs,metrics};
}
test('all five verified metrics include 20 percent reserve and all four bounds',()=>{
 const r=evaluateBudget(fixture());assert.equal(r.status,'WITHIN_BUDGET');assert.equal(r.metrics.read.remaining,39500);assert.equal(r.metrics.egress.remaining,8589934092);
});
test('unknown egress, delay or any other bound stays HOLD',()=>{
 const a=fixture();delete a.metrics.egress;assert.equal(evaluateBudget(a).status,'HOLD');
 for(const key of ['used','background','lag','committed','planned']){
  const b=fixture();b.metrics.read[key]=null;assert.equal(evaluateBudget(b).metrics.read.reasons.includes('UNKNOWN_OR_INVALID_BOUND'),true);
 }
});
test('proxy, Hosting, wrong project, old snapshot and mismatched window rejected',()=>{
 const a=fixture();a.metrics.egress.source='hosting';a.metrics.read.source='emulator-proxy';a.metrics.write.project='moqi-party';a.metrics.delete.asOfMs-=3600000;a.metrics.storage.periodEndMs=nowMs;
 const r=evaluateBudget(a);assert.equal(r.status,'HOLD');for(const x of Object.values(r.metrics))assert.equal(x.status,'HOLD');
 const b=fixture();b.metrics.read.periodStartMs-=3600000;assert.equal(evaluateBudget(b).metrics.read.reasons.includes('INVALID_OR_EXPIRED_WINDOW'),true);
});
test('reserve boundary inclusive, existing overuse fails even with no planned writes',()=>{
 const a=fixture();Object.assign(a.metrics.write,{used:15900,background:20,lag:30,committed:20,planned:30});
 assert.equal(evaluateBudget(a).metrics.write.remaining,0);assert.equal(evaluateBudget(a).status,'WITHIN_BUDGET');
 a.metrics.write.planned++;assert.equal(evaluateBudget(a).metrics.write.reasons.includes('RESERVE_BREACH'),true);
 Object.assign(a.metrics.write,{used:16001,background:0,lag:0,committed:0,planned:0});assert.equal(evaluateBudget(a).status,'HOLD');
});
test('quota day validates Pacific midnight including DST transition',()=>{
 const a=fixture();a.nowMs=Date.parse('2026-03-08T08:10:00Z');
 const read=a.metrics.read;Object.assign(read,{asOfMs:a.nowMs-60000,periodStartMs:Date.parse('2026-03-08T08:00:00Z'),periodEndMs:Date.parse('2026-03-09T07:00:00Z')});
 assert.equal(evaluateBudget(a).metrics.read.status,'WITHIN_BUDGET');
 read.periodEndMs=Date.parse('2026-03-09T08:00:00Z');assert.equal(evaluateBudget(a).metrics.read.status,'HOLD');
});
