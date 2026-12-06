'use strict';
// Offline evidence reduction. No network, credentials, player identity or telemetry.
const kinds=['sync','reconnect'],outcomes=['ok','error','timeout','unknown'];
const threshold=3000;
function requireThat(ok,label){if(!ok)throw Error(label);}
function exactLower(k,n){
 requireThat(Number.isSafeInteger(n)&&n>=1&&n<=5000&&Number.isSafeInteger(k)&&k>=0&&k<=n,'invalid binomial counts');
 if(k===0)return 0;
 if(k===n)return Math.pow(.05,1/n);
 let c=0;
 for(let i=1;i<=k;i++)c+=Math.log(n-i+1)-Math.log(i);
 function tail(p){
  let t=c+k*Math.log(p)+(n-k)*Math.log1p(-p),s=t;
  for(let i=k;i<n;i++){
   t+=Math.log(n-i)-Math.log(i+1)+Math.log(p)-Math.log1p(-p);
   const h=Math.max(t,s);s=h+Math.log(Math.exp(t-h)+Math.exp(s-h));
  }
  return Math.exp(s);
 }
 let lo=0,hi=1;
 for(let i=0;i<55;i++){const mid=(lo+hi)/2;if(tail(mid)<.05)lo=mid;else hi=mid;}
 return lo;
}
function key(p){return p.kind+':'+p.id;}
function fields(p,allowed){return p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).every(k=>allowed.includes(k));}
function planMap(plan){
 requireThat(Array.isArray(plan)&&plan.length>0&&plan.length<=10000,'invalid plan');
 const map=new Map();
 for(const p of plan){
  requireThat(fields(p,['id','kind','group'])&&kinds.includes(p.kind)&&Number.isSafeInteger(p.id)&&p.id>0&&Number.isSafeInteger(p.group)&&p.group>0,'invalid planned observation');
  requireThat(!map.has(key(p)),'duplicate plan');map.set(key(p),{...p});
 }
 return map;
}
function summarize(plan,observations,{independenceVerified=false}={}){
 const expected=planMap(plan),seen=new Map();
 requireThat(Array.isArray(observations)&&typeof independenceVerified==='boolean','invalid evidence');
 for(const o of observations){
  requireThat(fields(o,['id','kind','outcome','elapsedMs'])&&kinds.includes(o.kind)&&Number.isSafeInteger(o.id)&&outcomes.includes(o.outcome),'invalid observation');
  requireThat(expected.has(key(o))&&!seen.has(key(o)),'unplanned or duplicate observation');
  requireThat(o.elapsedMs===null||(Number.isFinite(o.elapsedMs)&&o.elapsedMs>=0),'invalid elapsed');
  requireThat(o.outcome!=='ok'||o.elapsedMs!==null,'success requires timing');
  seen.set(key(o),o);
 }
 const result={thresholdMs:threshold,confidence:.95,kinds:{}};
 for(const kind of kinds){
  const planned=[...expected.values()].filter(p=>p.kind===kind);
  const rows=planned.map(p=>seen.get(key(p))||{outcome:'missing',elapsedMs:null});
  const n=rows.length,success=rows.filter(o=>o.outcome==='ok'&&o.elapsedMs<=threshold).length;
  const times=rows.filter(o=>o.outcome==='ok').map(o=>o.elapsedMs).sort((a,b)=>a-b);
  const percentile=p=>times.length?times[Math.ceil(times.length*p)-1]:null;
  const tally=Object.fromEntries([...outcomes,'missing'].map(k=>[k,rows.filter(o=>o.outcome===k).length]));
  const groupCount=new Set(planned.map(p=>p.group)).size;
  const independent=independenceVerified&&n>0&&n<=5000&&groupCount===n;
  const lower=independent?exactLower(success,n):null;
  result.kinds[kind]={planned:n,within3s:success,successRate:n?success/n:null,outcomes:tally,late:tally.ok-success,
   successfulCompletionTiming:{n:times.length,p50:percentile(.5),p95:percentile(.95),max:times.at(-1)??null},
   groupCount,independenceVerified:independent,oneSided95Lower:lower,engineeringPass:n>=10&&success/n>=.95,statisticalPass:lower!==null&&lower>=.95};
 }
 result.engineeringPass=kinds.every(k=>result.kinds[k].engineeringPass);
 result.statisticalPass=kinds.every(k=>result.kinds[k].statisticalPass);
 return result;
}
// Driver-side collector, reuses caller monotonic clock. Begin before the trigger;
// record only an authoritative completion; unfinished attempts remain missing.
// Does not infer independence or create timers, listeners, writes or retries.
function createCollector(plan,clock){
 const expected=planMap(plan),started=new Map(),finished=new Map();
 requireThat(typeof clock==='function','invalid clock');
 function locate(kind,id){const k=key({kind,id});requireThat(expected.has(k),'unplanned observation');return k;}
 function now(){const v=clock();requireThat(Number.isFinite(v)&&v>=0,'invalid clock');return v;}
 return {
  begin(kind,id){const k=locate(kind,id);requireThat(!started.has(k),'duplicate start');started.set(k,now());},
  finish(kind,id,outcome){const k=locate(kind,id);requireThat(started.has(k)&&!finished.has(k)&&outcomes.includes(outcome),'invalid completion');
   const elapsed=now()-started.get(k);requireThat(elapsed>=0,'clock reversed');finished.set(k,{kind,id,outcome,elapsedMs:elapsed});},
  snapshot(){return [...finished.values()].map(o=>({...o}));},
  summary(options){return summarize([...expected.values()],[...finished.values()],options);}
 };
}
module.exports={exactLower,summarize,createCollector};
