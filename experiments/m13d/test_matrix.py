"""Pure gate tests; synthetic input is never saved as Mac evidence."""
import copy, importlib.util, unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('matrix_runner',Path(__file__).with_name('run-m13d.py'))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

def data(n=2,labels=('cold',)):
    r={'status':'complete','environment':{'os':'Darwin','machine':'arm64','native_requested':True,'headless':False,'dpr':3},'rows':[]}
    for v in (m.REF,m.CAND):
        for i in range(n):
            x=120 if v==m.REF else 110
            start={'baseMs':x,'reliefMs':x+5,'baseSubmitMs':x+3,'fullSubmitMs':x+10,'fcp':x-10,
                   'beforeNominal':True,'beforeHandoff':True,'handoffLateByMs':5,'step':1,'ready':True,'full':True,
                   'renderer':'ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)','buffer':[1179,2556],'size':[393,852,3],
                   'heap':x*1000,'browserRSS':{'available':True,'partial':False,'rssKiBSum':x*100}}
            mem={**start,'jobs':0,'retainedSources':2}
            row={'variant':v,'status':'complete','browserVersion':'159','errors':[],'startup':[dict(start,label=l) for l in labels],
                 'motion':[{'name':name,'steps':[1]*120,'finalStep':1,'renderedFPS':60,'drawIntervalStats':{'n':120,'p95':16.7,'p99':16.8}} for name in ('rotation','zoom')],
                 'restore':[{'status':'complete','memory':mem} for _ in range(3)],'settledMemory':mem}
            r['rows'].append(row)
    return r
class MatrixTests(unittest.TestCase):
    def test_select(self):
        good=m.screen(data());self.assertTrue(good['eligible'])
        self.assertEqual(m.select({'m13b':good,'m13c':good}),('m13b',True))
        self.assertEqual(m.select({}),('m13b',False))
    def test_reject(self):
        for key,value in [('renderer','SwiftShader'),('step',2),('buffer',[393,852]),('fullSubmitMs',2001),('baseSubmitMs',1000),('beforeHandoff',False),('fcp',999),('handoffLateByMs',51)]:
            r=data();r['rows'][-1]['startup'][0][key]=value
            self.assertFalse(m.screen(r)['eligible'],key)
        r=data();r['environment']['os']='Linux';self.assertFalse(m.screen(r)['eligible'])
        self.assertFalse(m.screen({'rows':[]})['eligible'])
    def test_final(self):
        r=data(3,('cold','warm','offline'));s={'gates':{k:True for k in ('controlledCacheBehaviorUnchanged','fpsSamplesSufficient','fpsNonRegression','textureSamplesEqual','fixedFieldPosesEqual','repeatedOfflineRestoreCandidate','repeatedOfflineRestoreM12kReference','modernRowsClean')}}
        self.assertTrue(m.confirmation(r,s)['nativeDiagnosticPass'])
        for key,val in [('heap',None),('jobs',1)]:
            x=copy.deepcopy(r);x['rows'][-1]['settledMemory'][key]=val
            self.assertFalse(m.confirmation(x,s)['nativeDiagnosticPass'],key)
        x=copy.deepcopy(r);x['rows'][-1]['motion'][0]['drawIntervalStats']['p99']=100
        self.assertFalse(m.confirmation(x,s)['nativeDiagnosticPass'])
        self.assertFalse(m.confirmation(r,{})['nativeDiagnosticPass'])
        self.assertFalse(m.confirmation({}, {})['nativeDiagnosticPass'])
if __name__=='__main__':unittest.main()
