'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.env.MOQI_PREFLIGHT_OUT,base='8637a2fc2be5d33cb09000fe6ce10418738a9f11',head=process.env.GITHUB_SHA,results=[],failures=[],coverage={T01Deck:0,T01FirstOption:0,T01Host:0,T01Guest:0,T02:0,T03:0,T03Waiting:0};
const fail=(id,rule,evidence)=>failures.push({id,rule,evidence});
for(const batch of [1,2,3]){
 const read=side=>JSON.parse(fs.readFileSync(path.join(out,side,'batch'+batch,'manifest.json'),'utf8')),before=read('before'),after=read('after');
 assert.equal(before.productSha,base);assert.equal(after.productSha,head);assert.equal(before.toolSha,head);assert.equal(after.toolSha,head);assert.equal(before.fixtureSha,after.fixtureSha);assert.deepEqual(before.requestedTools,after.requestedTools);
 const old=new Map(before.records.map(r=>[r.id,r]));assert.equal(old.size,after.records.length);
 for(const a of after.records){
  const b=old.get(a.id);assert(b,a.id);assert.deepEqual(a.viewport,b.viewport);assert.equal(a.browser,b.browser);const q=a.layout.stage3,o=b.layout.stage3;assert(q&&o);
  if(a.theme==='panel'&&a.viewport.width===320){
   coverage.T01Deck++;if(!q.deck||q.deck.display!=='none'||q.deck.rect.h!==0)fail(a.id,'T-01 inert deck',q.deck);
   if(a.scene==='choice'&&a.capacity===20){coverage.T01FirstOption++;coverage[a.role==='host'?'T01Host':'T01Guest']++;if(!q.option||q.scrollY!==0||q.option.rect.docTop<0||q.option.rect.docBottom>a.viewport.height+1)fail(a.id,'T-01 actual first viewport', {option:q.option,viewport:q.viewport,scrollY:q.scrollY,before:o.option});}
   if(q.timer&&(!q.digits||parseFloat(q.digits.font)<37))fail(a.id,'T-01 timer legibility',q.digits);
   if(q.controls.some(x=>x.rect.w<44||x.rect.h<44))fail(a.id,'T-01 control target',q.controls.filter(x=>x.rect.w<44||x.rect.h<44));
  }
  if(a.theme==='minimal'&&a.viewport.width===320&&q.rankRows.length){
   coverage.T02++;
   if(q.rankRows.length!==o.rankRows.length||q.rankRows.some((r,i)=>r.name!==o.rankRows[i].name||r.score!==o.rankRows[i].score||r.index!==o.rankRows[i].index))fail(a.id,'T-02 data or order changed',q.rankRows);
   const bad=q.rankRows.filter(r=>!r.scoreRect||r.scoreRect.right>a.viewport.width-12+0.5||r.scoreRect.left<12);if(bad.length)fail(a.id,'T-02 score safe edge',bad.slice(0,3));
  }
  if(a.theme==='panel'&&q.track){
   coverage.T03++;if(a.scene==='confirmed')coverage.T03Waiting++;
   const t=q.track,u=o.track;
   if(!u||!t.visible||!t.label||t.label!==u.label||t.inlineWidth!==u.inlineWidth||!(parseFloat(t.inlineWidth)>0)||!t.fill||t.fill.shadow!=='none'||t.fillOpacity!=='1'||t.fillFilter!=='none'||!(t.fill.rect.w>0))fail(a.id,'T-03 retain functional fill without glow',{before:u,after:t});
  }
  results.push({id:a.id,before:o,after:q});
 }
}
for(const [k,v] of Object.entries(coverage))if(!v)fail('matrix','missing '+k,v);
fs.writeFileSync(path.join(out,'stage3-comparison.json'),JSON.stringify({base,head,coverage,paired:results.length,failures,results},null,2));
console.log('P2_STAGE3 '+JSON.stringify({pairs:results.length,coverage,failures:failures.map(f=>[f.id,f.rule])}));for(const f of failures)console.log('P2_STAGE3_DETAIL '+JSON.stringify(f));assert.equal(failures.length,0,'stage3 objective gates failed');
