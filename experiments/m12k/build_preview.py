from pathlib import Path
import sys,subprocess
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve();assert not dest.exists()
    subprocess.run([sys.executable,str(ROOT/'experiments/m12j/build_preview.py'),str(dest)],check=True)
    p=dest/'js/fields.js';p.write_text(patch.fields(p.read_text()))
    for rel in ['js/app.js','sw.js']:
        p=dest/rel;s=p.read_text();assert '403-visual-m12j-preview' in s;p.write_text(s.replace('403-visual-m12j-preview','403-visual-m12k-preview'))
    (dest/'M12K-PREVIEW.txt').write_text('Opt-ins: m12kbuffer=1 initial exact buffer before GL creation (ordinary cold browser only), m12ktrace=1 symmetric real full-GL-frame receipt, m12kreliefwake=1 independently keep render loop awake at exact zero relief blend. No default changes.\n')
if __name__=='__main__':build(sys.argv[1])
