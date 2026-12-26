"""Independent M11 overlay on the reproducible M10 build."""
import sys,subprocess
from pathlib import Path
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve();assert not dest.exists()
    subprocess.run([sys.executable,str(ROOT/'experiments/m10/build_preview.py'),str(dest)],check=True)
    for rel,fn in [('js/fields.js',patch.fields),('js/fields-worker.js',patch.worker),('js/fields-early-m3.js',patch.early),('js/sky401.js',patch.sky)]:
        p=dest/rel;p.write_text(fn(p.read_text()))
    for rel in ['js/app.js','sw.js']:
        p=dest/rel;s=p.read_text();assert '403-visual-m10-preview' in s;p.write_text(s.replace('403-visual-m10-preview','403-visual-m11-preview'))
    (dest/'M11-PREVIEW.txt').write_text('M11 experiments: m11stream=1 bounded progressive CPU texture, m11pump=1 hidden-only timed uploads, m11sky=1 exact bounded comet path cache, m11adaptive=1 original path when service worker controlled. All opt-in; M10 retained.\n')
if __name__=='__main__':build(sys.argv[1])
