import sys,subprocess
from pathlib import Path
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve();assert not dest.exists()
    subprocess.run([sys.executable,str(ROOT/'experiments/m12b/build_preview.py'),str(dest)],check=True)
    for rel,fn in [('js/fields.js',lambda s:patch.restore(patch.fields(s))),('js/fields-early-m3.js',patch.early)]:
        p=dest/rel;p.write_text(fn(p.read_text()))
    for rel in ['js/app.js','sw.js']:
        p=dest/rel;s=p.read_text();assert '403-visual-m12b-preview' in s;p.write_text(s.replace('403-visual-m12b-preview','403-visual-m12d-preview'))
    (dest/'M12D-PREVIEW.txt').write_text('M12d experiment only: m12dstripe=1 cold native, exact 512-row RGBA boot scratch. No default activation.\n')
if __name__=='__main__':build(sys.argv[1])
