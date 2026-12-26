"""Export a separate, testable M3 static app. Does not overwrite source or Main.
Run after experiments/overview/build_packed_height.py.
The preview can be served locally or by a separate HTTPS test origin.
"""
from pathlib import Path
import argparse, shutil
from patch import ROOT,render,html
from hidden_pump import render_app,instrument_fields
ASSET='img/hl6-2048-packed-experiment.webp'
def build(dest: Path):
    dest=dest.resolve()
    if dest.exists() or ROOT==dest or ROOT in dest.parents:
        raise ValueError('Choose a new directory outside the source checkout')
    assert (ROOT/ASSET).is_file(),'Generate packed heights before exporting'
    shutil.copytree(ROOT,dest,ignore=shutil.ignore_patterns('.git','.baseline-out','.fetch','experiments','__pycache__','*.pyc','overview2048.webp'))
    source=instrument_fields(render((ROOT/'js/fields.js').read_text(),True,True))
    # Default only in the isolated preview; original pair stays available via
    # ?packedhl=0 and is also the fallback when the new resource is absent.
    a="new URLSearchParams(location.search).get('packedhl')==='1'";assert source.count(a)==1
    source=source.replace(a,"new URLSearchParams(location.search).get('packedhl')!=='0'")
    (dest/'js/fields.js').write_text(source)
    (dest/'js/app.js').write_text(render_app((ROOT/'js/app.js').read_text()))
    (dest/'js/fields-early-m3.js').write_text((ROOT/'experiments'/'early-start'/'early.js').read_text())
    (dest/'index.html').write_text(html((ROOT/'index.html').read_text(),True,True))
    sw=(ROOT/'sw.js').read_text()
    a="'js/fields-worker.js',";assert sw.count(a)==1;sw=sw.replace(a,a+" 'js/fields-early-m3.js',")
    a="const GLOBE_SHELL = ['img/fields_ids.json', 'img/fv4/blocks.json', 'img/fv4/base.webp', HL, 'img/ice6.webp'];"
    assert sw.count(a)==1;sw=sw.replace(a,a.replace("HL, 'img/ice6.webp'","HL, 'img/ice6.webp', '"+ASSET+"'"))
    a='hl6-2048|ice6)';assert sw.count(a)==1;sw=sw.replace(a,'hl6-2048|hl6-2048-packed-experiment|ice6)')
    (dest/'sw.js').write_text(sw)
    (dest/'M3-PREVIEW.txt').write_text("EXPERIMENTAL Travel Lights M3. Separate preview origin only; not a Main release.\nUse ?demo=1 on a fresh origin; ?packedhl=0 tests original relief pair.\nSafari/iPhone exact pixels and performance still need validation.\nDo not host at the production origin: localStorage/cache belong to the origin.\n")
    print(dest)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('destination',type=Path);args=p.parse_args();build(args.destination)
