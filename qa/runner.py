"""One-shot private payload on an isolated public CI runner. No plaintext enters logs/artifacts."""
import base64, json, os, pathlib, subprocess, sys, tempfile, time, urllib.error, urllib.request, zipfile, shutil
from cryptography.hazmat.primitives import serialization, hashes
from cryptography.hazmat.primitives.asymmetric import rsa, padding, ed25519
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
P=pathlib.Path
root=P(__file__).resolve().parent
def enc(b): return base64.b64encode(b).decode('ascii')
def dec(s): return base64.b64decode(s,validate=True)
def label(run): return ('ios-edge-qa:'+run).encode()
def wrap(pub, data, run):
    key=AESGCM.generate_key(bit_length=256); nonce=os.urandom(12)
    return dict(run=run, nonce=enc(nonce), key=enc(pub.encrypt(key,padding.OAEP(mgf=padding.MGF1(hashes.SHA256()),algorithm=hashes.SHA256(),label=None))), body=enc(AESGCM(key).encrypt(nonce,data,label(run))))
def unwrap(priv,e,run):
    if e['run']!=run: raise ValueError('run mismatch')
    key=priv.decrypt(dec(e['key']),padding.OAEP(mgf=padding.MGF1(hashes.SHA256()),algorithm=hashes.SHA256(),label=None))
    return AESGCM(key).decrypt(dec(e['nonce']),dec(e['body']),label(run))
def canonical(e):return json.dumps(e,sort_keys=True,separators=(',',':')).encode()
def private_key(p):return serialization.load_pem_private_key(P(p).read_bytes(),None)
def public_key(p):return serialization.load_pem_public_key(P(p).read_bytes())
def init(temp):
    temp.mkdir(mode=0o700,parents=True,exist_ok=True)
    priv=rsa.generate_private_key(public_exponent=65537,key_size=3072)
    (temp/'runner-private.pem').write_bytes(priv.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
    (temp/'runner-private.pem').chmod(0o600)
    (temp/'runner-public.pem').write_bytes(priv.public_key().public_bytes(serialization.Encoding.PEM,serialization.PublicFormat.SubjectPublicKeyInfo))
def run_test(temp,run,repo,branch):
    # Only signed payloads from the coordinator are accepted; never execute arbitrary public input.
    priv=private_key(temp/'runner-private.pem'); verify=public_key(root/'authority-sign.pub.pem')
    url=f'https://raw.githubusercontent.com/{repo}/{branch}/payload-{run}.json'
    doc=None
    for _ in range(90):
        try:
            q=urllib.request.Request(url+'?v='+str(int(time.time())),headers={'Cache-Control':'no-cache','User-Agent':'isolated-ios-test'})
            with urllib.request.urlopen(q,timeout=10) as r: candidate=json.loads(r.read(2_000_000))
            signature=dec(candidate.pop('signature'))
            verify.verify(signature,canonical(candidate))
            if candidate['run']!=run: raise ValueError('run mismatch')
            doc=candidate
            break
        except (urllib.error.URLError,ValueError,KeyError,TypeError):
            time.sleep(4)
        except Exception:
            time.sleep(4)
    if doc is None: raise RuntimeError('No valid signed payload arrived within deadline')
    z=temp/'input.zip';z.write_bytes(unwrap(priv,doc,run));work=temp/'work';work.mkdir(mode=0o700)
    try:
        with zipfile.ZipFile(z) as f:
            if len(f.infolist())>300 or sum(i.file_size for i in f.infolist())>20_000_000:raise ValueError('Unexpected archive size')
            for i in f.infolist():
                p=P(i.filename)
                if p.is_absolute() or '..' in p.parts or (i.external_attr>>16)&0o170000==0o120000:raise ValueError('Invalid entry')
            f.extractall(work)
        qa=work/'TL-Icon-Edge-QA'
        proc=subprocess.run([sys.executable,str(qa/'run_qa.py')],cwd=qa,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=1450)
        (work/'test-console.log').write_bytes(proc.stdout)
        (work/'exit-code.txt').write_text(str(proc.returncode))
    except Exception as e:
        (work/'runner-failure.txt').write_text(type(e).__name__+': '+str(e))
    result=temp/'result.zip'
    with zipfile.ZipFile(result,'w',compression=zipfile.ZIP_DEFLATED) as out:
        for f in work.rglob('*'):
            if not f.is_file():continue
            rel=f.relative_to(work)
            if f.parent==work or ('evidence' in rel.parts and 'QA-results-' in str(rel)):
                if f.stat().st_size<20_000_000:out.write(f,rel)
        # Keep the effective B/C configurations for verification, never publish directly.
        for v in 'BC':
            f=work/'TL-Icon-Edge-QA'/('TLQA'+v)/('TLQA'+v)/'AppIcon.icon'/'icon.json'
            if f.is_file():out.write(f,'effective-'+v+'.json')
    (temp/'encrypted-result.json').write_text(json.dumps(wrap(public_key(root/'authority-encrypt.pub.pem'),result.read_bytes(),run),separators=(',',':')))
    print('Encrypted test evidence ready; no plaintext uploaded.',flush=True)
def cli():
    cmd=sys.argv[1]
    if cmd=='init':init(P(sys.argv[2]))
    elif cmd=='test':run_test(P(sys.argv[2]),sys.argv[3],sys.argv[4],sys.argv[5])
    elif cmd=='make-payload':
        e=wrap(public_key(sys.argv[2]),P(sys.argv[3]).read_bytes(),sys.argv[4]);e['signature']=enc(private_key(sys.argv[5]).sign(canonical(e)));P(sys.argv[6]).write_text(json.dumps(e,separators=(',',':')))
    elif cmd=='read-result':
        P(sys.argv[5]).write_bytes(unwrap(private_key(sys.argv[2]),json.loads(P(sys.argv[3]).read_text()),sys.argv[4]))
if __name__=='__main__':cli()
