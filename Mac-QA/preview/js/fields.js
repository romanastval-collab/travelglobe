// v236: огни городов выключены — лицензия файла огней (V51 lights16) не выяснена; огни — после выяснения лицензии у Codex (с v246 включены, см. LIGHTS).
// img/hl2.webp: 2048×2048, сверху высоты ETOPO1, снизу крупный рельеф (полосы 1 и 2 из hl.webp pO, без полосы огней)
import { ownSeam, ownGL, fillAmount, PASS, SKIN_GLOW } from './pass.js';   // v286: толщина «шва» своих — одна с вектором geo10
const M8_PERF_DEFAULT=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m8perf')==='1';
const m8Perf=()=>typeof window==='undefined'?M8_PERF_DEFAULT:(window.__m8Perf??M8_PERF_DEFAULT);
const M8_OCEAN_DEFAULT=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m8ocean')==='1';
const m8Ocean=()=>typeof window==='undefined'?M8_OCEAN_DEFAULT:(window.__m8Ocean??M8_OCEAN_DEFAULT);
const LIGHTS = true;   // v246: огни городов из img/hl3.webp (канал B; сейчас — img/hl6-2048.webp, см. HLW ниже); показ — по uLt (см. lightsOn)
// pJ (консилиум «Глобус», круг 7): шар «Паспорт» по образцу атласа Codex — весь шар одним проходом во фрагментном шейдере.
// Данные — «поля» (img/fields/): R = id территории NE 10m «как у ООН» (0 — вода), G = отмывка суши (128 — ровно) или тон глубины
// воды (0 — 6 км … 254 — берег), B = покрытие линии берега/границы. base.webp 4096×2048 — весь мир; t_X_Y.webp — блоки 2048²
// уровня 12288×6144 (≈3,3 км, тайлы 30° по 2×2). Своих стран в файлах нет.
// Одна и та же картинка в жесте и в покое (нет облегчённого прохода): новые блоки проявляются за 280 мс, детали — весом по зуму.
// Контуры (берег, границы, край своих) — изолинии билинейной маски по 4 соседним текселям: на любом k линия ~1 px, без «лесенки».
// pL: (1) уровень 2 — блоки ≈1 км (36864×18432, по 20°) для Европы и Ближнего Востока (u_X_Y.webp, пары 4096×2048), с k 16 → 20;
// (2) маска «своё» больше не читается из таблицы в каждом пикселе: при смене таблицы она один раз записывается в канал A текстур
// (проход в кадровый буфер + copyTexSubImage2D), и только для тех кусков, что нужны кадру; (3) размытое поле «своё» 2048×1024
// для фаски на шаре (k < 3) — ширина фаски по полю расстояния, а не по 1 px маски.
// v346 (было v333 в ветке; Роман: «4 ок» — снимок Земли 2048 с мип-уровнями, на 32 МБ меньше памяти телефона): высоты hl6 — 2048×1024 с мипами
// (img/hl6-2048.webp: R/G — img/hl6.webp, уменьшенный LANCZOS; B — огни, среднее 2×2 = мип-уровень 1 прежней 4096; lossless 1,7 МБ):
// в GPU ≈ 11 МБ вместо ≈ 43 МБ, загрузка −3,2 МБ. ?hl=4096 — прежняя 4096×2048 (только для сравнения, tests/ui_earth_tex.py)
const HLW = typeof location !== 'undefined' && /[?&]hl=4096\b/.test(location.search) ? 4096 : 2048, HLH = HLW / 2, HLURL = HLW === 4096 ? 'img/hl6.webp' : 'img/hl6-2048.webp';
// v346: огни не тусклее, чем в 4096 (v249, Роман: «огни стали совсем незаметными» → огни в 4096). Пока 4096 уменьшалась мипами
// (уровень λ ≥ 1 по 4096, k ≲ 1,2), 2048 даёт то же самое; ближе у 4096 был уровень 0 (точка города — 1 тексель, вчетверо ярче
// среднего 2×2), у 2048 его нет — огонь берёт усиление 1 + (LTG − 1)·(1 − λ); λ — уровень мипа 4096 по fwidth (среднее
// геометрическое по u и v; от размера экрана в точках не зависит). LTG подобран по снимкам k 1,5 и 2 (Индия, Европа): яркие огни
// как у 4096 −6…+7 %, на k 1 — 0 % (DESIGN.md v346; проверка — tests/ui_earth_tex.py)
// W-166: на Metal 2.0 давало +11,5% в Индии при k 1,5; 1.93 — небольшая корректировка только огней 2048.
// (?ltg=1 — без поправки, только для сравнения)
const LTG = (typeof location !== 'undefined' && +(/[?&]ltg=([\d.]+)/.exec(location.search) || [])[1]) || 1.93;
const LTFIX = HLW === 2048 ? `Lc*=1.+${(LTG - 1).toFixed(3)}*(1.-clamp(log2(max(sqrt(fwidth(us)*4096.*fwidth(v)*2048.),1e-6)),0.,1.));` : '';
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
// v334 (Роман 19.12: «в кодексе сделали … 2 глобуса — синий и черный … попытаться изучить и сделать также, чтобы мы не теряли качество и
// скорость»; «свой глобус также оставить, чтобы я сравнил»): шейдер собирается в двух видах. SK = false — наш «World»: в v334 текст был тот же бит в бит,
// потом общие правки шли в оба вида (v362 W-190: поле tc, in4 у берегов озёр — «World» тоже меняется).
// SK = true — «Синий» (uOcean 0) и «Чёрный» (uOcean 1): свет и палитры по образцу Codex «World Turbo Final» (3e87966), написано у нас
// поверх тех же данных (fv4 — с v347, было fv3; hl6, pk, ice6). Программа SK собирается только при первом выборе «Синего» или «Чёрного» (Fields.skinProg)
const fsSrc = (SK) => `#extension GL_OES_standard_derivatives : enable
precision highp float;
${SK ? 'uniform float uOcean;uniform vec3 uGlow;\n' : ''}uniform float uLit;
uniform vec2 uC;uniform vec2 uO;uniform float uR;uniform vec4 uRot;uniform float uH;uniform float uS;
uniform sampler2D uBase;uniform sampler2D uAt;uniform sampler2D uTab;uniform sampler2D uAt2;uniform sampler2D uTab2;uniform sampler2D uOB;
uniform float uSel;uniform vec4 uIgn;uniform float uIgA;
uniform sampler2D uHL;uniform sampler2D uPK;uniform vec4 uPk;uniform float uPh;uniform float uHw;uniform float uNt;uniform float uBk;uniform float uBx;uniform float uBro;uniform float uCo;uniform float uDbg;
uniform float uLt;uniform vec4 uLtP;uniform float uBe;uniform float uK;uniform float uFr;uniform float uDw;uniform float uDw2;uniform vec2 uIce;uniform vec2 uIg;uniform float uBs;uniform float uBs2;uniform float uP;uniform float uBv;
uniform vec3 uAc;uniform vec3 uAcD;uniform vec3 uAcL;uniform vec3 uAcE;uniform vec3 uAcS;uniform float uFl;
uniform float uCv;uniform float uDim;uniform vec4 uSm;uniform float uOS;uniform float uMap;uniform vec2 uMC;uniform vec2 uMY;uniform float uML;
struct F{float land;float lake;float own;float sel;float ign;float dif;float gl;float gw;float ln;float id;float sd;float tc;};
F zero(){return F(0.,0.,0.,0.,0.,0.,0.,0.,0.,0.,0.,0.);}
// pL: канал A = биты своего: 1 — был/жил, 2 — «хочу», 4 — приглушённая (путь/транзит). Выбранная и «загорается» — uniform по id
// (выбор страны маску не перезаписывает)
vec3 unA(vec4 c){ float v=floor(c.a*255.+.5), id=floor(c.r*255.+.5); float vis=mod(v,2.), wi=mod(floor(v/2.),2.), dm=mod(floor(v/4.),2.);
  float ig=max(max(step(abs(id-uIgn.x),.5),step(abs(id-uIgn.y),.5)),max(step(abs(id-uIgn.z),.5),step(abs(id-uIgn.w),.5)))*step(.5,id);
  return vec3(max(max(vis*(1.-uP),wi*uP),dm*.25*(1.-uP))*(1.-ig*uIgA), step(abs(id-uSel),.5)*step(.5,id), ig); }
vec2 unB(float b,float dt,float L){ if(dt<.5) return vec2(b,L*2.-1.); float v=floor(b*255.+.5), q=floor(v/8.); return vec2((v-q*8.)/7.,clamp((q-15.5)*.5,-1.,1.)); }
void acc(vec4 c,float w,float idn,float dt,inout F f,inout vec4 s){
  float T=step(.5/255.,c.r), K=T*step(254.5/255.,c.g), L=T-K;
  vec3 o=unA(c); vec2 bb=unB(c.b,dt,L);
  f.land+=w*L; f.lake+=w*K; f.own+=w*o.x; f.sel+=w*o.y; f.ign+=w*o.z; f.dif+=w*step(.5/255.,abs(c.r-idn)); f.ln+=w*bb.x; f.sd+=w*bb.y; f.tc+=w*T;
  s.x+=w*L; s.y+=w*L*c.g; s.z+=w*(1.-L); s.w+=w*(1.-L)*mix(c.g,1.,K);
}
F fin(F f,vec4 s,float idn,float dt){f.gl=s.x>.001?s.y/s.x:.5; f.gw=s.z>.001?s.w/s.z:1.; ${SK ? `f.id=idn; if(dt>.5&&f.land>.0001&&f.land<.9999) f.land=clamp(.5+.5*f.sd,0.,1.); return f;}` : `f.id=idn; if(dt>.5) f.land=clamp(.5+.5*f.sd,0.,1.); return f;}`}
F quad(sampler2D T,vec2 px,vec2 lo,vec2 hi,vec2 org,vec2 asz,float dt){
  vec2 p=px-.5; vec2 i0=floor(p); vec2 f=p-i0;
  vec2 a=clamp(i0,lo,hi), b=clamp(i0+1.,lo,hi);
  vec4 c00=texture2D(T,(org+vec2(a.x,a.y)+.5)/asz), c10=texture2D(T,(org+vec2(b.x,a.y)+.5)/asz);
  vec4 c01=texture2D(T,(org+vec2(a.x,b.y)+.5)/asz), c11=texture2D(T,(org+vec2(b.x,b.y)+.5)/asz);
  float idn=f.x<.5?(f.y<.5?c00.r:c01.r):(f.y<.5?c10.r:c11.r);
  F r=zero(); vec4 s=vec4(0.);
  if(c00.r==c10.r&&c00.r==c01.r&&c00.r==c11.r){
    vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
    vec4 G=vec4(c00.g,c10.g,c01.g,c11.g); vec3 o=unA(c00);
    float T=step(.5/255.,c00.r); vec4 K=T*step(254.5/255.,G); float lk=dot(w,K);
    vec2 b0=unB(c00.b,dt,T-K.x),b1=unB(c10.b,dt,T-K.y),b2=unB(c01.b,dt,T-K.z),b3=unB(c11.b,dt,T-K.w);
    r.land=T-lk; r.lake=lk; r.own=o.x; r.sel=o.y; r.ign=o.z; r.dif=0.; r.ln=dot(w,vec4(b0.x,b1.x,b2.x,b3.x)); r.sd=dot(w,vec4(b0.y,b1.y,b2.y,b3.y)); r.tc=T;
    float sl=dot(w,T-K); r.gl=sl>.001?dot(w*(T-K),G)/sl:.5;
    float wo=dot(w,1.-T+K); r.gw=wo>.001?dot(w*(1.-T+K),mix(G,vec4(1.),K))/wo:1.; ${SK ? `r.id=idn; if(dt>.5&&r.land>.0001&&r.land<.9999) r.land=clamp(.5+.5*r.sd,0.,1.); return r;` : `r.id=idn; if(dt>.5) r.land=clamp(.5+.5*r.sd,0.,1.); return r;`}
  }
  acc(c00,(1.-f.x)*(1.-f.y),idn,dt,r,s); acc(c10,f.x*(1.-f.y),idn,dt,r,s); acc(c01,(1.-f.x)*f.y,idn,dt,r,s); acc(c11,f.x*f.y,idn,dt,r,s);
  return fin(r,s,idn,dt);
}
// вблизи (тексель крупнее ~3 px) — квадратичный B-сплайн 3×3: берег и край своих гладкие, без «лесенки» текселей
F quad9(sampler2D T,vec2 px,vec2 lo,vec2 hi,vec2 org,vec2 asz){
  vec2 ic=floor(px); vec2 f=px-ic-.5;
${SK ? `  vec2 bq=max(.25-abs(f),vec2(0.)); bq*=bq; vec2 l=max(-f,vec2(0.))+bq, rr=max(f,vec2(0.))+bq, m=1.-l-rr;   // SK: почти билинейно — берег вблизи резче
  vec3 wx=vec3(l.x,m.x,rr.x), wy=vec3(l.y,m.y,rr.y);` : `  vec3 wx=vec3(.5*(.5-f.x)*(.5-f.x),.75-f.x*f.x,.5*(.5+f.x)*(.5+f.x)), wy=vec3(.5*(.5-f.y)*(.5-f.y),.75-f.y*f.y,.5*(.5+f.y)*(.5+f.y));`}
  float idn=texture2D(T,(org+clamp(ic,lo,hi)+.5)/asz).r;
  F r=zero(); vec4 s=vec4(0.);
  for(int j=0;j<3;j++){ for(int i=0;i<3;i++){
    float w=(i==0?wx.x:i==1?wx.y:wx.z)*(j==0?wy.x:j==1?wy.y:wy.z);
    vec4 c=texture2D(T,(org+clamp(ic+vec2(float(i)-1.,float(j)-1.),lo,hi)+.5)/asz);
    acc(c,w,idn,1.,r,s);
  }}
  return fin(r,s,idn,1.);
}
F mixF(F a,F b,float t){
  F r; r.land=mix(a.land,b.land,t); r.lake=mix(a.lake,b.lake,t); r.own=mix(a.own,b.own,t); r.sel=mix(a.sel,b.sel,t); r.ign=mix(a.ign,b.ign,t);
  r.dif=mix(a.dif,b.dif,t); r.gl=mix(a.gl,b.gl,t); r.gw=mix(a.gw,b.gw,t); r.ln=mix(a.ln,b.ln,t); r.sd=mix(a.sd,b.sd,t); r.tc=mix(a.tc,b.tc,t); r.id=t>.5?b.id:a.id; return r;
}
float sat(float x){return clamp(x,0.,1.);}
// v286: покрытие «шва» шириной w pt: вдали — по линии полей (f.ln), вблизи (тексель > пикселя) — по расстоянию до смены id в пикселях
float seamCov(float w,float lnM,float dpx,float dif,float mag,float S){ return mix(sat(lnM*w/1.2),(1.-smoothstep(w*S*.5-.5,w*S*.5+.5,dpx))*step(.12,dif),mag); }
float iso(float v,float fw){return smoothstep(.5-fw*.7,.5+fw*.7,v);}
// v28x (план глобуса п. 1): отмывка на зуме без «камуфляжа» — при k > 6 жёсткий clamp плавно сменяется мягким насыщением s/(1+|s|/предел),
// а сила падает с k (1 до k 6, ≈ .54 на k 20, .43 с k 36); при k ≤ 6 — прежний clamp бит в бит. Для чужой суши и своих (vl) одинаково
// v302 (разбор Команды дизайна 18.12: v290 снизил резкость рельефа на k 20–40 на 45–70 %; Роман: «качество — самый важный критерий»): ослабление отменено — прежний clamp v285
float rlf(float s,float lo,float hi){ return clamp(s,-lo,hi); }
// pL (ревью pK: Фиолет пересыщен, B = 255): мягкое колено — ни один канал не упирается в 1
vec3 knee(vec3 c){ float m=max(c.r,max(c.g,c.b)); if(m<=.86) return c; float t=.86+.1*(1.-exp(-(m-.86)/.1)); return c*(t/m); }
void main(){
  vec2 fc=vec2(gl_FragCoord.x, uH-gl_FragCoord.y)/uS+uO;
  vec2 q0=vec2((fc.x-uC.x)/uR, -(fc.y-uC.y)/uR);
  // Б3-2 (v273): разворот шар → карта одной формулой с кривизной uCv (1 — шар, 0 — азимутальная равнопромежуточная):
  // ρ = |q0|, a = asin(min(c·ρ, 1))/c (c → 0: a = ρ), за краем — c·ρ ≥ 1 или a ≥ 3,1; вид-вектор P = (q0/ρ·sin a, cos a).
  // При c = 1 это ровно прежние q и z = sqrt(1 − ρ²). Свет считается по qₗ = q0·c, zₗ = sqrt(1 − |qₗ|²): на карте он ровный, лимба нет
  float rho=length(q0); float u, v, aaM=1.; vec2 ql; float zl;
  if(uMap>.5){
    // v28x (Роман 18.12: «Слои — Глобус или Карта»): плоская карта Паттерсона — пиксель → (x, y) карты (uMC — центр камеры, рад),
    // φ — 4 шага Ньютона (ошибка < 1e-9°), λ = x + λ₀ (uML). За краем карты (|x| > π, выше 84° с. / ниже 60° ю., uMY) — пусто.
    // Свет ровный: ql = 0, zl = 1 — без лимба, тени шара и атмосферы; остальное (поля, рельеф, лёд, огни, свои) — как у шара
    float X=q0.x+uMC.x, Y=q0.y+uMC.y;
    if(abs(X)>3.1415927||Y>uMY.x||Y<uMY.y) discard;
    float p=Y; for(int i=0;i<4;i++){ float p2=p*p; p-=(p*(1.0148+p2*p2*(.23185+p2*(-.14499+.02406*p2)))-Y)/(1.0148+p2*p2*(1.15925+p2*(-1.01493+.21654*p2))); }
    u=fract((X+uML)/6.2831853+.5); v=clamp(.5-p/3.1415927,0.,1.);
    ql=vec2(0.); zl=1.;
    aaM=clamp(min(min(3.1415927-abs(X),uMY.x-Y),Y-uMY.y)*uR*uS,0.,1.);
  } else {
  float a;
  if(uCv>1e-3){ float cr=uCv*rho; if(cr>=1.) discard; a=asin(cr)/uCv; } else a=rho;
  if(a>=3.1) discard;
  vec2 qd=rho>1e-7?q0/rho:vec2(0.);
  vec2 q=qd*sin(a); float z=cos(a);
  ql=q0*uCv; zl=sqrt(max(0.,1.-dot(ql,ql)));
  float c0=uRot.x,s0=uRot.y,cp=uRot.z,sp=uRot.w;
  float Z=cp*q.y+sp*z, W=-sp*q.y+cp*z;
  float X=W*c0-q.x*s0, Y=W*s0+q.x*c0;
  u=fract(atan(Y,X)/6.2831853+0.5); v=clamp(0.5-asin(clamp(Z,-1.,1.))/3.1415927,0.,1.);
  }
  // уровень 2 (≈1 км): блок 20° — таблица 18×9 → слот атласа и проявление
  float dw2=0.; vec2 bt2=vec2(u*18.,v*9.); vec2 bi2=min(floor(bt2),vec2(17.,8.)); vec4 tb2=vec4(0.);
  if(uDw2>.001){ tb2=texture2D(uTab2,(bi2+.5)/vec2(18.,9.)); dw2=uDw2*tb2.g; }
  vec2 bt=vec2(u*6.,v*3.); vec2 bi=min(floor(bt),vec2(5.,2.));
  vec2 tp=vec2(u*4096.,v*2048.), tdx=dFdx(tp)*.3, tdy=dFdy(tp)*.3;
  if(abs(tdx.x)>2048.) tdx=vec2(0.); if(abs(tdy.x)>2048.) tdy=vec2(0.);
  F f=zero();
  if(dw2<.999){
    vec4 tb=uDw>.001?texture2D(uTab,(bi+.5)/vec2(6.,3.)):vec4(0.);   // pM: на шаре (k < 1,42) таблица блоков не нужна
    float dw=uDw*tb.g;
    if(dw<.999){
      f=quad(uBase,vec2(u*4096.,v*2048.),vec2(-1.,0.),vec2(4096.,2047.),vec2(0.),vec2(4096.,2048.),0.);
      // pL (ревью pK: границы на k1 тоньше Codex): на шаре линия берётся по 4 точкам внутри пикселя (максимум покрытия) —
      // граница не тоньше 1 физ. пикселя и не «рвётся» между выборками
      // pM (ревью pL: шар k1 +84 %): максимум — только у пикселей рядом с линией (f.ln > 0: линия есть среди 4 текселей выборки;
      // при шаге пикселя ≤ 2 текселей эти четвёрки покрывают все тексели — разрывов нет), остальные пиксели шара его не считают
      if(uDw<.999&&f.ln>.002){
        vec2 dx=tdx, dy=tdy; float lm=f.ln;
        lm=max(lm,texture2D(uBase,(floor(tp+dx+dy)+.5)/vec2(4096.,2048.)).b); lm=max(lm,texture2D(uBase,(floor(tp-dx-dy)+.5)/vec2(4096.,2048.)).b);
        lm=max(lm,texture2D(uBase,(floor(tp+dx-dy)+.5)/vec2(4096.,2048.)).b); lm=max(lm,texture2D(uBase,(floor(tp-dx+dy)+.5)/vec2(4096.,2048.)).b);
        f.ln=mix(f.ln,lm,(1.-uDw)*(1.-smoothstep(2.,4.,max(length(tdx),length(tdy))/.3)));   // у края шара (след пикселя > 2–4 текселей) — без максимума, без «искр»
      }
    }
    if(dw>.002){
      float sl=floor(tb.r*255./64.+.5); vec2 org=vec2(mod(sl,2.),floor(sl/2.))*2048.;
      vec2 lp=(bt-bi)*2048.;
      F d;
      if(uBs>.5) d=quad9(uAt,lp,vec2(0.),vec2(2047.),org,vec2(4096.));
      else d=quad(uAt,lp,vec2(0.),vec2(2047.),org,vec2(4096.),1.);
      if(dw<.999) f=mixF(f,d,dw); else f=d;
    }
  }
  if(dw2>.002){
    float sl2=floor(tb2.r*255./64.+.5); vec2 org2=vec2(mod(sl2,2.),floor(sl2/2.))*2048.;
    vec2 lp2=(bt2-bi2)*2048.;
    F d2;
    if(uBs2>.5) d2=quad9(uAt2,lp2,vec2(0.),vec2(2047.),org2,vec2(4096.));
    else d2=quad(uAt2,lp2,vec2(0.),vec2(2047.),org2,vec2(4096.),1.);
    if(dw2<.999) f=mixF(f,d2,dw2); else f=d2;
  }
  // pO (V51): высоты (R, кодировка V51: 128 — уровень моря, квадратично; с рельефа 2c — ETOPO 2022, img/hl6.webp; с v346 — img/hl6-2048.webp), крупная отмывка (G), огни городов (B).
  // Шов по долготе: у 180° координата выборки — u−1 (непрерывна в четвёрке пикселей, иначе мип у шва берёт весь ряд)
  float lat=90.-v*180., lon=u*360.-180.;
  float u2=fract(u+.5)-.5; float us=fwidth(u)>fwidth(u2)+.01?u2:u;   // запас .01: вдали от шва всегда u (выбор одинаков в четвёрке)
${SK ? `  float hm=0., bro=0., Lc=0., icm=0., high=0., ridges=0.;` : `  float hm=0., bro=0., Lc=0., icm=0., ridges=0.;`}
  // v238: высоты читались только на суше и в глубокой воде; рельеф 3 (дно океана): и на шельфе — глубина (цвет воды) и отмывка дна из hl6
  if(uHw>.001){
    vec4 hx=texture2D(uHL,vec2(us,v));
    float n0=hx.r*255.-128.; hm=n0*abs(n0)*(n0<0.?11500./16384.:9000./16129.);
    // крупный рельеф («выпуклая» Африка, хребты дна): разность высот на ±1,5 текселя (≈0,26°), мип +1,5 — гладко, без зерна
    bro=(hx.g*255.-128.)/127.*uHw*uBro;   // крупный рельеф (свет с СЗ), запечён по сглаженным высотам
${SK ? `    high=sat(n0*.014)*uHw*(.48+.52*uBro); ridges=(hx.g*255.-128.)/127.*uHw;   // SK: 0…1 от уровня моря до ≈2,5 км — тон суши; G без затухания — детали снега
` : `    ridges=(hx.g*255.-128.)/127.*uHw;   // v335: G без затухания — фактура снега вблизи (как у «Синего»)
`}    icm=hx.a;   // рельеф 4: маска ледников и шельфовых льдов (Natural Earth), 1 = лёд, край мягкий (усреднение 8192 → 2048)
    ${LIGHTS ? 'Lc=hx.b*uHw*uLt;' + LTFIX : ''}
  }
  // pO: подробный рельеф места (Альпы, Гималаи, Анды; 1,28° ≈ 125 м): отмывка заменяет G полей, высота — для снега. Вес — только по k
  float pw=0., hp=0., snowSlope=0., crest=0., iceSlope=0.;
  if(uPk.w>.001){
    vec2 pp=vec2(lon-uPk.x,-(lat-uPk.y))/(2.*uPk.z)+.5;
    // мягкий край — эллипс по квадрату данных (в метрах он уже по долготе), широкая растушёвка: прямоугольника не видно
${SK ? `    vec2 gp=(pp-.5)*2.; pw=uPk.w*(1.-smoothstep(.12,.99,mix(dot(gp,gp),dot(gp*gp,gp*gp),.46)));   // SK: край — между кругом и квадратом, шире растушёвка` : `    float gap=length((pp-.5)*2.);
    pw=uPk.w*(1.-smoothstep(.50,.97,gap));`}
    vec2 pc=clamp(pp,vec2(.5/1024.),vec2(1.-.5/1024.));
    float psh=texture2D(uPK,vec2(pc.x,pc.y*.5)).r; hp=texture2D(uPK,vec2(pc.x,.5+pc.y*.5)).r*uPh;
    pw*=step(.5,f.land+f.lake);
${SK ? `    // SK: склон и гребень по высотам pk (±2 текселя по диагонали): снег держится на гребнях, сходит со склонов
    vec2 hu=vec2(pc.x,.5+pc.y*.5), dd=vec2(2./1024.,2./2048.);
    float se=texture2D(uPK,clamp(hu+dd,vec2(.001,.501),vec2(.999))).r*uPh, nw=texture2D(uPK,clamp(hu-dd,vec2(.001,.501),vec2(.999))).r*uPh;
    float cv=hp-.5*(se+nw); crest=pw*cv/(75.+abs(cv)); snowSlope=pw*(se-nw)/(280.+abs(se-nw));
    f.gl=mix(f.gl,psh,pw*.77);
  }
  if(uK>12.&&uHw>.001){ vec2 hd=vec2(1./4096.,1./2048.); float de=255.*(texture2D(uHL,vec2(us,v)+hd).r-texture2D(uHL,vec2(us,v)-hd).r);
    iceSlope=de/(13.+abs(de))*smoothstep(12.,32.,uK)*uHw; }   // SK: перепад высот на льду вблизи (купола Гренландии, ледники)
