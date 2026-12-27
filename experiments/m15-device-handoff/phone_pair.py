#!/usr/bin/env python3
"""Independent per-candidate physical iPhone QA fixtures. No network/server,
certificate change, deployment, personal data or production writing."""
import argparse,hashlib,importlib.util,ipaddress,json,re,secrets,subprocess,sys
from pathlib import Path
from urllib.parse import urlsplit
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m15-preparation'))
from candidate_catalog import FNS,MANIFEST,sha
from candidate_runner import derive_candidate,repair
sys.path.insert(0,str(HERE.parent/'m14'))
from common import prepare,Q
from phone_pixels import PIXELS
spec=importlib.util.spec_from_file_location('old_phone_evidence',HERE.parent/'m14-preflight'/'phone_evidence.py')
old=importlib.util.module_from_spec(spec);spec.loader.exec_module(old)
PROBE=HERE.parent/'m14'/'phone_probe.js'
SCENES=['overview','splash','rotation','zoom','comet-1','comet-2','comet-3','guide-star','sky-occlusion','atmosphere','night-day-lights','frost','routes','pins','country-back','internal-deselect','profile-plans','resize','light-theme','reduced-motion','texture-fallback']
def origin(raw,extra=()):
    u=urlsplit(raw)
    if u.scheme!='https' or not u.hostname or u.username or u.password or u.query or u.fragment or u.path not in ('','/'):raise ValueError('Dedicated trusted HTTPS origin only')
    rawhost=u.hostname.lower()
    if rawhost.endswith('.') or '%' in rawhost or not rawhost.isascii():raise ValueError('Use canonical private host without trailing dot or zone')
    if rawhost in ('localhost','github.com','chatgpt.com','github.io') or any(rawhost.endswith('.'+x) for x in ('github.io','github.com','chatgpt.com')):raise ValueError('Production/loopback origin prohibited')
    try:
        ip=ipaddress.ip_address(rawhost);private=ip.is_private and not (ip.is_loopback or ip.is_link_local or ip.is_unspecified or ip.is_multicast)
        host='['+ip.compressed+']' if ip.version==6 else ip.compressed
    except ValueError:
        host=rawhost
        if not re.fullmatch(r'[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?',host) or '..' in host:raise ValueError('Invalid private hostname')
        private=host.endswith(('.local','.internal','.test','.lan')) or host in extra
    if not private:raise ValueError('Private QA endpoint required; explicitly list authorized custom private DNS host')
    port=u.port or 443
    if port<1 or port>65535:raise ValueError('Invalid port')
    return 'https://'+host+(':'+str(port) if port!=443 else '')
def probe(cfg):
    s=PROBE.read_text()
    once=old.once
    s=once(s,"if(existing&&!marker)throw Error('Existing non-QA data; refusing to seed');",
      "if(!marker&&(existing!==null||localStorage.getItem('m14-qa-report')!==null))throw Error('Existing non-QA or foreign QA data; refusing to seed');")
    s=once(s,"report=report||{build:'m12k',manifest:cfg.manifest,deviceEvidence:",
      "if(report&&(report.fixtureSession!==cfg.token||report.build!==cfg.variant||report.manifest!==cfg.manifest))throw Error('Foreign QA report; refusing to mix');\nreport=report||{build:cfg.variant,manifest:cfg.manifest,derivedChanges:cfg.changes,fixtureSession:cfg.token,deviceEvidence:")
    # Validate report identity before *any* storage write. Existing malformed reports
    # are not overwritten, including on an otherwise matching fixture origin.
    a=s.index("if(!marker){localStorage.setItem")
    b=s.index("report=report||",a)
    s=s[:a]+"""const RKEY='m14-qa-report';
let report;
const storedReport=localStorage.getItem(RKEY);
if(storedReport!==null){
 try{report=JSON.parse(storedReport)}catch{throw Error('Malformed foreign QA report; refusing to overwrite')}
 if(!report||report.fixtureSession!==cfg.token||report.build!==cfg.variant||report.manifest!==cfg.manifest)throw Error('Foreign QA report; refusing to mix');
}
if(!marker){localStorage.setItem(KEY,cfg.token);localStorage.setItem(DATA,JSON.stringify(cfg.fixture));}
for(const [k,v] of [['world-theme','dark'],['world-ask-skip','1'],['world-install-hint','1']])localStorage.setItem(k,v);
"""+s[b:]
    s=old.improve(s).replace('report.evidenceSchema=2','report.evidenceSchema=3',1)
    observer=(HERE/'guide_observer.js').read_text()
    s=once(s,'const pixels=__M14_PIXELS__;',"""const pixels=__M14_PIXELS__;
const captureGuide=()=>{const v=("""+observer+""")();(report.guides??=[]).push(v);save();return v};
const recordTextures=()=>{if(!ready())throw Error('Globe not ready');const v={snapshot:snapshot(),pixels:pixels()};(report.textures??=[]).push(v);save();return v};
const recordScenario=(id,note)=>{if(!cfg.scenes.includes(id)||typeof note!=='string'||!note.trim())throw Error('Choose a listed scenario and describe actual observation');const v={id,note,t:performance.now(),snapshot:snapshot(),guide:("""+observer+""")()};report.manual.push(v);save();return v};
""")
    s=once(s,"add('Record observed scenario',()=>{let note=prompt('Scenario and actual observation; no automatic pass','');if(note)report.manual.push({note,t:performance.now(),snapshot:snapshot()});save()});",
      """add('Capture guide CSS',captureGuide);add('Read texture samples',recordTextures);
 add('Record observed scenario',()=>{let id=prompt('Scenario ID: '+cfg.scenes.join(', '),'');if(id==null)return;let note=prompt('Actual observation; not automatic pass','');if(note)recordScenario(id,note)});""")
    s=once(s,"'Travel-Lights-M14-iPhone-QA.json'","'Travel-Lights-M15-'+cfg.variant+'-iPhone-QA.json'")
    s=once(s,'window.__m14Phone={report:()=>JSON.parse(JSON.stringify(report)),motion,restore,snapshot};','window.__m14Phone={report:()=>JSON.parse(JSON.stringify(report)),motion,restore,snapshot,captureGuide,recordTextures,recordScenario};')
    s=once(s,'__M14_CONFIG__',json.dumps(cfg,ensure_ascii=True).replace('</','<\\/'))
    s=once(s,'__M14_PIXELS__',PIXELS)
    subprocess.run(['node','--check','-'],input=s.encode(),check=True,capture_output=True)
    return s
