'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.env.MOQI_PREFLIGHT_OUT,base='8637a2fc2be5d33cb09000fe6ce10418738a9f11',head=process.env.GITHUB_SHA,groups={before:{violations:{},incomplete:{}},after:{violations:{},incomplete:{}}},failures=[],coverage={pairs:0,lobby:0,managerClassic:0,namedLarge:0,progress:0,steps:0};
function add(side,r,type,v){const g=groups[side][type][v.id]??={observations:0,nodes:0,targets:{}};g.observations++;g.nodes+=v.nodes.length;for(const n of v.nodes){const k=JSON.stringify(n.target);const t=g.targets[k]??={count:0,example:r.id,summary:n.failureSummary};t.count++;}}
for(const batch of [1,2,3]){
 const read=side=>JSON.parse(fs.readFileSync(path.join(root,side,'batch'+batch,'manifest.json'),'utf8')),before=read('before'),after=read('after');
 assert.equal(before.productSha,base);assert.equal(after.productSha,head);assert.equal(before.toolSha,head);assert.equal(after.toolSha,head);assert.deepEqual(before.requestedTools,after.requestedTools);assert.equal(before.fixtureSha,after.fixtureSha);assert.equal(before.records.length,after.records.length);
 const old=new Map(before.records.map(r=>[r.id,r]));for(const a of after.records){const b=old.get(a.id);assert(b,a.id);coverage.pairs++;assert.deepEqual(a.viewport,b.viewport);
  if(a.scene.endsWith('lobby'))coverage.lobby++;
  if(a.scene==='manager-classic')coverage.managerClassic++;
  if(a.scene==='named-results'&&a.capacity>20)coverage.namedLarge++;
  if(a.layout.stage3?.track)coverage.progress++;
  if(a.layout.stage2?.steps?.length)coverage.steps++;
  for(const [side,r] of [['before',b],['after',a]]){assert.equal(r.axe.status,'scanned',r.id);for(const type of ['violations','incomplete'])for(const v of r.axe[type])add(side,r,type,v);}
  for(const type of ['violations','incomplete'])for(const v of a.axe[type])for(const n of v.nodes){
   const target=JSON.stringify(n.target);
   const semantic=(v.id==='aria-prohibited-attr'&&/\.progress|\.answer-stepper/.test(target))||(v.id==='scrollable-region-focusable'&&target.includes('.bank-list'))||(v.id==='listitem'&&a.scene==='named-results');
   const lobbyContrast=v.id==='color-contrast'&&a.scene.endsWith('lobby')&&/\.eyebrow|\.code-digits|\.share-link|\.room-theme-label/.test(target);
   if(semantic||lobbyContrast&&type==='violations'||process.env.MOQI_FINAL==='1'&&type==='violations')failures.push({id:a.id,type,rule:v.id,target:n.target,summary:n.failureSummary});
  }
 }
}
for(const [k,v] of Object.entries(coverage))assert(v,'missing coverage '+k);
const summarize=side=>Object.fromEntries(Object.entries(groups[side]).map(([type,rules])=>[type,Object.fromEntries(Object.entries(rules).map(([id,v])=>[id,{observations:v.observations,nodes:v.nodes,uniqueTargets:Object.keys(v.targets).length}]))]));
fs.writeFileSync(path.join(root,'a11y-triage.json'),JSON.stringify({base,head,coverage,groups,failures},null,2));
console.log('P2_A11Y_TRIAGE '+JSON.stringify({coverage,before:summarize('before'),after:summarize('after'),failures:failures.length}));
for(const f of failures)console.log('P2_A11Y_DETAIL '+JSON.stringify(f));
assert.equal(failures.length,0,'known accessibility targets and final confirmed axe violations must be resolved');
