"""Actual sky401 render A/B, opt-in B; unchanged paths/schedule/occlusion.
Controls are only in the isolated experiment and never shipped to Main.
"""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def render(s):
    def rep(a,b):
        nonlocal s
        assert s.count(a)==1,a[:120]
        s=s.replace(a,b)
    rep(" const offsets=[.036,.04,.018,.035,.021,.029,.022,.03];",
        """ const offsets=[.036,.04,.018,.035,.021,.029,.022,.03];
 let m4TestMotion=false;
 const defaultSkyB=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m4sky')==='B';
 const polished=()=>window.__m4Sky==='B'||(window.__m4Sky==null&&defaultSkyB);
 const nearOffsets=[.026,.037,.020,.027,.023,.025,.022,.025];
 // B: separate depth tiers, far field almost fixed, medium points quieter.
 const tiers=()=>polished()?[.0025,.022,nearOffsets]:[.006,.04,offsets];""")
    rep("const state=[key,sx,sy,g.textured].join('/');","const state=[key,sx,sy,g.textured,polished()].join('/');")
    rep("if(!off&&!reduced.matches&&Number.isFinite(delta+lat+g.lat0))","if(!off&&(!reduced.matches||m4TestMotion)&&Number.isFinite(delta+lat+g.lat0))")
    rep("   const ctx=context;\n   ctx.clearRect", "   const ctx=context,[far,middle,near]=tiers();\n   ctx.clearRect")
    rep("wrap(x0+sx*.006,w),b=wrap(y0+sy*.006,h)","wrap(x0+sx*far,w),b=wrap(y0+sy*far,h)")
    rep("wrap(a*w+sx*.04,w),wrap(b*h+sy*.04,h)","wrap(a*w+sx*middle,w),wrap(b*h+sy*middle,h)")
    rep("a=wrap(a+sx*offsets[i],w);b=wrap(b+sy*offsets[i],h);","a=wrap(a+sx*near[i],w);b=wrap(b+sy*near[i],h);")
    rep(" function play(n){"," function play(n,fixedPhase=null){")
    rep(" const length=Math.min([31,46,36][n],curve.len*.24)*(.25+.75*smooth(u/.29));",
        " const length=Math.min((polished()?[26,38,30]:[31,46,36])[n],curve.len*.24)*(.25+.75*smooth(u/.29));")
    rep("const glow=ctx.createRadialGradient(a,b,0,a,b,4.2);","const glow=ctx.createRadialGradient(a,b,0,a,b,polished()?3.4:4.2);")
    rep("      for(const [width,opacity] of [[3.5,.075],[1.7,.15],[.78,.6]]){\n         ctx.lineWidth=width;ctx.globalAlpha=brightness*opacity;ctx.stroke()\n       }",
        """      if(!polished()){
        for(const [width,opacity] of [[3.5,.075],[1.7,.15],[.78,.6]]){
          ctx.lineWidth=width;ctx.globalAlpha=brightness*opacity;ctx.stroke()
        }
      }else{
        // One thin outer trace and a continuous tapered ribbon. Same 16
        // samples and two raster passes instead of the original three.
        ctx.lineWidth=2.2;ctx.globalAlpha=brightness*.10;ctx.stroke();
        const pts=Array.from({length:17},(_,j)=>curve.at(progress-far*j/(16*curve.len)));
        const edge=(q,j,side)=>{
          const p=pts[Math.max(0,j-1)],n=pts[Math.min(16,j+1)],dx=n[0]-p[0],dy=n[1]-p[1],d=Math.hypot(dx,dy)||1;
          const half=.56*Math.pow(1-j/16,.82);
          return [q[0]-side*dy/d*half,q[1]+side*dx/d*half];
        };
        ctx.beginPath();ctx.moveTo(...edge(pts[0],0,1));
        for(let j=1;j<=16;j++)ctx.lineTo(...edge(pts[j],j,1));
        for(let j=16;j>=0;j--)ctx.lineTo(...edge(pts[j],j,-1));
        ctx.closePath();ctx.fillStyle=grad;ctx.globalAlpha=brightness*.75;ctx.fill();
      }""")
    rep("if(u<1)raf=requestAnimationFrame(frame);\n     else stop()","if(fixedPhase!=null)return;\n     if(u<1)raf=requestAnimationFrame(frame);\n     else stop()")
    rep("   raf=requestAnimationFrame(frame);\n }","   if(fixedPhase==null)raf=requestAnimationFrame(frame);else frame(start+duration*fixedPhase);\n }")
    rep(" sky(g.cx,g.cy,g.R,g.mapMode);\n restart();",""" sky(g.cx,g.cy,g.R,g.mapMode);
 restart();
 // Test-only hook: no synthetic event or runtime selection required in production.
 if(typeof location!=='undefined'&&new URLSearchParams(location.search).has('m4visual')){
   window.__m4SkyProbe={
     reset(variant,motion=false){stop();clearTimeout(timer);m4TestMotion=motion;window.__m4Sky=variant;sx=sy=0;lon=g.lon0;lat=g.lat0;lastKey='';sky(g.cx,g.cy,g.R,g.mapMode);},
     sample(n,u){if(!valid||g.mapMode||g.k>1.06||g.interacting)throw Error('not a valid overview');play(n,u);},
     state(){return {sx,sy,active,valid,variant:polished()?'B':'A',trailHidden:trail.hidden,fieldHidden:field.hidden,guide:lights[1]?.style.transform,rect:[trail.width,trail.height]};},
     stop
   };
 }""")
    return s
if __name__=='__main__':
    out=ROOT/'.baseline-out'/'m4';out.mkdir(parents=True,exist_ok=True)
    (out/'sky401.mjs').write_text(render((ROOT/'js/sky401.js').read_text()))
