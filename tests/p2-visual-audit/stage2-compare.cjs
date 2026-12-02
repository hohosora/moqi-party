'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.env.MOQI_PREFLIGHT_OUT,base='8637a2fc2be5d33cb09000fe6ce10418738a9f11',head=process.env.GITHUB_SHA,results=[],failures=[],coverage={G03:0,G04:0,G05:0,G06:0,G07:0,G09:0,focus:0,focusRanking:0,focusNamed:0,clippedFocus:0};
const fail=(id,rule,evidence)=>failures.push({id,rule,evidence});
for(const batch of [1,2,3]){
 const read=side=>JSON.parse(fs.readFileSync(path.join(out,side,'batch'+batch,'manifest.json'),'utf8')),before=read('before'),after=read('after');
 assert.equal(before.productSha,base);assert.equal(after.productSha,head);assert.equal(before.toolSha,head);assert.equal(after.toolSha,head);assert.equal(before.fixtureSha,after.fixtureSha);assert.deepEqual(before.requestedTools,after.requestedTools);
 const old=new Map(before.records.map(r=>[r.id,r]));assert.equal(old.size,after.records.length);
 for(const a of after.records){
  const b=old.get(a.id);assert(b,a.id);assert.equal(b.browser,a.browser);assert.deepEqual(b.viewport,a.viewport);const q=a.layout.stage2,o=b.layout.stage2,s=a.layout.stage1;assert(q&&o&&s);
  if(a.layout.overflow)fail(a.id,'G-08 page overflow',a.layout.documentWidth);if(s.overflow.length)fail(a.id,'G-08 element overflow',s.overflow);
  if(s.guide&&(!s.guide.hit.hit||+s.guide.z<=+s.backdrop.z||s.backdrop.color!=='rgba(0, 0, 0, 0.6)'||s.backdrop.pointerEvents!=='none'||s.sticky?.position==='sticky'))fail(a.id,'G-01/G-02 regression',s.guide);
  if(a.scene==='long-choice'&&(s.optionText!==b.layout.stage1.optionText||!/[A-Z]{50}/.test(s.optionText||'')))fail(a.id,'G-08 text integrity',s.optionText);
  if(a.theme==='party'&&a.viewport.width===320&&a.scene==='host-controls'&&(!s.panel||s.panel.rect.right+4>a.viewport.width+1))fail(a.id,'T-04 regression',s.panel);
  if(q.steps.length){coverage.G03++;const active=q.steps.filter(x=>x.current==='step'),rest=q.steps.filter(x=>x.current!=='step');if(active.length!==1||rest.some(x=>x.shadow!=='none'||Number(x.opacity)!==1)||active.some(x=>x.outline==='none'||Number(x.weight)<900||x.contrast!==null&&x.contrast<4.5)||rest.some(x=>x.contrast!==null&&x.contrast<4.5))fail(a.id,'G-03',q.steps);}
  if(q.edit.length){coverage.G04++;if(q.edit.some(x=>x.rect.w<44||x.rect.h<44))fail(a.id,'G-04',q.edit);}
  if(a.scene.startsWith('manager-')&&a.viewport.width===320){coverage.G05++;if(q.tabs.length!==3||q.tabs.some(x=>x.scrollWidth>x.clientWidth+1||x.rect.h<44)||new Set(q.tabs.map(x=>Math.round(x.rect.top))).size!==3)fail(a.id,'G-05',q.tabs);}
  if(q.tips.length){coverage.G06++;const hits=a.axe.violations.filter(v=>v.id==='color-contrast').flatMap(v=>v.nodes).filter(n=>JSON.stringify(n.target).includes('vote-tip'));if(hits.length)fail(a.id,'G-06 axe contrast',hits);}
  if(a.scene.endsWith('-lobby')&&a.viewport.width<=390){coverage.G07++;if(q.themes.length!==3||q.themes.some(x=>x.rect.w<44||x.rect.h<44||x.rect.right>a.viewport.width+1))fail(a.id,'G-07',q.themes);}
  if(q.names.length){coverage.G09++;if(q.names.length!==o.names.length||q.rankRows!==o.rankRows||q.namedRows!==o.namedRows||q.names.some((n,i)=>n.text!==o.names[i].text||n.whiteSpace!=='nowrap'||n.textOverflow!=='ellipsis'||n.tabIndex!==0))fail(a.id,'G-09 name integrity',{count:q.names.length,before:o.names.length,bad:q.names.filter((n,i)=>n.text!==o.names[i]?.text||n.whiteSpace!=='nowrap'||n.textOverflow!=='ellipsis'||n.tabIndex!==0).slice(0,3)});const expectedKinds=[...(q.rankRows?['ranking']:[]),...(q.namedRows?['named']:[])];if(JSON.stringify(q.nameFocusChecks.map(x=>x.kind))!==JSON.stringify(expectedKinds))fail(a.id,'G-09 focus coverage',q.nameFocusChecks);for(const check of q.nameFocusChecks){coverage.focus++;coverage[check.kind==='ranking'?'focusRanking':'focusNamed']++;if(check.wasClipped)coverage.clippedFocus++;if(!check.focused||!check.connected||check.whiteSpace!=='normal'||!q.names.some(n=>n.text===check.fullText))fail(a.id,'G-09 focus expansion',check);}}
  results.push({id:a.id,before:o,after:q,axeBefore:b.axe.violations?.length,axeAfter:a.axe.violations?.length});
 }
}
for(const [k,v] of Object.entries(coverage))if(!v)fail('matrix','missing '+k,v);
fs.writeFileSync(path.join(out,'stage2-comparison.json'),JSON.stringify({base,head,coverage,paired:results.length,failures,results},null,2));
console.log('P2_STAGE2 '+JSON.stringify({pairs:results.length,coverage,failures:failures.map(f=>[f.id,f.rule])}));for(const f of failures)console.log('P2_STAGE2_DETAIL '+JSON.stringify(f));assert.equal(failures.length,0,'stage2 objective gates failed');
