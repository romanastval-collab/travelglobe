from pathlib import Path
import sys,subprocess
import patch
ROOT=Path(__file__).resolve().parents[2]
def build(dest):
    dest=Path(dest).resolve();assert not dest.exists()
    subprocess.run([sys.executable,str(ROOT/'experiments/m12g/build_preview.py'),str(dest)],check=True)
    for rel,fun in [('js/fields-early-m3.js',patch.early),('js/fields.js',patch.fields),('js/fields-worker.js',patch.worker)]:
        p=dest/rel;p.write_text(fun(p.read_text()))
    for rel in ['js/app.js','sw.js']:
        p=dest/rel;s=p.read_text();assert '403-visual-m12g-preview' in s;p.write_text(s.replace('403-visual-m12g-preview','403-visual-m12h-preview'))
    (dest/'M12H-PREVIEW.txt').write_text('M12h opt-ins (require M12f/g recovery flags): m12hretain=1 immutable original relief + metadata cache; m12hlifecycle=1 early context handlers; m12hprofile=1 startup marks. No runtime promotion.\n')
if __name__=='__main__':build(sys.argv[1])
