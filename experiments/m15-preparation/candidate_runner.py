#!/usr/bin/env python3
"""Mac-only isolated per-candidate runner. Original M14b timed code reused.
No fast candidate; no activation, no installation and no Main writes."""
from pathlib import Path
import importlib.util,sys
from candidate_catalog import FNS,verify,transform,sha
HERE=Path(__file__).resolve().parent
ORIGINAL=HERE.parent/'m14b'/'runner.py'
spec=importlib.util.spec_from_file_location('repair_previous_flags',ORIGINAL.parent/'patch.py')
repair=importlib.util.module_from_spec(spec);spec.loader.exec_module(repair)
def derive_candidate(dest,repo,variant):
    dest=Path(dest)
    verify(dest)  # all 248 files, before the same two QA-only flag repairs
    if variant!='control' and variant not in FNS:raise ValueError('invalid independent candidate')
    changes=repair.derive(dest,repo,'control')
    if variant!='control':
        rel,_=FNS[variant];p=dest/rel;before=p.read_bytes()
        after=transform(variant,before);p.write_bytes(after)
        changes.append({'path':rel,'before':sha(before),'after':sha(after)})
    return changes
def runner_source():
    s=ORIGINAL.read_text()
    def once(a,b):
        nonlocal s
        if s.count(a)!=1:raise RuntimeError('runner drift; re-review: '+a[:100])
        s=s.replace(a,b,1)
    once('from patch import derive','from candidate_runner import derive_candidate as derive')
    once("choices=['control','camera','fast']","choices="+repr(['control',*FNS]))
    # Control and optical candidates leave bare deselect unchanged. Keep the
    # original direct camera assertion enabled for the separately tested fix.
    once('variant=args.variant);save()', "variant=\x27camera\x27 if args.variant==\x27camera-only\x27 else \x27control\x27);save()")
    once("'M14b-'+args.variant","'M14-independent-'+args.variant")
    once("M14b derivative only. No M13 candidate, no approval. Run compare.py on the contemporaneous control and candidate reports; individual reports do not prove non-regression.","Independent M14 derivative only. No M13/fast candidate or approval. Run candidate_report.py on the contemporaneous control and candidate reports. Individual diagnostics do not prove release readiness.")
    return s
if __name__=='__main__':
    # The original uses a real Mac M4 requirement, local Chrome and existing
    # Playwright. No software or scene-only shortcuts for this runner.
    if any(x=='--software' or x.startswith('--scene-only') for x in sys.argv[1:]):raise SystemExit('Hardware only; do not relabel software as native.')
    source=runner_source()
    sys.path.insert(0,str(ORIGINAL.parent))
    # Preserve __file__ for original pinned repo paths and existing scene module.
    exec(compile(source,str(ORIGINAL),'exec'),{'__file__':str(ORIGINAL),'__name__':'__main__'})
