/* Reuse the pinned source extraction and strict native raster assertions, only
 * change optical candidate names. The combined view is a separate review. */
const fs=require('node:fs'),path=require('node:path');
const previous=path.resolve(__dirname,'../m14-celestial');
let s=fs.readFileSync(path.join(previous,'raster.cjs'),'utf8');
s=s.replaceAll("'comet-tail'","'comet-premium'").replaceAll("'sky-depth'","'sky-premium'").replaceAll("'halo-shell'","'halo-premium'");
s=s.replaceAll('halo-shell.json','halo-premium.json');
// Preserve the job name separately from the variant. All other tests and
// their paired SHA, operations, dimensions and parallax assertions stay intact.
s=s.replace("const result={status:",`
 if(idx===0 && job==='comet-native'){
   for(const v of ['control','integrated-review-only']){
     const f=await sky(v,...configs[0]);f.g.textured=false;f.probe.reset('D');
     save(f.field,'review-stars-'+v);
     for(let n=0;n<3;n++){f.probe.sample(n,.45);save(f.trail,'review-comet-'+v+'-'+n);fs.writeFileSync(path.join(out,'review-comet-'+v+'-'+n+'.json'),JSON.stringify(f.trail.style));}
     dispose(f);
   }
 }
 if(idx===0 && job==='halo-premium'){
   for(const v of ['control','integrated-review-only'])for(const skin of ['g','b']){
      const [w,h,dpr]=configs[0],el=surface();el.width=w*dpr;el.height=h*dpr;
      const ctx=el.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
      mk(v,skin,'D').render(ctx,Math.min(w,h)*.44,w/2,h/2,'#6F8DFF');
      save(el,'review-halo-'+skin+'-'+v);el.width=el.height=1;
   }
 }
 const result={status:`);
new Function('require','process','__dirname',s)(require,process,previous);
