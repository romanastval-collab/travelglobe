"""A/B worker-only decode feasibility, same browser/bytes, no app timing.
This does not integrate or install the larger predecoded cache."""
import asyncio,os,sys,json,threading,functools,http.server
from pathlib import Path
from playwright.async_api import async_playwright
PREVIEW=Path(sys.argv[1]).resolve();LAB=Path(sys.argv[2]).resolve()
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def translate_path(self,path):
  if path.startswith('/lab/'):return str(LAB/Path(path.split('?')[0]).name)
  return super().translate_path(path)
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)));threading.Thread(target=srv.serve_forever,daemon=True).start();BASE=f'http://127.0.0.1:{srv.server_port}/'
JS="""async()=>{
 const manifest=await fetch('/lab/manifest.json').then(r=>r.json()),base=await fetch('/img/fv4/base.webp').then(r=>r.arrayBuffer()),blocks=await fetch('/img/fv4/blocks.json').then(r=>r.json());
 const gz=await Promise.all(manifest.strips.map(s=>fetch('/lab/'+s.file).then(r=>r.arrayBuffer())));
 if(typeof DecompressionStream!=='function')return {unsupported:true};
 const code=`self.onmessage=async(e)=>{const {id,bufs}=e.data;try{for(let j=0;j<bufs.length;j++){const rgba=await new Response(new Blob([bufs[j]]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();self.postMessage({id,j,rgba},[rgba]);}self.postMessage({id,done:true});}catch(e){self.postMessage({id,err:String(e)});}}`;
 const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
 const results=[];
 for(const mode of ['original','gzip','gzip','original']){
  const w=new Worker(mode==='original'?'/js/fields-worker.js':url),buffers=Array(8),t=performance.now();
  await new Promise((resolve,reject)=>{
    let done=0;const timeout=setTimeout(()=>reject(Error('decode timeout')),30000);
    w.onerror=e=>reject(Error(e.message));w.onmessage=e=>{
      const m=e.data;if(m.err){reject(Error(m.err));return;}
      if(mode==='original'){m.out[0].forEach((p,j)=>buffers[m.id*4+j]=p.rgba);done++;}
      else if(m.done)done++;else buffers[m.id*4+m.j]=m.rgba;
      if(done===2){clearTimeout(timeout);resolve();}
    };
    for(let i=0;i<2;i++){
      if(mode==='original'){const [a,n,b,k]=blocks.pk.base['b'+i],parts=[{buf:base.slice(a,a+n),w:2048,h:2048},{buf:base.slice(b,b+k),w:2048,h:2048}];w.postMessage({id:i,parts,m10cpu:true,strip:1024},parts.map(p=>p.buf));}
      else{const bufs=gz.slice(i*4,i*4+4).map(b=>b.slice(0));w.postMessage({id:i,bufs},bufs);}
    }
  });
  const ms=Math.round(performance.now()-t),hashes=[];
  for(const a of buffers){if(a.byteLength!==4194304)throw Error('wrong byte length');hashes.push(Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a))).map(x=>x.toString(16).padStart(2,'0')).join(''))}
  w.terminate();results.push({mode,ms,hashes,exact:hashes.every((h,i)=>h===manifest.strips[i].sha256)});
 }URL.revokeObjectURL(url);return {results,sourceBytes:manifest.sourceBytes,gzipBytes:manifest.gzipBytes};
}"""
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True,executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  try:
   pg=await b.new_page();await pg.goto(BASE+'M11-PREVIEW.txt');r=await pg.evaluate(JS)
   assert not r.get('unsupported') and all(x['exact'] for x in r['results']),r
   (LAB/'browser-results.json').write_text(json.dumps(r,indent=2));print({**r,'results':[{k:v for k,v in x.items() if k!='hashes'} for x in r['results']]},flush=True)
  finally:await b.close()
if __name__=='__main__':
 try:asyncio.run(main())
 finally:srv.shutdown()
