'use strict';
const assert=require('node:assert/strict'),cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),base='8637a2fc2be5d33cb09000fe6ce10418738a9f11',freeze='76bc142807bd4e5f4ab2675245991475494d8447';
const git=(...args)=>cp.execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:8*1024*1024}).trim();
assert.equal(git('rev-parse','HEAD'),process.env.GITHUB_SHA,'checkout mismatch');
git('merge-base','--is-ancestor',base,'HEAD');
const diff=git('diff','--name-only',base,'HEAD').split('\n').filter(Boolean);
assert(diff.length>0);
const stage2=['2','3','4'].includes(process.env.MOQI_STAGE),stage1=process.env.MOQI_STAGE==='1'||stage2;
for(const f of diff)assert(f.startsWith('tests/p2-visual-audit/')||f==='docs/P2-VISUAL-AUDIT.md'||f==='.github/workflows/p2-ui-ux-optimization.yml'||(stage1&&f==='ui-clarity.css')||(stage2&&f==='app.js'),'preflight forbids unauthorized change: '+f);
if(stage1)assert(diff.includes('ui-clarity.css'),'stage1 missing CSS');
const files=['app.js','index.html','styles.css','retro-mechanical.css','ui-clarity.css','cozy-3d.css','emoji-compat.js','assets/white-dog-hd.svg','assets/white-dog-pixel-hd.svg','assets/white-dog.webp','firestore.rules','firebase-config.js','app-check-config.js','firebase.json','package.json','package-lock.json','tests/connection-recovery-browser.cjs','tests/host-create-browser.cjs','tests/browser-contrast.cjs'];
if(stage2){let expected=cp.execFileSync('git',['show',base+':app.js'],{cwd:root,encoding:'utf8',maxBuffer:2*1024*1024});for(const [old,next] of [["<span class=\"rank-name\">${esc(p.name)}","<span class=\"rank-name\" tabindex=\"0\">${esc(p.name)}"],["<strong class=\"named-vote-player\">'+esc(p.name)","<strong class=\"named-vote-player\" tabindex=\"0\">'+esc(p.name)"]]){assert.equal(expected.split(old).length,2);expected=expected.replace(old,()=>next);}assert.equal(fs.readFileSync(path.join(root,'app.js'),'utf8'),expected,'app.js must differ by exactly two tabindex attributes');}
const hashes={};for(const f of files){const actual=git('hash-object',f),expected=git('rev-parse',base+':'+f);assert.equal(actual,(stage1&&f==='ui-clarity.css'||stage2&&f==='app.js')?git('rev-parse','HEAD:'+f):expected,f);hashes[f]=actual;}
assert.equal(hashes['tests/connection-recovery-browser.cjs'],'3dc34601207319fcbd18978b0a9dd53d71e61bf0');assert.equal(git('rev-parse',freeze+':tests/connection-recovery-browser.cjs'),'ca85249efdc59fa34e1a97141f7e1ba9bbba3040');
require('./fixture.cjs').frozenRecovery();
assert.equal(process.env.MOQI_PRODUCT_SHA,stage1?process.env.GITHUB_SHA:base);
const out=process.env.MOQI_PREFLIGHT_OUT;assert(out);fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'preflight.json'),JSON.stringify({base,freeze,toolSha:process.env.GITHUB_SHA,changedPaths:diff,hashes,status:'protected-files-and-frozen-fixture-verified'},null,2));
console.log('P2_PREFLIGHT '+JSON.stringify({base,toolSha:process.env.GITHUB_SHA,files:files.length,changedPaths:diff}));
