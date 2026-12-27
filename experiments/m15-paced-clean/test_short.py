#!/usr/bin/env python3
"""Software-only tests: synthetic metric fixtures are NOT hardware evidence."""
import argparse, copy, json, os, subprocess, sys, tempfile, unittest
from pathlib import Path
import short_mac as s
def sample(name,fast):
 d={'epoch':1,'gen':1,'w':1179,'h':2556,'at':500}
 stop=1700 if fast else 3600
 return {'label':name,'size':[393,852,3],'buffer':[1179,2556],'step':1,'full':True,'ready':True,'renderer':'ANGLE Metal Renderer: Apple M4','visibility':'visible','hasFocus':True,'worldGstep':None,'controlled':name!='cold','serverCritical':[],'epoch':1,'gen':1,
 'baseMs':140,'reliefMs':220,'baseSubmitMs':160,'fullSubmitMs':350,'beforeNominal':True,'beforeHandoff':True,'handoffLateByMs':0,'fcp':80,'actualEndMs':stop,
 'handoffVisible':{'buffer':[1179,2556],'step':1,'epoch':1,'hit':'globe','splashAbsent':True,'introCleared':True,'fieldVisible':True,'globeVisible':True,'globeInteractive':True,'full':True,'secondFrameOpportunityMs':stop+30},
 'marks':([{'name':'w-m15-paced-start','t':100},{'name':'w-m14b-native-submitted','t':500,'detail':d},{'name':'w-m14b-fast-admit','t':530,'detail':{'native':d}},{'name':'w-m14b-fast-complete','t':stop,'detail':{'native':d}}] if fast else []),
 'raf':[16.67*i for i in range(1,100 if fast else 210)],'splashStats':{'n':95 if fast else 207,'p95':16.7,'p99':17.0},'browserRSS':{'available':True,'partial':False,'rssKiBSum':800000},'heap':25000000,
 'alignedMemory':[{'targetMs':t,'comparable':True,'rss':{'available':True,'partial':False,'rssKiBSum':800000}} for t in (4000,8000)]}
def doc(name):
 fast=name=='paced-clean';changes=[{'path':k,'gitBlob':v} for k,v in s.FLAGS.items()]
 if fast:changes += [{'path':k,'before':v[0],'after':v[1]} for k,v in s.BEFORE_AFTER.items()]
 mem={'jobs':0,'retainedSources':2,'buffer':[1179,2556]}
 return {'status':'complete','environment':{'os':'Darwin','machine':'arm64','native_requested':True,'headless':False,'dpr':3,'build':name,'sourceRunnerSHA256':s.PINNED['m14b/runner.py'],'pacedCleanPatchSHA256':s.PATCH if fast else None},'integrity':{'verifiedOriginalFiles':248,'manifestSHA256':s.MANIFEST_HASH,'changedDerivedFiles':changes},
 'rows':[{'build':name,'status':'complete','browserVersion':'test-only','errors':[],'startup':[sample(l,fast) for l in s.LABELS],'blankPreflight':{'valid':True,'visibility':'visible','focus':True,'ts':[1000*i/60 for i in range(121)]},
 'motion':[{'name':n,'renderedFPS':60,'finalStep':1,'steps':[1]*300,'drawIntervalStats':{'n':299,'p95':16.8,'p99':17.0}} for n in ('rotation','zoom')],
 'pixels':{'base':[[0]*64]*3,'height':[[1]*64]*3,'error':0},'poses':[{'w':1179,'h':2556,'step':1,'nonzero':True,'error':0,'hash':'a'*64} for _ in range(3)],
 'restore':[{'cycle':i,'epoch':i+1,'status':'complete','pixelsEqual':True,'glError':0,'triggerToSubmitMs':1000,'memory':dict(mem),'fullSubmitted':{'detail':{'epoch':i+1,'buffer':[1179,2556],'step':1}},'serverCritical':[],'pageCritical':[]} for i in (1,2,3)],
 'settledMemory':dict(mem,step=1,heap=25000000,browserRSS={'available':True,'partial':False,'rssKiBSum':800000})}]}
