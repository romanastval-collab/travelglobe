"""Experimental hidden-splash scheduling, without changing any visible rendering.
Only skip actual globe render while the still intro already hides #globe and
the main texture is pending. The regular render resumes once ready or timeout.
"""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]

def render_app(source: str) -> str:
    a="if (globe.dirty && !(onlyAuto && t - (loop.drawn || 0) < 30)) { const _t0 = performance.now(); globe.render(); loop.drawn = t; globe._msR = performance.now() - _t0; globe._nR = (globe._nR || 0) + 1; stepProbe(t, moving && !onlyAuto); }"
    assert source.count(a)==1
    b="""if (globe.dirty && !(onlyAuto && t - (loop.drawn || 0) < 30)) {
    const _t0 = performance.now(), F=window._fields;
    // The existing still handoff has already hidden the entire globe canvas.
    // Upload with the boot budget rather than drawing an invisible full scene.
    // Never use this path for orbit animation, skip, map, user interaction or
    // a timeout which makes the canvas visible before the data is ready.
    const hidden=!!(F?.ok&&!F.ready&&!globe.interacting&&!globe.mapMode&&
      introRunning&&document.documentElement.classList.contains('still-wait-surface')&&
      globe.canvas.style.visibility==='hidden');
    if(hidden){
      F.lastG=globe;
      F.setLut(globe,globe.styles,globe.selected,globe.plans||0,globe.isoOf||(()=>null),null);
      if(F.ids&&F.lutKey&&F.jobs.length){
        const n=(F.m3HiddenPumps||0)+1;F.m3HiddenPumps=n;
        performance.mark('w-m3-pump-start-'+n);
        F.pump(null);
        performance.mark('w-m3-pump-end-'+n);
      }
      globe.dirty=true;
    }else{
      globe.render(); loop.drawn=t; globe._msR=performance.now()-_t0;globe._nR=(globe._nR||0)+1;stepProbe(t,moving&&!onlyAuto);
    }
  }"""
    return source.replace(a,b)

def instrument_fields(source: str) -> str:
    a="const j = this.jobs[0]; this.strip(j); n++;"
    assert source.count(a)==1
    return source.replace(a,"""const j = this.jobs[0], bootType=j.type==='boot'||j.type==='hl-direct';
      const q=bootType?(this.m3JobN=(this.m3JobN||0)+1):0;
      if(q)performance.mark('w-m3-job-start-'+q+'-'+j.type);
      this.strip(j);
      if(q)performance.mark('w-m3-job-end-'+q+'-'+j.type);
      n++;""")

if __name__=='__main__':
    out=ROOT/'.baseline-out'/'m3';out.mkdir(parents=True,exist_ok=True)
    (out/'app-hidden-pump.js').write_text(render_app((ROOT/'js/app.js').read_text()))
