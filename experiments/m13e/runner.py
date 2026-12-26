#!/usr/bin/env python3
"""Travel Lights M13b: controlled visual/startup/FPS/WebGL/memory A/B on the exact M12k Mac kit.
Validates all 248 preview files, makes a temporary copy, and compares the
M12k reference vs M13 visual candidate with identical M12k buffer/wake.
Never writes to the original preview, user browser profile, Main or a repo.
All timed tests use a local server with synthetic fixture data. Physical iPhone
and screen presentation are not measured. No additional browser download.
"""
import argparse,asyncio,functools,http.server,json,os,platform,statistics,threading,time
import base64,zlib,hashlib,shutil,tempfile,zipfile,sys,subprocess
from pathlib import Path
from urllib.parse import urlparse
# Frozen manifest from the exact distributed M12k QA preview. No third-party data.
MANIFEST=json.loads(zlib.decompress(base64.b64decode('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')))
"""Six independently opt-in M13 candidates; no extra hot-path raster passes."""
def replace(s,a,b,n=1):
    assert s.count(a)==n,(a[:120],s.count(a),n)
    return s.replace(a,b)
def globe(s):
    s=replace(s,'let m10HaloStops=null;',"""let m10HaloStops=null;
const M13_GLOBE_Q=typeof location!=='undefined'?new URLSearchParams(location.search):null;
const m13Flag=k=>M13_GLOBE_Q?.get(k)==='1'||M13_GLOBE_Q?.get('m13visual')==='1';
const M13_GLOBE=m13Flag('m13globe'), M13_MODES=m13Flag('m13modes'), M13_ROUTES=m13Flag('m13routes');
// Only existing skin tokens; cache seven final CSS colors per skin, not per frame.
const m13HaloCache=new Map();
function m13HaloColors(hc){
  let row=m13HaloCache.get(hc);if(row)return row;
  const skin=hc==='#8C93A2'&&M13_MODES;
  row=[0,.08,.2,.4,.65,.82,1].map(t=>[t,rgba(mix(hc,'#D6E4FF',(skin?.16:.23)*Math.exp(-12*t)),.46*(.79*Math.exp(-8.6*t)+.21*Math.exp(-2.15*t))*(1-t*t))]);
  m13HaloCache.set(hc,row);return row;
}""")
    s=replace(s,"for(const [t,al,tint] of m10HaloStops)g.addColorStop(t,rgba(mix(HC,'#D6E4FF',tint),al));","if(M13_GLOBE)for(const [t,col] of m13HaloColors(HC))g.addColorStop(t,col);\n      else for(const [t,al,tint] of m10HaloStops)g.addColorStop(t,rgba(mix(HC,'#D6E4FF',tint),al));")
    s=replace(s,"const sk = PSL ? (onLight ? '#EAF1FA' : 'rgba(4,5,8,0.7)') : G.labelHalo;","const sk = PSL ? (onLight ? '#EAF1FA' : M13_ROUTES ? 'rgba(4,5,8,0.82)' : 'rgba(4,5,8,0.7)') : G.labelHalo;")
    return s
def sky(s):
    s=replace(s,' let dWidths=null;',""" let dWidths=null;
 const m13q=new URLSearchParams(location.search),m13All=m13q.get('m13visual')==='1';
 const m13Sky=m13All||m13q.get('m13sky')==='1',m13Comets=m13All||m13q.get('m13comets')==='1';
 // Immutable curve, same five stops and same 17 ribbon samples.
 const m13CometStops=[[0,.84],[.16,.54],[.42,.25],[.72,.035],[1,0]];""")
    s=replace(s,'d?.14+.37*p*p:.16+.41*p*p','d?(m13Sky?.12+.43*p*p:.14+.37*p*p):.16+.41*p*p')
    s=replace(s,'.61*Math.pow(1-j/16,1.48)','.61*Math.pow(1-j/16,m13Comets?1.31:1.48)')
    s=replace(s,'d?[[0,.84],[.16,.49],[.42,.22],[.72,.045],[1,0]]:','d?(m13Comets?m13CometStops:[[0,.84],[.16,.49],[.42,.22],[.72,.045],[1,0]]):')
    return s
def app(s):
    where='function strokeArc(ctx, xy, color, alpha, { endDot = false, dash = false, w = 2 } = {}) {'
    s=replace(s,where,"""// M13: independent route and map-mode candidates; no change to style widths or geometry.
const m13RouteQ=new URLSearchParams(location.search),m13RouteAll=m13RouteQ.get('m13visual')==='1';
const M13_ROUTE=m13RouteAll||m13RouteQ.get('m13routes')==='1',M13_MAP=m13RouteAll||m13RouteQ.get('m13modes')==='1';
"""+where)
    # Map seam and non-seam use the same mid-stop when the map flag is enabled.
    s=replace(s,'[0.6, [205, 185, 255, 0.45]]','[0.6, [205, 185, 255, M13_MAP ? 0.52 : 0.45]]')
    s=replace(s,"lg.addColorStop(0.6, 'rgba(205,185,255,0.45)')","lg.addColorStop(0.6, (globe.mapMode ? M13_MAP : M13_ROUTE) ? 'rgba(205,185,255,0.52)' : 'rgba(205,185,255,0.45)')")
    return s
def still(s):
    return replace(s,"document.documentElement.classList.add('still388');","if(q.get('m13visual')==='1'||q.get('m13splash')==='1')document.documentElement.classList.add('m13-splash');\n  document.documentElement.classList.add('still388');")
def css(s):
    return s+"""
/* M13: existing opacity animations only; identical duration, delay and layers. */
html.still388.m13-splash #splash::before {animation-timing-function:cubic-bezier(.36,0,.24,1)}
html.still388.m13-splash #splash .wm,html.still388.m13-splash body .lights {animation-timing-function:cubic-bezier(.4,0,.2,1)}
"""
FILES={'js/globe.js':globe,'js/sky401.js':sky,'js/app.js':app,'js/still396.js':still,'css/still388.css':css}

FILES_M13=FILES
"""M13b: remove duplicate startup work and per-comet frame strings; identical M13 visual values.
Applies only to M13-derived source. No changes to textures/shaders/splash or readiness.
"""
def once(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b)
def globe(s):
    s=once(s,"const M6_VISUAL_DEFAULT=typeof location!=='undefined'?new URLSearchParams(location.search).get('m6visual'):null;\nconst M10_VISUAL_DEFAULT=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m10visual')==='1';","const M13_GLOBE_Q=typeof location!=='undefined'?new URLSearchParams(location.search):null;\nconst M6_VISUAL_DEFAULT=M13_GLOBE_Q?.get('m6visual')??null;\nconst M10_VISUAL_DEFAULT=M13_GLOBE_Q?.get('m10visual')==='1';")
    s=once(s,"let m10HaloStops=null;\nconst M13_GLOBE_Q=typeof location!=='undefined'?new URLSearchParams(location.search):null;","let m10HaloStops=null;")
    s=once(s,"const m13Flag=k=>M13_GLOBE_Q?.get(k)==='1'||M13_GLOBE_Q?.get('m13visual')==='1';","const M13_GLOBE_ALL=M13_GLOBE_Q?.get('m13visual')==='1';\nconst m13Flag=k=>M13_GLOBE_ALL||M13_GLOBE_Q?.get(k)==='1';")
    s=once(s,"const m13HaloCache=new Map();\nfunction m13HaloColors(hc){\n  let row=m13HaloCache.get(hc);if(row)return row;","let m13HaloCache;\nfunction m13HaloColors(hc){\n  m13HaloCache??=new Map();\n  let row=m13HaloCache.get(hc);if(row)return row;")
    s=once(s,"const M8_PERF_DEFAULT=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m8perf')==='1';","const M8_PERF_DEFAULT=M13_GLOBE_Q?.get('m8perf')==='1';")
    s=once(s,"      m10HaloStops??=[0,.08,.2,.4,.65,.82,1].map(t=>[t,.46*(.76*Math.exp(-8.1*t)+.24*Math.exp(-2.4*t))*(1-t*t),.21*Math.exp(-12*t)]);\n      if(M13_GLOBE)for(const [t,col] of m13HaloColors(HC))g.addColorStop(t,col);\n      else for(const [t,al,tint] of m10HaloStops)g.addColorStop(t,rgba(mix(HC,'#D6E4FF',tint),al));","      if(M13_GLOBE)for(const [t,col] of m13HaloColors(HC))g.addColorStop(t,col);\n      else {\n        m10HaloStops??=[0,.08,.2,.4,.65,.82,1].map(t=>[t,.46*(.76*Math.exp(-8.1*t)+.24*Math.exp(-2.4*t))*(1-t*t),.21*Math.exp(-12*t)]);\n        for(const [t,al,tint] of m10HaloStops)g.addColorStop(t,rgba(mix(HC,'#D6E4FF',tint),al));\n      }")
    return s
