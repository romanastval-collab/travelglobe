from pathlib import Path
import sys,subprocess
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve();assert not dest.exists()
    subprocess.run([sys.executable,str(ROOT/'experiments/m12i/build_preview.py'),str(dest)],check=True)
    for rel,fun in [('js/fields-early-m3.js',patch.early),('js/fields.js',patch.fields),('js/app.js',patch.app),('js/sky401.js',patch.sky)]:
        p=dest/rel;p.write_text(fun(p.read_text()))
    for rel in ['js/app.js','sw.js']:
        p=dest/rel;s=p.read_text();assert '403-visual-m12i-preview' in s;p.write_text(s.replace('403-visual-m12i-preview','403-visual-m12j-preview'))
    (dest/'M12J-PREVIEW.txt').write_text('Opt-ins: m12jorder=1 defer GL only, m12jsize=1 exact hidden buffer, m12jverify=1 actual frame receipt, m12jprofile=1 one-shot first-render marks, m12jcomet=1 cumulative dirty clear for C/D. No promotion.\n')
if __name__=='__main__':build(sys.argv[1])