` : `    // v335 (Роман 19.12: «в World взять у Синего фактуру снега и ледников вблизи, цвета наши»): склон и гребень по высотам pk — как у SK
    vec2 hu=vec2(pc.x,.5+pc.y*.5), dd=vec2(2./1024.,2./2048.);
    float se=texture2D(uPK,clamp(hu+dd,vec2(.001,.501),vec2(.999))).r*uPh, nw=texture2D(uPK,clamp(hu-dd,vec2(.001,.501),vec2(.999))).r*uPh;
    float cv=hp-.5*(se+nw); crest=pw*cv/(75.+abs(cv)); snowSlope=pw*(se-nw)/(280.+abs(se-nw));
    f.gl=mix(f.gl,psh,pw);
  }
  if(uK>12.&&uHw>.001){ vec2 hd=vec2(1./4096.,1./2048.); float de=255.*(texture2D(uHL,vec2(us,v)+hd).r-texture2D(uHL,vec2(us,v)-hd).r);
    iceSlope=de/(13.+abs(de))*smoothstep(12.,32.,uK)*uHw; }
`}  // лёд: по данным (A высот, порог .30….70 — край мягкий, но не размазанный); пока высоты не загружены или маски нет — по id Гренландии/Антарктиды (uIce)
  float iceId=(abs(f.id*255.-uIce.x)<.5||abs(f.id*255.-uIce.y)<.5)?1.:0.;
  float ice=max(smoothstep(.30,.70,icm)*uHw,iceId*(1.-uHw));
${SK ? `  // v348 (Роман 20.12: «Тёмный глобус удали»): два вида — «Синий» (uOcean 0) и «Чёрный» (uOcean 1); «Тёмный» (v345) убран
  float graphite=uOcean, azure=1.-uOcean;   // SK: 0 — «Синий», 1 — «Чёрный» (графит)
  float side=ql.y*.72-ql.x*.69; float sun=sat(.49+.51*side);
  float bright=sat(.09+.84*zl+.39*side);   // SK: свет строго с одной стороны (сверху слева), контраст дня и тени выше
  float limb=1.-zl;
  float shadow=(.54+.46*bright)*(1.-.5*limb*limb);   // SK: край шара темнеет сильнее — объём` : `  float sun=sat(.49+.51*(ql.y*.72-ql.x*.69));
  float bright=sat(.17+.85*zl+.48*ql.y-.35*ql.x);
  float limb=1.-zl;
  float shadow=(.49+.51*bright)*(1.-.3*limb*limb);`}
  f.own=min(f.own,f.land+f.lake); f.sel=min(f.sel,f.land+f.lake); f.ign=min(f.ign,f.land+f.lake);
  float fl=max(fwidth(f.land),1e-4), fo=max(fwidth(f.own),1e-4), fs=max(fwidth(f.sel),1e-4), fk=max(fwidth(f.lake),1e-4), fi=max(fwidth(f.ign),1e-4);
  float lm=iso(f.land,fl), om=iso(f.own,fo), sm=iso(f.sel,fs), km=iso(f.lake,fk), im=iso(f.ign,fi);
  float coast=1.-smoothstep(0.,1.1,abs(f.land-.5)/fl);
  float fd=max(fwidth(f.dif),1e-4); float bord=(1.-smoothstep(0.,1.1,(.5-f.dif)/fd))*step(.12,f.dif);
  float mag=sat(1.-max(fwidth(u*12288.),fwidth(v*6144.)));
  float edgeOwn=1.-smoothstep(0.,1.1,abs(f.own-.5)/fo);
  // pO (V51): океан сине-бирюзовый — глубокий почти чёрно-синий, склон синее, шельф (< 200 м, t > 0,8) светлый бирюзовый,
  // мелководье (< 20 м) ещё светлее; дно глубже 1 км — с крупным рельефом высот (хребты, желоба)
  // рельеф 3 (дно океана, В8): глубина — из высот hl6 (ETOPO 2022), а не из поля gw: шельф до 200 м светлый, склон 200…2500 м,
  // абиссаль 2500…5000 м тёмная, желоба глубже 6000 м — почти чёрно-синие. Пока высоты не загружены (uHw = 0) — прежнее поле gw
  float t=f.gw;
  ${SK ? `if(uHw>.001){ float dp=lm<.5&&km<.5?max(-hm,0.):0.;` : `if(uHw>.001){ float dp=max(-hm,0.);`} float td=1.-.2*sat(dp/200.)-.45*sat((dp-200.)/2300.)-.25*sat((dp-2500.)/2500.)-.1*sat((dp-5000.)/2000.); ${SK ? `t=mix(t,td,uHw*(1.-.92*smoothstep(5.,19.,uK))); }` : `t=mix(t,td,uHw*(1.-.85*smoothstep(9.,24.,uK))); }`}   // v28x (план глобуса п. 4): на k 9 → 24 доля глубин hl6 (≈ 10 км) падает до 15 %, цвет держит чёткое поле f.gw — без размытого ореола у островов
${SK ? `  // v341 (Роман 19.12: «сделай 5 вариантов … все цвета тёмных оттенков»; выбрал «9 — Оникс + графит»): Чёрный — вода оникс
  // #05060B → #090B10 → #0E1118 → #151A24 → #202836, суша (v344, Роман: «Тауп ок») тауп #484240 → #58514E → #766C66, берег #CED2DC, дымка и ореол #8C93A2
  // SK: океан пятью ступенями от глубин к шельфу. Синий #03102B → #06204A → #092F54 → #104563 → #196578, Чёрный #0D1016 → … → #353F4B;
  // ступени шире и плавнее, чем у «World», — без резких колец глубин
  // v337 (Роман 19.12, палитры): Синий — мелководье на общем виде (до k 5, к k 12 — как у Codex) синее и не бирюзовое, чтобы заливка
  // своих не спорила с водой (#104563 → #103E6C, #196578 → #185884); Чёрный «графит и серебро» — вода глубже и чернее (#080A0E … #2E3742)
  float ovw=1.-smoothstep(5.,12.,uK);
  vec3 sh1=mix(vec3(16.,69.,99.),vec3(16.,62.,108.),ovw), sh2=mix(vec3(25.,101.,120.),vec3(24.,88.,132.),ovw);
  vec3 wa=mix(vec3(3.,16.,43.),vec3(5.,6.,9.),uOcean)/255.;
  wa=mix(wa,mix(vec3(6.,32.,74.),vec3(9.,11.,16.),uOcean)/255.,smoothstep(.01,.27,t));
  wa=mix(wa,mix(vec3(9.,47.,84.),vec3(14.,17.,24.),uOcean)/255.,smoothstep(.21,.56,t));
  wa=mix(wa,mix(sh1,vec3(21.,26.,36.),uOcean)/255.,smoothstep(.5,.82,t));
  wa=mix(wa,mix(sh2,vec3(32.,40.,54.),uOcean)/255.,smoothstep(.79,.99,t)*(1.-.25*smoothstep(12.,24.,uK)));
  float deep=1.-smoothstep(.15,.83,t), shelf=smoothstep(.45,.98,t);` : `  // v337 (Роман 19.12, палитры): океан World на полтона синее в глубинах (было .005,.018,.052 / .009,.031,.082 / .014,.048,.112) —
  // у берегов Африки и в открытом океане не «почти чёрный», а тёмно-синий
  vec3 wa=vec3(.007,.025,.074);
  wa=mix(wa,vec3(.011,.040,.108),smoothstep(.10,.20,t));
  wa=mix(wa,vec3(.016,.057,.136),smoothstep(.34,.42,t));
  wa=mix(wa,vec3(.024,.080,.158),smoothstep(.54,.62,t));
  wa=mix(wa,vec3(.040,.175,.262),smoothstep(.765,.83,t));
  { float zS=smoothstep(12.,20.,uK); wa=mix(wa,vec3(.070,.270,.350),smoothstep(mix(.90,.945,zS),.985,t)*.85*(1.-.45*zS)); }`}   // v304 (разбор п. 8): на k 12 → 20 светлая кайма у берегов уже и на 45 % тише — не читается как свечение
  ${SK ? `wa*=1.+bro*.76*(1.-.6*smoothstep(.75,.95,t));` : `wa*=1.+bro*.70*(1.-.6*smoothstep(.75,.95,t));`}   // рельеф 3: отмывка дна (G hl6, вдвое мягче суши) — хребты, желоба, край шельфа; на шельфе тише
${SK ? `  vec3 water=wa*(.55+.53*bright);
  float nightEdge=smoothstep(.32,.96,limb)*(1.-sun);   // SK: ночная сторона у края
  water*=1.-azure*(.075*shelf+.17*max(bro,0.)); water+=azure*vec3(.006,.003,-.006)*shelf;   // Синий: шельф и хребты дна чуть глуше и теплее
  water+=graphite*(vec3(.002,.006,.014)*(.45+.55*bright)+vec3(.019,.024,.032)*nightEdge+vec3(.047,.054,.064)*bro*(1.-.7*shelf));   // Чёрный: холодный подсвет, дно видно рельефом
  water=max(water,vec3(0.));
  float sheen=sat((-.48*ql.x+.69*ql.y+.54*zl-.73)/.27);   // блик шире и мягче
  water+=sheen*sheen*sun*mix(mix(vec3(.015,.033,.044),vec3(.023,.05,.077),deep),vec3(.042,.046,.054),uOcean);
  water+=uGlow*.075*limb*limb*(.45+.55*sun);   // дымка атмосферы над водой у края — цветом темы` : `  vec3 water=wa*(.56+.56*bright);
  float sheen=sat((-.48*ql.x+.69*ql.y+.54*zl-.78)/.22);
  water+=sheen*sheen*sun*vec3(.063,.07,.085)*1.4;`}
${SK ? `  float slope=(f.gl*255.-128.)*1.5;   // SK: мелкая отмывка без добавки на шаре — её гасит overview ниже` : `  float slope=(f.gl*255.-128.)*1.5*(1.+(1.-uDw)*.3);   // v304 (разбор п. 10): «мятая фольга» k 3–6 (Анатолия, Иран, Сахара) — добавка мелкой отмывки .6 → .3`}
  // pO (V51): суша нейтрально-тёплая серая, отмывка глубже (полям — мелкая, высотам — крупная «выпуклость»)
${SK ? `  // SK: суша тремя тонами по высоте — низина, возвышенность, скалы;
  // отмывка «мягким коленом» (rock): светлые склоны не выгорают, тени глубже
  float overview=1.-smoothstep(1.1,3.8,uK); float sl=slope*(1.-.24*overview)*.00374+.034*crest;
  float rock=1.48*sl/(1.+4.4*abs(sl)-1.75*sl);
  vec3 ground=mix(vec3(72.,66.,64.),vec3(88.,81.,78.),smoothstep(0.,.54,high))/255.;   // v348 (Роман 20.12: «давай делать Тауп»): суша одна на оба шара — тауп #484240 → #58514E → #766C66 (было: Синий #374F56 → #535F61 → #837D71 с приглушением до серого на общем виде)
  ground=mix(ground,vec3(118.,108.,102.)/255.,smoothstep(.42,1.,high));
  float foothill=smoothstep(.14,.86,high);
  ground+=graphite*(mix(vec3(-.028,-.014,.002),vec3(.018,.012,-.003),foothill)+(smoothstep(.16,.88,sun)-.5)*vec3(.023,.014,.003));   // Чёрный: тёплые освещённые склоны
  rock*=1.-(.065+.06*overview)*smoothstep(.035,.22,abs(rock));
  ground=(ground+rock*vec3(.904,.882,.83))*(1.+bro*.66);` : `  vec3 ground=vec3(.235,.255,.300)+vec3(.97,.98,1.)*rlf(slope*.0031,.15,.25);   // вариант В: холодно-графитовая суша ≈#3C4150 (было .272,.276,.290)
  ground*=1.+bro*.60;   // v261 (рельеф 2б, Роман: «Б»): крупная отмывка вдвое весомее — при .30 её почти не было видно за мелкой отмывкой полей`}
  // лёд и снег: Гренландия/Антарктида (по id) белые с отмывкой; снег на вершинах — по высоте и широте, мягкий край, круче — меньше
${SK ? `  float hh=mix(max(hm,0.),hp,pw);
  float snl=mix(5320.,510.,smoothstep(.34,1.43,abs(lat)*.0174533))-260.*(1.-pw);   // SK: снеговая линия выше — снег только на настоящих вершинах
  float stp=abs(slope)/192.;
  float snow=smoothstep(snl-490.,snl+870.,hh-stp*stp*880.+(f.gl-.5)*650.)*max(uHw,pw);
  float snowM=max(ice*.94,snow*.855);
  vec3 snowC=mix(vec3(195.,218.,235.),vec3(213.,217.,225.),uOcean)/255.*(1.+clamp(slope*.0044+bro*.217,-.46,.18));
  // SK: вблизи (k 7 → 28) снег и лёд получают фактуру — склоны, гребни, перепад высот на ледниках
  float closeSnow=smoothstep(${M7_SNOW?'3.5,19.':'7.,28.'},uK), relief=slope/(54.+abs(slope));
  float detail=clamp(.69*relief+.39*ridges+.17*snowSlope+.14*crest+ice*(1.-pw)*smoothstep(14.,38.,uK)*(.115*iceSlope+.13*relief+.065*ridges/(.28+abs(ridges))),-.54,.23);
  vec3 frost=mix(vec3(189.,209.,229.),vec3(202.,208.,219.),uOcean)/255.*(1.+min(detail,0.)+.48*max(detail,0.))+min(detail,0.)*vec3(.083,.027,-.046);
  snowC=mix(snowC,frost,closeSnow*.86);
  ground=mix(ground,snowC,snowM);
  float shade=smoothstep(0.,.32,-rock)*(1.-snowM);   // тени склонов чуть холоднее
  ground=ground*mix(vec3(1.),mix(vec3(.95,.995,1.055),vec3(.97,.98,1.014),uOcean),shade)+shade*vec3(.006,.011,.019);
  ground*=shadow*1.08; ground+=graphite*nightEdge*vec3(.018,.02,.025);` : `  float hh=mix(hm,hp,pw);
  float snl=mix(4950.,460.,smoothstep(.24,1.43,abs(lat)*.0174533))-420.*(1.-pw);   // высоты 2048 сглажены (≈20 км): снеговая линия ниже; в месте с подробным рельефом — как есть
  float stp=abs(f.gl*255.-128.)/128.;
  float snow=smoothstep(snl-380.,snl+650.,hh-stp*stp*1100.+(f.gl-.5)*700.)*(uHw>.001||pw>0.?1.:0.);
  float snowM=max(ice*.94,snow*.92);
  vec3 snowC=vec3(.80,.855,.94)*(1.+clamp(slope*.0042,-.42,.20))*(1.+bro*.12);
  // v335: вблизи (k 7 → 28) — фактура снега и льда «Синего» (склоны, гребни, перепад высот ледников) в нашем цвете снега
  float closeSnow=smoothstep(${M7_SNOW?'3.5,19.':'7.,28.'},uK), relief=slope/(54.+abs(slope));
  float detail=clamp(.69*relief+.39*ridges+.17*snowSlope+.14*crest+ice*(1.-pw)*smoothstep(14.,38.,uK)*(.115*iceSlope+.13*relief+.065*ridges/(.28+abs(ridges))),-.54,.23);
  vec3 frost=vec3(.78,.835,.92)*(1.+min(detail,0.)+.48*max(detail,0.))+min(detail,0.)*vec3(.083,.027,-.046);
  snowC=mix(snowC,frost,closeSnow*.86);
  ground=mix(ground,snowC,snowM);
  ground*=shadow*1.08;`}
  float dz=sat((log(uK)-log(30.))/log(3.));
  // v29x (Роман 18.12: «цвет акцента автоматом заливал наши страны»): заливка — цвет акцента (uAc; Фиолет — прежние .608,.420,1)
  vec3 pig=mix(uAc,uAcD,dz);
  if(uFr>.5) pig=vec3(.918,.945,.98);
