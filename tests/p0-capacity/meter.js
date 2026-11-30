globalThis.capacity = {};
globalThis.addCount = (key, n = 1) => {
  capacity[key] = (capacity[key] || 0) + n;
};
globalThis.onWire = (component, args) => {
  const [msg, ...rest] = args;
  if (typeof msg !== "string") return;
  const data = rest.at(-1);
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
  const d = rest.at(-1),
    key = (t) => m[1] + "_" + t;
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
