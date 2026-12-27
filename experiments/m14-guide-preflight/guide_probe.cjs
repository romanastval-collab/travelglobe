/* Guide star JS geometry/opacity on native Canvas under mocked DOM, not browser CSS. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let s=fs.readFileSync(path.join(__dirname,'../m14-visual/raster_checks.cjs'),'utf8');
s=s.slice(0,s.indexOf('async function main(){')).replace('&m12jcomet=1','');
s=s.replace('const probe=window.__m4SkyProbe;assert(probe);','const probe=window.__m4SkyProbe;');
s=s.replace('return {field,trail,probe,g,document,reduced,classes,rafs,tick,launch};','return {field,trail,probe,g,document,reduced,classes,rafs,tick,launch,lights};');
const {sky}=new Function('require','process',s+'\nreturn {sky}')(require,process);
const configs=[[393,852,3],[852,393,3],[375,667,1],[430,932,2]];
const pts=[[7,21],[87,18],[5,51],[95,53],[21,59],[78,59],[30,8],[69,9]];
const near=(a,b)=>Math.abs(a-b)<1e-8,wrap=(a,m)=>((a%m)+m)%m,smooth=x=>Math.max(0,Math.min(1,x))**2*(3-2*Math.max(0,Math.min(1,x)));
function state(f,w,h){return f.lights.map((el,i)=>{
 const parts=el.style.transform.match(/^translate3d\(([-.\deE+]+)px,([-.\deE+]+)px,0\)$/);assert(parts);
 return {x:pts[i][0]*w/100+ +parts[1],y:pts[i][1]*h/100+ +parts[2],hidden:el.hidden,opacity:+el.style.opacity};
});}
function eq(a,b){assert(near(a.x,b.x)&&near(a.y,b.y),[a,b]);}
const output=[];
(async()=>{
 for(const cfg of configs)for(const variant of ['control','sky-safe','main-v411']){
   const [w,h,dpr]=cfg,f=await sky(variant,...cfg),r=f.g.R;
   const anchor={x:w/2+Math.min(w*.36,r*.84),y:Math.max(54,h/2-r*1.13)};
   const normal=state(f,w,h),guide=normal[1];eq(guide,anchor);
   assert(!guide.hidden&&guide.opacity>Math.max(...normal.filter((_,i)=>i!==1).map(x=>x.opacity)),[cfg,variant,normal]);
   // Zoom without moving camera: never re-anchor or change relative x/y.
   f.g.k=1.12;f.g.checkSky(w/2,h/2,r*1.12,false);
   const zoom=state(f,w,h)[1];eq(zoom,guide);
   assert(near(zoom.opacity,smooth((Math.hypot(anchor.x-w/2,anchor.y-h/2)-r*1.12-2)/14)));
   f.g.k=4;f.g.checkSky(w/2,h/2,r*4,false);assert(f.lights[1].hidden);
   f.g.k=1;f.g.checkSky(w/2,h/2,r,false);assert.deepEqual(state(f,w,h),normal);
   // Longitude wrap and reduced-motion behavior in actual JS, no style override.
   const old=f.g.lon0,lat=f.g.lat0;let sx=0;
   const offset=variant==='main-v411'?.04:.037;
   for(const lon of [179,-179,-160,old]){
     const delta=((f.g.lon0-lon+540)%360+360)%360-180;
     sx+=delta*r*Math.PI/180*Math.max(.25,Math.cos(lat*Math.PI/180));
     f.g.lon0=lon;f.g.checkSky(w/2,h/2,r,false);
     eq(state(f,w,h)[1],{x:wrap(anchor.x+sx*offset,w),y:anchor.y});
   }
   const preReduced=state(f,w,h)[1];f.reduced.matches=true;f.g.lon0+=30;
   f.g.checkSky(w/2,h/2,r,false);eq(state(f,w,h)[1],preReduced);
   // Map transition currently handled differently; assert the separate safety
   // derivative, record original JS without asserting CSS-visible behavior.
   f.g.checkSky(w/2,h/2,r,true);const mapHidden=f.lights[1].hidden;
   if(variant==='sky-safe')assert(mapHidden);
   f.g.checkSky(w/2,h/2,r,false);assert(!f.lights[1].hidden);
   // Resize re-anchors guide for the new viewport. Parallax remains in place.
   const nw=h,nh=w,nr=Math.min(nw,nh)*.44;
   globalThis.innerWidth=nw;globalThis.innerHeight=nh;
   f.g.cx=nw/2;f.g.cy=nh/2;f.g.R=nr;f.g.checkSky(nw/2,nh/2,nr,false);
   eq(state(f,nw,nh)[1],{x:wrap(nw/2+Math.min(nw*.36,nr*.84)+sx*offset,nw),y:Math.max(54,nh/2-nr*1.13)});
   output.push({variant,cfg,normal,zoom,deepZoomHidden:true,returnExact:true,wrappedPoses:4,reducedMotionStatic:true,mapHidden,resizeAnchorCorrect:true});
   f.probe?.stop();f.field.width=f.field.height=f.trail.width=f.trail.height=1;
 }
 fs.writeFileSync(process.argv[3],JSON.stringify({status:'source-geometry-only-not-browser',rows:output},null,2));
 console.log('guide sequences:',output.length,'map hidden by JS:',output.filter(x=>x.mapHidden).length);
})().catch(e=>{console.error(e);process.exitCode=1});
