#!/usr/bin/env python3
"""Offline structural, timing-model and exact asset geometry checks.
Nothing in this file constitutes a native GPU or visual acceptance."""
import argparse,ast,hashlib,io,json,re,sys,tempfile,zipfile
from pathlib import Path
from PIL import Image
import numpy as np
from splash_candidates import *
from render_review import CURVES,curves,bezier,archive,Model
import native_runner as native
def rect(im):
    a=np.asarray(im.convert('RGB'));m=np.min(a,axis=2)>100;yy,xx=np.where(m)
    return [int(xx.min()),int(yy.min()),int(xx.max()),int(yy.max())]
def run(source,candidates,historical):
    checks={}
    def check(name,condition):
        assert condition,name;checks[name]='pass'
    check('248-source-SHA',verify(source)==248)
    before=(source/REL).read_bytes();records=json.loads((candidates/'CANDIDATES.json').read_text())
    # No new selectors, declarations, CSS properties, keyframes, timings or
    # dynamic CSS paint properties. Exact rule structure and static tokens.
    def structure(s):
        s=s.decode();s=re.sub(r'cubic-bezier\([^)]*\)|ease-in-out','EASING',s)
        s=re.sub(r'#040508 \d+%,rgba\(4,5,8,\.[0-9]+\) \d+%,rgba\(4,5,8,\.[0-9]+\) \d+%,transparent 141%','STOPS',s)
        return s
    def timing(s):return re.findall(r'\b\d+ms\b',s.decode())
    for name in REPLACEMENTS:
      after=transform(before,name)
      check(name+'-only-curves-stops',structure(after)==structure(before))
      check(name+'-duration-delay-identical',timing(after)==timing(before))
      check(name+'-same-gradient-count',after.count(b'radial-gradient(')==before.count(b'radial-gradient(')==1)
      check(name+'-sealed-file',after==(candidates/(name+'.css')).read_bytes())
      check(name+'-patch-SHA',sha((candidates/(name+'.patch')).read_bytes())==next(x['patch'] for x in records['variants'] if x['variant']==name))
      for k in ('base','veil','glints','word','ui'):
        v=CURVES[name][k];a=[bezier(i/1000,v) for i in range(1001)]
        check(name+'-'+k+'-monotone-unit',a[0]==0 and a[-1]==1 and all(0<=x<=1 for x in a) and all(x<=y for x,y in zip(a,a[1:])))
      check(name+'-fixed-start-end',curves(0,name)==curves(0,'control') and curves(3500,name)==curves(3500,'control'))
    # Confirm the drawn model numerical curves match the sealed CSS tokens,
    # including the different initial easing of glints.
    for name in ['control',*REPLACEMENTS]:
      s=transform(before,name).decode();v=CURVES[name]
      for k in ('base','veil','glints','word','ui'):
        if name=='control' and k=='glints':check('model-control-glints','900ms 1300ms ease-in-out' in s);continue
        vals=[tuple(map(float,x.split(','))) for x in re.findall(r'cubic-bezier\(([^)]*)\)',s)]
        check('model-'+name+'-'+k,tuple(v[k]) in vals)
      grad=re.search(r'#040508 (\d+)%,rgba\(4,5,8,(\.[0-9]+)\) (\d+)%,rgba\(4,5,8,(\.[0-9]+)\) (\d+)%,transparent (\d+)%',s)
      check('model-'+name+'-gradient',[int(grad[i])/100 for i in (1,3,5,6)]==v['stops'] and [1,float(grad[2]),float(grad[4]),0]==v['a'])
    imgs,meta=archive(historical)
    m=Model(imgs,w=196)
    check('all-model-first-final-identical',all(m.frame(t,v).tobytes()==m.frame(t,'control').tobytes() for v in REPLACEMENTS for t in (0,3500)))
    # Exact PNG dimensions; new files smaller; center and width consistent with
    # current dark splash on every supported size. NOT physical iOS PWA approval.
    baseline=rect(imgs['first']);ref=None
    for a in records['separatePwaAssetCandidate']:
      p=candidates/'pwa-alignment'/Path(a['path']).name;old=(source/a['path']).read_bytes()
      im=Image.open(p);w,h=im.size;x1,y1,x2,y2=rect(im)
      check('native-size-and-bytes-'+p.name, (w,h)==(a['width'],a['height']) and sha(old)==a['beforeSHA256'] and sha(p.read_bytes())==a['afterSHA256'] and len(p.read_bytes())<len(old))
      check('native-logo-geometry-'+p.name,abs((x1+x2)/2-w/2)<w*.005 and abs((y1+y2)/2-h/2)<w*.02 and .87<(x2-x1+1)/w<.89)
      if (w,h)==(1179,2556):ref=[x1,y1,x2,y2]
    check('native-reference-logo-bbox-within-2px',ref is not None and all(abs(x-y)<=2 for x,y in zip(ref,baseline)))
    # Exact unchanged timing code: compare named symbols with previous pinned
    # runner; AST comparison avoids source whitespace or CLI-only changes.
    orig=ast.parse(native.old.ORIGINAL.read_text());new=ast.parse(native.runner_source())
    def symbols(tree):return {x.name:ast.dump(x,include_attributes=False) for x in tree.body if isinstance(x,(ast.FunctionDef,ast.AsyncFunctionDef))}
    a,b=symbols(orig),symbols(new)
    for k in ('startup','restore','rss_snapshot','stats','evaluate'):
      check('runner-timed-AST-'+k,k in a and a[k]==b[k])
    check('native-runner-no-software-override','--software' in (HERE/'native_runner.py').read_text() and 'Physical Mac only' in (HERE/'native_runner.py').read_text())
    return {'status':'software-structural-only-not-accepted','checks':checks,'passed':len(checks),'nativeLogoBox':baseline,'alignedLogoBox':ref,'activationAuthorized':False,'publicationAuthorized':False}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--candidates',type=Path,required=True);p.add_argument('--archive',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
    if a.out.exists():p.error('No overwrite')
    d=run(a.source,a.candidates,a.archive);a.out.write_text(json.dumps(d,indent=2)+'\n');print(d['passed'],'software checks passed.')
