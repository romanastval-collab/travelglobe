"""Isolate each native-canvas job in a separate process to limit test-only RSS."""
import json,subprocess,sys
from pathlib import Path
here=Path(__file__).resolve().parent
fixtures=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
keys=['comet','sequences','skyRows','occlusion','halo'];result={k:[] for k in keys};summary={}
jobs=['comet','sequence','sky','occlusion','halo','halo-shell','comet-native','sequence-native']
for idx in range(4):
    for job in jobs:
        subprocess.run(['node','--expose-gc',str(here/'raster.cjs'),str(fixtures),str(out),str(idx),job],check=True)
        r=json.loads((out/f'raster-{idx}-{job}.json').read_text())
        for k in keys:result[k].extend(r[k])
        for k,v in r['summary'].items():summary[k]=summary.get(k,0)+v
result.update(status='native-CPU-Canvas-not-browser-not-acceptance',summary=summary)
(out/'raster.json').write_text(json.dumps(result,indent=2))
print('RESULT',json.dumps(summary),flush=True)
