#!/usr/bin/env python3
"""The pinned real Mac runner; change only variant selection and the isolated
CSS file. Extra photographs occur after all timed profiles and scene checks."""
import sys,json
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m15-preparation'))
import candidate_runner as old
from splash_candidates import REPLACEMENTS,REL,transform,sha
original_derive=old.derive_candidate
def derive(dest,repo,variant):
    changes=original_derive(dest,repo,'control')
    if variant!='control':
        p=Path(dest)/REL;before=p.read_bytes();after=transform(before,variant)
        sealed=next(x for x in json.loads((HERE/'CANDIDATES.json').read_text())['variants'] if x['variant']==variant)
        if sha(before)!=sealed['before'] or sha(after)!=sealed['after']:raise ValueError('Sealed splash variant mismatch')
        p.write_bytes(after)
        changes.append({'path':REL,'before':sha(before),'after':sha(after)})
    return changes
def runner_source():
    old.FNS=dict(REPLACEMENTS)
    return old.runner_source()
def main():
    if any(x=='--software' or x.startswith('--scene-only') for x in sys.argv[1:]):raise SystemExit('Physical Mac only')
    sys.path.insert(0,str(old.ORIGINAL.parent))
    sys.path.append(str(HERE.parent/'m14-visual'))
    from region_checks import splash_review
    import scene_checks
    original=scene_checks.scenes
    async def visual(browser,base,q,init,root,software,only=None,variant='control'):
        doc=await original(browser,base,q,init,root,software,only,variant)
        doc['splashSequence']=await splash_review(browser,base,q,init,root)
        return doc
    scene_checks.scenes=visual
    old.derive_candidate=derive
    exec(compile(runner_source(),str(old.ORIGINAL),'exec'),{'__file__':str(old.ORIGINAL),'__name__':'__main__'})
if __name__=='__main__':main()
