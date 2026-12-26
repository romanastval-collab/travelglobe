"""Conservative promotion gate, not a performance claim.
Software-GPU diagnostic JSON is never sufficient for release.
"""
import argparse,json
from pathlib import Path
SCENES=('orbit','zoom-halo','zoom-tiles')
def evaluate(perf,cache=None,real_device=False):
 reasons=[];evidence={}
 if not real_device:reasons.append('No actual Apple GPU/iPhone release-device evidence')
 if perf.get('device',{}).get('driver')!='loop':reasons.append('Benchmark not driven exclusively by the app render loop')
 if 'swiftshader' in perf.get('device',{}).get('renderer','').lower() or perf.get('device',{}).get('gpuMode')=='swiftshader':reasons.append('Software GPU only')
 for scene in SCENES:
  rows=perf.get(scene,[]);a=[r for r in rows if not r['candidate']];b=[r for r in rows if r['candidate']]
  if len(a)<2 or len(b)<2:reasons.append(scene+': missing 2 paired runs');continue
  def metrics(rows):
   n=sum(r['frames']['n'] for r in rows);over=sum(r['frames'].get('over25',0) for r in rows);over50=sum(r['frames'].get('over50',0) for r in rows)
   return {'samples':n,'worst_p95':max(r['frames'].get('p95',float('inf')) for r in rows),'over25_fraction':over/max(n,1),'over50':over50,'peak_texture_bytes':max(r['stats']['peakBytes'] for r in rows)}
  A,B=metrics(a),metrics(b);evidence[scene]={'control':A,'candidate':B}
  if min(A['samples'],B['samples'])<120:reasons.append(scene+': insufficient frame samples (<120 each)')
  # Proposed 60Hz budget, no increase vs control or reduced quality.
  if B['worst_p95']>18.5 or B['worst_p95']>A['worst_p95']+1:reasons.append(scene+': frame budget/non-regression failed')
  if B['over25_fraction']>.01 or B['over50']>0:reasons.append(scene+': visible long frames')
  if B['peak_texture_bytes']>A['peak_texture_bytes']:reasons.append(scene+': peak estimated texture storage regressed')
  if any(r['step']!=1 for r in rows):reasons.append(scene+': render resolution not fixed')
 for e in perf.get('exactBuffers',[]):
  if any(e['A'][k]!=e['B'][k] for k in ('bg','sky')):reasons.append('Visual raw buffer mismatch at '+str(e['pose']))
 if not perf.get('exactBuffers'):reasons.append('Missing pixel equality evidence')
 if cache:
  for k in ('installed-first','same-tab-repeat','fresh-offline'):
   r=cache.get(k)
   if not r or not r.get('sw') or r['marks'].get('w-fields',1e9)>3000 or r['marks'].get('w-hl',1e9)>3000:reasons.append(k+': startup target not met')
 else:reasons.append('Missing installed/repeat/offline checks')
 return {'status':'BLOCKED' if reasons else 'PASS_DIAGNOSTIC_CRITERIA','reasons':reasons,'scenes':evidence,'disclaimer':'A pass does not replace full release QA, real-device memory/gesture testing or Roman approval.'}
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('perf',type=Path);p.add_argument('--cache',type=Path);p.add_argument('--output',type=Path);p.add_argument('--real-device',action='store_true',help='Only set after verifying physical Apple hardware and renderer');a=p.parse_args()
 r=evaluate(json.loads(a.perf.read_text()),json.loads(a.cache.read_text()) if a.cache else None,a.real_device)
 out=json.dumps(r,indent=2);print(out)
 if a.output:a.output.write_text(out+'\n')
 raise SystemExit(0 if r['status']=='PASS_DIAGNOSTIC_CRITERIA' else 1)
