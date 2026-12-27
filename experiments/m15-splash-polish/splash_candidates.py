#!/usr/bin/env python3
"""Independent visual-only variants of the pinned M12k splash. No activation.
No JS, timing duration/delay, surfaces, compositor layer count or CSS keyframes
changed. Launch assets are a separate optional PWA candidate."""
import argparse,difflib,hashlib,io,json,re,subprocess,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m15-preparation'))
from candidate_catalog import MANIFEST,verify,sha
REL='css/rim395.css'
# Each variant uses the existing 4 rules and 1 already-present radial veil.
# Only fixed colors, stop values and monotone cubic Bezier curves change.
REPLACEMENTS={
 'silk':[
 ('cubic-bezier(.36,.02,.4,1)','cubic-bezier(.28,.04,.42,1)'),
 ('#040508 18%,rgba(4,5,8,.95) 57%,rgba(4,5,8,.62) 97%,transparent 141%','#040508 18%,rgba(4,5,8,.87) 55%,rgba(4,5,8,.45) 96%,transparent 141%'),
 ('cubic-bezier(.38,0,.36,1)','cubic-bezier(.30,.02,.41,1)'),
 ('900ms 1300ms ease-in-out','900ms 1300ms cubic-bezier(.30,.04,.40,1)'),
 ('cubic-bezier(.42,0,.35,1)','cubic-bezier(.30,.02,.32,1)'),
 ('cubic-bezier(.26,.01,.3,1)','cubic-bezier(.30,.02,.36,1)')],
 'horizon':[
 ('cubic-bezier(.36,.02,.4,1)','cubic-bezier(.43,.02,.30,1)'),
 ('#040508 18%,rgba(4,5,8,.95) 57%,rgba(4,5,8,.62) 97%,transparent 141%','#040508 23%,rgba(4,5,8,.97) 60%,rgba(4,5,8,.70) 99%,transparent 141%'),
 ('cubic-bezier(.38,0,.36,1)','cubic-bezier(.38,.02,.29,1)'),
 ('900ms 1300ms ease-in-out','900ms 1300ms cubic-bezier(.23,.04,.31,1)'),
 ('cubic-bezier(.42,0,.35,1)','cubic-bezier(.36,.02,.35,1)'),
 ('cubic-bezier(.26,.01,.3,1)','cubic-bezier(.24,.02,.32,1)')]
}
def transform(original,variant):
    if sha(original)!=MANIFEST[REL]:raise ValueError('rim395.css baseline drift')
    s=original.decode()
    if variant=='control':return original
    for a,b in REPLACEMENTS[variant]:
        if s.count(a)!=1:raise ValueError('CSS anchor drift '+a)
        s=s.replace(a,b,1)
    return s.encode()
def wordmark(index):
    m=re.search(r'<div id="splash"><div class="wm">(<svg.*?</svg>)',index)
    if not m or '<path fill="currentColor"' not in m[1]:raise ValueError('Approved logo contour not found')
    return m[1]
def launch_asset(svg,w,h):
    from PIL import Image
    # This renders the USER'S exact approved SVG outline, not a new logo.
    # Preserve the 88vw CSS sizing, color, black first frame and viewBox.
    # At DPR3, native launch geometry is still a hypothesis until physical PWA QA.
    iw=w*.88;ih=iw*56/281.5
    contents=svg.replace('<svg ',f'<svg xmlns="http://www.w3.org/2000/svg" x="{(w-iw)/2}" y="{(h-ih)/2}" ',1).replace('width="281.5"',f'width="{iw}"',1).replace('height="56"',f'height="{ih}"',1).replace('fill="currentColor"','fill="#f2f4f8"')
    doc=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><rect width="{w}" height="{h}" fill="#040508"/>{contents.replace(" xmlns=\"http://www.w3.org/2000/svg\"","",1)}</svg>'
    with tempfile.TemporaryDirectory() as d:
      p=Path(d)/'logo.svg';q=Path(d)/'out.png';p.write_text(doc)
      subprocess.run(['inkscape',str(p),'--export-filename='+str(q)],check=True,capture_output=True,timeout=40)
      im=Image.open(q).convert('RGB');assert im.size==(w,h)
      # Lossless PNG color palette if <=256 exact RGB colors; never quantize.
      colors=im.getcolors(maxcolors=256)
      if colors is not None:
        palette=im.convert('P',palette=Image.Palette.ADAPTIVE,colors=len(colors))
        if palette.convert('RGB').tobytes()==im.tobytes():im=palette
      out=io.BytesIO();im.save(out,format='PNG',optimize=True);return out.getvalue()
def build(source,out):
    verify(source);out.mkdir(parents=True,exist_ok=False)
    before=(source/REL).read_bytes();records=[]
    # Patches are stored separately and verified both ways in a temp dir.
    for variant in REPLACEMENTS:
      after=transform(before,variant)
      delta=''.join(difflib.unified_diff(before.decode().splitlines(True),after.decode().splitlines(True),fromfile='a/'+REL,tofile='b/'+REL)).encode()
      with tempfile.TemporaryDirectory() as d:
        path=Path(d)/REL;path.parent.mkdir();path.write_bytes(before)
        def apply(*args):subprocess.run(['git','apply',*args,'-'],input=delta,cwd=d,check=True,capture_output=True)
        apply('--check');apply();assert path.read_bytes()==after
        apply('--reverse','--check');apply('--reverse');assert path.read_bytes()==before
      (out/(variant+'.patch')).write_bytes(delta)
      (out/(variant+'.css')).write_bytes(after)
      records.append({'variant':variant,'scope':[REL],'before':sha(before),'after':sha(after),'patch':sha(delta),'reversibleExact':True})
    html=(source/'index.html').read_text();svg=wordmark(html)
    launchs=re.findall(r'<link rel="apple-touch-startup-image" href="(icons/launch-\d+x\d+\.png)"',html)
    assert len(launchs)==len(set(launchs))==12
    assets=out/'pwa-alignment';assets.mkdir();status=[]
    for rel in launchs:
      w,h=map(int,re.search(r'(\d+)x(\d+)\.png',rel).groups())
      old=(source/rel).read_bytes();new=launch_asset(svg,w,h)
      if len(new)>len(old):raise ValueError(f'Native launch image bytes increased: {rel}: {len(old)}->{len(new)}')
      dest=assets/Path(rel).name;dest.write_bytes(new)
      status.append({'path':rel,'width':w,'height':h,'beforeSHA256':sha(old),'afterSHA256':sha(new),'beforeBytes':len(old),'afterBytes':len(new)})
    result={'status':'software-visual-candidates-not-accepted','baselineFiles':len(MANIFEST),'variants':records,'separatePwaAssetCandidate':status,'sourceLogoSHA256':sha(svg.encode()),'activationAuthorized':False,'publicationAuthorized':False}
    (out/'CANDIDATES.json').write_text(json.dumps(result,indent=2)+'\n');return result
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',required=True,type=Path);p.add_argument('--output',required=True,type=Path);a=p.parse_args()
    print(json.dumps(build(a.source.resolve(),a.output.resolve()),indent=2))
