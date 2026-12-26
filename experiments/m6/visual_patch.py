"""Optional M6 visual C: actual app halo, sky/comet and late handoff.
No change to the default M5 A path. No new texture, shader, or geometry.
"""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]

def globe(s):
 def rep(a,b):
  nonlocal s
  assert s.count(a)==1,a[:120];s=s.replace(a,b)
 rep('const D2R = Math.PI / 180;',"const M6_VISUAL_DEFAULT=typeof location!=='undefined'?new URLSearchParams(location.search).get('m6visual'):null;\nconst m6Visual=()=> (typeof window==='undefined'?null:window.__m6Visual) ?? M6_VISUAL_DEFAULT;\nconst D2R = Math.PI / 180;")
 # Preserve palette and lighting direction. A single gradient, same fill/stroke.
 # C models two falloff scales rather than a broad quasi-neon ring.
 rep("const lx = -0.69 / 0.9967, ly = -0.72 / 0.9967, s0 = 7, e0 = 2, RO = R + 28;", """const m6C = m6Visual() === 'C';
    const lx = -0.69 / 0.9967, ly = -0.72 / 0.9967, s0 = m6C ? Math.min(5.5,R*.035) : 7, e0 = m6C ? 1.6 : 2, RO = R + (m6C?Math.max(14,Math.min(24,R*.13)):28);""")
 rep("for (const [t, al] of [[0, 0.45], [0.18, 0.26], [0.45, 0.1], [0.75, 0.03], [1, 0]]) g.addColorStop(t, rgba(HC, al));", """if(m6C){
      // Two smoothly decaying density scales, taper both to zero at the outer edge.
      // Keep the approved accent; only the narrow, lit limb is slightly desaturated.
      for(const t of [0,.08,.2,.4,.65,.82,1]){
        const al=.43*(.72*Math.exp(-7.3*t)+.28*Math.exp(-2.2*t))*(1-t*t);
        g.addColorStop(t,rgba(mix(HC,'#D6E4FF',.17*Math.exp(-13*t)),al));
      }
    }else for (const [t, al] of [[0, 0.45], [0.18, 0.26], [0.45, 0.1], [0.75, 0.03], [1, 0]]) g.addColorStop(t, rgba(HC, al));""")
 rep("ctx.lineWidth = 0.75; ctx.strokeStyle = haloMask(ctx, cx, cy, 0.5, mix(HC, '#FFFFFF', 0.4));", "ctx.lineWidth = m6C?.66:0.75; ctx.strokeStyle = haloMask(ctx, cx, cy, 0.5, mix(HC, '#FFFFFF', 0.4));")
 rep("this.stars && this.stars.length, PASS.skin].join('|');", "this.stars && this.stars.length, PASS.skin, m6Visual()].join('|');")
 return s

