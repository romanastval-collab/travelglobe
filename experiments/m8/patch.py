"""M8 opt-in exact renderer work avoidance. No quality, texture, or FPS cap changes."""
FLAG="""const M8_PERF_DEFAULT=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m8perf')==='1';
const m8Perf=()=>typeof window==='undefined'?M8_PERF_DEFAULT:(window.__m8Perf??M8_PERF_DEFAULT);
"""
def globe(s):
 a='const D2R = Math.PI / 180;';assert s.count(a)==1
 s=s.replace(a,FLAG+a)
 a="""          bc.cv.width = ctx.canvas.width; bc.cv.height = ctx.canvas.height;
          const c2 = bc.cv.getContext('2d'); c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.clearRect(0, 0, this.w, this.h);
          this.drawBack(c2, R, cx, cy); bc.key = ckey;"""
 b="""          if(m8Perf()){
            // Preserve a same-size backing store during zoom/layout. Save/restore
            // keeps the context pristine; clear the entire physical pixel area.
            if(bc.cv.width!==ctx.canvas.width)bc.cv.width=ctx.canvas.width;
            if(bc.cv.height!==ctx.canvas.height)bc.cv.height=ctx.canvas.height;
            const c2=bc.cv.getContext('2d');
            c2.save();
            try{
              c2.setTransform(1,0,0,1,0,0);c2.clearRect(0,0,bc.cv.width,bc.cv.height);
              c2.setTransform(dpr,0,0,dpr,0,0);this.drawBack(c2,R,cx,cy);
            }finally{c2.restore();}
            bc.key=ckey;
          }else{
            bc.cv.width = ctx.canvas.width; bc.cv.height = ctx.canvas.height;
            const c2 = bc.cv.getContext('2d'); c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.clearRect(0, 0, this.w, this.h);
            this.drawBack(c2, R, cx, cy); bc.key = ckey;
          }"""
 assert s.count(a)==1;s=s.replace(a,b)
 return s

def sky(s):
 a='const clamp=x=>';assert s.count(a)==1;s=s.replace(a,FLAG+a)
 a="""   const dot=(a,b,radius,alpha,color)=>{
     const k=smooth((Math.hypot(a-x,b-y)-r-4)/18);
     if(!k||b>y+r+45)return;"""
 b="""   const fast=m8Perf(), inner2=(r+4)**2,outer2=(r+22)**2;
   const dot=(a,b,radius,alpha,color)=>{
     let k;
     if(fast){
       if(b>y+r+45)return;
       const dx=a-x,dy=b-y,d2=dx*dx+dy*dy;
       // Conservative epsilon: retain original arithmetic at both boundaries.
       if(d2<inner2-.000001)return;
       k=d2>outer2+.000001?1:smooth((Math.hypot(dx,dy)-r-4)/18);
     }else k=smooth((Math.hypot(a-x,b-y)-r-4)/18);
     if(!k||b>y+r+45)return;"""
 assert s.count(a)==1;return s.replace(a,b)
def fields(s):
 a='const LIGHTS = true;';assert s.count(a)==1;s=s.replace(a,FLAG+a)
 a="      this.tTab = this.mk(2);"
 assert s.count(a)==1;s=s.replace(a,"      this.m8Tables=null;\n"+a)
 a="""    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tTab); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 6, 3, 0, gl.RGBA, gl.UNSIGNED_BYTE, T);
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.tTab2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 18, 9, 0, gl.RGBA, gl.UNSIGNED_BYTE, T2);"""
 b="""    if(m8Perf()){
      // Upload only changed table bytes, without re-specifying texture storage.
      // First call per context (and after an A control) defines both textures.
      const prev=this.m8Tables;
      const put=(unit,tex,w,h,data,old)=>{
        gl.activeTexture(unit);gl.bindTexture(gl.TEXTURE_2D,tex);
        if(!old){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);return data.slice();}
        let changed=false;
        for(let i=0;i<data.length;i++)if(data[i]!==old[i]){changed=true;break;}
        if(changed){gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);old.set(data);}
        return old;
      };
      this.m8Tables=[put(gl.TEXTURE2,this.tTab,6,3,T,prev?.[0]),put(gl.TEXTURE6,this.tTab2,18,9,T2,prev?.[1])];
    }else{
      this.m8Tables=null;
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tTab); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 6, 3, 0, gl.RGBA, gl.UNSIGNED_BYTE, T);
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.tTab2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 18, 9, 0, gl.RGBA, gl.UNSIGNED_BYTE, T2);
    }"""
 assert s.count(a)==1;return s.replace(a,b)

def ocean(s):
 """Only prewarm L2 if existing viewport sampling finds L2 content.
 The original movement/placement allocation is untouched; no changed L2 threshold.
 """
 a="const LIGHTS = true;";assert s.count(a)==1
 s=s.replace(a,"const M8_OCEAN_DEFAULT=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m8ocean')==='1';\nconst m8Ocean=()=>typeof window==='undefined'?M8_OCEAN_DEFAULT:(window.__m8Ocean??M8_OCEAN_DEFAULT);\n"+a)
 a="    if (!this.at2 && g.k >= 6 && !g.moving && !g.interacting && this.have2 && this.have2.size) this.alloc(2);"
 b="""    const prewarm2=!this.at2&&g.k>=6&&!g.moving&&!g.interacting&&this.have2&&this.have2.size;
    const selective2=m8Ocean()&&prewarm2;
    if(prewarm2&&!selective2)this.alloc(2);"""
 assert s.count(a)==1;s=s.replace(a,b)
 a="if (L2) { const k2 ="
 assert s.count(a)==1;s=s.replace(a,"if (L2 || selective2) { const k2 =")
 a="    for (const k of want.keys()) pre.delete(k); for (const k of want2.keys()) pre2.delete(k);"
 b="""    // Reuse the exact current viewport and 35% prefetch-ring samples.
    // Allocate before queuing eligible blocks, as in the original path.
    if(selective2&&(want2.size||pre2.size))this.alloc(2);
    // Keep original bandwidth/decode threshold (L2 starts at k8).
    if(!L2){want2.clear();pre2.clear();}
"""+a
 assert s.count(a)==1;s=s.replace(a,b)
 return s
