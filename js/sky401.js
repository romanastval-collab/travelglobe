// The same travel camera drives the occultation mask and the three projected paths.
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
  function at(t){
    const d=clamp(t)*len;
    let a=0,b=180;
    while(b-a>1){let m=(a+b)>>1;if(points[m].len<d)a=m;else b=m}
    const p=points[a],q=points[b],k=(d-p.len)/(q.len-p.len);
    return [p.x+k*(q.x-p.x),p.y+k*(q.y-p.y)];
  }
  return {at,len,points}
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
 const wrap=(v,m)=>((v%m)+m)%m;
 // The procedural star positions and appearance depend only on viewport dimensions.
 // Keep the exact seed and arithmetic, but regenerate only on resize, not on every camera frame.
 let fineW=0,fineH=0,fineStars=[];
 function fineStarsFor(w,h){
   if(w===fineW&&h===fineH)return fineStars;
   fineW=w;fineH=h;fineStars=[];
   let seed=147;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   for(let i=0;i<Math.min(660,Math.round(w*h/1580));i++){
     const x=rand()*w,y=rand()*h,p=rand(),cool=rand();
     fineStars.push([x,y,.31+.45*p**3,.16+.41*p*p,cool<.16?'#ffebd4':cool<.65?'#b9d1ff':'#e3ebff']);
   }
   return fineStars;
 }
 function stop(){
   active=false;cancelAnimationFrame(raf);trail.hidden=true;
 }
 function sky(x,y,r,off){
   const w=innerWidth,h=innerHeight,key=[w,h,x,y,r,off].join('/');
   const delta=((lon-g.lon0+540)%360+360)%360-180;
   if(!off&&!reduced.matches&&Number.isFinite(delta+lat+g.lat0)){
     sx+=delta*r*Math.PI/180*Math.max(.25,Math.cos(lat*Math.PI/180));
     sy+=(g.lat0-lat)*r*Math.PI/180;
   }
   lon=g.lon0;lat=g.lat0;
   const state=[key,sx,sy,g.textured].join('/');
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
   const ctx=context;
   ctx.clearRect(0,0,w,h);
   const dot=(a,b,radius,alpha,color)=>{
     const k=smooth((Math.hypot(a-x,b-y)-r-4)/18);
     if(!k||b>y+r+45)return;
     ctx.fillStyle=color;ctx.globalAlpha=k*alpha;
     ctx.beginPath();ctx.arc(a,b,radius,0,Math.PI*2);ctx.fill()
   };
   for(const [x0,y0,radius,alpha,color] of fineStarsFor(w,h)){
     const a=wrap(x0+sx*.006,w),b=wrap(y0+sy*.006,h);
     dot(a,b,radius,alpha*(a<w*.5&&b<105?.45:1),color)
   }
   const detailed=g.textured;
   stars.forEach(([a,b,rad,o],i)=>{
     if(!detailed&&i%2)return;
     dot(wrap(a*w+sx*.04,w),wrap(b*h+sy*.04,h),rad,detailed?Math.min(.67,o):.25+.35*o,'#d0dbf5')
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
     a=wrap(a+sx*offsets[i],w);b=wrap(b+sy*offsets[i],h);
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
 function play(n){
   stop();
   active=true;
   const r=g.R,x=g.cx,y=g.cy,curve=arc(n,x,y,r);
   const xs=curve.points.map(p=>p.x),ys=curve.points.map(p=>p.y);
   const left=Math.floor(Math.min(...xs)-10),top=Math.floor(Math.min(...ys)-10);
   const w=Math.ceil(Math.max(...xs)+10-left),h=Math.ceil(Math.max(...ys)+10-top);
   const ctx=size(trail,w,h,left,top);
   if(!ctx){stop();schedule();return}
   last=n;trail.hidden=false;
   ctx.beginPath();ctx.rect(left,top,w,h);ctx.moveTo(x+r+1,y);ctx.arc(x,y,r+1,0,Math.PI*2);ctx.clip('evenodd');
   const duration=[6000,5600,5200][n],color=['205,220,255','237,233,255','198,222,255'][n];
   const start=performance.now();
   function frame(now){
     const u=clamp((now-start)/duration);
     ctx.clearRect(left,top,w,h);
     const progress=n===1?u*(.87+.13*u):u;
     const length=Math.min([31,46,36][n],curve.len*.24)*(.25+.75*smooth(u/.29));
     const [a,b]=curve.at(progress),alpha=smooth(u/.17)*smooth((1-u)/(n===2?.22:.57));
     const glow=ctx.createRadialGradient(a,b,0,a,b,4.2);
     glow.addColorStop(0,'rgba('+color+',.68)');glow.addColorStop(1,'rgba('+color+',0)');
     ctx.globalAlpha=alpha;ctx.fillStyle=glow;ctx.fillRect(a-5,b-5,10,10);
     ctx.fillStyle='#f0f5ff';ctx.globalAlpha=alpha*[.57,.72,.68][n];
     ctx.beginPath();ctx.arc(a,b,n===0?.81:.94,0,Math.PI*2);ctx.fill();
     const far=Math.min(length,progress*curve.len);
     if(far>1){
       const end=curve.at(progress-far/curve.len);
       const grad=ctx.createLinearGradient(a,b,...end);
       for(const [t,o] of [[0,.83],[.27,.45],[.72,.1],[1,0]])grad.addColorStop(t,'rgba('+color+','+o+')');
       ctx.lineCap='round';ctx.strokeStyle=grad;
       ctx.beginPath();ctx.moveTo(a,b);
       for(let j=1;j<=16;j++)ctx.lineTo(...curve.at(progress-far*j/(16*curve.len)));
       const brightness=smooth(u/.24)*smooth((1-u)/(n===2?.23:.49));
       for(const [width,opacity] of [[3.5,.075],[1.7,.15],[.78,.6]]){
         ctx.lineWidth=width;ctx.globalAlpha=brightness*opacity;ctx.stroke()
       }
     }
     if(u<1)raf=requestAnimationFrame(frame);
     else stop()
   }
   raf=requestAnimationFrame(frame);
 }
 const restart=()=>{stop();schedule()};
 document.addEventListener('visibilitychange',restart);
 reduced.addEventListener?.('change',restart);
 window.addEventListener('pointerdown',()=>{if(active)stop()},{passive:true});
 window.addEventListener('resize',restart);
 sky(g.cx,g.cy,g.R,g.mapMode);
 restart();
}
