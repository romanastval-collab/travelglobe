#!/usr/bin/env python3
"""Read-only extension of the original integration guard. No acceptance or writes."""
import argparse,json,sys
from pathlib import Path
from phone_final import FINAL,PWA
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m15-preparation'))
import integration_guard as original
def inspect(repo,base,observed_main,branch,tip,selection,reviewed_digest=None):
    names=set(original.SCOPE)|{'silk-final','pwa-alignment'}
    if not selection or len(selection)!=len(set(selection)) or not set(selection)<=names:
        return {'status':'blocked-not-release','errors':['Invalid logical selection; PWA must be complete; fast code not authorized'],'publicationAuthorized':False}
    extras={'silk-final':{'scope':FINAL['scope'],'baseSHA256':FINAL['before'],'candidateSHA256':FINAL['after']}}
    pwa_names=[]
    for rel,x in PWA.items():
        n='pwa:'+rel;pwa_names.append(n);extras[n]={'scope':[rel],'baseSHA256':x['beforeSHA256'],'candidateSHA256':x['afterSHA256']}
    expanded=[n for name in selection for n in (pwa_names if name=='pwa-alignment' else [name])]
    previous=original.SCOPE
    try:
        original.SCOPE={**previous,**extras}
        r=original.inspect(repo,base,observed_main,branch,tip,expanded,reviewed_digest)
    finally:original.SCOPE=previous
    r['selection']=selection
    r['publicationAuthorized']=False
    r['hardwareAcceptance']='open-not-evaluated'
    if not r['checks'].get('freshBaseAndIsolatedRef'):return r
    checks=r['checks'];checks['sealedSplashAndPNG']=True
    try:
        for n in expanded:
            if n not in extras:continue
            x=extras[n];rel=x['scope'][0]
            a=original.sha(original.git(repo,'show',base+':'+rel));b=original.sha(original.git(repo,'show',tip+':'+rel))
            if n.startswith('pwa:'):
                original.require(a==x['baseSHA256'] and b==x['candidateSHA256'],'PWA binary changed upstream or differs from sealed result: '+rel)
            elif a==x['baseSHA256']:
                original.require(b==x['candidateSHA256'],'B-final must be byte-exact on pinned base')
            else:
                # A semantic port on newer Main remains a separately reviewed and
                # hardware-tested diff, never an auto-approved overwrite.
                r['splashSemanticPortNeedsReview']=True
    except (ValueError,original.subprocess.CalledProcessError) as e:
        checks['sealedSplashAndPNG']=False;r['errors'].append(str(e))
    r['structuralChecksPass']=all(checks.values())
    r['status']='structural-review-pass-not-release' if r['structuralChecksPass'] else 'blocked-not-release'
    return r
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--repo',required=True,type=Path);p.add_argument('--base',required=True);p.add_argument('--observed-main',required=True);p.add_argument('--branch',required=True);p.add_argument('--tip',required=True);p.add_argument('--select',nargs='+',required=True);p.add_argument('--reviewed-diff-sha256');a=p.parse_args()
    r=inspect(a.repo,a.base,a.observed_main,a.branch,a.tip,a.select,a.reviewed_diff_sha256)
    print(json.dumps(r,indent=2));raise SystemExit(0 if r['status']=='structural-review-pass-not-release' else 2)
