#!/usr/bin/env python3
"""Build a non-active candidate from the exact sealed M12k kit; no device QA."""
import argparse, hashlib, json, pathlib, shutil, subprocess, zipfile
D=pathlib.Path(__file__).resolve().parent
p=argparse.ArgumentParser()
p.add_argument('--kit',required=True,type=pathlib.Path)
p.add_argument('--out',required=True,type=pathlib.Path)
o=p.parse_args()
out=o.out.resolve()
if out.exists(): raise SystemExit('Output must not exist; refuse to overwrite')
def sha(b): return hashlib.sha256(b).hexdigest()
expected='d7695f6706a239ec62a7a1409c01bfbad4d92914789e2a090a5d7bd139c2e402'
if sha(o.kit.read_bytes())!=expected: raise SystemExit('Wrong M12k archive SHA-256; stop')
with zipfile.ZipFile(o.kit) as z:
    manifest=json.loads(z.read('M12K-CHECKPOINT-MANIFEST.json'))
    assert manifest['commit']=='ffe1653b01db65516d7d773c0ef3ddbf525211c4'
    assert len(manifest['files'])==287
    for name,v in manifest['files'].items():
        b=z.read(name)
        if len(b)!=v['size'] or sha(b)!=v['sha256']: raise SystemExit('M12k integrity failure: '+name)
    out.mkdir(parents=True)
    root=out/'base'
    for name in manifest['files']:
        pre='Mac-QA/preview/'
        if not name.startswith(pre): continue
        rel=pathlib.PurePosixPath(name[len(pre):])
        if rel.is_absolute() or '..' in rel.parts: raise SystemExit('unsafe ZIP path')
        target=root.joinpath(*rel.parts)
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_bytes(z.read(name))
    shutil.copytree(root,out/'candidate')
c=out/'candidate'
for patch in sorted((D/'patches').glob('*.patch')):
    subprocess.run(['git','apply','--check',str(patch)],cwd=c,check=True)
    subprocess.run(['git','apply',str(patch)],cwd=c,check=True)
def inventory(root): return {str(p.relative_to(root)):sha(p.read_bytes()) for p in root.rglob('*') if p.is_file()}
a,b=inventory(root),inventory(c)
assert len(a)==252 and a.keys()==b.keys()
changed={k:{'before':a[k],'after':b[k]} for k in a if a[k]!=b[k]}
seal=json.loads((D/'RESULTS-build.json').read_text())
assert changed==seal['changed'], 'Candidate SHA mismatch'
assert len(changed)==8
assert all(p.startswith(('js/','css/')) or p=='index.html' for p in changed)
for file in ('test-single-flight.mjs','manifest.json','boot-owner.js'):
    shutil.copyfile(D/file,out/file)
result={'status':'pass','activationAuthorized':False,'base':manifest['commit'],'archiveVerified':len(manifest['files']),'files':len(a),'unchanged':len(a)-len(changed),'changed':changed}
(out/'BUILD.json').write_text(json.dumps(result,indent=2))
print('Verified',len(a), 'preview files;',len(a)-len(changed),'unchanged;',len(changed),'changed. Not accepted or activated.')
