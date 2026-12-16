// r4/relief (консилиум «Глобус», круг 4, картограф): объёмный рельеф и батиметрия шара «Паспорт».
// Данные: SRTM30_PLUS (≈1 км, суша+дно; Becker et al. 2009) → равнопромежуточная сетка 16384×8192, отмывка запечена
// (/tmp/g233/r4/relief-tools/bake.py): многонаправленный свет (4 азимута, MDOW), мягкие тени (рассеянная затенённость), тон высот/глубин.
//   img/relief/shade0.webp 4096×2048 — весь мир (≈9,8 км), всегда в памяти;
//   img/relief/hb0.webp   2048×1024 — тон: 0…127 море (0 — 6 км глубины, 127 — берег), 128…255 суша (0 → 5000 м, корень);
//   img/relief/s1_i_j.webp, s2_i_j.webp — листы 2048² уровней 8192×4096 (≈4,9 км) и 16384×8192 (≈2,4 км), только где есть суша.
// Вблизи (k ≥ 2,5) из листов собирается «окно» 4096×2048 вокруг центра экрана и подмешивается в шейдер вместо мирового.
// Два прохода: drawSea — под сушей (свет мелководья/шельфа, глубина темнее), draw — поверх суши (свет/тень + светлее в горах).
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FS = `precision highp float;
uniform vec2 uC;uniform vec2 uO;uniform float uR;uniform vec4 uRot;uniform float uH;uniform float uS;
uniform vec4 uA;uniform float uMode;uniform sampler2D uT;uniform sampler2D uB;uniform sampler2D uD;uniform vec4 uDB;uniform float uDa;uniform float uEa;uniform vec4 uHas;
uniform vec3 uShelf;uniform float uBl;uniform float uSh;
uniform sampler2D uD2;uniform vec4 uDB2;uniform vec4 uHas2;uniform float uDa2;uniform float uEa2;uniform float uX;
// pJ (мерцание): два окна подробных листов — старое (uD2) и новое (uD); смена окна или уровня — кроссфейд uX за 220 мс, без скачка
float wmask(vec4 DB,vec4 HS,float Da,float u,float v,out vec2 dS,out vec2 dH){
  vec2 d=vec2(fract(u-DB.x),v-DB.y)/DB.zw;
  float sa=step(0.5,d.x), sb=step(0.5,d.y);
  float fy=clamp(fract(d.y*2.),0.0003,0.9997);
  dS=vec2(d.x,(sb*2.+fy)*0.25); dH=vec2(d.x,(sb*2.+1.+fy)*0.25);
  if(Da<=0.||d.x<=0.||d.x>=1.||d.y<=0.||d.y>=1.) return 0.;
  float hs=sb<0.5? mix(HS.x,HS.y,sa) : mix(HS.z,HS.w,sa);
  return hs*smoothstep(0.,0.03,min(min(d.x,1.-d.x),min(d.y,1.-d.y)));
}
float shd(sampler2D T,vec2 dS,float sh){
  float hw=texture2D(T,dS).r;
  if(sh>0.){ float ex=1./4096., ey=1./8192.;
    float hn=(texture2D(T,dS+vec2(ex,0.)).r+texture2D(T,dS-vec2(ex,0.)).r+texture2D(T,dS+vec2(0.,ey)).r+texture2D(T,dS-vec2(0.,ey)).r)*0.25;
    hw=clamp(hw+(hw-hn)*sh,0.,1.); }
  return hw;
}uniform sampler2D uBase;uniform float uUc;uniform float uReef;
void main(){
  vec2 f=vec2(gl_FragCoord.x, uH-gl_FragCoord.y)/uS+uO;
  vec2 q=vec2((f.x-uC.x)/uR, -(f.y-uC.y)/uR);
  float r2=dot(q,q); if(r2>=1.) discard;
  float qz=sqrt(1.-r2);
  float c0=uRot.x,s0=uRot.y,cp=uRot.z,sp=uRot.w;
  float Z=cp*q.y+sp*qz, W=-sp*q.y+cp*qz;
  float X=W*c0-q.x*s0, Y=W*s0+q.x*c0;
  float u=atan(Y,X)/6.2831853+0.5, v=0.5-asin(clamp(Z,-1.,1.))/3.1415927;
  float hb=texture2D(uB,vec2(u,v)).r;
  if(uMode>2.5){
    // pI: основа шара — запечённая «ночная физическая карта» (img/relief/base.webp) + свет в шейдере:
    // край 0,38 + 0,62·μ^0,55, диффуз 0,72 + 0,28·max(0, N·L) (свет сверху слева ≈ 28°), мягкий блик солнца на воде #9DB4FF.
    // Шов текстуры уведён на обратную сторону шара (ut), поэтому мип-уровни не дают линии
    float ut=uUc+fract(u-uUc+0.5)-0.5;
    vec3 b=texture2D(uBase,vec2(ut,v)).rgb;
    vec3 N=vec3(q.x,q.y,qz), L=normalize(vec3(-0.46,0.56,0.69));
    float dif=0.72+0.28*max(0.,dot(N,L));
    float limb=0.38+0.62*pow(qz,0.55);
    vec3 col=b*dif*limb;
    float wat=1.-smoothstep(0.488,0.505,hb);
    vec3 Hh=normalize(L+vec3(0.,0.,1.));
    float spc=pow(max(dot(N,Hh),0.),28.);
    col+=vec3(0.616,0.706,1.0)*spc*0.10*wat;
    float aa=clamp((1.-sqrt(r2))*uR*uS*1.2,0.,1.);
    gl_FragColor=vec4(col*uA.x*aa,uA.x*aa);
    return;
  }
  // pG: окно 2×2 листа прямо в текстуре 4096×8192 (texSubImage2D, без 2D-холста): строки листа — отмывка, под ней — тон глубин
  vec2 dS,dH,dS2,dH2;
  float wm=wmask(uDB,uHas,uDa,u,v,dS,dH)*uX, wm2=wmask(uDB2,uHas2,uDa2,u,v,dS2,dH2)*(1.-uX);
  if(wm2>0.&&uEa2>0.) hb=mix(hb,texture2D(uD2,dH2).r,wm2*uEa2);
  if(wm>0.&&uEa>0.) hb=mix(hb,texture2D(uD,dH).r,wm*uEa);   // глубины 2,4 км вблизи (атоллы, шельф)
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
  float h=texture2D(uT,vec2(u,v)).r;
  if(uBl>0.){   // pH: на шаре — отмывка сглажена на 1 тексель L0 (без мелкой ряби)
    float hb4=(texture2D(uT,vec2(u+0.000244,v)).r+texture2D(uT,vec2(u-0.000244,v)).r+texture2D(uT,vec2(u,v+0.000488)).r+texture2D(uT,vec2(u,v-0.000488)).r)*0.25;
    h=mix(h,(h+hb4*2.)/3.,uBl);
  }
  if(wm2>0.) h=mix(h,shd(uD2,dS2,uSh),wm2);
  if(wm>0.) h=mix(h,shd(uD,dS,uSh),wm);   // pH: нерезкая маска вблизи (uSh)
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
const BASE = 'img/relief/';
const RD = typeof location !== 'undefined' && /[?&]rd2/.test(location.search) ? 2 : 1;   // плотность отмывки: 1 — как в pF (на iPhone @3 разницы на глаз почти нет, отмывка мягкая); ?rd2 — полная
const LV = { 1: { w: 8192, h: 4096 }, 2: { w: 16384, h: 8192 } };
// pG: L2 (2,4 км) — только листы своих стран демо-данных (11 из 32; spec-relief 3.2 «вариант только страны пользователя»),
// лист r2_i_j 2048×4096: сверху отмывка, снизу тон глубин. Остальной мир — L1 (4,9 км)
const SHEETS = { 1: new Set('0_0 0_1 1_0 1_1 2_0 2_1 3_0 3_1'.split(' ')),
  2: new Set('3_0 3_1 4_0 4_1 5_0 5_1 5_2 6_0 6_1 7_0 7_1'.split(' ')) };
export class Relief {
  constructor() {
    this.ok = false; this.ready = false; this.wait = new Set();
    this.img = new Map(); this.win = null; this.winKey = '';
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, alpha: true });
      if (!gl) return;
      this.c = c; this.gl = gl;
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
      gl.useProgram(pr); this.pr = pr;
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      this.u = Object.fromEntries(['uC', 'uO', 'uR', 'uRot', 'uH', 'uS', 'uA', 'uMode', 'uT', 'uB', 'uD', 'uDB', 'uDa', 'uShelf', 'uEa', 'uHas', 'uBl', 'uSh', 'uBase', 'uUc', 'uReef', 'uD2', 'uDB2', 'uHas2', 'uDa2', 'uEa2', 'uX'].map(n => [n, gl.getUniformLocation(pr, n)]));
      gl.uniform1i(this.u.uT, 0); gl.uniform1i(this.u.uB, 1); gl.uniform1i(this.u.uD, 2); gl.uniform1i(this.u.uBase, 4); gl.uniform1i(this.u.uD2, 5);
      this.ok = true;
      let n = 0;
      const done = () => { if (++n === 2) { this.ready = true; for (const g of this.wait) g.dirty = true; this.wait.clear(); } };
      this.tex(0, OLD ? 'img/relief.webp' : BASE + 'shade0.webp', done);
      this.tex(1, BASE + 'hb0.webp', done);
      this.tD = gl.createTexture(); this.texParams(2, this.tD, false); this.tDok = false;
      this.tD2 = gl.createTexture(); this.texParams(5, this.tD2, false); this.tD2ok = false; this.slot = 0; this.win0 = null; this.xT = 0;
      c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; });
    } catch (e) { console.warn('relief', e); this.ok = false; }
  }
  // pI: основа шара — RGB 4096×2048 с мип-уровнями; грузится при первом показе шара
  baseTex() {
    if (this.bt) return this.bt.ok;
    const gl = this.gl, im = new Image(); this.bt = { ok: false }; im.decoding = 'async';
    im.onload = () => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D); this.bt.ok = true; for (const g of this.wait) g.dirty = true; this.wait.clear(); if (this.pend) this.pend.dirty = true;
    };
    im.src = BASE + 'base.webp'; return false;
  }
  // pI: шар целиком текстурой основы (a — прозрачность для перехода к векторной карте при приближении). Возвращает false, если не готово
  drawBase(ctx, g, a) { if (OLD || OFF || !this.ok || !this.ready) return false; this.pend = g; if (!this.baseTex()) return false; this.run(ctx, g, 3, [a, 0, 0, 0], [0, 0, 0]); return true; }
  texParams(unit, t, rep) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }
  tex(unit, src, cb) {
    const gl = this.gl, im = new Image(); im.decoding = 'async';
    im.onload = () => {
      const t = gl.createTexture(); this.texParams(unit, t, true);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, im); cb();
    };
    im.onerror = () => { this.ok = false; };
    im.src = src;
  }
  sheet(L, key, pre = 's') {
    let r = this.img.get(pre + L + '_' + key);
    if (!r) {
      r = { im: new Image(), ok: false }; r.im.decoding = 'async';
      r.im.onload = () => { r.ok = true; if (this.pend) this.pend.dirty = true; };
      r.im.onerror = () => { r.ok = 'x'; };
      r.im.src = `${BASE}${pre}${L}_${key}.webp`; this.img.set(pre + L + '_' + key, r);
    }
    return r;
  }
  // pJ (мерцание): уровень окна с гистерезисом (нет ↔ L1 на k 2,3 / 2,7, L1 ↔ L2 на 5,5 / 6,5); новое окно собирается в свободную
  // из двух текстур и проявляется кроссфейдом 220 мс поверх прежнего — и в покое, и во время жеста (не чаще раза в 300 мс)
  level(g) {
    const k = g.k, L0 = this.lv || 0;
    let L = L0;
    if (L0 === 0) L = k >= 2.7 ? (k >= 6.5 ? 2 : 1) : 0;
    else if (L0 === 1) L = k < 2.3 ? 0 : k >= 6.5 ? 2 : 1;
    else L = k < 5.5 ? (k < 2.3 ? 0 : 1) : 2;
    this.lv = L; return L;
  }
  detail(g) {
    if (OLD) return null;
    const L = this.level(g);
    let key = 'none', ix0 = 0, iy0 = 0, lv = null; const S = 2048;
    if (L) {
      lv = LV[L]; const nn = lv.w / S, nr = lv.h / S;
      const ll = g.invert(g.w / 2, g.h * 0.45) || [g.lon0, g.lat0];
      const px = (ll[0] + 180) / 360 * lv.w, py = (90 - ll[1]) / 180 * lv.h;
      const cur = this.win;   // гистерезис сдвига: прежнее окно держим, пока середина экрана не ближе 1/8 окна к его краю
      if (cur && cur.L === L) { const du = ((px / lv.w - cur.u0) % 1 + 1) % 1, dv = py / lv.h - cur.v0; if (du > cur.du / 8 && du < cur.du * 7 / 8 && dv > cur.dv / 8 && dv < cur.dv * 7 / 8) return cur; }
      ix0 = ((Math.round(px / S - 1) % nn) + nn) % nn; iy0 = Math.max(0, Math.min(nr - 2, Math.round(py / S - 1)));
      key = `${L}:${ix0}:${iy0}`;
    }
    if (key === this.winKey) return this.win;
    const now = performance.now();
    if ((g.interacting || g.moving) && now - (this.xT || 0) < 300) return this.win;
    let nw = null;
    if (L) {
      const nn = lv.w / S, need = [];
      for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const k = ((ix0 + a) % nn) + '_' + (iy0 + b); need.push({ a, b, k, has: SHEETS[L].has(k) }); }
      this.pend = g;
      const rs = need.map(n => [n, n.has ? this.sheet(L, n.k, L === 2 ? 'r' : 's') : null]);
      if (rs.some(([, r]) => r && r.ok === false)) return this.win;   // листы ещё грузятся — прежнее окно
      const slot = this.win ? 1 - this.win.slot : this.win0 ? 1 - this.win0.slot : 0, tex = slot ? this.tD2 : this.tD, unit = slot ? 5 : 2;
      const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
      const okk = slot ? 'tD2ok' : 'tDok';
      if (!this[okk]) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 4096, 8192, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, null); this[okk] = true; }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      const has = [0, 0, 0, 0];
      for (const [n, r] of rs) if (r && r.ok === true) { try { gl.texSubImage2D(gl.TEXTURE_2D, 0, n.a * S, n.b * 4096, gl.LUMINANCE, gl.UNSIGNED_BYTE, r.im); has[n.b * 2 + n.a] = 1; } catch (e) { } }
      nw = { slot, hasE: L === 2, L, has, u0: ix0 * S / lv.w, v0: iy0 * S / lv.h, du: 2 * S / lv.w, dv: 2 * S / lv.h };
    }
    this.win0 = this.win; this.win = nw; this.winKey = key; this.xT = now;
    return this.win;
  }
  run(ctx, g, mode, A, shelf, layers) {
    if (!this.ok || OFF) return;
    if (!this.ready) { this.wait.add(g); return; }
    const x0 = Math.max(0, Math.floor(g.cx - g.R)), y0 = Math.max(0, Math.floor(g.cy - g.R));
    const x1 = Math.min(g.w, Math.ceil(g.cx + g.R)), y1 = Math.min(g.h, Math.ceil(g.cy + g.R));
    if (x1 - x0 < 2 || y1 - y0 < 2) return;
    const gl = this.gl, c = this.c, s = Math.min(RD, g.dpr || 1) * 0.6;   // pJ (мерцание): одна плотность в жесте и в покое — без смены резкости при касании   // pH: жест — четверть плотности (было 0,34); (отмывка мягкая), покой — полная плотность экрана
    const W = Math.max(1, Math.round((x1 - x0) * s)), H = Math.max(1, Math.round((y1 - y0) * s));
    const CW = Math.ceil(g.w * Math.min(RD, g.dpr || 1)), CH = Math.ceil(g.h * Math.min(RD, g.dpr || 1));
    if (c.width < CW || c.height < CH) { c.width = Math.max(c.width, CW); c.height = Math.max(c.height, CH); }
    gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const u = this.u;
    const win = this.detail(g);
    gl.uniform2f(u.uC, g.cx, g.cy); gl.uniform2f(u.uO, x0, y0); gl.uniform1f(u.uR, g.R); gl.uniform4f(u.uRot, g.c0, g.s0, g.cp, g.sp);
    gl.uniform1f(u.uH, H); gl.uniform1f(u.uS, W / (x1 - x0)); gl.uniform4f(u.uA, A[0], A[1], A[2], A[3]); gl.uniform1f(u.uMode, mode);
    gl.uniform1f(u.uUc, ((g.lon0 + 180) / 360 % 1 + 1) % 1); gl.uniform1f(u.uReef, Math.max(0, Math.min(1, (g.k - 7) / 3)));
    gl.uniform3f(u.uShelf, shelf[0], shelf[1], shelf[2]); gl.uniform1f(u.uBl, this.blur || 0);
    gl.uniform1f(u.uSh, mode > 0.5 && mode < 1.5 ?   /* pJ: и в жесте — без переключения */ Math.max(0, Math.min(1.4, (g.k - 11) / 5, 1.4 * (36 - g.k) / 12)) : 0);   // pI: за k 24 резкость уходит — без пикселей
    const X = Math.max(0, Math.min(1, (performance.now() - (this.xT || 0)) / 220)), XE = 1 - (1 - X) * (1 - X);   // кроссфейд окон, ease-out
    if (X < 1) g.dirty = true; else this.win0 = null;
    const setW = (w, DB, Da, Ea, Hs, unit) => { if (w) { gl.uniform4f(DB, w.u0, w.v0, w.du, w.dv); gl.uniform1f(Da, 1); gl.uniform1f(Ea, w.hasE ? 1 : 0); gl.uniform4f(Hs, w.has[0], w.has[1], w.has[2], w.has[3]); } else { gl.uniform1f(Da, 0); gl.uniform1f(Ea, 0); } return w; };
    // текстуры окон: «новое» всегда в uD, «старое» в uD2 — привязываем по слоту
    const bindW = (w, unit) => { if (!w) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, w.slot ? this.tD2 : this.tD); };
    bindW(win, 2); bindW(this.win0, 5);
    setW(win, u.uDB, u.uDa, u.uEa, u.uHas); setW(this.win0, u.uDB2, u.uDa2, u.uEa2, u.uHas2); gl.uniform1f(u.uX, XE);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // pG: один проход шейдера — несколько наложений (чужая суша тише, своя — второй слой по клипу)
    for (const L of layers || [{ a: 1 }]) {
      if (L.a <= 0.01) continue;
      ctx.save(); if (L.clip) ctx.clip(L.clip, L.rule || 'nonzero'); ctx.globalAlpha = L.a;
      ctx.drawImage(c, 0, c.height - H, W, H, x0, y0, x1 - x0, y1 - y0); ctx.restore();
    }
  }
  // pH: drawBoth — жест: море и суша одним проходом поверх заливки (берег SRTM вместо NE на время движения)
  drawBoth(ctx, g, a, P = RELIEF) { if (!OLD && a > 0.01) this.run(ctx, g, 2, [P.light * a * 0.75, P.dark * a * 0.75, P.alt * a, P.low * a], P.shelfC); }
  draw(ctx, g, a, P = RELIEF, layers, blur = 0) { this.blur = blur; if (a > 0.01) this.run(ctx, g, 1, OLD ? [0.30 * a, 0.62 * a, 0, 0] : [P.light * a, P.dark * a, P.alt * a * (1 + 0.5 * blur), P.low * a * (1 + 0.6 * blur)], [0, 0, 0], layers); this.blur = 0; }
  drawSea(ctx, g, a, P = RELIEF) { if (!OLD && a > 0.01) this.run(ctx, g, 0, [0, 0, P.sea * a, 0], P.shelfC); }
}
export const RELIEF = { low: 0.16, sea: 0.96, light: 0.62, dark: 0.95, alt: 0.16, shelf: 0.75, deep: 0.50, shelfC: [0x2A / 255, 0x40 / 255, 0x7A / 255] };
let shared = null;
export const relief = () => shared || (shared = window._relief = new Relief());
