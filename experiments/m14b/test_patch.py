"""Static and JS-model checks, never hardware evidence. Run against exact M12k."""
import argparse,sys,tempfile,subprocess,re,json
from pathlib import Path
sys.path.append(str(Path(__file__).resolve().parents[1]/'m14'))
from common import prepare
from patch import derive
ap=argparse.ArgumentParser();ap.add_argument('--source',required=True,type=Path);args=ap.parse_args()
with tempfile.TemporaryDirectory() as tmp:
    p=Path(tmp)/'derived';prepare(args.source,p)
    changes=derive(p,Path(__file__).resolve().parents[2],'fast')
    assert set(x['path'] for x in changes)=={'js/app.js','js/fields.js','img/flags-svg/4x3/es.webp','img/flags-svg/4x3/nz.svg'}
    for rel in ('js/app.js','js/fields.js'):
        subprocess.run(['node','--input-type=module','--check'],input=(p/rel).read_bytes(),check=True)
    s=(p/'js/app.js').read_text()
    select=s[s.index('function select(id, city = null'):s.index('// v262: шторка со страной — до середины')]
    close=s[s.index('function closeCountry()'):s.index('function select(id, city = null')]
    intro=s[s.index('async function stillIntro('):s.index('async function runIntro()')]
    script=Path(tmp)/'model.cjs'
    script.write_text((Path(__file__).with_name('test_model.cjs')).read_text().replace('/* SELECT_SOURCE */',select+'\n'+close).replace('/* INTRO_SOURCE */',intro))
    subprocess.run(['node',str(script)],check=True)
print('248-file integrity, 4 derived files, syntax, camera and timeline model checks passed. Not browser/device QA.')
