"""Export isolated M6: selected early geography plus opt-in visual C.
Never writes the source project or Main. Failed teardown probe is NOT applied.
"""
import argparse,subprocess,sys
from pathlib import Path
import early_geo,visual_patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
 dest=Path(dest).resolve();subprocess.run([sys.executable,str(ROOT/'experiments/m5/build_preview.py'),str(dest)],check=True)
 for path,fn in [('index.html',early_geo.html),('js/fields-early-m3.js',early_geo.early),('js/app.js',lambda s:visual_patch.handoff(early_geo.app(s))),('js/globe.js',visual_patch.globe),('js/sky401.js',visual_patch.sky)]:
  p=dest/path;p.write_text(fn(p.read_text()))
 for path in ('js/app.js','sw.js'):
  p=dest/path;s=p.read_text();assert '401-visual-m5-preview' in s;p.write_text(s.replace('401-visual-m5-preview','401-visual-m6-preview'))
 (dest/'M5-PREVIEW.txt').unlink();(dest/'M6-PREVIEW.txt').write_text('M6 independent experimental preview. New test origin only.\nUse ?demo=1 (existing A); ?demo=1&m4sky=B (previous sky); ?demo=1&m6visual=C (halo/comet/late dark handoff C).\nEarly exact geography selected; failed pagehide release NOT applied. ?packedhl=0 tests original relief pair.\nThree.js material lab separate; no change to terrain renderer. Native Safari/iPhone test pending.\n')
 print(dest)
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('destination',type=Path);build(p.parse_args().destination)
