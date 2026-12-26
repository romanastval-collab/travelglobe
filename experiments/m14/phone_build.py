#!/usr/bin/env python3
"""Build a dedicated HTTPS diagnostic copy from exact M12k. Never deploy to Main."""
from common import *
from urllib.parse import urlsplit
import secrets,re
a=argparse.ArgumentParser(description=__doc__);a.add_argument('--source',required=True,type=Path);a.add_argument('--destination',required=True,type=Path);a.add_argument('--origin',required=True,help='Dedicated, already trusted HTTPS origin; never production');args=a.parse_args()
u=urlsplit(args.origin)
if u.scheme!='https' or not u.hostname or u.path not in ('','/') or u.query or u.fragment or u.username or u.password or u.hostname.endswith('github.io') or u.hostname in ('chatgpt.com','github.com'):a.error('Use a dedicated secure QA origin, not production')
origin=args.origin.rstrip('/')
dest=args.destination.resolve()
integrity=prepare(args.source,dest)
fixture=json.loads((dest/'tests/fixtures/trips_main.json').read_text())['data']
cfg={'origin':origin,'token':secrets.token_hex(16),'fixture':fixture,'manifest':integrity['manifestSHA256']}
script=(Path(__file__).with_name('phone_probe.js')).read_text().replace('__M14_CONFIG__',json.dumps(cfg,ensure_ascii=True).replace('</','<\\/'))
# Use exact sampled texture readback from historical M12k harness.
from phone_pixels import PIXELS
script=script.replace('__M14_PIXELS__',PIXELS)
p=dest/'index.html';s=p.read_text();assert s.count('<head>')==1
p.write_text(s.replace('<head>','<head>\n<script>'+script+'</script>\n',1))
for p in dest.glob('*.webmanifest'):
 d=json.loads(p.read_text());d['name']='Travel Lights M14 QA';d['short_name']='TL M14 QA';d['start_url']='./'+Q;p.write_text(json.dumps(d,ensure_ascii=False))
print('Verified',integrity,'Only test HTML and manifest launch/name modified in phone copy.')
print('Serve privately via already trusted HTTPS at '+origin+'; open '+origin+'/'+Q)
print('No certificate installed; no upload or server started.')