def sky(s):
 # Apply AFTER M4 sky patch. Preserve A and B behavior; C shares B's depth tiers.
 def rep(a,b):
  nonlocal s
  assert s.count(a)==1,a[:120];s=s.replace(a,b)
 rep("const polished=()=>window.__m4Sky==='B'||(window.__m4Sky==null&&defaultSkyB);", """const m6Default=typeof location!=='undefined'?new URLSearchParams(location.search).get('m6visual'):null;
 const m6C=()=> (window.__m6Visual ?? m6Default)==='C';
 const polished=()=>m6C()||window.__m4Sky==='B'||(window.__m4Sky==null&&defaultSkyB);""")
 rep("const state=[key,sx,sy,g.textured,polished()].join('/');", "const state=[key,sx,sy,g.textured,polished(),m6C()].join('/');")
 rep("const length=Math.min((polished()?[26,38,30]:[31,46,36])[n],curve.len*.24)*(.25+.75*smooth(u/.29));", "const length=Math.min((m6C()?[29,40,32]:polished()?[26,38,30]:[31,46,36])[n],curve.len*.24)*(.25+.75*smooth(u/.29))*(m6C()?(.55+.45*smooth((1-u)/.28)):1);")
 rep("alpha=smooth(u/.17)*smooth((1-u)/(n===2?.22:.57));", "alpha=m6C()?smooth(u/.20)*smooth((1-u)/(n===2?.30:.49)):smooth(u/.17)*smooth((1-u)/(n===2?.22:.57));")
 rep("const end=curve.at(progress-far/curve.len);", "const m6Points=m6C()?Array.from({length:17},(_,j)=>curve.at(progress-far*j/(16*curve.len))):null;\n       const end=m6Points?m6Points[16]:curve.at(progress-far/curve.len);")
 rep("for(const [t,o] of [[0,.83],[.27,.45],[.72,.1],[1,0]])grad.addColorStop(t,'rgba('+color+','+o+')');", "for(const [t,o] of (m6C()?[[0,.78],[.16,.52],[.42,.26],[.72,.055],[1,0]]:[[0,.83],[.27,.45],[.72,.1],[1,0]]))grad.addColorStop(t,'rgba('+color+','+o+')');")
 rep("for(let j=1;j<=16;j++)ctx.lineTo(...curve.at(progress-far*j/(16*curve.len)));", "for(let j=1;j<=16;j++)ctx.lineTo(...(m6Points?m6Points[j]:curve.at(progress-far*j/(16*curve.len))));")
 rep("const brightness=smooth(u/.24)*smooth((1-u)/(n===2?.23:.49));", "const brightness=m6C()?smooth(u/.25)*smooth((1-u)/(n===2?.21:.35)):smooth(u/.24)*smooth((1-u)/(n===2?.23:.49));")
 rep("const pts=Array.from({length:17},(_,j)=>curve.at(progress-far*j/(16*curve.len)));", "const pts=m6Points||Array.from({length:17},(_,j)=>curve.at(progress-far*j/(16*curve.len)));")
 rep("const half=.56*Math.pow(1-j/16,.82);", "const half=m6C()?.60*Math.pow(1-j/16,1.30):.56*Math.pow(1-j/16,.82);")
 rep("window.__m4Sky=variant;sx=sy=0;", "window.__m4Sky=variant;window.__m6Visual=variant==='C'?'C':'A';sx=sy=0;")
 rep("variant:polished()?'B':'A'", "variant:m6C()?'C':polished()?'B':'A'")
 return s

def handoff(s):
 # For a late texture only: instead of fading three overlapping canvases
 # individually, reveal their final composite with a single opacity veil.
 # On-time path and the approved 3.5 s clock stay identical, including skips.
 def rep(a,b):
  nonlocal s
  assert s.count(a)==1,a[:120];s=s.replace(a,b)
 rep("  let timer=0, headerTimer=0, raf=0, stopped=false, synced=false, prepared=false, resume=()=>{};", """  let timer=0, headerTimer=0, raf=0, stopped=false, synced=false, prepared=false, resume=()=>{};
  const m6Handoff=(window.__m6Visual ?? new URLSearchParams(location.search).get('m6visual'))==='C'&&!isLight()&&typeof sp.animate==='function';
  let m6Veil=null;""")
 rep("    canvases.forEach((el,i)=>{\n      el.style.visibility=priorVisibility[i];\n      if(animate && !isOver() && surfaceShownAt-origin>=1800)\n        el.animate?.([{opacity:0},{opacity:1}],{duration:Math.min(620,Math.max(360,3100-(surfaceShownAt-origin))),easing:'cubic-bezier(.32,0,.28,1)'});\n    });", """    const late=animate&&!isOver()&&surfaceShownAt-origin>=1800;
    canvases.forEach((el,i)=>{
      el.style.visibility=priorVisibility[i];
      if(late&&!m6Handoff)el.animate?.([{opacity:0},{opacity:1}],{duration:Math.min(620,Math.max(360,3100-(surfaceShownAt-origin))),easing:'cubic-bezier(.32,0,.28,1)'});
    });
    if(late&&m6Handoff){
      // Same dark scrim, revealed as one composited scene. Title/stars keep their own clocks.
      m6Veil=document.createElement('div');m6Veil.className='m6-handoff-veil';
      Object.assign(m6Veil.style,{position:'absolute',inset:'0',background:'#040508',pointerEvents:'none',zIndex:'0'});
      sp.append(m6Veil);
      const a=m6Veil.animate([{opacity:1},{opacity:0}],{duration:Math.min(620,Math.max(360,3100-(surfaceShownAt-origin))),easing:'cubic-bezier(.32,0,.28,1)',fill:'forwards'});
      a.finished.then(()=>{m6Veil?.remove();m6Veil=null;}).catch(()=>{});
      MARK('m6-composite-reveal');
    }""")
 rep("    root.classList.remove('still-wait-surface');\n    window.removeEventListener('resize',matchCamera);", "    root.classList.remove('still-wait-surface');\n    m6Veil?.remove();m6Veil=null;\n    window.removeEventListener('resize',matchCamera);")
 return s
