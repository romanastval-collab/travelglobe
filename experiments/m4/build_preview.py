"""Export isolated M4 QA app, never modify the original checkout or Main."""
import argparse, subprocess, sys
from pathlib import Path
from patch import ROOT,fields
from sky_patch import render
def build(dest):
    dest=Path(dest).resolve()
    subprocess.run([sys.executable,str(ROOT/'experiments/early-start/build_preview.py'),str(dest)],check=True)
    p=dest/'js/fields.js';p.write_text(fields(p.read_text()))
    p=dest/'js/sky401.js';p.write_text(render(p.read_text()))
    for path in ('js/app.js','sw.js'):
        p=dest/path;s=p.read_text()
        assert '401-visual-m1' in s
        # The version handshake checks the exact app.js/SW pair.
        p.write_text(s.replace('401-visual-m1','401-visual-m4-preview'))
    (dest/'M3-PREVIEW.txt').unlink()
    (dest/'M4-PREVIEW.txt').write_text(
      'Experimental M4 QA preview on a NEW separate test origin. Main is not changed.\n'
      'Use ?demo=1 for fixture; ?demo=1&m4sky=B for optional sky/comet study.\n'
      'Default is the existing sky A. ?packedhl=0 uses original heights + ice.\n'
      'iPhone / Safari validation still required. Do not serve on production origin.\n')
    print(dest)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('destination',type=Path);build(p.parse_args().destination)
