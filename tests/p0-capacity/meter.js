globalThis.capacity = Object.fromEntries([
  "listenDocument","listenOpen","listenClose","listenRemove","resets","batchGet",
  "aggregations","aggregationSent","runQuery","writeStreamACK","commitACK","tx","txAttempts",
  "identicalWithinSubscription","distinctWithinSubscription","targetDeliveries",
  "firstOrChangedTarget","sameTargetReplay","resumedTargetReplay","ambiguousTargetReplay",
  "readdedTargetVersion","unknownTargetDelivery","unassignedMessages","targetOpens","resumeOpens"
].map(k=>[k,0]));
// P1 only: controlled same-tab reload preserves numeric totals, not target identity.
if(globalThis.__capacityPersist===true&&globalThis.location?.origin==="http://127.0.0.1:18159"){
  const key="moqi_capacity_meter_v1";
  let generation=0;
  try{
    const saved=sessionStorage.getItem(key);
    if(saved!==null){
      const previous=JSON.parse(saved);
      if(!Number.isSafeInteger(previous.generation)||previous.generation<0||!previous.counters||Object.entries(previous.counters).some(([k,v])=>!/^[A-Za-z_][A-Za-z0-9_]*$/.test(k)||!Number.isSafeInteger(v)||v<0))throw Error("invalid checkpoint");
      generation=previous.generation+1;
      Object.assign(capacity,previous.counters);
    }
    globalThis.capacityCheckpoint=()=>{
      const checkpoint={generation,counters:{...capacity}};
      sessionStorage.setItem(key,JSON.stringify(checkpoint));
      return checkpoint;
    };
    globalThis.capacityGeneration=()=>generation;
    globalThis.addEventListener("pagehide",()=>{try{capacityCheckpoint();}catch{globalThis.capacityPersistenceFailed=true;}});
  }catch{globalThis.capacityPersistenceFailed=true;}
}
globalThis.addCount = (key, n = 1) => {
  capacity[key] = (capacity[key] || 0) + n;
};
globalThis.onWire = (component, args) => {
  const [msg, ...rest] = args;
  if (typeof msg !== "string") return;
  const data = rest.at(-1);
  if (!data) return;
  if (msg.includes("stream") && msg.includes("sending:")) {
    if (data.addTarget) addCount("listenOpen");
    if (data.removeTarget) addCount("listenClose");
  }
  if (msg.includes("stream") && msg.includes("received:")) {
    if (data.documentChange) addCount("listenDocument");
    if (data.documentDelete || data.documentRemove) addCount("listenRemove");
    if (data.writeResults) addCount("writeStreamACK", data.writeResults.length);
  }
  if (msg.startsWith("Received RPC")) {
    if (msg.includes("'Commit'"))
      addCount("commitACK", data.writeResults.length);
    if (msg.includes("'BatchGetDocuments'")) {
      addCount("batchGet", data.length);
      addCount("batchGetCalls");
    }
    if (msg.includes("'RunAggregationQuery'")) addCount("aggregations");
    if (msg.includes("'RunQuery'"))
      addCount("runQuery", Math.max(1, data.length));
  }
};
const previousHook = globalThis.onWire;
const targets = new Map(),
  streams = new Map(),
  unary = new Map();
function writeKinds(payload) {
  return (payload.writes || []).map((w) => {
    const path = w.update?.name || w.delete || w.transform?.document;
    return path ? path.split("/").at(-2) : "verify";
  });
}
function ack(kinds) {
  for (const k of kinds) addCount("committed_" + k);
}
globalThis.onWire = (component, args) => {
  previousHook(component, args);
  const [msg, ...rest] = args;
  if (typeof msg !== "string") return;
  const d = rest.at(-1);
  const match = msg.match(
    /RPC '(\w+)' (?:stream )?(\S+?)(?: received:| sending:|:|$)/,
  );
  if (!match) return;
  const [, rpc, id] = match;
  if (rpc === "Commit") {
    if (msg.startsWith("Sending RPC")) unary.set(id, writeKinds(d));
    if (msg.startsWith("Received RPC")) {
      ack(unary.get(id) || []);
      unary.delete(id);
    }
    return;
  }
  if (rpc === "Write") {
    const q = streams.get(id) || [];
    streams.set(id, q);
    if (d?.writes?.length) q.push(writeKinds(d));
    if (d?.writeResults?.length) ack(q.shift() || []);
    return;
  }
  if (rpc !== "Listen" || !d) return;
  const key = (t) => id + "_" + t;
  if (d.addTarget) targets.set(key(d.addTarget.targetId), new Map());
  if (d.removeTarget) targets.delete(key(d.removeTarget));
  if (d.targetChange?.targetChangeType === "RESET") {
    for (const t of d.targetChange.targetIds || [])
      targets.set(key(t), new Map());
    addCount("resets");
  }
  const a = d.documentChange;
  if (a) {
    for (const t of a.targetIds || []) {
      const k = key(t),
        docs = targets.get(k) || new Map();
      targets.set(k, docs);
      const n = a.document.name,
        v = a.document.updateTime;
      addCount(
        docs.has(n) && docs.get(n) === v
          ? "unchangedDelivery"
          : "newVersionDelivery",
      );
      docs.set(n, v);
    }
    if (!(a.targetIds || []).length) addCount("unassignedDelivery");
  }
  const rm = d.documentRemove || d.documentDelete || a;
  if (rm) {
    for (const t of rm.removedTargetIds || []) {
      targets.get(key(t))?.delete(a ? a.document.name : rm.document);
      addCount("removedMembership");
    }
  }
};
const resetAwareHook = globalThis.onWire,
  continuous = new Map();