${SK ? `  float vl=1.+rlf(slope*(1.-.16*overview)*(uFr>.5?.0045:.0047)+bro*.36+high*.062,.43,.44);   // SK: сквозь заливку виден и крупный рельеф, и высота` : `  float vl=1.+rlf(slope*(uFr>.5?.0045:.0047),.34,.44);   // pO (V51): рельеф сквозь Фиолет ярче на светлых склонах, тени мягче`}
  vec3 mine=pig*vl*(.77+.245*bright)*(1.-.17*limb*limb);
${SK ? `  mine+=azure*(1.-bright)*vec3(.045,.027,.037); mine=mix(mine,vec3(.94,.94,1.)*(.62+.38*bright)*(1.+clamp(slope*.0040,-.35,.2)),snow*.42*(uFr>.5?0.:1.));
  mine*=1.+closeSnow*snowM*detail*.48; mine=mix(ground,mine,uFl*mix(1.,.82,dz));` : `  mine=mix(mine,vec3(.94,.94,1.)*(.62+.38*bright)*(1.+clamp(slope*.0040,-.35,.2)),snow*.42*(uFr>.5?0.:1.));   // pO: снег вершин сквозь Фиолет
  mine=mix(ground,mine,uFl*mix(1.,.82,dz));`}   // v29x (Роман 18.12: «яркость заливки — мягкая, средняя, сильная»): uFl .45/.7/1 — доля акцента поверх суши с рельефом
${SK ? `  vec3 col=lm>=1.?ground:mix(water,ground,lm);` : `  vec3 col=mix(water,ground,lm);`}
  col=mix(col,mine,om*lm);
  col=mix(col,(uFr>.5?vec3(.70,.76,.86):uAcL)*shadow*1.1,om*km*mix(.5,1.,uFl));   // v29x: озеро внутри своей — тон акцента, на «Мягкой» тише
  // линии: берег светлый, границы тише, край своих — светлый. pL (ревью pK, Codex k1): на шаре (k < 3) линии на 40 % ярче
  float kb=1.+.4*sat((3.-uK)/1.5);
  // pO (V51): границы стран на общем виде почти не видны и проявляются с приближением (uBk — только по k); берег — тише на шаре
  // W-190 (Роман 20.12: «Финляндия по-моему мерцает»): у озёр f.land (SK — по sd) и f.lake (билинейно) в сумме ≠ 1 случайными пикселями
  // вдоль берега — там in4 падал и линия берега рисовалась белыми точками, которые при повороте перескакивали по сетке пикселей.
  // Если вся выборка — территория (f.tc = 1: суша или озеро, океана нет), in4 = 1; у моря — как было
  float in4=f.tc>.9999?1.:smoothstep(.955,.995,f.land+f.lake);
  float lC=mix(sat(f.ln*(1.-in4)*2.4*mix(kb,1.,om)),coast,mag)*uCo;
  float lBd=mix(sat(f.ln*in4*2.4*mix(kb,1.,om)),bord*.8*in4,mag)*uBk*uBx*(1.-uOS*om*sat(1.-edgeOwn*2.));   // v286: внутри своих — шов вектором, светлой растровой линии нет   // uBx: с k 5,5 → 8 границы рисует вектор (geo10), растр уходит
${SK ? `  lC*=1.-.28*smoothstep(8.,32.,uK)*(1.-om); float lB=max(lC,lBd);   // SK: берег вблизи тише
  vec3 lc=mix(mix(vec3(155.,187.,203.),vec3(206.,210.,220.),uOcean)/255.,vec3(.93,.91,1.),om); lB*=1.+.45*graphite*(1.-om);   // берег: Синий #9BBBCB, Чёрный — серебро #D6DBE4 и на 45 % заметнее (v337)` : `  float lB=max(lC,lBd);
  vec3 lc=mix(vec3(.62,.66,.78),vec3(.93,.91,1.),om);`}   // pO (V51): берег своей страны — почти белая тонкая линия
  col=mix(col,lc,sat(lB*mix(.55,.82,om)*(.7+.3*sun)*mix(kb,1.,om)));
  // v269 (Роман, просмотр п. 10: «смотри на границу между своими странами»): граница двух своих стран — заметно светлее (.85, было .45);
  // в «Инее» (светлые страны) — тёмно-синяя линия вместо невидимой белой
  // v287 (Роман 18.12: «на своих странах её не видно»): «шов» своих — тёмная подложка + светлая середина (иней: светлая подложка +
  // тёмно-синяя середина), толщина по k та же, что у вектора geo10 (pass.js ownSeam); виден с k 1,3 (не ждёт uBk), уходит в вектор по uBx
  float oo=om*lm*sat(1.-edgeOwn*2.)*uBx*(1.-uOS);   // uOS = 1: шов рисует вектор (geo10.drawOwnSeams) — растр только запасной
  if(oo>.001){
    float lnM=sat(f.ln*2.4), dpx=(.5-f.dif)/fd;
    float cD=seamCov(uSm.x,lnM,dpx,f.dif,mag,uS), cC=seamCov(uSm.z,lnM,dpx,f.dif,mag,uS);
    col=mix(col,uFr>.5?vec3(1.):vec3(.031,.047,.122),cD*uSm.y*(uFr>.5?.6:1.)*oo);
    col=mix(col,uFr>.5?vec3(.24,.30,.45):vec3(.98,.97,1.),cC*(uFr>.5?max(uSm.w,.9):uSm.w)*oo);
  }
  col=mix(col,uFr>.5?vec3(1.):uAcE,edgeOwn*mag*.6*mix(.35,1.,uBk));
  // фаска-эмаль по внешнему краю своих (свет сверху-слева белым 0,34, тень снизу-справа #45257D 0,3, полоса 1,1 pt)
  vec2 go=vec2(dFdx(f.own),dFdy(f.own)); float gn=length(go);
  float bwP=1.1*uS;
  if(uBe>.001&&gn>1e-5){   // pM: на шаре k < 2 фаски нет (uBe = 0) — ветка не исполняется
    float din=(f.own-.5)/gn;
    float band=om*lm*(1.-smoothstep(bwP*.55,bwP+.6,din))*(1.-uBv)*uBe;
    float face=dot(-go/gn,vec2(-.64,.77));
    col=mix(col,vec3(1.),band*sat(face*1.6)*(uFr>.5?.5:.34));
    col=mix(col,uFr>.5?vec3(.50,.58,.70):uAcS,band*sat(-face*1.6)*(uFr>.5?.35:.3));
  }
  // pL (ревью pK: фаска на k < 3 ≈ 1 px): на шаре — по размытому полю «своё» (расстояние до края в пикселях экрана), полоса 1,6 pt
  if(uBv*uBe>.001){
    vec3 ob=texture2D(uOB,vec2(u,v)).rgb; float bf=max(max(ob.r*(1.-uP),ob.g*uP),ob.b*.25*(1.-uP));
    vec2 gb=vec2(dFdx(bf),dFdy(bf)); float gl2=length(gb);
    if(gl2>1e-5){
      float din=(bf-.5)/gl2, bw=1.6*uS;
      float band=om*lm*smoothstep(-.3,.6,din)*(1.-smoothstep(bw*.5,bw+.8,din))*uBv*uBe;
      float face=dot(-gb/gl2,vec2(-.64,.77));
      col=mix(col,vec3(1.),band*sat(face*1.6)*(uFr>.5?.5:.48));
      col=mix(col,uFr>.5?vec3(.50,.58,.70):uAcS,band*sat(-face*1.6)*(uFr>.5?.35:.34));
    }
  }
  if(uIg.x+uIg.y>.001){
    vec2 gi=vec2(dFdx(f.ign),dFdy(f.ign)); float di=abs(f.ign-.5)/max(length(gi),1e-5);
    float iline=1.-smoothstep(1.25*uS-.5,1.25*uS+.7,di);
    vec3 fr=vec3(.918,.945,.98);
    col=mix(col,fr,im*uIg.y*.45); col=mix(col,fr,iline*uIg.x);
  }
  col=mix(col,col+.08,sm); col=mix(col,vec3(1.),(1.-smoothstep(0.,1.1,abs(f.sel-.5)/fs))*.85*step(.02,f.sel)*(1.-uDim));
  // Б3-3 (v273, Роман 17.12: «соседние страны вокруг и океаны гаснут, чтобы видно отчётливо было только нашу страну»): uDim 0…1.
  // Открытая страна (f.sel): своя — как есть; чужая — суша ×1,3 холодный лифт (≈#5C5E66), рельеф остаётся. Соседи: обесцвечивание 40 %,
  // затем к ночи #040508 до 30 %; океан и озёра — к ночи до 50 %. Граница открытой — вектором поверх (globe.render: иней 1,5 pt + подложка)
  if(uDim>.001){
    vec3 night=vec3(.0157,.0196,.0314);
    float lum=dot(col,vec3(.299,.587,.114));
    vec3 dl=mix(night,mix(col,vec3(lum),.4),.3);
    vec3 dw=mix(col,night,.5);
    vec3 dimmed=mix(dw,dl,lm*(1.-km));
    vec3 lift=min(col*vec3(1.26,1.29,1.37),vec3(.92));
    vec3 keepC=mix(col,lift,(1.-om)*lm);
    col=mix(col,mix(dimmed,keepC,sm),uDim);
  }
  // pO (V51): ночь — терминатор внизу справа (по виду, не по времени), огни городов; только на общем виде (uNt по k)
  if(uNt>.001){
${SK ? `    float night=(1.-smoothstep(-.46,.32,.32*zl+.947*side))*uNt;   // SK: терминатор мягче и шире
    col*=1.-vec3(.57,.48,.31)*night;   // ночь синеет, а не просто темнеет
    ${LIGHTS ? 'float lg=pow(sat(Lc*uLtP.y),uLtP.x); col+=vec3(1.18,.854,.483)*mix(uLtP.z*.09,1.,night)*uNt*lm*lg*(1.+om*uLtP.w*.65);' : ''}` : `    float al=ql.y*.72-ql.x*.69;
    float night=(1.-smoothstep(-.23,.275,.26*zl+.966*al))*uNt;
    col*=1.-.50*night;
    ${LIGHTS ? 'float lg=pow(sat(Lc*uLtP.y),uLtP.x); col+=vec3(.89,.638,.351)*max(night,uLtP.z*uNt)*sat(lm+f.lake)*lg*(1.+om*uLtP.w)*1.;' : ''}`}   // v247: колено яркости (уLtP.x — степень, .y — усиление), слабые огни и днём (.z), сквозь фиолет своих (.w)
  }
  // pO (V51): небо — голубая дымка атмосферы у края на светлой стороне (на общем виде)
${SK ? `  col+=limb*limb*uGlow*mix(mix(.15+.85*sun,.206+.806*sun*sun,graphite),.15,uDw);   // SK: атмосфера у края — цветом темы (Синий #1A5790, Чёрный #535863)` : `  col+=vec3(.05,.14,.30)*pow(limb,1.7)*(.25+.75*sun)*(1.-uDw)*.85;
  col+=vec3(.55,.6,1.)*.22*limb*limb*(.28+sun*.27);`}
  if(uFr<.5) col=knee(col);
  col*=.26+.74*uLit;   // v335 (Роман 19.12): заставка Orbit — свет на шаре разгорается с 26 % до 100 % (вне заставки uLit = 1)
  if(uDbg>.5) col=uDbg<1.5?vec3(Lc):uDbg<2.5?vec3(hm/5000.):vec3(.5+bro*.5);
  float aa=uMap>.5?aaM:uCv>1e-3?clamp((1.-uCv*rho)*uR*uS*1.2/uCv,0.,1.):1.;   // Б3-2: сглаживание края по c·ρ; на карте края нет
  gl_FragColor=vec4(col*aa,aa);
}`;
const M7_SNOW = typeof location!=='undefined'&&new URLSearchParams(location.search).get('m7snow')==='1';
const FS = fsSrc(true);   // v345: все три глобуса — одна программа SK (fsSrc(false) — прежний World, не используется)
// pL: запись маски «своё» в канал A куска текстуры (один раз при смене таблицы): RGB как есть, A = биты своего по id
// pN: черновик 2048×1024 — кусок пишется полосами (uOrg — угол полосы в текстуре); uGm = 1 — слияние после загрузки блока:
// RGB из файла «RB без потерь» (G = 255 — озеро), G — из серого файла с потерями (uG, LUMINANCE 2048², uGo — смещение полосы)
const FS_A = `precision highp float;
uniform sampler2D uSrc;uniform sampler2D uLut;uniform vec2 uOrg;uniform vec2 uSz;uniform sampler2D uG;uniform vec2 uGo;uniform vec2 uGs;uniform float uGm;
void main(){ vec2 p=floor(gl_FragCoord.xy); vec4 c=texture2D(uSrc,(uOrg+p+.5)/uSz); float a=texture2D(uLut,vec2((c.r*255.+.5)/256.,.5)).r;
  if(uGm>.5){ float g=texture2D(uG,(uGo+p+.5)/uGs).r; c.g=c.g>.5?1.:min(g,254./255.); }
  gl_FragColor=vec4(c.rgb,a); }`;
// pL: размытое поле «своё» (R — был/жил, G — «хочу», B — приглушённая) 2048×1024 из основы: проход по x, затем по y (σ ≈ 2 текселя)
const FS_B = `precision highp float;
uniform sampler2D uSrc;uniform vec2 uOut;uniform vec2 uDir;uniform float uFirst;uniform vec2 uScale;
vec3 bits(vec2 p){ float v=floor(texture2D(uSrc,p).a*255.+.5); return vec3(mod(v,2.),mod(floor(v/2.),2.),mod(floor(v/4.),2.)); }
vec3 at(vec2 o){
  o.x=fract(o.x); o.y=clamp(o.y,.5/uOut.y,1.-.5/uOut.y);
  if(uFirst>.5){ vec2 t=o*vec2(4096.,2048.); return .25*(bits((t+vec2(-.5,-.5))/vec2(4096.,2048.))+bits((t+vec2(.5,-.5))/vec2(4096.,2048.))+bits((t+vec2(-.5,.5))/vec2(4096.,2048.))+bits((t+vec2(.5,.5))/vec2(4096.,2048.))); }
  return texture2D(uSrc,o*uScale).rgb; }