def sky(s):
    s=once(s,"const defaultSkyB=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m4sky')==='B';\n const m6Default=typeof location!=='undefined'?new URLSearchParams(location.search).get('m6visual'):null;\n const m10Default=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m10visual')==='1';","const skyQ=typeof location!=='undefined'?new URLSearchParams(location.search):null;\n const defaultSkyB=skyQ?.get('m4sky')==='B';\n const m6Default=skyQ?.get('m6visual')??null;\n const m10Default=skyQ?.get('m10visual')==='1';")
    s=once(s,"const m13q=new URLSearchParams(location.search),m13All=m13q.get('m13visual')==='1';\n const m13Sky=m13All||m13q.get('m13sky')==='1',m13Comets=m13All||m13q.get('m13comets')==='1';\n // Immutable curve, same five stops and same 17 ribbon samples.\n const m13CometStops=[[0,.84],[.16,.54],[.42,.25],[.72,.035],[1,0]];","const m13All=skyQ?.get('m13visual')==='1';\n const m13Sky=m13All||skyQ?.get('m13sky')==='1',m13Comets=m13All||skyQ?.get('m13comets')==='1';")
    for flag in ['m11sky','m12fsky','m12gsky','m12jcomet']:
        s=once(s,"new URLSearchParams(location.search).get('"+flag+"')","skyQ?.get('"+flag+"')")
    s=once(s,"   const start=performance.now();\n   const head=m12fSky?","   // Exact existing strings, once per actual comet; no gradient allocations at boot.\n   const m13Trail=d&&m13Comets?[[0,.84],[.16,.54],[.42,.25],[.72,.035],[1,0]].map(([t,o])=>[t,'rgba('+color+','+o+')']):null;\n   const m13Glow=m13Trail?['rgba('+color+',0.6)','rgba('+color+',0)']:null;\n   const start=performance.now();\n   const head=m12fSky?")
    s=once(s,"glow.addColorStop(0,'rgba('+color+','+(d?.60:.68)+')');glow.addColorStop(1,'rgba('+color+',0)');","glow.addColorStop(0,m13Glow?m13Glow[0]:'rgba('+color+','+(d?.60:.68)+')');glow.addColorStop(1,m13Glow?m13Glow[1]:'rgba('+color+',0)');")
    s=once(s,"for(const [t,o] of (d?(m13Comets?m13CometStops:[[0,.84],[.16,.49],[.42,.22],[.72,.045],[1,0]]):m6C()?[[0,.78],[.16,.52],[.42,.26],[.72,.055],[1,0]]:[[0,.83],[.27,.45],[.72,.1],[1,0]]))grad.addColorStop(t,'rgba('+color+','+o+')');","if(m13Trail)for(const [t,col] of m13Trail)grad.addColorStop(t,col);\n       else for(const [t,o] of (d?[[0,.84],[.16,.49],[.42,.22],[.72,.045],[1,0]]:m6C()?[[0,.78],[.16,.52],[.42,.26],[.72,.055],[1,0]]:[[0,.83],[.27,.45],[.72,.1],[1,0]]))grad.addColorStop(t,'rgba('+color+','+o+')');")
    return s
def app(s):
    return once(s,"const m13RouteQ=new URLSearchParams(location.search),m13RouteAll=m13RouteQ.get('m13visual')==='1';","const m13RouteQ=ARTQ,m13RouteAll=m13RouteQ.get('m13visual')==='1';")
FILES={'js/globe.js':globe,'js/sky401.js':sky,'js/app.js':app}

FILES_M13B=FILES
"""M13c isolated candidate; no changes to shader/texture bytes, CSS or timing.
Apply after M13b transforms (exact anchors). No new textures, workers or caches.
"""
def once(s,a,b):
    if s.count(a)!=1: raise ValueError(f'anchor {a[:100]!r}: {s.count(a)}')
    return s.replace(a,b)

def index(s):
    # Explicit module graph hint before parser-blocking early worker script.
    s=once(s,'<link rel="preload" href="img/fv4/base.webp" as="fetch" crossorigin>',
             '<link rel="preload" href="img/fv4/base.webp" as="fetch" crossorigin fetchpriority="high">')
    return once(s,'<script src="js/fields-early-m3.js"></script>',
                '<link rel="modulepreload" href="js/fields.js">\n<script src="js/fields-early-m3.js"></script>')

def early(s):
    # Cold native path only. Blob snapshots the verified ranges of the original
    # (potentially partially filled) pack. Never snapshot the unfinished half.
    s=once(s,"const parts=[{buf:buf.slice(e[0],e[0]+e[1]),w:2048,h:2048},{buf:buf.slice(e[2],e[2]+e[3]),w:2048,h:2048}];",
      """const blobRoute=m12g&&coldNative&&!stream&&typeof Blob==='function';
    const part=k=>blobRoute?{blob:new Blob([new Uint8Array(buf,e[k],e[k+1])],{type:'image/webp'}),w:2048,h:2048}:{buf:buf.slice(e[k],e[k]+e[k+1]),w:2048,h:2048};
    const parts=[part(0),part(2)];""")
    s=once(s,"parts.map(p=>p.buf));mark('post-'+i);",
             "parts.filter(p=>p.buf instanceof ArrayBuffer).map(p=>p.buf));if(blobRoute)mark('m13c-base-blob-'+i);mark('post-'+i);")
    # Keep packed relief below high-priority base, but don't leave it at low
    # priority behind noncritical requests on fresh native documents.
    return once(s,"const raw=fetch('img/hl6-2048-packed-experiment.webp',{priority:'low'})",
                 "const raw=fetch('img/hl6-2048-packed-experiment.webp',{priority:coldNative?'auto':'low'})")

