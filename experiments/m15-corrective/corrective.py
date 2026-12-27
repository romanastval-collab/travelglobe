#!/usr/bin/env python3
"""Isolated corrections pinned to the 248-file M12k baseline. No activation."""
import argparse, difflib, importlib.util, json, subprocess, sys, tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m15-preparation'))
import candidate_catalog as sealed
def load(name,rel):
    spec=importlib.util.spec_from_file_location(name,HERE.parent/rel)
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod
fast=load('fast_patch','m14b/patch.py')
finish=load('scalar_night','m14-celestial-finish/build_finish.py')
once=fast.once
def old(name,s):
    return sealed.transform(name,s.encode()).decode()
def intro(s):
    start=s.index("  const cv = h('canvas', { class: 'intro-arcs' });")
    end=s.index("  const target = ",start)
    block=s[start:end]
    assert block.count('\n')==4 and "cv.getContext('2d')" in block
    s=once(s,block,'')
    return once(s,'  if (!orbit) {\n','  if (!orbit) {\n'+''.join('  '+line+'\n' for line in block.splitlines()))
def gpu(s):
    a=s.index('      const sh = (t, s) => {')
    b=s.index('      // M9:',a)
    s=once(s,s[a:b],'''      // Keep the ordinary compile/link order. Linked executables do not
      // need the attached source shaders; also dispose of partial failures.
      const prog = fs => {
        const pr = gl.createProgram();
        if (!pr) throw Error('createProgram');
        let vs=null, frag=null, av=false, af=false, ok=false;
        const compile=(shader,source)=>{
          if(!shader)throw Error('createShader');
          gl.shaderSource(shader,source);gl.compileShader(shader);
          if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
        };
        try{
          vs=gl.createShader(gl.VERTEX_SHADER);compile(vs,VS);gl.attachShader(pr,vs);av=true;
          frag=gl.createShader(gl.FRAGMENT_SHADER);compile(frag,fs);gl.attachShader(pr,frag);af=true;
          gl.bindAttribLocation(pr,0,'p');gl.linkProgram(pr);
          if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
          ok=true;return pr;
        }finally{
          if(av)gl.detachShader(pr,vs);
          if(af)gl.detachShader(pr,frag);
          if(vs)gl.deleteShader(vs);
          if(frag)gl.deleteShader(frag);
          if(!ok)gl.deleteProgram(pr);
        }
      };
''')
    return once(s,'''      if (c.width !== CW || c.height !== CH) {
        if(this.m12jSize&&g._m12FrameGate&&g.canvas.style.visibility==='hidden'){if(c.width!==CW)c.width=CW;if(c.height!==CH)c.height=CH;}
        else {c.width = CW; c.height = CH;}
      }''','''      // Assign only the changed axes; the next pass clears the full buffer.
      if(c.width!==CW)c.width=CW;
      if(c.height!==CH)c.height=CH;''')
def shadow(s):
    s=once(s,'''          sc.cv.width = this.ctx.canvas.width; sc.cv.height = this.ctx.canvas.height; sc.key = sk;
          const ctx = sc.cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, this.w, this.h);''','''          if(sc.cv.width!==this.ctx.canvas.width)sc.cv.width=this.ctx.canvas.width;
          if(sc.cv.height!==this.ctx.canvas.height)sc.cv.height=this.ctx.canvas.height;
          const ctx = sc.cv.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, sc.cv.width, sc.cv.height);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);''')
    return once(s,'''          ctx.restore();
        }
        const BA = this._BA || 0;''','''          ctx.restore();
          sc.key = sk;
        }
        const BA = this._BA || 0;''')
def sky(s):
    s=old('sky-safe',s)
    s=once(s,' const tiers=()=>m10D()?[.0018,.019,nearOffsets]:polished()?[.0025,.022,nearOffsets]:[.006,.04,offsets];',''' const dTier=[.0018,.019,nearOffsets], cTier=[.0025,.022,nearOffsets], baseTier=[.006,.04,offsets];
 const tiers=()=>m10D()?dTier:polished()?cTier:baseTier;''')
    pts='const pts=[[7,21],[87,18],[5,51],[95,53],[21,59],[78,59],[30,8],[69,9]];'
    s=once(s,'   '+pts+'\n','')
    s=once(s,' const offsets=[.036,.04,.018,.035,.021,.029,.022,.03];',' const offsets=[.036,.04,.018,.035,.021,.029,.022,.03];\n '+pts.replace('const pts=','const glintPoints='))
    # Only the sky glint block (comet pts is unrelated).
    a=s.index('   const glintStrength=')
    b=s.index('\n }',a)
    sub=s[a:b];assert 'pts[i]' in sub
    s=s[:a]+sub.replace('pts[i]','glintPoints[i]')+s[b:]
    s=once(s,'   const headOpacity=d?[.66,.79,.75][n]:[.57,.72,.68][n];','   const headOpacity=(d?dHead:baseHead)[n];')
    return once(s,' let dWidths=null;',' let dWidths=null;\n const dHead=[.66,.79,.75],baseHead=[.57,.72,.68];')
