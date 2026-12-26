"""M12b exact cold decode routing, early singleton and first-ready-frame experiment."""
from pathlib import Path
HERE=Path(__file__).resolve().parent
def rep(s,a,b):
    assert s.count(a)==1,(a[:100],s.count(a));return s.replace(a,b)
def early(s):
    s=rep(s,"  const stream=m12cache||params.get('m11stream')==='1'&&!warm;","""  // Only uncontrolled cold documents change route. Existing native bitmap/GPU
  // decode path, no new format or network bytes.
  const coldNative=params.get('m12coldnative')==='1'&&!navigator.serviceWorker?.controller&&params.get('m10cpu')!=='1';
  const stream=m12cache||params.get('m11stream')==='1'&&!warm&&!coldNative;
  if(coldNative)mark('m12b-cold-native');""")
    s=rep(s,"mark(warm?'m11-route-original':'m11-route-stream');","mark(warm||coldNative?'m11-route-original':'m11-route-stream');")
    return s+'\n'+(HERE/'prewarm.js').read_text()
def app(s):
    s=rep(s,"  let surfaceVisible=surfOk(), surfaceShownAt=-Infinity, surfaceFrame=0, surfaceTimer=0;","""  const m12FrameMode=new URLSearchParams(location.search).get('m12frame');
  const m12Frame=m12FrameMode==='2'||m12FrameMode==='1'&&!navigator.serviceWorker?.controller;
  // Only the hidden still-scene path; don't hold base-ready fallback beyond
  // the original controls fade deadline if height is unexpectedly late.
  const fullOrDeadline=()=>{
    if(!surfOk())return false;
    const f=fields();
    return !f.ok||!!f.tHL||f.hlSettled||performance.now()>=origin+3100;
  };
  let surfaceVisible=m12Frame?fullOrDeadline():surfOk(), surfaceShownAt=-Infinity, surfaceFrame=0, surfaceTimer=0;
  let frameGate=null;""")
    s=rep(s,"    surfaceVisible=true;surfaceShownAt=performance.now();\n    clearTimeout(surfaceTimer);cancelAnimationFrame(surfaceFrame);","""    surfaceVisible=true;surfaceShownAt=performance.now();
    if(globe._m12FrameGate===frameGate)globe._m12FrameGate=null;
    clearTimeout(surfaceTimer);cancelAnimationFrame(surfaceFrame);""")
    s=rep(s,"      poll();\n    } else MARK('intro-surface-visible');","""      if(m12Frame){
        // Existing render loop calls this after its real render, rather than
        // waiting two additional animation frames while the canvas is hidden.
        frameGate={canRender:fullOrDeadline,afterRender:full=>{
          if(surfaceVisible)return;
          if(isOver()){showSurface('cancel',false);return;}
          const f=fields();
          if(!fullOrDeadline())return;
          if(f.ok&&passMode()&&(!globe._FG||!f.baseGen.every(x=>x===f.gen))){globe.dirty=true;return;}
          performance.mark('w-m12b-ready-frame',{detail:{base:!!f.ready,relief:!!f.tHL,full:!!full}});
          showSurface('frame-ready');
        }};
        globe._m12FrameGate=frameGate;globe.dirty=true;
      }else poll();
    } else MARK('intro-surface-visible');""")
    s=rep(s,"    root.classList.remove('still-wait-surface');\n    m6Veil?.remove();","    root.classList.remove('still-wait-surface');\n    if(globe._m12FrameGate===frameGate)globe._m12FrameGate=null;\n    m6Veil?.remove();")
    s=rep(s,"    const hidden=!!(F?.ok&&!F.ready&&!globe.interacting&&!globe.mapMode&&\n      introRunning&&document.documentElement.classList.contains('still-wait-surface')&&\n      globe.canvas.style.visibility==='hidden');","""    const m12Gate=globe._m12FrameGate;
    const stillHidden=introRunning&&document.documentElement.classList.contains('still-wait-surface')&&globe.canvas.style.visibility==='hidden'&&!globe.interacting&&!globe.mapMode;
    const canRender=m12Gate&&stillHidden?m12Gate.canRender():false;
    const hidden=!!(F?.ok&&stillHidden&&(!F.ready||m12Gate&&!canRender));""")
    s=rep(s,"      globe.render(); loop.drawn=t; globe._msR=performance.now()-_t0;globe._nR=(globe._nR||0)+1;stepProbe(t,moving&&!onlyAuto);","""      // If the single packed-height upload would occur in fields.draw anyway,
      // do it just before that same render, while still hidden, not in a new pass.
      if(m12Gate&&stillHidden&&canRender&&F?.ready&&!F.tHL&&F.ids&&F.lutKey&&F.jobs.length===1&&F.jobs[0].type==='hl-direct')F.pump(null,true);
      if(m12Gate&&stillHidden&&canRender&&F?.tHL&&performance.now()-F.hlT0<400){
        // The entire scene is still invisible: finish relief's otherwise
        // invisible 400ms blend before the first visible frame.
        F.hlT0=performance.now()-400;performance.mark('w-m12b-hidden-relief-full');
      }
      const m12Full=!!(m12Gate&&stillHidden&&canRender&&F?.tHL&&performance.now()-F.hlT0>=400);
      globe.render(); loop.drawn=t; globe._msR=performance.now()-_t0;globe._nR=(globe._nR||0)+1;stepProbe(t,moving&&!onlyAuto);
      if(m12Gate&&stillHidden&&canRender&&globe._m12FrameGate===m12Gate)m12Gate.afterRender(m12Full);""")
    return s
def index(s):
    preload='<link rel="preload" href="img/hl6-2048-packed-experiment.webp" as="fetch" crossorigin fetchpriority="low">\n'
    assert s.count(preload)==1
    s=s.replace(preload,'')
    # Match the already successful base/blocks preloads: declare the identical
    # low-priority height preload before the script consumes it, not after.
    return rep(s,'<script src="js/fields-early-m3.js"></script>\n',preload+'<script src="js/fields-early-m3.js"></script>\n')
