"""Read retained reports, no browser. Historical M14b evidence, not Fast Clean."""
import json,hashlib,zipfile,argparse
from pathlib import Path
def analyze(path):
 raw=path.read_bytes(); rows=[]
 with zipfile.ZipFile(path) as z:
  names=[n for n in z.namelist() if 'm14b-diagnostic/' in n and n.endswith('/report.json')]
  if len(names)!=4:raise ValueError('Expected 4 retained M14b diagnostic arms')
  for n in names:
   d=json.loads(z.read(n))
   for s in d['rows'][0]['startup']:
    marks={m['name']:m['t'] for m in s['marks']}
    def events(prefix):
     return [(marks[k.replace('start','end')]-t,t,marks[k.replace('start','end')]) for k,t in marks.items() if prefix in k and k.replace('start','end') in marks]
    pumps,jobs=events('w-m3-pump-start-'),events('w-m3-job-start-')
    gaps=[(a,b) for a,b in zip(s['raf'],s['raf'][1:]) if b<=s['actualEndMs'] and b-a>=25]
    if not pumps or not jobs:raise ValueError('Missing pump/job records')
    rows.append({'arm':n.split('/')[1],'profile':s['label'],'maxPumpMs':round(max(x[0] for x in pumps),3),'maxJobMs':round(max(x[0] for x in jobs),3),
     'gaps25Ms':len(gaps),'gapsOverlappingPump':sum(any(a<e and b>t for _,t,e in pumps) for a,b in gaps),
     'fullSubmitMs':round(s['fullSubmitMs'],3),'splashP99Ms':s['splashStats']['p99'],'splashSamples':s['splashStats']['n'],
     'alignedMemory':[{'targetMs':m['targetMs'],'heap':m['before']['heap'],'rssKiBByType':m['rss']['rssKiBByType']} for m in s['alignedMemory'] if m['comparable']]})
 return {'source':'M14b historical diagnostic, not Fast Clean or new candidate','sha256':hashlib.sha256(raw).hexdigest(),'rows':rows,
  'maxPumpRangeMs':[min(r['maxPumpMs'] for r in rows),max(r['maxPumpMs'] for r in rows)],'maxJobRangeMs':[min(r['maxJobMs'] for r in rows),max(r['maxJobMs'] for r in rows)],
  'longGapsOverlappingPump':sum(r['gapsOverlappingPump'] for r in rows),'totalLongGaps':sum(r['gaps25Ms'] for r in rows)}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('zip',type=Path);a=p.parse_args();print(json.dumps(analyze(a.zip),indent=2))
