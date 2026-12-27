#!/usr/bin/env python3
"""Reuse sealed candidate runner, adding guide CSS observations only to the
untimed visual scene snapshots. No new timed observer or application edits."""
from pathlib import Path
import sys
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m15-preparation'))
import candidate_runner as old
def wrap_state(state,observer):
    # Both original expressions are callable functions. Preserve the existing
    # state keys and add one separate nested observation.
    return 'async()=>{const state=await ('+state+')();state.guideCSS=('+observer+')();return state;}'
def main():
    if any(x=='--software' or x.startswith('--scene-only') for x in sys.argv[1:]):raise SystemExit('Physical Mac only.')
    sys.path.insert(0,str(old.ORIGINAL.parent))
    import scene_checks
    scene_checks.STATE=wrap_state(scene_checks.STATE,(HERE/'guide_observer.js').read_text())
    exec(compile(old.runner_source(),str(old.ORIGINAL),'exec'),{'__file__':str(old.ORIGINAL),'__name__':'__main__'})
if __name__=='__main__':main()
