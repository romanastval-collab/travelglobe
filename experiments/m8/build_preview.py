"""M8 isolated build, versioned separately from both Main and M7."""
from pathlib import Path
import argparse,subprocess,sys,patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
 dest=Path(dest).resolve();subprocess.run([sys.executable,str(ROOT/'experiments/m7/build_preview.py'),str(dest)],check=True)
 for rel,fn in [('js/globe.js',patch.globe),('js/sky401.js',patch.sky),('js/fields.js',lambda s:patch.ocean(patch.fields(s)))]:
  p=dest/rel;p.write_text(fn(p.read_text()))
 for rel in ('js/app.js','sw.js'):
  p=dest/rel;s=p.read_text();assert '403-visual-m7-preview' in s;p.write_text(s.replace('403-visual-m7-preview','403-visual-m8-preview'))
 (dest/'M8-PREVIEW.txt').write_text('M8 isolated preview. Default M7 design and performance. ?m8perf=1 opts in to exact work avoidance. ?m8ocean=1 opts in to selective L2 prewarm. ?m6visual=C, ?m7early=1, ?m7snow=1 remain optional. No production origin.\n')
 print(dest)
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('destination',type=Path);build(p.parse_args().destination)
