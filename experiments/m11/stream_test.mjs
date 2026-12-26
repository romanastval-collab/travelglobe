/** Protocol audit on actual worker implementation, mocked tiny pixel data.
 * Tests sequencing/cancel and RGB rule, not browser decode or GPU. */
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const script=fs.readFileSync(process.argv[2]+'/js/fields-worker.js','utf8');
const posted=[],closed=[];let lastSource=0;
class Canvas{
 getContext(){return {drawImage(im){lastSource=im.kind;},getImageData(){return {data:new Uint8ClampedArray(lastSource===1?[10,255,31,255,72,0,9,255]:[98,98,98,255,254,254,254,255])}}}}
}
let n=0;
const self={postMessage(m){posted.push(structuredClone(m));}};
const context=vm.createContext({self,createImageBitmap:async()=>{const id=++n;return {width:2048,height:2048,kind:id%2?1:2,close(){closed.push(id)}}},OffscreenCanvas:Canvas,Blob,Uint32Array,Uint8Array,Uint8ClampedArray,setTimeout,clearTimeout,Map,Set,Math,Error});
vm.runInContext(script,context);
const tick=()=>new Promise(r=>setImmediate(r));
const input=id=>({id,parts:[{buf:new ArrayBuffer(4)},{buf:new ArrayBuffer(4)}],m10cpu:true,m11stream:true});
const run=self.onmessage;
const send=async(data)=>{await run({data});await tick();};
let p=run({data:input(-1)});await tick();
assert.equal(posted.length,1);assert.equal(posted[0].m11piece.seq,0);
assert.deepEqual([...new Uint8Array(posted[0].m11piece.rgba)],[10,255,31,0,72,254,9,0]);
await send({id:-1,m11ack:1});assert.equal(posted.length,1);
for(let i=0;i<4;i++){await send({id:-1,m11ack:i});if(i<3){assert.equal(posted.length,i+2);assert.equal(posted.at(-1).m11piece.seq,i+1);}}
await p;assert.equal(posted.at(-1).m11done,4);assert.equal(closed.length,2);
let base=posted.length;p=run({data:input(-2)});await tick();assert.equal(posted.length,base+1);await send({id:-2,m11cancel:true});await p;
assert.equal(posted.length,base+2);assert.match(posted.at(-1).err,/cancelled/);assert.equal(closed.length,4);
// Cancel while first image decode await is pending (before first transfer).
base=posted.length;p=run({data:input(-3)});await send({id:-3,m11cancel:true});await p;
assert.equal(posted.length,base+1);assert.match(posted.at(-1).err,/cancelled/);assert.equal(closed.length,5);
// Worker still accepts later valid stream after cancellation.
base=posted.length;p=run({data:input(-4)});await tick();for(let i=0;i<4;i++)await send({id:-4,m11ack:i});await p;assert.equal(posted.length,base+5);assert.equal(posted.at(-1).m11done,4);assert.equal(closed.length,7);
console.log(JSON.stringify({passed:true,checks:['RGB lake/gray/alpha','one outstanding strip','ignore wrong ACK','4 contiguous ACKs','cancel during strip','cancel before decode completes','reuse after cancel'],closed:closed.length}));
