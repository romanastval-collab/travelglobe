#!/usr/bin/env python3
"""Offline audit of the supplied historical physical Mac M14b archive.
No extraction or execution of the archive; no user screenshots exported."""
import argparse,hashlib,io,json,zipfile,collections
from pathlib import Path,PurePosixPath
import numpy as np
from PIL import Image

def image(z,name,expected=None):
    raw=z.read(name);sha=hashlib.sha256(raw).hexdigest()
    if expected is not None and sha!=expected:raise ValueError('Capture hash mismatch: '+name)
    with Image.open(io.BytesIO(raw)) as im:
        assert im.format=='PNG';im.load();return np.array(im.convert('RGB')),sha

def metrics(a,b):
    if a.shape!=b.shape:return {'sameSize':False}
    diff=np.abs(a.astype(np.int16)-b.astype(np.int16));anydiff=np.any(diff,axis=2)
    return {'sameSize':True,'exact':not bool(anydiff.any()),'changedPixelPct':round(float(anydiff.mean()*100),5),'meanChannelDifference':round(float(diff.mean()),5),'maxChannelDifference':int(diff.max())}

def audit(path):
    rows={};paired=[];capture_total=0;splash_total=0;bad=[];splash_hashes=[]
    with zipfile.ZipFile(path) as z:
        names=z.namelist();assert len(set(names))==len(names),'duplicate archive name'
        for n in names:
            if not n.endswith('/scenes.json'):continue
            parts=PurePosixPath(n).parts;assert len(parts)==3
            run=parts[0];variant='control' if '/M14b-control-' in n else 'fast' if '/M14b-fast-' in n else None;assert variant
            root=n.rsplit('/',1)[0];doc=json.loads(z.read(n));caps={};counts=collections.Counter();checks=collections.Counter(r['status'] for r in doc['checks'])
            for c in doc['captures']:
                rel=c['file'];assert rel and rel.startswith('scenes/') and '..' not in PurePosixPath(rel).parts
                a,sha=image(z,root+'/'+rel,c['sha256']);s=c['state'];assert rel not in caps
                expect=(2556,1179) if 'landscape' in rel else (1179,2556)
                dims=[a.shape[1],a.shape[0]];assert tuple(dims)==expect,(rel,dims)
                fault='primary-texture-unavailable' in rel
                counts['fault']+=int(fault)
                if not fault and (not s['ready'] or s['step']!=1 or s['buffer']!=dims):bad.append({'run':run,'variant':variant,'scene':rel,'ready':s['ready'],'step':s['step'],'buffer':s['buffer'],'image':dims})
                caps[rel]={'file':root+'/'+rel,'sha256':sha,'dims':dims,'pose':s['pose'],'ready':s['ready'],'step':s['step'],'buffer':s['buffer'],'skin':s['skin'],'look':s['look'],'selected':s['selected'],'tab':s['tab']};capture_total+=1
            splash=doc.get('splashCapture')
            if splash:
                assert splash=='splash.png';a,sha=image(z,root+'/'+splash);assert a.shape[:2]==(2556,1179);splash_total+=1;splash_hashes.append(sha)
            comet=next(c['evidence'] for c in doc['checks'] if c['name']=='three-comet-paths');ret=next(c['evidence'] for c in doc['checks'] if c['name']=='country-flight-and-return')
            rows[(run,variant)]={'checks':dict(checks),'errors':len(doc['errors']),'captures':caps,'cometNonzeroAlphaPixels':[r['alpha'] for r in comet],'directReturnPass':ret['directReturnPass'],'splash':bool(splash)}
        assert set(rows)=={('run-1','control'),('run-1','fast'),('run-2','control'),('run-2','fast')}
        comparisons=[(('run-1','control'),('run-1','fast')),(('run-2','control'),('run-2','fast')),(('run-1','control'),('run-2','control')),(('run-1','fast'),('run-2','fast'))]
        for left,right in comparisons:
            x,y=rows[left]['captures'],rows[right]['captures'];assert set(x)==set(y)
            for rel in sorted(x):
                a,_=image(z,x[rel]['file']);b,_=image(z,y[rel]['file']);m=metrics(a,b)
                m.update({'a':'/'.join(left),'b':'/'.join(right),'scene':rel,'samePose':x[rel]['pose']==y[rel]['pose'],'sameState':all(x[rel][k]==y[rel][k] for k in ('pose','ready','step','buffer','skin','look','selected','tab'))});paired.append(m)
    return {'status':'historic-archive-review-not-new-device-QA','shaVerifiedCaptures':capture_total,'decodedSplashFrames':splash_total,'distinctSplashSHA256':len(set(splash_hashes)),'qualityExceptionsNonFault':bad,'runs':{'/'.join(k):{**{a:b for a,b in v.items() if a!='captures'},'captureCount':len(v['captures'])} for k,v in rows.items()},'comparisons':paired,'limitation':'Historical screenshot timing varies; no pixel tolerance acceptance, no visual quality verdict. Splash only single sample per run; own SHA, not original recorded hash. Fallback intentionally not full.'}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('archive',type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args();assert not a.out.exists();r=audit(a.archive);a.out.write_text(json.dumps(r,indent=2));print(json.dumps({k:v for k,v in r.items() if k!='comparisons'},indent=2))
