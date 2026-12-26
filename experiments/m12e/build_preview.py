import sys,subprocess
from pathlib import Path
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve();assert not dest.exists()
    subprocess.run([sys.executable,str(ROOT/'experiments/m12b/build_preview.py'),str(dest)],check=True)
    p=dest/'js/cards.js';s,core=patch.cards(p.read_text());p.write_text(s);(dest/'js/cards-core.js').write_text(core)
    for rel,fn in [('js/app.js',patch.app),('index.html',patch.index),('sw.js',patch.sw)]:
        p=dest/rel;p.write_text(fn(p.read_text()))
    for rel in ['js/app.js','sw.js']:
        p=dest/rel;s=p.read_text();assert '403-visual-m12b-preview' in s;p.write_text(s.replace('403-visual-m12b-preview','403-visual-m12e-preview'))
    (dest/'M12E-PREVIEW.txt').write_text('M12e isolated structural experiment: unchanged synchronous card/record globe core; lazy share card functions, both modules in SW shell. No runtime release.\n')
if __name__=='__main__':build(sys.argv[1])
