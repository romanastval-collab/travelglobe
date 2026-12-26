// Actual M12 worker code, Node native gzip/streams/crypto and real decoded fixture.
// Canvas/CacheStorage/worker messages are mocks: not browser or GPU timing.
import fs from 'node:fs';
import vm from 'node:vm';
import {performance} from 'node:perf_hooks';
import {webcrypto,createHash} from 'node:crypto';
const [preview,fixture,results]=process.argv.slice(2);
const src=fs.readFileSync(preview+'/img/fv4/base.webp');
const blocks=JSON.parse(fs.readFileSync(preview+'/img/fv4/blocks.json'));
const source=fs.readFileSync(preview+'/js/fields-worker.js','utf8');
const report={scope:'Node native streams/crypto, Pillow-decoded real data, mocked worker/canvas/cache; no GPU or native browser timing',checks:[]};
const check=(n,ok)=>{report.checks.push({name:n,pass:!!ok});if(!ok)throw Error(n);};
const sha=a=>createHash('sha256').update(a).digest('hex');
const map=new Map();
const cache={match:async k=>map.get(k)?.clone(),put:async(k,r)=>map.set(k,r.clone()),delete:async k=>map.delete(k)};
let outputs=[], receiver, seqPending=0,maxPending=0,delayAck=false,failPut=false;
const self={location:{href:'https://test.invalid/travelglobe/js/fields-worker.js'},caches:true,CompressionStream,DecompressionStream,OffscreenCanvas:true,
 postMessage(m,transfers=[]){outputs.push(m);if(m.m11piece){seqPending++;maxPending=Math.max(maxPending,seqPending);if(!delayAck){queueMicrotask(()=>{seqPending--;self.onmessage({data:{id:m.id,m11ack:m.m11piece.seq}});});}}receiver?.(m);}};