globalThis.onWire = (component, args) => {
  resetAwareHook(component, args);
  const [msg, ...rest] = args;
  if (typeof msg !== "string") return;
  const m = msg.match(/RPC 'Listen' stream (\S+) (?:sending|received):/);
  if (!m) return;
  const d = rest.at(-1);
  if (!d) return;
  const key = (t) => m[1] + "_" + t;
  if (d.addTarget) continuous.set(key(d.addTarget.targetId), new Map());
  if (d.removeTarget) continuous.delete(key(d.removeTarget));
  if (d.documentChange) {
    const a = d.documentChange;
    for (const t of a.targetIds || []) {
      const k = key(t),
        docs = continuous.get(k) || new Map();
      continuous.set(k, docs);
      const name = a.document.name,
        version = a.document.updateTime;
      addCount(
        docs.has(name) && docs.get(name) === version
          ? "identicalWithinSubscription"
          : "distinctWithinSubscription",
      );
      docs.set(name, version);
    }
  }
  const rm = d.documentRemove || d.documentDelete || d.documentChange;
  if (rm)
    for (const t of rm.removedTargetIds || [])
      continuous.get(key(t))?.delete(rm.document?.name || rm.document);
};

// V2: classify per target membership, not per wire message. Do not merge
// separate contexts or targets. A repeated target without resume evidence is
// explicitly ambiguous, not a proven fresh read or a proven free replay.
const v1Hook=globalThis.onWire, activeTargets=new Map();
const canonicalTarget=t=>JSON.stringify(t.query??t.documents??null);
globalThis.onWire=(component,args)=>{
  v1Hook(component,args);
  const [msg,...rest]=args;
  if(typeof msg!=="string")return;
  if(msg.startsWith("Sending RPC")&&msg.includes("'RunAggregationQuery'"))addCount("aggregationSent");
  const match=msg.match(/RPC 'Listen' stream (\S+) (?:sending|received):/),d=rest.at(-1);
  if(!match||!d)return;
  const stream=match[1];
  if(d.addTarget){
    const t=d.addTarget,id=t.targetId,key=canonicalTarget(t),prior=activeTargets.get(id);
    const resumed=Boolean(t.resumeToken||t.readTime);
    addCount("targetOpens");if(resumed)addCount("resumeOpens");
    if(prior&&prior.key===key&&key!=="null"){
      prior.stream=stream;prior.epoch++;prior.resumed=resumed;
    }else activeTargets.set(id,{key,stream,epoch:0,resumed,seen:new Map(),removed:new Set()});
  }
  if(d.removeTarget!==undefined&&activeTargets.get(d.removeTarget)?.stream===stream)
    activeTargets.delete(d.removeTarget);
  const a=d.documentChange;
  if(a){
    const ids=a.targetIds||[];
    if(!ids.length)addCount("unassignedMessages");
    for(const id of ids){
      addCount("targetDeliveries");
      const target=activeTargets.get(id),name=a.document?.name,version=a.document?.updateTime;
      if(!target||target.stream!==stream||!name||!version){addCount("unknownTargetDelivery");continue;}
      const prior=target.seen.get(name);
      if(!prior||prior.version!==version)addCount("firstOrChangedTarget");
      else if(target.removed.has(name))addCount("readdedTargetVersion");
      else if(prior.epoch===target.epoch)addCount("sameTargetReplay");
      else if(target.resumed)addCount("resumedTargetReplay");
      else addCount("ambiguousTargetReplay");
      target.seen.set(name,{version,epoch:target.epoch});target.removed.delete(name);
    }
  }
  const rm=d.documentRemove||d.documentDelete||a;
  if(rm)for(const id of rm.removedTargetIds||[]){
    const t=activeTargets.get(id);
    if(t?.stream===stream)t.removed.add(a?a.document.name:rm.document);
  }
};
