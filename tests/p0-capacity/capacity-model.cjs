'use strict';
// Planning model only. No network, credentials or billing conversions.
const historical=Object.freeze({20:Object.freeze({normal:2673,stress:2932}),30:Object.freeze({normal:4315,stress:4570}),50:Object.freeze({normal:8057,stress:8601})});
function model(n,r,v,c){
 if(![20,30,50].includes(n)||![6,8,10,12].includes(r)||!Number.isSafeInteger(v)||v<0||v>n*r||!Number.isSafeInteger(c)||c<0)throw RangeError('invalid scenario');
 return 2*n+3+3*r+2*v+c;
}
function interpolation(n,r,mode){
 if(![20,30,50].includes(n)||![6,8,10,12].includes(r)||!['normal','stress'].includes(mode))throw RangeError('invalid scenario');
 const f=n*n+6*n,q=7*n+3;
 return Math.ceil(historical[n][mode]*(f+r*q)/(f+12*q));
}
function available(limit,used,background,committed){
 const vals=[limit,used,background,committed];
 if(vals.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0))return null;
 return Math.max(0,Math.floor(limit*0.8)-used-background-committed);
}
module.exports={model,interpolation,available,historical};
