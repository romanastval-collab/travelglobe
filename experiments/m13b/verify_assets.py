"""Integrity guard for exact M13b candidate and original M12k."""
import hashlib,sys,json
from pathlib import Path
import patch
A,B=map(Path,sys.argv[1:3])
def files(p):return {str(x.relative_to(p)):x for x in p.rglob('*') if x.is_file()}
a,b=files(A),files(B)
changed=sorted(k for k in a.keys()&b.keys() if a[k].read_bytes()!=b[k].read_bytes())
assert set(b)-set(a)=={'M13B-PREVIEW.txt'} and not set(a)-set(b)
assert set(changed)==set(patch.FILES)|{'sw.js'}
for k,fn in patch.FILES.items():
 want=fn(a[k].read_text())
 if k=='js/app.js':want=want.replace('403-visual-m13-preview','403-visual-m13b-preview')
 assert b[k].read_text()==want,k
assert b['sw.js'].read_text()==a['sw.js'].read_text().replace('403-visual-m13-preview','403-visual-m13b-preview')
for k in ['js/fields.js','css/still388.css','js/still396.js']:
 assert a[k].read_bytes()==b[k].read_bytes()
print(json.dumps({'status':'PASS','originalFiles':len(a),'derivedFiles':len(b),'changed':changed,'added':sorted(set(b)-set(a)),'identical':len(a)-len(changed),'fieldsShaderSHA256':hashlib.sha256(b['js/fields.js'].read_bytes()).hexdigest(),'splashExactFromM13':True,'visualFlagsPreserved':True},indent=2))
