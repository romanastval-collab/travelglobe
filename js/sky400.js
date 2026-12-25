// The same travel camera drives the occultation mask and the three projected paths.
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export function arc(n,cx,cy,r){
  const paths=[
    [[1.12,-1.34],[.48,-1.04],[-.07,-1.03],[-.68,-1.2]],
    [[-.21,-1.04],[-.58,-.99],[-.99,-.67],[-1.11,-.19]],
    [[1.10,-.27],[.96,-.54],[.74,-.79],[.49,-.848]]
  ];
  let len=0,points=[];
  for(let i=0;i<=180;i++){
    const u=i/180,v=1-u,weights=[v*v*v,3*v*v*u,3*v*u*u,u*u*u];
    let x=cx,y=cy;
    paths[n].forEach(([a,b],j)=>{x+=a*r*weights[j];y+=b*r*weights[j]});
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
 function stop(){
   active=false;cancelAnimationFrame(raf);clearTimeout(timer);trail.hidden=true;

 }
 function sky(x,y,r,off){
   const w=innerWidth,h=innerHeight,key=[w,h,x,y,r,off].join('/');
   if(key===geometry)return;
   geometry=key;valid=!off&&r>12;
   if(active){stop();schedule()}
   field.hidden=!valid;

   if(!valid)return;
   const ctx=size(field,w,Math.min(h,y+r+45));
   if(!ctx)return;
   let seed=147;
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   // A distant, still layer. Attenuate near the atmosphere and keep the title quiet.
   for(let i=0;i<Math.min(660,Math.round(w*h/1580));i++){
     const a=rand()*w,b=rand()*h,p=rand(),cool=rand();
     const k=smooth((Math.hypot(a-x,b-y)-r-5)/25);
     if(!k||b>y+r+45)continue;
     ctx.fillStyle=cool<.16?'#ffebd4':cool<.65?'#b9d1ff':'#e3ebff';
     ctx.globalAlpha=(.16+.41*p*p)*k*(a<w*.5&&b<105?.45:1);
     ctx.beginPath();ctx.arc(a,b,.31+.45*p**3,0,Math.PI*2);ctx.fill();
   }
 }
 const old=g.checkSky;
 g.checkSky=(x,y,r,map)=>{old?.(x,y,r,map);sky(x,y,r,map||g.k>1.06)};
 let last=-1;
 function schedule(delay=44000+Math.random()*31000){
   clearTimeout(timer);
   if(!document.hidden&&!reduced.matches)timer=setTimeout(launch,delay);
 }
 function launch(){
   if(document.hidden||reduced.matches)return;
   if(!valid||g.mapMode||g.k>1.06||g.interacting||
      document.documentElement.dataset.theme==='light'||
      document.querySelector('#splash,body.intro,body.on-profile,body.pg-on,.modal.on,#addcard.on')||
      getComputedStyle(document.getElementById('globe')).visibility!=='visible'){
     schedule(5000);return;
   }
   play(nextComet(last));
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
     else {stop();schedule()}
   }
   raf=requestAnimationFrame(frame);
 }
 const restart=()=>{stop();schedule(5000)};
 document.addEventListener('visibilitychange',restart);
 reduced.addEventListener?.('change',restart);
 window.addEventListener('pointerdown',()=>{if(active){stop();schedule()}},{passive:true});
 window.addEventListener('resize',restart);
 sky(g.cx,g.cy,g.R,g.mapMode||g.k>1.06);
 restart();
}
