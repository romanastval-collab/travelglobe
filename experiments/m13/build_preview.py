"""Reproducible, isolated M13 preview on the selected M12k chain."""
from pathlib import Path
import sys, subprocess
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve();assert not dest.exists()
    subprocess.run([sys.executable,str(ROOT/'experiments/m12k/build_preview.py'),str(dest)],check=True)
    for rel,fn in patch.FILES.items():
        p=dest/rel;p.write_text(fn(p.read_text()))
    for rel in ['js/app.js','sw.js']:
        p=dest/rel;s=p.read_text();assert '403-visual-m12k-preview' in s;p.write_text(s.replace('403-visual-m12k-preview','403-visual-m13-preview'))
    (dest/'M13-PREVIEW.txt').write_text('M13 optional candidates on exact M12k. ?m13visual=1 or independent m13globe, m13sky, m13comets, m13splash, m13routes, m13modes. No defaults changed.\n')
if __name__=='__main__':build(sys.argv[1])
