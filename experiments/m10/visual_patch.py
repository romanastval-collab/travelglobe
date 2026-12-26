"""M10 D visual comparison; reuse current drawing primitives and same globe textures."""
from patch import once
def globe(s):
    s=once(s,"const m6Visual=()=> (typeof window==='undefined'?null:window.__m6Visual) ?? M6_VISUAL_DEFAULT;",
        """const M10_VISUAL_DEFAULT=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m10visual')==='1';
const m6Visual=()=> (typeof window==='undefined'?null:window.__m6Visual) ?? (M10_VISUAL_DEFAULT?'D':M6_VISUAL_DEFAULT);
let m10HaloStops=null;""")
    s=once(s,"const m6C = m6Visual() === 'C';","const variant=m6Visual(),m10D=variant==='D',m6C=variant==='C'||m10D;")
    s=once(s,"s0 = m6C ? Math.min(5.5,R*.035) : 7, e0 = m6C ? 1.6 : 2, RO = R + (m6C?Math.max(14,Math.min(24,R*.13)):28);",
        "s0 = m6C ? Math.min(m10D?5.0:5.5,R*.035) : 7, e0 = m6C ? 1.6 : 2, RO = R + (m6C?Math.max(14,Math.min(m10D?22:24,R*.13)):28);")
    s=once(s,"    if(m6C){\n      // Two smoothly decaying density scales",
        """    if(m10D){
      // Same seven stops, one ring, one limb. Precompute the normalized falloff
      // once; a cooler narrow rim, softer outer falloff, approved skin hue retained.
      m10HaloStops??=[0,.08,.2,.4,.65,.82,1].map(t=>[t,.46*(.76*Math.exp(-8.1*t)+.24*Math.exp(-2.4*t))*(1-t*t),.21*Math.exp(-12*t)]);
      for(const [t,al,tint] of m10HaloStops)g.addColorStop(t,rgba(mix(HC,'#D6E4FF',tint),al));
    }else if(m6C){
      // Two smoothly decaying density scales""")
    return s
