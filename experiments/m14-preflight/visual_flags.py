#!/usr/bin/env python3
"""Build a FULL-FLAG visual-only fixture from a pinned Git checkout.
Never use this enlarged fixture for comparison against historical timed M12k."""
import argparse,hashlib,json,re,subprocess,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"m14"))
from common import prepare
PIN='38f053cb7ae979fa69ebac02bbe7c9037f3717cb'
def git(repo,*args):
    return subprocess.check_output(['git','-C',str(repo),*args])
def blob_sha(b):
    return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def build(source,repo,dest):
    dest=dest.resolve();repo=repo.resolve()
    # Read the object tree, never checkout/switch/reset or modify any source.
    if git(repo,'rev-parse',PIN).decode().strip()!=PIN:raise ValueError('Missing pinned tree')
    sw=(source/'sw.js').read_text()
    raster=set(re.search(r"const FLAG_RASTER = new Set\('([^']+)'",sw).group(1).split())
    codes=re.search(r"const FLAG_CODES = '([^']+)'",sw).group(1).split()
    required=[f'img/flags-svg/{shape}/{code}.{"webp" if code in raster else "svg"}' for code in codes for shape in ('4x3','1x1')]
    tree={}
    for line in git(repo,'ls-tree','-r','-z',PIN,'--','img/flags-svg').split(b'\0'):
        if not line:continue
        info,rel=line.split(b'\t',1);mode,kind,sha=info.decode().split()
        if mode in ('100644','100755') and kind=='blob':tree[rel.decode()]=sha
    absent=[f for f in required if f not in tree]
    if absent:raise ValueError('Missing from pinned repository tree: '+', '.join(absent[:20]))
    # Verify original fixture and reject inconsistent flags before any extra files.
    integrity=prepare(source,dest)
    for rel in required:
        p=dest/rel
        if p.exists() and blob_sha(p.read_bytes())!=tree[rel]:
            raise ValueError('Source-kit flag differs from checkpoint, do not overwrite: '+rel)
    additions=[]
    # One cat-file process. No network, use existing immutable objects.
    with subprocess.Popen(['git','-C',str(repo),'cat-file','--batch'],stdin=subprocess.PIPE,stdout=subprocess.PIPE) as proc:
        for rel in required:
            p=dest/rel
            if p.exists():continue
            sha=tree[rel];proc.stdin.write((sha+'\n').encode());proc.stdin.flush()
            hdr=proc.stdout.readline().decode().strip().split()
            if len(hdr)!=3 or hdr[:2]!=[sha,'blob']:raise ValueError('Missing Git blob: '+rel)
            size=int(hdr[2]);data=proc.stdout.read(size)
            if len(data)!=size or proc.stdout.read(1)!=b'\n' or blob_sha(data)!=sha:
                raise ValueError('Git blob mismatch: '+rel)
            p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
            additions.append({'path':rel,'gitBlob':sha,'sha256':hashlib.sha256(data).hexdigest()})
        proc.stdin.close()
        if proc.wait()!=0:raise ValueError('git cat-file failed')
    result={'status':'visual-only-not-timing-fixture','pinnedCommit':PIN,'integrity':integrity,'flags':len(required),'added':additions}
    print(json.dumps({k:v if k!='added' else len(v) for k,v in result.items()},indent=2))
    return result
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',required=True,type=Path);p.add_argument('--repo',required=True,type=Path);p.add_argument('--destination',required=True,type=Path);p.add_argument('--report',required=True,type=Path);a=p.parse_args()
    if a.report.exists():p.error('Refuse to replace report')
    r=build(a.source,a.repo,a.destination);a.report.write_text(json.dumps(r,indent=2))
