// Фотореалистичная Земля на WebGL: снимки NASA (ночные огни / Blue Marble), свет, блик на воде, атмосфера.
// v121: слой «День и ночь» (режим night) — реальный терминатор: днём Blue Marble, ночью огни городов.
// Рисуется под векторным слоем глобуса (страны, пины) в той же ортографической проекции.
import { T, BRAND, vec3 } from './theme.js';
const VS = `attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;
const FS = `
precision highp float;
uniform sampler2D tex; uniform sampler2D water; uniform sampler2D mask;
uniform float hasMask;
uniform sampler2D texN;   // v57: заставка «Восход» — ночной снимок 2048 (только на время заставки)
uniform vec4 sunrise;     // x: 1 — включено, y,z: направление рассвета по экрану, w: сдвиг линии рассвета (день, где dot(p, yz) + w > 0)
uniform float plans;
uniform vec4 glow;       // v52: свечение — x: сила ореола, y: ширина, z: кайма по краю диска, w: «холоднее» (0…1)     // v48: 0 — свои страны, 1 — «Хочу» (вкладка «Планы»); между ними — кроссфейд
uniform vec2 center; uniform float R; uniform float dpr;
uniform vec4 rot;          // c0, s0, cp, sp
uniform float mode;        // 0 — ночь, 1 — спутник
uniform float hasWater;
uniform float flatMap;     // 1 — плоская карта
uniform vec2 ll;           // lon0, lat0 (радианы)
uniform vec3 cAtm, cRim, cLit, cDawn;   // v107: цвета из токенов (theme.js): ореол, кайма, огни своих стран, рассвет
uniform sampler2D texD;   // v121: «День и ночь» — дневной снимок для освещённой стороны
uniform vec4 sun;         // v121: xyz — направление на Солнце (земные координаты: x — 0° д., z — Северный полюс), w: 1 — включено
uniform float lt;         // v125: 1 — светлая тема «Голубой мрамор» (texD — запечённый снимок img/earth-day-marble.webp)
uniform vec3 cNightL;     // v125: ночная сторона «Дня и ночи» в светлой теме — сумеречная синева (в тёмной — глубокая ночь)
uniform vec4 nk;          // v129: ночь — x: доля дневного тона под ночью, y: доля цвета ночи, z: сила огней, w: огни своих стран (×)
uniform vec2 oceanK;    // glob-ui: океан — x: яркость, y: насыщенность (1, 1 — как было)
uniform vec4 lk;          // v129: свет — x: заполняющий свет, y: сила диффузного, z: степень каймы, w: сила блика воды
const float PI = 3.14159265;
const vec3 WARM = vec3(1.0, 0.56, 0.28);   // v121: тёплая кромка рассвета/заката
void main() {
  vec2 p = (gl_FragCoord.xy - center) / R;
  vec2 uv = vec2(0.0, 0.0);
  vec3 n = vec3(0.0, 0.0, 1.0);
  float rim = 0.0;
  vec3 wv = vec3(1.0, 0.0, 0.0);   // v121: точка на Земле (единичный вектор, земные координаты) — для терминатора
  float flat1 = step(0.5, flatMap);
  if (flat1 > 0.5) {
    float latF = ll.y + p.y;
    if (abs(latF) > PI * 0.5) { gl_FragColor = vec4(0.0); return; }
    uv = vec2(fract((ll.x + p.x + PI) / (2.0 * PI)), 0.5 - latF / PI);
    if (sun.w > 0.5) wv = vec3(cos(latF) * cos(ll.x + p.x), cos(latF) * sin(ll.x + p.x), sin(latF));
  } else {
    float r2 = dot(p, p);
    if (r2 > 1.0) {
      // атмосфера: мягкий ореол за краем диска
      float d = (sqrt(r2) - 1.0) * R / dpr;
      float a = (exp(-d / (14.0 * glow.y)) * 0.30 + exp(-d / (46.0 * glow.y)) * 0.08) * glow.x;
      vec3 ac = mix(cAtm, cRim, glow.w);
      gl_FragColor = vec4(ac * a, a);
      return;
    }
    float z = sqrt(1.0 - r2);
    float Z = rot.z * p.y + rot.w * z;
    float Wv = -rot.w * p.y + rot.z * z;
    float X = Wv * rot.x - p.x * rot.y;
    float Y = Wv * rot.y + p.x * rot.x;
    float lon = atan(Y, X);
    float lat = asin(clamp(Z, -1.0, 1.0));
    uv = vec2((lon + PI) / (2.0 * PI), 0.5 - lat / PI);
    n = vec3(p.x, p.y, z);
    wv = vec3(X, Y, Z);
    rim = pow(1.0 - z, 2.2);
  }
  if (lt > 0.5) {   // заставка «Восход» — и в светлой теме (ночной снимок → день за линией рассвета)
    // v125: светлая тема «Голубой мрамор». Дневной тон (глубокий синий океан со светлым шельфом, суша — экспозиция, вибранс, чёткость,
    // поправка маски воды у берега) запечён заранее (bake_marble.py → img/earth-day-marble.webp): в лаборатории это было 11–16 выборок
    // на пиксель, теперь 1 на «Спутнике» и 3 на «Дне и ночи» (снимок, огни, маска своих стран). Здесь — только то, что зависит от вида:
    // объём, блик на воде, дымка края, ночь и терминатор
    vec3 L = normalize(vec3(-0.45, 0.55, 0.7));
    float diff = mix(max(dot(n, L), 0.0), 0.82, flat1);
    vec3 dc = texture2D(texD, uv).rgb;
    float wtr = smoothstep(0.12, 0.25, dc.b - dc.r);   // вода — по самому снимку: океан синий, суша и снег нет (маска воды не нужна)
    // светлая тема: мягкий свет, край уходит в голубую дымку (lk = 0,64; 0,44; 1,6; 0,26). Тёмная (lt = 2): свет объёмнее, край темнеет
    // к космосу, поверх — тонкая голубая кайма атмосферы (степень выше — кайма уже)
    dc *= mix(1.0, lk.x + lk.y * diff, 0.85 - 0.85 * flat1);
    vec3 H2 = normalize(L + vec3(0.0, 0.0, 1.0));
    dc += (1.0 - flat1) * wtr * pow(max(dot(n, H2), 0.0), 48.0) * lk.w * clamp(1.6 - R / (dpr * 300.0), 0.0, 1.0) * vec3(0.95, 0.98, 1.0);
    dc = mix(dc, cRim, (1.0 - flat1) * pow(1.0 - n.z, lk.z) * glow.z);
    if (mode < 0.5 || sunrise.x > 0.5) {
      // ночь — глубокая сумеречная синева (суша и вода различимы: под ней 36 % дневного тона); огни тёплые, по красному каналу
      // (у ночного снимка суша подложена синим), в своих странах ярче; у терминатора — тёплая полоса заката
      vec3 nl = sunrise.x > 0.5 ? texture2D(texN, uv).rgb : texture2D(tex, uv).rgb;   // v129: заставка «Восход» в тёмной теме — ночной снимок 2048
      float mine = (hasMask > 0.5 ? texture2D(mask, uv).r : 1.0) * (1.0 - plans);
      float lm = dot(dc, vec3(0.299, 0.587, 0.114));
      vec3 nc = mix(dc * nk.x, cNightL * (0.86 + 0.6 * lm), nk.y);
      nc = mix(nc, cNightL * 0.80, wtr * 0.30);
      nc += vec3(0.87, 0.91, 1.0) * smoothstep(0.05, 0.30, nl.r) * nk.z * mix(1.1, 1.1 * nk.w, mine) + vec3(0.62, 0.72, 0.95) * smoothstep(0.03, 0.22, nl.r) * 0.18;   // вариант Б: огни холодные белые (В9 А, токен lit #DDE8FF)
      if (sunrise.x > 0.5) {
        float dl = dot(p, sunrise.yz) + sunrise.w;
        dc = mix(nc, dc, smoothstep(0.0, 0.28, dl)) + cDawn * 0.16 * exp(-pow((dl - 0.1) / 0.06, 2.0)) * step(-2.0, sunrise.w);
      } else if (sun.w < 0.5) dc = nc;
      else {
        float cz = dot(wv, sun.xyz);
        dc = mix(nc, dc, smoothstep(-0.16, 0.05, cz)) + vec3(1.0, 0.46, 0.24) * 0.15 * exp(-pow((cz + 0.03) / 0.07, 2.0)) * (1.0 - 0.5 * smoothstep(-0.16, 0.05, cz));
      }
    }
    gl_FragColor = vec4(dc, 1.0);
    return;
  }
  vec3 col = texture2D(tex, uv).rgb;
  vec3 L = normalize(vec3(-0.45, 0.55, 0.7));
  float diff = mix(max(dot(n, L), 0.0), 0.82, flat1);
  // маска: r — ваши страны («Были», «Жили»), g — «Хочу» (видны только в «Планах»)
  vec4 mk = hasMask > 0.5 ? texture2D(mask, uv) : vec4(1.0, 0.0, 0.0, 1.0);
  float mine = mk.r * (1.0 - plans);
  float wish = mk.g * plans;
  float water = hasWater > 0.5 ? texture2D(water, uv).r : 0.0;
  float land = 1.0 - water;
  // v57: заставка «Восход»: ночная сторона — ночной снимок; день наступает за линией рассвета, с тёплой кромкой
  float dayF = 1.0, dawn = 0.0;
  vec3 nightPart = vec3(0.0);
  if (sunrise.x > 0.5 && mode > 0.5) {
    float dl = dot(p, sunrise.yz) + sunrise.w;
    dayF = smoothstep(0.0, 0.28, dl);
    dawn = exp(-pow((dl - 0.1) / 0.06, 2.0)) * step(-2.0, sunrise.w);
    vec3 cn = texture2D(texN, uv).rgb;
    float lumN = dot(cn, vec3(0.3, 0.59, 0.11));
    vec3 oth = cn * 0.5; oth = mix(vec3(dot(oth, vec3(0.3, 0.59, 0.11))), oth, 0.55);
    vec3 litN = cn * 1.2 + smoothstep(0.2, 0.55, lumN) * cLit * 1.4 + cLit * 0.06 * land;
    vec3 nightC = mix(oth, litN, mine) * (0.84 + 0.28 * diff);
    nightPart = nightC;    // ночная часть; дневную считаем ниже как обычно и смешиваем
  }
  if (mode < 0.5) {
    // ночь: «свет загорается там, где вы были»; остальной мир спит
    float lum = dot(col, vec3(0.3, 0.59, 0.11));
    float lights = smoothstep(0.2, 0.55, lum);
    vec3 other = col * 0.5;
    other = mix(vec3(dot(other, vec3(0.3, 0.59, 0.11))), other, 0.55);
    vec3 lit = col * 1.2 + lights * cLit * 1.4 + cLit * 0.06 * land;
    vec3 wished = mix(vec3(dot(col, vec3(0.3, 0.59, 0.11))), col, 0.75) * 0.82;
    col = mix(mix(other, wished, wish), lit, mine);
    col *= 0.84 + 0.28 * diff;
    col = mix(col, cRim, rim * 0.35 * glow.z / 0.6);
    if (sun.w > 0.5) {
      // v121: «День и ночь» — где Солнце над горизонтом, дневной снимок (как «Спутник»), где нет — огни городов.
      // cz — синус высоты Солнца; сумерки до −12° — мягкий градиент, у линии терминатора — тёплая кромка
      float cz = dot(wv, sun.xyz);
      vec3 cd = texture2D(texD, uv).rgb * (0.28 + 0.95 * diff) * mix(0.72, 1.0, smoothstep(0.0, 0.35, cz));
      vec3 gd = mix(cd, vec3(dot(cd, vec3(0.3, 0.59, 0.11))), 0.6) * 0.62;
      cd = mix(cd, mix(gd, cd, max(mine, wish * 0.85)), land);
      cd = mix(cd, mix(vec3(dot(cd, vec3(0.3, 0.59, 0.11))), cd, oceanK.y) * oceanK.x, water);
      cd = mix(cd, cRim, rim * glow.z);
      float dayK = smoothstep(-0.21, 0.06, cz);      // −12° … +3,5°
      float warm = exp(-pow((cz + 0.02) / 0.075, 2.0));
      col = mix(col, cd, dayK) + WARM * 0.11 * warm * (0.4 + 0.6 * dayK);
    }
  } else {
    // спутник: ваши страны в полном цвете, чужая суша приглушена, океан не трогаем
    col *= 0.28 + 0.95 * diff;
    vec3 grey = vec3(dot(col, vec3(0.3, 0.59, 0.11)));
    vec3 other = mix(col, grey, 0.6) * 0.62;
    col = mix(col, mix(other, col, max(mine, wish * 0.85)), land);
    col = mix(col, mix(vec3(dot(col, vec3(0.3, 0.59, 0.11))), col, oceanK.y) * oceanK.x, water);
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    // блик воды вдвое слабее и гаснет при приближении (иначе — огромное белое пятно)
    col += (1.0 - flat1) * water * pow(max(dot(n, H), 0.0), 60.0) * 0.275 * clamp(1.6 - R / (dpr * 300.0), 0.0, 1.0) * vec3(0.9, 0.95, 1.0);
    // кайма — T.night.rim
    col = mix(col, cRim, rim * glow.z);
  }
  if (sunrise.x > 0.5 && mode > 0.5) col = mix(nightPart, col, dayF) + cDawn * 0.16 * dawn;
  gl_FragColor = vec4(col, 1.0);
}`;

// v121: положение Солнца (упрощённые формулы NOAA / Astronomical Almanac, точность ~0,01°–0,1° — для терминатора с запасом).
// Возвращает единичный вектор на Солнце в земных координатах: x — (0° ш., 0° д.), y — (0°, 90° в. д.), z — Северный полюс.
export function sunPos(ms) {
  const D = Math.PI / 180, n = ms / 86400000 + 2440587.5 - 2451545.0;   // дни от J2000.0
  const L = 280.460 + 0.9856474 * n, g = (357.528 + 0.9856003 * n) * D;
  const lam = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * D;   // эклиптическая долгота
  const eps = (23.439 - 0.0000004 * n) * D;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam));                   // склонение
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));    // прямое восхождение
  const gmst = (280.46061837 + 360.98564736629 * n) * D;                  // звёздное время Гринвича (уравнение времени — в разнице ra − gmst)
  let lon = (ra - gmst) % (2 * Math.PI); if (lon > Math.PI) lon -= 2 * Math.PI; if (lon < -Math.PI) lon += 2 * Math.PI;
  return { lat: dec / D, lon: lon / D };
}
export function sunDir(ms) {
  const { lat, lon } = sunPos(ms), D = Math.PI / 180;
  return [Math.cos(lat * D) * Math.cos(lon * D), Math.cos(lat * D) * Math.sin(lon * D), Math.sin(lat * D)];
}
// только для проверки: ?debugTime=2026-12-21T06:00Z — глобус показывает свет на это время
const DEBUG_T = (() => { try { const v = new URLSearchParams(location.search).get('debugTime'); const t = v ? Date.parse(v) : NaN; return isNaN(t) ? null : t; } catch { return null; } })();
const nowUTC = () => DEBUG_T ?? Date.now();
export const sunNow = () => sunDir(nowUTC());   // вариант Б: подписи «Дня и ночи» — только на дневной стороне

// glob-ui (проба дизайнера): океан на 20 % темнее и на 30 % спокойнее — суша «своих» стран и дуги читаются первыми. Без ключа — (1, 1)
const GUI_OCEAN = [0.8, 0.7];   // v174: выбрано Романом
export class Earth {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    this.gl = gl;
    this.ok = !!gl;
    this.tex = {}; this.ready = {};
    this.gen = 0;            // «поколение» контекста: картинка, догрузившаяся после потери контекста, не попадёт в новый
    this.mode = 'night';
    // v52: параметры свечения (ореол, ширина, кайма, холоднее); по умолчанию — как было. Варианты для Романа — в отчёте
    this.glow = { a: 0.45, w: 1, rim: 0.36, cool: 0 };   // v107: ореол шейдера тише — основное свечение рисует глобус градиентом (T.night.atm)   // v54: вариант A — свечение на 40% слабее (выбор Романа); было { a: 1, w: 1, rim: 0.6, cool: 0 }
    if (!gl) return;
    // iOS может отобрать WebGL при нехватке памяти или в фоне — тогда рисуем «схему», а после возврата перезагружаем
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.gen++; this.ok = false; this.tex = {}; this.ready = {}; this.maskTex = null; this.lastKey = null; this.onchange && this.onchange(); });
    canvas.addEventListener('webglcontextrestored', () => { this.gen++; this.ok = true; this.lastKey = null; try { this.init(); } catch { this.ok = false; } this.onchange && this.onchange(true); });
    this.init();
  }

  init() {
    const gl = this.gl;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { Earth.lastError = 'shader: ' + (gl.getShaderInfoLog(s) || '').slice(0, 160); throw new Error(Earth.lastError); } return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) { Earth.lastError = 'link: ' + (gl.getProgramInfoLog(pr) || '').slice(0, 160); throw new Error(Earth.lastError); }
    gl.useProgram(pr);
    this.pr = pr;
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const n of ['tex', 'water', 'mask', 'hasMask', 'plans', 'glow', 'texN', 'sunrise', 'center', 'R', 'dpr', 'rot', 'mode', 'hasWater', 'flatMap', 'll', 'cAtm', 'cRim', 'cLit', 'cDawn', 'texD', 'sun', 'lt', 'cNightL', 'nk', 'lk', 'oceanK']) this.u[n] = gl.getUniformLocation(pr, n);
    gl.uniform1i(this.u.tex, 0); gl.uniform1i(this.u.water, 1); gl.uniform1i(this.u.mask, 2); gl.uniform1i(this.u.texN, 3); gl.uniform1i(this.u.texD, 4);
    if (this.maskCanvas) this.setMask(this.maskCanvas);
  }

  load(name, url) {
    if (!this.ok || this.tex[name]) return this.pending?.[name] || Promise.resolve();
    const token = {}, gen = this.gen;
    this.tex[name] = token;
    this.pending = this.pending || {};
    return (this.pending[name] = new Promise((res) => {
      const img = new Image();
      // v89: снимок распаковывается в фоне (img.decode), в видеокарту уходит уже готовым — без замирания главного потока
      img.onload = () => { (img.decode ? img.decode().catch(() => { }) : Promise.resolve()).then(upload); };
      const upload = () => {
        // v135: на время заставки снимок в видеокарту не отправляем (texImage2D 4096×2048 замораживает кадр на 0,1–0,3 с на iPhone) —
        // он уйдёт сразу после неё (hold(false))
        if (this.held) { this.held.push(upload); return; }
        // контекст потерян/пересоздан или текстуру уже отпустили (сменили режим) — не создаём её
        if (gen !== this.gen || this.tex[name] !== token || !this.ok) { if (this.tex[name] === token) delete this.tex[name]; res(); return; }
        const gl = this.gl, t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.tex[name] = t; this.ready[name] = true; res();
      };
      img.onerror = () => { if (this.tex[name] === token) this.tex[name] = null; res(); };
      img.src = url;
    }).finally(() => { if (this.pending[name]) delete this.pending[name]; }));
  }

  // v135: придержать загрузку снимков в видеокарту (заставка) и отпустить — отложенные уходят разом
  hold(on) {
    if (on) { if (!this.held) this.held = []; return; }
    const q = this.held || []; this.held = null; for (const f of q) f();
  }

  // отпустить текстуру неактивного режима (снимок 4096×2048 ≈ 32 МБ видеопамяти): iOS отбирает WebGL при нехватке памяти
  release(name) {
    const t = this.tex[name];
    delete this.tex[name]; delete this.ready[name];
    if (t && this.ok && t instanceof WebGLTexture) this.gl.deleteTexture(t);
  }

  // маска своих стран (равнопромежуточная проекция, canvas 2048×1024)
  setMask(canvas) {
    this.maskCanvas = canvas;
    if (!this.ok) return;
    const gl = this.gl;
    if (!this.maskTex) this.maskTex = gl.createTexture();
    this.maskGen = (this.maskGen | 0) + 1;   // v158: новая маска — кадр Земли перерисовать
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0);
  }

  // v125: light — светлая тема (app.js): «Спутник» — запечённый мрамор (marble), «День и ночь» — ночной снимок + мрамор
  get active() {
    if (!this.ok || this.mode === 'scheme') return false;
    return this.baked ? !!this.ready.marble : !!this.ready[this.mode] || (this.mode === 'night' && !!this.ready.day);
  }
  // v149: пока ночной снимок «Дня и ночи» грузится — рисуем «Спутник» (раньше на это время мигала «Схема»)
  get drawMode() {
    if (this.mode !== 'night') return this.mode;
    return this.ready.night ? 'night' : 'day';
  }

  resize(w, h, dpr) {
    const c = this.canvas, pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; c.style.width = w + 'px'; c.style.height = h + 'px'; }
    this.dpr = dpr; this.h = h;
  }

  frameKey(g) {
    if (!this.active) return 'off|' + this.canvas.width + 'x' + this.canvas.height;
    const M = this.drawMode, LT = !!this.baked, N = LT ? T.night : BRAND.night, lg = (LT && N.lg) || {}, G = this.glow, sr = this.sunrise;
    return [this.canvas.width, this.canvas.height, this.dpr, M, g.lon0, g.lat0, g.R, g.cx, g.cy, g.plans || 0, g.flat ? 1 : 0,
      sr ? sr.join(',') : '', G.a, G.w, G.rim, G.cool, this.light, LT, Object.keys(this.ready).filter(k => this.ready[k]).join(','), this.maskGen | 0,
      M === 'night' ? Math.floor(Date.now() / 60000) : 0, N.atmShader, N.rim, N.lit, N.dawn, lg.night, String(lg.nk), String(lg.lk)].join('|');
  }
  draw(g) {
    const gl = this.gl;
    if (!this.ok) return;
    // v158 (скорость): Земля не двигалась и ничего в ней не менялось — кадр прошлый, не перерисовываем (на «Пути» и «Планах»
    // 2D-слой анимируется каждый кадр, а WebGL-шар раньше пересчитывался весь заново)
    const key = this.frameKey(g);
    if (key === this.lastKey) return;
    this.lastKey = key;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.active) return;
    const M = this.drawMode;
    const d = this.dpr, D2R = Math.PI / 180;
    const l = g.lon0 * D2R, p = g.lat0 * D2R;
    // v129: baked — запечённый снимок (светлая тема и новые тёмные глобусы); тёмная классика и карточки «Поделиться» — в цветах бренда
    const LT = !!this.baked, N = LT ? T.night : BRAND.night;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, LT && M === 'day' ? this.tex.marble : this.tex[M]);
    const hasW = !!this.ready.water;
    if (hasW) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex.water); }
    if (this.maskTex) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.maskTex); }
    gl.uniform1f(this.u.hasMask, this.maskTex ? 1 : 0);
    gl.uniform1f(this.u.plans, g.plans || 0);
    gl.uniform2f(this.u.oceanK, GUI_OCEAN[0], GUI_OCEAN[1]);
    // v57: заставка «Восход» — ночной снимок (2048) и линия рассвета; вне заставки выключено
    const sr = this.sunrise, nOk = sr && this.ready.night2k;
    if (nOk) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.tex.night2k); }
    gl.uniform4f(this.u.sunrise, nOk ? 1 : 0, sr ? sr[0] : 0, sr ? sr[1] : 0, sr ? sr[2] : 0);
    { const G = this.glow; gl.uniform4f(this.u.glow, G.a, G.w, G.rim, G.cool); }
    gl.uniform2f(this.u.center, g.cx * d, (this.h - g.cy) * d);
    gl.uniform1f(this.u.R, g.R * d);
    gl.uniform1f(this.u.dpr, d);
    gl.uniform4f(this.u.rot, Math.cos(l), Math.sin(l), Math.cos(p), Math.sin(p));
    gl.uniform1f(this.u.mode, M === 'night' ? 0 : 1);
    // v121: «День и ночь» — подсолнечная точка на текущую минуту; пока дневной снимок не догрузился — просто ночь
    const dOk = M === 'night' && (LT || this.ready.day);
    if (LT) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tex.marble); }
    else if (dOk) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tex.day); }
    const S = dOk ? sunDir(nowUTC()) : [0, 0, 0];
    gl.uniform4f(this.u.sun, S[0], S[1], S[2], dOk ? 1 : 0);
    gl.uniform1f(this.u.hasWater, hasW ? 1 : 0);
    gl.uniform1f(this.u.flatMap, g.flat ? 1 : 0);
    gl.uniform2f(this.u.ll, l, p);
    gl.uniform3fv(this.u.cAtm, vec3(N.atmShader)); gl.uniform3fv(this.u.cRim, vec3(N.rim));
    gl.uniform3fv(this.u.cLit, vec3(N.lit)); gl.uniform3fv(this.u.cDawn, vec3(N.dawn));
    gl.uniform1f(this.u.lt, LT ? (this.light ? 1 : 2) : 0);
    if (LT) {
      const lg = N.lg || {}, nk = lg.nk || [0.36, 0.62, 1.6, 1.23], lk = lg.lk || [0.64, 0.44, 1.6, 0.26];
      gl.uniform3fv(this.u.cNightL, vec3(lg.night || '#2A4182'));
      gl.uniform4f(this.u.nk, nk[0], nk[1], nk[2], nk[3]); gl.uniform4f(this.u.lk, lk[0], lk[1], lk[2], lk[3]);
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
