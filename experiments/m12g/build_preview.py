from pathlib import Path
import sys,subprocess
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve();assert not dest.exists()
    subprocess.run([sys.executable,str(ROOT/'experiments/m12f/build_preview.py'),str(dest)],check=True)
    for rel,fun in [('js/fields-early-m3.js',patch.early),('js/fields.js',patch.fields),('js/sky401.js',patch.sky)]:
        p=dest/rel;p.write_text(fun(p.read_text()))
    for rel in ['js/app.js','sw.js']:
        p=dest/rel;s=p.read_text();assert '403-visual-m12f-preview' in s;p.write_text(s.replace('403-visual-m12f-preview','403-visual-m12g-preview'))
    (dest/'M12G-PREVIEW.txt').write_text('M12g opt-ins: m12gstream=1 exact cold pack partial decode; m12grecovery=1+ m12frecovery=1 retire stale decode worker. m12gsky=1+m12fsky=1 exact monotone comet tail samples. No runtime promotion.\n')
if __name__=='__main__':build(sys.argv[1])
