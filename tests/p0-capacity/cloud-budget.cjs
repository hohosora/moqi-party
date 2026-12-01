'use strict';
// Pure offline budget evidence gate. A within-budget result is NOT authorization.
// No Firebase, credentials, network, or estimate-to-billing conversion.
const {available}=require('./capacity-model.cjs');
const specs=Object.freeze({
 read:{limit:50000,unit:'operations',period:'pacific-day',sources:['cloud-quota','official-usage'],maxAgeMs:30*60*1000},
 write:{limit:20000,unit:'operations',period:'pacific-day',sources:['cloud-quota','official-usage'],maxAgeMs:30*60*1000},
 delete:{limit:20000,unit:'operations',period:'pacific-day',sources:['cloud-quota','official-usage'],maxAgeMs:30*60*1000},
 storage:{limit:1073741824,unit:'bytes',period:'point-in-time',sources:['firestore-storage-monitoring','official-usage'],maxAgeMs:48*60*60*1000},
 egress:{limit:10737418240,unit:'bytes',period:'billing-month',sources:['official-usage'],maxAgeMs:24*60*60*1000}
});
const pacific=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const uint=x=>Number.isSafeInteger(x)&&x>=0;
function midnight(t){const p=Object.fromEntries(pacific.formatToParts(new Date(t)).map(x=>[x.type,x.value]));return p.hour==='00'&&p.minute==='00'&&p.second==='00'&&t%1000===0;}
function windowValid(e,s,now){
 if(s.period==='point-in-time')return e.periodStartMs===null&&e.periodEndMs===null;
 if(!uint(e.periodStartMs)||!uint(e.periodEndMs)||e.periodStartMs>e.asOfMs||e.asOfMs>=e.periodEndMs||now>=e.periodEndMs)return false;
 if(s.period==='pacific-day')return midnight(e.periodStartMs)&&midnight(e.periodEndMs)&&[23,24,25].includes((e.periodEndMs-e.periodStartMs)/3600000);
 // Officially evidenced monthly billing window; do not infer its reset timezone.
 return e.periodEndMs-e.periodStartMs>=28*86400000&&e.periodEndMs-e.periodStartMs<=32*86400000;
}
function evaluateBudget({project,nowMs,metrics}={}){
 if(!['moqi-party','moqi-party-staging'].includes(project)||!uint(nowMs)||nowMs>8640000000000000||!metrics||typeof metrics!=='object')throw Error('invalid budget request');
 const result={project,status:'HOLD',metrics:{}};
 for(const [key,s] of Object.entries(specs)){
  const e=metrics[key],reasons=[];
  if(!e||typeof e!=='object'){result.metrics[key]={status:'HOLD',reasons:['MISSING_EVIDENCE'],remaining:null};continue;}
  if(e.project!==project||e.database!=='(default)')reasons.push('SCOPE_MISMATCH');
  if(e.unit!==s.unit||e.period!==s.period||!s.sources.includes(e.source)||e.verified!==true)reasons.push('UNVERIFIED_OR_WRONG_SOURCE');
  if(!uint(e.asOfMs)||e.asOfMs>nowMs||nowMs-e.asOfMs>s.maxAgeMs)reasons.push('STALE_OR_INVALID_TIMESTAMP');
  if(!reasons.includes('STALE_OR_INVALID_TIMESTAMP')&&!windowValid(e,s,nowMs))reasons.push('INVALID_OR_EXPIRED_WINDOW');
  const values=[e.used,e.background,e.lag,e.committed,e.planned];
  if(!values.every(uint)||!Number.isSafeInteger(values.reduce((a,b)=>a+b,0)))reasons.push('UNKNOWN_OR_INVALID_BOUND');
  let remaining=null;
  if(!reasons.length){
   remaining=available(s.limit,e.used,e.background+e.lag,e.committed);
   if(e.used+e.background+e.lag+e.committed+e.planned>Math.floor(s.limit*.8))reasons.push('RESERVE_BREACH');
   else remaining-=e.planned;
  }
  result.metrics[key]={status:reasons.length?'HOLD':'WITHIN_BUDGET',reasons,remaining};
 }
 if(Object.values(result.metrics).every(m=>m.status==='WITHIN_BUDGET'))result.status='WITHIN_BUDGET';
 return result;
}
module.exports={evaluateBudget};
