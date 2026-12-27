#!/usr/bin/env python3
"""Build exact test fixtures and rerun the local correctness proofs, not Mac QA."""
import argparse,json,shutil,subprocess,sys,tempfile
from pathlib import Path
import corrective as c
HERE=Path(__file__).resolve().parent
def check(source,out):
    source=source.resolve();out=out.resolve();out.mkdir(parents=True,exist_ok=False)
    catalogue=c.build(source,out/'patches')
    with tempfile.TemporaryDirectory(prefix='tl-corrective-') as d:
        root=Path(d)
        variants={'control':{},**c.V,'m14b':{'js/app.js':c.fast.app,'js/fields.js':c.fast.fields},**{v:{rel:lambda s,v=v:c.old(v,s)} for v,(rel,_) in c.sealed.FNS.items()}}
        variants['night-frost-guard']=variants['night-scalar']
        for v,changes in variants.items():
            dest=root/v;dest.mkdir()
            shutil.copytree(source/'js',dest/'js')
            (dest/'img').symlink_to(source/'img',target_is_directory=True)
            (dest/'package.json').write_text('{"type":"module"}')
            for rel,fn in changes.items():(dest/rel).write_text(fn((source/rel).read_text()))
        s=(root/'fast-clean/js/app.js').read_text()
        select=s[s.index('function select(id, city = null'):s.index('// v262: шторка со страной — до середины')]
        close=s[s.index('function closeCountry()'):s.index('function select(id, city = null')]
        intro=s[s.index('async function stillIntro('):s.index('async function runIntro()')]
        model=root/'model.cjs'
        model.write_text((HERE.parent/'m14b/test_model.cjs').read_text().replace('/* SELECT_SOURCE */',select+'\n'+close).replace('/* INTRO_SOURCE */',intro))
        with (out/'MODEL.log').open('w') as f:subprocess.run(['node',str(model)],stdout=f,stderr=subprocess.STDOUT,check=True)
        subprocess.run(['node','--expose-gc',str(HERE/'test_software.cjs'),str(root),str(out/'CANVAS.json')],check=True)
        subprocess.run([sys.executable,str(HERE.parent/'m14-celestial-uniform/lighting_uniform.py'),str(root),str(out/'lighting')],check=True)
    canvas=json.loads((out/'CANVAS.json').read_text());light=json.loads((out/'lighting/lighting-uniform.json').read_text())
    result={'status':'software-only-not-accepted','verifiedM12kFiles':catalogue['verifiedOriginalFiles'],'candidatePatches':len(catalogue['candidates']),'mock':{k:len(canvas[k]) for k in ('gpuMock','bufferMock','introMock')},'pixelExact':{k:sum(x.get('frames',1) for x in canvas[k]) for k in ('routes','shadow','sky','comets','halo')},'mesaExactPairs':len(light['rows']),'modelPass':True,'nativeQA':'not-run','activationAuthorized':False,
      'evidenceSHA256':{k:c.sealed.sha((out/k).read_bytes()) for k in ('CANVAS.json','MODEL.log','lighting/lighting-uniform.json')}}
    (out/'TESTS.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();check(a.source,a.output)
