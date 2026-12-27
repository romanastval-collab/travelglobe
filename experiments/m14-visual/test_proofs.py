#!/usr/bin/env python3
import unittest
import run_visual,region_checks
from quality_gate import Test as SceneProofTests
class RegionProofTests(unittest.TestCase):
    def test_region(self):
        s={'pose':[7.72,45.98,60],'ready':True,'intro':False,'surfaceActive':True,'reliefAge':700,'step':1,'dpr':3,'buffer':[1179,2556],'drawingBuffer':[1179,2556],'epoch':1,'gen':2,'peak':{'id':'alps','loading':False,'age':700,'texture':True},'visibility':'visible','focus':True}
        p=[7.72,45.98,60];d=[1179,2556]
        self.assertFalse(region_checks.proof(s,s,p,'alps',d));self.assertTrue(region_checks.proof(s,dict(s,step=.5),p,'alps',d));self.assertTrue(region_checks.proof(s,s,p,'andes',d));self.assertTrue(region_checks.proof(s,dict(s,reliefAge=100),p,'alps',d))
    def test_scene_adapter_compiles(self):
        m=run_visual.scene_module();self.assertIn('drawingBuffer',m.STATE);self.assertIn('reliefAge',m.STATE);self.assertTrue(callable(m.scenes))
if __name__=='__main__':unittest.main()
