'use strict';
const fs=require('node:fs'),cp=require('node:child_process'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const frozen='8f159840428928563addc8f3f5ff0cc5f98551c7',p1='8637a2fc2be5d33cb09000fe6ce10418738a9f11';
const git=(...args)=>cp.execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024}).trim();
const bytes=(ref,p)=>cp.execFileSync('git',['show',ref+':'+p],{maxBuffer:16*1024*1024});
const refs=['styles.css','retro-mechanical.css','ui-clarity.css','firebase-config.js','app-check-config.js','emoji-compat.js','app.js'];
const allowed=['index.html','tests/surface-text-contrast.cjs','tests/p0-capacity/staging-fingerprint.cjs','tests/p0-capacity/staging-fingerprint.test.cjs','tests/p2-visual-audit/integration-guard.cjs','tests/p2-visual-audit/integration-cache-browser.cjs','docs/P2-VISUAL-AUDIT.md','.github/workflows/p2-ui-ux-optimization.yml'];
const head=git('rev-parse','HEAD');assert.equal(head,process.env.GITHUB_SHA);
git('merge-base','--is-ancestor',frozen,head);git('merge-base','--is-ancestor',p1,head);
const changed=git('diff','--name-only',frozen,head).split('\n').filter(Boolean);assert.deepEqual(changed.sort(),allowed.sort(),'integration change scope');
let expected=bytes(frozen,'index.html').toString('utf8');
for(const name of refs){
 const blob=git('rev-parse',frozen+':'+name),b=fs.readFileSync(name);
 assert.equal(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),blob,'frozen asset bytes '+name);
 const attr=name.endsWith('.css')?'href':'src',pattern=new RegExp(attr+'="'+name.replaceAll('.','\\.')+'(?:\\?[^"]*)?"','g');
 assert.equal([...expected.matchAll(pattern)].length,1);
 expected=expected.replace(pattern,attr+'="'+name+'?v=git-'+blob+'"');
}
assert.equal(fs.readFileSync('index.html','utf8'),expected,'entry may change only seven content URL identities');
const {paths,sha256Manifest}=require('../p0-capacity/staging-fingerprint.cjs');
const assets=Object.fromEntries(paths.map(p=>[p,fs.readFileSync(p)]));
for(const path of paths.filter(p=>p!=='index.html'))assert.deepEqual(assets[path],bytes(frozen,path),'asset frozen '+path);
for(const path of ['firestore.rules','firebase.json','package.json','package-lock.json','tests/connection-recovery-browser.cjs'])assert.deepEqual(fs.readFileSync(path),bytes(p1,path),'P1 protected '+path);
// Retain the complete original P1 CSS prefix, not merely the v10 subsection.
const oldCss=bytes(p1,'ui-clarity.css'),newCss=assets['ui-clarity.css'];
assert.deepEqual(newCss.subarray(0,oldCss.length),oldCss,'historical P1 CSS prefix');
assert.match(newCss.subarray(oldCss.length).toString('utf8'),/^\s*\/\* P2-01 stage 1: UI-G-01\/G-02/,'P2 append boundary');
let expectedAudit=bytes(p1,'tests/surface-text-contrast.cjs').toString('utf8');
const oldAuditLine="expect(!css.includes('data-theme=\"panel\"'),'Unchanged mechanical style remains untouched by this patch');",newAuditLines="// The original v10 audit predates the authorized P2 mechanical overrides.\nconst p2Marker='/* P2-01 stage 1: UI-G-01/G-02';\nconst p2Start=css.indexOf(p2Marker);\nexpect(p2Start===-1||css.indexOf(p2Marker,p2Start+1)===-1,'P2 audit boundary must be unique');\nconst historicalCss=p2Start===-1?css:css.slice(0,p2Start);\nexpect(!historicalCss.includes('data-theme=\"panel\"'),'Historical mechanical style remains untouched by the original v10 patch');";
assert.equal(expectedAudit.split(oldAuditLine).length,2);
expectedAudit=expectedAudit.replace(oldAuditLine,()=>newAuditLines).replace('with mechanical style unchanged.','with original v10 mechanical scope protected; P2 rendered checks separate.');
assert.equal(fs.readFileSync('tests/surface-text-contrast.cjs','utf8'),expectedAudit,'only historical scope assertion adaptation allowed');
const manifest=sha256Manifest(assets),rulesSha256=crypto.createHash('sha256').update(fs.readFileSync('firestore.rules')).digest('hex');
const out=process.env.MOQI_PREFLIGHT_OUT;assert(out);fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/integration-manifest.json',JSON.stringify({head,frozen,p1,changed,manifest,rulesSha256,scope:'isolated only'},null,2));
console.log('P2_INT_GUARD '+JSON.stringify({head,frozen,p1,changed,assets:paths.length,entryReferences:refs.length,rulesSha256}));
