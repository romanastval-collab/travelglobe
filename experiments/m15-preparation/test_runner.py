#!/usr/bin/env python3
"""Verify the exact source transformation and fixture derivations, not browser QA."""
import argparse,ast,hashlib,json,tempfile
from pathlib import Path
from candidate_catalog import FNS,MANIFEST,expected,sha,prev
from candidate_runner import derive_candidate,runner_source,ORIGINAL,repair,HERE
def run(source):
    a=ast.parse(ORIGINAL.read_text());b=ast.parse(runner_source())
    def symbols(tree):
        out={}
        for node in tree.body:
            if isinstance(node,(ast.FunctionDef,ast.AsyncFunctionDef)):out[node.name]=ast.dump(node)
            if isinstance(node,ast.Assign):
                for t in node.targets:
                    if isinstance(t,ast.Name):out[t.id]=ast.dump(node)
        return out
    old,new=symbols(a),symbols(b)
    # All timing, WebGL, framebuffer, screenshot and measurement helpers remain
    # byte-equivalent at AST level. main only changes scene candidate routing.
    same=['INIT','SNAP','READY','MOTION','PIXELS','POSES','RESTORE_TRIGGER','stats','startup','restore','rss_snapshot']
    for k in same:assert old[k]==new[k],k
    compile(runner_source(),str(ORIGINAL),'exec')
    rows=[]
    for variant in ['control',*FNS]:
        with tempfile.TemporaryDirectory(prefix='m15-fixture-proof-') as tmp:
            dest=Path(tmp)/'preview'
            prev.u.prev.prepare(source,dest)
            before={rel:sha((dest/rel).read_bytes()) for rel in MANIFEST}
            fixes=derive_candidate(dest,HERE.parents[1],variant)
            after={rel:sha((dest/rel).read_bytes()) for rel in MANIFEST}
            diff=[rel for rel in MANIFEST if before[rel]!=after[rel]]
            assert diff==([] if variant=='control' else [FNS[variant][0]])
            assert all(repair.git_blob((dest/('img/flags-svg/4x3/'+f)).read_bytes())==x for f,x in repair.FLAG_SHA.items())
            assert set(str(p.relative_to(dest)) for p in dest.rglob('*') if p.is_file())==set(MANIFEST)|{'img/flags-svg/4x3/'+f for f in repair.FLAG_SHA}
            if variant!='control':assert after[diff[0]]==expected()[variant]['candidateSHA256']
            rows.append({'variant':variant,'verifiedOriginalFiles':len(MANIFEST),'changed':diff,'twoOriginalFlagRepairs':True,'guideCSSExact':all(after[rel]==before[rel] for rel in ['css/sky401.css','css/sky396.css']),'recordedChanges':fixes})
    return {'status':'source-and-fixture-checks-only-not-native','unchangedTimingASTSymbols':same,'fixtures':rows}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args()
    r=run(a.source);a.out.write_text(json.dumps(r,indent=2)+'\n');print(len(r['fixtures']),'fixtures;',len(r['unchangedTimingASTSymbols']),'unchanged timing symbols')
