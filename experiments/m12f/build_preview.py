import sys,subprocess
from pathlib import Path
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve();assert not dest.exists()
    subprocess.run([sys.executable,str(ROOT/'experiments/m12b/build_preview.py'),str(dest)],check=True)
    g,f,core,w=patch.move_rings((dest/'js/globe.js').read_text(),(dest/'js/fields.js').read_text())
    (dest/'js/globe.js').write_text(g);(dest/'js/fields.js').write_text(patch.queue(patch.recovery(patch.uniform(f))))
    (dest/'js/rings-core.js').write_text(core);(dest/'js/rings-worker.js').write_text(w)
    for rel,fn in [('js/app.js',patch.app),('js/fields-early-m3.js',patch.early),('js/sky401.js',patch.sky)]:
        p=dest/rel;p.write_text(fn(p.read_text()))
    p=dest/'sw.js';s=p.read_text();s=patch.rep(s,"'js/globe.js',","'js/globe.js', 'js/rings-core.js', 'js/rings-worker.js',");p.write_text(s)
    for rel in ['js/app.js','sw.js']:
        p=dest/rel;s=p.read_text();p.write_text(s.replace('403-visual-m12b-preview','403-visual-m12f-preview'))
    (dest/'M12F-PREVIEW.txt').write_text('M12f isolated flags: m12frings=1 cold worker / 2 all-documents, m12funiform=1 stable uniform dedup; m12frecovery=1 generation-safe L1/L2 and peak jobs; m12fsky=1 sky DPR/array reuse; m12fqueue=1 bounded hidden postTask. No production promotion.\n')
if __name__=='__main__':build(sys.argv[1])
