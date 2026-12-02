'use strict';
const cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const freeze='76bc142807bd4e5f4ab2675245991475494d8447',fixturePath='tests/connection-recovery-browser.cjs',expected='ca85249efdc59fa34e1a97141f7e1ba9bbba3040';
function frozenRecovery(){
 const buf=cp.execFileSync('git',['show',freeze+':'+fixturePath],{cwd:root,maxBuffer:2*1024*1024});
 const hash=crypto.createHash('sha1').update(Buffer.from('blob '+buf.length+'\0')).update(buf).digest('hex');
 assert.equal(hash,expected,'Frozen recovery fixture fingerprint mismatch');
 assert.equal(cp.execFileSync('git',['hash-object',fixturePath],{cwd:root,encoding:'utf8'}).trim(),'3dc34601207319fcbd18978b0a9dd53d71e61bf0','P1 recovery fixture changed');
 return buf.toString('utf8');
}
module.exports={frozenRecovery};
