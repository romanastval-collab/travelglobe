from pathlib import Path
import sys,subprocess
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve();assert not dest.exists()
    subprocess.run([sys.executable,str(ROOT/'experiments/m12h/build_preview.py'),str(dest)],check=True)
    for rel,fun in [('js/fields.js',patch.fields),('js/app.js',patch.app)]:
        p=dest/rel;p.write_text(fun(p.read_text()))
    for rel in ['js/app.js','sw.js']:
        p=dest/rel;s=p.read_text();assert '403-visual-m12h-preview' in s;p.write_text(s.replace('403-visual-m12h-preview','403-visual-m12i-preview'))
    (dest/'M12I-PREVIEW.txt').write_text('M12i opt-ins: m12ikick=1&m11pump=1, early hidden real LUT and queue; m12ifast=1, same existing full draw only after <=8ms hidden work, exact generation. No runtime promotion.\n')
if __name__=='__main__':build(sys.argv[1])
