"""Generate self-contained incremental Mac runner using existing M12k kit.
No internet, no installation, no repository access, no changes to original preview.
"""
from pathlib import Path
import ast,json,zlib,base64
R=Path(__file__).resolve().parents[2];D=Path(__file__).parent
def assignments(path,names):
    return {n.targets[0].id:ast.literal_eval(n.value) for n in ast.parse(path.read_text()).body if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id in names}
def generate():
    m12=R/'experiments/m12l/run-m12l.py'
    manifest=next(ast.get_source_segment(m12.read_text(),n) for n in ast.parse(m12.read_text()).body if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id=='MANIFEST')
    s=(D/'visual_probe.py').read_text()
    constants={**assignments(R/'experiments/m12k/native_qa.py',{'PIXELS','READY','MOTION'}),**assignments(R/'experiments/m10/visual_probe.py',{'COMET','POSE'})}
    h='''#!/usr/bin/env python3
"""M13 incremental real visual comparison. Use the existing M12k .venv.
One B/A visual pair; diagnostic, not final FPS/cold/warm/offline/iPhone certification.
"""
import argparse,asyncio,json,os,sys,http.server,threading,functools,math,statistics,hashlib,shutil,tempfile,base64,zlib,datetime
from pathlib import Path
'''
    h+='\n'+manifest+'\n'+(D/'patch.py').read_text()+'\n'
    h+='''\ndef prepare():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',type=Path,required=True,help='Original M12k Mac-QA/preview');p.add_argument('--out',type=Path);p.add_argument('--check-only',action='store_true');p.add_argument('--full-zoom',action='store_true');p.add_argument('--software',action='store_true');p.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');a=p.parse_args()
 src=a.source.resolve();assert src.is_dir(),src
 bad=[k for k,v in MANIFEST.items() if not (src/k).is_file() or hashlib.sha256((src/k).read_bytes()).hexdigest()!=v]
 if bad:raise SystemExit('Original M12k mismatch: '+', '.join(bad[:12]))
 out=(a.out or Path.home()/'Downloads'/('Travel-Lights-M13-QA-'+datetime.datetime.now().strftime('%Y%m%d-%H%M%S'))).resolve()
 if out==src or src in out.parents:raise SystemExit('Output cannot be inside original preview')
 out.mkdir(parents=True,exist_ok=False)
 tmp=tempfile.TemporaryDirectory(prefix='travel-lights-m13-');dest=Path(tmp.name)/'preview'
 shutil.copytree(src,dest)
 for rel,fn in FILES.items():
  file=dest/rel;file.write_text(fn(file.read_text()))
 for rel in ['js/app.js','sw.js']:
  file=dest/rel;old=file.read_text();assert '403-visual-m12k-preview' in old;file.write_text(old.replace('403-visual-m12k-preview','403-visual-m13-preview'))
 (dest/'M13-PREVIEW.txt').write_text('M13 optional candidates on exact verified M12k')
 changes=set(FILES)|{'sw.js'};assert all(hashlib.sha256((dest/k).read_bytes()).hexdigest()==v for k,v in MANIFEST.items() if k not in changes)
 print('Verified all',len(MANIFEST),'original M12k file hashes. Original untouched.',flush=True)
 if a.check_only:
  print('Derived integrity OK; no browser started.',flush=True);tmp.cleanup();out.rmdir();raise SystemExit(0)
 if not Path(a.chrome).is_file():raise SystemExit('Chrome not found: '+a.chrome)
 os.environ.update(CHROME_PATH=a.chrome,SOFTWARE='1' if a.software else '0',DPR='1' if a.software else '3',FULL_POSES='1',FULL_ZOOM='1' if a.full_zoom else '0',MOTION='1')
 print('Results:',out,flush=True)
 return tmp,dest,out
TMP,PREVIEW,OUT=prepare()
from playwright.async_api import async_playwright
'''
    h+='\n'.join(k+'='+repr(v) for k,v in constants.items())+'\n'
    tail=s[s.index("Q='?demo"):s.index('# Reuse tested M12k')]+s[s.index('DATA=json.loads'):].replace("(ROOT/'tests/fixtures/trips_main.json')","(PREVIEW/'tests/fixtures/trips_main.json')").replace('finally:srv.shutdown()','finally:srv.shutdown();TMP.cleanup()')
    (D/'run-m13.py').write_text(h+tail)
if __name__=='__main__':generate()
