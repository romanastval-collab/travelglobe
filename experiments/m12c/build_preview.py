import sys,subprocess
from pathlib import Path
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve();assert not dest.exists()
    subprocess.run([sys.executable,str(ROOT/'experiments/m12b/build_preview.py'),str(dest)],check=True)
    p=dest/'js/fields.js';p.write_text(patch.fields(p.read_text()))
    for rel in ['js/app.js','sw.js']:
        p=dest/rel;s=p.read_text();assert '403-visual-m12b-preview' in s;p.write_text(s.replace('403-visual-m12b-preview','403-visual-m12c-preview'))
    (dest/'M12C-PREVIEW.txt').write_text('M12c experimental m12c=1: native cold hidden early GPU strip upload with neutral LUT, but base readiness only after current actual LUT correction. Not enabled by default.\n')
if __name__=='__main__':build(sys.argv[1])
