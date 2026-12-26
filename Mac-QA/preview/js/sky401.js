// The same travel camera drives the occultation mask and the three projected paths.
const M8_PERF_DEFAULT=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m8perf')==='1';
const m8Perf=()=>typeof window==='undefined'?M8_PERF_DEFAULT:(window.__m8Perf??M8_PERF_DEFAULT);
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export function arc(n,cx,cy,r){
  const paths=[
    [[1.03,-1.22],[.48,-1.1],[-.12,-1.025],[-.81,-1.17]],
    [[-.13,-1.17],[-.67,-1.02],[-.94,-.63],[-1.07,-.18]],
    [[1.10,-.27],[.96,-.54],[.74,-.79],[.49,-.848]]
  ];
  let len=0,points=[];
  for(let i=0;i<=180;i++){
    const u=i/180,v=1-u,weights=[v*v*v,3*v*v*u,3*v*u*u,u*u*u];
    let x=cx,y=cy;
    paths[n].forEach(([a,b],j)=>{x+=a*r*weights[j];y+=b*r*weights[j]});
    if(n===0&&cy-r>35)y=Math.max(33,y);
    if(i)len+=Math.hypot(x-points[i-1].x,y-points[i-1].y);
    points.push({x,y,len});
  }
  function at(t,out){
    const d=clamp(t)*len;
    let a=0,b=180;
    while(b-a>1){let m=(a+b)>>1;if(points[m].len<d)a=m;else b=m}
    const p=points[a],q=points[b],k=(d-p.len)/(q.len-p.len);
    const x=p.x+k*(q.x-p.x),y=p.y+k*(q.y-p.y);if(out){out[0]=x;out[1]=y;return out;}return [x,y];
  }
  // Monotone arc-length samples: same exact interpolation as at(), but only
  // one binary search and a backwards cursor for the whole comet tail.
  function sampleTail(progress,far,out){
    let a=0,b=180,d=clamp(progress)*len;
    while(b-a>1){let m=(a+b)>>1;if(points[m].len<d)a=m;else b=m}
    for(let j=0;j<=16;j++){
      d=clamp(progress-far*j/(16*len))*len;
      while(b>1&&points[b-1].len>=d)b--;
      const p=points[b-1],q=points[b],k=(d-p.len)/(q.len-p.len);
      out[j][0]=p.x+k*(q.x-p.x);out[j][1]=p.y+k*(q.y-p.y);
    }
    return out;
  }
  return {at,len,points,sampleTail}
}
// Symmetric transition weights give stationary shares 35%, 45%, 20%.
// A zero diagonal prevents consecutive repeats without biasing those shares.
const weights=[[0,30,5],[30,0,15],[5,15,0]];
export function nextComet(last,random=Math.random()){
 const row=weights[last]||[35,45,20];
 const k=random*(row[0]+row[1]+row[2]);
 return k<row[0]?0:k<row[0]+row[1]?1:2;
}
export function attachSky(g){
 const field=document.createElement('canvas'),trail=document.createElement('canvas');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');

 for(const el of [field,trail]){el.className='sky397';el.setAttribute('aria-hidden','true')}
 field.classList.add('sky397-stars');document.querySelector('#globe').after(field,trail);
 const size=(el,w,h,x=0,y=0)=>{
   const k=Math.min(devicePixelRatio||1,2.5);
   Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
   el.width=Math.ceil(w*k);el.height=Math.ceil(h*k);
   const ctx=el.getContext('2d');if(!ctx)return null;ctx.setTransform(k,0,0,k,-x*k,-y*k);return ctx;
 };
 let active=false,raf=0,timer,geometry='',valid=false;
 let guide,buffer, sx=0,sy=0,lon=g.lon0,lat=g.lat0,context,lastKey='';
 const lights=[...document.querySelectorAll('.lights i')].slice(0,8);
 // Stars in the textured background used to be baked into the cached halo.
 // Reuse the same coordinates on a transparent layer over the live camera.
 const stars=g.stars;
 g.stars=[];
 const offsets=[.036,.04,.018,.035,.021,.029,.022,.03];
 let m4TestMotion=false;
 const defaultSkyB=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m4sky')==='B';
 const m6Default=typeof location!=='undefined'?new URLSearchParams(location.search).get('m6visual'):null;
 const m10Default=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m10visual')==='1';
 const visual=()=>window.__m6Visual??(m10Default?'D':m6Default);
 const m10D=()=>visual()==='D';
 const m6C=()=>visual()==='C'||m10D();
 let dWidths=null;
 const m11Sky=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m11sky')==='1';
 const m12fSky=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m12fsky')==='1';
 const m12gSky=m12fSky&&new URLSearchParams(location.search).get('m12gsky')==='1';
 const m12jComet=m12gSky&&new URLSearchParams(location.search).get('m12jcomet')==='1';
 let m11CurveKey='',m11Curves=[];
 function cometGeometry(n,x,y,r){
   const key=m11Sky?[x,y,r].join('/'):'';
   if(m11Sky&&key!==m11CurveKey){m11CurveKey=key;m11Curves=[];}
   if(m11Sky&&m11Curves[n])return m11Curves[n];
   const curve=arc(n,x,y,r);
   const xs=curve.points.map(p=>p.x),ys=curve.points.map(p=>p.y);
   const left=Math.floor(Math.min(...xs)-10),top=Math.floor(Math.min(...ys)-10);
   const w=Math.ceil(Math.max(...xs)+10-left),h=Math.ceil(Math.max(...ys)+10-top);
   const geometry={curve,left,top,w,h};
   if(m11Sky)m11Curves[n]=geometry;
   return geometry;
 }
 const polished=()=>m6C()||window.__m4Sky==='B'||(window.__m4Sky==null&&defaultSkyB);
 const nearOffsets=[.026,.037,.020,.027,.023,.025,.022,.025];
 // B: separate depth tiers, far field almost fixed, medium points quieter.
 const tiers=()=>m10D()?[.0018,.019,nearOffsets]:polished()?[.0025,.022,nearOffsets]:[.006,.04,offsets];
 const wrap=(v,m)=>((v%m)+m)%m;
 // The procedural star positions and appearance depend only on viewport dimensions.
 // Keep the exact seed and arithmetic, but regenerate only on resize, not on every camera frame.
 let fineW=0,fineH=0,fineD=false,fineStars=[];
 function fineStarsFor(w,h,d){
   if(w===fineW&&h===fineH&&d===fineD)return fineStars;
   fineW=w;fineH=h;fineD=d;fineStars=[];
   let seed=147;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   for(let i=0;i<Math.min(660,Math.round(w*h/1580));i++){
     const x=rand()*w,y=rand()*h,p=rand(),cool=rand();
     fineStars.push([x,y,.31+.45*p**3,d?.14+.37*p*p:.16+.41*p*p,d?(cool<.16?'#ffe9cc':cool<.65?'#b9d4ff':'#e9efff'):(cool<.16?'#ffebd4':cool<.65?'#b9d1ff':'#e3ebff')]);
   }
   return fineStars;
 }
 function stop(){
   active=false;cancelAnimationFrame(raf);trail.hidden=true;
 }
 function sky(x,y,r,off){
   const w=innerWidth,h=innerHeight,key=(m12fSky?[w,h,x,y,r,off,devicePixelRatio]:[w,h,x,y,r,off]).join('/');
   const delta=((lon-g.lon0+540)%360+360)%360-180;
   if(!off&&(!reduced.matches||m4TestMotion)&&Number.isFinite(delta+lat+g.lat0)){
     sx+=delta*r*Math.PI/180*Math.max(.25,Math.cos(lat*Math.PI/180));
     sy+=(g.lat0-lat)*r*Math.PI/180;
   }
   lon=g.lon0;lat=g.lat0;
   const d=m10D(),state=[key,sx,sy,g.textured,polished(),m6C(),d].join('/');
   if(state===lastKey)return;
   lastKey=state;
   if(geometry!==key){
     geometry=key;valid=!off&&r>12;
     if(active)stop();
     field.hidden=!valid;
     if(!valid)return;
     const dims=[w,h,devicePixelRatio].join('/');
     if(buffer!==dims||!context){context=size(field,w,h);buffer=dims}
   }
   if(!valid||!context)return;
   if(r>=Math.hypot(Math.max(x,w-x),Math.max(y,h-y))){
     field.hidden=true;
     lights.forEach(el=>el.hidden=true);
     return;
   }
   const ctx=context,[far,middle,near]=tiers();
   ctx.clearRect(0,0,w,h);
   const fast=m8Perf(), inner2=(r+4)**2,outer2=(r+22)**2;
   const dot=(a,b,radius,alpha,color)=>{
     let k;
     if(fast){
       if(b>y+r+45)return;
       const dx=a-x,dy=b-y,d2=dx*dx+dy*dy;
       // Conservative epsilon: retain original arithmetic at both boundaries.
       if(d2<inner2-.000001)return;
       k=d2>outer2+.000001?1:smooth((Math.hypot(dx,dy)-r-4)/18);
     }else k=smooth((Math.hypot(a-x,b-y)-r-4)/18);
     if(!k||b>y+r+45)return;
     ctx.fillStyle=color;ctx.globalAlpha=k*alpha;
     ctx.beginPath();ctx.arc(a,b,radius,0,Math.PI*2);ctx.fill()
   };
   const fx=sx*far,fy=sy*far,mx=sx*middle,my=sy*middle;
   for(const [x0,y0,radius,alpha,color] of fineStarsFor(w,h,d)){
     const a=wrap(x0+fx,w),b=wrap(y0+fy,h);
     dot(a,b,radius,alpha*(a<w*.5&&b<105?.45:1),color)
   }
   const detailed=g.textured;
   stars.forEach(([a,b,rad,o],i)=>{
     if(!detailed&&i%2)return;
     dot(wrap(a*w+mx,w),wrap(b*h+my,h),rad,detailed?Math.min(.67,o):.25+.35*o,d?'#d8e1f7':'#d0dbf5')
   });
   const pts=[[7,21],[87,18],[5,51],[95,53],[21,59],[78,59],[30,8],[69,9]];
   lights.forEach((el,i)=>{
     let a=pts[i][0]*w/100,b=pts[i][1]*h/100;
     if(i===1){
       // Anchor only once per viewport. Zoom changes occlusion, never the star position.
       if(!guide||guide.w!==w||guide.h!==h){
         const base=r/Math.max(.01,g.k);
         guide={w,h,a:x+Math.min(w*.36,base*.84),b:Math.max(54,y-base*1.13)};
       }
       a=guide.a;b=guide.b;
     }
     a=wrap(a+sx*near[i],w);b=wrap(b+sy*near[i],h);
     const gap=Math.hypot(a-x,b-y)-r;
     el.hidden=gap<=2;
     el.style.opacity=String((i===1?1:.65)*smooth((gap-2)/14));
     el.style.transform='translate3d('+(a-pts[i][0]*w/100)+'px,'+(b-pts[i][1]*h/100)+'px,0)'
   })
 }
 const old=g.checkSky;
 g.checkSky=(x,y,r,map)=>{old?.(x,y,r,map);sky(x,y,r,map)};
 const started=performance.now();
 const times=[5000,30000,50000];
 let index=0,last=-1,seen=new Set(),deadline=started+times[0];
 function schedule(){
   clearTimeout(timer);
   if(!document.hidden&&!reduced.matches)timer=setTimeout(launch,Math.max(0,deadline-performance.now()));
 }
 function launch(){
   if(document.hidden||reduced.matches)return;
   if(!valid||g.mapMode||g.k>1.06||g.interacting||
      document.documentElement.dataset.theme==='light'||
      document.querySelector('#splash,body.intro,body.on-profile,body.pg-on,.modal.on,#addcard.on')||
      getComputedStyle(document.getElementById('globe')).visibility!=='visible'){
     timer=setTimeout(launch,1000);return;
   }
   let n=nextComet(last);
   if(index===2)n=[0,1,2].find(i=>!seen.has(i));
   seen.add(n);
   play(n);
   index++;
   const now=performance.now();
   deadline=index<3?Math.max(now+12000,started+times[index]):now+44000+Math.random()*31000;
   schedule()
 }
 function play(n,fixedPhase=null,inspect=null){
   stop();
   active=true;
   const r=g.R,x=g.cx,y=g.cy,{curve,left,top,w,h}=cometGeometry(n,x,y,r);
   const ctx=size(trail,w,h,left,top);
   if(!ctx){stop();schedule();return}
   last=n;trail.hidden=false;
   ctx.beginPath();ctx.rect(left,top,w,h);ctx.moveTo(x+r+1,y);ctx.arc(x,y,r+1,0,Math.PI*2);ctx.clip('evenodd');
   const d=m10D(),duration=[6000,5600,5200][n],color=(d?['211,227,255','244,234,216','194,223,255']:['205,220,255','237,233,255','198,222,255'])[n];
   if(d)dWidths??=Array.from({length:17},(_,j)=>.61*Math.pow(1-j/16,1.48));
   const start=performance.now();
   const head=m12fSky?[0,0]:null,tail=m12fSky?Array.from({length:17},()=>[0,0]):null,normal=m12fSky?Array.from({length:17},()=>[0,0]):null;
   // Clear the union of ALL prior painted areas, not merely last frame:
   // antialiased clip-edge residuals receive the same repeated clears.
   // 8 CSS pixels conservatively cover the 5px glow rect, strokes, AA,
   // and the <1px ribbon. Fresh size() resets all pixels.
   const dirty=m12jComet&&m6C()?{x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity}:null;
   let testClear=0,testFull=0;
   const include=(a,b)=>{dirty.x0=Math.min(dirty.x0,a);dirty.y0=Math.min(dirty.y0,b);dirty.x1=Math.max(dirty.x1,a);dirty.y1=Math.max(dirty.y1,b);};
   function frame(now){
     const u=clamp((now-start)/duration);
     let l=left,t=top,rr=left+w,bb=top+h;
     if(dirty&&Number.isFinite(dirty.x0)){
       l=Math.max(left,Math.floor(dirty.x0-8));t=Math.max(top,Math.floor(dirty.y0-8));
       rr=Math.min(left+w,Math.ceil(dirty.x1+8));bb=Math.min(top+h,Math.ceil(dirty.y1+8));
     }
     ctx.clearRect(l,t,rr-l,bb-t);
     if(inspect){testClear+=(rr-l)*(bb-t);testFull+=w*h;}
     const progress=n===1?u*(.87+.13*u):u;
     const length=Math.min((d?[28,38,31]:m6C()?[29,40,32]:polished()?[26,38,30]:[31,46,36])[n],curve.len*.24)*(.25+.75*smooth(u/.29))*(m6C()?(.55+.45*smooth((1-u)/.28)):1);
     const [a,b]=curve.at(progress,head),alpha=m6C()?smooth(u/.20)*smooth((1-u)/(n===2?.30:.49)):smooth(u/.17)*smooth((1-u)/(n===2?.22:.57));
     if(dirty)include(a,b);
     const glow=ctx.createRadialGradient(a,b,0,a,b,polished()?3.4:4.2);
     glow.addColorStop(0,'rgba('+color+','+(d?.60:.68)+')');glow.addColorStop(1,'rgba('+color+',0)');
     ctx.globalAlpha=alpha;ctx.fillStyle=glow;ctx.fillRect(a-5,b-5,10,10);
     ctx.fillStyle='#f0f5ff';ctx.globalAlpha=alpha*[.57,.72,.68][n];
     ctx.beginPath();ctx.arc(a,b,n===0?.81:.94,0,Math.PI*2);ctx.fill();
     const far=Math.min(length,progress*curve.len);
     if(far>1){
       let m6Points=null;
       if(m6C()){
         if(tail){if(m12gSky)curve.sampleTail(progress,far,tail);else for(let j=0;j<=16;j++)curve.at(progress-far*j/(16*curve.len),tail[j]);m6Points=tail;}
         else m6Points=Array.from({length:17},(_,j)=>curve.at(progress-far*j/(16*curve.len)));
       }
       if(dirty){
         // Candidate only in C/D (tail array already computed), guard any
         // unusual live variant change by clearing the whole canvas thereafter.
         if(m6Points)for(const q of m6Points)include(q[0],q[1]);
         else {include(left,top);include(left+w,top+h);}
       }
       const end=m6Points?m6Points[16]:curve.at(progress-far/curve.len);
       const grad=ctx.createLinearGradient(a,b,...end);
       for(const [t,o] of (d?[[0,.84],[.16,.49],[.42,.22],[.72,.045],[1,0]]:m6C()?[[0,.78],[.16,.52],[.42,.26],[.72,.055],[1,0]]:[[0,.83],[.27,.45],[.72,.1],[1,0]]))grad.addColorStop(t,'rgba('+color+','+o+')');
       ctx.lineCap='round';ctx.strokeStyle=grad;
       ctx.beginPath();ctx.moveTo(a,b);
       for(let j=1;j<=16;j++)ctx.lineTo(...(m6Points?m6Points[j]:curve.at(progress-far*j/(16*curve.len))));
       const brightness=m6C()?smooth(u/.25)*smooth((1-u)/(n===2?.21:.35)):smooth(u/.24)*smooth((1-u)/(n===2?.23:.49));
       if(!polished()){
        for(const [width,opacity] of [[3.5,.075],[1.7,.15],[.78,.6]]){
          ctx.lineWidth=width;ctx.globalAlpha=brightness*opacity;ctx.stroke()
        }
      }else{
        // One thin outer trace and a continuous tapered ribbon. Same 16
        // samples and two raster passes instead of the original three.
        ctx.lineWidth=2.2;ctx.globalAlpha=brightness*.10;ctx.stroke();
        const pts=m6Points||Array.from({length:17},(_,j)=>curve.at(progress-far*j/(16*curve.len)));
        const edge=(q,j,side)=>{
          const p=pts[Math.max(0,j-1)],n=pts[Math.min(16,j+1)],dx=n[0]-p[0],dy=n[1]-p[1],d=Math.hypot(dx,dy)||1;
          const half=m6C()?.60*Math.pow(1-j/16,1.30):.56*Math.pow(1-j/16,.82);
          return [q[0]-side*dy/d*half,q[1]+side*dx/d*half];
        };
        if(d){
          // Reuse each normal for both sides; no extra segments, fill or stroke.
          const calcNormal=(q,j,out)=>{
            const p=pts[Math.max(0,j-1)],n=pts[Math.min(16,j+1)],dx=n[0]-p[0],dy=n[1]-p[1],len=Math.hypot(dx,dy)||1;
            const xx=dy/len*dWidths[j],yy=dx/len*dWidths[j];
            if(out){out[0]=xx;out[1]=yy;return out;}return [xx,yy];
          };
          let normals;
          if(normal){for(let j=0;j<=16;j++)calcNormal(pts[j],j,normal[j]);normals=normal;}
          else normals=pts.map((q,j)=>calcNormal(q,j,null));
          ctx.beginPath();ctx.moveTo(pts[0][0]-normals[0][0],pts[0][1]+normals[0][1]);
          for(let j=1;j<=16;j++)ctx.lineTo(pts[j][0]-normals[j][0],pts[j][1]+normals[j][1]);
          for(let j=16;j>=0;j--)ctx.lineTo(pts[j][0]+normals[j][0],pts[j][1]-normals[j][1]);
        }else{
        ctx.beginPath();ctx.moveTo(...edge(pts[0],0,1));
        for(let j=1;j<=16;j++)ctx.lineTo(...edge(pts[j],j,1));
        for(let j=16;j>=0;j--)ctx.lineTo(...edge(pts[j],j,-1));
        }
        ctx.closePath();ctx.fillStyle=grad;ctx.globalAlpha=brightness*.75;ctx.fill();
      }
     }
     if(fixedPhase!=null)return;
     if(u<1)raf=requestAnimationFrame(frame);
     else stop()
   }
   if(fixedPhase==null)raf=requestAnimationFrame(frame);
   else if(Array.isArray(fixedPhase)){
     // Only the existing explicit diagnostic hook can pass this array.
     for(const u of fixedPhase){frame(start+duration*u);inspect?.(ctx,testClear,testFull);}
   }else frame(start+duration*fixedPhase);
 }
 const restart=()=>{stop();schedule()};
 document.addEventListener('visibilitychange',restart);
 reduced.addEventListener?.('change',restart);
 window.addEventListener('pointerdown',()=>{if(active)stop()},{passive:true});
 window.addEventListener('resize',restart);
 sky(g.cx,g.cy,g.R,g.mapMode);
 restart();
 // Test-only hook: no synthetic event or runtime selection required in production.
 if(typeof location!=='undefined'&&new URLSearchParams(location.search).has('m4visual')){
   window.__m4SkyProbe={
     reset(variant,motion=false){stop();clearTimeout(timer);m4TestMotion=motion;window.__m4Sky=variant;window.__m6Visual=variant==='D'?'D':variant==='C'?'C':'A';sx=sy=0;lon=g.lon0;lat=g.lat0;lastKey='';sky(g.cx,g.cy,g.R,g.mapMode);},
     sample(n,u){if(!valid||g.mapMode||g.k>1.06||g.interacting)throw Error('not a valid overview');play(n,u);},
     async sequence(n,phases){
       if(!valid||g.mapMode||g.k>1.06||g.interacting)throw Error('not a valid overview');
       const hashes=[];let clear=0,full=0;
       play(n,phases,(ctx,c,f)=>{
         clear=c;full=f;const image=ctx.getImageData(0,0,trail.width,trail.height);
         hashes.push(crypto.subtle.digest('SHA-256',image.data).then(v=>Array.from(new Uint8Array(v),x=>x.toString(16).padStart(2,'0')).join('')));
       });
       return {hashes:await Promise.all(hashes),clear,full,rect:[trail.width,trail.height]};
     },
     state(){return {sx,sy,active,valid,m11Cache:m11Curves.filter(Boolean).length,variant:m10D()?'D':m6C()?'C':polished()?'B':'A',trailHidden:trail.hidden,fieldHidden:field.hidden,guide:lights[1]?.style.transform,rect:[trail.width,trail.height]};},
     stop
   };
 }
}
