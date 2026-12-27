#!/usr/bin/env python3
"""Offline tests. Synthetic negative inputs are NOT hardware measurements."""
import argparse,copy,json,subprocess,tempfile,zipfile,sys
from pathlib import Path
from unittest.mock import patch
import run_mac_pair as mac
import phone_pair as phone
import phone_intake as intake
from native_runner import wrap_state
from candidate_catalog import MANIFEST
HERE=Path(__file__).resolve().parent
def run(source,history):
    result={}
    def test(name,fn):
        fn();result[name]='pass'
    def rejects(fn):
        try:fn()
        except (ValueError,SystemExit):return
        raise AssertionError('Expected rejection')
    def fake():
        v={'buffer':[1179,2556],'step':1,'hit':'globe','secondFrameOpportunityMs':3600,**{k:True for k in ('splashAbsent','introCleared','fieldVisible','globeVisible','globeInteractive','full')}}
        s={'buffer':[1179,2556],'size':[393,852,3],'step':1,'ready':True,'full':True,'renderer':'ANGLE (Apple, ANGLE Metal Renderer: Apple M4)','handoffVisible':v,'hasFocus':True,'visibility':'visible','worldGstep':None,'controlled':True,'serverCritical':[]}
        return {'status':'complete','environment':{'build':'control','os':'Darwin','machine':'arm64','native_requested':True,'headless':False,'dpr':3,'diagnosticOnly':True,'sourceRunnerSHA256':mac.DIAG_PIN},'integrity':{'verifiedOriginalFiles':248,'changedDerivedFiles':[{'path':'img/flags-svg/4x3/'+rel,'gitBlob':d} for rel,d in phone.repair.FLAG_SHA.items()]},'rows':[{'build':'control','status':'complete','browserVersion':'synthetic','blankPreflight':{'valid':True,'focus':True,'visibility':'visible','ts':[i*1000/60 for i in range(121)]},'startup':[dict(copy.deepcopy(s),label=l) for l in mac.LABELS],'motion':[{'name':n,'renderedFPS':60,'finalStep':1,'steps':[1],'drawIntervalStats':{'n':300}} for n in ('rotation','zoom')],'pixels':{'error':0},'poses':{'synthetic':True},'errors':[]}]}
    def assertions(condition):assert condition
    test('synthetic-preflight-positive',lambda:assertions(mac.preflight(fake())['pass']))
    for name,change in [
       ('30Hz',lambda d:d['rows'][0]['blankPreflight'].update(ts=[i*1000/30 for i in range(121)])),
       ('30fps-motion',lambda d:d['rows'][0]['motion'][0].update(renderedFPS=30)),
       ('DPR',lambda d:d['environment'].update(dpr=2)),
       ('step',lambda d:d['rows'][0]['motion'][0].update(steps=[1,.5])),
       ('focus',lambda d:d['rows'][0]['startup'][0].update(hasFocus=False)),
       ('hidden-globe',lambda d:d['rows'][0]['startup'][0]['handoffVisible'].update(globeVisible=False)),
       ('wrong-hit',lambda d:d['rows'][0]['startup'][0]['handoffVisible'].update(hit='splash')),
       ('warm-cache',lambda d:d['rows'][0]['startup'][1].update(controlled=False)),
       ('asset-drift',lambda d:d['integrity']['changedDerivedFiles'][0].update(gitBlob='wrong')),
       ('runner-drift',lambda d:d['environment'].update(sourceRunnerSHA256='wrong')),
       ('missing-pixels',lambda d:d['rows'][0].pop('pixels')),
       ('duplicate-label',lambda d:d['rows'][0]['startup'][1].update(label='cold')),
       ('software',lambda d:d['environment'].update(os='Linux')),
       ('lost-frame',lambda d:d['rows'][0]['startup'][0].update(buffer=[786,1704])),
    ]:
        d=fake();change(d);test('reject-'+name,lambda:assertions(not mac.preflight(d)['pass']))
    # Historical actual hardware evidence, never confused with new device tests.
    with zipfile.ZipFile(history) as z:
      names=[n for n in z.namelist() if '/M14b-control-' in n and n.endswith('/report.json')]
      assert len(names)==2
      for i,n in enumerate(names):
        doc=json.loads(z.read(n))
        test('historical-30fps-control-rejected-'+str(i+1),lambda:assertions(not mac.control_health(doc)['pass']))
    with tempfile.TemporaryDirectory() as root:
      root=Path(root);kit=root/'kit';(kit/'preview').mkdir(parents=True);chrome=root/'chrome';chrome.touch()
      for phase in ('preflight','control','review'):
        calls=[]
        def execute(args,**kw):
            calls.append(str(args[2]));return subprocess.CompletedProcess(args,0)
        def locate(path,pattern):return fake(),{'path':'synthetic','sha256':'synthetic'}
        with patch.object(mac.platform,'system',return_value='Darwin'),patch.object(mac.platform,'machine',return_value='arm64'),patch.object(mac.subprocess,'run',side_effect=execute),patch.object(mac,'locate_report',side_effect=locate),patch.object(mac,'preflight',return_value={'pass':phase!='preflight'}),patch.object(mac,'control_health',return_value={'pass':phase=='review'}),patch.object(mac.cr,'assess',return_value={'status':'synthetic-not-accepted'}):
            d=mac.run_pair(kit,root/phase,'sky-safe',str(chrome))
        test('orchestration-'+phase,lambda:assertions(len(calls)=={'preflight':1,'control':2,'review':3}[phase] and d['activationAuthorized'] is False and d['publicationAuthorized'] is False and d['phase']==phase))
      for x in ('http://a.test','https://github.com','https://x.github.io','https://localhost','https://127.0.0.1','https://a.test/path','https://x@a.test','https://public.example.com','https://a.test.','https://a..test','https://a.test?x=1'):
        test('reject-origin-'+x,lambda:rejects(lambda:phone.origin(x)))
      test('canonical-origin',lambda:assertions(phone.origin('https://A.test:443/')=='https://a.test'))
      test('private-origin',lambda:assertions(phone.origin('https://10.0.0.3:8443')=='https://10.0.0.3:8443'))
      test('same-origin-rejected',lambda:rejects(lambda:phone.pair(source,root/'same','https://A.test:443/','https://a.test','sky-safe')))
      for name in phone.FNS:
        out=root/name;f=phone.pair(source,out,'https://control.test','https://candidate.test',name)
        a,b=f['builds']
        test('fixture-'+name,lambda:assertions(a['session']!=b['session'] and a['verifiedOriginalFiles']==b['verifiedOriginalFiles']==248 and len(a['files'])==len(b['files'])==250 and all(a['files'][rel]==b['files'][rel]==MANIFEST[rel] for rel in ('css/sky401.css','css/sky396.css')) and f['activationAuthorized'] is False and len(f['sceneIds'])==21))
      # Evidence intake does not grant acceptance even for synthetic complete rows.
      def fake_phone(fixture):
        shot={'viewportGeometry':[393,852,3],'buffer':[1179,2556],'step':1,'ready':True,'ua':'synthetic iPhone','standalone':False,'epoch':5}
        vis=dict(shot,t2=1700,hit='globe',visibility='visible',**{k:True for k in ('splashAbsent','introCleared','fieldVisible','globeVisible','globeInteractive','hasFocus')})
        ts=[i*1000/60 for i in range(121)]
        return {'evidenceSchema':3,'fixtureSession':fixture['session'],'build':fixture['variant'],'manifest':fixture['manifestSHA256'],'derivedChanges':fixture['changedDerivedFiles'],'starts':[{'label':l,'initialOnline':l!='offline','initialControlled':l!='cold/uncontrolled','visible':copy.deepcopy(vis),'snapshot':copy.deepcopy(shot)} for l in ('cold/uncontrolled','warm-controlled','offline')],'motions':[[{'name':n,'steps':[1],'rawRAF':ts,'rawDrawRAF':ts} for n in ('rotation','zoom')]],'restores':[[{'cycle':i,'status':'pass','equal':True,'onlineDuringResult':False,'events':['lost','restored'],'after':copy.deepcopy(shot),'old':4,'triggerMs':10,'fullSubmitMs':1000} for i in (1,2,3)]],'textures':[{'snapshot':shot,'pixels':{'error':0,'synthetic':1}}],'guides':[{'rootVisible':True,'guide':{'visible':True,'index':1},'glints':[{}]*8}],'manual':[{'id':i,'note':'synthetic'} for i in phone.SCENES],'errors':[]}
      aa,bb=fake_phone(a),fake_phone(b)
      def evidence(d):return intake.assess(f,aa,d)
      v=evidence(bb)
      test('phone-intake-synthetic-never-accepted',lambda:assertions(all(v['candidate']['checks'].values()) and v['physicalDeviceConfirmed'] is False and v['activationAuthorized'] is False))
      for label,key,fn in [('wrong-session','identity',lambda x:x.update(fixtureSession='other')),('late','allThreeVisibleWithin2s',lambda x:x['starts'][2]['visible'].update(t2=3600)),('missing-scene','all21SceneObservations',lambda x:x['manual'].pop()),('no-restore','offlineThreeRestore',lambda x:x['restores'].clear()),('missing-raw','motionRaw',lambda x:x['motions'][0][0].pop('rawDrawRAF')),('low-step','foregroundNativeStarts',lambda x:x['starts'][0]['visible'].update(step=.5))]:
        d=copy.deepcopy(bb);fn(d);test('phone-intake-reject-'+label,lambda:assertions(evidence(d)['candidate']['checks'][key] is False))
      # Actual injected probe, execute only its early origin/data guard in VM.
      cfg={'origin':'https://control.test','token':'012345','variant':'control','manifest':'test','fixture':{},'changes':[],'scenes':phone.SCENES}
      js=phone.probe(cfg)
      guard=js[:js.index('const initialOnline=')]+'})();'
      cases=[{'origin':'https://wrong.test','data':{}},{'origin':cfg['origin'],'data':{'moy-globus-data-v1':'{}'}},{'origin':cfg['origin'],'data':{'m14-qa-session':'foreign'}},{'origin':cfg['origin'],'data':{'m14-qa-session':'012345','m14-qa-report':'{broken'}},{'origin':cfg['origin'],'data':{'m14-qa-session':'012345','m14-qa-report':'{}'}},{'origin':cfg['origin'],'data':{'m14-qa-report':'{}'}}]
      node_script="""const vm=require('vm'),assert=require('assert');const cases=CASES,source=SOURCE;for(const c of cases){let writes=0;assert.throws(()=>vm.runInNewContext(source,{location:{origin:c.origin,protocol:'https:'},isSecureContext:true,localStorage:{getItem:k=>c.data[k]??null,setItem:()=>writes++}}));assert.equal(writes,0)};""".replace('CASES',json.dumps(cases)).replace('SOURCE',json.dumps(guard))
      test('six-origin-storage-guards-no-writes',lambda:subprocess.run(['node','-e',node_script],check=True))
      observer=(HERE/'guide_observer.js').read_text(); wrapper=wrap_state('()=>({before:true})',observer)
      test('guide-wrapper-syntax',lambda:subprocess.run(['node','--check','-'],input=('const capture='+wrapper).encode(),check=True))
      script="""const assert=require('assert'),vm=require('vm');const css={display:'block',visibility:'visible',opacity:'1',width:'4px',height:'4px',animationName:'guidePulse',animationDuration:'8s'};let body={nodeType:1,className:'home'},root={nodeType:1,parentElement:body,querySelectorAll:()=>items},items=Array.from({length:8},(_,i)=>{let item={nodeType:1,parentElement:root,getBoundingClientRect:()=>({x:i,y:1,width:4,height:4})};item.querySelector=()=>({nodeType:1,parentElement:item});return item});let ctx={window:{},document:{querySelector:()=>root,visibilityState:'visible',hasFocus:()=>true,documentElement:{dataset:{}},body},getComputedStyle:(el,p)=>({...css,opacity:el.hidden?'0':'1',content:p?'""':null}),performance:{now:()=>1},innerWidth:393,innerHeight:852,devicePixelRatio:3,matchMedia:()=>({matches:false})};let fn=vm.runInNewContext('('+SOURCE+')',ctx),a=fn();assert.equal(a.glints.length,8);assert.equal(a.guide.index,1);assert.equal(a.guide.visible,true);assert.equal(a.guide.core.animationName,'guidePulse');assert(a.guide.vertical&&a.guide.horizontal);root.hidden=true;assert.equal(fn().guide.visible,false);""".replace('SOURCE',json.dumps(observer))
      test('guide-observation-visible-and-hidden',lambda:subprocess.run(['node','-e',script],check=True))
    return {'status':'software-only-not-hardware-acceptance','tests':result,'passed':len(result),'activationAuthorized':False,'publicationAuthorized':False}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True,type=Path);p.add_argument('--historical-zip',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args()
    if a.out.exists():p.error('Refusing to overwrite result')
    d=run(a.source.resolve(),a.historical_zip.resolve());a.out.write_text(json.dumps(d,indent=2)+'\n');print(d['passed'],'software checks passed; no physical QA.')
