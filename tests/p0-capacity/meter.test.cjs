'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'meter.js'),'utf8');
test('RESET, resume, ambiguous reopen, remove/readd and multiple targets are classified separately',()=>{
 const c=vm.createContext({});vm.runInContext(source,c);
 const send=(s,d)=>c.onWire('x',["RPC 'Listen' stream "+s+" sending:",d]);
 const recv=(s,d)=>c.onWire('x',["RPC 'Listen' stream "+s+" received:",d]);
 const target=(id,resumeToken)=>({addTarget:{targetId:id,documents:{documents:['d']},...(resumeToken?{resumeToken}:{})}});
 const doc=(ids,version='v1')=>({documentChange:{document:{name:'d',updateTime:version},targetIds:ids}});
 send('s1',target(1));recv('s1',doc([1]));
 recv('s1',{targetChange:{targetChangeType:'RESET',targetIds:[1]}});recv('s1',doc([1]));
 send('s2',target(1,'token'));recv('s2',doc([1]));
 send('s3',target(1));recv('s3',doc([1]));
 recv('s3',{documentRemove:{document:'d',removedTargetIds:[1]}});recv('s3',doc([1]));
 send('s3',target(2));recv('s3',doc([1,2],'v2'));
 recv('s3',doc([99]));recv('s3',doc([]));
 send('s3',{removeTarget:1});send('s3',target(1));recv('s3',doc([1],'v2'));
 const v=c.capacity;
 assert.equal(v.listenDocument,9);assert.equal(v.targetDeliveries,9);
 assert.equal(v.firstOrChangedTarget,4);assert.equal(v.sameTargetReplay,1);
 assert.equal(v.resumedTargetReplay,1);assert.equal(v.ambiguousTargetReplay,1);
 assert.equal(v.readdedTargetVersion,1);assert.equal(v.unknownTargetDelivery,1);assert.equal(v.unassignedMessages,1);
 assert.equal(v.resumeOpens,1);
});
test('zero COUNT is explicit and sent/received are separate',()=>{
 const c=vm.createContext({});vm.runInContext(source,c);
 assert.equal(c.capacity.aggregationSent,0);assert.equal(c.capacity.aggregations,0);
 c.onWire('x',["Sending RPC 'RunAggregationQuery' id:",{}]);
 c.onWire('x',["Received RPC 'RunAggregationQuery' id:",{}]);
 assert.equal(c.capacity.aggregationSent,1);assert.equal(c.capacity.aggregations,1);
});

test('P1 controlled reload preserves counters and begins fresh targets',()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 function load(){
  let hide;const c=vm.createContext({__capacityPersist:true,location:{origin:'http://127.0.0.1:18159'},sessionStorage:storage,addEventListener:(event,fn)=>{if(event==='pagehide')hide=fn;}});
  vm.runInContext(source,c);return {c,hide};
 }
 const delivery=(c,s)=>{
  c.onWire('x',["RPC 'Listen' stream "+s+" sending:",{addTarget:{targetId:1,documents:{documents:['d']}}}]);
  c.onWire('x',["RPC 'Listen' stream "+s+" received:",{documentChange:{document:{name:'d',updateTime:'v1'},targetIds:[1]}}]);
 };
 let {c,hide}=load();delivery(c,'s1');c.addCount('confirmedAckAtBarrier');
 assert.equal(c.capacityGeneration(),0);c.capacityCheckpoint();c.addCount('batchGet',2);hide();
 ({c,hide}=load());assert.equal(c.capacityGeneration(),1);assert.equal(c.capacity.confirmedAckAtBarrier,1);assert.equal(c.capacity.batchGet,2);
 delivery(c,'s2');assert.equal(c.capacity.firstOrChangedTarget,2);assert.equal(c.capacity.targetDeliveries,2);
 c.capacityCheckpoint();hide();({c}=load());assert.equal(c.capacityGeneration(),2);assert.equal(c.capacity.firstOrChangedTarget,2);
});
test('invalid checkpoint fails closed; P0 does not access storage',()=>{
 const c=vm.createContext({__capacityPersist:true,location:{origin:'http://127.0.0.1:18159'},sessionStorage:{getItem:()=>JSON.stringify({generation:1,counters:{listenDocument:-1}})}});
 vm.runInContext(source,c);assert.equal(c.capacityPersistenceFailed,true);
 const old=vm.createContext({sessionStorage:{getItem(){throw Error('must not access');}}});vm.runInContext(source,old);
 assert.equal(old.capacity.listenDocument,0);assert.equal(old.capacityPersistenceFailed,undefined);
});
