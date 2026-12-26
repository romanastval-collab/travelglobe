"""Build only into a new isolated test directory. Keep the M8 source/preview intact."""
import argparse,subprocess,sys
from pathlib import Path
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve()
    if dest.exists():raise FileExistsError(dest)
    subprocess.run([sys.executable,str(ROOT/'experiments/m8/build_preview.py'),str(dest)],check=True)
    p=dest/'js/fields.js';p.write_text(patch.fields(p.read_text()))
    for rel in ('js/app.js','sw.js'):
        p=dest/rel;s=p.read_text();assert '403-visual-m8-preview' in s
        p.write_text(s.replace('403-visual-m8-preview','403-visual-m9-preview'))
    (dest/'M9-PREVIEW.txt').write_text('M9 isolated; only ?m9shader=1 opts in to batched startup link. Other M8/M7/M6 flags remain optional. No promotion without hardware gate.\n')
    print(dest)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('destination',type=Path);build(p.parse_args().destination)
