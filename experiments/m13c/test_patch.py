"""Static and synthetic invariants for the exact M13b -> M13c patch."""
import hashlib,json,subprocess,sys
from pathlib import Path
from patch import FILES
A=Path(sys.argv[1]); B=Path(sys.argv[2]); output=Path(sys.argv[3])
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
aa={p.relative_to(A).as_posix():sha(p) for p in A.rglob('*') if p.is_file()}
bb={p.relative_to(B).as_posix():sha(p) for p in B.rglob('*') if p.is_file()}
changed=sorted(k for k in aa if aa[k]!=bb.get(k))
assert changed==sorted(FILES),changed
assert set(bb)-set(aa)=={'M13C-PREVIEW.txt'}
for path,fn in FILES.items():assert (B/path).read_text()==fn((A/path).read_text()),path
a=(A/'js/fields.js').read_text();b=(B/'js/fields.js').read_text()
# All shader definitions, source generators, precision and compile code up to Fields.
assert a[:a.index('export class Fields')]==b[:b.index('export class Fields')]
for f in ['js/fields.js','js/fields-early-m3.js']:
 subprocess.run(['node','--input-type=module','--check'],input=(B/f).read_bytes(),check=True)
# Execute real patched methods in isolation with a mocked GL context; no runtime
# source rewriting of the candidate. Keep syntax/anchor failures loud.
pump=b[b.index('  pump(g,single=false) {'):b.index('  strip(j) {')]
uniform=b[b.index('  m12fSetUniform(l,n,a,b,c,d){'):b.index('  draw(ctx, g) {')]
decode=b[b.index('  decode(fn, key, bytes, strip=STRIP) {'):b.index('  // v240:')]
js="""const assert=require('node:assert/strict');const checks=[];
const check=(n,fn)=>{fn();checks.push(n)};
const methods={""" + pump + ',' + uniform + ',' + decode + """};
(async()=>{
let lost=false,calls=0,done=0;let j={type:'boot',parts:[{}],i:0,tex:1,done:()=>done++};
const obj={...methods,ok:true,m12hLifecycle:true,gl:{isContextLost:()=>lost},jobs:[j],tBase:1,gen:2,lutKey:'yes',strip(x){calls++;x.i++;},m10Pump:false,m11Pump:false};
lost=true;obj.pump(null);check('entry loss skips upload',()=>assert.equal(calls,0));check('entry loss skips done',()=>assert.equal(done,0));
lost=false;obj.strip=x=>{calls++;x.i++;lost=true};obj.pump(null);check('loss after actual strip never publishes done',()=>assert.equal(done,0));check('old job retained for loss cleanup',()=>assert.equal(obj.jobs.length,1));check('consumed index stays advanced',()=>assert.equal(j.i,1));
lost=false;obj.jobs=[{type:'boot',parts:[{}],i:0,tex:1,done:()=>done++}];obj.strip=x=>{calls++;x.i++};obj.pump(null);check('healthy upload completes once',()=>assert.equal(done,1));check('healthy queue drained',()=>assert.equal(obj.jobs.length,0));
const sent=[];const u={...methods,m12fUniformCache:new Map(),m12fUniformSent:0,m12fUniformSkipped:0,gl:{uniform1f:(...a)=>sent.push(a),uniform4f:(...a)=>sent.push(a)}};
for(let i=0;i<5;i++){u.m12fSetUniform('lights',1,1);u.m12fSetUniform('params',4,1,1.4,.45,.7);}
check('uniform cache skips exact repeats',()=>assert.equal(sent.length,2));u.m12fSetUniform('lights',1,0);check('changed uniform still sent',()=>assert.deepEqual(sent[2],['lights',0]));u.m12fUniformCache=new Map();u.m12fSetUniform('lights',1,0);check('new epoch resends uniform',()=>assert.equal(sent.length,4));
const data=new Uint8Array([0,1,2,3,4,5,6,7,8,9]);const obj2={...methods,pk:{base:{b0:[1,3,5,4]}},bitmaps:fn=>Promise.resolve(fn())};
const result=await obj2.decode('base','b0',Promise.resolve(data.buffer),1024);data.fill(255);
check('blob route uses original bounded byte lengths',()=>assert.deepEqual(result.map(p=>p.blob.size),[3,4]));
const x=Array.from(new Uint8Array(await result[0].blob.arrayBuffer())),y=Array.from(new Uint8Array(await result[1].blob.arrayBuffer()));
check('blob snapshots exact original channel bytes',()=>assert.deepEqual([x,y],[[1,2,3],[5,6,7,8]]));
check('no raw buffer duplicate exposed to Worker',()=>assert(result.every(p=>!p.buf)));
console.log(JSON.stringify({checks,passed:checks.length}));
})().catch(e=>{console.error(e);process.exit(1)});
"""
res=subprocess.run(['node','-e',js],capture_output=True,text=True,check=True)
out={'sourceFiles':len(aa),'unchanged':len(aa)-len(changed),'changed':changed,'newFiles':sorted(set(bb)-set(aa)),'shadersAndPreludeEqual':True,'syntax':'passed','unit':json.loads(res.stdout),'assetHashes':{k:aa[k] for k in aa if k.startswith('img/') and ('base.webp' in k or 'packed-experiment' in k)}}
output.write_text(json.dumps(out,indent=2));print(json.dumps(out,indent=2))