def fields(s):
    s=once(s,'const current=()=>this.initEpoch===epoch&&this.ok&&!this.m12hLost;',
             'const current=()=>this.initEpoch===epoch&&this.ok&&!this.m12hLost&&!gl.isContextLost();')
    s=once(s,"return (bytes||this.bin(fn)).then(buf => this.bitmaps(() => [{ buf: buf.slice(e[0], e[0] + e[1]), w: 2048, h: 2048 }, { buf: buf.slice(e[2], e[2] + e[3]), w: 2048, h: 2048 }],strip));",
      """return (bytes||this.bin(fn)).then(buf => this.bitmaps(() => {
      const blobRoute=fn==='base'&&typeof Blob==='function'&&e.length===4&&e.every(Number.isSafeInteger)&&
        [0,2].every(k=>e[k]>=0&&e[k+1]>0&&e[k]+e[k+1]<=buf.byteLength);
      const part=k=>blobRoute?{blob:new Blob([new Uint8Array(buf,e[k],e[k+1])],{type:'image/webp'}),w:2048,h:2048}:{buf:buf.slice(e[k],e[k]+e[k+1]),w:2048,h:2048};
      return [part(0),part(2)];
    },strip));""")
    s=once(s,"parts.length===1&&parts[0].blob instanceof Blob?[]:parts.map(p=>p.buf)",
             "parts.filter(p=>p.buf instanceof ArrayBuffer).map(p=>p.buf)")
    # A worker that reported an error is not usable. Terminate it and only try
    # a new Worker on a later context generation; same-generation fallback stays.
    s=once(s,"this.wk=null;for(const q of jobs.values())q.rej(Error('worker'));jobs.clear();};",
             "this.wk=null;for(const q of jobs.values())q.rej(Error('worker'));jobs.clear();try{w.terminate();}catch{};};")
    s=once(s,"this.lutKey = ''; this.lutPrev = null; this._st = null; this.baseGen = [0, 0]; this.obGen = 0; this.shown = false; this.gen++;",
             "this.lutKey = ''; this.lutPrev = null; this._st = null; this.baseGen = [0, 0]; this.obGen = 0; this.shown = false; this.gen++;\n    if(this.m12gRecovery&&this.wk===null)this.wk=undefined;")
    # No extra GL check on ordinary steady frames with no upload work.
    s=once(s,"if (!this.jobs.length) return;\n    // v298",
             "if (!this.jobs.length) return;\n    if(this.m12hLifecycle&&(!this.ok||this.m12hLost||this.gl.isContextLost()))return;\n    // v298")
    s=once(s,"this.strip(j);\n      if(q)",
             "this.strip(j);\n      // A context can be lost synchronously inside a transfer. Never publish\n      // a completion for that generation; the loss event closes remaining parts.\n      if(this.m12hLifecycle&&this.gl.isContextLost())return;\n      if(q)")
    # Use existing context-local uniform cache for remaining non-camera uniforms.
    # No changes to shader source, values, update ordering or program.
    for name,args,n in [('uLt','this.lightsOn ? 1 : 0',1),('uLtP','this.ltP[0], this.ltP[1], this.ltP[2], this.ltP[3]',4),('uBk','sm(1.35, 2.6, g.k)',1),('uBx','bMix.bx',1),('uCo','0.5 + 0.5 * sm(1.4, 3, g.k)',1)]:
        call=f'gl.uniform{n}f(u.{name}, {args})'
        s=once(s,call,f'(this.m12fUniforms?this.m12fSetUniform(u.{name},{n}, {args}):{call})')
    return s
FILES={'index.html':index,'js/fields-early-m3.js':early,'js/fields.js':fields}

FILES_M13C=FILES


def fields_guard(s):
    s=once(s,'const current=()=>this.initEpoch===epoch&&this.ok&&!this.m12hLost;',
             'const current=()=>this.initEpoch===epoch&&this.ok&&!this.m12hLost&&!gl.isContextLost();')
    s=once(s,"this.wk=null;for(const q of jobs.values())q.rej(Error('worker'));jobs.clear();};",
             "this.wk=null;for(const q of jobs.values())q.rej(Error('worker'));jobs.clear();try{w.terminate();}catch{};};")
    s=once(s,"this.lutKey = ''; this.lutPrev = null; this._st = null; this.baseGen = [0, 0]; this.obGen = 0; this.shown = false; this.gen++;",
             "this.lutKey = ''; this.lutPrev = null; this._st = null; this.baseGen = [0, 0]; this.obGen = 0; this.shown = false; this.gen++;\n    if(this.m12gRecovery&&this.wk===null)this.wk=undefined;")
    s=once(s,"if (!this.jobs.length) return;\n    // v298",
             "if (!this.jobs.length) return;\n    if(this.m12hLifecycle&&(!this.ok||this.m12hLost||this.gl.isContextLost()))return;\n    // v298")
    s=once(s,"this.strip(j);\n      if(q)",
             "this.strip(j);\n      // A context can be lost synchronously inside a transfer. Never publish\n      // a completion for that generation; the loss event closes remaining parts.\n      if(this.m12hLifecycle&&this.gl.isContextLost())return;\n      if(q)")
    return s

FILES_M13C_GUARD={"js/fields.js":fields_guard}

def prepare(source, dest, candidate):
    source=source.resolve()
    if not source.is_dir():raise SystemExit('M12k preview not found: '+str(source))
    for rel,expected in MANIFEST.items():
        p=source/rel
        if p.is_symlink() or not p.is_file():raise SystemExit('Missing or symlinked pinned file: '+rel)
        content=p.read_bytes()
        if hashlib.sha256(content).hexdigest()!=expected:raise SystemExit('M12k integrity mismatch: '+rel)
        out=dest/rel;out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(content)
    if candidate:
        if candidate!='m13e':raise ValueError('M13e only; M13b/M13c must not be activated')
        from handoff_patch import PATCH
        for rel,fn in PATCH.items():
            p=dest/rel;p.write_text(fn(p.read_text()))
        for rel in ['js/app.js','sw.js']:
            p=dest/rel;t=p.read_text();assert '403-visual-m12k-preview' in t;p.write_text(t.replace('403-visual-m12k-preview','403-visual-m13e-preview'))
    changed=[rel for rel,sha in MANIFEST.items() if hashlib.sha256((dest/rel).read_bytes()).hexdigest()!=sha]
    assert set(changed)==({'js/app.js','js/still396.js','css/still388.css','sw.js'} if candidate else set()),changed
    return {'verifiedOriginalFiles':len(MANIFEST),'changedDerivedFiles':changed,'manifestSHA256':hashlib.sha256(json.dumps(MANIFEST,sort_keys=True,separators=(',',':')).encode()).hexdigest()}
ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument('--source',type=Path,default=Path(__file__).resolve().parent/'preview')
ap.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' if platform.system()=='Darwin' else None)
ap.add_argument('--software',action='store_true');ap.add_argument('--headless',action='store_true');ap.add_argument('--small',action='store_true')
ap.add_argument('--pairs',type=int,default=3);ap.add_argument('--motion-ms',type=int,default=5000);ap.add_argument('--skip-motion',action='store_true');ap.add_argument('--poses',action='store_true')
ap.add_argument('--restore-cycles',type=int,default=3);ap.add_argument('--restore-timeout',type=int,default=40);ap.add_argument('--legacy',action='store_true',help='separate historical no-wake control, not a promotion candidate')
ap.add_argument('--check-only',action='store_true');ap.add_argument('--out',type=Path)
ap.add_argument('--candidate',choices=['m13e'],default='m13e');ap.add_argument('--dpr',type=int,choices=[1,2,3],default=None);ap.add_argument('--cold-only',action='store_true');ap.add_argument('--reverse',action='store_true',help='Start candidate first rather than reference first');ap.add_argument('--no-splash',action='store_true',help='Keep exact M12k splash easing, enable five other M13 flags');ap.add_argument('--runtime-only',action='store_true',help='Cold + FPS/restore without SW registration');ap.add_argument('--visual-flags',help='Comma-separated candidate features: globe,sky,comets,splash,routes,modes')
ap.add_argument("--same-visual",action="store_true",help="M13b visual reference instead of selected M12k");
args=ap.parse_args();assert 1<=args.pairs<=8 and 1800<=args.motion_ms<=10000 and 0<=args.restore_cycles<=8 and 10<=args.restore_timeout<=120
args.cache=not (args.cold_only or args.runtime_only);args.relief_wake=True;args.legacy=False
args.dpr=args.dpr or (1 if args.software or args.small else 3)
args.enabled_flags=tuple(dict.fromkeys(args.visual_flags.split(','))) if args.visual_flags else None
if args.enabled_flags and (args.no_splash or args.candidate=='m12k' or any(k not in ('globe','sky','comets','splash','routes','modes') for k in args.enabled_flags)):raise SystemExit('Invalid or incompatible visual flags')
if args.same_visual or args.no_splash or args.enabled_flags:raise SystemExit('M13e: M12k only, no visual candidate flags')
args.candidate_query='&m13e=1'
if args.out is None:args.out=Path(__file__).resolve().parent/('M13e-QA-'+time.strftime('%Y%m%d-%H%M%S'))/'report.json'
args.out=args.out.resolve();args.out.parent.mkdir(parents=True,exist_ok=True)
if args.out.exists() or args.out.with_name('summary.json').exists():raise SystemExit('Refusing to overwrite existing report directory: '+str(args.out.parent))
work=tempfile.TemporaryDirectory(prefix='travel-lights-m13e-');P=Path(work.name)/'reference';C=Path(work.name)/'candidate'
try:integrity={'reference':prepare(args.source,P,'m13b' if args.same_visual else None),'candidate':prepare(args.source,C,None if args.candidate=='m12k' else args.candidate)}
except BaseException:work.cleanup();raise
print('Verified and copied',integrity['reference']['verifiedOriginalFiles'],'original files; candidate changed only',integrity['candidate']['changedDerivedFiles'],flush=True)
if args.check_only:work.cleanup();sys.exit(0)
from playwright.async_api import async_playwright
CRITICAL={'/img/fv4/base.webp','/img/fv4/blocks.json','/img/fields_ids.json','/img/hl6-2048-packed-experiment.webp'}
requests=[]
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  path=urlparse(self.path).path
  if path in CRITICAL:requests.append(path)
  return super().do_GET()
