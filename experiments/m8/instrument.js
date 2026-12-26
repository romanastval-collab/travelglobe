/* Test-only. Counts texture storage, excludes driver overhead, CPU bitmaps and canvas compositor memory. */
(()=>{
 const stats={contexts:0,textureBytes:0,peakBytes:0,alloc:0,tableDefines:0,tableUpdates:0,bgResets:0,canvasResets:0,long:[]};
 const states=new Map();
 function get(gl){let s=states.get(gl);if(!s){s={unit:gl.TEXTURE0,bound:new Map(),textures:new Map()};states.set(gl,s);stats.contexts++}return s}
 function recalc(){let n=0;for(const s of states.values())for(const t of s.textures.values())for(const b of t.levels.values())n+=b;stats.textureBytes=n;stats.peakBytes=Math.max(stats.peakBytes,n)}
 function bpp(gl,fmt,type){const c=fmt===gl.RGBA?4:fmt===gl.RGB?3:fmt===gl.LUMINANCE_ALPHA?2:1;return type===gl.UNSIGNED_BYTE?c:type===gl.FLOAT?4*c:2}
 const p=WebGLRenderingContext.prototype;
 function wrap(n,fn){const orig=p[n];p[n]=function(...a){const ret=orig.apply(this,a);fn(this,a,ret);return ret}}
 wrap('activeTexture',(gl,a)=>{get(gl).unit=a[0]});
 wrap('bindTexture',(gl,a)=>{if(a[0]===gl.TEXTURE_2D)get(gl).bound.set(get(gl).unit,a[1])});
 wrap('texImage2D',(gl,a)=>{
  const s=get(gl),tex=s.bound.get(s.unit);if(!tex||a[0]!==gl.TEXTURE_2D)return;
  let w,h,fmt,type;if(a.length===9){w=a[3];h=a[4];fmt=a[6];type=a[7]}
  else if(a.length===6){w=a[5]?.width;h=a[5]?.height;fmt=a[3];type=a[4]}
  if(!Number.isFinite(w*h))return;
  let t=s.textures.get(tex);if(!t){t={levels:new Map(),w:0,h:0,bpp:0};s.textures.set(tex,t)}
  const b=bpp(gl,fmt,type);if(a[1]===0){t.w=w;t.h=h;t.bpp=b}
  t.levels.set(a[1],w*h*b);stats.alloc++;
  if((w===6&&h===3)||(w===18&&h===9))stats.tableDefines++;
  recalc();
 });
 wrap('texSubImage2D',(gl,a)=>{const s=get(gl),t=s.textures.get(s.bound.get(s.unit));if(t&&((t.w===6&&t.h===3)||(t.w===18&&t.h===9)))stats.tableUpdates++});
 wrap('generateMipmap',(gl,a)=>{const s=get(gl),t=s.textures.get(s.bound.get(s.unit));if(!t||a[0]!==gl.TEXTURE_2D)return;let w=t.w,h=t.h,l=0;while(w>1||h>1){w=Math.max(1,w>>1);h=Math.max(1,h>>1);t.levels.set(++l,w*h*t.bpp)}recalc()});
 wrap('deleteTexture',(gl,a)=>{get(gl).textures.delete(a[0]);recalc()});
 for(const dim of ['width','height']){
  const d=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,dim);
  Object.defineProperty(HTMLCanvasElement.prototype,dim,{...d,set(v){stats.canvasResets++;if(this===window._dbg?.globe?._bgc?.cv)stats.bgResets++;d.set.call(this,v)}});
 }
 try{new PerformanceObserver(l=>{for(const e of l.getEntries())stats.long.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({type:'longtask',buffered:true})}catch{}
 window.__m8Stats=stats;
 window.__m8Reset=()=>{stats.peakBytes=stats.textureBytes;stats.alloc=stats.tableDefines=stats.tableUpdates=stats.bgResets=stats.canvasResets=0;stats.long=[]};
})();
