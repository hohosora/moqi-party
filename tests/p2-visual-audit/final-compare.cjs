'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.MOQI_PREFLIGHT_OUT,base='8637a2fc2be5d33cb09000fe6ce10418738a9f11',head=process.env.GITHUB_SHA,failures=[],coverage={pairs:0,keyboard:0,tutorialFinal:0,tutorialComplete:0,motion:0,targets:0,contrast:0,unknownDelivery:0,confirmedDelivery:0},axe={before:{violations:{},incomplete:{}},after:{violations:{},incomplete:{}}},manual=[];
function fail(id,rule,evidence){failures.push({id,rule,evidence})}
for(const batch of [1,2,3]){
 const dir=side=>path.join(root,side,'batch'+batch),read=side=>JSON.parse(fs.readFileSync(path.join(dir(side),'manifest.json'),'utf8')),before=read('before'),after=read('after');
 assert.equal(before.productSha,base);assert.equal(after.productSha,head);assert.equal(before.toolSha,head);assert.equal(after.toolSha,head);assert.equal(before.fixtureSha,after.fixtureSha);assert.deepEqual(before.requestedTools,after.requestedTools);
 const old=new Map(before.records.map(r=>[r.id,r]));assert.equal(old.size,after.records.length);
 for(const [side,m] of [['before',before],['after',after]])for(const r of m.records)for(const type of ['violations','incomplete'])for(const v of r.axe[type]){const group=axe[side][type][v.id]??={observations:0,nodes:0,targets:{}};group.observations++;group.nodes+=v.nodes.length;for(const n of v.nodes){const k=JSON.stringify(n.target);const t=group.targets[k]??={count:0,example:r.id,summary:n.failureSummary};t.count++;}}
 for(const a of after.records){
  const b=old.get(a.id);assert(b,a.id);assert.deepEqual(a.viewport,b.viewport);assert.equal(a.browser,b.browser);coverage.pairs++;
  const q=a.layout.final,s=a.layout.stage1;assert(q&&s);
  if(a.layout.overflow||s.overflow.length)fail(a.id,'horizontal overflow',{page:a.layout.overflow,elements:s.overflow});
  if(q.guide){if(!s.guide?.hit?.hit||q.backdrop!=='rgba(0, 0, 0, 0.6)'||+s.guide.z<=+s.backdrop.z||s.sticky?.position==='sticky')fail(a.id,'tutorial guide layering',s);for(const x of s.guide?.controls||[])if(x.hit.visible&&!x.hit.hit)fail(a.id,'covered tutorial control',x);}
  if(a.scene==='tutorial-final'){coverage.tutorialFinal++;if(q.guide!=='final'||q.phase!=='finished')fail(a.id,'final tutorial missing',q);}
  if(a.scene==='tutorial-complete'){coverage.tutorialComplete++;if(q.guide||q.focusTargets||q.backdrop==='rgba(0, 0, 0, 0.6)'||q.phase!=='finished')fail(a.id,'tutorial cleanup',q);}
  coverage.motion++;if(!q.motion.matched||q.motion.violations.length)fail(a.id,'reduced-motion',q.motion);
  coverage.targets+=q.primary.length;const small=q.primary.filter(x=>!x.disabled&&(x.w<43.99||x.h<43.99));if(small.length)fail(a.id,'44px primary target',small);
  for(const x of q.contrast||[]){if(x.blocked?.length)fail(a.id,'contrast text obscured',x);if(!x.samples||x.min===null){manual.push({id:a.id,rule:'contrast unresolved',evidence:x});continue;}coverage.contrast++;if(x.min<4.5)fail(a.id,'rendered foreground/background contrast',x);}
  if(['sending','delivery-unknown','reload-pending-absent-unknown'].includes(a.scene)){coverage.unknownDelivery++;if(!q.delivery||q.delivery.includes('答案已成功送達'))fail(a.id,'premature success',q.delivery);}
  if(['confirmed','delivery-confirmed'].includes(a.scene)){coverage.confirmedDelivery++;if(!q.delivery?.includes('答案已成功送達'))fail(a.id,'missing confirmed feedback',q.delivery);}
 }
 if(batch!==3){const readKeys=side=>fs.readFileSync(path.join(dir(side),'keyboard.jsonl'),'utf8').trim().split('\n').map(JSON.parse);const k=readKeys('after'),o=readKeys('before');assert.deepEqual(k.map(x=>x.id),o.map(x=>x.id));for(const x of k){coverage.keyboard++;const f=x.trace.at(-1);if(!x.found||!f.hit||!f.focusVisible)fail(x.id,'keyboard reach/focus-visible',x);}}
}
for(const [k,v] of Object.entries(coverage))if(!v)fail('matrix','missing '+k,v);
if(coverage.tutorialFinal!==15||coverage.tutorialComplete!==15)fail('matrix','complete tutorial coverage',coverage);
const summarize=side=>Object.fromEntries(Object.entries(axe[side]).map(([type,groups])=>[type,Object.fromEntries(Object.entries(groups).map(([id,v])=>[id,{observations:v.observations,nodes:v.nodes,uniqueTargets:Object.keys(v.targets).length}]))]));
fs.writeFileSync(path.join(root,'final-a11y-report.json'),JSON.stringify({base,head,coverage,axe,manual,failures},null,2));
console.log('P2_FINAL '+JSON.stringify({coverage,axe:{before:summarize('before'),after:summarize('after')},manual:manual.length,failures:failures.map(f=>[f.id,f.rule])}));for(const f of failures)console.log('P2_FINAL_DETAIL '+JSON.stringify(f));assert.equal(failures.length,0,'final targeted gates failed');