servers={};bases={}
for variant,folder in [('m12k',P),('m13c',C)]:
 srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(folder)));threading.Thread(target=srv.serve_forever,daemon=True).start();servers[variant]=srv;bases[variant]=f'http://127.0.0.1:{srv.server_port}/'
Q='?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader=0&m11stream=1&m11adaptive=1&m11pump=1&m11sky=1&m10visual=1&m12relief=1&m12frame=1&m12coldnative=1&m12prewarm=1&m12funiform=1&m12frecovery=1&m12fsky=1&m12grecovery=1&m12gstream=1&m12gsky=1&m12hprofile=1&m12hretain=1&m12hlifecycle=1&m12jprofile=1&m12jverify=1&m12ktrace=1'
DATA=json.loads((P/'tests/fixtures/trips_main.json').read_text())['data']
INIT='''(()=>{try{if(!localStorage.getItem('moy-globus-data-v1'))localStorage.setItem('moy-globus-data-v1',%s);for(const [k,v] of [['world-theme','dark'],['world-ask-skip','1'],['world-install-hint','1']])localStorage.setItem(k,v);}catch{};
window.__m12kRAF=[];const cb=t=>{if(window.__m12kRAF.length<150000)window.__m12kRAF.push(t);requestAnimationFrame(cb)};requestAnimationFrame(cb);
window.__m13eVisible=null;
const track=()=>{const body=document.body;if(!body)return;let observed=false;
 const check=()=>{if(observed||document.getElementById('splash'))return;observed=true;observer.disconnect();
  requestAnimationFrame(t1=>requestAnimationFrame(t2=>{
   const g=window._dbg?.globe,f=window._fields,c=document.getElementById('globe'),fc=document.getElementById('fields');
   const surface=fc&&getComputedStyle(fc),over=c&&getComputedStyle(c),hit=g&&document.elementFromPoint(g.cx,g.cy);
   window.__m13eVisible={firstFrameOpportunityMs:t1,secondFrameOpportunityMs:t2,splashAbsent:!document.getElementById('splash'),introCleared:!body.classList.contains('intro'),buffer:f?[f.c.width,f.c.height]:null,step:f?.step,fieldVisible:!!surface&&surface.visibility==='visible'&&Number(surface.opacity)>0,globeVisible:!!over&&over.visibility==='visible'&&Number(over.opacity)>0,globeInteractive:!!over&&over.pointerEvents!=='none',hit:hit?.id||null,epoch:f?.initEpoch,full:!!(f?.ready&&f.tHL&&f.iceOn&&f.baseGen.every(x=>x===f.gen)&&!f.lost&&!f.m12hLost)};
  }));
 };
 const observer=new MutationObserver(check);observer.observe(body,{childList:true});check();
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',track,{once:true});else track();
window.__m12kLoss=[];window.__m12lDiagnostics=[];for(const type of ['webglcontextlost','webglcontextrestored'])document.addEventListener(type,e=>{if(e.target.id==='fields')window.__m12kLoss.push({type,t:performance.now()})},true);
})();'''%json.dumps(json.dumps(DATA,ensure_ascii=False))
SNAP='''()=>{const f=window._fields,g=window._dbg?.globe,marks=performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-')).map(x=>({name:x.name,t:x.startTime,detail:x.detail})),gl=f?.gl,info=gl?.getExtension('WEBGL_debug_renderer_info');return {handoffVisible:window.__m13eVisible,marks,raf:window.__m12kRAF.slice(),renderer:gl?(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)):null,ready:!!f?.ready,full:!!(f?.tHL&&f?.iceOn&&f.baseGen.every(x=>x===f.gen)),step:f?.step,epoch:f?.initEpoch,gen:f?.gen,baseGen:f?.baseGen,frames:g?._nR,buffer:[f?.c.width,f?.c.height],size:[g?.w,g?.h,g?.dpr],controlled:!!navigator.serviceWorker?.controller,losses:window.__m12kLoss,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null,resources:performance.getEntriesByType('resource').filter(x=>/base.webp|packed-experiment.webp|fields_ids.json|blocks.json/.test(x.name)).map(x=>({name:x.name,transferSize:x.transferSize,start:x.startTime,end:x.responseEnd,workerStart:x.workerStart})),heap:performance.memory?.usedJSHeapSize??null,heapTotal:performance.memory?.totalJSHeapSize??null,jobs:f?.jobs?.length,blocks:[f?.blocks?.size,f?.blocks2?.size],bins:f?.bins?.size,retainedSources:f?.m12hSources?.size,restoredN:f?.restoredN,dirty:g?.dirty,again:g?._fAgain}}'''
# No screenshot/readback in startup timing. Actual full GL submission from trace.
READY="""()=>{const f=window._fields,g=window._dbg?.globe;return !!(f?.ok&&f?.ready&&f.tHL&&f.iceOn&&f.baseGen.every(x=>x===f.gen)&&!f.m12hLost&&g?._FG&&!document.querySelector('#splash')&&performance.getEntriesByName('w-end').length&&!!window.__m13eVisible&&performance.getEntriesByName('w-m12k-full-submitted').some(x=>x.detail?.epoch===f.initEpoch))}"""
MOTION='''async()=>{const g=_dbg.globe,f=_fields;const before={lon:g.lon0,lat:g.lat0,k:g.k,touched:_dbg.ui.touched};_dbg.ui.touched=true;const out=[];
 for(const name of ['rotation','zoom']){const ts=[],drawTS=[],draw=[],steps=[],start=performance.now(),n0=g._nR||0;let previous=n0;g.interacting=true;
 await new Promise(resolve=>{function tick(t){ts.push(t);if((g._nR||0)!==previous){previous=g._nR;drawTS.push(t);draw.push(g._msR);steps.push(f.step)}const dt=Math.max(0,t-start);g.lon0=before.lon+dt*.03;g.k=name==='zoom'?1+Math.min(1.5,dt/1800*1.5):1;g.dirty=true;if(dt<1800)requestAnimationFrame(tick);else resolve()}requestAnimationFrame(tick)});
 out.push({name,ts,drawTS,draw,steps,rendered:(g._nR||0)-n0,finalStep:f.step});g.interacting=false;g.lon0=before.lon;g.lat0=before.lat;g.k=before.k;g.dirty=true;await new Promise(r=>setTimeout(r,350));}
 _dbg.ui.touched=before.touched;return out}'''
