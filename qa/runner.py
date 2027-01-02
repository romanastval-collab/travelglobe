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
    # Protected, bound-to-run payload. Fetch the exact branch through GitHub's authenticated
    # Contents REST API instead of the unauthenticated raw CDN; never print token or response body.
    import urllib.parse, collections, re
    from cryptography.exceptions import InvalidSignature
    if branch != 'qa/ios-icon-edge-remote-r1': raise ValueError('unexpected QA branch')
    if not re.fullmatch(r'[0-9]+-[0-9]+',run): raise ValueError('unexpected run id')
    if not re.fullmatch(r'[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+',repo): raise ValueError('unexpected repository')
    token=os.environ.get('QA_READ_TOKEN')
    if not token: raise RuntimeError('missing read-only QA token')
    url=f'https://api.github.com/repos/{repo}/contents/payload-{run}.json?'+urllib.parse.urlencode({'ref':branch})
    doc=None; counts=collections.Counter(); deadline=time.monotonic()+1200
    print('QA payload wait: authenticated Contents API, exact branch/ref and bound run ID, max 1200s',flush=True)
    # Reject all redirects rather than forwarding Authorization to a different host.
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,req,fp,code,msg,headers,newurl): return None
    opener=urllib.request.build_opener(NoRedirect())
    while time.monotonic()<deadline:
        reason='unknown'
        try:
            q=urllib.request.Request(url,headers={'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','Authorization':'Bearer '+token,'Cache-Control':'no-cache','User-Agent':'isolated-ios-test'})
            with opener.open(q,timeout=12) as res:
                raw=res.read(2200001)
                if len(raw)>2200000:raise ValueError('API response too large')
            wrapper=json.loads(raw)
            if wrapper.get('encoding')!='base64' or wrapper.get('type')!='file':raise ValueError('unexpected API representation')
            payload=base64.b64decode(wrapper['content'].replace('\n',''),validate=True)
            if len(payload)>2000000:raise ValueError('payload too large')
            candidate=json.loads(payload)
            signature=dec(candidate.pop('signature'))
            verify.verify(signature,canonical(candidate))
            if candidate['run']!=run: raise ValueError('run mismatch')
            doc=candidate
            print('QA payload accepted: authenticated API + Ed25519 signature + run binding',flush=True)
            break
        except urllib.error.HTTPError as e:reason='HTTP_'+str(e.code)
        except urllib.error.URLError:reason='NETWORK'
        except InvalidSignature:reason='INVALID_SIGNATURE'
        except (ValueError,KeyError,TypeError):reason='INVALID_SHAPE_OR_RUN'
        except Exception as e:reason='OTHER_'+type(e).__name__
        counts[reason]+=1
        if counts[reason]==1 or sum(counts.values())%12==0:
            print('QA payload wait status: '+str(dict(counts)),flush=True)
        if reason in ('HTTP_401','HTTP_403') and counts[reason]>=3:
            raise RuntimeError('QA authenticated transfer denied: '+reason)
        time.sleep(5)
    if doc is None: raise RuntimeError('No valid signed payload via authenticated API before deadline; counters '+str(dict(counts)))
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
