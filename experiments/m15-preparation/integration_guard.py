#!/usr/bin/env python3
"""Read-only structural preflight. Never merges, checks out, writes refs, enables
candidates, accepts hardware evidence, or publishes. A PASS is NOT release approval."""
from pathlib import Path
import argparse,hashlib,json,re,subprocess
HERE=Path(__file__).resolve().parent
CAT=json.loads((HERE/'CANDIDATES.json').read_text())
SCOPE={x['name']:x for x in CAT['candidates']}
FULL=re.compile(r'[0-9a-f]{40}\Z')
BRANCH=re.compile(r'integration/world-visual-[A-Za-z0-9][A-Za-z0-9._-]*\Z')
def sha(b):return hashlib.sha256(b).hexdigest()
def git(repo,*args):
    return subprocess.check_output(['git','--no-optional-locks','-C',str(repo),*args],stderr=subprocess.PIPE)
def require(cond,msg):
    if not cond:raise ValueError(msg)
def guide_check(repo,ref):
    for rel,x in CAT['guideCSS'].items():
        require(sha(git(repo,'show',ref+':'+rel))==x['sha256'],'guide CSS changed: '+rel)
    idx=git(repo,'show',ref+':index.html').decode()
    for rel in CAT['guideCSS']:
        require(idx.count('href="'+rel+'"')==1,'guide CSS link missing/duplicated: '+rel)
    require(idx.index('href="css/sky396.css"')<idx.index('href="css/sky401.css"'),'guide CSS load order')
    sky=git(repo,'show',ref+':js/sky401.js').decode()
    anchor='guide={w,h,a:x+Math.min(w*.36,base*.84),b:Math.max(54,y-base*1.13)};'
    require(sky.count(anchor)==1 and sky.count('a=guide.a;b=guide.b;')==1,'guide anchor source changed')
    old='el.style.opacity=String((i===1?1:.65)*smooth((gap-2)/14));'
    new='el.style.opacity=String(glintStrength[i]*smooth((gap-2)/14));'
    if sky.count(old)==1:require(new not in sky,'ambiguous guide opacity')
    else:
        require(sky.count(new)==1,'guide opacity implementation changed')
        arrays=re.search(r'const dGlints=\[([^\]]+)\],baseGlints=\[([^\]]+)\];',sky)
        require(arrays is not None,'guide alpha arrays changed')
        for s in arrays.groups():
            a=[float(v) for v in s.split(',')]
            require(len(a)==8 and a[1]==1 and all(0<=v<1 for i,v in enumerate(a) if i!=1),'guide no longer unique dominant glint')
        require(sky.count('const glintStrength=d?dGlints:baseGlints;')==1,'guide alpha selection changed')
    return True
def entry(repo,ref,rel):
    raw=git(repo,'ls-tree','-z',ref,'--',rel)
    require(raw.count(b'\0')==1,'missing or ambiguous tree path: '+rel)
    meta,path=raw[:-1].split(b'\t');mode,kind,oid=meta.decode().split()
    require(path.decode()==rel and kind=='blob' and mode=='100644','not regular unchanged-mode file: '+rel)
    return oid
def inspect(repo,base,observed_main,branch,tip,selection,reviewed_digest=None):
    r={'status':'blocked-not-release','base':base,'observedMain':observed_main,'branch':branch,'tip':tip,'selection':selection,'checks':{},'errors':[]}
    def check(name,fn):
        try:fn();r['checks'][name]=True
        except (ValueError,subprocess.CalledProcessError,UnicodeError,IndexError) as e:
            r['checks'][name]=False;r['errors'].append(name+': '+str(e))
    try:
        require(all(FULL.fullmatch(x) for x in [base,observed_main,tip]),'full commit IDs required')
        require(BRANCH.fullmatch(branch),'not an isolated integration branch')
        require(selection and len(set(selection))==len(selection) and set(selection)<=set(SCOPE),'invalid or duplicate candidate selection')
    except ValueError as e:r['errors'].append(str(e));return r
    rels={SCOPE[n]['scope'][0]:SCOPE[n] for n in selection}
    def refs():
        require(base==observed_main,'stale base vs separately observed remote Main')
        tracking=git(repo,'rev-parse','--verify','refs/remotes/origin/main^{commit}').decode().strip()
        require(tracking==base,'local remote-tracking Main does not match observed commit')
        ref=git(repo,'rev-parse','--verify','refs/heads/'+branch+'^{commit}').decode().strip()
        require(ref==tip and tip!=base,'integration ref/tip mismatch or empty branch')
        git(repo,'merge-base','--is-ancestor',base,tip)
        require(not git(repo,'rev-list','--merges',base+'..'+tip).strip(),'merge commit present; require reviewable linear semantic port')
    check('freshBaseAndIsolatedRef',refs)
    if not r['checks']['freshBaseAndIsolatedRef']:return r
    def paths():
        raw=git(repo,'diff','--name-status','-z','--no-renames',base,tip).split(b'\0')
        require(raw[-1]==b'' and len(raw[:-1])%2==0,'bad diff inventory')
        changes={raw[i+1].decode():raw[i].decode() for i in range(0,len(raw)-1,2)}
        r['changedPaths']=changes
        require(set(changes)==set(rels) and all(v=='M' for v in changes.values()),'only explicitly selected existing runtime paths may change')
        for rel,x in rels.items():
            entry(repo,base,rel);entry(repo,tip,rel)
            a=sha(git(repo,'show',base+':'+rel));b=sha(git(repo,'show',tip+':'+rel))
            require(not (a!=x['baseSHA256'] and b in (x['baseSHA256'],x['candidateSHA256'])),'old M12k whole-file overwrite: '+rel)
    check('scopeAndNoOldWholeFileOverwrite',paths)
    check('guideStarStaticInvariants',lambda:(guide_check(repo,base),guide_check(repo,tip)))
    def diff():
        data=git(repo,'-c','diff.algorithm=myers','diff','--binary','--full-index','--no-renames','--no-ext-diff','--no-textconv','--no-color','--src-prefix=a/','--dst-prefix=b/',base,tip)
        r['reviewDiffSHA256']=sha(data)
        # Exact reviewed digest must be supplied separately; the program never
        # treats an automatically generated digest as human approval.
        require(reviewed_digest is not None and reviewed_digest==r['reviewDiffSHA256'],'no matching independently reviewed diff digest')
    check('reviewDigestMatches',diff)
    # Re-check ref at the end; tracking is not proof of actual remote freshness.
    check('refsUnchangedDuringAudit',refs)
    r['structuralChecksPass']=all(r['checks'].values())
    r['status']='structural-review-pass-not-release' if r['structuralChecksPass'] else 'blocked-not-release'
    r['hardwareAcceptance']='open-not-evaluated';r['publicationAuthorized']=False
    r['limitations']=['Tracking ref may be stale; independently confirm actual remote Main immediately before integration and again before publication.','Path allowlist cannot detect unrelated same-file edits; diff reviewer must inspect every hunk.','Static guide checks are not a browser or hardware test. No release or activation is authorized.']
    return r
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--repo',required=True,type=Path);p.add_argument('--base',required=True);p.add_argument('--observed-main',required=True);p.add_argument('--branch',required=True);p.add_argument('--tip',required=True);p.add_argument('--select',nargs='+',required=True);p.add_argument('--reviewed-diff-sha256');a=p.parse_args()
    r=inspect(a.repo,a.base,a.observed_main,a.branch,a.tip,a.select,a.reviewed_diff_sha256)
    print(json.dumps(r,indent=2));raise SystemExit(0 if r['status']=='structural-review-pass-not-release' else 2)
