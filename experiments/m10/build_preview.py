"""New isolated test tree, no changes to Main or M9."""
import argparse,subprocess,sys
from pathlib import Path
import patch,visual_patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve()
    if dest.exists():raise FileExistsError(dest)
    subprocess.run([sys.executable,str(ROOT/'experiments/m9/build_preview.py'),str(dest)],check=True)
    for rel,fn in [('js/fields.js',patch.fields),('js/fields-worker.js',patch.worker),('js/fields-early-m3.js',patch.early)]:
        p=dest/rel;p.write_text(fn(p.read_text()))
    for rel,fn in [('js/globe.js',visual_patch.globe),('js/sky401.js',visual_patch.sky),('js/app.js',visual_patch.handoff)]:
        p=dest/rel;p.write_text(fn(p.read_text()))
    for rel in ('js/app.js','sw.js'):
        p=dest/rel;s=p.read_text();assert '403-visual-m9-preview' in s
        p.write_text(s.replace('403-visual-m9-preview','403-visual-m10-preview'))
    (dest/'M10-PREVIEW.txt').write_text('M10 isolated opt-in: m10cpu=1 worker RGB merge, m10relief=1 earlier relief decode, m10pump=1 single-strip splash tasks, m10visual=1 D visual candidate. No default promotion.\n')
    print(dest)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('destination',type=Path);build(p.parse_args().destination)