# Read samples only outside timed path; same actual textures. Restore FB binding.
PIXELS='''()=>{const f=_fields,gl=f.gl,old=gl.getParameter(gl.FRAMEBUFFER_BINDING),fb=gl.createFramebuffer(),out={};try{gl.bindFramebuffer(gl.FRAMEBUFFER,fb);for(const [n,t,w,h] of [['base',f.tBase,4096,2048],['height',f.tHL,2048,1024]]){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('incomplete '+n);out[n]=[];for(const [x,y] of [[0,0],[w/2,h/2],[w-4,h-4]]){const a=new Uint8Array(64);gl.readPixels(x,y,4,4,gl.RGBA,gl.UNSIGNED_BYTE,a);out[n].push([...a])}}out.error=gl.getError();return out}finally{gl.bindFramebuffer(gl.FRAMEBUFFER,old);gl.deleteFramebuffer(fb)}}'''
# Optional full field-framebuffer hashes, outside timed sections. Preserve
# camera/step and never modify quality settings; not a composite sky screenshot.
POSES="""async()=>{const f=_fields,g=_dbg.globe,gl=f.gl,old={lon:g.lon0,lat:g.lat0,k:g.k,moving:g.moving,interacting:g.interacting,touched:_dbg.ui.touched};_dbg.ui.touched=true;const out=[];
 try{for(const [lon,lat] of [[15,45],[-75,25],[150,-10]]){g.k=1;g.lon0=lon;g.lat0=lat;g.moving=false;g.interacting=false;g.dirty=true;g.render();const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,b=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);out.push({lon,lat,w,h,step:f.step,nonzero:b.some(x=>x!==0),error:gl.getError(),bytes:crypto.subtle.digest('SHA-256',b)});}for(const r of out)r.hash=Array.from(new Uint8Array(await r.bytes)).map(x=>x.toString(16).padStart(2,'0')).join('');return out.map(({bytes,...r})=>r)}finally{g.lon0=old.lon;g.lat0=old.lat;g.k=old.k;g.moving=old.moving;g.interacting=old.interacting;_dbg.ui.touched=old.touched;g.dirty=true}}"""
def stats(ts):
 d=sorted(y-x for x,y in zip(ts,ts[1:]));n=len(d)
 if not n:return {'n':0}
 import math
 return {'n':n,'fps':round(1000*n/sum(d),2),'median':round(statistics.median(d),2),'p95':round(d[math.ceil(n*.95)-1],2),'p99':round(d[math.ceil(n*.99)-1],2),'max':round(d[-1],2),'over50':sum(t>50 for t in d)}
report={'status':'running','integrity':integrity,'environment':{'platform':platform.platform(),'os':platform.system(),'machine':platform.machine(),'native_requested':not args.software,'headless':args.headless or args.software,'motion_ms':args.motion_ms,'comparison':('m13b same-visual reference' if args.same_visual else 'm12k selected reference')+' vs '+args.candidate+' visual (same startup flags)', 'candidate':args.candidate,'same_visual_reference':args.same_visual,'dpr':args.dpr,'cold_only':args.cold_only,'runtime_only':args.runtime_only,'no_splash':args.no_splash,'enabled_flags':args.enabled_flags,'reverse':args.reverse,'candidate_relief_wake':True,'restore_cycles':args.restore_cycles,'restore_timeout_s':args.restore_timeout,'is_physical_iphone':False,'cache_test':args.cache,'cache_install':'real localhost SW, explicitly registered after cold timing' if args.cache else None},'rows':[]}
def save():args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(json.dumps(report,indent=2))
def first(s,name):return next((m for m in s['marks'] if m['name']==name),None)
async def evaluate(pg,expr,seconds=35):return await asyncio.wait_for(pg.evaluate(expr),seconds)
async def rss_snapshot(browser):
    """Best-effort RSS for only this isolated browser's CDP-reported pids.
    No command lines, personal processes, process identifiers or paths saved.
    RSS double-counts shared pages; not GPU-resident memory or system footprint.
    Outside the timed startup/motion/restore interval, no forced collection.
    """
    cdp=None
    try:
        cdp=await asyncio.wait_for(browser.new_browser_cdp_session(),3)
        info=await asyncio.wait_for(cdp.send('SystemInfo.getProcessInfo'),3)
        members={int(x['id']):str(x['type']) for x in info['processInfo'] if int(x['id'])>0}
        if not members:return {'available':False,'reason':'no CDP process members'}
        def read():
            proc=subprocess.run(['/bin/ps','-o','pid=','-o','rss=','-p',','.join(map(str,members))],capture_output=True,text=True,timeout=3,check=False)
            groups={};count=0
            for line in proc.stdout.splitlines():
                parts=line.split()
                if len(parts)!=2:continue
                try:pid,rss=map(int,parts)
                except ValueError:continue
                if pid not in members or rss<0:continue
                t=members[pid];groups[t]=groups.get(t,0)+rss;count+=1
            return {'available':bool(count),'rssKiBByType':groups,'rssKiBSum':sum(groups.values()),'sampledProcesses':count,'reportedProcesses':len(members),'partial':count!=len(members)}
        return await asyncio.to_thread(read)
    except Exception as e:return {'available':False,'reason':type(e).__name__}
    finally:
        if cdp:
            try:await asyncio.wait_for(cdp.detach(),2)
            except Exception:pass

