#!/usr/bin/env python3
"""Build isolated B-final or PWA pairs. Never serve, install or accept."""
import argparse, importlib.util, json, struct, sys, zipfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m15-device-handoff'))
import phone_pair as original
sys.path.insert(0,str(HERE.parent/'m15-splash-final'))
from final_candidate import final_transform
from phone_pair import MANIFEST, sha, SCENES
FINAL=json.loads((HERE.parent/'m15-splash-final/CANDIDATES.json').read_text())['variants'][0]
POLISH=json.loads((HERE.parent/'m15-splash-polish/CANDIDATES.json').read_text())
PWA={x['path']:x for x in POLISH['separatePwaAssetCandidate']}
SCOPES={'silk-final':set(FINAL['scope']),'pwa-alignment':set(PWA)}
def need(ok,msg):
    if not ok:raise ValueError(msg)
def png_size(b):
    need(b[:16]==b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR','not PNG/IHDR')
    return struct.unpack('>II',b[16:24])
def pwa_payload(path):
    need(path is not None,'sealed PWA ZIP required')
    with zipfile.ZipFile(path) as z:
        names=z.namelist()
        need(len(names)==len(set(names)) and set(names)==set(PWA)|{'CANDIDATES.json','README.txt'},'unexpected ZIP inventory')
        need(json.loads(z.read('CANDIDATES.json'))==POLISH,'PWA catalogue differs')
        data={}
        for rel,x in PWA.items():
            need(z.getinfo(rel).file_size==x['afterBytes'],'ZIP entry size differs: '+rel)
            b=z.read(rel);need(sha(b)==x['afterSHA256'] and png_size(b)==(x['width'],x['height']),'PWA sealed bytes differ: '+rel)
            data[rel]=b
        return data
def build(source,dest,endpoint,variant,payload):
    integrity=original.prepare(source,dest)
    changes=original.derive_candidate(dest,HERE.parents[1],'control')
    for rel in sorted(SCOPES.get(variant,set())):
        p=dest/rel;b=p.read_bytes()
        if variant=='silk-final':
            need(sha(b)==FINAL['before'],'B-final base drift');a=final_transform(b);need(sha(a)==FINAL['after'],'B-final result drift')
        else:
            x=PWA[rel];need(sha(b)==x['beforeSHA256'] and png_size(b)==(x['width'],x['height']),'PWA base drift');a=payload[rel]
        p.write_bytes(a);changes.append({'path':rel,'before':sha(b),'after':sha(a)})
    fixture=json.loads((dest/'tests/fixtures/trips_main.json').read_text())['data']
    cfg={'origin':endpoint,'token':original.secrets.token_hex(16),'fixture':fixture,'manifest':integrity['manifestSHA256'],'variant':variant,'changes':changes,'scenes':SCENES}
    js=original.probe(cfg);p=dest/'index.html';p.write_text(original.old.once(p.read_text(),'<head>','<head>\n<script>'+js+'</script>\n'))
    for p in dest.glob('*.webmanifest'):
        d=json.loads(p.read_text());d['name']='Travel Lights QA '+variant;d['short_name']='TL QA '+variant;d['start_url']='./'+original.Q;p.write_text(json.dumps(d,ensure_ascii=False))
    h={str(p.relative_to(dest)):sha(p.read_bytes()) for p in dest.rglob('*') if p.is_file()}
    flags={'img/flags-svg/4x3/'+f for f in original.repair.FLAG_SHA}
    allowed={'index.html'}|{x for x in MANIFEST if x.endswith('.webmanifest')}|SCOPES.get(variant,set())
    need(set(h)==set(MANIFEST)|flags,'unexpected fixture inventory')
    need({r for r in MANIFEST if h[r]!=MANIFEST[r]}==allowed,'unexpected fixture changes')
    for f,d in original.repair.FLAG_SHA.items():need(original.repair.git_blob((dest/('img/flags-svg/4x3/'+f)).read_bytes())==d,'QA flag drift')
    return {'variant':variant,'origin':endpoint,'session':cfg['token'],'manifestSHA256':cfg['manifest'],'verifiedOriginalFiles':len(MANIFEST),'changedOriginalFiles':sorted(allowed),'changedDerivedFiles':changes,'files':h}
def pair(source,dest,control,candidate,variant,pack=None,extra=()):
    need(variant in SCOPES,'independent sealed final candidate only')
    a,b=original.origin(control,extra),original.origin(candidate,extra)
    need(a!=b,'distinct origins mandatory')
    need((pack is not None)==(variant=='pwa-alignment'),'ZIP only for PWA alignment')
    payload=pwa_payload(pack) if pack else {}
    dest.mkdir(parents=True,exist_ok=False)
    builds=[build(source,dest/'control',a,'control',payload),build(source,dest/'candidate',b,variant,payload)]
    x,y=[z['files'] for z in builds]
    need(set(x)==set(y) and {p for p in x if x[p]!=y[p]}==({'index.html'}|{p for p in x if p.endswith('.webmanifest')}|SCOPES[variant]),'pair scope mismatch')
    result={'status':'phone-fixtures-built-not-tested','builds':builds,'sceneIds':SCENES,'activationAuthorized':False,'publicationAuthorized':False}
    (dest/'PHONE-FIXTURES.json').write_text(json.dumps(result,indent=2)+'\n');return result
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',required=True,type=Path);p.add_argument('--output',required=True,type=Path);p.add_argument('--variant',required=True,choices=sorted(SCOPES));p.add_argument('--control-origin',required=True);p.add_argument('--candidate-origin',required=True);p.add_argument('--pwa-pack',type=Path);p.add_argument('--authorized-private-host',action='append',default=[]);a=p.parse_args()
    pair(a.source,a.output,a.control_origin,a.candidate_origin,a.variant,a.pwa_pack,a.authorized_private_host)
    print('Isolated fixtures built; hardware not tested. No server or trust change.')
