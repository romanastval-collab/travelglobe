/* Exact original and candidate route helpers, real CPU Canvas raster.
 * Synthetic geometry incl. occlusion, seam and clipping; not physical FPS. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createCanvas}=require('@napi-rs/canvas'),{createHash}=require('node:crypto');
const dirs=[process.argv[2],process.argv[3]].map(x=>path.resolve(x));
const src=dirs.map(root=>{const app=fs.readFileSync(path.join(root,'js/app.js'),'utf8'),theme=fs.readFileSync(path.join(root,'js/theme.js'),'utf8');let a=app.indexOf('function routePts(ctx, pts) {');if(a<0)a=app.indexOf('function strokePts(ctx, pts) {');const b=app.indexOf('// v298/v309:',a),c=app.indexOf('function silkPts(ctx, fr, color, alpha, w) {'),d=app.indexOf('// v115: маршруты',c);
 assert(a>=0&&b>a&&c>=0&&d>c);const tok=theme.match(/  silk: (\{[^\n]+\}),/)[1],r=theme.slice(theme.indexOf('  routeStyle: {'),theme.indexOf('  globe: {',theme.indexOf('  routeStyle: {'))).trim().replace(/,$/,'');return {code:app.slice(a,b)+app.slice(c,d),tokens:`const ACCENT='#9B6BFF';({silk:${tok},${r}})`}});
function render(i,style,scene,dpr,alpha,hot,many=1){
 const w=260,h=120,canvas=createCanvas(w*dpr,h*dpr),n=canvas.getContext('2d'),counts={};
 const ctx=new Proxy(n,{get(t,k){const v=t[k];return typeof v==='function'?(...a)=>{counts[k]=(counts[k]||0)+1;return v.apply(t,a)}:v},set(t,k,v){t[k]=v;return true}});
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle=scene==='snow'?'#F0F2F4':'#080A12';ctx.fillRect(0,0,w,h);ctx.lineCap='round';ctx.lineJoin='round';ctx.lineDashOffset=2.3;
 if(scene==='clip'){ctx.beginPath();ctx.rect(20,15,200,90);ctx.clip();ctx.translate(3.2,1.8);ctx.rotate(.04)}
 const map=scene==='seam';const f=vm.runInNewContext(src[i].tokens);f.silk.style=style;
 let fr=Array.from({length:51},(_,j)=>[12+j*4.6,18+55*Math.sin(j/50*Math.PI),scene!=='occlusion'||j<23||j>26]);
 if(map)fr=fr.map(([x,y,v],j)=>[j<26?x:x-140,y,v]); // visible discontinuity > R*pi
 if(scene==='empty')fr=[];
 if(scene==='one-point')fr=fr.slice(0,1);
 if(scene==='all-hidden')fr=fr.map(([x,y])=>[x,y,false]);
 const grad=ctx.createLinearGradient(12,18,242,18);grad.addColorStop(0,f.silk.from);grad.addColorStop(.54,f.silk.route);grad.addColorStop(1,'#FFFFFF');
 const code=src[i].code+`\nfor(let r=0;r<many;r++){silkPts(ctx,fr,color,alpha,TH.silk.w+hot);if(r+1<many)ctx.translate(0,.35);}`;
 vm.runInNewContext(code,{ctx,TH:f,fr,color:grad,alpha,hot,many,globe:map?{mapMode:true,R:35}:null});
 const pixels=()=>createHash('sha256').update(n.getImageData(0,0,canvas.width,canvas.height).data).digest('hex');
 const hash=pixels(),drawCounts={...counts};const state={lineWidth:ctx.lineWidth,alpha:ctx.globalAlpha,dash:ctx.getLineDash(),dashOffset:ctx.lineDashOffset};
 // Verify path left by helper remains identical: another stroke on same path.
 ctx.strokeStyle='#13B3E3';ctx.globalAlpha=.6;ctx.stroke();const pathHash=pixels();
 return {hash,pathHash,counts:drawCounts,state};
}
const rows=[];for(const style of ['silk','thread','glow','dash'])for(const scene of ['snow','ocean','occlusion','seam','clip','empty','one-point','all-hidden'])for(const dpr of [1,2,3]){
 const a=render(0,style,scene,dpr,.77,.45),b=render(1,style,scene,dpr,.77,.45);assert.equal(a.hash,b.hash,[style,scene,dpr,'pixel']);assert.equal(a.pathHash,b.pathHash,[style,scene,dpr,'path']);assert.deepEqual(a.state,b.state);assert.equal(a.counts.stroke,b.counts.stroke);assert(b.counts.beginPath<a.counts.beginPath);rows.push({style,scene,dpr,pixelExact:true,stroke:a.counts.stroke,pathBefore:a.counts.beginPath-(scene==='clip'?1:0),pathAfter:b.counts.beginPath-(scene==='clip'?1:0),lineBefore:a.counts.lineTo||0,lineAfter:b.counts.lineTo||0});}
const stress=[];for(const style of ['silk','thread','glow','dash']){const a=render(0,style,'occlusion',3,.5,0,50),b=render(1,style,'occlusion',3,.5,0,50);assert.equal(a.hash,b.hash);assert.equal(a.pathHash,b.pathHash);assert.equal(a.counts.stroke,b.counts.stroke);stress.push({style,paths:50,stroke:a.counts.stroke,pathBefore:a.counts.beginPath,pathAfter:b.counts.beginPath,lineBefore:a.counts.lineTo,lineAfter:b.counts.lineTo});}
const out={status:'exact CPU raster not Chrome/Metal/Safari or speed measurement',rasterCases:rows.length,stressCases:stress.length,rows,stress};if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(out,null,2),{flag:'wx'});console.log(JSON.stringify({status:out.status,rasterCases:out.rasterCases,stressCases:out.stressCases,stress},null,2));
