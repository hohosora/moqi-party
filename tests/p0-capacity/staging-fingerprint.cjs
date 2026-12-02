'use strict';
// Offline only. Does not read cloud, deploy, write files, invoke Firebase or grant authorization.
// The caller must independently establish the source commit and approved staging Web App/key.
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const paths=Object.freeze(['.nojekyll','index.html','app.js','firebase-config.js','app-check-config.js','emoji-compat.js','styles.css','retro-mechanical.css','ui-clarity.css','cozy-3d.css','assets/white-dog-hd.svg','assets/white-dog-pixel-hd.svg','assets/white-dog.webp']);
const configFields=['apiKey','authDomain','projectId','storageBucket','messagingSenderId','appId'];
const hash=b=>createHash('sha256').update(b).digest('hex');
function checkedAssets(assets){
 assert.ok(assets&&Object.keys(assets).sort().join('|')===[...paths].sort().join('|'),'asset allowlist mismatch');
 for(const path of paths)assert.ok(Buffer.isBuffer(assets[path]),'expected bytes: '+path);
 return Object.fromEntries(paths.map(path=>[path,Buffer.from(assets[path])]));
}
function sha256Manifest(assets){
 const copy=checkedAssets(assets);
 return Object.fromEntries([...paths].sort().map(path=>[path,{bytes:copy[path].length,sha256:hash(copy[path])}]));
}
function exactReplace(s,oldValue,newValue){
 assert.equal(s.split(oldValue).length,2,'expected exactly one approved source marker');
 return s.replace(oldValue,newValue);
}
function makeStaging({sourceSha,sourceAssets,capacity,config,siteKey,approvedConfigSha256,approvedAppCheckSha256}){
 assert.match(sourceSha,/^[0-9a-f]{40}$/,'source commit required');
 assert.ok([20,30,50].includes(capacity),'invalid capacity');
 const assets=checkedAssets(sourceAssets),original=sha256Manifest(assets);
 assert.ok(config&&Object.keys(config).sort().join('|')===[...configFields].sort().join('|'),'unexpected config fields');
 for(const key of configFields)assert.ok(typeof config[key]==='string'&&/^[A-Za-z0-9_.:-]+$/.test(config[key]),'invalid public config field');
 assert.ok(config.projectId==='moqi-party-staging'&&config.authDomain==='moqi-party-staging.firebaseapp.com','not staging project');
 assert.ok(config.messagingSenderId==='608129531009'&&/^1:608129531009:web:[a-f0-9]+$/i.test(config.appId),'staging app identity mismatch');
 assert.ok(['moqi-party-staging.appspot.com','moqi-party-staging.firebasestorage.app'].includes(config.storageBucket),'staging bucket mismatch');
 assert.ok(typeof siteKey==='string'&&/^[A-Za-z0-9_-]{20,200}$/.test(siteKey),'invalid public App Check site key');
 assert.ok(!assets['firebase-config.js'].toString().includes(config.apiKey),'staging key must differ from source');
 assert.ok(!assets['app-check-config.js'].toString().includes(siteKey),'staging site key must differ from source');
 // The two approved hashes must come from an independent owner readback, not this builder.
 const configBytes=Buffer.from('window.GAME_FIREBASE_CONFIG = '+JSON.stringify(Object.fromEntries(configFields.map(k=>[k,config[k]])))+';\n');
 const appCheckBytes=Buffer.from('window.GAME_APP_CHECK_SITE_KEY = '+JSON.stringify(siteKey)+';\n');
 assert.match(approvedConfigSha256,/^[0-9a-f]{64}$/,'approved config fingerprint required');
 assert.match(approvedAppCheckSha256,/^[0-9a-f]{64}$/,'approved App Check fingerprint required');
 assert.ok(hash(configBytes)===approvedConfigSha256&&hash(appCheckBytes)===approvedAppCheckSha256,'approved configuration fingerprint mismatch');
 const app=exactReplace(assets['app.js'].toString('utf8'),'const P3_PUBLIC_CAPACITY=20;','const P3_PUBLIC_CAPACITY='+capacity+';');
 assets['app.js']=Buffer.from(app);
 assets['firebase-config.js']=configBytes;
 assets['app-check-config.js']=appCheckBytes;
 // Fresh content identities for every stylesheet/script actually linked by the entry.
 // Unlinked assets stay in the full byte manifest; do not introduce new CSS.
 let index=assets['index.html'].toString('utf8');
 for(const name of ['styles.css','retro-mechanical.css','ui-clarity.css','firebase-config.js','app-check-config.js','emoji-compat.js','app.js']){
  const attr=name.endsWith('.css')?'href':'src';
  const pattern=new RegExp(attr+'="'+name.replaceAll('.','\\.')+'(?:\\?[^"]*)?"','g');
  const hits=[...index.matchAll(pattern)];
  assert.equal(hits.length,1,'missing or duplicate '+(attr==='src'?'script':'stylesheet')+' tag: '+name);
  index=index.replace(pattern,attr+'="'+name+'?v=staging-'+hash(assets[name]).slice(0,20)+'"');
 }
 assets['index.html']=Buffer.from(index);
 const files=sha256Manifest(assets);
 for(const path of paths)if(!['app.js','index.html','firebase-config.js','app-check-config.js'].includes(path))assert.deepEqual(files[path],original[path],'unexpected asset change');
 return {assets,manifest:{schema:'moqi-staging-assets-v1',project:'moqi-party-staging',sourceSha,capacity,files}};
}
// Compare complete allowlisted bytes supplied by an independently authorized live reader.
// A matching byte manifest is not proof of server Rules, admission flags or real App Check.
function verifyReadback(manifest,liveAssets){
 assert.ok(manifest&&manifest.schema==='moqi-staging-assets-v1'&&manifest.project==='moqi-party-staging','invalid staging manifest');
 const actual=sha256Manifest(liveAssets);
 assert.ok(manifest.files&&Object.keys(manifest.files).sort().join('|')===Object.keys(actual).sort().join('|'),'manifest path mismatch');
 const mismatches=Object.keys(actual).filter(path=>actual[path].bytes!==manifest.files[path]?.bytes||actual[path].sha256!==manifest.files[path]?.sha256);
 return {matches:mismatches.length===0,mismatches};
}
module.exports={paths,sha256Manifest,makeStaging,verifyReadback};
