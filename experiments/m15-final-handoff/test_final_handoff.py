#!/usr/bin/env python3
"""Temporary Git and fixture regression suite, never physical QA."""
import argparse,json,shutil,subprocess,tempfile,zipfile
from pathlib import Path
from phone_final import pair,pwa_payload,PWA,FINAL,SCOPES
from integration_final import inspect
from phone_intake import assess
def run(source,pack):
    cases=[]
    def case(name,ok):
        assert ok,name;cases.append(name)
    def reject(name,fn):
        try:fn()
        except (ValueError,FileExistsError):case(name,True)
        else:raise AssertionError(name)
    with tempfile.TemporaryDirectory(prefix='m15-final-') as td:
        root=Path(td);payload=pwa_payload(pack)
        for n in SCOPES:
            f=pair(source,root/n,'https://control.test','https://candidate.test',n,pack if n=='pwa-alignment' else None)
            a,b=f['builds']
            case(n+'-250-pinned-files',len(a['files'])==len(b['files'])==250 and a['verifiedOriginalFiles']==b['verifiedOriginalFiles']==248)
            case(n+'-exact-runtime-scope',{p for p in a['files'] if a['files'][p]!=b['files'][p]}==SCOPES[n]|{'index.html'}|{p for p in a['files'] if p.endswith('.webmanifest')})
            case(n+'-guide-unchanged',all(a['files'][p]==b['files'][p] for p in ('css/sky396.css','css/sky401.css','js/sky401.js')))
            case(n+'-distinct-origin-session',a['origin']!=b['origin'] and a['session']!=b['session'])
            case(n+'-21-scenes',len(f['sceneIds'])==21)
            case(n+'-no-fabricated-acceptance',assess(f,{}, {})['status']=='phone-evidence-not-accepted' and not f['publicationAuthorized'])
        reject('same-origin',lambda:pair(source,root/'bad1','https://c.test','https://c.test','silk-final'))
        reject('production-origin',lambda:pair(source,root/'bad2','https://c.test','https://romanastval-collab.github.io','silk-final'))
        reject('unsealed-fast',lambda:pair(source,root/'bad3','https://c.test','https://d.test','fast'))
        reject('missing-pwa-pack',lambda:pair(source,root/'bad4','https://c.test','https://d.test','pwa-alignment'))
        bad=root/'bad.zip'
        with zipfile.ZipFile(pack) as z,zipfile.ZipFile(bad,'w') as out:
            rel=next(iter(PWA))
            for p in z.namelist():
                b=z.read(p);out.writestr(p,b[:-1]+bytes([b[-1]^1]) if p==rel else b)
        reject('tampered-pwa-bytes',lambda:pwa_payload(bad))
        with zipfile.ZipFile(pack) as z,zipfile.ZipFile(bad,'w') as out:
            for p in z.namelist():
                if p!=rel:out.writestr(p,z.read(p))
        reject('missing-pwa-asset',lambda:pwa_payload(bad))
        repo=root/'git';repo.mkdir()
        def g(*a):return subprocess.check_output(['git','-C',str(repo),*a],stderr=subprocess.PIPE).decode().strip()
        def write(p,b):
            f=repo/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b)
        g('init','-b','main');g('config','user.name','QA');g('config','user.email','qa@example.invalid');g('config','commit.gpgsign','false')
        for p in ['index.html','css/sky396.css','css/sky401.css','js/sky401.js','css/rim395.css',*PWA]:write(p,(source/p).read_bytes())
        g('add','.');g('commit','-m','test pinned base');base=g('rev-parse','HEAD');g('update-ref','refs/remotes/origin/main',base)
        def branch(name,changes):
            b='integration/world-visual-'+name;g('switch','-c',b,base)
            for p,v in changes.items():write(p,v)
            g('add','.');g('commit','-m',name);return b,g('rev-parse','HEAD')
        def audit(name,b,t,s,expect=False,digest=None,observed=None):
            refs=g('show-ref');head=g('rev-parse','HEAD');status=g('status','--porcelain')
            r=inspect(repo,base,observed or base,b,t,s,digest)
            case(name,(r['status']=='structural-review-pass-not-release')==expect and not r['publicationAuthorized'] and refs==g('show-ref') and head==g('rev-parse','HEAD') and status==g('status','--porcelain'))
            return r
        css=(root/'silk-final/candidate/css/rim395.css').read_bytes()
        b,t=branch('silk',{'css/rim395.css':css});r=audit('silk-no-review',b,t,['silk-final'])
        audit('silk-reviewed',b,t,['silk-final'],True,r['reviewDiffSHA256'])
        audit('silk-stale-main',b,t,['silk-final'],False,r['reviewDiffSHA256'],'1'*40)
        b,t=branch('silk-tamper',{'css/rim395.css':css+b'\n/* extra */\n'});r=audit('silk-tamper-unreviewed',b,t,['silk-final'])
        audit('silk-tamper-even-reviewed',b,t,['silk-final'],False,r['reviewDiffSHA256'])
        b,t=branch('pwa',payload);r=audit('pwa-no-review',b,t,['pwa-alignment'])
        audit('pwa-reviewed-all12',b,t,['pwa-alignment'],True,r['reviewDiffSHA256'])
        audit('pwa-nonlogical-selection',b,t,['pwa:'+rel],False,r['reviewDiffSHA256'])
        b,t=branch('pwa-partial',{rel:payload[rel]});r=audit('pwa-partial',b,t,['pwa-alignment'])
        audit('pwa-partial-even-reviewed',b,t,['pwa-alignment'],False,r['reviewDiffSHA256'])
        b,t=branch('pwa-extra',{**payload,'css/rim395.css':css});r=audit('pwa-extra-unselected',b,t,['pwa-alignment'])
        audit('both-independently-selected',b,t,['pwa-alignment','silk-final'],True,r['reviewDiffSHA256'])
        b,t=branch('guide-tamper',{'css/rim395.css':css,'css/sky401.css':(source/'css/sky401.css').read_bytes()+b'\n/* unauthorized star change */\n'});r=audit('guide-tamper',b,t,['silk-final'])
        audit('guide-tamper-even-reviewed',b,t,['silk-final'],False,r['reviewDiffSHA256'])
        case('synthetic-main-unchanged',g('rev-parse','refs/heads/main')==base)
    return {'status':'software-only','passed':len(cases),'cases':cases,'hardwareAcceptance':False,'activationAuthorized':False,'publicationAuthorized':False}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True,type=Path);p.add_argument('--pwa-pack',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args()
    r=run(a.source.resolve(),a.pwa_pack.resolve());a.out.write_text(json.dumps(r,indent=2)+'\n');print(r['passed'],'software cases passed')
