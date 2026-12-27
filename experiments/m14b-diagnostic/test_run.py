import copy
import unittest
from run import (diagnostic_prefix, RUNNER, intervals, gap_stats, compare_pair,
                 aligned_value, LABELS)

def sample(label):
    return {"label":label,"raf":[0,16.7,33.4,83.5,100.2,116.9],
            "actualEndMs":120,"fcp":10,"fullSubmitMs":34,
            "splashStats":{"n":5,"p95":50.1,"p99":50.1},
            "marks":[{"name":"w-m3-job-start-1-boot","t":45},
                     {"name":"w-m3-job-end-1-boot","t":80}],
            "browserRSS":{"available":True,"partial":False,"rssKiBSum":100},
            "alignedMemory":[{"targetMs":4000,"comparable":True,
                              "rss":{"available":True,"partial":False,"rssKiBSum":90}},
                             {"targetMs":8000,"comparable":False,
                              "rss":{"available":True,"partial":False,"rssKiBSum":90}}]}
class Tests(unittest.TestCase):
    def test_pinned_prefix(self):
        raw=RUNNER.read_bytes(); prefix=diagnostic_prefix(raw)
        compile(prefix,str(RUNNER),"exec")
        self.assertIn("s['raf']",prefix)
        self.assertNotIn("async def main():",prefix)
        self.assertIn("s['rssBeforeMs']",prefix)
        with self.assertRaises(ValueError):diagnostic_prefix(raw+b"\n")
    def test_gap(self):
        self.assertAlmostEqual(gap_stats(sample("cold")["raf"])["p99"],50.1)
        g=intervals(sample("cold"))
        self.assertEqual(len(g),1)
        self.assertEqual(g[0]["overlappingJobs"][0]["name"],"w-m3-job-1-boot")
        self.assertEqual(intervals(sample("cold"),stop=50),[])
    def test_pairs(self):
        a=[sample(l) for l in LABELS];b=copy.deepcopy(a)
        b[1]["fcp"]=26
        b[1]["alignedMemory"][0]["rss"]["rssKiBSum"]=110
        result=compare_pair(a,b)
        self.assertEqual(result["warm"]["fcpDeltaMs"],16)
        self.assertEqual(result["warm"]["alignedRSSDeltaKiB"]["4000"],20)
        self.assertIsNone(result["warm"]["alignedRSSDeltaKiB"]["8000"])
        self.assertEqual(result["cold"]["fcpDeltaMs"],0)
        with self.assertRaises(ValueError):compare_pair(a,b[:2])
    def test_missing_rss(self):
        s=sample("cold");s["alignedMemory"][0]["rss"]["partial"]=True
        self.assertIsNone(aligned_value(s,4000))
        self.assertIsNone(aligned_value(s,8000))
if __name__=="__main__":unittest.main()
