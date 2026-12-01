'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {model,interpolation,available,historical}=require('./capacity-model.cjs');
test('all 24 scenarios preserve full-vote write identity and clock model',()=>{
 for(const n of [20,30,50])for(const r of [6,8,10,12])for(const mode of ['normal','stress']){
  const c=mode==='normal'?n:3*n*r;
  assert.equal(model(n,r,n*r,c),(2*n+3)*(r+1)+c);
  assert.ok(interpolation(n,r,mode)<=historical[n][mode]);
  if(r===12)assert.equal(interpolation(n,r,mode),historical[n][mode]);
 }
});
test('quota model fails closed for missing or invalid telemetry',()=>{
 assert.equal(available(50000,10000,2000,1000),27000);
 assert.equal(available(20000,17000,0,0),0);
 for(const x of [undefined,null,NaN,Infinity,-1,'100'])assert.equal(available(50000,x,0,0),null);
});
test('write counts distinguish partial vote and invalid inputs',()=>{
 assert.equal(model(20,6,0,20),81);
 assert.throws(()=>model(20,6,121,20),RangeError);
 assert.throws(()=>interpolation(50,7,'stress'),RangeError);
});