def sky(s):
    s=once(s," const m6C=()=> (window.__m6Visual ?? m6Default)==='C';",
        """ const m10Default=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m10visual')==='1';
 const visual=()=>window.__m6Visual??(m10Default?'D':m6Default);
 const m10D=()=>visual()==='D';
 const m6C=()=>visual()==='C'||m10D();
 let dWidths=null;""")
    s=once(s," const tiers=()=>polished()?[.0025,.022,nearOffsets]:[.006,.04,offsets];"," const tiers=()=>m10D()?[.0018,.019,nearOffsets]:polished()?[.0025,.022,nearOffsets]:[.006,.04,offsets];")
    s=once(s," let fineW=0,fineH=0,fineStars=[];\n function fineStarsFor(w,h){\n   if(w===fineW&&h===fineH)return fineStars;\n   fineW=w;fineH=h;fineStars=[];",
        " let fineW=0,fineH=0,fineD=false,fineStars=[];\n function fineStarsFor(w,h,d){\n   if(w===fineW&&h===fineH&&d===fineD)return fineStars;\n   fineW=w;fineH=h;fineD=d;fineStars=[];")
    s=once(s,"fineStars.push([x,y,.31+.45*p**3,.16+.41*p*p,cool<.16?'#ffebd4':cool<.65?'#b9d1ff':'#e3ebff']);",
        """fineStars.push([x,y,.31+.45*p**3,d?.14+.37*p*p:.16+.41*p*p,d?(cool<.16?'#ffe9cc':cool<.65?'#b9d4ff':'#e9efff'):(cool<.16?'#ffebd4':cool<.65?'#b9d1ff':'#e3ebff')]);""")
    s=once(s,"const state=[key,sx,sy,g.textured,polished(),m6C()].join('/');","const d=m10D(),state=[key,sx,sy,g.textured,polished(),m6C(),d].join('/');")
    s=once(s,"fineStarsFor(w,h)){","fineStarsFor(w,h,d)){")
    s=once(s,".25+.35*o,'#d0dbf5')",".25+.35*o,d?'#d8e1f7':'#d0dbf5')")
    s=once(s,"const duration=[6000,5600,5200][n],color=['205,220,255','237,233,255','198,222,255'][n];",
        """const d=m10D(),duration=[6000,5600,5200][n],color=(d?['211,227,255','244,234,216','194,223,255']:['205,220,255','237,233,255','198,222,255'])[n];
   if(d)dWidths??=Array.from({length:17},(_,j)=>.61*Math.pow(1-j/16,1.48));""")
    s=once(s,"(m6C()?[29,40,32]:polished()?[26,38,30]:[31,46,36])[n]","(d?[28,38,31]:m6C()?[29,40,32]:polished()?[26,38,30]:[31,46,36])[n]")
    s=once(s,"glow.addColorStop(0,'rgba('+color+',.68)');","glow.addColorStop(0,'rgba('+color+','+(d?.60:.68)+')');")
    s=once(s,"(m6C()?[[0,.78],[.16,.52],[.42,.26],[.72,.055],[1,0]]:","(d?[[0,.84],[.16,.49],[.42,.22],[.72,.045],[1,0]]:m6C()?[[0,.78],[.16,.52],[.42,.26],[.72,.055],[1,0]]:")
    a="""        ctx.beginPath();ctx.moveTo(...edge(pts[0],0,1));
        for(let j=1;j<=16;j++)ctx.lineTo(...edge(pts[j],j,1));
        for(let j=16;j>=0;j--)ctx.lineTo(...edge(pts[j],j,-1));"""
    s=once(s,a,"""        if(d){
          // Reuse each normal for both sides; no extra segments, fill or stroke.
          const normals=pts.map((q,j)=>{
            const p=pts[Math.max(0,j-1)],n=pts[Math.min(16,j+1)],dx=n[0]-p[0],dy=n[1]-p[1],len=Math.hypot(dx,dy)||1;
            return [dy/len*dWidths[j],dx/len*dWidths[j]];
          });
          ctx.beginPath();ctx.moveTo(pts[0][0]-normals[0][0],pts[0][1]+normals[0][1]);
          for(let j=1;j<=16;j++)ctx.lineTo(pts[j][0]-normals[j][0],pts[j][1]+normals[j][1]);
          for(let j=16;j>=0;j--)ctx.lineTo(pts[j][0]+normals[j][0],pts[j][1]-normals[j][1]);
        }else{
"""+a+"""
        }""")
    s=once(s,"window.__m6Visual=variant==='C'?'C':'A';","window.__m6Visual=variant==='D'?'D':variant==='C'?'C':'A';")
    s=once(s,"variant:m6C()?'C':polished()?'B':'A'","variant:m10D()?'D':m6C()?'C':polished()?'B':'A'")
    return s
def handoff(s):
    s=once(s,"const m6Handoff=(window.__m6Visual ?? new URLSearchParams(location.search).get('m6visual'))==='C'&&!isLight()&&typeof sp.animate==='function';",
        """const m10Variant=window.__m6Visual ?? (new URLSearchParams(location.search).get('m10visual')==='1'?'D':new URLSearchParams(location.search).get('m6visual'));
  const m10Handoff=m10Variant==='D';
  const m6Handoff=(m10Variant==='C'||m10Handoff)&&!isLight()&&typeof sp.animate==='function';""")
    s=once(s,"const a=m6Veil.animate([{opacity:1},{opacity:0}],{duration:Math.min(620,Math.max(360,3100-(surfaceShownAt-origin))),easing:'cubic-bezier(.32,0,.28,1)',fill:'forwards'});",
        "const a=m6Veil.animate([{opacity:1},{opacity:0}],{duration:Math.min(m10Handoff?520:620,Math.max(m10Handoff?300:360,3100-(surfaceShownAt-origin))),easing:m10Handoff?'cubic-bezier(.25,.05,.22,1)':'cubic-bezier(.32,0,.28,1)',fill:'forwards'});")
    return s
