import sys,subprocess
from pathlib import Path
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve();assert not dest.exists()
    subprocess.run([sys.executable,str(ROOT/'experiments/m12/build_preview.py'),str(dest)],check=True)
    for rel,fn in [('js/app.js',patch.app),('js/fields-early-m3.js',patch.early)]:
        p=dest/rel;p.write_text(fn(p.read_text()))
    for rel in ['js/app.js','sw.js']:
        p=dest/rel;s=p.read_text();assert '403-visual-m12-preview' in s;p.write_text(s.replace('403-visual-m12-preview','403-visual-m12b-preview'))
    (dest/'M12B-PREVIEW.txt').write_text('M12b opt-in: m12coldnative=1 original cold bitmap path; m12prewarm=1 cold singleton pre-init; m12frame=1 cold first rendered hidden frame signal. Mode 2 for prewarm/frame extends to controlled navigation for lab only. No default activation, no added splash time or visual assets.\n')
if __name__=='__main__':build(sys.argv[1])
