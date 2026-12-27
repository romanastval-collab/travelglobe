#!/usr/bin/env python3
"""Exact Paced Clean -> Portable Paced experiment. Never edits the active source."""
from pathlib import Path
import hashlib,subprocess,sys,json,argparse
HERE=Path(__file__).resolve().parent
BASE='a9cbe6b240109ccd8f72ecf4f4ff7dc99b64b18c18472674b532a99b1afb950e'
def sha(b):return hashlib.sha256(b).hexdigest()
def one(s,a,b):
 if s.count(a)!=1:raise ValueError('Anchor drift: '+a[:120])
 return s.replace(a,b,1)
def derive(fields):
 p=Path(fields)
 original=p.read_bytes()
 if sha(original)!=BASE:raise ValueError('Expected exact Paced Clean fields.js')
 s=original.decode()
 helper=(HERE/'portable_task.js').read_text()
 s=one(s,'export class Fields {',helper+'\nexport class Fields {')
 s=one(s,"this.m15PacedBoot=epoch===1&&this.m11Pump&&hq.get('m14fast')==='1'&&\n        typeof globalThis.scheduler?.postTask==='function'&&typeof AbortController==='function';",
  """this.m15PacedBackend=epoch===1&&this.m11Pump&&hq.get('m14fast')==='1'?
        m15PacedBackend(hq.get('m15portable')==='1'):null;
      this.m15PacedBoot=!!this.m15PacedBackend;""")
 s=one(s,"scheduler.postTask(()=>{\n        if(this.m11Task!==task)return;","m15PostTask(this.m15PacedBoot?this.m15PacedBackend:'scheduler',()=>{\n        if(this.m11Task!==task)return;")
 s=one(s,"performance.mark('w-m15-paced-start');","performance.mark('w-m15-paced-start',{detail:{backend:this.m15PacedBackend}});")
 s=one(s,"},{priority:'user-visible',signal:task.controller.signal}).catch(e=>{","},task.controller.signal).catch(e=>{")
 # Candidate fallback must be explicit; no fake scheduler start.
 # Existing cancellation dispatches AbortController.abort() on either backend.
 subprocess.run(['node','--input-type=module','--check','-'],input=s.encode(),check=True,capture_output=True)
 p.write_text(s)
 return {'path':'js/fields.js','before':BASE,'after':sha(p.read_bytes())}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('fields',type=Path);a=p.parse_args();print(json.dumps(derive(a.fields),indent=2))
