"""Same-tool paired comparison; never convert coverage evaluations into billed reads."""
import json
import sys
from pathlib import Path

def read(p):
    return json.loads(Path(p).read_text())

def extract(path, mode, players=20, rounds=12, profile="p0"):
    p = Path(path)
    m = read(p / (mode + "-result.json"))
    c = read(p / (mode + "-rules.json"))
    if profile == "p1":
        for key, expected in (("profile","p1"),("players",players),("rounds",rounds),("scenario",mode),("confirmed_delivery",players*rounds)):
            if m.get(key) != expected:
                raise ValueError(f"scenario evidence mismatch: {key}")
        delivery=[m.get("confirmedOwnAtBarrier",0),m.get("confirmedAckAtBarrier",0)]
        if any(type(x) is not int or x < 0 for x in delivery) or sum(delivery) != players*rounds:
            raise ValueError("incomplete delivery evidence")
        if c.get("sourceVerified") is not True:
            raise ValueError("missing rules source verification")
    for key, expected in (("confirmed_players",players),("confirmed_privateBallots",players*rounds),("confirmed_voteReceipts",players*rounds)):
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
    if profile == "p1":
        # ACK counters describe observed transport responses, not the cloud bill.
        for k in ("committed_rooms","committed_players","committed_roomInvites","committed_privateBallots","committed_voteReceipts","committed_clockSamples","committed_verify"):
            value=m.get(k,0)
            if type(value) is not int or value < 0:
                raise ValueError(f"invalid observed write ACK counter: {k}")
            out[k]=value
        out["observedWriteACK"]=out["writeStreamACK"]+out["commitACK"]
    return out

def paired_p1(baseline,candidate,mode,players,rounds):
    if mode not in ("normal","stress") or players not in (20,30,50) or rounds not in (6,8,10,12):
        raise ValueError("invalid P1 capacity scenario")
    a,b=extract(baseline,mode,players,rounds,"p1"),extract(candidate,mode,players,rounds,"p1")
    delta={k:b[k]-a[k] for k in a}
    pct={k:round(100*(a[k]-b[k])/a[k],2) if a[k] else None for k in a}
    return {"schema":"moqi-p1-coverage-v2-paired","scenario":mode,"players":players,"rounds":rounds,"baseline":a,"candidate":b,"delta":delta,"reductionPercent":pct,"billing":"not measured","registerLookup":"not measured","observedWriteACK":"transport evidence only, not all successful writes"}

if __name__ == "__main__":
    if sys.argv[1] == "--paired-p1":
        _, baseline, candidate, mode, players, rounds = sys.argv[1:]
        print(json.dumps(paired_p1(baseline,candidate,mode,int(players),int(rounds)),ensure_ascii=False,sort_keys=True))
        sys.exit(0)
    if sys.argv[1] == "--candidate-only":
        _, candidate, mode, raw_players = sys.argv[1:]
        players=int(raw_players)
        if players not in (30,50) or mode not in ("normal","stress"):
            raise ValueError("invalid isolated capacity scenario")
        metrics=extract(candidate,mode,players)
        print(json.dumps({"schema":"moqi-p0-coverage-v2","scenario":mode,"players":players,"rounds":12,"candidate":metrics,"baseline":None,"billing":"not measured","registerLookup":"not measured"},ensure_ascii=False,sort_keys=True))
        sys.exit(0)
    baseline, candidate, mode = sys.argv[1:]
    if mode not in ("normal","stress"):
        raise ValueError("invalid scenario")
    a,b=extract(baseline,mode),extract(candidate,mode)
    delta={k:b[k]-a[k] for k in a}
    pct={k:round(100*(a[k]-b[k])/a[k],2) if a[k] else None for k in a}
    print(json.dumps({"schema":"moqi-p0-coverage-v2","scenario":mode,"players":20,"rounds":12,"baseline":a,"candidate":b,"delta":delta,"reductionPercent":pct,"billing":"not measured","registerLookup":"not measured"},ensure_ascii=False,sort_keys=True))