async def startup(pg,url,label,row,browser):
 start=len(requests);await pg.goto(url,wait_until='commit',timeout=30000)
 # Wait once; capture the marks and RAF timestamps recorded in the page.
 await pg.wait_for_function(READY,timeout=65000,polling=200)
 s=await evaluate(pg,SNAP,25);s['label']=label;s['serverCritical']=requests[start:];m=first(s,'w-m12k-full-submitted');clock=first(s,'w-m12-splash-clock');end=first(s,'w-end');s['baseMs']=first(s,'w-fields')['t'];s['reliefMs']=first(s,'w-hl')['t'];s['fullSubmitMs']=m['t'];s['plannedEnd']=clock['detail']['plannedEnd'] if clock else None;s['beforeNominal']=s['plannedEnd'] is not None and m['t']<=s['plannedEnd'];s['splashStats']=stats([x for x in s.pop('raf') if (s['fcp'] or 0)<=x<=end['t']]);handoff=first(s,'w-m12-handoff');s['handoff']=handoff;s['actualEndMs']=end['t'];s['handoffLateByMs']=handoff.get('detail',{}).get('lateBy') if handoff else None;s['beforeHandoff']=bool(handoff and m['t']<=handoff['t'] and handoff.get('detail',{}).get('reliefFullyFaded'));s['baseSubmitMs']=first(s,'w-m12k-base-submitted')['t'];s['browserRSS']=await rss_snapshot(browser);s['fullSubmitDetail']=m['detail'];s['fromFCPFullMs']=s['fullSubmitMs']-s['fcp'] if s.get('fcp') is not None else None;s['clockToFullMs']=s['fullSubmitMs']-clock['t'] if clock else None;row['startup'].append(s);save();print(row['name'],label,round(s['baseMs']),round(s['reliefMs']),round(s['fullSubmitMs']),s['renderer'],flush=True)
 return s
# The observer never sets dirty, requests an app frame, changes the quality,
# calls gl.finish/readPixels while timing, or attempts to repair the app.
RESTORE_TRIGGER=r"""()=>{const f=_fields,g=_dbg.globe,c=f.c,gl=f.gl,ext=gl.getExtension('WEBGL_lose_context');if(!ext||gl.isContextLost())throw Error('fresh context unavailable');
 const d={trigger:null,events:[],samples:[],error:null,oldEpoch:f.initEpoch};window.__m12lCycle=d;
 const snap=()=>{const f=_fields,g=_dbg.globe;return {t:performance.now(),epoch:f.initEpoch,ok:f.ok,ready:f.ready,lost:f.lost,hardLost:!!f.m12hLost,height:!!f.tHL,ice:!!f.iceOn,gen:f.gen,baseGen:[...f.baseGen],jobs:f.jobs.length,frames:g._nR,dirty:g.dirty,again:g._fAgain,full:performance.getEntriesByName('w-m12k-full-submitted').some(x=>x.detail?.epoch===f.initEpoch),zeroWake:performance.getEntriesByName('w-m12k-relief-zero-wake').filter(x=>x.detail?.epoch===f.initEpoch).length}};
 const lost=()=>{d.events.push({type:'webglcontextlost',t:performance.now()});setTimeout(()=>{d.events.push({type:'restore-request',t:performance.now()});try{ext.restoreContext()}catch(e){d.error=String(e)}},700)};
 const restored=()=>d.events.push({type:'webglcontextrestored',t:performance.now()});
 c.addEventListener('webglcontextlost',lost,{once:true});c.addEventListener('webglcontextrestored',restored,{once:true});
 const timer=setInterval(()=>{try{if(d.samples.length<300)d.samples.push(snap())}catch(e){d.error=String(e)}},500);
 window.__m12lStopCycle=()=>{clearInterval(timer);c.removeEventListener('webglcontextlost',lost);c.removeEventListener('webglcontextrestored',restored);try{d.last=snap()}catch(e){d.error=String(e)}return d};
 setTimeout(()=>{d.trigger=performance.now();try{ext.loseContext()}catch(e){d.error=String(e)}},0);return true}"""

def classify(d,old):
    if not d:return 'page-unresponsive/no-diagnostics'
    if d.get('error'):return 'extension-or-observer-error'
    kinds={v['type'] for v in d.get('events',[])};last=d.get('last') or (d.get('samples') or [{}])[-1]
    if 'webglcontextlost' not in kinds:return 'no-loss-event'
    if 'webglcontextrestored' not in kinds:return 'no-restore-event'
    if last.get('epoch',0)<=old:return 'app-epoch-not-advanced'
    if not last.get('ready') or not last.get('height') or not last.get('ice'):return 'app-texture-readiness-incomplete'
    if not last.get('full'):return 'ready-but-no-full-frame'
    return 'full-frame-observed-but-gate-incomplete'

async def restore(pg,c,row,cycles,browser):
 beforepix=await evaluate(pg,PIXELS);await c.set_offline(True)
 try:
  for i in range(cycles):
   # Cycle 2 starts immediately, reproducing the rapid previous sequence.
   # Other cycles settle 1 s; both variants use identical timings.
   if i!=1:await asyncio.sleep(1)
   start=len(requests);r0=len(row['criticalRequests']);old=await evaluate(pg,'()=>_fields.initEpoch')
   r={'cycle':i+1,'oldEpoch':old,'settleMs':0 if i==1 else 1000,'status':'running'};row['restore'].append(r);save()
   try:
    r['phase']='loss-trigger';await evaluate(pg,RESTORE_TRIGGER,12)
    r['phase']='wait-full';await pg.wait_for_function(f'()=>window.__m12lCycle?.error||(_fields.initEpoch>{old}&&({READY})())',timeout=args.restore_timeout*1000,polling=200)
    r['phase']='stop-observer';d=await evaluate(pg,'()=>window.__m12lStopCycle?.()',15 if args.software else 8);r['diagnostic']=d;save()
    if not d or d.get('error'):raise RuntimeError('restore trigger error: '+str(d.get('error') if d else d))
    r['phase']='snapshot';s=await evaluate(pg,SNAP,35 if args.software else 12);m=next(x for x in s['marks'][::-1] if x['name']=='w-m12k-full-submitted' and x['detail']['epoch']==s['epoch'])
    restored=next(e['t'] for e in d['events'] if e['type']=='webglcontextrestored')
    r.update({'epoch':s['epoch'],'fullSubmitted':m,'triggerToSubmitMs':m['t']-d['trigger'],'restoreToSubmitMs':m['t']-restored,'serverCritical':requests[start:],'pageCritical':row['criticalRequests'][r0:],'memory':{k:s.get(k) for k in ('heap','heapTotal','jobs','blocks','bins','retainedSources','buffer')}});save()
    r['phase']='pixel-readback';pix=await evaluate(pg,PIXELS,45 if args.software else 15);r.update({'pixelsEqual':pix==beforepix,'glError':pix['error']});save()
    assert s['epoch']>old and r['pixelsEqual'] and r['glError']==0 and not r['serverCritical'] and not r['pageCritical'] and m['detail']['step']==1
    r['phase']='validated';r['status']='complete'
    # Preserve the rapid second loss: no RSS query between cycles 1 and 2.
    if i!=0 or cycles==1:r['browserRSS']=await rss_snapshot(browser)
    print('restore',row['name'],i+1,'ms',round(r['triggerToSubmitMs']),flush=True);save()
   except Exception as e:
    if not r.get('diagnostic'):
     try:r['diagnostic']=await evaluate(pg,'()=>window.__m12lStopCycle?.()',8)
     except Exception as obs:r['observerError']=repr(obs)
    r.update({'status':'failed','failure':repr(e),'classification':classify(r.get('diagnostic'),old),'serverCritical':requests[start:],'pageCritical':row['criticalRequests'][r0:]});save();print('restore FAILED',row['name'],i+1,r['classification'],flush=True)
    return False # Do not pretend subsequent cycles are valid after failed recovery.
  return True
 finally:
  try:await asyncio.wait_for(c.set_offline(False),5)
  except Exception:pass

