"""Pure harness tests (no physical GPU claim). Extract the shipped function definitions, never boot server on import."""
import ast,asyncio,json,os,statistics,subprocess
from pathlib import Path
from types import SimpleNamespace
p=Path(__file__).with_name('run-m12l.py');tree=ast.parse(p.read_text());selected={'classify','restore','rss_snapshot','summary'}
ns={'asyncio':asyncio,'statistics':statistics,'subprocess':subprocess}
exec(compile(ast.Module(body=[n for n in tree.body if isinstance(n,(ast.FunctionDef,ast.AsyncFunctionDef)) and n.name in selected],type_ignores=[]),str(p),'exec'),ns)
classify=ns['classify'];cases=[]
def check(label,v,e):
 assert v==e,(label,v,e);cases.append(label)
check('no diagnostics',classify(None,1),'page-unresponsive/no-diagnostics')
check('extension error',classify({'error':'E'},1),'extension-or-observer-error')
check('no loss',classify({'events':[]},1),'no-loss-event')
e=[{'type':'webglcontextlost'}];check('no restore',classify({'events':e},1),'no-restore-event')
e=e+[{'type':'webglcontextrestored'}];check('no epoch',classify({'events':e,'last':{'epoch':1}},1),'app-epoch-not-advanced')
check('no textures',classify({'events':e,'last':{'epoch':2,'ready':False}},1),'app-texture-readiness-incomplete')
check('ready no frame',classify({'events':e,'last':{'epoch':2,'ready':True,'height':True,'ice':True,'full':False}},1),'ready-but-no-full-frame')
check('full gate incomplete',classify({'events':e,'last':{'epoch':2,'ready':True,'height':True,'ice':True,'full':True}},1),'full-frame-observed-but-gate-incomplete')
class CDP:
 async def send(self,m):assert m=='SystemInfo.getProcessInfo';return {'processInfo':[{'id':os.getpid(),'type':'browser'}]}
 async def detach(self):pass
class Browser:
 async def new_browser_cdp_session(self):return CDP()
async def memory():
 s=await ns['rss_snapshot'](Browser());assert s['available'] and s['rssKiBSum']>0 and s['sampledProcesses']==1;cases.append('isolated process RSS parser (mock CDP, real own process ps)')
 class BadBrowser:
  async def new_browser_cdp_session(self):raise RuntimeError('unavailable')
 r=await ns['rss_snapshot'](BadBrowser());check('RSS unavailable explicit',r['available'],False)
asyncio.run(memory())
class Context:
 def __init__(self):self.actions=[]
 async def set_offline(self,x):self.actions.append(x)
class Page:
 def __init__(self,fail=False):self.epoch=1;self.fail=fail;self.diag=None
 async def wait_for_function(self,*a,**k):
  if self.fail:raise TimeoutError('simulated')
  self.epoch+=1
async def mockeval(pg,expr,*a):
 if expr=='PIXELS':return {'base':[1],'height':[2],'error':0}
 if expr=='()=>_fields.initEpoch':return pg.epoch
 if expr=='TRIGGER':
  pg.diag={'trigger':100,'events':[{'type':'webglcontextlost','t':101}]+([] if pg.fail else [{'type':'webglcontextrestored','t':801}]),'last':{'epoch':pg.epoch+1,'ready':True,'height':True,'ice':True,'full':True}};return True
 if expr=='()=>window.__m12lStopCycle?.()':return pg.diag
 if expr=='SNAP':return {'epoch':pg.epoch,'marks':[{'name':'w-m12k-full-submitted','t':1300,'detail':{'epoch':pg.epoch,'step':1}}],'heap':1,'jobs':0}
 raise AssertionError(expr)
