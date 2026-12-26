"""M12 is an isolated opt-in overlay on the M11 source."""
import sys,subprocess
from pathlib import Path
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve();assert not dest.exists()
    subprocess.run([sys.executable,str(ROOT/'experiments/m11/build_preview.py'),str(dest)],check=True)
    for rel,fn in [('js/fields.js',patch.fields),('js/fields-worker.js',patch.worker),('js/fields-early-m3.js',patch.early),('js/app.js',patch.app)]:
        p=dest/rel;p.write_text(fn(p.read_text()))
    # New preview cache namespace, not the production cache.
    for rel in ['js/app.js','sw.js']:
        p=dest/rel;s=p.read_text();assert '403-visual-m11-preview' in s;p.write_text(s.replace('403-visual-m11-preview','403-visual-m12-preview'))
    p=dest/'sw.js';s=p.read_text();a='k !== GLOBE).map(k => caches.delete(k))';assert s.count(a)==1;p.write_text(s.replace(a,"k !== GLOBE && k !== 'travel-lights-m12-base-planar-v1').map(k => caches.delete(k))"))
    (dest/'M12-PREVIEW.txt').write_text('M12 opt-in: m12relief=1 overlaps packed relief, m12cache=1 tries local exact planar cache on controlled launch, m12hydrate=1 exposes explicit post-start test hydration. Splash timing unchanged. No default activation.\n')
if __name__=='__main__':build(sys.argv[1])
