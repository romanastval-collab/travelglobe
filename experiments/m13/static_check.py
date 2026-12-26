"""Integrity checks comparing exact M12k and M13 previews."""
import sys,json,hashlib
from pathlib import Path
import patch
A,B=map(Path,sys.argv[1:3])
def files(p):return {str(x.relative_to(p)):x for x in p.rglob('*') if x.is_file()}
a,b=files(A),files(B);changed=sorted(k for k in a.keys()&b.keys() if a[k].read_bytes()!=b[k].read_bytes())
assert set(b)-set(a)=={'M13-PREVIEW.txt'}
assert not set(a)-set(b)
assert set(changed)==set(patch.FILES)|{'sw.js'}
for k,fn in patch.FILES.items():
 want=fn(a[k].read_text())
 if k=='js/app.js':want=want.replace('403-visual-m12k-preview','403-visual-m13-preview')
 assert b[k].read_text()==want,k
assert b['sw.js'].read_text()==a['sw.js'].read_text().replace('403-visual-m12k-preview','403-visual-m13-preview')
# The full original renderer, shader and all non-code assets are byte-identical.
assert a['js/fields.js'].read_bytes()==b['js/fields.js'].read_bytes()
result={'Afiles':len(a),'Bfiles':len(b),'changed':changed,'added':sorted(set(b)-set(a)),'identical':len(a)-len(changed),'fieldsShaderIdentical':True,'unchangedAssetHashes':{k:hashlib.sha256(a[k].read_bytes()).hexdigest() for k in a if k not in changed},'status':'PASS'}
print(json.dumps(result,indent=2))
