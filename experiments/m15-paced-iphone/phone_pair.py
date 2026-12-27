#!/usr/bin/env python3
"""Sealed, isolated Paced Clean physical-iPhone fixtures. No device/server writes."""
import argparse,ast,hashlib,importlib.util,json,secrets,subprocess,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
PARENT=HERE.parent
def load(name,path):
 spec=importlib.util.spec_from_file_location(name,path)
 m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
pace=load('paced_mac_exact',PARENT/'m15-paced-clean/short_mac.py')
old=load('device_pair_exact',PARENT/'m15-device-handoff/phone_pair.py')
from common import Q,MANIFEST,prepare
from phone_pixels import PIXELS
def one(s,a,b):
 if s.count(a)!=1:raise ValueError('Probe anchor drift '+a[:90])
 return s.replace(a,b,1)
def digest(b):return hashlib.sha256(b).hexdigest()
def pose_source():
 pace.pin()
 tree=ast.parse((PARENT/'m14b/runner.py').read_text())
 found=[ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id=='POSES']
 if len(found)!=1:raise ValueError('Missing pinned pose readback')
 return found[0]
# Separate no-app/no-storage page. Check capability on actual Safari before
# candidate, do not use a polyfill or a change to the app.
PREFLIGHT="""<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Travel Lights QA preflight</title><pre id="out">Sampling Safari foreground rAF…</pre><script>
(async()=>{let ts=[],vis=[];document.addEventListener('visibilitychange',()=>vis.push({hidden:document.hidden,t:performance.now()}));
const supports=typeof globalThis.scheduler?.postTask==='function'&&typeof AbortController==='function';
let executed=false,taskError=null;
if(supports)try{await scheduler.postTask(()=>{executed=true},{priority:'user-visible',signal:new AbortController().signal})}catch(e){taskError=String(e)}
function tick(t){ts.push(t);if(ts.length<121){requestAnimationFrame(tick);return}
const d={ua:navigator.userAgent,secure:isSecureContext,origin:location.origin,online:navigator.onLine,controlled:!!navigator.serviceWorker.controller,visibility:document.visibilityState,focus:document.hasFocus(),viewport:[innerWidth,innerHeight,devicePixelRatio],postTaskSupported:supports,postTaskExecuted:executed,taskError,visibilityHistory:vis,rawRAF:ts};
window.__tlPreflight=d;document.getElementById('out').textContent=JSON.stringify(d,null,2)}
requestAnimationFrame(tick)})();
</script>"""
def probe(cfg):
 s=old.probe(cfg)
 s=one(s,"const initialOnline=navigator.onLine,initialControlled=!!navigator.serviceWorker.controller,frames=[];report.evidenceSchema=3;",
 """const initialOnline=navigator.onLine,initialControlled=!!navigator.serviceWorker.controller,frames=[];report.evidenceSchema=3;report.pacedPhoneSchema=1;
const supportsPacing=typeof globalThis.scheduler?.postTask==='function'&&typeof AbortController==='function';""")
 s=one(s,'return {time:performance.now(),fcp:', 'return {time:performance.now(),supportsPacing,heapTotal:performance.memory?.totalJSHeapSize??null,fcp:')
 # Same original startup window. Aligned samples occur AFTER evidence capture.
 # Only if an actual sample begins inside its matching time window; missing
 # samples stay missing. No forced GC, reads of GL, or extra draws.
 s=one(s,'report.starts.push({label:!initialOnline?',"""const alignedMemory=[];
 report.starts.push({alignedMemory,label:!initialOnline?""")
 s=one(s,'visibilityHistory:[...visibilityHistory]});save();\n const b=document.createElement(\'button\');',"""visibilityHistory:[...visibilityHistory]});save();
 for(const targetMs of [4000,8000]){
  const capture=()=>{const t=performance.now(),f=window._fields,g=window._dbg?.globe;
   const x={targetMs,t,heap:performance.memory?.usedJSHeapSize??null,heapTotal:performance.memory?.totalJSHeapSize??null,visibility:document.visibilityState,focus:document.hasFocus(),buffer:f?[f.c.width,f.c.height]:null,step:f?.step,valid:t>=targetMs-20&&t<=targetMs+100&&document.visibilityState==='visible'&&document.hasFocus()&&ready()};
   alignedMemory.push(x);save()};
  if(performance.now()>targetMs+100)alignedMemory.push({targetMs,valid:false,reason:'startup observation finished too late'});
  else setTimeout(capture,Math.max(0,targetMs-performance.now()));
 }
 const b=document.createElement('button');""")
 # Stop on the first incorrect physical buffer instead of running further restores.
 s=one(s,"if(r.status!=='pass')break}","""
if(r.status==='pass'){const v=r.after,geo=v.viewportGeometry||[],scale=Math.min(3,geo[2],3000/Math.max(geo[0],geo[1]));
 const native=geo[2]===3&&v.step===1&&v.buffer?.[0]===Math.round(geo[0]*scale)&&v.buffer?.[1]===Math.round(geo[1]*scale);
 if(!native||!Number.isFinite(r.fullSubmitMs)||r.fullSubmitMs-r.triggerMs>2000||r.fullSubmitMs<r.triggerMs){r.status='fail';r.error='Native restore buffer or deadline'}}
if(r.status!=='pass')break}""")
 s=one(s,'const captureGuide=()=>',"""const fieldPoses="""+pose_source()+""";
const capturePoses=async()=>{if(!ready())throw Error('Globe not ready');const v=await fieldPoses();(report.poses??=[]).push(v);save();return v};
const captureGuide=()=>""")
 s=one(s,"add('Capture guide CSS',captureGuide);","add('Capture fixed field poses',capturePoses);add('Capture guide CSS',captureGuide);")
 s=one(s,'motion,restore,snapshot,captureGuide,recordTextures,recordScenario};','motion,restore,snapshot,captureGuide,recordTextures,recordScenario,capturePoses};')
 s=one(s,"b.textContent='M14 QA'","b.textContent='M15 phone QA'")
 subprocess.run(['node','--check','-'],input=s.encode(),check=True,capture_output=True)
 return s