ns.update({'evaluate':mockeval,'PIXELS':'PIXELS','RESTORE_TRIGGER':'TRIGGER','SNAP':'SNAP','READY':'READY','save':lambda:None,'requests':[],'args':SimpleNamespace(restore_timeout=10)})
async def restore_tests():
 c=Context();row={'name':'mock','criticalRequests':[],'restore':[]};ok=await ns['restore'](Page(),c,row,2,Browser());check('both rapid/settled cycles succeed',ok,True);check('cycles count',len(row['restore']),2);check('restore event timer',row['restore'][0]['restoreToSubmitMs'],499);check('rapid second cycle',row['restore'][1]['settleMs'],0);check('offline restored flag',c.actions,[True,False]);assert 'browserRSS' not in row['restore'][0] and row['restore'][1]['browserRSS']['available']
 c=Context();row={'name':'mock-failure','criticalRequests':[],'restore':[]};ok=await ns['restore'](Page(True),c,row,3,Browser());check('timeout not pass',ok,False);check('classification preserved',row['restore'][0]['classification'],'no-restore-event');check('failed cycle stops future invalid cycles',len(row['restore']),1);check('offline flag cleaned on timeout',c.actions,[True,False])
asyncio.run(restore_tests())
# Summary must fail closed even when the candidate meets synthetic local gates.
def mkrow(v,i):
 times={'m12k':200,'m12l':150};rows=[]
 for l in ['cold','warm','offline']:
  t=times[v];rows.append({'label':l,'baseMs':t,'reliefMs':t+10,'baseSubmitMs':t+5,'fullSubmitMs':t+20,'beforeNominal':True,'beforeHandoff':True,'handoffLateByMs':2,'step':1,'full':True,'ready':True,'controlled':l!='cold','serverCritical':[],'renderer':'ANGLE Apple M4','marks':[{'name':'w-m12k-first-buffer','detail':{'exact':l=='cold' or v=='m12l','initial':l=='cold' or v=='m12l'}}]})
 return {'name':f'{v}-{i}','variant':v,'startup':rows,'motion':[{'name':n,'frameStats':{'n':300,'p95':17.6,'p99':17.7},'renderedFPS':60,'finalStep':1,'steps':[1]*300} for n in ('rotation','zoom')],'restore':[{'cycle':j,'oldEpoch':j,'epoch':j+1,'status':'complete','pixelsEqual':True,'glError':0,'serverCritical':[],'pageCritical':[],'triggerToSubmitMs':1250} for j in (1,2,3)],'status':'complete','errors':[],'pixels':{'error':0},'poses':[{'nonzero':True,'error':0,'step':1}]*3}
ns.update({'args':SimpleNamespace(pairs=3,software=False,headless=False,small=False,restore_cycles=3),'platform':SimpleNamespace(system=lambda:'Darwin'),'report':{'rows':[mkrow(v,i) for i in range(3) for v in ('m12k','m12l')]}})
q=ns['summary']();check('strict synthetic speed gate',q['gates']['cachedLatencyMedianNonRegression'],True);check('18 synthetic cycles gate both variants',q['gates']['repeatedOfflineRestoreCandidate'] and q['gates']['repeatedOfflineRestoreM12kReference'],True);check('physical phone never fabricated',q['gates']['physicalIPhoneEvidence'],False);check('native GPU memory never inferred from RSS',q['gates']['nativeGPUAndSystemMemoryEvidence'],False);assert q['decision'].startswith('DO NOT PROMOTE');cases.append('explicit no automatic promotion')
for row in ns['report']['rows']:
 if row['variant']=='m12l':row['startup'][-1]['baseMs']=250
check('offline regression blocks gate',ns['summary']()['gates']['cachedLatencyMedianNonRegression'],False)
ns['report']['rows'][1]['restore'].pop();check('missing cycle blocks gate',ns['summary']()['gates']['repeatedOfflineRestoreCandidate'],False)
ns['report']['rows']=[];check('missing browser fail closed',ns['summary']()['gates']['nativeMacEvidence'],False)
print(json.dumps({'status':'PASS','cases':len(cases),'tests':cases},indent=2))
