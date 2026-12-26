"""Build M13b on exact M13 experiment; no root-project changes."""
from pathlib import Path
import subprocess,sys
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
 dest=Path(dest).resolve();assert not dest.exists()
 subprocess.run([sys.executable,str(ROOT/'experiments/m13/build_preview.py'),str(dest)],check=True)
 for rel,fn in patch.FILES.items():
  p=dest/rel;p.write_text(fn(p.read_text()))
 for rel in ['js/app.js','sw.js']:
  p=dest/rel;s=p.read_text();assert '403-visual-m13-preview' in s;p.write_text(s.replace('403-visual-m13-preview','403-visual-m13b-preview'))
 (dest/'M13B-PREVIEW.txt').write_text('M13b: identical M13 candidate appearance, duplicate boot work and comet frame strings removed. Opt-in m13visual=1.\n')
if __name__=='__main__':build(sys.argv[1])
