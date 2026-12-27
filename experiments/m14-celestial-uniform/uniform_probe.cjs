/* Execute the exact two source setters and the original cache method against
 * a mock GL. State changes and fresh restored context; not actual WebGL QA. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=process.argv[2],results=[];
for(const variant of ['night-frost-guard','night-packed-uniform']){
 const s=fs.readFileSync(path.join(dir,variant,'js/fields.js'),'utf8'),packed=variant==='night-packed-uniform';
 const cache=s.slice(s.indexOf('  m12fSetUniform(l,n,a,b,c,d){'),s.indexOf('  draw(ctx, g) {'));
 const constants=packed?s.match(/const m14FrostNight=.+?;\n/)[0]:'';
 const setter=packed?s.match(/\{const fr=g\._frost\?m14FrostNight:.*?;\}/)[0]:s.match(/\(this\.m12fUniforms\?this\.m12fSetUniform\(u\.uFr,1, g\._frost \? 1 : 0\):gl\.uniform1f\(u\.uFr, g\._frost \? 1 : 0\)\);/)[0];
 const fsSource=s.match(/const U = \[.*?\];/)[0];
 assert.equal((fsSource.match(/'uFr'/g)||[]).length,1);
 const C=new Function(constants+'return class { '+cache+' setFrost(gl,u,g){'+setter+'}}')();
 for(const enabled of [false,true]){
   const glCalls=[],gl={uniform1f:(l,...v)=>glCalls.push([l,...v]),uniform4f:(l,...v)=>glCalls.push([l,...v])},obj=new C();
   Object.assign(obj,{gl,m12fUniforms:enabled});
   for(const generation of [1,2]){
     // The real initialization resets the Map; a new program gets a new location.
     obj.m12fUniformCache=new Map();obj.m12fUniformSent=0;obj.m12fUniformSkipped=0;
     const loc='context-'+generation,start=glCalls.length,states=[0,0,1,1,0,0,1,0];
     for(const state of states){
       obj.setFrost(gl,{uFr:loc},{_frost:!!state});
       assert.deepEqual(glCalls.at(-1),[loc,...(packed?(state?[.57,.48,.31,1]:[.52,.44,.30,1.085]):[state])]);
     }
     assert.equal(glCalls.length-start,enabled?5:8);
     if(enabled){assert.equal(obj.m12fUniformSent,5);assert.equal(obj.m12fUniformSkipped,3);}
     results.push({variant,enabled,generation,states:states.length,uploads:glCalls.length-start,components:packed?4:1});
   }
 }
}
fs.writeFileSync(process.argv[3],JSON.stringify(results,null,2));console.log('uniform state/cache/restore sequences:',results.length);
