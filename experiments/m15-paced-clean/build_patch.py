"""Build deterministic M15 paced-clean from exact M12k; only disposable trees."""
import difflib,hashlib,subprocess,tempfile,sys,shutil
from pathlib import Path
HERE=Path(__file__).resolve().parent
PREV=HERE.parent/'m15-fast-clean'
OWNER=HERE.parent/'m15-rejection-review'
FILES=('js/app.js','js/fields.js','js/fields-early-m3.js')
BEFORE={
 FILES[0]:'e337bff4f1acd5e6f51e40ed3679d43ef2b70e142a38f83d69f0052a960489c3',
 FILES[1]:'df9d0cd0e6813ea4a44c5a2530fd6a2e24de6175d8d0f1060abba5ef0d2e067f',
 FILES[2]:'ffc48b7295aa1355531eead1794fe177dfa0bb0e88a925cb4f972b52edb53d0d'}
def sha(b):return hashlib.sha256(b).hexdigest()
def one(s,a,b):
 if s.count(a)!=1:raise ValueError('anchor drift '+a[:100])
 return s.replace(a,b,1)
def edits(app,fields):
 # Queue selection only at hidden boot path. Preserve exact fallback, GL commands,
 # base readiness, deadline, subsequent rendering and adaptive resolution.
 app=one(app, '        F.pump(null);\n        performance.mark(\'w-m3-pump-end-\'+n);',
 """        if(!F.m15QueueHiddenBoot())F.pump(null);
        performance.mark('w-m3-pump-end-'+n);""")
 # A registration during a failed/cancelled intro no longer roots the animation
 # wrappers after successful handoff. Detach remains in the original order.
 app=one(app,'    detach14();globe._m14NativeRequest=null;','    detach14();globe._m14NativeRequest=null;\n    m14restore=null;m14observed=null;m14geometry=null;m14poll=()=>{};m14abort=()=>{};')
 fields=one(fields,"      this.m11Pump=new URLSearchParams(location.search).get('m11pump')==='1';",
 """      this.m11Pump=new URLSearchParams(location.search).get('m11pump')==='1';
      // Candidate only. Existing hidden startup scheduler uploads one original
      // stripe per task instead of batching up to 32 in the animation callback.
      this.m15PacedBoot=epoch===1&&this.m11Pump&&hq.get('m14fast')==='1'&&
        typeof globalThis.scheduler?.postTask==='function'&&typeof AbortController==='function';
      this.m15PacedStarted=false;""")
 # Existing task eligibility duplicated exactly through one shared method.
 fields=one(fields,"""  m11Schedule(){
    // Same hidden-only conditions as app's original hidden upload loop.
    // globe.moving includes introRunning, so it is intentionally NOT the gate.
    const eligible=()=>this.ok&&!document.hidden&&this.lastG&&this.ids&&this.lutKey&&
       !this.lastG.interacting&&!this.lastG.mapMode&&
       document.documentElement.classList.contains('still-wait-surface')&&
       this.lastG.canvas.style.visibility==='hidden'&&
       ['boot','boot-cpu','hl-direct'].includes(this.jobs[0]?.type);
    if(this.m11Task||!eligible())return;""",
 """  m11Eligible(){
    // Same hidden-only conditions as app's original hidden upload loop.
    // globe.moving includes introRunning, so it is intentionally NOT the gate.
    return this.ok&&!document.hidden&&this.lastG&&this.ids&&this.lutKey&&
       !this.lastG.interacting&&!this.lastG.mapMode&&
       document.documentElement.classList.contains('still-wait-surface')&&
       this.lastG.canvas.style.visibility==='hidden'&&
       ['boot','boot-cpu','hl-direct'].includes(this.jobs[0]?.type);
  }
  m15QueueHiddenBoot(){
    if(!this.m15PacedBoot||!this.m11Eligible())return false;
    this.m11Schedule();
    return !!this.m11Task;
  }
  m11Schedule(){
    const eligible=()=>this.m11Eligible();
    if(this.m11Task||!eligible())return;""")
 fields=one(fields,'    if(this.m12fQueue){\n      const task=', '    if(this.m12fQueue||this.m15PacedBoot){\n      const task=')
 fields=one(fields,"        performance.mark('w-m12f-queue-run-'+id);performance.mark('w-m11-boot-task');this.pump(null,true);",
 """        if(this.m15PacedBoot&&!this.m15PacedStarted){this.m15PacedStarted=true;performance.mark('w-m15-paced-start');}
        performance.mark('w-m12f-queue-run-'+id);performance.mark('w-m11-boot-task');this.pump(null,true);""")
 fields=one(fields,"        this.m11Task=0;this.m12fQueue=false;if(this.initEpoch===epoch&&eligible())this.m11Schedule();",
 """        this.m11Task=0;this.m12fQueue=false;
        if(this.m15PacedBoot){this.m15PacedBoot=false;performance.mark('w-m15-paced-fallback');}
        if(this.initEpoch===epoch&&eligible())this.m11Schedule();""")
 # Consumed strip arrays can outlive native handles through fulfilled early
 # decode promises. They are owned by this job after take(); no read of old
 # indices remains. Do not null any pending entry or alter retained sources.
 fields=one(fields,'    if (p.close) p.close(); j.y += h; j.i++;',
 """    if (p.close) p.close();
    // Release references only after successful upload/close. Pending strips
    // remain available to context-loss cleanup and fallback paths.
    if(j.type==='boot'||j.type==='boot-cpu'||j.type==='hl-direct'){
      j.parts[j.i]=null;if(j.gi&&j.i<j.gi.length)j.gi[j.i]=null;
    }
    j.y += h; j.i++;""")
 return app,fields
def build(source):
 source=Path(source)
 raw={f:(source/f).read_bytes() for f in FILES}
 if any(sha(raw[f])!=BEFORE[f] for f in FILES):raise ValueError('exact M12k required')
 base=(PREV/'fast-clean.patch').read_bytes()
 assert sha(base)=='a5a155e8fadb6627e22774e2900b8cea66ab923a142739a4453dfef7332aea94'
 with tempfile.TemporaryDirectory() as td:
  t=Path(td);(t/'js').mkdir()
  for f,b in raw.items():(t/f).write_bytes(b)
  for patch in (base,(OWNER/'early-owner.patch').read_bytes()):
   subprocess.run(['git','apply','--check','-'],cwd=t,input=patch,check=True,capture_output=True)
   subprocess.run(['git','apply','-'],cwd=t,input=patch,check=True,capture_output=True)
  assert sha((t/FILES[2]).read_bytes())=='052e311c8dd8fa58f60d719d7395c74983138d2cae621bb313498cff0edad444'
  a,b=edits((t/FILES[0]).read_text(),(t/FILES[1]).read_text())
  out={FILES[0]:a.encode(),FILES[1]:b.encode(),FILES[2]:(t/FILES[2]).read_bytes()}
  delta=''.join(''.join(difflib.unified_diff(raw[f].decode().splitlines(True),out[f].decode().splitlines(True),fromfile='a/'+f,tofile='b/'+f)) for f in FILES)
  return delta.encode(),{f:(BEFORE[f],sha(out[f])) for f in FILES}
if __name__=='__main__':
 p,m=build(Path(sys.argv[1]));sys.stdout.buffer.write(p)
 print(m,file=sys.stderr)
