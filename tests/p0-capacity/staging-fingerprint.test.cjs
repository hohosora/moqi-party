'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {paths,makeStaging,verifyReadback,sha256Manifest}=require('./staging-fingerprint.cjs');
const hash=b=>createHash('sha256').update(b).digest('hex');
function fixture(){
 const sourceAssets=Object.fromEntries(paths.map(p=>[p,Buffer.from('fixture '+p)]));
 sourceAssets['app.js']=Buffer.from('const P3_PUBLIC_CAPACITY=20;\nconst marker=1;');
 sourceAssets['index.html']=Buffer.from('<link rel="stylesheet" href="styles.css?v=old"><link rel="stylesheet" href="retro-mechanical.css?v=old"><link rel="stylesheet" href="ui-clarity.css?v=old"><script src="firebase-config.js"></script><script src="app-check-config.js?v=old"></script><script src="emoji-compat.js?v=old"></script><script src="app.js?v=old"></script>');
 sourceAssets['firebase-config.js']=Buffer.from('production-public-key');
 sourceAssets['app-check-config.js']=Buffer.from('production-public-site-key');
 const config={apiKey:'synthetic-staging-key',authDomain:'moqi-party-staging.firebaseapp.com',projectId:'moqi-party-staging',storageBucket:'moqi-party-staging.appspot.com',messagingSenderId:'608129531009',appId:'1:608129531009:web:abcdef'};
 const siteKey='synthetic-staging-site-key-123';
 return {sourceSha:'a'.repeat(40),sourceAssets,capacity:30,config,siteKey,
 approvedConfigSha256:hash('window.GAME_FIREBASE_CONFIG = '+JSON.stringify(config)+';\n'),
 approvedAppCheckSha256:hash('window.GAME_APP_CHECK_SITE_KEY = '+JSON.stringify(siteKey)+';\n')};
}
test('only four allowlisted assets change, all three capacity builds remain distinct',()=>{
 const a=fixture(),before=sha256Manifest(a.sourceAssets),out=[20,30,50].map(capacity=>makeStaging({...a,capacity}));
 assert.equal(new Set(out.map(x=>x.manifest.files['app.js'].sha256)).size,3);
 for(const b of out){
  assert.match(b.assets['app.js'].toString(),new RegExp('P3_PUBLIC_CAPACITY='+b.manifest.capacity+';'));
  assert.equal(b.manifest.project,'moqi-party-staging');
  assert.equal(Object.keys(b.manifest.files).length,paths.length);
  for(const p of paths.filter(p=>!['app.js','index.html','firebase-config.js','app-check-config.js'].includes(p)))assert.deepEqual(b.manifest.files[p],before[p]);
  assert.ok(!JSON.stringify(b.manifest).includes(a.config.apiKey));
  assert.ok(!JSON.stringify(b.manifest).includes(a.siteKey));
 }
 assert.deepEqual(sha256Manifest(a.sourceAssets),before);
});
test('reject production identity, key reuse, missing independently approved hashes, and unknown config fields',()=>{
 let a=fixture();a.config.projectId='moqi-party';assert.throws(()=>makeStaging(a),/not staging/);
 a=fixture();a.config.apiKey='production-public-key';assert.throws(()=>makeStaging(a),/must differ/);
 a=fixture();a.siteKey='production-public-site-key';assert.throws(()=>makeStaging(a),/must differ/);
 a=fixture();a.approvedConfigSha256='0'.repeat(64);assert.throws(()=>makeStaging(a),/fingerprint mismatch/);
 a=fixture();a.config.privateKey='invalid';assert.throws(()=>makeStaging(a),/unexpected config/);
});
test('reject wrong capacity, missing or duplicate marker and unexpected paths',()=>{
 let a=fixture();a.capacity=40;assert.throws(()=>makeStaging(a),/invalid capacity/);
 a=fixture();a.sourceAssets['app.js']=Buffer.from('const P3_PUBLIC_CAPACITY=50;');assert.throws(()=>makeStaging(a),/exactly one/);
 a=fixture();a.sourceAssets['index.html']=Buffer.concat([a.sourceAssets['index.html'],Buffer.from('<script src="app.js"></script>')]);assert.throws(()=>makeStaging(a),/duplicate script/);
 a=fixture();a.sourceAssets['secret.json']=Buffer.from('fixture');assert.throws(()=>makeStaging(a),/allowlist/);
});
test('readback detects stale cache and one-byte asset drift without exposing asset contents',()=>{
 const a=fixture(),b=makeStaging(a);assert.equal(verifyReadback(b.manifest,b.assets).matches,true);
 const stale={...b.assets,'app.js':a.sourceAssets['app.js']};
 assert.deepEqual(verifyReadback(b.manifest,stale),{matches:false,mismatches:['app.js']});
 const drift={...b.assets,'assets/white-dog.webp':Buffer.concat([b.assets['assets/white-dog.webp'],Buffer.from([0])])};
 assert.deepEqual(verifyReadback(b.manifest,drift),{matches:false,mismatches:['assets/white-dog.webp']});
 delete drift['index.html'];assert.throws(()=>verifyReadback(b.manifest,drift),/allowlist/);
});

test('all seven linked assets use actual staged content identities; CSS drift changes only the corresponding URL and manifest',()=>{
 const a=fixture(),first=makeStaging(a);
 const names=['styles.css','retro-mechanical.css','ui-clarity.css','firebase-config.js','app-check-config.js','emoji-compat.js','app.js'];
 const tag=(out,name)=>out.assets['index.html'].toString().match(new RegExp((name.endsWith('.css')?'href':'src')+'="('+name.replaceAll('.','\\.')+'\\?v=staging-[0-9a-f]{20})"'))?.[1];
 for(const name of names)assert.equal(tag(first,name),name+'?v=staging-'+hash(first.assets[name]).slice(0,20));
 const changed={...a,sourceAssets:{...a.sourceAssets,'ui-clarity.css':Buffer.from('updated CSS only')}};
 const second=makeStaging(changed);
 for(const name of names)assert.equal(tag(second,name)===tag(first,name),name!=='ui-clarity.css');
 assert.deepEqual(verifyReadback(second.manifest,{...second.assets,'ui-clarity.css':first.assets['ui-clarity.css']}),{matches:false,mismatches:['ui-clarity.css']});
 assert.deepEqual(verifyReadback(first.manifest,second.assets),{matches:false,mismatches:['index.html','ui-clarity.css']});
 assert.equal(verifyReadback(first.manifest,first.assets).matches,true);
});
test('missing and duplicate stylesheet references fail closed',()=>{
 let a=fixture();a.sourceAssets['index.html']=Buffer.from(a.sourceAssets['index.html'].toString().replace('<link rel="stylesheet" href="ui-clarity.css?v=old">',''));
 assert.throws(()=>makeStaging(a),/missing or duplicate stylesheet/);
 a=fixture();a.sourceAssets['index.html']=Buffer.concat([a.sourceAssets['index.html'],Buffer.from('<link rel="stylesheet" href="ui-clarity.css?v=other">')]);
 assert.throws(()=>makeStaging(a),/missing or duplicate stylesheet/);
});
