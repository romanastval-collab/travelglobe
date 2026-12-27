#!/usr/bin/env python3
import json,subprocess,unittest
from pathlib import Path
from analyze_trace import analyze
from run_trace import trace_scene_module
HERE=Path(__file__).resolve().parent
class TraceTests(unittest.TestCase):
    def test_exact_decision(self):
        rows=[];raf=[];t=1000
        for i in range(60):
            prev=t;t+=1000/30;raf.append(t)
            rows.append({'t':t,'previousRender':prev,'previousLoop':prev,'moving':True,'ready':True,'step':1,'stepAfter':.83 if i==59 else 1,'nBefore':i,'nAfter':0 if i==59 else i+1,'avg':(t-1000)/60 if i==59 else None,'doneBefore':False,'pumped':0,'jobs':0,'phase':{'flight':True},'hidden':False,'renderMs':8,'storedAfter':'0.83' if i==59 else None})
        chunk={'origin':1,'initialStored':None,'rows':rows,'raf':raf,'dropped':0,'rafDropped':0,'label':'end:country-flight-and-return','t':t,'storedNow':'0.83','focus':True,'visibility':'visible'}
        r=analyze({'adaptiveTrace':[chunk]})['navigations'][0];self.assertTrue(r['completeDecisionEvidence']);self.assertEqual(r['decisions'][0]['counts']['singleObserverCallbackDelayed'],60);self.assertEqual(r['decisions'][0]['stepAfter'],.83)
        chunk['rows']=rows[1:];self.assertFalse(analyze({'adaptiveTrace':[chunk]})['navigations'][0]['completeDecisionEvidence'])
        chunk['rows']=[];self.assertFalse(analyze({'adaptiveTrace':[chunk]})['navigations'][0]['completeDecisionEvidence'])
    def test_observer(self):
        js='''const assert=require('node:assert/strict');global.window={};let step='0.5';global.sessionStorage={getItem:()=>step};global.document={hidden:false,hasFocus:()=>true,visibilityState:'visible'};global.requestAnimationFrame=f=>1;'''+(HERE/'observer.js').read_text()+'''\nconst o=window.__m14AdaptiveTrace,f={step:1,ready:true,tHL:true,iceOn:true,baseGen:[1,1],gen:1,pumped:0,jobs:[],c:{width:1179,height:2556}},p={n:59,last:100,sum:1966.7},g={_nR:100,_msR:10,k:1};o.before(133.3,100,true,f,p,g,{flight:true});f.step=.83;p.n=0;p.sum=0;p.avg=33.3;step='0.83';o.after(f,p);const d=o.drain();assert.equal(d.initialStored,'0.5');assert.equal(d.rows.length,1);assert.equal(d.rows[0].stepAfter,.83);assert.equal(d.rows[0].storedAfter,'0.83');assert.equal(o.drain().rows.length,0);'''
        subprocess.run(['node','-'],input=js.encode(),check=True)
    def test_scene_adapter(self):self.assertTrue(callable(trace_scene_module().scenes))
if __name__=='__main__':unittest.main()
