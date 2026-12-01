const { chromium } = require("playwright");
const fs = require("fs"),
  http = require("http"),
  assert = require("assert/strict");
const project = "demo-moqi-accept",
  base = "http://127.0.0.1:18159",
  db =
    "http://127.0.0.1:18081/v1/projects/" +
    project +
    "/databases/(default)/documents/";
// Only this isolated loopback harness may request larger rooms.
const players = Number(process.env.MOQI_BROWSER_CAPACITY ?? "20");
assert([20,30,50].includes(players));
const rounds=Number(process.env.MOQI_BROWSER_ROUNDS??"12"), profile=process.env.MOQI_CAPACITY_PROFILE??"p0";
assert([6,8,10,12].includes(rounds));assert(["p0","p1"].includes(profile));
if(profile==="p0")assert.equal(rounds,12);
const fault=process.env.MOQI_CAPACITY_FAULTS??"none";
assert(["none","reload"].includes(fault));
if(fault!=="none")assert(profile==="p1"&&players===20&&rounds===6,"separate recovery case");
const expectedVotes=players*rounds;
const server = http.createServer((q, r) => {
  const path = new URL(q.url, base).pathname;
  if (!/^\/(old|new)\/[\w./-]*$/.test(path) || path.includes("..")) {
    r.writeHead(404).end();
    return;
  }
  let f = "." + path + (path.endsWith("/") ? "index.html" : "");
  if (!fs.existsSync(f)) {
    r.writeHead(404).end();
    return;
  }
  r.setHeader(
    "Content-Type",
    f.endsWith(".js")
      ? "application/javascript"
      : f.endsWith(".html")
        ? "text/html"
        : f.endsWith(".css")
          ? "text/css"
          : "application/octet-stream",
  );
  if (path.endsWith("/firebase-config.js"))
    return r.end(
      'window.GAME_FIREBASE_CONFIG={apiKey:"demo-local",projectId:"demo-moqi-accept",appId:"1:123:web:abc",authDomain:"localhost"};window.__FIREBASE_DEFAULTS__={emulatorHosts:{auth:"127.0.0.1:19099",firestore:"127.0.0.1:18081"}}',
    );
  if (path.endsWith("/app-check-config.js")) return r.end("");
  // Test-only probe, applied identically to archived baseline and candidate.
  // Never deploy or write this hook into the product source.
  if (path.endsWith("/app.js")) {
    let source=fs.readFileSync(f,"utf8");
    const marker="window.__GAME_TEST__={";
    if(players>20){
      const capMarker="const P3_PUBLIC_CAPACITY=20;";
      assert.equal(source.split(capMarker).length,2,"isolated large-capacity build marker");
      source=source.replace(capMarker,"const P3_PUBLIC_CAPACITY="+players+";");
    }
    assert.equal(source.split(marker).length,2);
    return r.end(source.replace(marker,marker+
      "capacityState:()=>({round:state.room?.roundIndex,phase:state.room?.phase,ready:onlineReady(true),baseReady:onlineReady(false),receiptReady:state.recovery?.ready(['votes'])===true,ownReady:state.recovery?.ready(['own-vote'])===true,ownConfirmed:Boolean(myVote()),delivery:state.voteSubmitState,receiptCount:currentVoteCount(),slots:state.recovery?.state()||[]}),capacityOffline:()=>state.recovery?.offline(),capacityIdentity:()=>state.uid,"));
  }
  fs.createReadStream(f).pipe(r);
});
let browser,
  stage = "startup",
  last;
