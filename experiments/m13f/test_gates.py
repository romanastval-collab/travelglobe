"""Synthetic gate unit tests only; never native evidence."""
import copy,unittest
from gates import visible_gate,m13f_confirmation
def sample():
    p={'epoch':1,'gen':2,'step':1,'buffer':[1179,2556],'height':True,'ice':True,'hw':1}
    return {'fullSubmitMs':200,'actualEndMs':1500,'fullSubmitDetail':p,
      'marks':[{'name':'w-m13f-reveal-start','t':430,'detail':p},{'name':'w-m13f-handoff','t':1495,'detail':p}],
      'handoffVisible':{'splashAbsent':True,'introCleared':True,'fieldVisible':True,'globeVisible':True,'globeInteractive':True,'full':True,'hit':'globe','step':1,'buffer':[1179,2556],'epoch':1,'secondFrameOpportunityMs':1534}}
class Gates(unittest.TestCase):
    def test_pass(self):self.assertTrue(visible_gate(sample()))
    def test_low_resolution(self):
        for key in ('fullSubmitDetail','handoffVisible'):
            s=copy.deepcopy(sample());s[key]['buffer']=[786,1704];self.assertFalse(visible_gate(s))
    def test_reject(self):
        mutations=[('secondFrameOpportunityMs',2001),('full',False),('globeInteractive',False),('hit','splash'),('epoch',2)]
        for k,v in mutations:
            s=sample();s['handoffVisible'][k]=v;self.assertFalse(visible_gate(s),k)
        s=sample();s['marks'].append({'name':'w-m13f-fallback'});self.assertFalse(visible_gate(s))
    def test_resize_evidence(self):
        s=sample()
        e=[1179,2556];g=[393,852,3,*e]
        d={'before':{'geometry':g,'buffer':e},'after':{'geometry':g,'buffer':e},'expected':e,'sameGeometry':True,'sameBuffer':True,'decision':'unchanged'}
        s['marks'].append({'name':'w-m13f-viewport-check','detail':d})
        self.assertTrue(visible_gate(s))
        d['after']['geometry']=[394,852,3,*e]
        self.assertFalse(visible_gate(s))
    def test_missing(self):self.assertFalse(m13f_confirmation({}, {})['nativeDiagnosticPass'])
if __name__=='__main__':unittest.main()
