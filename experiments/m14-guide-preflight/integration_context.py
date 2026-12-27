#!/usr/bin/env python3
"""Read-only pre-integration context inventory. No apply/checkout/write to Main.
Unique textual context does not imply semantic or hardware acceptance."""
from pathlib import Path
import sys,importlib.util,difflib,hashlib,json,argparse
HERE=Path(__file__).resolve().parent
def mod(name,p):
    spec=importlib.util.spec_from_file_location(name,HERE.parent/p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
u=mod('uniform_prev','m14-celestial-uniform/build_uniform.py')
variants=[('sky-safe','js/sky401.js',u.sky_safe),('halo-pearl','js/globe.js',u.prev.pearl),('night-packed-uniform','js/fields.js',u.packed),('route-clarity','js/theme.js',u.visual.route_clarity),('camera-only','js/app.js',u.visual.camera)]
def sha(data):return hashlib.sha256(data).hexdigest()
def contexts(source):
    result=[]
    for variant,rel,fn in variants:
        b=(source/rel).read_bytes()
        assert sha(b)==u.prev.MANIFEST[rel],rel
        original=b.decode();new=fn(original)
        before=original.splitlines(keepends=True);after=new.splitlines(keepends=True)
        groups=list(difflib.SequenceMatcher(None,before,after,autojunk=False).get_grouped_opcodes(3))
        hunks=[]
        for g in groups:
            old=''.join(before[g[0][1]:g[-1][2]])
            assert old and original.count(old)==1,(variant,len(old))
            hunks.append({'startLine':g[0][1]+1,'lines':g[-1][2]-g[0][1],'sha256':sha(old.encode()),'oldContext':old})
        result.append({'variant':variant,'path':rel,'baseSHA256':sha(b),'candidateSHA256':sha(new.encode()),'hunks':hunks})
    return result
def compare(c,upstream):
    result=[]
    for x in c:
        s=(upstream/x['path']).read_text()
        hunks=[{**{k:v for k,v in h.items() if k!='oldContext'},'occurrences':s.count(h['oldContext'])} for h in x['hunks']]
        result.append({**{k:v for k,v in x.items() if k!='hunks'},'hunks':hunks,'exactUniqueContexts':sum(h['occurrences']==1 for h in hunks),'totalContexts':len(hunks),'status':'review-needed' if all(h['occurrences']==1 for h in hunks) else 'blocked-semantic-port'})
    return result
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True,type=Path);p.add_argument('--upstream',type=Path);p.add_argument('--contexts-only',action='store_true');a=p.parse_args()
    c=contexts(a.source)
    if a.contexts_only:print(json.dumps(c,ensure_ascii=False))
    elif a.upstream:print(json.dumps(compare(c,a.upstream),indent=2))
    else:p.error('For direct comparison specify --upstream (read-only local copy)')
