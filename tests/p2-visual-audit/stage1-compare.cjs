'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.env.MOQI_PREFLIGHT_OUT,base='8637a2fc2be5d33cb09000fe6ce10418738a9f11',head=process.env.GITHUB_SHA;
const results=[],failures=[];
const fail=(id,rule,evidence)=>failures.push({id,rule,evidence});
for(const batch of [2,3]){
 const read=side=>JSON.parse(fs.readFileSync(path.join(out,side,'batch'+batch,'manifest.json'),'utf8'));
 const before=read('before'),after=read('after');
 assert.equal(before.productSha,base);assert.equal(after.productSha,head);
 assert.equal(before.toolSha,head);assert.equal(after.toolSha,head);
 assert.equal(before.fixtureSha,after.fixtureSha);
 assert.deepEqual(before.requestedTools,after.requestedTools);
 const old=new Map(before.records.map(r=>[r.id,r]));assert.equal(old.size,after.records.length);
 for(const a of after.records){
  const b=old.get(a.id);assert(b,a.id);assert.equal(b.browser,a.browser);assert.deepEqual(b.viewport,a.viewport);
  const q=a.layout.stage1,o=b.layout.stage1;assert(q&&o);
  if(a.layout.overflow)fail(a.id,'G-08 document overflow',{width:a.layout.documentWidth});
  if(q.overflow.length)fail(a.id,'G-08 element overflow',q.overflow);
  if(batch===3&&a.scene==='long-choice'){
   if(q.optionText!==o.optionText||!/[A-Z]{50}/.test(q.optionText||''))fail(a.id,'G-08 long string missing or changed',q.optionText);
  }
  if(q.guide){
   if(q.backdrop.color!=='rgba(0, 0, 0, 0.6)'||q.backdrop.position!=='fixed'||q.backdrop.pointerEvents!=='none')fail(a.id,'G-01 backdrop',q.backdrop);
   if(+q.guide.z<=+q.backdrop.z||!q.guide.hit.visible||!q.guide.hit.hit)fail(a.id,'G-02 guide layering',q.guide);
   if(q.sticky&&q.sticky.position==='sticky')fail(a.id,'G-02 sticky collision',q.sticky);
   for(const x of q.guide.controls)if(x.hit.visible&&!x.hit.hit)fail(a.id,'G-02 covered guide control',x);
  }else if(q.backdrop?.color==='rgba(0, 0, 0, 0.6)'&&q.backdrop.position==='fixed')fail(a.id,'G-01 lingering backdrop',q.backdrop);
  if(a.theme==='party'&&a.role==='host'&&a.viewport.width===320&&a.scene==='host-controls'){
   if(!q.panel||q.panel.rect.left<0||q.panel.rect.right+4>a.viewport.width+1)fail(a.id,'T-04 panel border/shadow',q.panel);
  }
  results.push({id:a.id,before:b.layout.stage1,after:q,beforeOverflow:b.layout.overflow,afterOverflow:a.layout.overflow,axeBefore:b.axe.violations?.length,axeAfter:a.axe.violations?.length});
 }
}
fs.writeFileSync(path.join(out,'stage1-comparison.json'),JSON.stringify({base,head,paired:results.length,failures,results},null,2));
console.log('P2_STAGE1 '+JSON.stringify({pairs:results.length,beforeOverflow:results.filter(r=>r.beforeOverflow).length,afterOverflow:results.filter(r=>r.afterOverflow).length,failures:failures.map(f=>[f.id,f.rule])}));
for(const f of failures)console.log('P2_STAGE1_DETAIL '+JSON.stringify(f));
assert.equal(failures.length,0,'stage1 objective gates failed');