def build(source,dest,endpoint,variant):
    integrity=prepare(source,dest);changes=derive_candidate(dest,HERE.parents[1],variant)
    fixture=json.loads((dest/'tests/fixtures/trips_main.json').read_text())['data']
    cfg={'origin':endpoint,'token':secrets.token_hex(16),'fixture':fixture,'manifest':integrity['manifestSHA256'],'variant':variant,'changes':changes,'scenes':SCENES}
    js=probe(cfg);p=dest/'index.html';x=p.read_text();p.write_text(old.once(x,'<head>','<head>\n<script>'+js+'</script>\n'))
    for p in dest.glob('*.webmanifest'):
      d=json.loads(p.read_text());d['name']='Travel Lights QA '+variant;d['short_name']='TL QA '+variant;d['start_url']='./'+Q;p.write_text(json.dumps(d,ensure_ascii=False))
    h={str(p.relative_to(dest)):sha(p.read_bytes()) for p in dest.rglob('*') if p.is_file()}
    flags={'img/flags-svg/4x3/'+f for f in repair.FLAG_SHA};allowed={'index.html'}|{x for x in MANIFEST if x.endswith('.webmanifest')}
    allowed|=({FNS[variant][0]} if variant!='control' else set())
    assert set(h)==set(MANIFEST)|flags
    assert {rel for rel in MANIFEST if h[rel]!=MANIFEST[rel]}==allowed
    for f,d in repair.FLAG_SHA.items():assert repair.git_blob((dest/('img/flags-svg/4x3/'+f)).read_bytes())==d
    return {'variant':variant,'origin':endpoint,'session':cfg['token'],'manifestSHA256':cfg['manifest'],'verifiedOriginalFiles':len(MANIFEST),'changedOriginalFiles':sorted(allowed),'changedDerivedFiles':changes,'files':h}
def pair(source,dest,control,variant_origin,variant,extra=()):
    if variant not in FNS:raise ValueError('Independent sealed candidate only')
    a,b=origin(control,extra),origin(variant_origin,extra)
    if a==b:raise ValueError('Distinct QA origins are mandatory')
    dest.mkdir(parents=True,exist_ok=False)
    builds=[build(source,dest/'control',a,'control'),build(source,dest/'candidate',b,variant)]
    x,y=[z['files'] for z in builds]
    expected={'index.html',FNS[variant][0]}|{rel for rel in x if rel.endswith('.webmanifest')}
    assert set(x)==set(y) and {rel for rel in x if x[rel]!=y[rel]}==expected
    result={'status':'phone-fixtures-built-not-tested','builds':builds,'sceneIds':SCENES,'activationAuthorized':False,'publicationAuthorized':False}
    (dest/'PHONE-FIXTURES.json').write_text(json.dumps(result,indent=2)+'\n')
    return result
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',required=True,type=Path);p.add_argument('--output',required=True,type=Path);p.add_argument('--variant',required=True,choices=sorted(FNS));p.add_argument('--control-origin',required=True);p.add_argument('--candidate-origin',required=True);p.add_argument('--authorized-private-host',action='append',default=[]);a=p.parse_args()
    pair(a.source,a.output,a.control_origin,a.candidate_origin,a.variant,a.authorized_private_host)
    print('Isolated fixtures only. Serve on separately authorized trusted private HTTPS; no server or certificate changed.')
