"""Build the isolated M5 application on a NEW testing origin."""
import argparse,subprocess,sys
from pathlib import Path
from patch import ROOT,app,instrument

def build(dest):
    dest=Path(dest).resolve()
    subprocess.run([sys.executable,str(ROOT/'experiments/m4/build_preview.py'),str(dest)],check=True)
    p=dest/'js/app.js';p.write_text(instrument(app(p.read_text())))
    for path in ('js/app.js','sw.js'):
        p=dest/path;s=p.read_text();assert '401-visual-m4-preview' in s
        p.write_text(s.replace('401-visual-m4-preview','401-visual-m5-preview'))
    (dest/'M4-PREVIEW.txt').unlink()
    (dest/'M5-PREVIEW.txt').write_text('Experimental M5. NEW test origin only, never production.\nUse ?demo=1. Original sky A; ?demo=1&m4sky=B for sky/comet study.\n?packedhl=0 uses original heights + ice.\nSatellite renderer initialized on first share card. Safari/iPhone test pending.\n')
    print(dest)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('destination',type=Path);build(p.parse_args().destination)