async def main():
 async with async_playwright() as p:
  flags=['--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'];
  if platform.system()=='Linux':flags+=['--no-sandbox']
  if args.software:flags+=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
  for pair in range(args.pairs+(1 if args.legacy else 0)):
   # Legacy is separately labeled; modern reference/candidate use the same wake guard.
   for variant in (['m12k','m13c'] if (pair+int(args.reverse))%2==0 else ['m13c','m12k']):
    row={'name':f'{variant}-{pair+1}','variant':variant,'build':args.candidate if variant=='m13c' else 'm13b' if args.same_visual else 'm12k','startup':[],'motion':[],'restore':[],'errors':[],'criticalRequests':[],'status':'running'};report['rows'].append(row);save()
    try:b=await p.chromium.launch(executable_path=args.chrome,headless=args.headless or args.software,args=flags)
    except Exception as e:
     row['status']='failed';row['failure']='Browser launch unavailable: '+type(e).__name__;report['status']='incomplete';save();print(row['failure'],flush=True);return
    try:
     row['browserVersion']=b.version; c=await b.new_context(viewport={'width':160,'height':320} if args.small else {'width':393,'height':852},device_scale_factor=args.dpr,is_mobile=True,has_touch=True,reduced_motion='no-preference',service_workers='allow' if args.cache else 'block',ignore_https_errors=False)
     await c.add_init_script(INIT);pg=await c.new_page();pg.on('pageerror',lambda e:row['errors'].append(str(e)));pg.on('response',lambda r:row['errors'].append('HTTP '+str(r.status)+' '+urlparse(r.url).path) if r.url.startswith(bases[variant]) and r.status>=400 else None);pg.on('request',lambda r:row['criticalRequests'].append(urlparse(r.url).path) if urlparse(r.url).path in CRITICAL else None)
     url=bases[variant]+Q+'&m12kbuffer=1&m12kreliefwake=1'+(args.candidate_query if variant=='m13c' or args.same_visual else '')
     cold=await startup(pg,url,'cold',row,b)
     if args.cold_only:
      row['status']='complete' if not row['errors'] else 'failed';save();continue
     if args.cache:
      # Production auto-registration is HTTPS-only. On trusted loopback
      # install the version-scoped SW after cold timing; cache logic unchanged.
      await evaluate(pg,"async()=>{const r=await navigator.serviceWorker.register('/sw.js');return r.scope}",25)
      await pg.wait_for_function('()=>!!navigator.serviceWorker.controller',timeout=90000,polling=400)
     row['pixels']=await evaluate(pg,PIXELS);save()
     if args.poses and variant!='legacy':
      row['poses']=await evaluate(pg,POSES,65);save();print('poses',row['name'],len(row['poses']),flush=True)
     if not args.skip_motion and variant!='legacy':
      await asyncio.sleep(.5)
      for m in await evaluate(pg,MOTION.replace('1800',str(args.motion_ms)),65):
       ts=m.pop('ts');m['frameStats']=stats(ts);m['drawIntervalStats']=stats(m.pop('drawTS'));m['renderedFPS']=round(1000*m['rendered']/(ts[-1]-ts[0]),2) if len(ts)>1 else None;row['motion'].append(m)
      save();print('motion',row['name'],[(m['name'],m['frameStats']['n'],m.get('renderedFPS')) for m in row['motion']],flush=True)
     if args.cache:
      await startup(pg,url,'warm',row,b)
      await c.set_offline(True)
      try:await startup(pg,url,'offline',row,b)
      finally:await c.set_offline(False)
     restored=await restore(pg,c,row,min(2,args.restore_cycles) if variant=='legacy' else args.restore_cycles,b) if args.restore_cycles else True
     if restored and args.restore_cycles:
      await asyncio.sleep(2)
      settle=await evaluate(pg,SNAP,20)
      row['settledMemory']={k:settle.get(k) for k in ('heap','heapTotal','jobs','blocks','bins','retainedSources','buffer','step')}
      row['settledMemory']['browserRSS']=await rss_snapshot(b)
     row['status']='complete' if restored and not row['errors'] else 'failed'
     if not restored:row['failure']='one or more WebGL restore cycles failed; see diagnostic'
    except Exception as e:row['status']='failed';row['failure']=repr(e);print(row['name'],'FAIL',repr(e),flush=True)
    finally:
     save()
     try:await asyncio.wait_for(b.close(),15)
     except Exception as e:row['cleanupError']=repr(e);save()
 report['status']='complete';save()