def halo(s):
    s=old('halo-pearl',s)
    s=once(s,'let m10HaloStops=null;','let m10HaloStops=null,m10HaloColorKey=null,m10HaloColors=null;')
    return once(s,"      for(const [t,al,tint] of m10HaloStops)g.addColorStop(t,rgba(mix(HC,'#D6E4FF',tint),al));",'''      // One bounded cache entry; recolor only when the skin hue changes.
      if(m10HaloColorKey!==HC){
        m10HaloColors=m10HaloStops.map(([t,al,tint])=>[t,rgba(mix(HC,'#D6E4FF',tint),al)]);
        m10HaloColorKey=HC;
      }
      for(const [t,color] of m10HaloColors)g.addColorStop(t,color);''')
def route(s):
    a=s.index('function strokePts(ctx, pts) {');b=s.index('// v298/v309:',a)
    sub=s[a:b]
    s=once(s,sub,sub.replace('function strokePts','function tracePts').replace('  ctx.stroke();\n}', '}')+'function strokePts(ctx, pts) { tracePts(ctx, pts); ctx.stroke(); }\n')
    a=s.index('function silkPts(ctx, fr, color, alpha, w) {');b=s.index('// v115: маршруты',a)
    sub=s[a:b]
    out=sub.replace("  ctx.globalAlpha = alpha; ctx.lineWidth = S.under", "  tracePts(ctx, fr);\n  ctx.globalAlpha = alpha; ctx.lineWidth = S.under",1)
    out=once(out,'  const P = TH.routeStyle[st], S = TH.silk;','  const P = TH.routeStyle[st], S = TH.silk;\n  tracePts(ctx, fr);')
    assert out.count('strokePts(ctx, fr);')==10
    return once(s,sub,out.replace('strokePts(ctx, fr);','ctx.stroke();'))
V={
 'startup-clean':{'js/app.js':intro,'js/fields.js':gpu},
 'fast-clean':{'js/app.js':lambda s:intro(fast.app(s)),'js/fields.js':lambda s:gpu(fast.fields(s))},
 'shadow-reuse':{'js/globe.js':shadow},
 'sky-reuse':{'js/sky401.js':sky},
 'halo-reuse':{'js/globe.js':halo},
 'night-scalar':{'js/fields.js':finish.night_guard},
 'route-reuse':{'js/app.js':route,'js/theme.js':lambda s:old('route-clarity',s)},
}
def build(source,out):
    n=sealed.verify(source);out.mkdir(parents=True,exist_ok=False)
    records=[]
    for variant,fns in V.items():
        rows=[];patch=''
        for rel,fn in fns.items():
            before=(source/rel).read_bytes();after=fn(before.decode()).encode()
            assert before!=after
            subprocess.run(['node','--input-type=module','--check'],input=after,check=True)
            patch+=''.join(difflib.unified_diff(before.decode().splitlines(True),after.decode().splitlines(True),fromfile='a/'+rel,tofile='b/'+rel))
            rows.append({'path':rel,'before':sealed.sha(before),'after':sealed.sha(after)})
        with tempfile.TemporaryDirectory() as tmp:
            for row in rows:
                rel=row['path'];p=Path(tmp)/rel;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes((source/rel).read_bytes())
            def apply(*args):subprocess.run(['git','apply',*args,'-'],cwd=tmp,input=patch.encode(),check=True,capture_output=True)
            apply('--check');apply()
            for row in rows:assert sealed.sha((Path(tmp)/row['path']).read_bytes())==row['after']
            apply('--reverse','--check');apply('--reverse')
            for row in rows:assert sealed.sha((Path(tmp)/row['path']).read_bytes())==row['before']
        (out/(variant+'.patch')).write_text(patch)
        records.append({'name':variant,'files':rows,'patchSHA256':sealed.sha(patch.encode()),'syntax':True,'forwardReverseExact':True,'nativeQA':'not-run','activation':'not-authorized'})
    result={'status':'software-only-not-accepted','verifiedOriginalFiles':n,'candidates':records}
    (out/'CANDIDATES.json').write_text(json.dumps(result,indent=2)+'\n')
    return result
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();print(json.dumps(build(a.source,a.output),indent=2))
