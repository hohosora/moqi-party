"""Synthetic evidence contract tests; no SDK or billing requests."""
import json
import tempfile
import unittest
from pathlib import Path
from compare import paired_p1

class Pair(unittest.TestCase):
    def test_round_capacity_and_missing_evidence(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            for n in (20,30,50):
                for r in (6,8,10,12):
                    for mode in ("normal","stress"):
                        a,b=root/'a',root/'b'
                        a.mkdir(exist_ok=True); b.mkdir(exist_ok=True)
                        m=dict(profile="p1",players=n,rounds=r,scenario=mode,confirmed_delivery=n*r,confirmed_players=n,confirmed_privateBallots=n*r,confirmed_voteReceipts=n*r,confirmedOwnAtBarrier=n*r,fault="none",recoveryEvents=[dict(kind="sdk-reconnect",round=i,clients=(n+3)//4,elapsedMs=100,transportProxy=1,rawTransportProxy=1,observedWriteACK=0) for i in range(r)] if mode=="stress" else [])
                        for key in ("listenDocument","identicalWithinSubscription","distinctWithinSubscription","listenOpen","listenRemove","resets","batchGet","aggregations","runQuery","writeStreamACK","commitACK","tx","txAttempts","firstOrChangedTarget","sameTargetReplay","resumedTargetReplay","ambiguousTargetReplay","readdedTargetVersion","unknownTargetDelivery","targetDeliveries","unassignedMessages","targetOpens","resumeOpens","aggregationSent"):
                            m[key]=0
                        m.update(listenDocument=1,distinctWithinSubscription=1,listenOpen=1,firstOrChangedTarget=1,targetDeliveries=1,targetOpens=1)
                        for p in (a,b):
                            (p/(mode+'-result.json')).write_text(json.dumps(m))
                            (p/(mode+'-rules.json')).write_text(json.dumps(dict(all=3,defined=2,sourceVerified=True)))
                        result=paired_p1(a,b,mode,n,r)
                        self.assertEqual(result["billing"],"not measured")
                        self.assertEqual(result["delta"]["transportProxy"],0)
                        for key,value in (("rounds",r+1),("confirmed_delivery",n*r-1),("confirmed_privateBallots",n*r-1),("fault","reload"),("recoveryEvents",None)):
                            (b/(mode+'-result.json')).write_text(json.dumps({**m,key:value}))
                            with self.assertRaises(ValueError): paired_p1(a,b,mode,n,r)
                        (b/(mode+'-result.json')).write_text(json.dumps(m))
                        (b/(mode+'-rules.json')).write_text(json.dumps(dict(all=3,defined=2)))
                        with self.assertRaises(ValueError): paired_p1(a,b,mode,n,r)
if __name__=="__main__": unittest.main()
