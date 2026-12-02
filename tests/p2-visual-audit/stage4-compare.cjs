'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.env.MOQI_PREFLIGHT_OUT,base='8637a2fc2be5d33cb09000fe6ce10418738a9f11',head=process.env.GITHUB_SHA,results=[],failures=[],coverage={D01:0,D01Host:0,D01Guest:0,D01Waiting:0,D02:0,D02First:0,D02Cap20:0,D02Cap30:0,D02Cap50:0,D03:0,D03Inputs:0,exempt:0};
const fail=(id,rule,evidence)=>failures.push({id,rule,evidence});
for(const batch of [1,2,3]){
 const read=side=>JSON.parse(fs.readFileSync(path.join(out,side,'batch'+batch,'manifest.json'),'utf8')),before=read('before'),after=read('after');
 assert.equal(before.productSha,base);assert.equal(after.productSha,head);assert.equal(before.toolSha,head);assert.equal(after.toolSha,head);assert.equal(before.fixtureSha,after.fixtureSha);assert.deepEqual(before.requestedTools,after.requestedTools);
 const old=new Map(before.records.map(r=>[r.id,r]));assert.equal(old.size,after.records.length);
 for(const a of after.records){
  const b=old.get(a.id);assert(b,a.id);assert.deepEqual(a.viewport,b.viewport);assert.equal(a.browser,b.browser);const q=a.layout.stage4,o=b.layout.stage4;assert(q&&o);
  if(a.viewport.width>=1024){
   if(q.screen==='voting'&&!q.guide&&q.vote&&q.question){coverage.D01++;coverage[a.role==='host'?'D01Host':'D01Guest']++;if(a.scene==='confirmed')coverage.D01Waiting++;
    const left=[q.question,q.timer,q.sync].filter(Boolean);if(q.mainDisplay!=='grid'||left.length!==3||left.some(r=>r.right+8>q.vote.left)||q.vote.w<300||Math.abs(q.question.top-q.vote.top)>180||q.submit&&q.submit.left<q.vote.left-2)fail(a.id,'D-01 actual two-column geometry',q);
   }
   if(q.screen==='finished'&&q.rows.length){coverage.D02++;coverage['D02Cap'+a.capacity]++;const data=x=>x.rows.map(({index,name,score})=>({index,name,score}));if(q.rows.length!==a.capacity||JSON.stringify(data(q))!==JSON.stringify(data(o))||q.rankDisplay!=='grid'||q.rankColumns.split(' ').length!==(a.viewport.width>=1280?3:2))fail(a.id,'D-02 rank data and grid',q);
    for(let i=1;i<q.rows.length;i++){const x=q.rows[i-1].rect,y=q.rows[i].rect;if(y.top<x.top-1||Math.abs(y.top-x.top)<1&&y.left<=x.left)fail(a.id,'D-02 row-major order',{i,x,y});}
    if(a.viewport.width===1440&&['finished','finished-top'].includes(a.scene)){coverage.D02First++;if(q.scrollY!==0||q.listScroll!==0||q.fullyVisible<15)fail(a.id,'D-02 first viewport >=15 complete rows',{visible:q.fullyVisible,scrollY:q.scrollY,listScroll:q.listScroll,rank:q.rank,before:o.fullyVisible});}
   }
   if(q.screen==='manager'){coverage.D03++;if(q.main.w<800||q.main.w>960||q.main.w<=o.main.w||JSON.stringify(q.bankTabs)!==JSON.stringify(o.bankTabs))fail(a.id,'D-03 manager width',q);if(q.inputs.length){coverage.D03Inputs++;if(q.inputs.length!==4||q.inputs.some((x,i)=>x.id!==o.inputs[i]?.id||x.rect.w<=o.inputs[i].rect.w))fail(a.id,'D-03 actual input width',q.inputs);}}
   if(['home','how-to-play','join','host-choice','custom-setup','custom-lobby','lobby','tutorial-submit'].includes(a.scene)){coverage.exempt++;if(Math.abs(q.main.w-o.main.w)>1||q.mainDisplay!==o.mainDisplay)fail(a.id,'desktop exempt screen layout', {before:o.main,after:q.main});}
  }
  results.push({id:a.id,before:o,after:q});
 }
}
for(const [k,v] of Object.entries(coverage))if(!v)fail('matrix','missing '+k,v);
fs.writeFileSync(path.join(out,'stage4-comparison.json'),JSON.stringify({base,head,coverage,paired:results.length,failures,results},null,2));console.log('P2_STAGE4 '+JSON.stringify({pairs:results.length,coverage,failures:failures.map(f=>[f.id,f.rule])}));for(const f of failures)console.log('P2_STAGE4_DETAIL '+JSON.stringify(f));assert.equal(failures.length,0,'stage4 objective gates failed');
