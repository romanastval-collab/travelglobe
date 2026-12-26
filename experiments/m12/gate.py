"""Conservative M12 release decision, never promotes on software-GPU data.
Usage: python gate.py <native MODE=all ROUNDS>=3 result JSON> [--release-qa]
Skip --release-qa until verified full regression, Mac & physical iPhone testing.
"""
import json,sys,statistics
from pathlib import Path
p=Path(sys.argv[1]);d=json.loads(p.read_text());groups=d['rows']
reasons=[];summary={}
if d['gpu']!='native':reasons.append('Software GPU: cannot certify iPhone/Mac frame time or energy.')
if d['rounds']<3:reasons.append('Fewer than three independent runs per configuration.')
if '--release-qa' not in sys.argv:reasons.append('Native physical iPhone and full release regression gate not verified.')
def rows(v,n):return [g[n] for k,g in groups.items() if k.startswith(v+'-') and n in g and 'marks'in g[n]]
def med(a,k):return statistics.median(r['marks'][k] for r in a)
for v in ['parallel','cache']:
    summary[v]={}
    for n in ['cold','installed-miss','repeat-new-document','offline','hard-navigation']:
        a,b=rows('control',n),rows(v,n)
        if not a or not b:reasons.append(f'{v} {n}: missing paired baseline or candidate');continue
        s={'baseControl':med(a,'w-fields'),'baseCandidate':med(b,'w-fields'),'hlControl':med(a,'w-hl'),'hlCandidate':med(b,'w-hl'),'endControl':med(a,'w-end'),'endCandidate':med(b,'w-end')}
        summary[v][n]=s
        for field in ['base','hl','end']:
            if s[field+'Candidate']>s[field+'Control']:reasons.append(f'{v} {n}: {field} median slower')
        limit=1000 if n=='offline' else 1500
        if s['baseCandidate']>limit or s['hlCandidate']>(1000 if n=='offline' else 2000):reasons.append(f'{v} {n}: startup target missed')
        for r in b:
            m=r['marks'];planned=r.get('nominalEnd') or (r.get('handoff') or {}).get('plannedEnd')
            if not planned or max(m['w-fields'],m['w-hl']+400)>planned:reasons.append(f'{v} {n}: full relief after nominal splash deadline')
            if not r.get('handoff',{}).get('reliefFullyFaded') or r['pageErrors'] or r['gl']:reasons.append(f'{v} {n}: handoff/error gate')
            if r['peakTexture']>max(x['peakTexture'] for x in a):reasons.append(f'{v} {n}: GPU texture peak increased')
        if all(r['splashFrames']['count'] for r in a+b) and statistics.median(r['splashFrames']['p95'] for r in b)>statistics.median(r['splashFrames']['p95'] for r in a):reasons.append(f'{v} {n}: splash frame p95 slower')
checks=[r for g in groups.values() for r in g.values() if isinstance(r,dict) and 'baseHash'in r]
if len({(r['baseHash'],r['heightHash']) for r in checks})!=1:reasons.append('Exact texture/height hashes differ or missing.')
if not rows('cache','offline-corrupt'):reasons.append('Missing cache corruption recovery run.')
if any(not all(r['marks'].get('w-m3-m12-cache-hit-'+str(i)) for i in range(2)) for r in rows('cache','offline')):reasons.append('Offline cache hit not complete.')
result={'promotion':'BLOCKED' if reasons else 'CANDIDATE FOR MANUAL REVIEW','exactRows':len(checks),'timings':summary,'reasons':list(dict.fromkeys(reasons))}
print(json.dumps(result,indent=2))
raise SystemExit(bool(reasons))