class Tests(unittest.TestCase):
 def test_pins(self):
  self.assertEqual(s.sha(s.pin()),s.PATCH);t,_=s.prefix();compile(t,'runner','exec')
  self.assertNotIn('async def main():',t);self.assertIn("if args.variant=='paced-clean':Q+='&m14fast=1'",t)
 def test_pass_only_short(self):
  result=s.compare(doc('control'),doc('paced-clean'))
  self.assertEqual(result['status'],'short-screen-pass-not-accepted')
  self.assertTrue(all(result['shortGates'].values()))
  self.assertFalse(result['originalShortGates']['actualSceneChecksControl']);self.assertFalse(result['activationAuthorized'])
 def test_regressions(self):
  # Negative tests: each named altered input is independently rejected.
  mutations={
   'firstPaint':lambda b:b['rows'][0]['startup'][1].update(fcp=81),
   'textureSubmit':lambda b:b['rows'][0]['startup'][0].update(fullSubmitMs=351),
   'splashP99':lambda b:b['rows'][0]['startup'][0]['splashStats'].update(p99=17.1),
   'warmRSS':lambda b:b['rows'][0]['startup'][1]['browserRSS'].update(rssKiBSum=800001),
   'heap':lambda b:b['rows'][0]['startup'][1].update(heap=25000001),
   'alignedRSS':lambda b:b['rows'][0]['startup'][2]['alignedMemory'][0]['rss'].update(rssKiBSum=800001),
   'lateAlignedRSS':lambda b:b['rows'][0]['startup'][2]['alignedMemory'][0].update(comparable=False),
   'pacedFallback':lambda b:b['rows'][0]['startup'][0]['marks'].append({'name':'w-m15-paced-fallback','t':100}),
   'missingPacedProof':lambda b:b['rows'][0]['startup'][0]['marks'].pop(0),
   'fallback':lambda b:b['rows'][0]['startup'][2]['marks'].append({'name':'w-m14b-fallback','t':1000}),
   'visibleLate':lambda b:b['rows'][0]['startup'][0]['handoffVisible'].update(secondFrameOpportunityMs=2001),
   'focus':lambda b:b['rows'][0]['startup'][0].update(hasFocus=False),
   'FPS':lambda b:b['rows'][0]['motion'][0].update(renderedFPS=59.99),
   'step':lambda b:b['rows'][0]['motion'][1]['steps'].__setitem__(10,.5),
   'wrongDPRRestore':lambda b:b['rows'][0]['restore'][0]['fullSubmitted']['detail'].update(buffer=[786,1704]),
   'restoreRegression':lambda b:b['rows'][0]['restore'][1].update(triggerToSubmitMs=2001),
   'pose':lambda b:b['rows'][0]['poses'][0].update(hash='b'*64),
   'cache':lambda b:b['rows'][0]['startup'][2].update(serverCritical=['/img/fv4/base.webp']),
   'candidateIdentity':lambda b:b['integrity']['changedDerivedFiles'][-1].update(after='bad'),
   'chromeVersion':lambda b:b['rows'][0].update(browserVersion='different'),
   'missingMetric':lambda b:b['rows'][0]['startup'][0].update(fcp=None),
  }
  for name,f in mutations.items():
   with self.subTest(name=name):
    a,b=doc('control'),doc('paced-clean');f(b)
    self.assertEqual(s.compare(a,b)['status'],'not-accepted')
 def test_invalid_control(self):
  a=doc('control');a['rows'][0]['motion'][0]['renderedFPS']=30
  self.assertFalse(s.health(a,'control')['pass'])
  self.assertEqual(s.compare(a,doc('paced-clean'))['status'],'not-accepted')
 def test_pins_drift(self):
  with self.assertRaises(ValueError):s.once('abc','x','y')
 def test_host_guard(self):
  if not s.actual_mac():
   with tempfile.TemporaryDirectory() as d:
    p=Path(d)/'must-not-exist'
    with self.assertRaises(SystemExit):s.parent(Path(d),p,'/not-chrome')
    self.assertFalse(p.exists())
 def test_exact_derivation(self):
  if not SOURCE:return
  sys.path.insert(0,str(s.PARENT/'m14'));from common import prepare,MANIFEST
  with tempfile.TemporaryDirectory() as d:
   for v in ('control','paced-clean'):
    dest=Path(d)/v;prepare(SOURCE,dest);changes=s.derive(dest,s.HERE.parents[1],v)
    self.assertEqual(len(changes),2 if v=='control' else 5)
    self.assertEqual(sum(s.sha((dest/p).read_bytes())!=h for p,h in MANIFEST.items()),0 if v=='control' else 3)
  with tempfile.TemporaryDirectory() as d:
   dest=Path(d)/'control';prepare(SOURCE,dest);(dest/'js/app.js').write_text('drift')
   with self.assertRaises(ValueError):s.derive(dest,s.HERE.parents[1],'control')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--source',type=Path);a=p.parse_args();SOURCE=a.source.resolve() if a.source else None
 unittest.main(argv=[sys.argv[0]],verbosity=2)