const pass = (s) => console.log("PASS " + s);
async function gate(mode) {
  let fields = {};
  for (const [k, v] of Object.entries({
    createEnabled: mode === "new",
    legacyEnabled: mode === "old",
    maintenance: mode === "maintenance",
  }))
    fields[k] = { booleanValue: v };
  if(players>20)fields.maxPlayers={integerValue:String(players)};
  let r = await fetch(db + "rolloutControls/p3Admission", {
    method: "PATCH",
    headers: {
      Authorization: "Bearer owner",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ fields }),
  });
  assert.equal(r.status, 200);
  assert.deepEqual(
    (
      await (
        await fetch(db + "rolloutControls/p3Admission", {
          headers: { Authorization: "Bearer owner" },
        })
      ).json()
    ).fields,
    fields,
  );
}
async function page(v) {
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  await ctx.route("**/*", async (route) => {
    let u = new URL(route.request().url());
    if (
      u.hostname === "www.gstatic.com" &&
      /^\/firebasejs\/11\.10\.0\/firebase-(app|auth|firestore)\.js$/.test(
        u.pathname,
      )
    )
      return route.fulfill({
        path: u.pathname.endsWith("firebase-firestore.js")
          ? "metered-sdk.js"
          : u.pathname.split("/").pop(),
        contentType: "application/javascript",
        headers: { "Access-Control-Allow-Origin": "*" },
      });
    if (
      u.hostname === "127.0.0.1" &&
      ["18159", "19099", "18081"].includes(u.port)
    )
      return route.continue();
    return route.abort();
  });
  if(profile==="p1")await ctx.addInitScript({content:"globalThis.__capacityPersist=true;\n"+fs.readFileSync("meter.js","utf8")});
  else await ctx.addInitScript({path:"meter.js"});
  let p = await ctx.newPage();
  p.setDefaultTimeout(25000);
  await p.goto(base + "/" + v + "/");
  return p;
}
async function click(p, a) {
  last = p;
  await p
    .locator('[data-action="' + a + '"]')
    .first()
    .click();
}
async function host(v, ok) {
  const p = await page(v);
  await click(p, "open-host");
  await click(p, "choose-host-custom");
  await p.locator("[name=rounds]").selectOption(String(rounds));
  await p.locator("[name=seconds]").selectOption("60");
  if(players>20)await p.locator("[name=maxPlayers]").selectOption(String(players));
  await p.locator("[name=nickname]").fill("Host");
  await click(p, "host");
  return outcome(p, ok);
}
async function outcome(p, ok) {
  last = p;
  await p
    .locator(ok ? ".code-digits" : "[role=alert]")
    .first()
    .waitFor();
  if (!ok) {
    let msg = await p.locator("[role=alert]").innerText();
    assert.match(
      msg,
      /舊版房間|無法存取房間|權限|維護|開放|更新|拒絕|permission|版本/i,
    );
    assert.equal(await p.locator(".code-digits").count(), 0);
  }
  return p;
}
async function join(v, code, ok, p) {
  p = p || (await page(v));
  await p.goto(base + "/" + v + "/?room=" + code);
  await p.locator("[name=nickname]").fill("Guest");
  await click(p, "join");
  return outcome(p, ok);
}
// Poll from Node, not a renderer requestAnimationFrame loop (20 contexts may
// be background-throttled). Every gate remains bounded and fails closed.
async function probe(p) {
  return p.evaluate(()=>window.__GAME_TEST__?.capacityState?.()??null);
}
async function waitProbe(p,predicate,label) {
  const end=Date.now()+25000;
  let last=null;
  do {
    last=await probe(p);
    if(last&&predicate(last))return last;
    await new Promise(r=>setTimeout(r,100));
  } while(Date.now()<end);
  throw Error(label+" timeout; state="+JSON.stringify(last));
}
async function ready(p,round,index) {
  return waitProbe(p,s=>s.phase==="voting"&&s.round===round&&s.ready,"ready round "+(round+1)+" client "+index);
}
async function vote(p,round,index) {
  await p.locator("[data-choice]").first().click();
  await p.locator("[data-guess]").first().click();
  await click(p, "submit");
  await p.getByText("答案已成功送達", { exact: false }).first().waitFor();
  // makeVoteDelivery reports sent only on a successful write ACK or
  // authoritative own-ballot snapshot. Both are valid server confirmation.
  // Record which path won; the host receipt barrier and final owner counts
  // independently confirm all paired immutable documents.
  const s=await waitProbe(p,s=>s.round===round&&(s.ownConfirmed||s.delivery==="sent"),"delivery round "+(round+1)+" client "+index);
  await p.evaluate(own=>addCount(own?"confirmedOwnAtBarrier":"confirmedAckAtBarrier"),s.ownConfirmed);
}
const mode = process.argv[2];
assert(["normal", "stress"].includes(mode));
if(fault==="reload")assert.equal(mode,"normal");
const events=[];
async function counters(p){
  return p.evaluate(()=>{
    if(globalThis.capacityPersistenceFailed||!globalThis.capacity)throw Error("meter integrity failure");
    return {...capacity};
  });
}
function delta(before,after){
  const out={};
  for(const k of new Set([...Object.keys(before),...Object.keys(after)])){
    const a=before[k]??0,b=after[k]??0;
    assert(Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&a>=0&&b>=a,"non-monotonic meter counter");
    out[k]=b-a;
  }
  return out;
}
function eventRecord(kind,round,elapsed,values){
  const sum=values.reduce((acc,row)=>{for(const [k,v] of Object.entries(row))acc[k]=(acc[k]||0)+v;return acc;},{});
  events.push({kind,round,elapsedMs:Math.ceil(elapsed),clients:values.length,
    transportProxy:["firstOrChangedTarget","ambiguousTargetReplay","readdedTargetVersion","unknownTargetDelivery","unassignedMessages","listenOpen","listenRemove","batchGet","aggregationSent","runQuery"].reduce((a,k)=>a+(sum[k]||0),0),
    rawTransportProxy:["listenDocument","listenOpen","listenRemove","batchGet","aggregationSent","runQuery"].reduce((a,k)=>a+(sum[k]||0),0),
    observedWriteACK:(sum.writeStreamACK||0)+(sum.commitACK||0)});
}
async function reloadGuest(p,round,afterVote){
  const before=await p.evaluate(()=>{
    if(globalThis.capacityPersistenceFailed||!globalThis.capacityCheckpoint)throw Error("checkpoint unavailable");
    return capacityCheckpoint();
  });
  const uid=await p.evaluate(()=>window.__GAME_TEST__.capacityIdentity());
  assert(typeof uid==="string"&&uid.length>0,"missing test identity");
  const start=performance.now();
  await p.reload({waitUntil:"domcontentloaded"});
  await p.locator('[name="nickname"]').fill("Guest");
  await click(p,"join");
  await ready(p,round,1);
  assert(await p.evaluate(expected=>window.__GAME_TEST__.capacityIdentity()===expected,uid),"reload identity changed");
  assert.equal(await p.evaluate(()=>capacityGeneration()),before.generation+1,"checkpoint generation");
  if(afterVote){
    await waitProbe(p,s=>s.round===round&&s.ownConfirmed,"reload authoritative own ballot");
    assert.equal(await p.locator('[data-action="submit"]').count(),0);
  }
  const change=delta(before.counters,await counters(p));
  for(const k of ["confirmedAckAtBarrier","confirmedOwnAtBarrier","committed_privateBallots","committed_voteReceipts"])assert.equal(change[k]??0,0,"unexpected repeat vote");
  eventRecord(afterVote?"reload-after-confirmed":"reload-before-vote",round,performance.now()-start,[change]);
}
async function coverage(path) {
  // Retry only the local coverage endpoint; do not change gameplay or
  // substitute incomplete reports. Preserve the original cutoff before owner reads.
  for(let attempt=1;attempt<=3;attempt++){
    const r=await fetch("http://127.0.0.1:18081/emulator/v1/projects/demo-moqi-accept:ruleCoverage",{signal:AbortSignal.timeout(60000)});
    if(r.ok){
      await require("node:stream/promises").pipeline(require("node:stream").Readable.fromWeb(r.body),fs.createWriteStream(path));
      return;
    }
    const details=(await r.text()).slice(0,500).replace(/[^\x20-\x7e]/g," ");
    console.log("COVERAGE_HTTP",attempt,r.status,details);
    if(r.status<500||attempt===3)throw Error(`Rules coverage HTTP ${r.status} ${r.statusText}`);
    await new Promise(resolve=>setTimeout(resolve,1500*attempt));
  }
}
async function net(p, on) {
  return p.evaluate(async (on) => {
    const L = await import(
      "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js"
    );
    await (on ? L.enableNetwork : L.disableNetwork)(L.getFirestore());
  }, on);
}
(async () => {
  await new Promise((r) => server.listen(18159, "127.0.0.1", r));
  browser = await chromium.launch({ channel: "chrome", headless: true });
  await gate("new");
  await coverage(mode + "-before.json");
  stage = "create";
  const h = await host("new", true),
    code = await h.locator(".code-digits").innerText();
  const group = [h];
  await h.evaluate(()=>{if(typeof window.__GAME_TEST__?.capacityState!=="function")throw Error("missing isolated probe");});
  stage = "join";
  for (let j = 1; j < players; ) {
    const n = Math.min(mode === "stress" ? 3 : 1, players - j);
    group.push(
      ...(await Promise.all(
        Array.from({ length: n }, () => join("new", code, true)),
      )),
    );
    j += n;
  }
  await click(h, "start");
  for (let round = 0; round < rounds; round++) {
    stage = "vote " + (round + 1);
    await Promise.all(
      group.map((p) => p.locator("[data-choice]").first().waitFor()),
    );
    if(fault==="reload"&&round===0){stage="reload before vote";await reloadGuest(group[1],round,false);}
    if (mode === "stress") {
      const cycle = group.slice(1, 1+Math.ceil(players/4));
      const before=profile==="p1"?await Promise.all(cycle.map(counters)):null;
      const started=performance.now();
      await Promise.all(cycle.map(p=>p.evaluate(()=>window.__GAME_TEST__.capacityOffline())));
      await Promise.all(cycle.map((p) => net(p, false)));
      await new Promise(r=>setTimeout(r,250)); // fixed offline dwell, not a readiness guess
      await Promise.all(cycle.map((p) => net(p, true)));
      if(profile==="p1"){
        stage="reconnect readiness "+(round+1);
        await Promise.all(cycle.map((p,i)=>ready(p,round,i+1)));
        const after=await Promise.all(cycle.map(counters));
        eventRecord("sdk-reconnect",round,performance.now()-started,after.map((v,i)=>delta(before[i],v)));
      }
    }
    stage = "readiness " + (round + 1);
    await Promise.all(group.map((p,i)=>ready(p,round,i)));
    stage = "delivery " + (round + 1);
    for (let j = 0; j < players; ) {
      const n = mode === "stress" ? players : 5;
      await Promise.all(group.slice(j, j + n).map((p,i)=>vote(p,round,j+i)));
      j += n;
    }
    if(fault==="reload"&&round===1){stage="reload after confirmed vote";await reloadGuest(group[1],round,true);}
    stage = "host receipts " + (round + 1);
    await waitProbe(h,s=>s.phase==="voting"&&s.round===round&&s.receiptReady&&s.receiptCount===players,"host confirmed receipt roster "+(round+1));
    stage = "settle " + (round + 1);
    if (!(await h.locator("[data-action=next]").count())) {
      await h
        .locator("details.host-vote-tools")
        .evaluate((e) => (e.open = true));
      await click(h, "reveal");
    }
    await h.locator("[data-action=next]").waitFor();
    await click(h, "next");
    console.log(mode, "settled", round + 1);
  }
  stage="finished";
  await Promise.all(group.map((p,i)=>waitProbe(p,s=>s.phase==="finished"&&s.round===rounds-1,"finished client "+i)));
  const totals = {};
  const snapshots=await Promise.all(group.map(counters));
  for (const snapshot of snapshots) for(const [k,n] of Object.entries(snapshot))totals[k]=(totals[k]||0)+n;
  // Rules cutoff before owner-only verification queries; clocks are not a billing meter.
  stage="final coverage";
  // Non-atomic cutoff: close browsers after final snapshots before retrieving coverage.
  if(profile==="p1"){await browser.close();browser=null;}
  // Preserve both independent game evidence and the failure status even
  // if the emulator coverage endpoint cannot serialize its full report.
  let coverageFailure=null;
  try{await coverage(mode + "-after.json");}catch(e){coverageFailure=e;console.log("COVERAGE_FAIL",e.message);}
  stage="final owner counts";
  for (const coll of ["privateBallots", "voteReceipts", "players"]) {
    const r = await fetch(db + "rooms/" + code + ":runAggregationQuery", {
      method: "POST",
      headers: {
        Authorization: "Bearer owner",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        structuredAggregationQuery: {
          structuredQuery: { from: [{ collectionId: coll }] },
          aggregations: [{ alias: "n", count: {} }],
        },
      }),
    });
    assert.equal(r.status, 200);
    totals["confirmed_" + coll] = Number(
      (await r.json())[0].result.aggregateFields.n.integerValue,
    );
    assert.equal(totals["confirmed_" + coll], coll === "players" ? players : expectedVotes);
  }
  assert.equal((totals.confirmedOwnAtBarrier||0)+(totals.confirmedAckAtBarrier||0),expectedVotes,"each vote must have authoritative delivery evidence");
  if(profile==="p1")Object.assign(totals,{profile,players,rounds,scenario:mode,fault,confirmed_delivery:expectedVotes,recoveryEvents:events});
  if(fault==="reload")assert.equal(events.filter(e=>e.kind.startsWith("reload-")).length,2);
  fs.writeFileSync(mode + "-result.json", JSON.stringify(totals));
  console.log(JSON.stringify(totals));
  if(coverageFailure){stage='final coverage';throw coverageFailure;}
  stage="meter integrity";
  assert(
    totals.listenDocument > 0 &&
      totals.writeStreamACK > 0 &&
      totals.commitACK > 0,
    'missing listen/write/commit counters',
  );
})()
  .catch((e) => {
    console.log(
      "FAIL",
      stage,
      e.message
        .split("\n")
        .slice(0, 2)
        .join(" ")
        .replace(/[A-Z0-9]{6}/g, "---"),
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
    server.close();
  });
