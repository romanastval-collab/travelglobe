"""Rebuild isolated M12l runtime from M12k source experiment. No default changes."""
from pathlib import Path
import sys,subprocess
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve();assert not dest.exists()
    subprocess.run([sys.executable,str(ROOT/'experiments/m12k/build_preview.py'),str(dest)],check=True)
    p=dest/'js/fields.js';p.write_text(patch.fields(p.read_text()))
    for rel in ['js/app.js','sw.js']:
        p=dest/rel;s=p.read_text();assert '403-visual-m12k-preview' in s;p.write_text(s.replace('403-visual-m12k-preview','403-visual-m12l-preview'))
if __name__=='__main__':build(sys.argv[1])
