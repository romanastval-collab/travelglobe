#!/usr/bin/env python3
"""Fail-closed M12k comparison; no deployment decision from software results."""
import argparse,json,statistics
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('reports',nargs='+',type=Path);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
reports=[json.loads(f.read_text()) for f in a.reports];allrows=[r for q in reports for r in q['rows']];valid=[r for r in allrows if r['status']=='complete' and not r['errors']];observed=[r for r in allrows if not r['errors'] and r['startup']];cold=[(r,s) for r in observed for s in r['startup'] if s['label']=='cold']
def med(values):return round(statistics.median(values),2) if values else None
summary={}
for label in ['cold','warm','offline']:
 summary[label]={}
 for v in ['control','candidate']:
  rows=[s for r in observed if r['variant']==v for s in r['startup'] if s['label']==label]
  if not rows:continue
  q={'n':len(rows),'baseMs':med([s['baseMs'] for s in rows]),'reliefMs':med([s['reliefMs'] for s in rows]),'fullSubmitMs':med([s['fullSubmitMs'] for s in rows]),'beforeNominal':sum(s['beforeNominal'] for s in rows),'allStep1':all(s['step']==1 for s in rows),'allControlled':all(s['controlled'] for s in rows),'allNoServerCritical':all(not s['serverCritical'] for s in rows),'renderers':sorted(set(s['renderer'] or 'unknown' for s in rows)),'bufferTrace':[],'bufferResizeMs':[]}
  for s in rows:
   m={x['name']:x for x in s['marks']};q['bufferTrace'].append(m.get('w-m12k-first-buffer',{}).get('detail'))
   if 'w-m12j-buffer-start' in m and 'w-m12j-buffer-end' in m:q['bufferResizeMs'].append(round(m['w-m12j-buffer-end']['t']-m['w-m12j-buffer-start']['t'],2))
  summary[label][v]=q
motion={}
for name in ['rotation','zoom']:
 motion[name]={}
 for v in ['control','candidate']:
  rows=[m for r in observed if r['variant']==v for m in r['motion'] if m['name']==name];samples=[x['frameStats'] for x in rows if x['frameStats']['n']]
  if samples:motion[name][v]={'tests':len(samples),'intervals':[x['n'] for x in samples],'p95':med([x['p95'] for x in samples]),'p99':med([x['p99'] for x in samples]),'rafFPS':med([x['fps'] for x in samples]),'renderedFPS':med([x['renderedFPS'] for x in rows if x.get('renderedFPS') is not None]),'stepUnchanged':all(x['finalStep']==1 and all(t==1 for t in x['steps']) for x in rows)}
restores=[]
for r in allrows:
 for s in r['restore']:
  events=s.get('lostRestoredEvents',[]);ev={x['type']:x['t'] for x in events};rec=s.get('fullSubmitted');rt=rec['t']-ev['webglcontextrestored'] if rec and 'webglcontextrestored' in ev else None
  restores.append({'row':r['name'],'cycle':s['cycle'],'restoreToSubmitMs':rt,'lossDispatchMs':ev['webglcontextlost']-s['trigger'] if 'webglcontextlost' in ev and 'trigger' in s else None,'exactSamples':s.get('pixelsEqual'),'glError':s.get('glError'),'serverCritical':s.get('serverCritical'),'pageCritical':s.get('pageCritical'),'validEpoch':s.get('epoch',0)>s.get('oldEpoch',0)})
pixels=[r['pixels'] for r in observed if 'pixels' in r];exact=bool(pixels) and len(pixels)==len(observed) and all(x==pixels[0] and x.get('error')==0 for x in pixels)
pose_sets=[r['poses'] for r in observed if 'poses' in r];poses_exact=len(pose_sets)>=2 and all(x==pose_sets[0] and len(x)==3 and all(y['nonzero'] and y['error']==0 and y['step']==1 for y in x) for x in pose_sets)
cc=[s for r,s in cold if r['variant']=='candidate'];native=bool(cold) and all(q['environment']['native_requested'] and not q['environment']['headless'] for q in reports) and all(s['renderer'] and not any(k in s['renderer'].lower() for k in ['swiftshader','llvmpipe','software']) for _,s in cold)
fps_sufficient=all(set(v)=={'control','candidate'} and all(len(g['intervals'])>=3 and min(g['intervals'])>=100 for g in v.values()) for v in motion.values())
fps_nr=fps_sufficient and all(v['candidate']['p95']<=v['control']['p95'] and v['candidate']['p99']<=v['control']['p99'] and v['candidate']['stepUnchanged'] and v['control']['stepUnchanged'] for v in motion.values())
cache_pass=all(set(summary[lab])=={'control','candidate'} and all(x['allControlled'] and x['allNoServerCritical'] for x in summary[lab].values()) for lab in ['warm','offline'])
restore_pass=len(restores)>=4 and all(s['validEpoch'] and s['exactSamples'] and s['glError']==0 and s['serverCritical']==[] and s['pageCritical']==[] and s['restoreToSubmitMs'] is not None for s in restores)
gates={'nativeRendererEvidence':native,'threePairsCold':len(cc)>=3 and len(cold)==len(cc)*2,'candidateAllColdBaseBy1500ReliefAndFullBy2000':bool(cc) and all(s['baseMs']<=1500 and s['reliefMs']<=2000 and s['fullSubmitMs']<=2000 and s['beforeNominal'] for s in cc),'fpsSampleSufficient':fps_sufficient,'sampledFPSNonRegression':fps_nr,'sampledGPUTextureEquality':exact,'threeFixedFieldFramebufferHashesExact':poses_exact,'actualSWControlledNoCriticalServerRequests':cache_pass,'repeatedOfflineWebGLRestore':restore_pass,'allTestRowsClean':len(valid)==len(allrows),'physicalIPhoneEvidence':False,'fullScenePixelEqualityAndDeviceMemoryEvidence':False}
out={'decision':'DO NOT PROMOTE — physical-device and complete release gates remain open','reportFiles':[f.name for f in a.reports],'startup':summary,'motion':motion,'restore':restores,'textureSamplesExact':exact,'gates':gates,'failedRows':[{'name':r['name'],'status':r['status'],'failure':r.get('failure'),'errors':r['errors']} for r in allrows if r not in valid]};a.out.write_text(json.dumps(out,indent=2));print(json.dumps(out,indent=2))