const arr=[];
for(let half=0;half<2;half++)for(let kind=0;kind<2;kind++)arr.push(fs.readFileSync(fixture+'/'+half+'-'+kind+'.rgba'));
const sourceHashes=[];
for(let half=0;half<2;half++){const e=blocks.pk.base['b'+half];for(let i of [0,2])sourceHashes.push(sha(src.subarray(e[i],e[i]+e[i+1])));}
const ctx=vm.createContext({self,caches:{open:async()=>cache},crypto:webcrypto, navigator:{userAgent:'Node fixture browser'},
 Blob,Response,URL,CompressionStream,DecompressionStream,Uint8Array,Uint8ClampedArray,Uint32Array,ArrayBuffer,Map,Set,Promise,JSON,Number,Error,console,setTimeout,clearTimeout,
 OffscreenCanvas:class{getContext(){let im,y;return {drawImage(a,x,yy){im=a;y=yy;},getImageData(){return {data:new Uint8ClampedArray(arr[im.idx].subarray(y*2048*4,(y+512)*2048*4))};}}}},
 createImageBitmap:async blob=>{const idx=sourceHashes.indexOf(sha(Buffer.from(await blob.arrayBuffer())));if(idx<0)throw Error('fixture');return {idx,width:2048,height:2048,close(){}};}
});
vm.runInContext(source,ctx);
const run=(expr)=>vm.runInContext(expr,ctx);
const build=async()=>{outputs=[];await self.onmessage({data:{id:-12,m12build:true,buf:src.buffer.slice(src.byteOffset,src.byteOffset+src.length),blocks}});return outputs.at(-1);};
const key=i=>run('m12Key('+JSON.stringify(i)+')');
const t0=performance.now();const b=await build();check('build eight exact strips',b.m12built?.strips===8&&b.m12built.bytes<=5*1024*1024);
report.hydrationMs=+(performance.now()-t0).toFixed(1);report.cacheBytes=b.m12built.bytes;
check('marker after all eight strips',map.size===9&&!!map.get(key('manifest')));
const repeat=await build();check('idempotent hydrate',repeat.m12built?.already===true);
const manifest=JSON.parse(await map.get(key('manifest')).clone().text());
const runRead=async id=>{outputs=[];seqPending=0;maxPending=0;const start=performance.now();await self.onmessage({data:{id,m11stream:true,m12cache:true}});return {messages:outputs.slice(),ms:+(performance.now()-start).toFixed(1)};};
for(let h=0;h<2;h++){
 const r=await runRead(-h-1);check('cache complete half '+h,r.messages.at(-1)?.m12hit===true&&r.messages.filter(m=>m.m11piece).length===4);
 check('ACK one outstanding half '+h,maxPending===1);
 for(const m of r.messages.filter(m=>m.m11piece)){
   const {seq,rgba}=m.m11piece;const a=arr[h*2].subarray(seq*512*2048*4,(seq+1)*512*2048*4),g=arr[h*2+1].subarray(seq*512*2048*4,(seq+1)*512*2048*4);
   const expected=Buffer.from(a);for(let i=0;i<expected.length;i+=4){expected[i+1]=expected[i+1]>127?255:Math.min(g[i],254);expected[i+3]=0;}
   check('RGBA byte exact '+h+'/'+seq,sha(Buffer.from(rgba))===sha(expected));
 }
 report['readHalf'+h+'Ms']=r.ms;
}
const preserved=map.get(key(1));map.set(key(1),new Response(new Uint8Array(64)));
const repaired=await build();check('explicit hydration repairs corrupt strip',repaired.m12built?.strips===8&&map.size===9);
check('repaired strip exact compressed bytes',sha(Buffer.from(await map.get(key(1)).clone().arrayBuffer()))===sha(Buffer.from(await preserved.clone().arrayBuffer())));
const saved=map.get(key(1));
map.delete(key(1));let r=await runRead(-1);check('missing strip after partial returns error',r.messages.filter(m=>m.m11piece).length===1&&/missing/.test(r.messages.at(-1).err));
map.set(key(1),new Response(new Uint8Array(manifest.strips[1].bytes)));r=await runRead(-1);check('corrupt stripe rejected',/integrity/.test(r.messages.at(-1).err));map.set(key(1),saved);
const savedManifest=map.get(key('manifest'));map.delete(key('manifest'));r=await runRead(-1);check('missing marker rejects without strip',r.messages.length===1&&/missing/.test(r.messages[0].err));map.set(key('manifest'),savedManifest);
const bad=structuredClone(manifest);bad.ua='other browser';map.set(key('manifest'),new Response(JSON.stringify(bad)));r=await runRead(-1);check('browser mismatch rejected',/manifest/.test(r.messages[0].err));map.set(key('manifest'),savedManifest);
const short=await new Response(new Blob([new Uint8Array(20)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
ctx.short=short;let err=await run('m12Gunzip(short).then(()=>null,e=>e.message)');check('short output rejected',/short/.test(err));
const oversized=await new Response(new Blob([new Uint8Array(2048*512*3+1)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
ctx.oversized=oversized;err=await run('m12Gunzip(oversized).then(()=>null,e=>e.message)');check('oversized gzip bounded',/overflow/.test(err));
delayAck=true;outputs=[];seqPending=0;
receiver=m=>{if(m.m11piece)queueMicrotask(()=>self.onmessage({data:{id:-1,m11cancel:true}}));};
await self.onmessage({data:{id:-1,m11stream:true,m12cache:true}});check('cancel during ACK stops further stripes',outputs.filter(m=>m.m11piece).length===1&&/cancel/.test(outputs.at(-1).err));receiver=null;delayAck=false;
map.clear();const origPut=cache.put;cache.put=async(k,r)=>{if(k===key(2))throw Error('quota');return origPut(k,r);};const failed=await build();check('quota error leaves no marker/no partial cache',/quota/.test(failed.err)&&map.size===0);cache.put=origPut;
fs.writeFileSync(results,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({checks:report.checks.length,bytes:report.cacheBytes,hydrationMs:report.hydrationMs,read0:report.readHalf0Ms,read1:report.readHalf1Ms}));