def summary():
    modern=[r for r in report['rows'] if r['variant'] in ('m12k','m13c')]
    by={v:[r for r in modern if r['variant']==v] for v in ('m12k','m13c')}
    def med(x):return round(statistics.median(x),2) if x else None
    metrics={}
    for label in ('cold','warm','offline'):
        metrics[label]={}
        for v,rows in by.items():
            entries=[s for r in rows for s in r['startup'] if s['label']==label]
            def buffer(s):return next((m.get('detail') for m in s['marks'] if m['name']=='w-m12k-first-buffer'),None)
            metrics[label][v]={'n':len(entries),'samples':[{k:s.get(k) for k in ('baseMs','reliefMs','baseSubmitMs','fullSubmitMs','beforeNominal','beforeHandoff','handoffLateByMs','controlled','serverCritical','heap','heapTotal','browserRSS','step','buffer')}|{'firstBuffer':buffer(s)} for s in entries], 'median':{k:med([s[k] for s in entries]) for k in ('baseMs','reliefMs','baseSubmitMs','fullSubmitMs')}, 'firstExact':sum(bool(buffer(s) and buffer(s).get('exact') and buffer(s).get('initial')) for s in entries), 'cacheOK':bool(entries) and all(s['controlled'] and not s['serverCritical'] for s in entries) if label!='cold' else None}
    fps={}
    for name in ('rotation','zoom'):
        fps[name]={}
        for v,rows in by.items():
            ms=[m for r in rows for m in r['motion'] if m['name']==name and m['frameStats'].get('n')]
            fps[name][v]={'n':len(ms),'samples':[m['frameStats']|{'renderedFPS':m.get('renderedFPS'),'drawIntervalStats':m.get('drawIntervalStats',{}),'stepUnchanged':m['finalStep']==1 and all(t==1 for t in m['steps'])} for m in ms],'p95':med([m['frameStats']['p95'] for m in ms]),'p99':med([m['frameStats']['p99'] for m in ms]),'fps':med([m['renderedFPS'] for m in ms])}
    cycles={v:[dict(c,row=r['name']) for r in rows for c in r['restore']] for v,rows in by.items()}
    def accepted(c):return c.get('status')=='complete' and c.get('pixelsEqual') and c.get('glError')==0 and c.get('serverCritical')==[] and c.get('pageCritical')==[] and c.get('epoch',0)>c['oldEpoch'] and c.get('triggerToSubmitMs',1e9)<=2000
    candidate=[s for r in by['m13c'] for s in r['startup']]
    poses=[r.get('poses') for r in modern];pixels=[r.get('pixels') for r in modern]
    enough=len(modern)==args.pairs*2 and args.pairs>=3 and all(len(r['startup'])==3 for r in modern)
    native=enough and platform.system()=='Darwin' and platform.machine()=='arm64' and not args.software and not args.headless and not args.small and args.dpr==3 and all('angle metal renderer: apple m4' in (s.get('renderer') or '').lower() and s.get('buffer')==[1179,2556] and s.get('size')==[393,852,3] for r in modern for s in r['startup'])
    frame_enough=all(q[v]['n']>=3 and min((m['n'] for m in q[v]['samples']),default=0)>=100 for q in fps.values() for v in by)
    speed_ok=all(metrics[l]['m13c']['median'][k] is not None and metrics[l]['m12k']['median'][k] is not None and metrics[l]['m13c']['median'][k]<=metrics[l]['m12k']['median'][k] for l in ('warm','offline') for k in ('baseMs','reliefMs','fullSubmitMs'))
    gates={'nativeMacEvidence':native,'threeCompletePairs':enough,'allCandidateStartupWithinTargetAndHandoff':bool(candidate) and len(candidate)==args.pairs*3 and all(s['baseMs']<=1500 and s['reliefMs']<=2000 and s['fullSubmitMs']<=2000 and s['beforeNominal'] and s['beforeHandoff'] and s['step']==1 and s['full'] and s['ready'] for s in candidate),'handoffSchedulingWithin50ms':bool(candidate) and len(candidate)==args.pairs*3 and all(s.get('handoffLateByMs') is not None and s['handoffLateByMs']<=50 for s in candidate),'controlledCacheBehaviorUnchanged':all(metrics[label]['m13c']['n']==args.pairs and metrics[label]['m13c']['firstExact']==0 and metrics[label]['m12k']['firstExact']==0 and metrics[label]['m13c']['cacheOK'] and metrics[label]['m12k']['cacheOK'] for label in ('warm','offline')),'coldLatencyMedianNonRegression':enough and all(metrics['cold']['m13c']['median'][k]<=metrics['cold']['m12k']['median'][k] for k in ('baseMs','reliefMs','fullSubmitMs')),'cachedLatencyMedianNonRegression':enough and speed_ok,'fpsSamplesSufficient':frame_enough,'fpsNonRegression':frame_enough and all(q['m13c']['p95']<=q['m12k']['p95'] and q['m13c']['p99']<=q['m12k']['p99'] and q['m13c']['fps']>=q['m12k']['fps']-.1 and all(m['stepUnchanged'] for v in by for m in q[v]['samples']) for q in fps.values()),'textureSamplesEqual':enough and bool(pixels) and pixels[0] is not None and all(p==pixels[0] and p['error']==0 for p in pixels),'fixedFieldPosesEqual':enough and bool(poses) and poses[0] is not None and all(p==poses[0] and len(p)==3 and all(x['nonzero'] and x['error']==0 and x['step']==1 for x in p) for p in poses),'repeatedOfflineRestoreCandidate':enough and args.restore_cycles>=3 and len(cycles['m13c'])==args.pairs*args.restore_cycles and all(accepted(c) for c in cycles['m13c']),'repeatedOfflineRestoreM12kReference':enough and args.restore_cycles>=3 and len(cycles['m12k'])==args.pairs*args.restore_cycles and all(accepted(c) for c in cycles['m12k']),'modernRowsClean':enough and all(r['status']=='complete' and not r['errors'] for r in modern),'physicalIPhoneEvidence':False,'nativeGPUAndSystemMemoryEvidence':False,'wholeScenePixelEquality':False}
    cold_pairs=[]
    for i in range(args.pairs):
        a=next((x for x in by['m12k'] if x['name']==f'm12k-{i+1}'),None);b=next((x for x in by['m13c'] if x['name']==f'm13c-{i+1}'),None)
        if a and b and a['startup'] and b['startup']:
            aa,bb=a['startup'][0],b['startup'][0];cold_pairs.append({'pair':i+1,'candidateMinusReferenceMs':{k:round(bb[k]-aa[k],2) for k in ('baseMs','reliefMs','fullSubmitMs')},'referenceFCP':aa.get('fcp'),'candidateFCP':bb.get('fcp'),'referenceClockToFull':aa.get('clockToFullMs'),'candidateClockToFull':bb.get('clockToFullMs')})
    diagnostic={}
    cold_n=len(cold_pairs)==args.pairs and args.pairs>=3
    diagnostic['coldThreePairs']=cold_n
    diagnostic['coldMedianNonRegression']=cold_n and all(metrics['cold']['m13c']['median'][k]<=metrics['cold']['m12k']['median'][k] for k in ('baseMs','reliefMs','fullSubmitMs'))
    diagnostic['coldAllPairsNonRegression']=cold_n and all(p['candidateMinusReferenceMs']['fullSubmitMs']<=0 for p in cold_pairs)
    diag_memory={}
    for v,rows in by.items():
        diag_memory[v]={}
        for label in ('cold','warm','offline'):
            entries=[st for row in rows for st in row['startup'] if st['label']==label]
            diag_memory[v][label]={'n':len(entries),'heapMedianBytes':med([st['heap'] for st in entries if st.get('heap') is not None]),'rssMedianKiB':med([st['browserRSS']['rssKiBSum'] for st in entries if st.get('browserRSS',{}).get('available') and not st['browserRSS'].get('partial')]),'counters':[{k:st.get(k) for k in ('jobs','blocks','bins','retainedSources','buffer','step')} for st in entries]}
        diag_memory[v]['restore']=[{'row':row['name'],'cycle':c['cycle'],'memory':c.get('memory'),'rss':c.get('browserRSS')} for row in rows for c in row['restore']]
    # No substitute for physical device GPU/system memory. Any missing sample stays explicitly open.
    diagnostic['textureSamplesAvailableEqual']=bool(pixels) and len(pixels)==args.pairs*2 and all(p is not None and p==pixels[0] and p['error']==0 for p in pixels)
    diagnostic['restoreAllObservedPassed']=bool(cycles['m12k']) and bool(cycles['m13c']) and all(len(cycles[v])==args.pairs*args.restore_cycles and all(c.get('status')=='complete' and c.get('pixelsEqual') and c.get('glError')==0 and c.get('serverCritical')==[] and c.get('pageCritical')==[] for c in cycles[v]) for v in by)
    return {'diagnostic':diagnostic,'memoryDiagnostics':diag_memory,'coldPairs':cold_pairs,'candidate':args.candidate,'referenceBuild':'m13b' if args.same_visual else 'm12k','noSplash':args.no_splash,'decision':'DO NOT PROMOTE AUTOMATICALLY — full iPhone / memory / scene gates remain open','startup':metrics,'motion':fps,'restore':{v:[{k:c.get(k) for k in ('row','cycle','status','phase','classification','triggerToSubmitMs','restoreToSubmitMs','pixelsEqual','glError','serverCritical','pageCritical','memory','browserRSS')} for c in cs] for v,cs in cycles.items()},'legacyDiagnostic':[{k:r.get(k) for k in ('name','status','failure','restore')} for r in report['rows'] if r['variant']=='legacy'],'gates':gates,'memoryNote':'JS heap, app queue/cache counters, and own isolated browser process RSS diagnostics. RSS is a double-counted sum of resident pages, not GPU-resident or whole-device system memory; no forced GC; full native memory gate remains open.','failedModernRows':[{k:r.get(k) for k in ('name','status','failure','errors')} for r in modern if r['status']!='complete' or r['errors']]}
try:
    asyncio.run(main())
finally:
    save()
    for srv in servers.values():srv.shutdown();srv.server_close()
    work.cleanup()
    result=summary();sp=args.out.with_name('summary.json');sp.write_text(json.dumps(result,indent=2));print('GATES',json.dumps(result['gates'],indent=2),flush=True)
    zp=args.out.parent.with_suffix('.zip') if args.out.name=='report.json' else args.out.with_suffix('.zip')
    with zipfile.ZipFile(zp,'x',zipfile.ZIP_DEFLATED) as z:
        z.write(args.out,'report.json');z.write(sp,'summary.json')
    print('RESULT ZIP:',zp,flush=True)
