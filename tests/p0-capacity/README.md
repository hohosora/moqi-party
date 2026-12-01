# P0-02 versioned paired capacity measurement

Source: PR #59 comment 7256892145, restored `capacity.cjs`, `meter.js`,
`prepare-sdk.py`, `coverage-count.py`, `firebase.json` unchanged except trailing newline.
The later registerLookup probe in comment 7257468686 was not published with its
launcher; do not claim to reconstruct its dependency-key counts.
The old 22,385 / 40,716 estimates are historical only and must not be compared
as if equivalent to this schema.

## New paired schema: moqi-p0-coverage-v1

- Fixed baseline: 0ce9081d694709a48a7e1317e4ef81e2a185ab4f (released PR #59).
- Candidate: exact PR head SHA, not an unpinned moving branch.
- 20 independent browser contexts including host, 12 rounds, 240 ballots and
  240 receipts verified. Normal: sequential join, groups of 5 votes.
  Stress: up to 3 concurrent joins, 5 clients reconnect each round (60 total),
  simultaneous voting. Each case uses a fresh local Auth/Firestore Emulator.
- Identical tooling for both versions: Firebase Tools 15.37.0 from npm ci,
  SHA-256 checked SDK 11.10.0, Playwright 1.65.1, Java 21, Node 22, Chrome.
- Watch deliveries, same-subscription same-version replay, first/changed
  delivery, RESET, opens/removes, BatchGet, aggregate calls, writes, transactions.
- Rules source-expression evaluation counts (all/defined) are separate
  from transport proxy. They are not dependency-document reads, not deduplicated
  per request, and may vary due to emulator behavior.
- Transport proxy is the sum of first/changed delivery, opens, removes,
  BatchGet, aggregation calls, and RunQuery. It excludes identical replay and
  Rules evaluations. Neither this proxy nor Rules coverage is a billing estimate.
- Both scenario pairs must finish and pass document counts before any measured
  reduction may be reported. One sample per scenario is not a confidence interval.
- No actual Firebase billing is measured. Staging remains a separate gate.
- All tests use demo-moqi-accept on loopback, no production credentials or
  deployment; browser network allows local services and intercepted pinned SDK only.
- Only standard public-repository GitHub-hosted runners; no larger runner,
  cache/artifact upload, schedules, external paid APIs or new service.

## Reproduce

In an isolated Linux shell with Java 21, Node 22, Python3 and Chrome:
`npm ci --no-audit --no-fund`, then
`bash tests/p0-capacity/run-pair.sh BASELINE_SHA CANDIDATE_SHA normal`
and repeat with `stress`. Exact SHA values must be reachable in the clone.
The driver creates temporary directories, deletes them after each pair,
prints machine-readable results in logs and optionally the CI job summary.
An incomplete or failed pair must not be used to claim improvement.

## V2 measurement correction (2026-11-30)
V1 historical results remain in run 46339455800; V2 is a new comparison
schema and must not be subtracted from V1. Both archives use identical
test-only readiness and own-ballot confirmation probes. Stress adds a
fixed 250ms offline dwell and waits for server-confirmed recovery before
voting. Coverage ends before owner verification reads; browser counters
are sampled concurrently, not an atomic server-side billing window.
The V2 meter counts raw messages separately from target memberships.
Matching target-id/query across streams is a transport identity heuristic,
not proof of an app logical subscription. Resume tokens and ambiguous
reattachments are recorded separately, explicit cancellation discards
history, membership re-adds and unknown deliveries remain separate.
The conservative classified transport proxy includes ambiguous/re-added/
unknown deliveries plus openings/removes and RPC requests. Raw transport
proxy is also retained. Neither is a billing estimate. All counters
initialize explicitly; incomplete classifications fail comparison.
Meter fixture covers RESET, resume, ambiguous reopen, multiple targets,
removed membership, unknown and zero COUNT. RegisterLookup is still absent.

### V2 bounded readiness diagnostic
Run 46345879620: both scenarios failed in the baseline first round; no
candidate data. V2 counter fixtures passed. The previous generic
waitForFunction timeout did not identify readiness vs own confirmation.
Use Node-driven 100ms polling with a 25s budget for each named gate;
log only anonymous client index, round, phase, readiness/slot states and
delivery status on failure. Accept server write ACK or authoritative
own-ballot confirmation (the product's existing sent semantics), count
both paths separately, require all 20 authoritative host receipts each
round before reveal, and verify 240 delivery confirmations plus independent
owner counts. No relaxation of product Rules or production readiness.
This is a test-harness correction, not a proven root-cause diagnosis.

### Isolated 30/50 browser capacity
20 players retains same-tool baseline/candidate pairs. 30 and 50 use
candidate-only absolute V2 counters: the baseline cannot create those
rooms. The loopback test server changes the public-capacity constant in
its served copy only, then uses the actual host dropdown and an explicit
local emulator admin cap. No production build or control is changed.
Twelve rounds, all N participants confirm each vote, host confirms N
receipts per round, all clients observe finished, and independent owner
counts confirm N players and 12*N ballots/receipts. Stress reconnects
ceil(N/4) guests each round and submits N votes concurrently; normal
joins individually and submits in batches of five. This tests SDK network
reconnects, not physical devices or real mobile coverage. Large cases may
fail if the standard runner lacks memory/CPU; report rather than lower
safety checks. No paid runner or cloud service.

### Final-stage diagnostics
The first 50-player stress run completed twelve rounds but failed before
its aggregate results were printed. The exact failing endpoint was not
recorded. Report coverage HTTP status, then independently verify player,
ballot and receipt counts even if coverage fails; the overall job still
fails and cannot publish a capacity PASS. The cutoff remains before admin
verification. Do not treat partial counts as a complete measurement.

### Follow-up diagnostics
50-player stress at a3c9104 reached 600 confirmed ballots/receipts and all
50 finished; coverage HTTP 500 was the sole recorded final failure.
Bounded retries of the local endpoint (three attempts, 60s request timeout)
and redacted JVM exception classes help distinguish transient errors from
serialization/resource limits. No substitute for a valid coverage report.
Large-room admission uses an atomic batch fallback only after an observed
transaction collision. Rules still require count+1, unique seat and paired
player. Every batch retry requires fresh evidence of advancing occupancy;
unchanged denial stops, with at most capacity-1 attempts and a 45s soft
retry budget (not an SDK operation timeout). The existing 20-player
transaction path is unchanged. The new path requires independent review.

### Contention shaping and JVM diagnostic
At 645e042 the 30-player simultaneous join passed 29/29; 50-player burst
27/49, 639 collisions in 664 batch attempts. Spread the initial large-room
transaction using the already-read invite and a bounded adaptive vacancy
window (500–6000ms); all burst callers still start simultaneously. Use a
monotonic soft 45s budget and final self read on selected rejection paths.
No extra invite read on normal 20-player join, no Rules changes.
50/stress completed the game and owner counts, but all three coverage calls
returned HTTP 500; the local log contained three Java heap space errors.
Only 50/stress receives a measured memory-limit-based JVM heap allocation
(40%, capped at 6144 MiB, at least 3072 MiB), with GC diagnostics. This is a
hypothesis-driven isolated fix, not a production config or verified result.

## P1 paired profile (2026-12-01)

Use `bash tests/p0-capacity/run-pair.sh ba30784f967658eb27343f5a0a3fc752469b7d09 CANDIDATE_SHA normal 30 6 p1` in the existing isolated Linux runner only. P1 supports 20/30/50 and 6/8/10/12, both archives get identical local-only capacity overrides; legacy P0 defaults remain unchanged. P1 checks scenario identity, all immutable ballots/receipts, authoritative confirmation evidence, exact archived Rules source and nonnegative coverage delta. Output keeps V2/raw transport, Rules evaluation, observed ACK counts separate; none is a cloud bill. Model uses historical P0 numbers only for interpolation; missing quota evidence yields null/HOLD. Do not launch the P1 matrix until the unique Writer freezes the measurement candidate. Reload-preserved meter accounting, explicit recovery costs and timing diagnostics still pending. No deployment or cloud calls.

## P1 controlled recovery and tool integrity

Six default pairs retain fault=none. A separate `normal 20 6 p1 reload` pair performs before-vote and after-confirmed-vote reload on the same guest tab. Cumulative numeric counters survive controlled navigation; target identities start fresh. Missing/corrupt checkpoints or changed identity fail the scenario. Not crash-proof or proof of events after pagehide. Stress logs selected-client reconnect-window counters including offline dwell, not incremental billing/global cost. Browser snapshots then close precede Rules coverage, not an atomic cutoff. External 30-minute case deadline; no automatic retries. Tool-only CI before enabling large paired jobs. Unknown ACK, host settlement and admission fault costs remain follow-up work.

## P1 frozen six-pair launch

The P1 workflow reuses the existing public standard runner, tool gate and driver, paired against ba30784f. Only exact same-repo P1 PR head, 20/30/50 normal/stress, twelve rounds; max parallel two. Keep the candidate unchanged while the matrix runs. A failed pair is not a comparison; no automatic rerun. Short rounds and reload remain a separate subsequent gate. Candidate-only SDK fault measurements in P3 report application SDK operation counts and actual emulator successful commit with synthetic lost ACK; neither billed reads/writes nor wire counters. No cloud access.

## P1 short-round calibration

The six 12-round pairs finished on 76bc142 (run 46585823461). The next matrix checks out that exact product and tool SHA, not the new orchestration commit; 20/30/50 normal six rounds, 20 stress six rounds, 30 normal eight, 50 normal ten, and isolated 20 normal six reload. No repeat of the completed six pairs. Six/twelve anchors and eight/ten holdouts are single-sample calibration, not confidence intervals or cloud billing. Stress short-round models at 30/50 remain uncalibrated until measured.
