// Emergency relief renderer, used only when the primary Fields renderer cannot draw.
// Reuse the shipped lossless HL6 texture (ETOPO 2022: R elevation, G relief, B lights).
// No retired img/relief/* assets, new network dataset, or whole-earth RGB base.
// Vector country polygons remain the land mask; the ocean layer goes underneath.
const FALLBACK_MAP = 'img/hl6-2048.webp';
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;
uniform vec2 uC;uniform vec2 uO;uniform float uR;uniform vec4 uRot;uniform float uH;uniform float uS;
uniform vec4 uA;uniform float uMode;uniform sampler2D uT;uniform float uBl;uniform float uReef;
void main(){
  vec2 f=vec2(gl_FragCoord.x, uH-gl_FragCoord.y)/uS+uO;
  vec2 q=vec2((f.x-uC.x)/uR, -(f.y-uC.y)/uR);
  float r2=dot(q,q); if(r2>=1.) discard;
  float qz=sqrt(1.-r2);
  float c0=uRot.x,s0=uRot.y,cp=uRot.z,sp=uRot.w;
  float Z=cp*q.y+sp*qz, W=-sp*q.y+cp*qz;
  float X=W*c0-q.x*s0, Y=W*s0+q.x*c0;
  float u=atan(Y,X)/6.2831853+0.5, v=0.5-asin(clamp(Z,-1.,1.))/3.1415927;
  // HL6 stores signed quadratic elevations in R and hillshade in G.
  // Convert the signed elevation to the old fallback's bathymetry/height tone.
  vec3 hlSample=texture2D(uT,vec2(u,v)).rgb;
  float n=hlSample.r*255.-128.;
  float hm=n*abs(n)*(n<0.?11500./16384.:9000./16129.);
  float hb=hm<0. ? (127./255.)*clamp(1.+hm/6000.,0.,1.) : (128.+127.*sqrt(clamp(hm/5000.,0.,1.)))/255.;
  float edge=smoothstep(0.0,0.18,qz);
  // pH: режим 2 — во время жеста один проход вместо двух: где по тону глубин море — ступени глубины, где суша — отмывка
  if(uMode<0.5||(uMode>1.5&&hb<0.497)){
    // pG (п.3, направление 2): 5 плавных ступеней глубины — шельф < 200 м, склон < 1 км, 1–2 км, 2–4 км, бездна;
    // переход ступени — smoothstep шириной ≈ 0,035 по тону (≈ 60–150 м глубины): без «лесенки» пикселей
    float t=clamp(hb*2.,0.,1.);
    vec3 c=vec3(0.039,0.063,0.133);                                   // #0A1022 бездна > 4 км
    c=mix(c,vec3(0.055,0.090,0.180),smoothstep(0.125,0.16,t));        // #0E172E 2–4 км
    c=mix(c,vec3(0.075,0.122,0.231),smoothstep(0.36,0.395,t));        // #131F3B 1–2 км
    c=mix(c,vec3(0.098,0.157,0.286),smoothstep(0.55,0.585,t));        // #192849 200 м – 1 км
    c=mix(c,vec3(0.145,0.231,0.392),smoothstep(0.785,0.82,t));        // #253B64 шельф (pH: светлее)
    c=mix(c,vec3(0.165,0.247,0.408),smoothstep(0.93,0.985,t)*0.6);    // у самого берега чуть светлее
    // pI (ревьюер п.7): вблизи (k ≥ 8) у мелководья < ≈30 м — лагуна #2D6FA0 и светлая кромка рифа #5FA8D8 · 0,5
    c=mix(c,vec3(0.176,0.435,0.627),smoothstep(0.955,0.985,t)*uReef*0.85);
    float reef=smoothstep(0.935,0.955,t)*(1.-smoothstep(0.965,0.985,t));
    c=mix(c,vec3(0.373,0.659,0.847),reef*uReef*0.5);
    float a=(uMode>1.5?0.96:uA.z)*mix(0.55,1.,edge);
    gl_FragColor=vec4(c*a,a);
    return;
  }
  float h=hlSample.g;
  if(uBl>0.){   // pH: на шаре — отмывка сглажена на 1 тексель L0 (без мелкой ряби)
    float hb4=(texture2D(uT,vec2(u+0.00048828125,v)).g+texture2D(uT,vec2(u-0.00048828125,v)).g+texture2D(uT,vec2(u,v+0.0009765625)).g+texture2D(uT,vec2(u,v-0.0009765625)).g)*0.25;
    h=mix(h,(h+hb4*2.)/3.,uBl);
  }
  h-=0.5;
  h=sign(h)*pow(abs(h)*2.,0.75)*0.5;                 // смелее средние склоны
  float hz=smoothstep(0.67,0.93,hb);                  // высотный пояс: ≈700 м → 3700 м
  // pG (п.2): на равнинах (< 300 м) мелкой ряби меньше — рельеф ×0,4, к 1000 м — полный (горы как в Альпах)
  float pl=0.28+0.72*smoothstep(0.63,0.74,hb);
  // pG (п.3): лёд Гренландии и Антарктиды — в тон суши: без светлой «дымки» высот и тише свет
  float lat=90.-v*180., lon=u*360.-180.;
  float ice=max(1.-smoothstep(-64.,-60.,lat), (lon>-74.&&lon<-11.&&lat>59.5&&!(lat<66.7&&lon>-25.))?1.:0.);
  hz*=1.-ice; pl*=1.-0.5*ice;
  pl*=1.-smoothstep(85.5,89.,abs(lat));
  pl*=max(smoothstep(0.485,0.515,hb),1.-smoothstep(-62.,-58.,lat));   // (Антарктида: ложе ниже моря — лёд считаем сушей)   // pH (ревьюер п.1): отмывка только на суше — мелководье SRTM (−120…0 м) давало «блоки» и шов в море   // pH: у полюсов равнопромежуточная текстура сходится в «звезду» — отмывку гасим
  float a=clamp((h>0.? h*uA.x : -h*uA.y)*2.*edge*pl,0.,1.);
  float ha=hz*uA.z*edge;
  vec3 c=(h>0.? vec3(0.96,0.94,1.0)*a : vec3(0.03,0.01,0.10)*a);   // тень — глубокий индиго, не чёрная
  float al=a;
  c=c*(1.-ha)+vec3(0.90,0.92,1.0)*ha; al=al+ha*(1.-al);
  // pH: низины на ступень темнее (тон «физической карты» направления 2: равнина глубже, горы светлее) — и на Фиолете, и на чужой суше
  float lw=(1.-smoothstep(0.56,0.70,hb))*smoothstep(0.49,0.52,hb)*uA.w*edge;
  c=c*(1.-lw)+vec3(0.02,0.015,0.07)*lw; al=al+lw*(1.-al);
  gl_FragColor=vec4(c,al);
}`;

const OFF = typeof location !== 'undefined' && /[?&]norelief/.test(location.search);
export const OLD = typeof location !== 'undefined' && /[?&]oldrelief/.test(location.search);
const RD = typeof location !== 'undefined' && /[?&]rd2/.test(location.search) ? 2 : 1;
export class Relief {
  constructor() {
    this.ok=false;this.ready=false;this.wait=new Set();this.drawn=0;
    if(OFF)return;
    try {
      const c=document.createElement('canvas'),gl=c.getContext('webgl',{premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false,alpha:true});
      if(!gl)return;
      this.c=c;this.gl=gl;
      const sh=(t,s)=>{const a=gl.createShader(t);gl.shaderSource(a,s);gl.compileShader(a);if(!gl.getShaderParameter(a,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(a));return a;};
      const pr=this.pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);
      if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr);
      const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      const loc=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
      this.u=Object.fromEntries(['uC','uO','uR','uRot','uH','uS','uA','uMode','uT','uBl','uReef'].map(n=>[n,gl.getUniformLocation(pr,n)]));
      gl.uniform1i(this.u.uT,0);this.ok=true;
      const wake=()=>{for(const g of this.wait)g.dirty=true;this.wait.clear();};
      const fail=()=>{this.ok=false;this.ready=false;wake();};
      const im=new Image();im.decoding='async';
      im.onload=()=>{
        if(!this.ok)return;
        try {
          const t=this.tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);
          gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
          this.ready=true;try{performance.mark('w-fallback-relief');}catch{}wake();
        }catch(e){console.warn('fallback relief',e);fail();}
      };
      im.onerror=fail;
      c.addEventListener('webglcontextlost',e=>{e.preventDefault();fail();});
      im.src=FALLBACK_MAP;
    }catch(e){console.warn('fallback relief',e);this.ok=false;}
  }
  // No legacy RGB base exists: keep the exact vector fill and land contours.
  drawBase(){return false;}
  run(ctx,g,mode,A,layers){
    if(!this.ok||OFF)return;
    if(!this.ready){this.wait.add(g);return;}
    const x0=Math.max(0,Math.floor(g.cx-g.R)),y0=Math.max(0,Math.floor(g.cy-g.R));
    const x1=Math.min(g.w,Math.ceil(g.cx+g.R)),y1=Math.min(g.h,Math.ceil(g.cy+g.R));
    if(x1-x0<2||y1-y0<2)return;
    const gl=this.gl,c=this.c,s=Math.min(RD,g.dpr||1)*0.6;
    const W=Math.max(1,Math.round((x1-x0)*s)),H=Math.max(1,Math.round((y1-y0)*s));
    const CW=Math.ceil(g.w*Math.min(RD,g.dpr||1)),CH=Math.ceil(g.h*Math.min(RD,g.dpr||1));
    if(c.width<CW||c.height<CH){c.width=Math.max(c.width,CW);c.height=Math.max(c.height,CH);}
    gl.viewport(0,0,W,H);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.pr);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.tex);
    const u=this.u;gl.uniform2f(u.uC,g.cx,g.cy);gl.uniform2f(u.uO,x0,y0);gl.uniform1f(u.uR,g.R);gl.uniform4f(u.uRot,g.c0,g.s0,g.cp,g.sp);
    gl.uniform1f(u.uH,H);gl.uniform1f(u.uS,W/(x1-x0));gl.uniform4f(u.uA,A[0],A[1],A[2],A[3]);gl.uniform1f(u.uMode,mode);
    gl.uniform1f(u.uReef,Math.max(0,Math.min(1,(g.k-7)/3)));gl.uniform1f(u.uBl,this.blur||0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);this.drawn++;
    for(const L of layers||[{a:1}]){if(L.a<=0.01)continue;ctx.save();if(L.clip)ctx.clip(L.clip,L.rule||'nonzero');ctx.globalAlpha=L.a;ctx.drawImage(c,0,c.height-H,W,H,x0,y0,x1-x0,y1-y0);ctx.restore();}
  }
  drawBoth(ctx,g,a,P=RELIEF){if(!OLD&&a>0.01)this.run(ctx,g,2,[P.light*a*0.75,P.dark*a*0.75,P.alt*a,P.low*a]);}
  draw(ctx,g,a,P=RELIEF,layers,blur=0){this.blur=blur;if(a>0.01)this.run(ctx,g,1,OLD?[0.30*a,0.62*a,0,0]:[P.light*a,P.dark*a,P.alt*a*(1+0.5*blur),P.low*a*(1+0.6*blur)],layers);this.blur=0;}
  drawSea(ctx,g,a,P=RELIEF){if(!OLD&&a>0.01)this.run(ctx,g,0,[0,0,P.sea*a,0]);}
}
export const RELIEF = { low:0.16,sea:0.96,light:0.62,dark:0.95,alt:0.16,shelf:0.75,deep:0.50,shelfC:[0x2A/255,0x40/255,0x7A/255] };
let shared=null;
export const relief=()=>shared||(shared=window._relief=new Relief());
