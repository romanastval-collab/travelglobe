import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const root=path.resolve(process.argv[2]);globalThis.window={};globalThis.location={search:''};globalThis.document={hidden:false,querySelector:()=>null,documentElement:{style:{setProperty(){}},dataset:{},classList:{contains:()=>false}}};
const {m12kTarget,m12kZeroReliefWake}=await import(pathToFileURL(path.join(root,'js/fields.js')));
const base={w:393,h:852,dpr:3,step:1};const ok=[],skip=[];
for(const [w,h,dpr,step] of [[393,852,3,1],[440,956,3,1],[160,320,1,1],[1920,1080,2,1],[1600,3200,2,1],[1024,2000,2,.75],[375,812,2.5,.67],[320,640,1.25,1]]){
 const s=Math.min(2,dpr,3000/Math.max(w,h))*step;const expect={w:Math.round(w*s),h:Math.round(h*s)};
 assert.deepEqual(m12kTarget({w,h,dpr,step}),expect);ok.push({w,h,dpr,step,target:expect});
}
for(const [key,value] of [['standalone',true],['hidden',true],['initial',false],['ordinary',false],['main',false],['layoutStable',false],['scale',1.25],['w',NaN],['h',Infinity],['w',1],['h',0],['dpr',0],['step',0],['step',1.5]]){assert.equal(m12kTarget({...base,[key]:value}),null,key);skip.push(key+':'+value)}
for(const [height,hw,enabled,expected] of [[true,0,true,true],[true,0,false,false],[false,0,true,false],[true,.0001,true,false],[true,1,true,false],[true,-.01,true,false],[true,NaN,true,false]])assert.equal(m12kZeroReliefWake(height,hw,enabled),expected);
const code=fs.readFileSync(path.join(root,'js/fields.js'),'utf8');const a=code.indexOf("if(hq.get('m12kbuffer')"),b=code.indexOf("const gl = this.gl = c.getContext",a);assert(a>=0&&b>a);const block=code.slice(a,b);assert(block.includes('!this.initEpoch'));assert(block.includes("localStorage.getItem('world-view')!=='map'"));assert(block.includes('!navigator.serviceWorker?.controller'));assert(block.includes('prefers-reduced-motion'));assert(block.includes('c.width!==target.w'));assert(block.includes('c.height!==target.h'));assert(!block.includes('c.style.'));assert(code.includes('if (c.width !== CW || c.height !== CH)'));assert(code.indexOf("gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);\n    if(jProf)performance.mark('w-m12j-gl-submit-end');")<code.indexOf("performance.mark('w-m12k-full-submitted'"));console.log(JSON.stringify({status:'PASS',exactTargets:ok,skipped:skip,zeroReliefWakeCases:7,realDrawAuthoritative:true,traceAfterDraw:true},null,2));