def build(source,dest,endpoint,variant):
 integrity=prepare(source,dest)
 changes=pace.derive(dest,HERE.parents[1],variant)
 # Original derivative manifest is verified before adding only QA observer and manifest.
 fixture=json.loads((dest/'tests/fixtures/trips_main.json').read_text())['data']
 url=endpoint+'/'+Q+('&m14fast=1' if variant=='paced-clean' else '')
 cfg={'origin':endpoint,'token':secrets.token_hex(16),'fixture':fixture,'manifest':integrity['manifestSHA256'],'variant':variant,'changes':changes,'scenes':old.SCENES}
 p=dest/'index.html';p.write_text(one(p.read_text(),'<head>','<head>\n<script>'+probe(cfg)+'</script>\n'))
 for p in dest.glob('*.webmanifest'):
  d=json.loads(p.read_text());d['name']='Travel Lights QA '+variant;d['short_name']='TL QA '+variant;d['start_url']='./'+Q+('&m14fast=1' if variant=='paced-clean' else '');p.write_text(json.dumps(d,ensure_ascii=False))
 (dest/'qa-preflight.html').write_text(PREFLIGHT)
 h={str(p.relative_to(dest)):digest(p.read_bytes()) for p in dest.rglob('*') if p.is_file()}
 allowed={'index.html'}|{r for r in MANIFEST if r.endswith('.webmanifest')}|(set(pace.BEFORE_AFTER) if variant=='paced-clean' else set())
 if set(h)!=set(MANIFEST)|set(pace.FLAGS)|{'qa-preflight.html'}:raise ValueError('Unexpected fixture tree')
 if {r for r in MANIFEST if h[r]!=MANIFEST[r]}!=allowed:raise ValueError('Unexpected source change')
 for rel,ab in pace.BEFORE_AFTER.items():
  if h[rel]!=ab[1 if variant=='paced-clean' else 0]:raise ValueError('Wrong runtime '+rel)
 return {'variant':variant,'origin':endpoint,'url':url,'preflight':endpoint+'/qa-preflight.html','session':cfg['token'],'manifestSHA256':cfg['manifest'],'verifiedOriginalFiles':len(MANIFEST),'changedOriginalFiles':sorted(allowed),'changedDerivedFiles':changes,'files':h}
def pair(source,dest,a,b,extra=()):
 a,b=old.origin(a,extra),old.origin(b,extra)
 if a==b:raise ValueError('Distinct private origins required')
 dest.mkdir(parents=True,exist_ok=False)
 builds=[build(source,dest/'control',a,'control'),build(source,dest/'candidate',b,'paced-clean')]
 x,y=[v['files'] for v in builds];expected={'index.html'}|set(pace.BEFORE_AFTER)|{r for r in x if r.endswith('.webmanifest')}
 if set(x)!=set(y) or {r for r in x if x[r]!=y[r]}!=expected:raise ValueError('Pair differs outside allowed files')
 r={'status':'phone-fixtures-built-not-tested','candidateCheckpoint':'77b3a12527d39b8148f23323241ac6134abe7f79','candidatePatchSHA256':pace.PATCH,'builds':builds,'sceneIds':old.SCENES,'activationAuthorized':False,'publicationAuthorized':False}
 (dest/'PHONE-FIXTURES.json').write_text(json.dumps(r,indent=2)+'\n')
 return r
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',required=True,type=Path);p.add_argument('--output',required=True,type=Path);p.add_argument('--control-origin',required=True);p.add_argument('--candidate-origin',required=True);p.add_argument('--authorized-private-host',action='append',default=[]);a=p.parse_args()
 r=pair(a.source.resolve(),a.output.resolve(),a.control_origin,a.candidate_origin,a.authorized_private_host)
 print('Fixtures built only; not tested on device.')
 for v in r['builds']:print(v['variant'],v['preflight'],v['url'])