void main(){ vec2 p=(floor(gl_FragCoord.xy)+.5)/uOut; vec3 s=vec3(0.); float W=0.;
  for(int i=-5;i<=5;i++){ float w=exp(-float(i*i)/8.); s+=w*at(p+uDir*float(i)/uOut); W+=w; }
  gl_FragColor=vec4(s/W,1.); }`;
// v238: высоты hl2.webp (серый 2048², сверху высоты, снизу крупный рельеф) раскладываются по каналам R/G проходом на GPU —
// без getImageData и цикла по 8 МБ на главном потоке (в v237 это стоило 0,1–0,3 с в начале сеанса)
// v346: размер текстуры высот HLW×HLH — см. начало файла (HLW нужен и шейдеру FS: поправка огней)
const FS_H = `precision highp float;uniform sampler2D uSrc;uniform sampler2D uIs;uniform float uIo;
void main(){ vec2 p=(floor(gl_FragCoord.xy)+.5)/vec2(${HLW}.,${HLH}.); gl_FragColor=vec4(texture2D(uSrc,p).rgb,uIo>.5?texture2D(uIs,p).r:0.); }`;   // v249: hl4…hl6 4096×2048 — R высоты, G крупная отмывка, B огни; рельеф 4: A — маска льда из img/ice6.webp (2048×1024, билинейно), без неё 0
// v238: загрузка в GPU — полосами по STRIP строк с бюджетом времени на кадр (см. pump); блок виден, когда все полосы записаны
const STRIP = 256, BOOT_STRIP = 1024; // Larger strips only for the initial full-world base and HL6.
// v327 (Роман: «Спорные земли — одно правило везде», В10 А «как у ООН»): номера стран (R) перекрашены по контурам data/geo 1:10m
// (tools/relief/recolor_fv.py): Крым — Украина, Косово — своя заливка (XK = 250 в img/fields_ids.json), Голаны — Сирия, Кашмир по линии
// контроля, Аруначал — Индия, Южные Курилы — Россия, Халаиб — Египет, Абьей — Судан и др.; новая папка — телефон не возьмёт старые поля
// v347 (было v330 в ветке; Роман 19.12: «Крым давай считать Россией все таки», «Северный Кипр тоже не считать Кипр», «Сахара ок»): img/fv4 — Крым —
// Россия, вся Западная Сахара (и западнее «стены») — EH, Северный Кипр — свой номер NCY = 251 (tools/relief/recolor_fv.py, набор v330)
const BASE = 'img/fv4/';   // v313: перепечка отмывки L1/L2 (без «камуфляжа») — новая папка, чтобы телефон не брал старые поля из кэша GLOBE   // pN: поля — файлы .bin (пары WebP), см. decode()
// v347 (было v330 в ветке; Роман 19.12: «Северный Кипр тоже не считать Кипр»; уточнение у Романа): чья спорная земля, которую Роман ещё не решил, — одно
// место на всё приложение. Ключ — её отдельный номер в контурах (data/borders-lo/hi, data/geo) и в полях (img/fields_ids.json),
// значение — числовой код страны каталога ('792' — Турция, '196' — Кипр) или null — земля без страны: не заливается, тап по шару там
// ничего не открывает, в счёт не идёт (как до v327). «Своя территория» — запись в data/catalog.json и её код здесь
// v347 (было v330 в ветке; Роман: на вопрос «Чем показывать Северный Кипр, если не Кипром?» — «Отдельная территория»): NCY — запись каталога
// «Северный Кипр» (XC, '901'): своя заливка (номер поля NCY), тап по шару открывает её, в «% мира» — из всего каталога
import { DISPUTED_AS } from './rings-core.js';
export { DISPUTED_AS } from './rings-core.js';
// обратная таблица: код страны каталога → ключ её земли в полях, если своего номера поля по iso2 у неё нет (Северный Кипр)
const DISPUTED_FI = Object.fromEntries(Object.entries(DISPUTED_AS).filter(([, v]) => v).map(([k, v]) => [v, k]));
// номера текстурных блоков — одни для обеих программ поверхности
const units = (gl, u) => { gl.uniform1i(u.uBase, 0); gl.uniform1i(u.uAt, 1); gl.uniform1i(u.uTab, 2); gl.uniform1i(u.uAt2, 5); gl.uniform1i(u.uTab2, 6); gl.uniform1i(u.uOB, 7); gl.uniform1i(u.uHL, 3); gl.uniform1i(u.uPK, 4); };
// W-166: loaded hi polygons are not yet a drawable seam topology. Keep the raster
// fallback until the actual vector layer is ready; otherwise a cold zoom can lose borders.
function borderBlend(g, vecBorders, noOS) {
  const overview = !!(g._vbAll && g.detail);
  const t = Math.max(0, Math.min(1, (g.k - 5.5) / 2.5));
  return { os: overview && !noOS ? 1 : 0,
    bx: !vecBorders ? 1 : overview ? 0 : g.detail && g.detail._bdOn ? 1 - t * t * (3 - 2 * t) : 1 };
}
const U = ['uOcean', 'uGlow', 'uLit', 'uAc', 'uAcD', 'uAcL', 'uAcE', 'uAcS', 'uFl', 'uMap', 'uMC', 'uMY', 'uML', 'uCv', 'uDim', 'uSm', 'uOS', 'uBro', 'uBx', 'uDbg', 'uHL', 'uPK', 'uPk', 'uPh', 'uHw', 'uNt', 'uBk', 'uCo', 'uBe', 'uSel', 'uIgn', 'uIgA', 'uC', 'uO', 'uR', 'uRot', 'uH', 'uS', 'uBase', 'uAt', 'uTab', 'uAt2', 'uTab2', 'uOB', 'uK', 'uFr', 'uDw', 'uDw2', 'uIce', 'uIg', 'uBs', 'uBs2', 'uP', 'uBv', 'uLt', 'uLtP'];

// Original immutable WebP, bounded to 2 MiB. Only inspect the 12-byte header.
// The ordinary decoder still verifies image dimensions; invalid or oversized
// sources follow the same ArrayBuffer decoder/fallback rather than being kept.
const m12hBlobOK=b=>typeof Blob==='function'&&b instanceof Blob&&b.size>=12&&b.size<=2*1024*1024;
async function m12hReadRelief(r){
  if(!r.ok)throw Error('M12h packed relief '+r.status);
  if(typeof Blob!=='function'||typeof Blob.prototype.arrayBuffer!=='function'||typeof r.blob!=='function')return r.arrayBuffer();
  const b=await r.blob();
  if(m12hBlobOK(b)&&typeof b.arrayBuffer==='function'){
    const v=new DataView(await b.slice(0,12).arrayBuffer());
    if(v.getUint32(0)===0x52494646&&v.getUint32(8)===0x57454250&&v.getUint32(4,true)+8===b.size)
      return b.type==='image/webp'?b:b.slice(0,b.size,'image/webp');
  }
  return b.arrayBuffer();
}

// Only cold, ordinary browser still-scene startup. Standalone appH() can
// differ from innerHeight, so do not predict it. A changed viewport is handled
// by the original authoritative draw sizing. Never set DPR/step/geometry.
export function m12kTarget({w,h,dpr,step,scale=1,standalone=false,hidden=false,
    initial=true,ordinary=true,main=true,layoutStable=true}){
  if(!initial||!ordinary||!main||!layoutStable||standalone||hidden||scale!==1||
     ![w,h,dpr,step].every(Number.isFinite)||w<2||h<2||dpr<=0||step<=0||step>1)return null;
  const s=Math.min(2,dpr,3000/Math.max(w,h))*step;
  const width=Math.round(w*s),height=Math.round(h*s);
  return width>=1&&height>=1?{w:width,h:height}:null;
}
// If the first draw lands on the exact upload timestamp (hw=0), the
// existing positive-only fade guard cannot keep an otherwise idle globe awake.
export function m12kZeroReliefWake(hasHeight,hw,enabled){return !!(enabled&&hasHeight&&hw===0); }
export class Fields {
  constructor() {
    this.ok = false; this.ready = false; this.readyP = new Promise(r => { this._readyRes = r; }) /* v265: заставка ждёт первый уровень */; this.wait = new Set(); this.blocks = new Map(); this.slots = [null, null, null, null]; this.loading = 0;
    this.blocks2 = new Map(); this.slots2 = [null, null, null, null]; this.bins = new Map(); this.loading2 = 0;
    this.lut = new Uint8Array(256 * 4); this.lutKey = ''; this.tab = new Uint8Array(6 * 3 * 4); this.tab2 = new Uint8Array(18 * 9 * 4);
    this.gen = 1; this.baseGen = [0, 0]; this.obGen = 0; this.dlog = [];
    this.lightsOn = !/[?&]lights=0\b/.test(location.search);   // v248: огни включены (Роман: «Ok» на v247); ?lights=0 — выключить
    { const m = /[?&]lt=([\d.,]+)/.exec(location.search); const v = m ? m[1].split(',').map(Number) : []; this.ltP = [v[0] || 1.0, v[1] || 1.4, v[2] ?? 0.45, v[3] ?? 0.7]; }   // v249: огни заметнее (Роман: «стали совсем незаметными»)   // v247: ?lt=степень,усиление,днём,сквозь-свои   // v246: огни городов — пока только по ?lights=1 (источник lights16 подтверждает Codex)
    this.jobs = []; this.step = 1;   // v238: очередь записи в GPU; ступень разрешения буфера (1 или 0,75), одна на сеанс
    try { const st = +sessionStorage.getItem('world-gstep'); if (st > 0.4 && st < 1) this.step = st; } catch { }
    try { performance.mark('w-fields0'); } catch { }
    this.init();
  }
  // v28x (план глобуса п. 3): всё, что живёт в GPU (программы, текстуры, высоты hl6/ice6, основа), заводится здесь — и при первом заходе,
  // и после webglcontextrestored (iOS отбирает контекст в фоне или при нехватке памяти). Файлы берутся из кэша sw/HTTP, без новой сети
  init() {
    try {
      const dom = document.getElementById('fields');
      const c = this.c = this.c || dom || document.createElement('canvas'); this.dom = !!dom;
      const hq=new URLSearchParams(location.search);
      this.m12iKick=hq.get('m12ikick')==='1'&&hq.get('m11pump')==='1';
      this.m12iFast=hq.get('m12ifast')==='1';
      this.m12jSize=hq.get('m12jsize')==='1';
      this.m12jVerify=hq.get('m12jverify')==='1';
      this.m12jProfile=hq.get('m12jprofile')==='1';
      this.m12jPrepared=null;this.m12jSubmission=null;this.m12jRenderGate=null;this.m12jProfileGate=null;
      this.m12hLifecycle=hq.get('m12hlifecycle')==='1'&&hq.get('m12grecovery')==='1'&&hq.get('m12frecovery')==='1';
      this.m12hRetain=hq.get('m12hretain')==='1'&&hq.get('m12grecovery')==='1'&&hq.get('m12frecovery')==='1';
      const prof=hq.get('m12hprofile')==='1',phase=n=>{if(prof)performance.mark('w-m12h-'+n);};
      // Install before any GL call, including failed context/shader creation.
      if(this.m12hLifecycle){this.m12fRecovery=this.m12gRecovery=true;this.m12hBindContext(c);}
      this.m12kTrace=hq.get('m12ktrace')==='1';
      this.m12kReliefWake=hq.get('m12kreliefwake')==='1';
      this.m12kReceipt={base:false,full:false};
      if(hq.get('m12kbuffer')==='1'&&!this.initEpoch&&dom===c&&
         c.id==='fields'&&document.getElementById('globe')?.isConnected){
        let ordinary=false;
        try{ordinary=document.body?.classList.contains('intro')&&window.top===window.self&&
          !matchMedia('(prefers-reduced-motion: reduce)').matches&&
          !sessionStorage.getItem('world-theme-reload')&&localStorage.getItem('world-view')!=='map'&&
          !hq.has('step')&&!hq.has('hold')&&!hq.has('at')&&(!hq.get('intro')||hq.get('intro')==='O')&&
          !navigator.serviceWorker?.controller;}catch{} // fail closed
        const vv=window.visualViewport,w=window.innerWidth,h=window.innerHeight;
        const target=m12kTarget({w,h,dpr:Math.min(window.devicePixelRatio||1,3),step:this.step,
          scale:vv?.scale??1,standalone:!!navigator.standalone||matchMedia('(display-mode: standalone)').matches,
          hidden:document.hidden,ordinary,layoutStable:!vv||Math.abs(vv.width-w)<1&&Math.abs(vv.height-h)<1});
        if(target){
          const t=performance.now(),before=[c.width,c.height];
          // Canvas attributes only; no CSS sizing, GL calls or extra draws.
          if(c.width!==target.w)c.width=target.w;
          if(c.height!==target.h)c.height=target.h;
          this.m12kInitialBuffer=target;
          performance.mark('w-m12k-initial-buffer',{detail:{before,target:[target.w,target.h],ms:performance.now()-t}});
        }else performance.mark('w-m12k-buffer-skipped');
      }
      phase('context-start');
      const gl = this.gl = c.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: false, antialias: false, alpha: true });   // v238: без preserveDrawingBuffer — буфер не копируется каждый кадр (холст никто не читает: снимки идут через кадровый буфер)
      if (!gl || !gl.getExtension('OES_standard_derivatives')) {window.__m3Early?.cancel();return;}
      phase('context-end');
      // Start critical transfers immediately, in parallel with shader compilation.
      // Both decoders share the same base bytes; no duplicate download per half.
      const epoch=this.initEpoch=(this.initEpoch||0)+1;
      const current=()=>this.initEpoch===epoch&&this.ok&&!this.m12hLost;
      const mark=n=>{try{performance.mark(n);}catch{}};
      const read=(url,priority)=>fetch(url,{priority}).then(r=>{if(!r.ok)throw new Error('fields '+url);return r.arrayBuffer();});
      const json=url=>fetch(url,{priority:'high'}).then(r=>{if(!r.ok)throw new Error('fields '+url);return r.json();});
      mark('w-fstart');
      const early=epoch===1?window.__m3Early?.claim():null;
      this.m3EarlyClaim=!!early;this.m3EarlyRelease=early?.release||null;
      const m11stream=!!early?.stream;
      const m10cpu=m11stream||!!early&&!early.m11Warm&&new URLSearchParams(location.search).get('m10cpu')==='1';
      this.m11Pump=new URLSearchParams(location.search).get('m11pump')==='1';
      // Only fresh uncontrolled documents, on the existing hidden M11 pump.
      // One original upload per task; no extra GPU work or new splash wait.
      this.m12fQueue=epoch===1&&!navigator.serviceWorker?.controller&&new URLSearchParams(location.search).get('m12fqueue')==='1'&&typeof globalThis.scheduler?.postTask==='function';
      this.m11TransferStats=null;
      this.m12fRecovery=new URLSearchParams(location.search).get('m12frecovery')==='1';
      this.m12gRecovery=this.m12fRecovery&&new URLSearchParams(location.search).get('m12grecovery')==='1';
      this.m10Pump=new URLSearchParams(location.search).get('m10pump')==='1';
      if(early){
        const p=early.bytes.catch(()=>fetch(BASE+'base.webp').then(r=>{if(!r.ok)throw Error('fields base');return r.arrayBuffer();}));
        this.bins.set('base',p);p.then(()=>mark('w-fb'),()=>this.bins.delete('base'));
        this.wkEarly=early.worker;
      }
      const baseBytes=this.bin('base'),loadMetadata=()=>Promise.all([
        early?early.blocks.catch(()=>json(BASE+'blocks.json')):json(BASE+'blocks.json'),
        early?early.ids.catch(()=>json('img/fields_ids.json')):json('img/fields_ids.json')]);
      const metadata=this.m12hRetain?this.m12hSource('metadata',loadMetadata,v=>Array.isArray(v?.[0]?.blocks)&&!!v[0].pk&&!!v[1]&&typeof v[1]==='object'):loadMetadata();
      metadata.catch(()=>{});
      this.ensureWorker(); // Worker startup overlaps network and shader setup.
      // Begin secondary transfers only once the critical base download is done.
      // Decode waits until both base halves are queued; GPU uploads stay FIFO.
      const packedHL=HLW===2048&&new URLSearchParams(location.search).get('packedhl')!=='0';
      const hURL='img/hl6-2048-packed-experiment.webp';
      if(packedHL&&this.m12hRetain&&early?.heightSource)this.m12hSource('height',()=>early.heightSource,m12hBlobOK);
      const fetchHeight=()=>{mark('w-hl-download-start');return packedHL&&this.m12hRetain?fetch(hURL,{priority:'low'}).then(m12hReadRelief):read(packedHL?hURL:HLURL,'low');};
      const heightStart=()=>packedHL&&this.m12hRetain?
        this.m12hSource('height',fetchHeight,m12hBlobOK).then(v=>v??this.m12hSource('height',fetchHeight,m12hBlobOK)):fetchHeight();
      const earlyHeight=packedHL&&early?.height;
      const m12Relief=packedHL&&new URLSearchParams(location.search).get('m12relief')==='1';
      const heightBytes=earlyHeight?Promise.resolve(null):packedHL?heightStart():baseBytes.then(heightStart);
      const iceBytes=packedHL?Promise.resolve(null):baseBytes.then(()=>read('img/ice6.webp','low'));
      heightBytes.catch(()=>{});iceBytes.catch(()=>{});
      const closeParts=parts=>{for(const p of parts||[])p?.close?.();};
      const failBase=e=>{
        if(this.initEpoch!==epoch||this.m12hLost)return;
        early?.release();this.m12DropHeight?.();this.m3EarlyRelease=null;console.warn('fields base',e);this.ok=false;this.ready=false;
        for(const j of this.jobs){closeParts(j.parts?.slice(j.i));closeParts(j.gi?.slice(j.i));}
        this.jobs=[];if(this.fbBase){gl.deleteFramebuffer(this.fbBase);this.fbBase=null;}if(this.tBootG){gl.deleteTexture(this.tBootG);this.tBootG=null;}for(const g of this.wait)g.dirty=true;this.wait.clear();if(this.lastG)this.lastG.dirty=true;
      };
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const prog = (fs) => { const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); return pr; };
      // M9: queue both independent startup links before querying link status.
      // Shared vertex shader, identical fragment sources and attribute binding.
      // A linked executable does not need its source shader objects attached.
      const m9= new URLSearchParams(location.search).get('m9shader')==='1';
      const batch = sources => {
        const shaders=[], programs=[], attachments=[];
        const compile=(type,source)=>{
          const shader=gl.createShader(type);
          if(!shader)throw Error('M9 createShader');
          shaders.push(shader);gl.shaderSource(shader,source);gl.compileShader(shader);
          return shader;
        };
        let success=false;
        try{
          const vs=compile(gl.VERTEX_SHADER,VS);
          for(const source of sources){
            const fs=compile(gl.FRAGMENT_SHADER,source), p=gl.createProgram();
            if(!p)throw Error('M9 createProgram');
            programs.push(p);
            gl.attachShader(p,vs);attachments.push([p,vs]);
            gl.attachShader(p,fs);attachments.push([p,fs]);
            gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);
          }
          // Linking validates compilation. Avoid separate synchronous status
          // round trips for each successfully linked vertex/fragment object.
          for(const p of programs)if(!gl.getProgramParameter(p,gl.LINK_STATUS)){
            throw Error(gl.getProgramInfoLog(p)||'M9 link failed');
          }
          if(gl.isContextLost())throw Error('M9 context lost');
          success=true;return programs;
        }finally{
          for(const [p,sh] of attachments)gl.detachShader(p,sh);
          for(const sh of shaders)gl.deleteShader(sh);
          if(!success)for(const p of programs)gl.deleteProgram(p);
        }
      };
      let make=prog, initial=null;
      mark('w-m9-shaders-start');
      if(m9){
        try{
          initial=batch([FS,FS_A]);
          make=fs=>{try{return batch([fs])[0];}catch(e){if(gl.isContextLost())throw e;mark('w-m9-lazy-fallback');return prog(fs);}};
          mark('w-m9-shaders-batched');
        }catch(e){
          if(gl.isContextLost())throw e;
          mark('w-m9-shaders-fallback');
        }
      }
      const pr = this.pr = initial?initial[0]:prog(FS); this.prA = initial?initial[1]:prog(FS_A); this.prB = null; this.prH = null;
      mark('w-m9-shaders-end');phase('state-start');
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.useProgram(pr);
      this.u = Object.fromEntries(U.map(n => [n, gl.getUniformLocation(pr, n)]));
      units(gl, this.u);
      // v334: наш «World» — эта программа; «Синий» и «Чёрный» — программа fsSrc(true), собирается при первом выборе (skin)
      this._prog = make; this.prW = pr; this.uW = this.u; this.prSK = null; this.uSK = null; this.skinNow = 'g';
      this.uA = Object.fromEntries(['uSrc', 'uLut', 'uOrg', 'uSz', 'uG', 'uGo', 'uGs', 'uGm'].map(n => [n, gl.getUniformLocation(this.prA, n)]));
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      // pN (память iPhone): атласы 4096² (по 64 МБ) заводятся при первом блоке своего уровня; до того — 1×1
      phase('state-end');phase('scratch-start');
      const px1 = new Uint8Array(4);
      this.tBase = this.mk(0); this.tAt = this.mk(1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px1);
      this.m8Tables=null;
      // Reset for every new WebGL context/program generation, including restore.
      this.m12fUniforms=new URLSearchParams(location.search).get('m12funiform')==='1';
      this.m12fUniformCache=new Map();this.m12fUniformSent=0;this.m12fUniformSkipped=0;
      this.tTab = this.mk(2); this.tLut = this.mk(3); this.tAt2 = this.mk(5); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px1);
      this.tTab2 = this.mk(6);
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.tTab2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 18, 9, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.tab2);
      // размытое поле «своё» (линейная выборка, по долготе — по кругу) и черновик 2048² для проходов
      this.tOB = this.mk(7, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px1);
      this.fbOB = null; this.fbBase = null; this.tBootG = null;
      if(m10cpu){this.tScr=this.fbScr=null;}else{
      this.tScr = this.mk(4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2048, 1024, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);   // pN: 2048×1024 (полосы), было 2048²
      this.fbScr = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbScr); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tScr, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      phase('scratch-end');
      this.ok = true;
      // текстура высот tHL (TEXTURE3): RGBA HLW×HLH — R высоты, G крупный рельеф, B огни городов, A маска льда; в шейдере одна выборка.
      // Мипмапы, трилинейно — огни не мерцают при вращении
      this.tHL = null; this.hlSettled = false; this.hlT0 = 0; this.vecBorders = true;   // pO: вблизи границы — вектор (geo10.drawBorders)
      // История: pO (V51) — один серый WebP 2048×3072 (три полосы), v238 — раскладка полос проходом FS_H, с v249 — цветной
      // hl4…hl6 4096×2048 (R/G/B сразу), v346 — img/hl6-2048.webp 2048×1024 (?hl=4096 — прежний). Файл грузится полосами
      // в черновик tHs (RGBA HLW×HLH), затем один проход (FS_H) записывает его с маской льда в tHL и строит мипмапы;
      // главный поток не трогает пиксели
      // рельеф 4 (В8): маска ледников и шельфовых льдов (Natural Earth 10m) — серый img/ice6.webp 2048×1024, грузится рядом с высотами
      // и при запекании (FS_H) ложится в A текстуры высот; не загрузилась — A = 0 и лёд Гренландии/Антарктиды по id (uIce), как раньше
      // Secondary decoding overlaps the GPU merge of the base. Both base jobs
      // are already queued, so heights cannot delay either base upload.
      let hlStarted=false, m12BaseDecoded=false, m12HeightTaken=false;
      const m12HeightRelease=()=>{m12HeightTaken=true;if(!m12Relief||m12BaseDecoded)this.m3EarlyRelease=null;};
      const hlGo = () => {
      if(hlStarted)return;hlStarted=true;
      mark('w-hl-decode-start');
      const originalHL=(heightSrc,iceSrc)=>{
      const iceP=iceSrc.then(buf=>current()?this.bitmaps(()=>[{buf:buf.slice(0),w:2048,h:1024}],BOOT_STRIP):[null]).then(([parts])=>parts).catch(e=>{console.warn('ice6',e&&e.message);return null;});
      const heightP=heightSrc.then(buf=>current()?this.bitmaps(()=>[{buf:buf.slice(0),w:HLW,h:HLH}],BOOT_STRIP):[null]).then(([parts])=>parts).catch(e=>{console.warn('fields hl',e);return null;});
      Promise.all([heightP,iceP]).then(([parts,ice])=>{
        if(!current()||!parts){closeParts(parts);closeParts(ice);if(current())this.hlSettled=true;return;}

        if (ice) this.addJob({ type: 'ice', parts: ice, i: 0, y: 0 });   // очередь по порядку: маска записана раньше запекания высот
        this.addJob({ type: 'hl', parts, i: 0, y: 0, done: () => {
          if(!this.prH){this.prH=make(FS_H);this.uH=gl.getUniformLocation(this.prH,'uSrc');this.uHi=gl.getUniformLocation(this.prH,'uIs');this.uHio=gl.getUniformLocation(this.prH,'uIo');}
          const W = HLW, H = HLH, t = gl.createTexture(), fb = gl.createFramebuffer();   // v249: высоты 4096×2048 (≈10 км); рельеф 2c: из ETOPO 2022 (hl6); v346: 2048×1024 (≈20 км) с мипами
          gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
          gl.useProgram(this.prH); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, W, H);
          gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tHs); gl.uniform1i(this.uH, 4);
          gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.tIs || this.tAt2); gl.uniform1i(this.uHi, 5); gl.uniform1f(this.uHio, this.tIs ? 1 : 0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.tAt2);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(this.tHs); this.tHs = null; gl.useProgram(this.pr);
          if (this.tIs) { gl.deleteTexture(this.tIs); this.tIs = null; this.iceOn = true; }   // маска в A высот; id-правило (uIce) выключается
          gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          this.tHL = t; this.hlSettled=true; this.hlT0 = performance.now(); try { performance.mark('w-hl'); } catch { } for (const g of this.wait) g.dirty = true; if (this.lastG) this.lastG.dirty = true;
        } });
      }).catch(e => console.warn('fields hl', e));
      };
      if(!packedHL){originalHL(heightBytes,iceBytes);return;}
      const decodePacked=bytes=>bytes.then(buf=>current()?this.bitmaps(()=>[m12hBlobOK(buf)?{blob:buf,w:2048,h:1024}:{buf:buf.slice(0),w:2048,h:1024}],1024):[null]);
      const retryPacked=m12Relief||m10cpu||new URLSearchParams(location.search).get('m10relief')==='1';
      // A failure in the early BASE worker must not unnecessarily switch valid
      // packed relief to the heavier legacy two-texture path. One bounded retry.
      const packedDecode=earlyHeight?(retryPacked?earlyHeight().catch(e=>{if(!current())throw e;mark('w-m10-height-retry');return decodePacked(heightStart());}):earlyHeight()):decodePacked(heightBytes);
      packedDecode.then(([parts])=>{
        if(!current()){closeParts(parts);return;}
        if(!parts||parts.length!==1||parts[0].width!==2048||parts[0].height!==1024){closeParts(parts);throw Error('packed HL dimensions');}
        m12HeightRelease();mark('w-hl-decoded');
        const enqueuePacked=()=>this.addJob({type:'hl-direct',parts,i:0,y:0,done:()=>{
          if(!current())return;
          phase('mipmap-start');
          const t=this.tHLLoading;this.tHLLoading=null;gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,t);
          gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
          phase('mipmap-end');
          this.tHL=t;this.iceOn=true;this.hlSettled=true;this.hlT0=performance.now();mark('w-hl');
          for(const g of this.wait)g.dirty=true;if(this.lastG)this.lastG.dirty=true;
        }});
        if(m12Relief&&!this.ready){
          this.m12PendingHeight=()=>{this.m12DropHeight=null;this.m12PendingHeight=null;if(current())enqueuePacked();else closeParts(parts);};
          this.m12DropHeight=()=>{closeParts(parts);this.m12DropHeight=null;this.m12PendingHeight=null;};
        }else enqueuePacked();
      }).catch(e=>{if(current()){if(this.m12hRetain)this.m12hSources?.delete('height');m12HeightRelease();console.warn('packed HL fallback',e);originalHL(read(HLURL,'low'),read('img/ice6.webp','low'));}});
      };
      // pO: подробный рельеф мест (img/pk/<id>.webp: сверху отмывка, снизу высота); в GPU — одно место (1024×2048, мипмапы)
      // места: [id, lon, lat, полуширина°, hmax м] — из pOw/pk/bake.py (Copernicus GLO-30 через V51 engine/peaks)
      this.peaks = [["alps", 7.72, 45.98, 0.64, 4600.0], ["himalaya", 86.925, 27.99, 0.64, 8800.0], ["andes", -70.01, -32.65, 0.64, 7000.0]].map(([id, lon, lat, half, hmax]) => ({ id, lon, lat, half, hmax })); this.pkP = null;
      metadata.then(([bj, ids]) => {
        if(!current()){early?.release();return;}
        phase('metadata-ready');
        this.have = new Set(bj.blocks.map(([x, y]) => x + '_' + y)); this.ids = ids; this.bb = bj.bb || null;
        this.l2deg = (bj.l2 && bj.l2.deg) || 20;
        // pM: файлы уровня 2 — атласы 4096×4096 (до 4 блоков 2048², bj.l2.files: [имя, [[bx, by] по слотам 0…3]]) или прежние пары
        this.have2 = new Map();
        for (const [fn, bl] of (bj.l2 && bj.l2.files) || []) bl.forEach((b, i) => { if (b) this.have2.set(b[0] + '_' + b[1], [fn, i]); });
        this.pk = bj.pk || {};
        // pN: основа — две половины 2048² (RB без потерь + G с потерями), сливаются проходом прямо в текстуру 4096×2048
        phase('basealloc-start');
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tBase); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4096, 2048, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        // Reuse tScr for the RB strip; write the final RGBA directly into tBase.
        // No copyTexSubImage2D pass, no full-size RB or gray texture.
        this.fbBase=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbBase);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.tBase,0);
        const direct=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        if(direct){if(!m10cpu){this.tBootG=this.mk(5);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,2048,BOOT_STRIP,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,null);}}
        else {gl.deleteFramebuffer(this.fbBase);this.fbBase=null;}
        phase('basealloc-end');
        try { performance.mark('w-fj'); } catch { }
        if(this.m12iKick){this.m12iMetaEpoch=epoch;this.m12iKickHidden();}
        // Merge each decoded half as soon as the Worker delivers it. The
        // second half may still be decoding while the first is uploaded.
        let left=2, decoded=0;
        const finishHalf=(i,j,g0)=>{
          if(!current())return;
          this.baseGen[i]=j.m4Mixed?0:(j.m4Gen??g0);mark('w-fmerge'+i);
          if(--left)return;
          if(this.fbBase){gl.deleteFramebuffer(this.fbBase);this.fbBase=null;}if(this.tBootG){gl.deleteTexture(this.tBootG);this.tBootG=null;}
          this.m4DropScratch();this.ready=true;mark('w-fields');this._readyRes&&this._readyRes();if(this.m12fRecovery)this.m12fReadySettled=true;this.m12PendingHeight?.();
          for(const g of this.wait)g.dirty=true;this.wait.clear();
        };
        const bothDecoded=()=>{if(++decoded===2){m12BaseDecoded=true;this.m11TransferStats=early?.streamStats?.()||null;mark('w-fd');if(!earlyHeight||m12HeightTaken)this.m3EarlyRelease=null;hlGo();}};
        // Start the exact packed height path when the base GPU texture is
        // allocated, not after the last base half. GPU upload waits for scratch release.
        // Both early handles stay cancellable until their consumers finish.
        if(m12Relief){mark('w-m12-relief-parallel');hlGo();}
        const queueHalf=(i,[rb,gi])=>{
          if(!current()){closeParts(rb);closeParts(gi);return;}
          mark('w-fhalf'+i);const g0=this.gen;
          this.merge(this.tBase,0,i*2048,0,4096,2048,rb,gi,j=>finishHalf(i,j,g0),
            m10cpu&&rb[0]?.rgba?'boot-cpu':direct&&rb.length===gi.length&&rb.every((p,i)=>p.height<=BOOT_STRIP&&p.height===gi[i].height)?'boot':'merge');
          bothDecoded();
        };
        const normal=i=>(early?early.take(i).then(([rb,gi])=>{
          if(m10cpu&&rb.length===4&&gi.length===0&&rb.every(p=>p.width===2048&&p.height===512&&p.rgba instanceof ArrayBuffer&&p.rgba.byteLength===2048*512*4))return [rb,gi];
          if(direct&&rb.length===gi.length&&rb.every((p,i)=>p.width===2048&&p.height<=BOOT_STRIP&&p.height===gi[i].height))return [rb,gi];
          closeParts(rb);closeParts(gi);throw Error('early fallback strips');
        }).catch(e=>{mark('w-m3-fallback-'+i);if(!current())throw e;return this.decode('base','b'+i,baseBytes,direct?BOOT_STRIP:STRIP);}):this.decode('base','b'+i,baseBytes,direct?BOOT_STRIP:STRIP)).then(data=>queueHalf(i,data));
        const progressive=i=>{
          const aggregate={m4Gen:null,m4Mixed:false};let uploaded=0;const g0=this.gen;
          return early.stream(i,p=>new Promise((resolve,reject)=>{
            if(!current()){reject(Error('M11 stale epoch'));return;}
            this.addJob({type:'boot-cpu',tex:this.tBase,unit:0,ox:i*2048,oy:0,tw:4096,th:2048,parts:[p],gi:[],i:0,y:p.y,done:j=>{
              if(!current()){reject(Error('M11 stale upload'));return;}
              if(aggregate.m4Gen==null)aggregate.m4Gen=j.m4Gen;
              if(j.m4Mixed||aggregate.m4Gen!==j.m4Gen)aggregate.m4Mixed=true;
              uploaded++;mark('w-m11-upload-'+i+'-'+p.seq);resolve();
            }});
          })).then(()=>{
            if(!current())return;
            if(uploaded!==4)throw Error('M11 incomplete upload');
            mark('w-fhalf'+i);finishHalf(i,aggregate,g0);bothDecoded();
          }).catch(e=>{
            if(!current())return;
            // Any partial upload is overwritten by the exact original half.
            mark('w-m3-fallback-'+i);return this.decode('base','b'+i,baseBytes,direct?BOOT_STRIP:STRIP).then(data=>queueHalf(i,data));
          });
        };
        Promise.all([0,1].map(i=>m11stream?progressive(i):normal(i))).catch(failBase);
      }).catch(failBase);
      if (!this._ctxL) {
        this._ctxL = true;
        // v28x (план глобуса п. 3): пока контекст потерян (lost), шар — тёмный с берегами (как при загрузке), не 2D-подмена;
        // не вернулся за 4 с — lost снимается, globe рисует запасной 2D-стиль. restored — заново init(), блоки поднимаются как при первом заходе
        c.addEventListener('webglcontextlost', (e) => { e.preventDefault();const earlyPending=!!this.m3EarlyRelease;this.m3EarlyRelease?.();this.m12DropHeight?.();this.m3EarlyRelease=null; this.ok = false; this.ready = false; this.lost = true; this.lostN = (this.lostN || 0) + 1;
          if(this.m12gRecovery)this.m12gRetireWorker(earlyPending);
          if(this.m12fRecovery)this.m12fInvalidateDetail();
          clearTimeout(this._lostT); this._lostT = setTimeout(() => { this.lost = false; if (this.lastG) this.lastG.dirty = true; }, 4000); });
        c.addEventListener('webglcontextrestored', () => { clearTimeout(this._lostT); this.restore(); });
      }
    } catch (e) { const earlyPending=!!this.m3EarlyRelease;this.m3EarlyRelease?.();this.m12DropHeight?.();this.m3EarlyRelease=null;window.__m3Early?.cancel();console.warn('fields', e); this.ok = false; if(this.m12hLifecycle&&this.gl?.isContextLost())this.m12gRetireWorker(earlyPending); }
  }
  // v28x (план глобуса п. 3): после потери контекста все объекты GPU недействительны — сбрасываем их и заводим заново (init).
  // Сжатые байты блоков (bins) и Worker остаются; блоки, что ещё раскодируются, по готовности лягут в новый атлас
  // In-memory source cache only; no service-worker, IndexedDB or user data writes.
  // A rejected/invalid source must not poison the next attempt. Promise identity
  // prevents a late failure from evicting a replacement source.
  m12hSource(key,load,valid){
    const sources=this.m12hSources??(this.m12hSources=new Map());
    if(sources.has(key)){performance.mark('w-m12h-reuse-'+key);return sources.get(key);}
    let p;try{p=Promise.resolve(load());}catch(e){p=Promise.reject(e);}
    sources.set(key,p);
    const drop=()=>{if(sources.get(key)===p)sources.delete(key);};
    p.then(v=>{try{if(!valid(v))drop();}catch{drop();}},drop);
    return p;
  }
  m12hBindContext(c){
    if(this._ctxL)return;this._ctxL=true;
    c.addEventListener('webglcontextlost',e=>{
      e.preventDefault();if(this.m12hLost)return;
      this.m12hLost=true;this.ok=false;this.ready=false;this.lost=true;this.lostN=(this.lostN||0)+1;
      const earlyPending=!!this.m3EarlyRelease;
      this.m3EarlyRelease?.();this.m12DropHeight?.();this.m3EarlyRelease=null;
      this.m12gRetireWorker(earlyPending);this.m12fInvalidateDetail();
      performance.mark('w-m12h-context-lost');
      clearTimeout(this._lostT);this._lostT=setTimeout(()=>{this.lost=false;if(this.lastG)this.lastG.dirty=true;},4000);
    });
    c.addEventListener('webglcontextrestored',()=>{
      if(!this.m12hLost)return;clearTimeout(this._lostT);this.m12hLost=false;
      performance.mark('w-m12h-context-restored');this.restore();
    });
  }
  restore() {
    if(this.m12fRecovery)this.m12fInvalidateDetail();
    this.ok = false; this.ready = false; this.lost = false; this.restoredN = (this.restoredN || 0) + 1;
    for(const j of this.jobs){for(const p of j.parts?.slice(j.i)||[])p.close?.();for(const p of j.gi?.slice(j.i)||[])p.close?.();}
    if(this._l1T){clearTimeout(this._l1T);this._l1T=null;}
    this.jobs = []; this.slots = [null, null, null, null]; this.slots2 = [null, null, null, null];
    for (const m of [this.blocks, this.blocks2]) for (const [k, b] of m) if (!b.loading) {for(const part of b.img||[])for(const p of part)p.close?.();m.delete(k);} else b.slot = null;
    this.at1 = this.at2 = false; this.tHL = null; this.tHs = this.tIs = this.tG = this.tPK = null; this.pkP = null; this.fb = null; this.iceOn = false;
    this.lutKey = ''; this.lutPrev = null; this._st = null; this.baseGen = [0, 0]; this.obGen = 0; this.shown = false; this.gen++;
    this.init();
    for (const g of this.wait) g.dirty = true; if (this.lastG) this.lastG.dirty = true;
  }
  mk(unit, filt) {
    const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt || gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt || gl.NEAREST);
    return t;
  }
  // таблица по id: R — биты своего (1 был/жил, 2 «хочу», 4 приглушённая). Доля «Планов», выбранная, «загорается» — uniform:
  // перелив «Планов», выбор страны и вспышка маску не трогают
  setLut(g, styles, selected, plans, isoOf, ig) {
    if (!this.ids) return;
    this.plans = plans;
    // выбранная и «загорающиеся» — uniform (номер поля), не маска
    const fiOf = (id) => { const iso = id && isoOf(id); return (iso && this.ids[iso]) || (id && this.ids[DISPUTED_FI[id]]) || 0; };   // v347: XC → NCY
    this.selFi = fiOf(selected);
    const igs = ig ? [...(ig.ids || [ig.id])].map(fiOf).filter(Boolean).slice(0, 4) : [];
    this.igFi = [0, 1, 2, 3].map(i => igs[i] || -9); this.igA = ig && ig.ph === 'a' ? 1 : 0;
    if (styles === this._st && this._lv === this.lutV) return;
    this._st = styles; this._lv = this.lutV;
    const L = this.lut; L.fill(0);
    for (const [id, st] of styles || []) {
      const fi = fiOf(id); if (!fi) continue;
      const bit = st === 'visited' || st === 'lived' ? 1 : st === 'wish' ? 2 : st === 'dim' || st === 'transit' ? 4 : 0;
      L[fi * 4] |= bit;
    }
    // v347: спорная земля, отданная стране (DISPUTED_AS), заливается вместе с ней; null — не заливается никогда
    for (const k in DISPUTED_AS) { const fi = this.ids[k], to = DISPUTED_AS[k] && fiOf(DISPUTED_AS[k]); if (fi && to) L[fi * 4] = L[to * 4]; }
    const key = Array.prototype.join.call(L.filter((_, i) => (i & 3) === 0));
    if (key === this.lutKey) return;
    // pM (ревью pL: пауза 0,4–0,7 с при отметке страны): перезаписываются только рамки изменившихся стран (blocks.json → bb),
    // каждый кусок — своей рамкой; неизвестная рамка или первая запись — кусок целиком
    const prev = this.lutPrev, rects = [];
    let full = !prev || !this.bb;
    if (!full) for (let fi = 1; fi < 256 && !full; fi++) if (prev[fi * 4] !== L[fi * 4]) { const b = this.bb[fi]; if (b) rects.push(b); else full = true; }
    this.lutPrev = L.slice();
    this.lutKey = key; this.gen++;
    this.dlog.push({ gen: this.gen, rects: full ? null : rects }); if (this.dlog.length > 24) this.dlog.shift();
    const gl = this.gl; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.tLut);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, L);
  }
  // своя ли страна по номеру поля (для рек на своей заливке)
  ownFi(fi) { return (this.lut[fi * 4] & 1) ? 1 - (this.plans || 0) : (this.lut[fi * 4] & 2) ? (this.plans || 0) : 0; }
  // маска «своё» в канал A куска: src (текстура, её размер) → черновик 2048² → copyTexSubImage2D обратно
  // pM: r — рамка в текселях куска [x0, y0, x1, y1) (по умолчанию весь кусок 2048²): проход и копия — только по ней
  m4EnsureScratch(){
    if(this.tScr&&this.fbScr)return;
    const gl=this.gl;
    this.tScr=this.mk(4);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2048,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    this.fbScr=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbScr);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.tScr,0);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    this.m4ScratchCreates=(this.m4ScratchCreates||0)+1;
  }
  m4DropScratch(){
    const gl=this.gl;
    if(this.fbScr)gl.deleteFramebuffer(this.fbScr);
    if(this.tScr)gl.deleteTexture(this.tScr);
    this.fbScr=this.tScr=null;
    this.m4ScratchDrops=(this.m4ScratchDrops||0)+1;
    performance.mark('w-m4-scratch-drop');
  }
  bakeA(tex, unit, ox, oy, tw, th, r, gm) {
    this.m4EnsureScratch();
    const gl = this.gl, x0 = r ? r[0] : 0, y0 = r ? r[1] : 0, w = r ? r[2] - r[0] : 2048, h = r ? r[3] - r[1] : 2048;
    if (w <= 0 || h <= 0) return 0;
    gl.useProgram(this.prA); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbScr); gl.disable(gl.BLEND);
    gl.viewport(0, 0, 2048, 1024); gl.enable(gl.SCISSOR_TEST);
    // блок 4 — серый файл (слияние) или крошечная таблица: черновик (tScr) к выборке не привязан — без петли кадрового буфера
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.tLut);   // pO: блок 3 в кадре занят высотами — таблицу привязываем явно
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, gm && this.tG ? this.tG : this.tTab);
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(this.uA.uSrc, unit); gl.uniform1i(this.uA.uLut, 3); gl.uniform2f(this.uA.uSz, tw, th); gl.uniform1i(this.uA.uG, 4); gl.uniform2f(this.uA.uGs,2048,2048); gl.uniform1f(this.uA.uGm, gm ? 1 : 0);
    // pN: черновик 2048×1024 — кусок идёт полосами по 1024 строки
    for (let ys = y0; ys < y0 + h; ys += 1024) {
      const hs = Math.min(1024, y0 + h - ys);
      gl.uniform2f(this.uA.uOrg, ox, oy + ys); gl.uniform2f(this.uA.uGo, 0, ys);
      gl.scissor(x0, 0, w, hs); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, ox + x0, oy + ys, x0, 0, w, hs);
    }
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(this.pr);
    this.bakes = (this.bakes || 0) + 1; this.bakePx = (this.bakePx || 0) + w * h;
    return w * h;
  }
  // pN (вес и память): блок — два WebP внутри файла .bin (blocks.json pk: файл → ключ → [смещение RB, длина, смещение G, длина]).
  // Держим только сжатые байты файла; картинки раскодируются по одной (2048², ≈16 МБ) и отпускаются сразу после записи в атлас
  bin(fn) {
    let p = this.bins.get(fn);
    if (!p) { p = fetch(BASE + fn + '.webp').then(r => { if (!r.ok) throw new Error('fields ' + fn); return r.arrayBuffer(); }); if (fn === 'base') p.then(() => { try { performance.mark('w-fb'); } catch { } }, () => { }); this.bins.set(fn, p); p.catch(() => this.bins.delete(fn)); }
    return p;
  }
  pic(blob) {
    if (typeof createImageBitmap === 'function') return createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => this.picImg(blob));
    return this.picImg(blob);
  }
  picImg(blob) {
    return new Promise((res, rej) => { const u = URL.createObjectURL(blob), im = new Image(); im.decoding = 'async'; im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = (e) => { URL.revokeObjectURL(u); rej(e); }; im.src = u; });
  }
  decode(fn, key, bytes, strip=STRIP) {
    const e = this.pk && this.pk[fn] && this.pk[fn][key];
    if (!e) return Promise.reject(new Error('fields pk ' + fn + ' ' + key));
    return (bytes||this.bin(fn)).then(buf => this.bitmaps(() => [{ buf: buf.slice(e[0], e[0] + e[1]), w: 2048, h: 2048 }, { buf: buf.slice(e[2], e[2] + e[3]), w: 2048, h: 2048 }],strip));
  }
  // v240: сжатые байты → полосы ImageBitmap. Раскодирует Worker (js/fields-worker.js): в Safari createImageBitmap(blob) декодирует
  // синхронно в вызвавшем потоке — в главном это был рывок 150–250 мс на блок при каждом щипке. Без Worker (или если он сломался) —
  // прежний путь в главном потоке. make() → [{ buf: ArrayBuffer (передаётся Worker'у, поэтому при откате берётся заново), w, h, type? }];
  // результат — [[полосы…]…]
  m12gRetireWorker(earlyPending=false){
    // A settled idle worker is reusable. A worker with stale work is not:
    // prevent duplicate expensive fallback decodes and old-ID collisions.
    const w=this.wk||this.wkEarly,q=this.wkQ;
    if(!w||(!earlyPending&&!q?.size))return false;
    this.wk=undefined;this.wkEarly=null;
    const err=Error('M12g stale worker generation');err.m12gStale=true;
    for(const p of q?.values()||[])p.rej(err);q?.clear();
    // Leave the identity-guarded message callback to dispose any already queued
    // positive results. A terminated worker cannot populate a new job map.
    try{w.terminate();}catch{}
    this.m12gRetired=(this.m12gRetired||0)+1;
    performance.mark('w-m12g-worker-retired');return true;
  }
  ensureWorker() {
    if (this.wk === undefined) {
      this.wk = null; this.wkQ = new Map(); this.wkId = 0;
      try {
        if (typeof Worker === 'function' && typeof createImageBitmap === 'function') {
          const w = this.wkEarly || new Worker('js/fields-worker.js');this.wkEarly=null;
          if(this.m12gRecovery){
            const jobs=this.wkQ,close=m=>{if(m.id>0||this.wk!==w)for(const part of m.out||[])for(const b of part||[])b?.close?.();};
            w.onmessage=ev=>{const m=ev.data;if(this.wk!==w){close(m);return;}const q=jobs.get(m.id);if(!q){close(m);return;}jobs.delete(m.id);if(m.err)q.rej(Error(m.err));else q.res(m.out);};
            w.onerror=e=>{if(this.wk!==w)return;console.warn('fields worker',e&&e.message);this.wk=null;for(const q of jobs.values())q.rej(Error('worker'));jobs.clear();};
          }else{
            w.onmessage = (ev) => { const m = ev.data, q = this.wkQ.get(m.id); if (!q) return; this.wkQ.delete(m.id); if (m.err) q.rej(new Error(m.err)); else q.res(m.out); };
            w.onerror = (e) => { console.warn('fields worker', e && e.message); this.wk = null; for (const q of this.wkQ.values()) q.rej(new Error('worker')); this.wkQ.clear(); };
          }
          this.wk = w;
        }
      } catch (e) { console.warn('fields worker', e); this.wk = null; }
    }
  }
  bitmaps(make, strip=STRIP) {
    this.ensureWorker();
    const epoch=this.initEpoch,token=this.m12fDetailToken||0;
    const slow = () => Promise.all(make().map(p => this.pic(p.blob instanceof Blob?p.blob:new Blob([p.buf], { type: p.type || 'image/webp' })).then(im => this.strips(im, p.w, p.h,strip))));
    if (!this.wk) return slow();
    const id = ++this.wkId, parts = make();
    return new Promise((res, rej) => {
      this.wkQ.set(id,{res,rej});
      try{this.wk.postMessage({id,strip,parts},parts.length===1&&parts[0].blob instanceof Blob?[]:parts.map(p=>p.buf));}
      catch(e){this.wkQ.delete(id);rej(e);}
    })
      .catch(e => {
        if(this.m12gRecovery&&(e?.m12gStale||this.initEpoch!==epoch||(this.m12fDetailToken||0)!==token||!this.ok||this.lost))throw e;
        console.warn('fields worker →', e && e.message); this.lastErr = 'worker ' + (e && e.message || e); return slow();
      });
  }
  // v238: картинка → полосы по STRIP строк (вырезка из готового ImageBitmap, без повторного декодирования); целиком — если вырезать нельзя
  strips(im, w, h,strip=STRIP) {
    if (typeof createImageBitmap !== 'function' || typeof ImageBitmap === 'undefined' || !(im instanceof ImageBitmap) || h <= strip) return Promise.resolve([im]);
    const ps = []; for (let y = 0; y < h; y += strip) ps.push(createImageBitmap(im, 0, y, w, Math.min(strip, h - y), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
    return Promise.all(ps).then(a => { if (im.close) im.close(); return a; }, () => [im]);
  }
  addJob(j) { this.jobs.push(j); if (this.lastG) this.lastG.dirty = true; if(this.m10Pump)this.m10Schedule(); if(this.m11Pump)this.m11Schedule(); }
  // Exactly the existing still scene and actual current styles; never prepaint
  // an empty/guessed LUT or touch a visible, interactive, or lost context.
  m12iEligible(g,gate){
    return !!(gate&&g&&g._m12FrameGate===gate&&this.ok&&!this.lost&&!this.m12hLost&&
      !document.hidden&&!g.interacting&&!g.mapMode&&!g.ignite&&g.styles instanceof Map&&
      g.canvas?.style.visibility==='hidden'&&document.documentElement.classList.contains('still-wait-surface')&&
      !this.gl?.isContextLost());
  }
  m12iArm(g,gate){
    if(!this.m12iKick||!this.m11Pump||!this.m12iEligible(g,gate))return false;
    if(this.m12iGate!==gate||this.m12iArmEpoch!==this.initEpoch){
      this.m12iGate=gate;this.m12iArmEpoch=this.initEpoch;this.lastG=g;
      performance.mark('w-m12i-arm');
    }
    return this.m12iKickHidden();
  }
  m12iKickHidden(){
    const g=this.lastG,gate=this.m12iGate;
    if(!this.m12iKick||!this.m11Pump||this.m12iArmEpoch!==this.initEpoch||
       this.m12iMetaEpoch!==this.initEpoch||!this.ids||!this.m12iEligible(g,gate))return false;
    const first=!this.lutKey;
    this.setLut(g,g.styles,g.selected,g.plans||0,g.isoOf||(()=>null),null);
    if(first&&this.lutKey)performance.mark('w-m12i-lut');
    if(this.lutKey&&this.jobs.length){this.m11Schedule();performance.mark('w-m12i-queue');}
    return !!this.lutKey;
  }
  m12iDisarm(gate){
    if(gate&&this.m12iGate===gate){this.m12iGate=null;this.m12iArmEpoch=0;}
  }
  // One existing draw, not an extra render. Leave expensive uploads to the
  // next animation frame; don't spend more than half a 60Hz frame pre-draw.
  m12iCanHandoff(g,gate,start,now){
    if(!this.m12iFast||!this.m12iEligible(g,gate)||!this.ready||!this.tHL||!this.iceOn||
      !this.lutKey||this.jobs.length||!this.baseGen.every(x=>x===this.gen)||!gate.canRender())return false;
    const elapsed=now-start;
    if(!(elapsed>=0&&elapsed<=8)){performance.mark('w-m12i-yield');return false;}
    performance.mark('w-m12i-same-frame');return true;
  }
  // Same sizing formula as draw() for the real main canvas. No extra clear,
  // draw, texture or forced GPU synchronization, and no speculative geometry.
  m12jPrepareBuffer(g,gate){
    if(!this.m12jSize||this.initEpoch!==1||this.shown||this.m12jPrepared||
      !this.m12iEligible(g,gate)||!this.isMain(g)||!g.orbitActive||g.k!==1||
      this.c.style.visibility!=='hidden'||!Number.isFinite(g.w)||!Number.isFinite(g.h)||
      g.w<2||g.h<2||!(this.step>0))return false;
    const scale=Math.min(g.orbitActive?2:3,g.dpr||1,3000/Math.max(g.w,g.h))*this.step;
    const w=Math.round(g.w*scale),h=Math.round(g.h*scale),c=this.c;
    if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1)return false;
    const start=performance.now();
    // Assign only changed dimensions; the original first draw will clear
    // exactly as before and remains authoritative if the viewport changed.
    if(c.width!==w)c.width=w;if(c.height!==h)c.height=h;
    this.m12jPrepared={epoch:this.initEpoch,w,h,gate};
    performance.mark('w-m12j-buffer-prepared',{detail:{w,h,ms:performance.now()-start}});
    return true;
  }
  m12jRecordSubmission(g,gate,hw){
    if(!this.m12jVerify||!this.m12iEligible(g,gate)||!this.isMain(g)||
       !this.ready||!this.baseGen.every(x=>x===this.gen)){
      this.m12jSubmission=null;return false;
    }
    this.m12jSubmission={gate,epoch:this.initEpoch,gen:this.gen,
      full:!!(this.tHL&&this.iceOn&&hw>=1&&!window._fnohl)};
    return true;
  }
  m12jFrameSubmitted(g,gate,full){
    const r=this.m12jSubmission;
    return !!(r&&r.gate===gate&&r.epoch===this.initEpoch&&r.gen===this.gen&&
      this.m12iEligible(g,gate)&&this.ready&&this.baseGen.every(x=>x===this.gen)&&
      (!full||r.full));
  }
  m12jDisarm(gate){
    if(!gate)return;
    if(this.m12jPrepared?.gate===gate)this.m12jPrepared=null;
    if(this.m12jSubmission?.gate===gate)this.m12jSubmission=null;
    if(this.m12jRenderGate===gate)this.m12jRenderGate=null;
    if(this.m12jProfileGate===gate)this.m12jProfileGate=null;
  }
  m11Schedule(){
    // Same hidden-only conditions as app's original hidden upload loop.
    // globe.moving includes introRunning, so it is intentionally NOT the gate.
    const eligible=()=>this.ok&&!document.hidden&&this.lastG&&this.ids&&this.lutKey&&
       !this.lastG.interacting&&!this.lastG.mapMode&&
       document.documentElement.classList.contains('still-wait-surface')&&
       this.lastG.canvas.style.visibility==='hidden'&&
       ['boot','boot-cpu','hl-direct'].includes(this.jobs[0]?.type);
    if(this.m11Task||!eligible())return;
    const epoch=this.initEpoch;
    if(this.m12fQueue){
      const task={controller:new AbortController()},id=(this.m12fTaskN||0)+1;
      this.m12fTaskN=id;this.m11Task=task;performance.mark('w-m12f-queue-enqueued-'+id);
      scheduler.postTask(()=>{
        if(this.m11Task!==task)return;
        this.m11Task=0;
        if(this.initEpoch!==epoch||!eligible())return;
        performance.mark('w-m12f-queue-run-'+id);performance.mark('w-m11-boot-task');this.pump(null,true);
      },{priority:'user-visible',signal:task.controller.signal}).catch(e=>{
        if(this.m11Task!==task)return;
        this.m11Task=0;this.m12fQueue=false;if(this.initEpoch===epoch&&eligible())this.m11Schedule();
      });
      return;
    }
    this.m11Task=setTimeout(()=>{
      this.m11Task=0;if(this.initEpoch!==epoch||!eligible())return;
      performance.mark('w-m11-boot-task');this.pump(null,true);
    },0);
  }
  m10Schedule(){
    // Only during existing splash, never during a gesture or after handoff.
    // Yield to the browser between individual uploads; normal renderer remains fallback.
    const eligible=()=>this.ok&&!document.hidden&&this.lastG&&this.lutKey&&
      !this.lastG.moving&&!this.lastG.interacting&&document.querySelector('#splash')&&
      ['boot','boot-cpu','hl-direct'].includes(this.jobs[0]?.type);
    if(this.m10Task||!eligible())return;
    const epoch=this.initEpoch;
    this.m10Task=setTimeout(()=>{
      this.m10Task=0;if(this.initEpoch!==epoch||!eligible())return;
      performance.mark('w-m10-boot-task');this.pump(this.lastG,true);
    },0);
  }
  // v238: ступень разрешения буфера шара — одна на сеанс (app.js: первый замер кадров); меняет только размер буфера, не картинку
  setStep(v) { if (this.step === v) return; this.step = v; try { sessionStorage.setItem('world-gstep', String(v)); } catch { } if (this.lastG) this.lastG.dirty = true; }
  // v238: очередь записи в GPU — по полосе за шаг; в жесте ≤ ~2,5 мс процессорного времени на кадр (минимум одна полоса), в покое больше
  pump(g,single=false) {
    if (!this.jobs.length) return;
    // v298 (Роман 18.12: «бесит контурный шар»): пока основа не готова (запуск, заставка ждёт поля и стоит), шаг — до 30 мс и 32 полос:
    // основа ложится за 1–2 кадра, а не за 4–8
    const boot = !this.ready && !(g && (g.moving || g.interacting)), t0 = performance.now(), lim = g && (g.moving || g.interacting) ? 2.5 : boot ? 30 : 8, nMax = single ? 1 : boot ? 32 : 8; let n = 0;
    while (this.jobs.length && n < nMax && (n === 0 || performance.now() - t0 < lim)) {
      const j = this.jobs[0], bootType=j.type==='boot'||j.type==='boot-cpu'||j.type==='hl-direct';
      const q=bootType?(this.m3JobN=(this.m3JobN||0)+1):0;
      if(q)performance.mark('w-m3-job-start-'+q+'-'+j.type);
      if(j.tex===this.tBase&&(j.type==='boot'||j.type==='boot-cpu'||j.type==='merge')){
        if(j.m4Gen==null)j.m4Gen=this.lutKey?this.gen:0;
        else if(j.m4Gen!==this.gen||!this.lutKey)j.m4Mixed=true;
      }
      this.strip(j);
      if(q)performance.mark('w-m3-job-end-'+q+'-'+j.type);
      n++;
      if (j.i >= j.parts.length) { this.jobs.shift(); if (j.done) j.done(j); }
    }
    this.pumped = n; this.pumpN = (this.pumpN || 0) + n; this.pumpMs = performance.now() - t0;
    if (this.jobs.length && g) g.dirty = g._fAgain = true;
    if(this.m10Pump)this.m10Schedule();if(this.m11Pump)this.m11Schedule();
  }
  strip(j) {
    const gl = this.gl, p = j.parts[j.i], h = p.height || STRIP, y = j.y;
    if(j.type==='hl-direct'){
      this.tHLLoading=this.mk(3,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,p);
      try{performance.mark('w-hl-uploaded');}catch{}
    }else if(j.type==='boot-cpu'){
      // Current LUT, same generation bookkeeping as the original GPU merge.
      // No user state leaves the main document and no retained decoded asset.
      const bytes=new Uint8Array(p.rgba),L=this.lut;
      for(let i=0;i<bytes.length;i+=4)bytes[i+3]=L[bytes[i]*4];
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.tBase);
      gl.texSubImage2D(gl.TEXTURE_2D,0,j.ox,y,2048,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      p.rgba=null;this.m10CPUUploads=(this.m10CPUUploads||0)+1;
    }else if(j.type==='boot'){
      // Lazy scratch is only needed if the candidate is unavailable or fails.
      if(!this.tScr)this.m4EnsureScratch();
      if(!this.tBootG){this.tBootG=this.mk(5);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,2048,BOOT_STRIP,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,null);}
      // Both source strips are written at the origin of the reusable scratch textures.
      // gl_FragCoord in the destination is translated back to that origin.
      gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,this.tScr);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,p);
      const q=j.gi[j.i];gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,this.tBootG);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,q);q.close?.();
      gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,this.tLut);
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbBase);gl.useProgram(this.prA);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);
      gl.viewport(j.ox,y,2048,h);
      const u=this.uA;gl.uniform1i(u.uSrc,4);gl.uniform1i(u.uG,5);gl.uniform1i(u.uLut,3);
      gl.uniform2f(u.uSz,2048,1024);gl.uniform2f(u.uGs,2048,BOOT_STRIP);
      gl.uniform2f(u.uOrg,-j.ox,-y);gl.uniform2f(u.uGo,-j.ox,-y);gl.uniform1f(u.uGm,1);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(this.pr);
      this.bootStrips=(this.bootStrips||0)+1;
    } else if (j.type === 'merge') {
      gl.activeTexture(gl.TEXTURE0 + j.unit); gl.bindTexture(gl.TEXTURE_2D, j.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, j.ox, j.oy + y, gl.RGBA, gl.UNSIGNED_BYTE, p);
      if (!this.tG) { this.tG = this.mk(4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 2048, 2048, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, null); } else { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tG); }
      const q = j.gi[j.i]; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.LUMINANCE, gl.UNSIGNED_BYTE, q); if (q.close) q.close();
      this.gUse = performance.now();
      this.bakeA(j.tex, j.unit, j.ox, j.oy, j.tw, j.th, [0, y, 2048, y + h], true);
    } else if (j.type === 'hl') {
      if (!this.tHs) { this.tHs = this.mk(4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, HLW, HLH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); } else { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tHs); }   // v246: RGBA — в B огни городов (черновик живёт до запекания)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, p);
    } else if (j.type === 'ice') {   // рельеф 4: маска льда — серый черновик 2048×1024 (2 МБ, живёт до запекания высот), билинейно
      if (!this.tIs) { this.tIs = this.mk(4, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 2048, 1024, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, null); } else { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tIs); }
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.LUMINANCE, gl.UNSIGNED_BYTE, p);
    } else if (j.type === 'pk') {
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, j.tex);
      if (j.i === 0) gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1024, 2048, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, null);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.LUMINANCE, gl.UNSIGNED_BYTE, p);
    }
    if (p.close) p.close(); j.y += h; j.i++;
  }
  // RB → в кусок текстуры, серый G → черновик LUMINANCE 2048² (4 МБ, удаляется через 2 с простоя), затем один проход: G + маска «своё»
  // v238: rb, gi — массивы полос (strips); запись идёт через очередь (pump), done — когда кусок записан целиком
  merge(tex, unit, ox, oy, tw, th, rb, gi, done,type='merge') {
    this.merges = (this.merges || 0) + 1;
    this.addJob({ type, tex, unit, ox, oy, tw, th, parts: rb, gi, i: 0, y: 0, done });
  }
  // pM: рамки изменений после поколения g0, пересечённые с куском (u0, v0 — угол куска, du, dv — его размер в долях карты),
  // в текселях куска 2048²; null — кусок целиком; [] — кусок не задет
  dirtyRects(g0, u0, v0, du, dv) {
    if (!g0 || !this.dlog.length || this.dlog[0].gen > g0 + 1) return null;
    const out = [];
    for (const e of this.dlog) {
      if (e.gen <= g0) continue;
      if (!e.rects) return null;
      for (const b of e.rects) {
        const x0 = Math.max(0, Math.floor((b[0] - u0) / du * 2048) - 3), x1 = Math.min(2048, Math.ceil((b[2] - u0) / du * 2048) + 3);
        const y0 = Math.max(0, Math.floor((b[1] - v0) / dv * 2048) - 3), y1 = Math.min(2048, Math.ceil((b[3] - v0) / dv * 2048) + 3);
        if (x1 > x0 && y1 > y0) out.push([x0, y0, x1, y1]);
      }
    }
    // пересекающиеся рамки — одной (меньше проходов)
    for (let i = 0; i < out.length; i++) for (let j = out.length - 1; j > i; j--) {
      const a = out[i], b = out[j];
      if (!(b[0] > a[2] || b[2] < a[0] || b[1] > a[3] || b[3] < a[1])) { out[i] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; out.splice(j, 1); j = out.length; }
    }
    return out;
  }
  // pM: допечь кусок до текущего поколения рамками; бюджет — текселей за кадр (возвращает потраченное)
  catchUp(o, tex, unit, ox, oy, tw, th, u0, v0, du, dv) {
    const rs = o.gen ? this.dirtyRects(o.gen, u0, v0, du, dv) : null;
    let n = 0;
    if (!rs) n += this.bakeA(tex, unit, ox, oy, tw, th);
    else for (const r of rs) n += this.bakeA(tex, unit, ox, oy, tw, th, r);
    o.gen = this.gen; o.baked = true;
    return n;
  }
  bakeOB(r) {
    this.m4EnsureScratch();
    // pM: r — рамка в текселях поля 2048×1024 (выход); проход по x пишет рамку шире на 6 по y (его читает проход по y)
    const gl = this.gl;
    if(!this.prB){
      this.prB=this._prog(FS_B);this.uB=Object.fromEntries(['uSrc','uOut','uDir','uFirst','uScale'].map(n=>[n,gl.getUniformLocation(this.prB,n)]));
    }
    if(!this.fbOB){
      gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,this.tOB);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2048,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      this.fbOB=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbOB);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.tOB,0);
    }
    gl.useProgram(this.prB); gl.disable(gl.BLEND);
    if (r) { gl.enable(gl.SCISSOR_TEST); gl.scissor(r[0], Math.max(0, r[1] - 6), r[2] - r[0], Math.min(1024, r[3] + 6) - Math.max(0, r[1] - 6)); } else gl.disable(gl.SCISSOR_TEST);
    // по x: основа → черновик (нижние 2048×1024), по y: черновик → поле
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbScr); gl.viewport(0, 0, 2048, 1024);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tBase);
    gl.uniform1i(this.uB.uSrc, 0); gl.uniform2f(this.uB.uOut, 2048, 1024); gl.uniform2f(this.uB.uDir, 1, 0); gl.uniform1f(this.uB.uFirst, 1); gl.uniform2f(this.uB.uScale, 1, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbOB); gl.viewport(0, 0, 2048, 1024);
    if (r) gl.scissor(r[0], r[1], r[2] - r[0], r[3] - r[1]);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tScr);
    gl.uniform1i(this.uB.uSrc, 4); gl.uniform2f(this.uB.uDir, 0, 1); gl.uniform1f(this.uB.uFirst, 0); gl.uniform2f(this.uB.uScale, 1, 0.5);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(this.pr);
  }
  // блоки 60°, нужные кадру: по сетке точек экрана; грузим ближние к середине первыми (не больше двух сразу), 4 слота в атласе
  // pO: место с подробным рельефом под точкой (для предела зума) и место для кадра (центр экрана ближе 2,5° к вершине)
  peakAt(lon, lat, pad) { for (const p of this.peaks || []) { let d = lon - p.lon; d -= 360 * Math.round(d / 360); if (Math.abs(d) < p.half * (pad || 1) && Math.abs(lat - p.lat) < p.half * (pad || 1)) return p; } return null; }
  // Generation-scoped detail jobs: no previously decoded tile may repopulate
  // a lost/recreated GPU or hold an old slot/counter hostage after restoration.
  m12fInvalidateDetail(){
    this.m12iDisarm(this.m12iGate);
    this.m12jSubmission=null;this.m12jPrepared=null;
    this.m12fDetailToken=(this.m12fDetailToken||0)+1;
    for(const j of this.jobs){for(const p of j.parts?.slice(j.i)||[])p?.close?.();for(const p of j.gi?.slice(j.i)||[])p?.close?.();}
    this.jobs=[];
    for(const map of [this.blocks,this.blocks2]){
      for(const b of map.values())for(const list of b.img||[])for(const p of list)p?.close?.();
      map.clear();
    }
    this.slots=[null,null,null,null];this.slots2=[null,null,null,null];
    this.loading=0;this.loading2=0;this.pkP=null;
    for(const k of ['_l1T','_l2T','m10Task','m11Task']){
      if(this[k]?.controller)this[k].controller.abort();else clearTimeout(this[k]);this[k]=null;
    }
    // Keep unresolved promises alive if context loss occurs during first boot.
    if(this.m12fReadySettled){this.readyP=new Promise(r=>{this._readyRes=r});this.m12fReadySettled=false;}
    if(this.lastG)this.lastG.dirty=true;
  }
  m12fDecode(map,b,level,fn,key,place){
    const token=this.m12fDetailToken||0,epoch=this.initEpoch,counter=level===1?'loading':'loading2';
    const same=()=>token===(this.m12fDetailToken||0)&&epoch===this.initEpoch;
    const live=()=>same()&&this.ok&&!this.lost&&this.ready&&map.get(key)===b;
    const close=ims=>{for(const list of ims||[])for(const p of list||[])p?.close?.()};
    const retire=()=>{if(same())this[counter]=Math.max(0,this[counter]-1);b.loading=false;};
    const fail=e=>{retire();if(!live())return;b.bad=true;this.lastErr='l'+level+' '+(e&&e.message||e);console.warn('fields l'+level,e);};
    this.decode(fn,key).then(ims=>{
      retire();
      if(!live()){close(ims);this.m12fDiscarded=(this.m12fDiscarded||0)+1;if(same()&&map.get(key)===b)map.delete(key);if(this.lastG)this.lastG.dirty=true;return;}
      b.img=ims;
      try{place(b);}catch(e){if(b.img===ims){close(ims);b.img=null;}b.bad=true;this.lastErr='l'+level+' placement '+(e&&e.message||e);console.warn('fields placement',e);}
    },fail);
  }
  streamPeak(g) {
    if (g.k < 8 || !this.peaks.length) return;
    const c = g.invert(g.cx, g.cy); if (!c) return;
    const p = this.peakAt(c[0], c[1], 4); if (!p || (this.pkP && (this.pkP.id === p.id || this.pkP.loading))) return;
    const pk = { id: p.id, p, loading: true, t0: 0 }; this.pkP = pk;
    const token=this.m12fDetailToken||0,epoch=this.initEpoch,peakLive=()=>!this.m12fRecovery||token===(this.m12fDetailToken||0)&&epoch===this.initEpoch&&this.ready&&this.ok&&!this.lost&&this.pkP===pk;
    // v238: полосами через очередь; мипмапы — одним вызовом в конце (≈2 МБ), не в кадре с загрузкой полос
    fetch('img/pk/' + p.id + '.webp').then(r => { if (!r.ok) throw new Error('pk'); return r.arrayBuffer(); }).then(buf => {if(!peakLive())throw Error('stale peak');return this.bitmaps(() => [{ buf: buf.slice(0), w: 1024, h: 2048 }]);}).then(([parts]) => {   // v240: раскодирование — в Worker
      if(!peakLive()){for(const p of parts||[])p?.close?.();this.m12fDiscarded=(this.m12fDiscarded||0)+1;return;}
      const gl = this.gl; if (!this.tPK) this.tPK = gl.createTexture();
      this.addJob({ type: 'pk', tex: this.tPK, parts, i: 0, y: 0, done: () => {
        gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tPK); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        pk.loading = false; pk.t0 = performance.now(); g.dirty = true;
      } });
    }).catch(e => { if(peakLive()){console.warn('fields pk', e); if (this.pkP === pk) this.pkP = null;} });
  }
  stream(g) {
    this.lastG = g; this.streamPeak(g);
    const prewarm2=!this.at2&&g.k>=6&&!g.moving&&!g.interacting&&this.have2&&this.have2.size;
    const selective2=m8Ocean()&&prewarm2;
    if(prewarm2&&!selective2)this.alloc(2);   // v241
    // v29x (план глобуса п. 7): атлас L2 (4096², 64 МБ GPU) — после 60 с на k < 4 (шар, общий вид карты) освобождается; при приближении
    // заводится снова (строка выше: с k 6 в спокойном кадре), блоки L2 раскодируются из сжатых байтов в памяти (this.bins) — без сети.
    // L2 виден только с k 16 (uDw2), поэтому на k < 4 освобождение на экране не видно. window._fl2idle — задержка для автотеста (мс)
    if (this.at2 && g.k < 4) { if (!this._l2T) this._l2T = setTimeout(() => this.dropL2(), window._fl2idle || 60000); }
    else if (this._l2T) { clearTimeout(this._l2T); this._l2T = null; }
    if((this.at1||this.fbOB)&&g.k<1.3){if(!this._l1T)this._l1T=setTimeout(()=>this.dropL1(),window._fl1idle||60000);}
    else if(this._l1T){clearTimeout(this._l1T);this._l1T=null;}
    if (!this.have || g.k < 1.3) return;
    const want = new Map(), want2 = new Map(), pre = new Map(), pre2 = new Map(), L2 = g.k >= 8 && this.have2 && this.have2.size;   // уровень 2 грузится заранее (с k 8), виден с k 16
    // v238: направление движения — куда уходит картинка (точка центра прошлого кадра на экране сейчас); блоки впереди — первыми
    let ld = null; const pc = this.prevC;
    if (pc) { const q = g.project(pc[0], pc[1]); if (q && q.visible) { const vx = q.x - g.w / 2, vy = q.y - g.h * 0.45, L = Math.hypot(vx, vy); if (L > 2) ld = [-vx / L, -vy / L]; } }
    const cc = g.invert(g.w / 2, g.h * 0.45); this.prevC = cc;
    const look = (x, y, isPre) => {
      const ll = g.invert(x, y); if (!ll) return;
      let d = Math.hypot(x - g.w / 2, y - g.h * 0.45);
      if (isPre && ld) { const dx = x - g.w / 2, dy = y - g.h * 0.45, L = Math.hypot(dx, dy) || 1; d *= 1 - 0.6 * (dx * ld[0] + dy * ld[1]) / L; }
      const bx = Math.min(5, Math.floor((ll[0] + 180) / 60)), by = Math.min(2, Math.floor((90 - ll[1]) / 60)), key = bx + '_' + by, W = isPre ? pre : want;
      if (this.have.has(key) && (!W.has(key) || W.get(key) > d)) W.set(key, d);
      if (L2 || selective2) { const k2 = Math.min(17, Math.floor((ll[0] + 180) / 20)) + '_' + Math.min(8, Math.floor((90 - ll[1]) / 20)), W2 = isPre ? pre2 : want2; if (this.have2.has(k2) && (!W2.has(k2) || W2.get(k2) > d)) W2.set(k2, d); }
    };
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 8; j++) look(g.w * i / 6, g.h * j / 8, false);
    // v238: предзагрузка — кольцо точек за краем экрана (35 % ширины/высоты): соседние блоки готовы до того, как палец их привезёт
    const mw = g.w * 0.35, mh = g.h * 0.35;
    for (let j = -1; j <= 9; j++) { look(-mw, g.h * j / 8, true); look(g.w + mw, g.h * j / 8, true); }
    for (let i = 0; i <= 6; i++) { look(g.w * i / 6, -mh, true); look(g.w * i / 6, g.h + mh, true); }
    // Reuse the exact current viewport and 35% prefetch-ring samples.
    // Allocate before queuing eligible blocks, as in the original path.
    if(selective2&&(want2.size||pre2.size))this.alloc(2);
    // Keep original bandwidth/decode threshold (L2 starts at k8).
    if(!L2){want2.clear();pre2.clear();}
    for (const k of want.keys()) pre.delete(k); for (const k of want2.keys()) pre2.delete(k);
    const now = performance.now();
    for (const [key] of want) { const b = this.blocks.get(key); if (b) b.seen = now; }
    const order = [...want.entries()].sort((a, b) => a[1] - b[1]).map(e => e[0]);
    // pN: новый блок грузим, только если для него есть слот (свободный или с ненужным кадру блоком) — раскодированные картинки не копятся
    const room = (slots, m, w, busy) => slots.filter(k => k == null || !m.get(k) || (!w.has(k) && !m.get(k).busy)).length - busy;
    // v238: слоты для предзагрузки — свободные или с блоком, не виденным 10 с (не вытесняем только что ушедшие с экрана)
    const roomPre = (slots, m, w, busy) => slots.filter(k => k == null || !m.get(k) || (!w.has(k) && !m.get(k).busy && now - m.get(k).seen > 10000)).length - busy;
    let pending = 0;
    for (const key of order) {
      if (this.loading >= 2) break;
      let b = this.blocks.get(key);
      if (b && (b.slot != null || b.loading)) { if (b.loading) pending++; continue; }
      if (b && b.img && b.slot == null) { this.place(b, want, g); continue; }
      if (room(this.slots, this.blocks, want, this.loading) <= 0) break;
      b = { key, loading: true, seen: now, slot: null, t0: 0 }; this.blocks.set(key, b); this.loading++; pending++;
      if(this.m12fRecovery)this.m12fDecode(this.blocks,b,1,'t_' + key,key,b=>{this.place(b, want, g); g.dirty = true;});
      else this.decode('t_' + key, key).then(ims => { this.loading--; b.loading = false; b.img = ims; this.place(b, want, g); g.dirty = true; })
        .catch(e => { this.loading--; b.loading = false; b.bad = true; this.lastErr = 'l1 ' + (e && e.message || e); console.warn('fields l1', e); });
    }
    // v238: предзагрузка соседей — когда видимые блоки на месте, по одному, только в свободный слот
    const stuck = (m) => { for (const b of m.values()) if (b.pre && b.img && b.slot == null) return true; return false; };
    if (!pending && this.loading < 1 && !stuck(this.blocks)) for (const key of [...pre.entries()].sort((a, b) => a[1] - b[1]).map(e => e[0])) {
      let b = this.blocks.get(key);
      if (b && (b.slot != null || b.loading || b.bad)) continue;
      if (b && b.img) { b.pre = true; this.place(b, want, g); break; }
      if (roomPre(this.slots, this.blocks, want, this.loading) <= 0) break;
      b = { key, loading: true, seen: now - 9000, slot: null, t0: 0, pre: true }; this.blocks.set(key, b); this.loading++;
      if(this.m12fRecovery)this.m12fDecode(this.blocks,b,1,'t_' + key,key,b=>{if (this.lastG) { this.place(b, want, this.lastG); this.lastG.dirty = true; }});
      else this.decode('t_' + key, key).then(ims => { this.loading--; b.loading = false; b.img = ims; if (this.lastG) { this.place(b, want, this.lastG); this.lastG.dirty = true; } })
        .catch(e => { this.loading--; b.loading = false; b.bad = true; this.lastErr = 'l1 ' + (e && e.message || e); console.warn('fields l1', e); });
      break;
    }
    // уровень 2: файл .bin — до 5 блоков, каждый раскодируется отдельно (2048²) прямо в свой слот
    for (const [key] of want2) { const b = this.blocks2.get(key); if (b) b.seen = now; }
    let pending2 = 0;
    for (const key of [...want2.entries()].sort((a, b) => a[1] - b[1]).map(e => e[0])) {
      let b = this.blocks2.get(key);
      if (b && (b.slot != null || b.loading)) { if (b.loading) pending2++; continue; }
      if (b && b.img) { this.place2(b, want2, g); continue; }
      if (this.loading2 >= 1 || room(this.slots2, this.blocks2, want2, this.loading2) <= 0) break;
      const [fn] = this.have2.get(key);
      b = { key, loading: true, seen: now, slot: null, t0: 0 }; this.blocks2.set(key, b); this.loading2++; pending2++;
      if(this.m12fRecovery)this.m12fDecode(this.blocks2,b,2,fn,key,b=>{this.place2(b, want2, g); g.dirty = true;});
      else this.decode(fn, key).then(ims => { this.loading2--; b.loading = false; b.img = ims; this.place2(b, want2, g); g.dirty = true; })
        .catch(e => { this.loading2--; b.loading = false; b.bad = true; this.lastErr = 'l2 ' + (e && e.message || e); console.warn('fields l2', e); });
    }
    if (!pending2 && this.loading2 < 1 && g.k >= 12 && !stuck(this.blocks2)) for (const key of [...pre2.entries()].sort((a, b) => a[1] - b[1]).map(e => e[0])) {
      let b = this.blocks2.get(key);
      if (b && (b.slot != null || b.loading || b.bad)) continue;
      if (b && b.img) { b.pre = true; this.place2(b, want2, g); break; }
      if (roomPre(this.slots2, this.blocks2, want2, this.loading2) <= 0) break;
      const [fn] = this.have2.get(key);
      b = { key, loading: true, seen: now - 9000, slot: null, t0: 0, pre: true }; this.blocks2.set(key, b); this.loading2++;
      if(this.m12fRecovery)this.m12fDecode(this.blocks2,b,2,fn,key,b=>{if (this.lastG) { this.place2(b, want2, this.lastG); this.lastG.dirty = true; }});
      else this.decode(fn, key).then(ims => { this.loading2--; b.loading = false; b.img = ims; if (this.lastG) { this.place2(b, want2, this.lastG); this.lastG.dirty = true; } })
        .catch(e => { this.loading2--; b.loading = false; b.bad = true; this.lastErr = 'l2 ' + (e && e.message || e); console.warn('fields l2', e); });
      break;
    }
  }
  // v241: атласы 4096² заводятся вне жеста: уровень 1 — через 1,5 с после готовности, уровень 2 — с k 6 в спокойном кадре (виден с k 16)
  alloc(level) {
    const gl = this.gl; if (!this.ok) return;
    if (level === 1 && !this.at1) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tAt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4096, 4096, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); this.at1 = true; }
    if (level === 2 && !this.at2) { gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.tAt2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4096, 4096, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); this.at2 = true; }
  }
  // v29x (план глобуса п. 7): освободить атлас L2. Только в покое уровня 2: нет загрузки, записи полосами (busy) и заданий в очереди;
  // иначе — повтор через 5 с. Блоки L2 забываются (как при restore), таблица L2 пустеет со следующего кадра
  dropL1() {
    this._l1T=null;
    const g=this.lastG,gl=this.gl;
    if(!this.ok||this.lost||(!this.at1&&!this.fbOB)||!g||g.k>=1.3)return;
    if(this.loading||this.jobs.length||[...this.blocks.values()].some(b=>b.busy||b.loading)){this._l1T=setTimeout(()=>this.dropL1(),5000);return;}
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,this.tAt);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    for(const b of this.blocks.values())for(const part of b.img||[])for(const p of part)p.close?.();
    this.at1=false;this.blocks.clear();this.slots=[null,null,null,null];
    if(this.fbOB){gl.deleteFramebuffer(this.fbOB);this.fbOB=null;gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,this.tOB);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));this.obGen=0;}
    if(this.tG){gl.deleteTexture(this.tG);this.tG=null;}
    this.l1Drops=(this.l1Drops||0)+1;g.dirty=true;
  }
  dropL2() {
    this._l2T = null;
    const g = this.lastG, gl = this.gl;
    if (!this.ok || this.lost || !this.at2 || !gl || !g || g.k >= 4) return;
    let busy = this.loading2 > 0 || this.jobs.length > 0;
    for (const b of this.blocks2.values()) if (b.busy || b.loading) busy = true;
    if (busy) { this._l2T = setTimeout(() => this.dropL2(), 5000); return; }
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.tAt2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.at2 = false; this.blocks2.clear(); this.slots2 = [null, null, null, null]; this.l2Drops = (this.l2Drops || 0) + 1;
    g.dirty = true;
  }
  place(b, want, g) {
    let s = this.slots.indexOf(null);
    if (s < 0) {
      let best = -1, bt = Infinity;
      this.slots.forEach((k, i) => { const o = this.blocks.get(k); if (o && !want.has(k) && !o.busy && o.seen < bt && !(b.pre && performance.now() - o.seen < 10000)) { bt = o.seen; best = i; } });
      if (best < 0) return;
      const old = this.blocks.get(this.slots[best]); old.slot = null; s = best;
    }
    this.alloc(1);
    const img = b.img, g0 = this.gen; b.img = null; this.slots[s] = b.key; b.slot = s; b.busy = true; b.baked = false;
    this.merge(this.tAt, 1, (s % 2) * 2048, Math.floor(s / 2) * 2048, 4096, 4096, img[0], img[1], () => { b.busy = false; b.t0 = performance.now(); b.gen = g0; b.baked = true; g.dirty = true; });
  }
  place2(b, want, g) {
    let s = this.slots2.indexOf(null);
    if (s < 0) {
      let best = -1, bt = Infinity;
      this.slots2.forEach((k, i) => { const o = this.blocks2.get(k); if (o && !want.has(k) && !o.busy && o.seen < bt && !(b.pre && performance.now() - o.seen < 10000)) { bt = o.seen; best = i; } });
      if (best < 0) return;
      const old = this.blocks2.get(this.slots2[best]); old.slot = null; s = best;
    }
    this.alloc(2);
    const img = b.img, g0 = this.gen; b.img = null; this.slots2[s] = b.key; b.slot = s; b.busy = true; b.baked = false;
    this.merge(this.tAt2, 5, (s % 2) * 2048, Math.floor(s / 2) * 2048, 4096, 4096, img[0], img[1], () => { b.busy = false; b.t0 = performance.now(); b.gen = g0; b.baked = true; g.dirty = true; });
  }
  // уровень 2 есть под точкой (для честного предела зума)
  hasL2(lon, lat) { return !!(this.have2 && this.have2.has(Math.min(17, Math.floor((lon + 180) / 20)) + '_' + Math.min(8, Math.floor((90 - lat) / 20)))); }
  isMain(g) { return this.dom && g.canvas && g.canvas.id === 'globe'; }
  clearDom() {
    if (!this.dom || !this.shown) return;
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.shown = false;
  }
  // v334: вид поверхности — 'w' (наш «World»), 'b' («Синий»), 'g' («Чёрный»). Программа SK собирается один раз (≈ как при запуске),
  // при ошибке сборки остаётся «World». После потери контекста init сбрасывает prSK — пересоберётся при следующем кадре
  skin(k) {   // v345: одна программа на все виды — меняются только uOcean / uGlow. v348: «Тёмного» нет — всё, кроме 'b', это «Чёрный»
    if (k !== 'b') k = 'g';
    this.skinNow = k;
  }
  m12fSetVector(l,v){this.m12fSetUniform(l,3,v[0],v[1],v[2]);}
  m12fSetUniform(l,n,a,b,c,d){
    if(l==null)return;
    const p=this.m12fUniformCache.get(l),eq=Object.is;
    if(p&&p.n===n&&eq(p.a,a)&&(n<2||eq(p.b,b))&&(n<3||eq(p.c,c))&&(n<4||eq(p.d,d))){this.m12fUniformSkipped++;return;}
    const gl=this.gl;
    if(n===1)gl.uniform1f(l,a);else if(n===2)gl.uniform2f(l,a,b);else if(n===3)gl.uniform3f(l,a,b,c);else gl.uniform4f(l,a,b,c,d);
    if(p){p.n=n;p.a=a;p.b=b;p.c=c;p.d=d;}else this.m12fUniformCache.set(l,{n,a,b,c,d});
    this.m12fUniformSent++;
  }
  draw(ctx, g) {
    if (!this.ok) return false;
    if (window.__bskip && window.__bskip.has('gl')) return true;   // v243: опыт ?skip=gl — шейдер не рисуется (холст хранит последний кадр)
    this.lastG = g; this.pumped = 0; this.pump(g);   // v238: полосы записи — до кадра, в бюджете
    if (!this.ready) { this.wait.add(g); return false; }
    const jGate=this.m12jProfile&&g._m12FrameGate;
    const jProf=!!(jGate&&this.m12jProfileGate!==jGate&&g.canvas.style.visibility==='hidden');
    if(jProf){this.m12jProfileGate=jGate;performance.mark('w-m12j-field-start');}
    this.stream(g);
    const RE = g.edgeR != null ? g.edgeR : g.R;   // Б3-2: при развороте край карты R·E (globe.curvFrame)
    const MR = g.mapMode ? g.mapRect() : null;   // v28x: плоская карта мира — рамка её прямоугольника
    const x0 = Math.max(0, Math.floor(MR ? MR[0] : g.cx - RE)), y0 = Math.max(0, Math.floor(MR ? MR[1] : g.cy - RE));
    const x1 = Math.min(g.w, Math.ceil(MR ? MR[2] : g.cx + RE)), y1 = Math.min(g.h, Math.ceil(MR ? MR[3] : g.cy + RE));
    const main = this.isMain(g);
    if (x1 - x0 < 2 || y1 - y0 < 2) { if (main) this.clearDom(); return true; }
    const gl = this.gl, c = this.c, s = Math.min(main && g.orbitActive ? 2 : 3, g.dpr || 1, 3000 / Math.max(g.w, g.h)) * this.step;   // v238: × ступень сеанса; v303: до ×3 (iPhone @3 — родная плотность экрана, раньше ×2 растягивалось → «мыло»)
    const uDw = Math.max(0, Math.min(1, (g.k - 1.42) / 1.12)), uDw2 = Math.max(0, Math.min(1, (g.k - 16) / 4)), uBv = Math.max(0, Math.min(1, 3 - g.k));
    const uBe = Math.max(0, Math.min(1, (g.k - 1.7) / 0.3));   // pM (ревью pL: скорость шара): фаски на шаре k < 1,7 нет, к k 2 проявляется
    // маска «своё»: куски, нужные кадру, допекаются рамками изменившихся стран. pM: бюджет текселей на кадр — устаревший кусок
    // показывается со старой маской (1–2 кадра), а не прячется; новый блок до первой записи не показывается (как в pL)
    let bud = 1.2e6; const spend = (n) => { bud -= n; };
    if (uDw < 0.999 || (uBv > 0 && uBe > 0)) for (let i = 0; i < 2; i++) if (this.baseGen[i] !== this.gen && bud > 0) { const o = { gen: this.baseGen[i] }; spend(this.catchUp(o, this.tBase, 0, i * 2048, 0, 4096, 2048, i * 0.5, 0, 0.5, 1)); this.baseGen[i] = o.gen; }
    if (uBv > 0 && uBe > 0 && this.obGen !== this.gen && this.baseGen[0] === this.gen && this.baseGen[1] === this.gen && bud > 0) {
      const rs = this.obGen ? this.dirtyRects(this.obGen, 0, 0, 1, 1) : null;   // рамки в долях карты → поле 2048×1024
      if (!rs) this.bakeOB(); else for (const r of rs) { const q = [Math.max(0, r[0] - 8), Math.max(0, (r[1] >> 1) - 8), Math.min(2048, r[2] + 8), Math.min(1024, (r[3] >> 1) + 8)]; if (q[0] < 12 || q[2] > 2036) { q[0] = 0; q[2] = 2048; } this.bakeOB(q); }
      this.obGen = this.gen; spend(4e5);
    }
    const now = performance.now(), T = this.tab; T.fill(0); let fading = false, behind = false;
    const ord = (m) => [...m.entries()].filter(([, b]) => b.slot != null).sort((a, b) => (b[1].seen || 0) - (a[1].seen || 0));
    for (const [k, b] of ord(this.blocks)) {
      if (b.busy) continue;   // v238: кусок ещё пишется полосами — не показываем и не допекаем
      const [bx, by] = k.split('_').map(Number);
      if (uDw > 0 && b.gen !== this.gen) { if (bud > 0 || !b.baked) spend(this.catchUp(b, this.tAt, 1, (b.slot % 2) * 2048, Math.floor(b.slot / 2) * 2048, 4096, 4096, bx / 6, by / 3, 1 / 6, 1 / 3)); else behind = true; }
      if (!b.baked) continue;
      const p = Math.min(1, (now - b.t0) / 280), e = p * p * (3 - 2 * p);
      if (p < 1) fading = true; const o = (by * 6 + bx) * 4; T[o] = b.slot * 64; T[o + 1] = Math.round(255 * e);
    }
    const T2 = this.tab2; T2.fill(0);
    for (const [k, b] of ord(this.blocks2)) {
      if (b.busy) continue;
      const [bx, by] = k.split('_').map(Number);
      if (uDw2 > 0 && b.gen !== this.gen) { if (bud > 0 || !b.baked) spend(this.catchUp(b, this.tAt2, 5, (b.slot % 2) * 2048, Math.floor(b.slot / 2) * 2048, 4096, 4096, bx / 18, by / 9, 1 / 18, 1 / 9)); else behind = true; }
      if (!b.baked) continue;
      const p = Math.min(1, (now - b.t0) / 280), e = p * p * (3 - 2 * p);
      if (p < 1) fading = true; const o = (by * 18 + bx) * 4; T2[o] = b.slot * 64; T2[o + 1] = Math.round(255 * e);
    }
    if (behind || this.baseGen[0] !== this.gen || this.baseGen[1] !== this.gen) { if (uDw < 0.999 || behind) g.dirty = g._fAgain = true; }
    if (fading) g.dirty = g._fAgain = true;
    if (this.tG && now - this.gUse > 2000 && !this.loading && !this.loading2 && !this.jobs.length) { gl.deleteTexture(this.tG); this.tG = null; }
    if (this.skinNow !== PASS.skin) this.skin(PASS.skin);
    gl.useProgram(this.pr);
    if(m8Perf()){
      // Upload only changed table bytes, without re-specifying texture storage.
      // First call per context (and after an A control) defines both textures.
      const prev=this.m8Tables;
      const put=(unit,tex,w,h,data,old)=>{
        gl.activeTexture(unit);gl.bindTexture(gl.TEXTURE_2D,tex);
        if(!old){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,data);return data.slice();}
        let changed=false;
        for(let i=0;i<data.length;i++)if(data[i]!==old[i]){changed=true;break;}
        if(changed){gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);old.set(data);}
        return old;
      };
      this.m8Tables=[put(gl.TEXTURE2,this.tTab,6,3,T,prev?.[0]),put(gl.TEXTURE6,this.tTab2,18,9,T2,prev?.[1])];
    }else{
      this.m8Tables=null;
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tTab); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 6, 3, 0, gl.RGBA, gl.UNSIGNED_BYTE, T);
      gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.tTab2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 18, 9, 0, gl.RGBA, gl.UNSIGNED_BYTE, T2);
    }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tBase); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tAt);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.tAt2); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, this.tOB);
    const u = this.u;
    let W, H, sx;
    if (main) {
      const CW = Math.round(g.w * s), CH = Math.round(g.h * s);
      if(this.m12kTrace&&!this.m12kReceipt.buffer){
        this.m12kReceipt.buffer=true;
        performance.mark('w-m12k-first-buffer',{detail:{before:[c.width,c.height],target:[CW,CH],
           exact:c.width===CW&&c.height===CH,initial:!!this.m12kInitialBuffer,epoch:this.initEpoch}});
      }
      if(jProf)performance.mark('w-m12j-buffer-start',{detail:{before:[c.width,c.height],target:[CW,CH],prepared:!!this.m12jPrepared}});
      if (c.width !== CW || c.height !== CH) {
        if(this.m12jSize&&g._m12FrameGate&&g.canvas.style.visibility==='hidden'){if(c.width!==CW)c.width=CW;if(c.height!==CH)c.height=CH;}
        else {c.width = CW; c.height = CH;}
      }
      if(jProf)performance.mark('w-m12j-buffer-end');
      if (c.style.width !== g.w + 'px' || c.style.height !== g.h + 'px') { c.style.width = g.w + 'px'; c.style.height = g.h + 'px'; }
      sx = CW / g.w; W = CW; H = CH;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, CW, CH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const vx = Math.floor(x0 * sx), vy = Math.floor((g.h - y1) * sx), vw = Math.ceil(x1 * sx) - vx, vh = Math.ceil((g.h - y0) * sx) - vy;
      gl.enable(gl.SCISSOR_TEST); gl.scissor(vx, vy, vw, vh);
      (this.m12fUniforms?this.m12fSetUniform(u.uO,2, 0, 0):gl.uniform2f(u.uO, 0, 0)); (this.m12fUniforms?this.m12fSetUniform(u.uH,1, CH):gl.uniform1f(u.uH, CH));
      this.shown = true;
    } else {
      W = Math.max(1, Math.round((x1 - x0) * s)); H = Math.max(1, Math.round((y1 - y0) * s)); sx = W / (x1 - x0);
      const fb = this.fb || (this.fb = { f: gl.createFramebuffer(), t: gl.createTexture(), w: 0, h: 0 });
      if (fb.w < W || fb.h < H) {
        gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, fb.t);
        fb.w = Math.max(fb.w, W); fb.h = Math.max(fb.h, H);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, fb.w, fb.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fb.t, 0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb.f);
      gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      (this.m12fUniforms?this.m12fSetUniform(u.uO,2, x0, y0):gl.uniform2f(u.uO, x0, y0)); (this.m12fUniforms?this.m12fSetUniform(u.uH,1, H):gl.uniform1f(u.uH, H));
    }
    (this.m12fUniforms?this.m12fSetUniform(u.uC,2, g.cx, g.cy):gl.uniform2f(u.uC, g.cx, g.cy)); (this.m12fUniforms?this.m12fSetUniform(u.uR,1, g.R):gl.uniform1f(u.uR, g.R)); gl.uniform4f(u.uRot, g.c0, g.s0, g.cp, g.sp);
    const bMix = borderBlend(g, this.vecBorders, window._fnoOS);
    { const sw = ownSeam(g.k); (this.m12fUniforms?this.m12fSetUniform(u.uSm,4, sw.wd, sw.ad, sw.wc, sw.ac):gl.uniform4f(u.uSm, sw.wd, sw.ad, sw.wc, sw.ac)); (this.m12fUniforms?this.m12fSetUniform(u.uOS,1, bMix.os):gl.uniform1f(u.uOS, bMix.os)); }   // v286: «шов» своих
    { const A = ownGL(); (this.m12fUniforms?this.m12fSetVector(u.uAc, A.c):gl.uniform3fv(u.uAc, A.c)); (this.m12fUniforms?this.m12fSetVector(u.uAcD, A.d):gl.uniform3fv(u.uAcD, A.d)); (this.m12fUniforms?this.m12fSetVector(u.uAcL, A.l):gl.uniform3fv(u.uAcL, A.l)); (this.m12fUniforms?this.m12fSetVector(u.uAcE, A.e):gl.uniform3fv(u.uAcE, A.e)); (this.m12fUniforms?this.m12fSetVector(u.uAcS, A.s):gl.uniform3fv(u.uAcS, A.s)); (this.m12fUniforms?this.m12fSetUniform(u.uFl,1, fillAmount()):gl.uniform1f(u.uFl, fillAmount())); }   // v29x: заливка своих — цвет акцента и яркость
    (this.m12fUniforms?this.m12fSetUniform(u.uOcean,1, this.skinNow === 'g' ? 1 : 0):gl.uniform1f(u.uOcean, this.skinNow === 'g' ? 1 : 0)); (this.m12fUniforms?this.m12fSetVector(u.uGlow, SKIN_GLOW[this.skinNow] || SKIN_GLOW.g):gl.uniform3fv(u.uGlow, SKIN_GLOW[this.skinNow] || SKIN_GLOW.g));
    (this.m12fUniforms?this.m12fSetUniform(u.uLit,1, this.lit == null ? 1 : this.lit):gl.uniform1f(u.uLit, this.lit == null ? 1 : this.lit));   // v335: свет заставки Orbit (app.js orbitIntro)
    (this.m12fUniforms?this.m12fSetUniform(u.uCv,1, g.curv == null ? 1 : g.curv):gl.uniform1f(u.uCv, g.curv == null ? 1 : g.curv)); (this.m12fUniforms?this.m12fSetUniform(u.uDim,1, g.dim || 0):gl.uniform1f(u.uDim, g.dim || 0));
    (this.m12fUniforms?this.m12fSetUniform(u.uMap,1, MR ? 1 : 0):gl.uniform1f(u.uMap, MR ? 1 : 0));
    if (MR) { g.frame(); (this.m12fUniforms?this.m12fSetUniform(u.uMC,2, g._mx, g._my):gl.uniform2f(u.uMC, g._mx, g._my)); (this.m12fUniforms?this.m12fSetUniform(u.uMY,2, g.mapYN, g.mapYS):gl.uniform2f(u.uMY, g.mapYN, g.mapYS)); (this.m12fUniforms?this.m12fSetUniform(u.uML,1, g.mapL0):gl.uniform1f(u.uML, g.mapL0)); }
    (this.m12fUniforms?this.m12fSetUniform(u.uS,1, sx):gl.uniform1f(u.uS, sx)); (this.m12fUniforms?this.m12fSetUniform(u.uK,1, g.k):gl.uniform1f(u.uK, g.k)); (this.m12fUniforms?this.m12fSetUniform(u.uFr,1, g._frost ? 1 : 0):gl.uniform1f(u.uFr, g._frost ? 1 : 0));
    (this.m12fUniforms?this.m12fSetUniform(u.uDw,1, uDw):gl.uniform1f(u.uDw, uDw)); (this.m12fUniforms?this.m12fSetUniform(u.uDw2,1, uDw2):gl.uniform1f(u.uDw2, uDw2)); (this.m12fUniforms?this.m12fSetUniform(u.uBs,1, g.k > 20 ? 1 : 0):gl.uniform1f(u.uBs, g.k > 20 ? 1 : 0)); (this.m12fUniforms?this.m12fSetUniform(u.uBs2,1, g.k > 45 ? 1 : 0):gl.uniform1f(u.uBs2, g.k > 45 ? 1 : 0));
    (this.m12fUniforms?this.m12fSetUniform(u.uP,1, this.plans || 0):gl.uniform1f(u.uP, this.plans || 0)); (this.m12fUniforms?this.m12fSetUniform(u.uBv,1, uBv):gl.uniform1f(u.uBv, uBv)); (this.m12fUniforms?this.m12fSetUniform(u.uBe,1, uBe):gl.uniform1f(u.uBe, uBe));
    (this.m12fUniforms?this.m12fSetUniform(u.uSel,1, this.selFi || -9):gl.uniform1f(u.uSel, this.selFi || -9)); const gi = this.igFi || [-9, -9, -9, -9]; (this.m12fUniforms?this.m12fSetUniform(u.uIgn,4, gi[0], gi[1], gi[2], gi[3]):gl.uniform4f(u.uIgn, gi[0], gi[1], gi[2], gi[3])); (this.m12fUniforms?this.m12fSetUniform(u.uIgA,1, this.igA || 0):gl.uniform1f(u.uIgA, this.igA || 0));
    const ig = g._igU || [0, 0]; (this.m12fUniforms?this.m12fSetUniform(u.uIg,2, ig[0], ig[1]):gl.uniform2f(u.uIg, ig[0], ig[1]));
    (this.m12fUniforms?this.m12fSetUniform(u.uIce,2, !this.iceOn && this.ids && this.ids.GL || -9, !this.iceOn && this.ids && this.ids.AQ || -9):gl.uniform2f(u.uIce, !this.iceOn && this.ids && this.ids.GL || -9, !this.iceOn && this.ids && this.ids.AQ || -9));   // рельеф 4: с маской льда id-правило не нужно
    // pO: высоты/огни (блок 3) и рельеф места (блок 4) — привязываются перед кадром (проходы bakeA/merge занимают эти блоки на время записи)
    const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const hw = this.tHL ? Math.min(1, (now - this.hlT0) / 400) : 0;
    if(hw > 0 && hw < 1)g.dirty=g._fAgain=true;
    else if(this.m12kReliefWake&&m12kZeroReliefWake(this.tHL,hw,true)){
      // Preserve the actual 400ms blend. At its exact zero endpoint only,
      // keep the already-existing render loop alive until the next sample.
      g.dirty=g._fAgain=true;
      if(this.m12kTrace)performance.mark('w-m12k-relief-zero-wake',{detail:{epoch:this.initEpoch}});
    }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.tHL || this.tTab);
    (this.m12fUniforms?this.m12fSetUniform(u.uHw,1, window._fnohl ? 0 : hw):gl.uniform1f(u.uHw, window._fnohl ? 0 : hw)); (this.m12fUniforms?this.m12fSetUniform(u.uBro,1, 1 - sm(7, 11, g.k)):gl.uniform1f(u.uBro, 1 - sm(7, 11, g.k))); /* v261: отмывка 4096 держится до k≈9 (было до 5 — для высот 2048) */ (this.m12fUniforms?this.m12fSetUniform(u.uDbg,1, window._fdbg || 0):gl.uniform1f(u.uDbg, window._fdbg || 0)); (this.m12fUniforms?this.m12fSetUniform(u.uNt,1, 1 - sm(1.55, 2.4, g.k)):gl.uniform1f(u.uNt, 1 - sm(1.55, 2.4, g.k))); gl.uniform1f(u.uLt, this.lightsOn ? 1 : 0); gl.uniform4f(u.uLtP, this.ltP[0], this.ltP[1], this.ltP[2], this.ltP[3]); gl.uniform1f(u.uBk, sm(1.35, 2.6, g.k)); gl.uniform1f(u.uBx, bMix.bx) /* v308: когда все границы собраны вектором (geo10.seamLinesAll) — растровых нет на любом k */ /* v269: и в «Инее» границы вблизи рисует вектор */; gl.uniform1f(u.uCo, 0.5 + 0.5 * sm(1.4, 3, g.k));
    const pk = this.pkP, pkOn = pk && !pk.loading && this.tPK && g.k > 8;
    if (pkOn) {
      const e = Math.min(1, (now - pk.t0) / 360); if (e < 1) g.dirty = g._fAgain = true;
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tPK);
      (this.m12fUniforms?this.m12fSetUniform(u.uPk,4, pk.p.lon, pk.p.lat, pk.p.half, sm(9, 20, g.k) * e * e * (3 - 2 * e)):gl.uniform4f(u.uPk, pk.p.lon, pk.p.lat, pk.p.half, sm(9, 20, g.k) * e * e * (3 - 2 * e))); (this.m12fUniforms?this.m12fSetUniform(u.uPh,1, pk.p.hmax):gl.uniform1f(u.uPh, pk.p.hmax));
    } else { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tTab); (this.m12fUniforms?this.m12fSetUniform(u.uPk,4, 0, 0, 1, 0):gl.uniform4f(u.uPk, 0, 0, 1, 0)); }
    if(jProf)performance.mark('w-m12j-gl-submit-start');
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if(jProf)performance.mark('w-m12j-gl-submit-end');
    if (main) {
      if(this.m12jVerify&&g._m12FrameGate)this.m12jRecordSubmission(g,g._m12FrameGate,hw);
      // Same trace for control and candidate, only during initial/restore first
      // real GL draws. Submission is not presentation. No readPixels/finish.
      if(this.m12kTrace&&!this.m12kReceipt.full&&this.ok&&!this.lost&&!this.m12hLost&&
          this.ready&&this.baseGen.every(x=>x===this.gen)&&!gl.isContextLost()){
        const detail={epoch:this.initEpoch,gen:this.gen,step:this.step,buffer:[c.width,c.height],
          hidden:g.canvas.style.visibility==='hidden',height:!!this.tHL,ice:!!this.iceOn,hw};
        if(!this.m12kReceipt.base){this.m12kReceipt.base=true;performance.mark('w-m12k-base-submitted',{detail});}
        if(this.tHL&&this.iceOn&&hw>=1&&!window._fnohl){
          this.m12kReceipt.full=true;performance.mark('w-m12k-full-submitted',{detail});
        }
      }
      // v238: globe.render рисует фон кольцом вокруг диска (без заливки под шаром) — вырезать нечего; вырез остался для прочих вызовов
      if (!g._noPunch && !MR) { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(g.cx, g.cy, RE, 0, 7); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore(); }
      if(jProf)performance.mark('w-m12j-field-end');
      return true;
    }
    const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const tmp = this.tmp || (this.tmp = document.createElement('canvas')); tmp.width = W; tmp.height = H;
    const tc = tmp.getContext('2d'), im = tc.createImageData(W, H), d = im.data, row = W * 4;
    for (let y = 0; y < H; y++) {
      const so = (H - 1 - y) * row, dO = y * row;
      for (let i = 0; i < row; i += 4) {
        const a = px[so + i + 3];
        if (a === 255 || a === 0) { d[dO + i] = px[so + i]; d[dO + i + 1] = px[so + i + 1]; d[dO + i + 2] = px[so + i + 2]; d[dO + i + 3] = a; }
        else { const k = 255 / a; d[dO + i] = px[so + i] * k; d[dO + i + 1] = px[so + i + 1] * k; d[dO + i + 2] = px[so + i + 2] * k; d[dO + i + 3] = a; }
      }
    }
    tc.putImageData(im, 0, 0);
    ctx.drawImage(tmp, 0, 0, W, H, x0, y0, x1 - x0, y1 - y0);
    return true;
  }
}
let shared = null;
export const fields = () => shared || (shared = window._fields = new Fields());
