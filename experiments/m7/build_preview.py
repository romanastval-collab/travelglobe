"""Reproducible integration preview from the synced visual source branch."""
import argparse,subprocess,sys
from pathlib import Path
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
 dest=Path(dest).resolve()
 subprocess.run([sys.executable,str(ROOT/'experiments/m6/build_preview.py'),str(dest)],check=True)
 for rel,fn in [('js/fields-early-m3.js',patch.early),('js/fields.js',patch.fields)]:
  p=dest/rel;p.write_text(fn(p.read_text()))
 for rel in ('js/app.js','sw.js'):
  p=dest/rel;s=p.read_text();assert '401-visual-m6-preview' in s;p.write_text(s.replace('401-visual-m6-preview','403-visual-m7-preview'))
 (dest/'M7-PREVIEW.txt').write_text('Integrated v403 UI plus M6 runtime. New isolated origin only. m7early=1 optional exact early relief decode. m7snow=1 optional earlier existing snow relief. Default M6 A, m6visual=C optional.\n')
 print(dest)
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('destination',type=Path);build(p.parse_args().destination)
