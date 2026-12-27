#!/usr/bin/env python3
"""B-final: exact M12k -> B -> B-final, static easing only. Retiming model
uses the existing M14b admission formula; NOT a new runtime fast path."""
import argparse,difflib,hashlib,json,re,subprocess,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m15-splash-polish'))
from splash_candidates import MANIFEST,REL,verify,sha,transform as base_transform
NAME='silk-final'
LAYERS={
 'base':(1800,975,(.28,.04,.42,1),(.26,.06,.46,1)),
 'veil':(1980,1120,(.30,.02,.41,1),(.29,.04,.45,1)),
 'glints':(1300,900,(.30,.04,.40,1),(.25,.06,.44,1)),
 'word':(1500,700,(.30,.02,.32,1),(.18,.06,.32,1)),
 'ui':(3100,400,(.30,.02,.36,1),(.27,.06,.42,1)),
}
def css(curve):return 'cubic-bezier('+','.join(str(v).removeprefix('0') if 0<v<1 else str(v) for v in curve)+')'
def final_transform(original,variant=NAME):
    if variant!=NAME:raise ValueError('only sealed silk-final')
    before=base_transform(original,'silk')
    catalogue=json.loads((HERE.parent/'m15-splash-polish'/'CANDIDATES.json').read_text())
    match=next(x for x in catalogue['variants'] if x['variant']=='silk')
    if sha(before)!=match['after']:raise ValueError('B baseline drift')
    text=before.decode()
    for _,_,old,new in LAYERS.values():
        matches=[m.group(0) for m in re.finditer(r'cubic-bezier\(([^)]*)\)',text) if tuple(map(float,m.group(1).split(',')))==old]
        if len(matches)!=1:raise ValueError('Curve anchor drift '+css(old))
        text=text.replace(matches[0],css(new),1)
    return text.encode()
def timing_plan(origin,proof):
    """Model the existing guarded M14b retime, no hardware proof fabricated.
    The input is a hypothetical *valid* full native proof time from navigation.
    The M14b poll stops if absolute performance.now()>800.
    """
    if not (0<=origin<=proof<=800):return {'status':'fallback-model','reason':'native-proof-deadline-or-invalid-clock'}
    elapsed=proof-origin;end=max(origin+1600,proof+1050)
    if end>1850 or any(delay<elapsed for delay,duration,_,_ in LAYERS.values()):return {'status':'fallback-model','reason':'animation-budget'}
    rate=(3500-elapsed)/(end-proof)
    if not 1<rate<=4:return {'status':'fallback-model','reason':'animation-rate'}
    phases={k:{'start':proof+(v[0]-elapsed)/rate,'end':proof+(v[0]+v[1]-elapsed)/rate,'duration':v[1]/rate} for k,v in LAYERS.items()}
    return {'status':'hypothetical-retiming-not-accepted','assumedFCP':origin,'assumedNativeProof':proof,'nominalEnd':end,'rate':rate,'prepare':proof+(2900-elapsed)/rate,'layers':phases,'actualHardwareProof':False,'activationAuthorized':False}
def progress(t,p):
    if t<=p['assumedNativeProof']:return 0
    return (t-p['assumedNativeProof'])*p['rate']+(p['assumedNativeProof']-p['assumedFCP'])
def build(source,out):
    verify(source);out.mkdir(parents=True,exist_ok=False)
    before=(source/REL).read_bytes();after=final_transform(before)
    delta=''.join(difflib.unified_diff(before.decode().splitlines(True),after.decode().splitlines(True),fromfile='a/'+REL,tofile='b/'+REL)).encode()
    with tempfile.TemporaryDirectory() as d:
      p=Path(d)/REL;p.parent.mkdir();p.write_bytes(before)
      def apply(*args):subprocess.run(['git','apply',*args,'-'],input=delta,cwd=d,check=True,capture_output=True)
      apply('--check');apply();assert p.read_bytes()==after
      apply('--reverse','--check');apply('--reverse');assert p.read_bytes()==before
    (out/'silk-final.patch').write_bytes(delta);(out/'silk-final.css').write_bytes(after)
    p=timing_plan(100,750)
    result={'status':'standalone-css-candidate-not-accepted','baselineFiles':len(MANIFEST),'variants':[{'variant':NAME,'scope':[REL],'before':sha(before),'after':sha(after),'patch':sha(delta),'reversibleExact':True}],'curves':{k:{'delay':d,'duration':du,'before':a,'after':b} for k,(d,du,a,b) in LAYERS.items()},'previewTiming':p,'noFastRuntimeChanges':True,'activationAuthorized':False,'publicationAuthorized':False}
    (out/'CANDIDATES.json').write_text(json.dumps(result,indent=2)+'\n');return result
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',required=True,type=Path);p.add_argument('--output',required=True,type=Path);a=p.parse_args()
    print(json.dumps(build(a.source.resolve(),a.output.resolve()),indent=2))
