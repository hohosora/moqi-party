"""Same-tool paired comparison; never convert coverage evaluations into billed reads."""
import json
import sys
from pathlib import Path

def read(p):
    return json.loads(Path(p).read_text())

def extract(path, mode):
    p = Path(path)
    m = read(p / (mode + "-result.json"))
    c = read(p / (mode + "-rules.json"))
    for key, expected in (("confirmed_players",20),("confirmed_privateBallots",240),("confirmed_voteReceipts",240)):
        if m.get(key) != expected:
            raise ValueError(f"incomplete game: {key}={m.get(key)}")
    for key in ("listenDocument", "distinctWithinSubscription", "listenOpen"):
        if not isinstance(m.get(key), int) or m[key] <= 0:
            raise ValueError(f"missing meter evidence: {key}")
    for key in ("all","defined"):
        if not isinstance(c.get(key), int) or c[key] <= 0:
            raise ValueError(f"missing rules evidence: {key}")
    if c["defined"] > c["all"]:
        raise ValueError("invalid rules coverage")
    keys = ("listenDocument","identicalWithinSubscription","distinctWithinSubscription","listenOpen","listenRemove","resets","batchGet","aggregations","runQuery","writeStreamACK","commitACK","tx","txAttempts")
    classification = ("firstOrChangedTarget","sameTargetReplay","resumedTargetReplay","ambiguousTargetReplay","readdedTargetVersion","unknownTargetDelivery")
    keys += classification + ("targetDeliveries","unassignedMessages","targetOpens","resumeOpens","aggregationSent")
    for k in keys:
        if type(m.get(k)) is not int or m[k] < 0:
            raise ValueError(f"missing or invalid counter: {k}")
    out = {k:m[k] for k in keys}
    if sum(out[k] for k in classification) != out["targetDeliveries"]:
        raise ValueError("target delivery classification mismatch")
    if out["aggregationSent"] < out["aggregations"]:
        raise ValueError("aggregation response without measured request")
    out["rulesEvaluationAll"] = c["all"]
    out["rulesEvaluationDefined"] = c["defined"]
    # This is a transport counter, NOT a bill or a registerLookup reconstruction.
    out["transportProxy"] = sum(out[k] for k in ("firstOrChangedTarget","ambiguousTargetReplay","readdedTargetVersion","unknownTargetDelivery","unassignedMessages","listenOpen","listenRemove","batchGet","aggregationSent","runQuery"))
    out["rawTransportProxy"] = sum(out[k] for k in ("listenDocument","listenOpen","listenRemove","batchGet","aggregationSent","runQuery"))
    return out

if __name__ == "__main__":
    baseline, candidate, mode = sys.argv[1:]
    if mode not in ("normal","stress"):
        raise ValueError("invalid scenario")
    a,b=extract(baseline,mode),extract(candidate,mode)
    delta={k:b[k]-a[k] for k in a}
    pct={k:round(100*(a[k]-b[k])/a[k],2) if a[k] else None for k in a}
    print(json.dumps({"schema":"moqi-p0-coverage-v2","scenario":mode,"players":20,"rounds":12,"baseline":a,"candidate":b,"delta":delta,"reductionPercent":pct,"billing":"not measured","registerLookup":"not measured"},ensure_ascii=False,sort_keys=True))
