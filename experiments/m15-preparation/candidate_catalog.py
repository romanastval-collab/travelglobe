#!/usr/bin/env python3
"""Sealed, independently reproducible M14 candidates. Never activates anything."""
import argparse,difflib,hashlib,importlib.util,json,subprocess
from pathlib import Path
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('context_prev',HERE.parent/'m14-guide-preflight/integration_context.py')
prev=importlib.util.module_from_spec(spec);spec.loader.exec_module(prev)
MANIFEST=prev.u.prev.MANIFEST
FNS={name:(rel,fn) for name,rel,fn in prev.variants}
def sha(b):return hashlib.sha256(b).hexdigest()
def git_blob(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def expected():
    old=json.loads((HERE.parent/'m14-guide-preflight/INTEGRATION-AUDIT.json').read_text())
    return {x['variant']:x for x in old['candidates']}
def verify(source):
    for rel,digest in MANIFEST.items():
        p=source/rel
        if not p.is_file() or p.is_symlink() or sha(p.read_bytes())!=digest:raise ValueError('M12k mismatch: '+rel)
    return len(MANIFEST)
def transform(name,original):
    rel,fn=FNS[name];old=expected()[name]
    if sha(original)!=MANIFEST[rel] or sha(original)!=old['baseSHA256']:raise ValueError('wrong baseline '+rel)
    after=fn(original.decode()).encode()
    if sha(after)!=old['candidateSHA256']:raise ValueError('candidate drift: '+name)
    return after
def build(source,out):
    n=verify(source);out.mkdir(parents=True,exist_ok=False)
    records=[]
    for name,(rel,fn) in FNS.items():
        before=(source/rel).read_bytes();after=transform(name,before)
        subprocess.run(['node','--input-type=module','--check'],input=after,check=True)
        patch=''.join(difflib.unified_diff(before.decode().splitlines(True),after.decode().splitlines(True),fromfile='a/'+rel,tofile='b/'+rel)).encode()
        # Verify forward and reverse in a fresh temporary tree; not Main.
        import tempfile
        with tempfile.TemporaryDirectory(prefix='m15-patch-proof-') as tmp:
            p=Path(tmp)/rel;p.parent.mkdir(parents=True);p.write_bytes(before)
            def apply(*args):
                subprocess.run(['git','apply',*args,'-'],cwd=tmp,input=patch,check=True,capture_output=True)
            apply('--check');apply();assert p.read_bytes()==after
            apply('--reverse','--check');apply('--reverse');assert p.read_bytes()==before
        (out/(name+'.patch')).write_bytes(patch)
        records.append({'name':name,'scope':[rel],'baseSHA256':sha(before),'candidateSHA256':sha(after),'patchSHA256':sha(patch),'forwardReverseExact':True,'syntaxPass':True,'nativeQA':'open','activation':'not-authorized'})
    guide={rel:{'sha256':MANIFEST[rel],'gitBlob':git_blob((source/rel).read_bytes())} for rel in ['css/sky401.css','css/sky396.css']}
    result={'status':'sealed-independent-candidates-not-accepted','verifiedOriginalFiles':n,'guideCSS':guide,'candidates':records}
    (out/'CANDIDATES.json').write_text(json.dumps(result,indent=2)+'\n');return result
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True,type=Path);p.add_argument('--output',required=True,type=Path);a=p.parse_args()
    print(json.dumps(build(a.source,a.output),indent=2))
