#!/usr/bin/env python3
"""Regression tests use a throwaway Git repository, not the user's repository."""
from pathlib import Path
import argparse,subprocess,tempfile,shutil,json
from integration_guard import inspect
def run(source):
  results=[]
  with tempfile.TemporaryDirectory(prefix='m15-guard-test-') as td:
    repo=Path(td)
    def g(*a):return subprocess.check_output(['git','-C',td,*a],stderr=subprocess.PIPE).decode().strip()
    def write(rel,s):
        p=repo/rel;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(s)
    g('init','-b','main');g('config','user.name','M15 test');g('config','user.email','m15@invalid.example');g('config','commit.gpgsign','false')
    for rel in ['index.html','css/sky396.css','css/sky401.css','js/sky401.js']:
        p=repo/rel;p.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(source/rel,p)
    for rel in ['js/app.js','js/fields.js','js/theme.js','js/globe.js','css/titan-precision-profile.css','img/texture.webp']:
        write(rel,'// synthetic fresh upstream '+rel+'\n')
    g('add','.');g('commit','-m','synthetic current main');base=g('rev-parse','HEAD');g('update-ref','refs/remotes/origin/main',base)
    def branch(name,mutate):
        b='integration/world-visual-'+name;g('switch','-c',b,base);mutate();g('add','-A');g('commit','-m',name);return b,g('rev-parse','HEAD')
    def assess(b,t,sel,digest=None,observed=None,expected=None):
        refs=g('show-ref');state=g('status','--porcelain');head=g('rev-parse','HEAD')
        r=inspect(repo,base,observed or base,b,t,sel,digest)
        assert refs==g('show-ref') and state==g('status','--porcelain') and head==g('rev-parse','HEAD')
        if expected is not None:assert r['checks'].get(expected) is False,(expected,r)
        return r
    def add(name,r,expectedPass=False):
        assert (r['status']=='structural-review-pass-not-release')==expectedPass,(name,r)
        assert not r.get('publicationAuthorized',False)
        results.append({'case':name,'expectedStructuralPass':expectedPass,'observedStatus':r['status'],'errors':r['errors'],'refsAndWorkingTreeUnchanged':True})
    b,t=branch('good',lambda:write('js/theme.js','// synthetic fresh upstream js/theme.js\n// reviewed semantic route correction\n'))
    r=assess(b,t,['route-clarity'],expected='reviewDigestMatches');add('unreviewed-diff-blocked',r)
    digest=r['reviewDiffSHA256'];add('reviewed-linear-scope',assess(b,t,['route-clarity'],digest),True)
    add('wrong-reviewed-digest',assess(b,t,['route-clarity'],'0'*64,expected='reviewDigestMatches'))
    add('stale-external-main',assess(b,t,['route-clarity'],digest,observed='1'*40,expected='freshBaseAndIsolatedRef'))
    g('update-ref','refs/remotes/origin/main',t);add('advanced-tracking-main',assess(b,t,['route-clarity'],digest,expected='freshBaseAndIsolatedRef'));g('update-ref','refs/remotes/origin/main',base)
    add('main-ref-prohibited',assess('main',base,['route-clarity']))
    add('mismatched-tip',assess(b,base,['route-clarity'],expected='freshBaseAndIsolatedRef'))
    add('duplicate-scope',assess(b,t,['route-clarity','route-clarity']))
    add('wrong-scope',assess(b,t,['camera-only'],digest,expected='scopeAndNoOldWholeFileOverwrite'))
    def extra():
        write('js/theme.js','// changed\n');write('css/titan-precision-profile.css','// lost design\n')
    b,t=branch('ui-change',extra);add('unrelated-ui-edit-blocked',assess(b,t,['route-clarity'],expected='scopeAndNoOldWholeFileOverwrite'))
    b,t=branch('delete',lambda:(repo/'js/theme.js').unlink());add('deletion-blocked',assess(b,t,['route-clarity'],expected='scopeAndNoOldWholeFileOverwrite'))
    def mode():
        p=repo/'js/theme.js';p.chmod(0o755)
    b,t=branch('mode',mode);add('mode-change-blocked',assess(b,t,['route-clarity'],expected='scopeAndNoOldWholeFileOverwrite'))
    b,t=branch('old-file',lambda:shutil.copyfile(source/'js/app.js',repo/'js/app.js'));add('old-whole-file-blocked',assess(b,t,['camera-only'],expected='scopeAndNoOldWholeFileOverwrite'))
    def theme_and_star():
        write('js/theme.js','// change\n');p=repo/'css/sky401.css';p.write_text(p.read_text().replace('7.8s','3s'))
    b,t=branch('star-css',theme_and_star);add('star-css-mutation-blocked',assess(b,t,['route-clarity'],expected='guideStarStaticInvariants'))
    def guide_change():
        p=repo/'js/sky401.js';p.write_text(p.read_text().replace('base*.84','base*.74'))
    b,t=branch('star-anchor',guide_change);add('star-anchor-mutation-blocked',assess(b,t,['sky-safe'],expected='guideStarStaticInvariants'))
    def dim_guide():
        p=repo/'js/sky401.js';p.write_text(p.read_text().replace('i===1?1:.65','i===1?.4:.65'))
    b,t=branch('star-alpha',dim_guide);add('star-alpha-mutation-blocked',assess(b,t,['sky-safe'],expected='guideStarStaticInvariants'))
    def reorder():
        p=repo/'index.html';x=p.read_text().replace('css/sky396.css','TEMP').replace('css/sky401.css','css/sky396.css').replace('TEMP','css/sky401.css');p.write_text(x)
    b,t=branch('star-order',reorder);add('guide-css-link-order-blocked',assess(b,t,['sky-safe'],expected='guideStarStaticInvariants'))
    b,t=branch('same-file-tamper',lambda:write('js/theme.js','// unrelated same-file change\n'))
    add('different-same-file-diff-blocked',assess(b,t,['route-clarity'],digest,expected='reviewDigestMatches'))
    # A true merge commit in a throwaway repo even if net paths are allowed.
    b,t=branch('merge-left',lambda:write('js/theme.js','// reviewed route left\n'))
    left=b
    b,t=branch('merge-right',lambda:write('js/app.js','// reviewed camera right\n'))
    g('merge','--no-ff','-m','synthetic merge of independent edits',left);t=g('rev-parse','HEAD')
    add('merge-history-blocked',assess(b,t,['route-clarity','camera-only'],expected='freshBaseAndIsolatedRef'))
    assert g('rev-parse','refs/heads/main')==base
  return {'status':'synthetic-structural-tests-only','passed':len(results),'cases':results,'hardwareAcceptance':False}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args()
    r=run(a.source);a.out.write_text(json.dumps(r,indent=2)+'\n');print(r['passed'],'structural regression cases passed')
