import {attachSky} from './sky401.js';
import { T as TH, BRAND, rgba, look, setLook, resetLook, onLook, isDefaultGlobe, SWATCH, SWATCH_ORDER, CONTRASTS, SHAPES, PIN_SIZES, HOME_STYLES, HOME_SIZES, ROUTE_STYLES, PIN_LIGHT, themePref, setTheme, onTheme, LIGHT_OFF, isLight, wantsLight, endNight, darkGlobe, darkSky, EARTH, ICONS, iconPref, setIcon } from './theme.js';
import { PASS, applyPass, fillAmount, setAmount, setOwnFill, fillStyle, FILL_LEVELS, setOwnLevel, GLOBE_SKINS, setGlobeSkin } from './pass.js';   // v236: шар «Паспорт» (pO) — схема поверх темы, theme.js не трогаем
import { uiSvg, lineSvg, NAV } from './navicons.js';
import { mountTabbar } from './tabbar.js';
import { Globe, prepareRings, zoomForRadius, azInvert, angularDistance, toVec, SPREAD_K, warmFlags, flagCircle, flagUrl, NOCNT, MAP, mapY, mapLat, PIN_GROUP, setPinGroup, markBody, markShape, anchoredMark, shapeMark, flagRasterReady } from './globe.js';
import {
  Store, Photos, CONTINENTS, STATUS, flag, distanceKm, allYears, firstYear, byName, uniq, fmtNum, plural,
  processImage, avatarSource, cropAvatar, makeBackupBlob, restoreBackup, previewBackup, safeUrl,
  applyGender, countryContinents, homeIsNow, homeYears, homeCovers, isTransit,
  MON_FULL, MON_G, daysIn, pdate, fmtPDate, pdateCmp, homeFrom, homeTo, precFields,
  cityTrips, fmtTrip, tripKey, tripCmp,
} from './store.js';
import { drawRecordGlobe, passportCard, countryCard, cityCard, tipsCard, freeCanvas, yearCard } from './cards.js';
import { Earth } from './earth.js';
import { fields } from './fields.js';   // v238: ступень буфера шара (?step=), bench
import { Detail } from './geo10.js';   // вариант Б: детали при приближении для всех трёх глобусов
import { geo, toLatin, hasCyrillic, placeWord } from './geo.js';
// r4/art: эксперименты арт-директора (?art=lay,xf,pal  xfdur=мс)
const ARTQ = new URLSearchParams(location.search), ARTS = (ARTQ.get('art') || '').split(',');
const ARTX = { lay: true, xf: !ARTS.includes('noxf'), pal: true, fix: !ARTS.includes('nofix'), r: +(ARTQ.get('ar') || 0.58), cy: +(ARTQ.get('acy') || 0.53), xfd: +(ARTQ.get('xfdur') || 220) };   // pG: всё из r4/art включено
window._artx = ARTX;
const PC = { el: null, dim: null, open: false, best: null };   // pG: карточка места (см. openPlaceCard)

// номер версии для Профиля — тот же, что в sw.js (VERSION = 'world-vNN'); поднимать вместе
const VERSION = '418'; // v418 · границы и заливка стран — по одним контурам 1:10m; v417 · M17: глобус с полным рельефом за ~2 с, без падения разрешения; v415 · approved B20 profile and full-screen travel cards
// const VERSION = '411';   // v411 E3.1p approved avatar B
// VERSION = '410';   // v410 E3.1: approved profile, name, photo and B1 capsule
// VERSION = '409';   // v409 E2.3E: approved Add Sapphire and shared empty-sheet rhythm
// VERSION = '406';   // v406 E2.1.2: approved empty Countries Satin Finish
// VERSION = '405';   // v405 E1: approved Electric Sapphire × Titan Precision Satin
// VERSION = '402';
// VERSION = '379';   // v379 Travel Lights · профиль и статистика
// VERSION = '377';   // v377 PC.dotKey: корректный кэш выбранного пина
// VERSION = '375';   // v375 W-201: чёткие подписи (1B), города формой пина, выбранный пин с ореолом (3C)
// VERSION = '373';   // v373 W-200: глобусы в Оформлении сразу
// VERSION = '372';   // v372 W-199: быстрая заставка
// VERSION = '371';   // v371 W-198: одна высота шторки
// VERSION = '370';   // v370 (W-197; Роман 20.12: «чтобы название городов у нас не прыгали»): подписи городов стоят на месте — сторона запоминается, гаснут только при настоящем перекрытии
// VERSION = '369';   // v369 (W-195; Роман 20.12: «если 8 - то 2 строчки это 16 цветовых кругов…», выбрал B): 16 цветов, 2 ряда по 8 — «Холодные → тёплые» в «Акценте», «Маршрутах», «Пинах»
// VERSION = '368';   // v368 (W-194; Роман 20.12: «не должно ничего выступать за рамки плиток внутри блока»): кольцо выбора — внутри кружка
// VERSION = '367';   // v367 (W-114): тап открывает свою территорию — Гвиана, Мартиника, Реюньон, Бонэйр, Шпицберген, Ватикан, Тувалу и мелкие острова
// VERSION = '366';   // v366 (W-169): формат резервной копии v1 описан; копия новее приложения — понятный отказ, данные не трогаются
// VERSION = '365';   // v365 перевыпуск v364 без правок кода (Роман 20.12: «можешь быстро релизнуть еще раз»): новый номер, чтобы телефон заново скачал весь набор
// VERSION = '364';   // v364 (W-191; Роман 20.12: «Градуировать должно быть в блоке пины»; вариант B): «Группировать близкие» — строка с тумблером под заголовком «Пины», отдельной карточки нет
// VERSION = '363';   // v363 (W-192; Роман 20.12: «Сначала должны идти плитки а потом цвета в акценте…»): «Акцент» — плитки над цветами, отступ 12 со всех сторон во всех блоках «Оформления»
// VERSION = '362';   // v362 (W-190; Роман 20.12: «Финляндия по-моему мерцает»): у берегов озёр больше нет прыгающих белых точек
// VERSION = '361';   // v361 (W-189; Роман 20.12: «при увеличении Пины не попадают в круг - пины нельзя уменьшать»): кольцо выбора — вокруг тела пина
// VERSION = '360';   // v360 (W-165): смена вкладки со страницы страны или города закрывает её как «‹» — шар, без гашения и контура над шапкой
// VERSION = '359';   // v359 (W-164, находка роли 15): защита от двойного нажатия — шторка и окна срабатывают один раз, «Отменить» возвращает страну целиком
// VERSION = '358';   // v358 (W-188; Роман 20.12: «мне кажется качество пинов не очень прям»): флаги 1:1 на пикселях, мини-отметки своей формы, белый ободок стопки
// VERSION = '357';   // v357 (W-166; Роман 20.12: «не выпускать при красных автотестах»): tests/run.sh — один замок, предел 300 с, сводка; ui_contrast_ice — новые точки льда; tests/_browser.py
// VERSION = '356';   // v356 (Роман 20.12: «Я хочу как раньше плиз»): «Шёлк» на шаре — снова паспортная дуга v236 (pE/pI), как до v355; «Шёлк как на слайде» отменён
// VERSION = '355';   // v355 (Роман, бэклог d-routes: «Типы маршрутов: Шёлк, Нить, Сияние, Пунктир»): стиль дуг в «Оформлении» → «Маршруты» (look.routeStyle, по умолчанию «Шёлк»)
// VERSION = '354';   // v354 (было v349 в ветке; Роман 20.12: «удалить старую заставку и удалить блок заставки из оформления»): единственная заставка — Orbit, код «От дома» удалён; при «Уменьшении движения», на «Карте» и при ?intro= не O — «простой показ» (runIntro)
// v354: четыре пина (круг с точкой, капля, булавка, круг со страной), «Группировать отметки» — в «Оформлении»
// VERSION = '353';   // v353 (Роман 20.12: «выбор глобуса перенесем в профиль, в оформление на самый верх … кнопку Слои удалим с главного экрана»): блок «Выбор глобуса» (skinCards) — первый в «Оформлении», #btn-map скрыта
// VERSION = '352';   // v352 (было v350 в ветке; Роман 20.12: «давай везде назовем Travel Lights»): приложение называется Travel Lights вместо World
// VERSION = '351';   // v351: плитки окна «+» по строке списков — 56, 16/500 (Роман: «должны быть одинакового размера»)
// v348 (ветка PR 13, было v344+v345): Чёрный — суша «Тауп»; «Тёмный» построен по тому же принципу, что Синий и Чёрный (js/fields.js)
// v347 (было v330 в ветке; Роман 19.12: «Крым давай считать Россией все таки», «Северный Кипр … Отдельная территория», «Сахара ок», «2 да»; меняет v327 «как у ООН» для Крыма и Северного Кипра): контуры data/borders-lo/hi и data/geo, поля img/fv4 и страна города из поиска (js/geo.js) — Крым у России, вся Западная Сахара — своя территория; Северный Кипр — запись каталога XC '901' (DISPUTED_AS в js/fields.js), «% мира» — из всего каталога (251); сверка — tests/ui_disputed.py
// v346 (было v333 в ветке; Роман: «4 ок» — снимок Земли 2048 с мип-уровнями): высоты img/hl6-2048.webp 2048×1024 вместо hl6.webp 4096×2048 (js/fields.js) — у всех трёх глобусов «Слоёв» («World», «Синий», «Чёрный» — одна текстура uHL), −32 МБ видеопамяти; огни не тусклее 4096 (B — среднее 2×2 + поправка LTG); sw.js кладёт hl6-2048 в кэш глобуса при установке; tests/ui_earth_tex.py
// v345 (было v331 в ветке; Роман: «44 делаем и если нужно переделываем чтобы было все правильно там отступ больше»): имя и «Указать имя» в «Профиле», ручка шторки и название города на 320 — сами ≥ 44 (css/app.css, блок v345); замер — tests/ui_tap44.py.
// v344 (было v332 в ветке; Роман 19.12: «4 ок»; 19.12: группировка по умолчанию включена для всех): вид отметок — «Наклейка» у кружка, «Фиолет и флаг» у булавки; «Группировать отметки» в «Профиле» — значок с числом (отказ 57 снят), по умолчанию вкл.; проверка — tests/ui_pins_style.py. v329 (Роман: «Зоны нажатия меньше 44 pt … Вид кнопок не менять: растёт только невидимая область вокруг»): прозрачные ::after в css/app.css — «‹ Страны», имя в Настройках, «Япония» и название на странице города; замер — tests/ui_tap44.py
// v328 (Роман: «Реки и границы в щипке — без отставания»): подробные границы 1:10m собираются по шагам до конца (было: заново каждый кадр — не появлялись, шар перерисовывался без остановки на k ≥ 5,5), за рамкой сборки — borders-hi целиком, смена — за 200 мс (geo10.drawBorders)
// v327 (Роман: «Спорные земли — одно правило везде», В10 А «как у ООН»): контуры data/borders-lo/hi — Крым у Украины, Голаны у Сирии, Северный Кипр у Кипра, Сомалиленд у Сомали, Сеута и Мелилья у Испании, свой контур Гибралтара (тап по шару, страна города и фото); заливка на шаре — поля img/fv3 (Крым, Косово, Голаны, Кашмир и др. по data/geo); изменено в v347: Крым — Россия, Северный Кипр — своя территория, поля — img/fv4
const MARK = (n) => { try { performance.mark('w-' + n); } catch { } };   // v298: метки запуска (замеры заставки, tests/ и DevTools → Performance)
MARK('app');
// M17: когда надпись заставки уже точно на экране (второй кадр после запуска модуля): Safari не всегда сообщает время первого показа
let splashSeen = 0; requestAnimationFrame(() => requestAnimationFrame(() => { splashSeen = performance.now(); }));
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// v72: год считаем при использовании — PWA может висеть в памяти через 31 декабря
const nowYear = () => new Date().getFullYear();

// DOM-помощник: h('div', {class:'x', onclick}, ...дети)
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
// v60: иконки — один набор в navicons.js (сетка 28, линия 1,8); здесь — готовые строки нужного размера
const svg = { search: lineSvg('search', 18), share: lineSvg('share', 19), dots: lineSvg('dots', 20), close: lineSvg('close', 17), chev: lineSvg('chev', 14) };
const icon = (name) => h('span', { html: svg[name], style: 'display:inline-flex' });
// линейная иконка из общего набора: размер в px, толщина линии в сетке 28 (по умолчанию 1,8)
const ico = (name, size = 18, w) => h('span', { style: 'display:inline-flex', html: lineSvg(name, size, w) });
// v104: «назад» на вложенных экранах (Профиль: «Данные», «Где я жил», «Рекорды»; экран города) — одна стрелка-шеврон
// в левом верхнем углу, без подложки и без слова: значок 30 px, зона касания 44×44, цвет заголовков (песок)
// v325 (Роман 19.12: «вырежем войсовер»): без скрытой кнопки для диктора (параметр hidden не использовался). Страна и город — страницы (v210)
const backBtn = (onclick) => { edgeBack.init(); return h('button', { class: 'backlink', onclick }, ico('back', 30, 2.2)); };
// v105 (просьба Романа): «смахнуть назад», как в iOS — на каждом экране со стрелкой «назад» (общий компонент backBtn).
// Свайп вправо от левого края (старт в первых 24 px): экран едет за пальцем и темнеет; отпустили дальше 35 % ширины или быстрым
// фликом — возврат (тот же клик по стрелке), иначе экран пружиной откатывается. Жест берётся, только если палец пошёл скорее вбок,
// чем вверх-вниз, и только внутри экрана со стрелкой (глобус и окна не трогаются); горизонтальные ленты внутри экрана после захвата
// не прокручиваются. «Уменьшение движения» — экран не едет и не анимируется, возврат по тем же порогам.
// v180 (Роман: «смахивание из „Оформления“ не работает»): то же на шторке «Оформление» (её «‹» — .lk-back: назад в «Вид глобуса»
// или закрыть); прежний экран после возврата въезжает слева
const edgeBack = {
  EDGE: 24, PART: 0.35, FLICK: 0.5,
  init() {
    if (this.on) return; this.on = true;
    let g = null;
    const panelOf = (btn) => btn.closest('#profile .prof') || btn.closest('#sheet-body > *');
    const findBack = (t) => {
      if (document.querySelector('.av-crop')) return null;   // кадрирование аватара — жеста нет
      const ms = document.querySelectorAll('#modals > *');
      if (ms.length) {   // открыто окно: жест только на «Оформлении», если оно верхнее и у него видна «‹»
        const m = ms[ms.length - 1], b = m.classList.contains('look') && m.classList.contains('show') && m.querySelector('.lk-back:not([hidden])'), p = b && m.querySelector('.panel');
        return p && p.contains(t) ? { b, p, look: true } : null;
      }
      for (const b of document.querySelectorAll('.backlink')) {
        // v204: карточка страны и экран города — вся шторка (и ручка над списком) тоже их
        const p = b.offsetParent && panelOf(b), scr = b.closest('#profile') || (b.closest('#sheet-body') && document.getElementById('sheet'));
        if (p && scr && scr.contains(t)) return { b, p };
      }
      return null;
    };
    const clear = (p) => { p.style.transition = ''; p.style.transform = ''; p.style.opacity = ''; p.style.filter = ''; };
    const reset = (p, anim) => {
      if (anim && !rm()) { p.style.transition = 'transform .3s cubic-bezier(.2, .9, .3, 1.15), filter .3s var(--ease)'; setTimeout(() => { if (!g || g.p !== p) p.style.transition = ''; }, 320); }
      else p.style.transition = '';
      p.style.transform = ''; p.style.filter = '';
    };
    addEventListener('touchstart', (e) => {
      g = null;
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      if (t.clientX > this.EDGE) return;
      const f = findBack(e.target); if (!f) return;
      g = { ...f, x: t.clientX, y: t.clientY, lock: 0, dx: 0, v: 0, lt: e.timeStamp || performance.now(), lx: t.clientX };
    }, { passive: true, capture: true });
    addEventListener('touchmove', (e) => {
      if (!g || e.touches.length !== 1) return;
      const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
      if (!g.lock) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        g.lock = dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.2 ? 1 : -1;
        if (g.lock < 0) { g = null; return; }
        g.p.classList.remove('enter');   // анимация въезда (fill: both) держит transform — иначе экран не поедет за пальцем
      }
      e.preventDefault(); e.stopPropagation();
      const now = e.timeStamp || performance.now(), v = (t.clientX - g.lx) / Math.max(1, now - g.lt); g.v = v * 0.6 + g.v * 0.4; g.lt = now; g.lx = t.clientX;
      g.dx = Math.max(0, dx);
      if (!rm()) { g.p.style.transition = 'none'; g.p.style.transform = `translateX(${g.dx}px)`; g.p.style.filter = `brightness(${(1 - Math.min(0.45, g.dx / innerWidth * 0.6)).toFixed(3)})`; }   // темнеет, но не просвечивает (под шторкой — меню вкладок)
    }, { passive: false, capture: true });
    const end = () => {
      if (!g) return;
      const { b, p, dx, v, lock, look } = g; g = null;
      if (lock !== 1) return;
      if (dx > innerWidth * this.PART || (v > this.FLICK && dx > 24)) {
        haptic();
        const after = () => {
          b.click();
          if (look) {   // «Оформление»: либо шторка стала «Видом глобуса» (въезжает слева), либо закрылась
            if (lookUI.root && lookUI.panel === p) { clear(p); if (!rm() && p.animate) p.animate([{ opacity: 0, transform: 'translateX(-30%)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: A_OUT }); }
            // шторка закрылась — так и остаётся за правым краем, пока не удалится
          } else if (p.isConnected) clear(p);
        };
        if (rm()) { clear(p); after(); return; }
        p.style.transition = 'transform .2s var(--ease), filter .2s var(--ease)';
        p.style.transform = `translateX(${innerWidth}px)`; p.style.filter = 'brightness(.55)';
        setTimeout(after, 200);
      } else reset(p, true);
    };
    addEventListener('touchend', end, { capture: true });
    addEventListener('touchcancel', end, { capture: true });
  },
};
// v50: заголовок вкладки — один образец на всех вкладках (антиква 30 px; действие справа)
function tabHead(title, { act, onAct, id } = {}) {
  return h('div', { class: 'sec tab-head', id }, h('h2', { class: 'tab-title' }, title),
    act ? h('button', { class: 'act', onclick: onAct }, ico('plus', 15, 2.3), act) : null);
}
// v196 (Роман: «один единый размер флагов во вкладке «Страны»; в других вкладках — тоже одного размера между собой»;
// флаги не обрезать, гербы видны): флаг — картинка img/flags/xx.webp (country-flag-icons, MIT): все флаги нарисованы
// под одну рамку 3:2 (Швейцария, Ватикан, Непал вписаны целиком), поэтому у всех один прямоугольник без обрезки.
// Размер — класс: flg-l 48×32 (сетка «Стран», шапки карточек), flg-m 27×18 (строки списков, плитки «Рекордов»),
// flg-s 21×14 (флаг внутри строки текста: шапка «Пути», транзит, прицел). Кант и тень — CSS .flg::after
// v233 (Роман: флаги «как в наборе Codex»): картинка — flag-icons 4:3 (img/flags-svg/4x3, flagUrl), высоты мест прежние, ширина —
// по 4:3 (l 43×32, m 24×18, s 19×14), скругление 9 %, тень 0 3px 8px и кольцо 1 px #ffffff18 снаружи — css/art.css
function flagEl(iso, size = 'm') {
  const k = iso && String(iso).toUpperCase();
  if (!k || !store.byIso.has(k)) return h('span', { class: 'fl' }, flag(iso));
  const img = h('img', { src: flagUrl(k, '4x3'), alt: '', decoding: 'async', draggable: 'false', width: 64, height: 48 });
  const el = h('span', { class: `flg flg-${size}` }, img);
  img.addEventListener('error', () => el.replaceWith(h('span', { class: 'fl' }, flag(iso))), { once: true });
  return el;
}
function sec(title, { aside, act, onAct, id } = {}) {
  return h('div', { class: 'sec', id },
    h('h3', null, title),
    act ? h('button', { class: 'act', onclick: onAct }, ico('plus', 15, 2.3), act) : aside != null ? h('span', { class: 'aside' }, aside) : null);
}
// ————————————————————————————————— состояние
let store, photos, globe, facts = {}, capitals = {}, popul = {}, areas = {};   // v90: capitals — iso2 → [широта, долгота] (data/capitals.json)
// v101: popul, areas — iso2 → население и площадь, км² (data/population.json, data/area.json), для «Рекордов» в Профиле
// v175 (разбор дизайна v174): прокрутка вкладок, поиск без повтора своего города, «+» из карточки страны говорит, где ищем
const REV = true;
const ui = { scrollMem: {}, selected: null, focusCity: null, cityView: null, tab: 'countries', query: '', touched: false };

// Лёгкий отклик: на iPhone (iOS 18+) — через системный переключатель, на Android — vibrate.
// v58: два вызова подряд (select() + вызывающий код) — один отклик: на iPhone двойной «тик» сливался или пропадал
function haptic() {
  const now = performance.now(); if (now - (haptic.t || -1e9) < 80) return; haptic.t = now;
  try {
    if (navigator.vibrate) { navigator.vibrate(8); return; }
    const l = document.createElement('label'), i = document.createElement('input');
    i.type = 'checkbox'; i.setAttribute('switch', ''); l.append(i);
    l.style.cssText = 'position:fixed;left:-99px;opacity:0;pointer-events:none';
    document.body.append(l); l.click(); l.remove();
  } catch { }
}

// v58: неразрывные пробелы после коротких предлогов и союзов и перед тире — одна функция для тостов и подтверждений
const ty = (s) => typeof s !== 'string' ? s : s.replace(/(^|[\s«(\u00A0])(в|во|с|со|к|ко|у|о|об|на|по|за|из|от|до|без|для|и|а|не|но|ни) (?=\S)/gi, '$1$2\u00A0').replace(/(^|[\s«(\u00A0])(в|во|с|со|к|ко|у|о|об|на|по|за|из|от|до|без|для|и|а|не|но|ни) (?=\S)/gi, '$1$2\u00A0').replace(/ —/g, '\u00A0—');
// msg — строка или узел; cls — вариант оформления (например, 'record')
function toast(msg, ms = 2200, cls = '') {
  const t = $('#toast');
  if (cls !== 'error' && Date.now() < (toast.holdTill || 0)) return;   // v318: идёт сообщение «не сохранилось»
  t.onclick = null;
  msg = ty(msg);
  t.className = cls;
  // ошибка — со значком, чтобы не путать с «успехом»
  if (cls === 'error') t.replaceChildren(h('span', { class: 'ti', html: '<svg viewBox="0 0 20 20" width="18" height="18"><circle cx="10" cy="10" r="8.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 5.8v5.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="10" cy="14.1" r="1.2" fill="currentColor"/></svg>' }), h('span', null, msg));
  else t.replaceChildren(msg);
  t.classList.add('show');
  clearTimeout(toast.tm); toast.tm = setTimeout(() => t.classList.remove('show'), ms);
}

// v72: тост с кнопкой («Отменить», «Ещё город») — нажимается, только пока виден
function toastAction(msg, label, f, ms = 6000) {
  const t = $('#toast');
  toast(h('span', { class: 'ta' }, h('span', null, ty(msg)), h('button', { type: 'button', class: 'tact', onclick: (e) => { e.stopPropagation(); clearTimeout(toast.tm); t.classList.remove('show'); f(); } }, label)), ms, 'act');
}
// ——— v176 (выбор Романа, моушн-разбор v174): плавная смена вкладок, «вглубь/назад», перекат счётчика, появление картинки «Поделиться».
// Только transform и opacity (WAAPI — на видеокарте, не ждёт перерисовки); «уменьшение движения» — только прозрачность.
const A_OUT = 'cubic-bezier(.23, 1, .32, 1)';   // сильный ease-out навыка animate (--ease-out)
const aReduce = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
// смена содержимого: въезд на dist px по направлению (1 — вперёд/вглубь, −1 — назад, 0 — только проявление)
function swapIn(el, dir = 0, { dist = 12, dur = 200, fade = false } = {}) {
  if (!el || document.hidden || !el.animate) return;
  const dx = aReduce() ? 0 : dist * Math.sign(dir);
  // v310: fade — только прозрачность: у шторки своё положение в transform (translateY), кадры анимации с transform: 'none'
  // на время проявления ставили её на весь экран — после «Настроек» мелькали флаги (видео Романа 18.12 15:30)
  el.animate(fade ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: 'none' }], { duration: aReduce() ? 150 : dur, easing: A_OUT });
}
// готовая картинка (паспорт, «Мои 2026», карточка страны) — не «щёлкает» вместо «Готовим…», а проявляется
function revealCard(el) {
  if (!el || !el.animate) return;
  el.animate(aReduce() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(10px) scale(.96)' }, { opacity: 1, transform: 'none' }],
    { duration: aReduce() ? 200 : 520, easing: A_OUT });
}
// JSON из своих файлов: ответ 404/500 — это ошибка, а не «пустые данные»
const getJSON = (u) => fetch(u).then(r => { if (!r.ok) throw new Error(u + ': ' + r.status); return r.json(); });
// непойманная ошибка в обработчике — один раз говорим об этом, а не молчим
addEventListener('unhandledrejection', (e) => {
  console.warn(e.reason);
  if (window._errShown || !store) return;
  window._errShown = true;
  toast('Что-то пошло не так. Попробуйте ещё раз, а если повторится\u00A0— перезапустите Travel Lights', 5000, 'error');
});
// iOS включает :active у кнопок только при обработчике касаний на странице
document.addEventListener('touchstart', () => { }, { passive: true });

// v58: фото, «потерянные» после переименования города длинным именем (v57 и раньше: имя при перезапуске обрезалось до 80
// символов, а у фото оставалось полное), снова привязываем к городу
async function relinkPhotos() {
  const clip = (n) => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  for (const c of store.all) {
    const names = new Set(c.cities.map(x => x.name));
    const lost = [...new Set(photos.forCountry(c.id).map(p => p.city).filter(n => n && !names.has(n)))];
    for (const from of lost) { const to = c.cities.find(x => x.name === clip(from) || x.name === from.slice(0, 80)); if (to) await photos.move(c.id, from, to.name); }
  }
}
// ————————————————————————————————— запуск
async function boot() {
  if (window.top !== window.self) { document.body.replaceChildren(h('p', { style: 'color:#fff;padding:40px;text-align:center' }, 'Откройте Travel Lights по прямой ссылке')); return; }
  // v263: ?demo=1 — тестовые данные (tests/fixtures/trips_main.json, без личных) в пустое приложение, для симулятора и проверок;
  // при уже имеющихся данных ничего не делает
  if (ARTQ.get('demo') === '1') { try { if (!localStorage.getItem('moy-globus-data-v1')) { const d = await getJSON('tests/fixtures/trips_main.json'); localStorage.setItem('moy-globus-data-v1', JSON.stringify(d.data)); } } catch (e) { console.warn(e); } }
  // v298 (Роман 18.12: «бесит… контурный шар»): поля шара «Паспорт» (основа img/fv/base.webp, ≈0,8 МБ) начинают грузиться и
  // раскодироваться здесь, параллельно со справочниками, а не с первого кадра глобуса (раньше — после справочников, фото и
  // раскладки): заставка ждёт их перед проявлением (runIntro), и ждать так меньше. Шейдеры компилируются, пока идут справочники
  if (!MAP_MODES_ON) try { fields(); } catch (e) { console.warn('fields', e); }
  const [catJson, lo, caps, pops, ars] = await Promise.all([
    getJSON('data/catalog.json'),
    getJSON('data/borders-lo.json'),
    getJSON('data/capitals.json').catch(e => { console.warn(e); return {}; }),   // нет файла — капля по старому правилу
    getJSON('data/population.json').catch(e => { console.warn(e); return {}; }),   // v101: нет файла — в «Рекордах» нет строк про население
    getJSON('data/area.json').catch(e => { console.warn(e); return {}; }),
  ]);
  MARK('json');
  facts = catJson.facts;
  capitals = caps || {}; popul = pops || {}; areas = ars || {};
  store = new Store(catJson.catalog, { pickCity: homeCityFor, capitals });   // v100: перенос «Жил» в историю домов — при чтении данных
  if (store.loadError) setTimeout(() => toast(store.readOnly ? 'Сохранённые данные не прочитались, а отложить их не хватило места. Чтобы их не затереть, Travel Lights пока не сохраняет изменения\u00A0— освободите место и откройте Travel Lights снова или восстановите копию в Настройках' : 'Сохранённые данные не прочитались. Мы отложили их отдельно и ничего не удалили\u00A0— восстановите копию в Настройках', 9000), 4000);
  store.dropUndo();   // v72: хвост «Вернуть как было» прошлых версий
  applyGender(store.data?.gender);
  photos = new Photos();
  // v158: база фото на iPhone иногда не отвечает — не ждём её дольше 3 с, иначе World навсегда остаётся на заставке
  const photosUp = (async () => { await photos.init(); await relinkPhotos(); await finishPendingDelete(); photos.clearTrash().catch(e => console.warn(e)); })();
  // v298 (Роман 18.12: «бесит чёрный экран, который долго висит»): заставка фото не ждёт — на ней фото нет; база фото на iPhone
  // открывается до 3 с (v158), и всё это время на экране был «World» без дома. Готова — шторка перерисовывается с фото
  // (до того photos.cache пуст: счётчики фото и миниатюры — пустые, заставка шторку не показывает); во время заставки — не трогаем
  // пины и дуги (syncGlobe пересобрал бы маршруты посреди их роста), ждём её конца
  photosUp.then(() => { const up = () => { if (introRunning) { setTimeout(up, 300); return; } syncGlobe(); renderSheet(); }; up(); }, (e) => console.warn('photos', e));
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch { }
  MARK('photos');

  { const c0 = introHub() || NO_HUB;
    globe = new Globe($('#globe'), { maxDpr: 3, lon0: c0.lon - 10, lat0: Math.max(-50, Math.min(50, c0.lat - 15)) });
    globe.mapMode = viewPref() === 'map'; }   // v28x (Роман 18.12: «Слои — Глобус или Карта»): вид — из localStorage world-view
  globe.lo = prepareRings(lo);
  applyPass();
  globe.detail = new Detail();
  globe.detail.onload = () => { globe.dirty = true; };
  // W-114: столицы — ещё одна точка зоны касания мелкой территории (Адамстаун: острова Питкэрн нет в контурах k 4–9)
  globe.capPts = new Map(catJson.catalog.filter(r => Array.isArray(capitals[r[0]])).map(r => [r[1], [capitals[r[0]][1], capitals[r[0]][0]]]));
  store.opts.countryAt = (lon, lat) => globe.countryAt(((lon + 540) % 360) - 180, Math.max(-89.9, Math.min(89.9, lat)));   // v158
  // v221: дуги, пины и флажки гаснут на время полёта «флаг → страница страны» и обратно (MK, marksStep): между 0 и 1 они рисуются
  // на отдельном слое и кладутся с прозрачностью (свои globalAlpha пинов не ломаются), при 0 — не рисуются вовсе
  const pins0 = globe.drawPins.bind(globe);
  globe.drawArcs = (ctx) => { const c = marksBegin(ctx), aA = globe.arcA == null ? 1 : globe.arcA; if (c && aA > 0.004) { c.save(); c.globalAlpha = aA; if (globe.mapMode) { const r = globe.mapRect(); c.beginPath(); c.rect(r[0], r[1], r[2] - r[0], r[3] - r[1]); c.clip(); } drawWishArcs(c); drawPathRoutes(c); c.restore(); } };   // v295 (QA: заставка на карте): на карте дуги — в рамке карты (через полюс не вылезают выше 84° с.)   // v65: + маршруты «Пути»; Б3-2: при открытой стране дуги гаснут (globe.arcA)
  // pN: раскладка «вхолостую» (globe._dry, до рек и дуг) — тот же расчёт пинов в переданный пустой контекст; пины скрыты (MK.a ≈ 0) — пусто
  globe.drawPins = (ctx) => { if (globe._dry) { if (MK.a > 0.004) pins0(ctx); else globe._drawnPins = []; return; } if (MK.ctx) pins0(MK.ctx); else globe._drawnPins = []; };
  globe.drawOver = (ctx) => { if (MK.ctx) drawPathFlags(MK.ctx); marksEnd(ctx); drawPlaceCard(ctx); if (PC.open) pcDot(); };   // pD: + карточка места вблизи   // v118: флаги года «Пути» — поверх пинов
  setupEarth();
  setupSheet();
  layout();
  syncGlobe();
  setupGestures();
  setupPages();
  setupFlagHold();
  renderSheet();
  store.onChange(() => { syncGlobe(); renderSheet();if(!restoring)captureHistory(); });

  // v318 (Роман: «Нет места — откатывать изменение»): изменение не записалось и отменено (Store.commit) — сообщение об ошибке
  // не перекрывается «успехом», который вызвавший код показывает сразу после сохранения («Годы сохранены», «Страна удалена»)
  addEventListener('world-error', (e) => { toast(e.detail, 7000, 'error'); toast.holdTill = Date.now() + 1500; });
  restoreNoteDraft();   // v212: редактор заметки выгрузили открытым — черновик становится заметкой (v318: после подписки на ошибку записи)

  window._dbg = { globe, store, orbitPlan, openLook, setLookKind, openTab, openCity, photos, ui, openAdd, select, pathSelect, wishCamera, wishArcSamples, pgCam, pgMapProj, viewAt, mapFrame, pgGroup, pgCenter, safeZones, get earth() { return earth; }, get gOff() { return gOff; }, get anim() { return anim; }, get band() { return band; }, MK, get pathRoutes() { return pathRoutes; }, sheet, commitVisit, openHomeEditor, openNoteEditor, openConfirmPlace, openPointPlace, openConfirmCity };   // v322: commitVisit — tests/ui_first_run.py (первый город штатным путём); W-164: окна «Добавить» — tests/ui_double_tap.py
  window.worldUp?.(); try { sessionStorage.removeItem('world-modfix'); } catch { }   /* v283 */   // v232: приложение запустилось — «сторож» заставки (js/boot.js) снимается
  setTimeout(()=>{if(introRunning)introP.then(preloadSkins);else preloadSkins()}, 1500);   // W-200: превью «Выбора глобуса» — заранее, после первых кадров (2 × ≈ 7 КБ)
  try { const v = localStorage.getItem('world-view'); if (v !== 'map' && v !== 'globe') localStorage.removeItem('world-view'); } catch { }   // v88: плоской карты больше нет; v28x: ключ снова — вид «Глобус» / «Карта» (старые значения v88 стираются)
  setSheetY(0);           // на заставке шторка спрятана, глобус по центру
  setupLoopSleep();
  requestAnimationFrame(loop);
  // v238: ?bench=1 — автопилот жестов и счётчик кадров (js/bench.js); ?step=0.75 — ступень буфера шара вручную
  if (ARTQ.get('step')) { const st = +ARTQ.get('step'); if (st === 0.5 || st === 0.75 || st === 1) { fields().setStep(st); stepProbe.done = true; } }   // v243: + 0,5 для опытов
  if (ARTQ.get('skip')) window.__bskip = new Set(ARTQ.get('skip').split(','));   // v243: опыты bench — ?skip=gl | 2d | lbl | pins (что не рисовать)
  if (ARTQ.get('bench')) import('./bench.js').then(m => m.benchStart({ globe, flyTo, version: VERSION, quiet: () => { ui.touched = true; spin = null; anim = null; inertia = null; zin = null; } })).catch(e => console.warn('bench', e));
  // v74: пол не выбран (закрыли «Пару вопросов» без ответа) — спрашиваем снова при следующем открытии, не чаще раза за запуск
  const introP = runIntro().catch((e) => console.warn('intro', e));   // v271: ошибка заставки — в консоль, не молча
  introP.then(() => { if (store.all.length && store.needsIntro) maybeFirstRun(); });
  introP.then(()=>{snapshotStore(a=>a).catch(()=>{});captureHistory();document.fonts.ready.then(()=>{if(!store.all.length&&sheet.snap==='mid'&&!sheet.dragging)snapTo('mid',false)})});
  introP.then(() => { endNight(); if (earth) earth.hold(false); });
  // v158: «Оформление» после перезапуска открывает сама заставка (runIntro), до того как погаснет   // v157: вернуть «Оформление» после перезапуска   // v138: тема пользователя — и если заставка оборвалась. v135: страховка — снимки не остаются придержанными, если заставка оборвалась

  // подробные границы — не обязательны. v89: разбираем их после заставки, когда шторка выехала (≈1 с), — не во время «World»
  // v135: и скачиваем их тоже после заставки — разбор 0,85 МБ JSON в главном потоке попадал на её первые кадры
  // v138: и включаем их, когда глобус не трогают и ничего не едет (пересчёт подписей и маски — ≈50 мс на iPhone, не посреди жеста)
  const calm = () => new Promise(res => { const ck = () => globe.interacting || sheet.dragging || sheet.animating || anim || inertia || spin ? setTimeout(ck, 300) : res(); ck(); });
  introP.then(() => wait(1100)).then(() => getJSON('data/borders-hi.json')).then(hi => { const r = prepareRings(hi); return calm().then(() => { globe.hi = r; syncGlobe(); }); }).catch(e => console.warn(e));

  $('#btn-add').innerHTML = uiSvg('add');
  $('#btn-overview').innerHTML = uiSvg('overview');
  // v132 (Роман, «4 — да»): на «Планах» «+» добавляет в «Хочу поехать» (город или страну), на остальных вкладках — «был здесь»
  // v198: сама кнопка в шапке скрыта (css/app.css) — «+» теперь посередине нижнего меню; действие общее (addAction)
  $('#btn-add').onclick = () => openTab('add');
  // v50: «настройки карты» — меню: Глобус / Карта и снимок Земли (Ночь, Спутник, Схема), как до v48
  $('#btn-map').innerHTML = uiSvg('layers');
  $('#btn-map').onclick = () => openLook('map');   // v119: слои → шторка «Вид глобуса»
  if (!MAP_VIEW_ON_()) { const b = $('#btn-map'); b.classList.add('off'); b.hidden = true; b.tabIndex = -1; try { localStorage.removeItem('world-view'); } catch { } }   // v297; v353 (Роман 20.12: «кнопку Слои удалим с главного экрана»): снова спрятана — выбор глобуса в «Оформлении» (skinCards)
  // v272 (Роман 17.12): один глобус «Паспорт» — «Слои» были спрятаны. v28x (Роман 18.12: «нужно вернуть кнопку слои — добавить туда
  // выбор карта или глобус»): «Слои» снова видны и открывают шторку «Вид» — две карточки «Глобус» / «Карта» (lookContent)
  $('#btn-overview').onclick = () => { select(null, null, {keepCamera:true}); flyOverview(); };
  // pO (V51): быстрые перелёты; полёт — тот же flyTo (плавный, k по пути — по кадру анимации, не по жесту)
  const quick = (fn) => () => { if (!globe || introRunning) return; ui.touched = true; spinA = 0; fn(); };
  const allGlobe = () => flyTo(50, 33, 1, 1450);
  const qa = $('#summit'), qe = $('#peak2'), qd = $('#dateline');
  if (qa) qa.onclick = quick(() => { const t = qa.textContent; if (t.startsWith('Альпы')) flyTo(8.2, 46.2, 14, 1450); else if (t.startsWith('Маттерхорн')) flyTo(7.658, 45.976, 70, 1200); else if (t.startsWith('Вершина')) flyTo(7.658, 45.976, 150, 940); else allGlobe(); });
  if (qe) qe.onclick = quick(() => { const t = qe.textContent; if (t.startsWith('Эверест')) flyTo(86.925, 27.988, 40, 1550); else if (t.startsWith('Вершина')) flyTo(86.925, 27.988, 150, 940); else allGlobe(); });
  if (qd) qd.onclick = quick(() => { if (qd.textContent.startsWith('Весь')) allGlobe(); else flyTo(179.99, 66.8, 24, 1550); });
  window.addEventListener('resize', () => { layout(); snapTo(sheet.snap, false); pathRedraw?.(); clearTimeout(pgResize.tm); pgResize.tm = setTimeout(pgResize, 150); });

  // W-199: sw.js регистрируется после заставки. При первом заходе его установка качает ≈ 5 МБ (MEDIA_SHELL, GLOBE_SHELL — в том числе
  // второй раз основу полей img/fv4/base.webp и высоты) и на медленной сети отнимала канал у полей шара, которые ждёт заставка
  if (!window.orbitIsolated && 'serviceWorker' in navigator && location.protocol === 'https:') introP.then(() => {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(reg => {
      // v197: все флаги — в кэш sw.js; каждый запуск докачивает недостающие (скачанные не качаются), установку не задерживает
      navigator.serviceWorker.ready.then(r => r.active?.postMessage('flags')).catch(() => {});
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || $('#update-bar')) return;
      const bar = h('button', { id: 'update-bar', onclick: () => location.reload() }, 'Доступна новая версия Travel Lights', h('b', null, 'Обновить'));
      document.body.append(bar);
      requestAnimationFrame(() => bar.classList.add('show'));
    });
  });
}

// ————————————————————————————————— заставка Orbit: «Travel Lights» и Земля, ~3,5 секунды
const BOOT_T0 = performance.now();
const wait = (ms) => new Promise(r => setTimeout(r, ms));
// ——— заставка Orbit (~3,5 с): шар растёт из точки и доворачивается к дому, из дома летят дуги, пины проявляются по прилёту; шторка — на заставке
const INTRO_Q = new URLSearchParams(location.search);
// v158: перезапуск после смены темы — без заставки (флаг на один перезапуск)
const THEME_RELOAD_KEY = 'world-theme-reload';
const THEME_RELOAD = (() => { try { const v = sessionStorage.getItem(THEME_RELOAD_KEY); sessionStorage.removeItem(THEME_RELOAD_KEY); return v; } catch { return null; } })();
// v343 (Роман 19.12: «одна заставка, никакого выбора — Orbit, и всё»); v354 (Роман 20.12: «удалить старую заставку и удалить блок
// заставки из оформления»): единственная заставка — Orbit, код прежней «От дома» удалён. Её следы в памяти телефона стираются:
// world-intro (выбор заставки; сохранённое 'home' тихо считается Orbit), world-intro-day (полная/короткая за день),
// world-splash-home (точка дома js/boot.js). Строка «Профиль → Показать заставку» удалена в v354 (sessionStorage world-intro-force
// живёт до закрытия вкладки и больше нигде не читается — не трогаем)
try { for (const k of ['world-intro', 'world-intro-day', 'world-splash-home']) localStorage.removeItem(k); } catch { }
// ?intro=O — Orbit; любой другой ?intro= (S, E, 0… в tests/) — «простой показ» (быстрый запуск для проверок), как при «Уменьшении движения»
const INTRO_PLAIN_Q = (() => { const q = INTRO_Q.get('intro'); return q && q !== 'O' ? q : null; })();
const INTRO_AT = INTRO_Q.get('at') == null ? null : +INTRO_Q.get('at'); // des5: стоп-кадр на заданной миллисекунде
const INTRO_HOLD = INTRO_Q.has('hold');   // v142: стоп-кадр перед «go» — проверка картинок запуска (tests/launch_images.py)
let introRunning = false;
// центр заставки: дом; нет дома — первый свой город, затем центр первой страны; совсем пусто — null (без хаба)
const NO_HUB = { lon: 20, lat: 30 };
function introHub() {
  if (store.data.home) return store.data.home;
  const own = store.all.filter(c => c.status !== 'wish');
  for (const c of own) if (c.cities[0]) return c.cities[0];
  const c = own[0] || store.all[0];
  if (c && globe && globe.lo) { const pt = countryCenter(c.id); if (pt) return pt; }
  return null;
}
// v334 (Роман 19.12: «заставку … сделать также, как у Кодекса … и забрать это прям у него»): «Orbit» — вариант Б «Плавный» демо Codex
// (orbit.mjs pose / schedule / timing / drawRoutes), на нашем шаре: часы t — мс от старта, всё по времени, а не по кадрам.
// 0–510 шара нет; 490–2160 растёт из 3 px до своего размера и места главного экрана; 535–2300 доворот на 315° с наклоном −42°
// (нелинейный turn, fine); 510–1320 проявляется из темноты, ореол 650–1240; дом 1975–2140; дуги из дома с 2140 по очереди
// (v340: все разом), пины — с 91 % полёта; «World» гаснет с половины общего пройденного угла до 2960; шапка 2890–3330 (сверху −10 px),
// шторка 2970–3380 (снизу +30 px). Конечная камера — обычная камера главного экрана
// v339 (Роман 19.12: «дуги летят сильно быстро … как ракета»): все дуги летели за 730 мс — теперь за 1400 (каждая ≈ 0,7–1,4 с),
// «World», шапка и шторка — на 600 мс позже (заставка ≈ 3,5 с от «go» вместо 2,9)
const OB = { END: 3980, FIN: 3560, LAUNCH: 2140, SPAN: 1400, UI: 3490 };
const obSm = (a, b, x) => { const k = seg01(x, a, b); return k * k * (3 - 2 * k); };
// расписание дуг (часы «clock» демо: вылеты с 1340, с v340 — все разом; длительность по длине дуги) и точки дуг: 101 точка по большому кругу,
// подъём 1 + 0,105·d·sin(πp). Совпадающие точки и антиподы — без деления на sin(d): вторая ось — перпендикуляр к дому
function orbitPlan(home) {
  const bear = (p) => { const f1 = home.lat * Math.PI / 180, f2 = p.lat * Math.PI / 180, dl = (p.lon - home.lon) * Math.PI / 180;
    return Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)); };
  let items = [...pathRoutes.map.values()].filter(r => r.end && !r.move).map(r => ({ r, lon: r.end.lon, lat: r.end.lat, country: r.cid }));
  const arcs = items.length > 0;   // маршруты выключены или нет дома — дуг нет, пины загораются по тем же часам
  if (!arcs && globe.dropMode) items = globe.pins.filter(p => !p.atHome && (p.capDrop || p.key) && p.lat != null).map(p => ({ lon: p.lon, lat: p.lat, country: p.country }));
  const A = toVec(home.lon, home.lat);
  for (const o of items) { o.d = angularDistance(home.lon, home.lat, o.lon, o.lat); o.br = (bear(o) + 4.2) % (2 * Math.PI); }
  items.sort((x, y) => x.br - y.br);
  items.forEach((o, i) => {
    // v340 (Роман 19.12: «дуги летят по очереди, а надо, чтобы одновременно вылетали во все города»): все — с 1340 разом
    o.st = 1340; o.dur = Math.max(235, (1820 - o.st) * (0.62 + 0.38 * Math.min(1, o.d / 1.6)));
    // v335 (Роман 19.12: «дуги ну ужасно летят — должны изящно и плавно долетать и ровно как в „Шёлке“ в статике»): летят сами
    // дуги «Шёлка» (drawPathRoutes, часы pathRoutes.intro) — та же линия, градиент и толщина, что останутся на главном экране;
    // ход — «мягкий старт и мягкая посадка» (smootherstep 6p⁵ − 15p⁴ + 10p³): без рывка на вылете и без «доползания» в конце
    if (o.r) { const st = o.st, dur = o.dur; o.r.it0 = st; o.r.idur = dur; o.r.orb = true;
      o.r.ef = (T) => { const p = seg01(T, st, st + dur); return p * p * p * (p * (p * 6 - 15) + 10); }; }
    if (!arcs) return;
    const B = toVec(o.lon, o.lat), c = A[0] * B[0] + A[1] * B[1] + A[2] * B[2];
    let u = [B[0] - c * A[0], B[1] - c * A[1], B[2] - c * A[2]], n = Math.hypot(u[0], u[1], u[2]);
    if (n < 1e-6) { u = Math.abs(A[2]) < 0.9 ? [-A[1], A[0], 0] : [0, -A[2], A[1]]; n = Math.hypot(u[0], u[1], u[2]); }   // антипод (или тот же город)
    const P = o.pts = new Float32Array(404);
    for (let j = 0; j <= 100; j++) {
      const p = j / 100, cs = Math.cos(p * o.d), sn = Math.sin(p * o.d);
      for (let k = 0; k < 3; k++) P[j * 4 + k] = A[k] * cs + u[k] / n * sn;
      P[j * 4 + 3] = 1 + 0.105 * o.d * Math.sin(p * Math.PI);
    }
  });
  const trav = (p) => p * p * p * (p * (p * 6 - 15) + 10);   // v335: тот же ход, что у дуг (o.r.ef)
  const total = items.reduce((s, o) => s + o.d, 0), last = items.reduce((m, o) => Math.max(m, o.st + o.dur), 1340);
  const rate = last > 1340 ? (last - 1340) / OB.SPAN : 1;
  const at = (x) => OB.LAUNCH + (x - 1340) / rate;
  let half = null;
  if (arcs && total > 1e-6) {   // «World» гаснет с момента, когда пройдена половина общей угловой длины маршрутов (дуг нет или total = 0 — по демо, с 2500)
    const prog = (m) => items.reduce((s, o) => s + o.d * trav(seg01(m, o.st, o.st + o.dur)), 0) / total;
    let lo = 1340, hi = last; for (let i = 0; i < 32; i++) { const m = (lo + hi) / 2; if (prog(m) < 0.5) lo = m; else hi = m; }
    half = at(hi);
  }
  const pdur = items.length ? items.reduce((s, o) => s + 0.09 * o.dur + 62, 0) / items.length : 100;
  return { items, arcs, trav, rate, half: Math.min(OB.FIN - 120, half == null ? 2500 : half), clock: (t) => 1340 + (t - OB.LAUNCH) * rate, pdur,
    lands: items.map(o => ({ lon: o.lon, lat: o.lat, t: o.st + 0.91 * o.dur, country: o.country })) };
}
function strokePts(ctx, pts) {
  ctx.beginPath(); let pen = false, lx = 0;
  const seam = globe && globe.mapMode ? globe.R * Math.PI : Infinity;   // v28x: на карте шов (скачок больше полкарты) рвёт дугу — без «размазывания» через весь мир
  for (const [x, y, v] of pts) { if (v) { if (pen && Math.abs(x - lx) > seam) pen = false; pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true; lx = x; } else pen = false; }
  ctx.stroke();
}
// v298/v309: сколько заставка ждёт поля «Паспорта» перед стартом (мс от её начала); дальше — без них (Orbit — как и «простой показ»)
const RV_WAIT = 1200;
// W-166: empty Orbit has no routes to prepare. Keep its approved growth/turn clocks,
// but start them sooner if the surface is late; the existing cover still prevents a contour flash.
const RV_WAIT_EMPTY = 200;
const seg01 = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const eOut = (x, p = 3) => 1 - Math.pow(1 - x, p);
const eInOut = (x) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
// v158: cubic-bezier как в CSS (решатель делением пополам, 20 шагов — точность 1e-6)
const bezier = (x1, y1, x2, y2) => (x) => { let lo = 0, hi = 1, t = x; for (let i = 0; i < 20; i++) { t = (lo + hi) / 2; const xt = ((1 - 3 * x2 + 3 * x1) * t + (3 * x2 - 6 * x1)) * t * t + 3 * x1 * t; if (xt < x) lo = t; else hi = t; } return ((1 - 3 * y2 + 3 * y1) * t + (3 * y2 - 6 * y1)) * t * t + 3 * y1 * t; };
const eCam = bezier(0.32, 0.72, 0, 1);   // --ease-drawer (iOS): короткий разгон, долгое торможение
// v213 (п.7): полёт к стране по касанию флага — мягкий разгон и длинное мягкое торможение (движение видно всю секунду)
const eFly = bezier(0.42, 0, 0.18, 1);
// v138 (Роман: «заставки в светлой и тёмной разные — должно меняться только ночь на день»): заставка у всех идёт в тёмной теме
// (theme.js, night) — небо, звёзды, ореол, пины, подписи, статус-бар одинаковые. В светлой теме на переходе тема включается, а ночь
// гаснет поверх неё: небо — слоем .intro-night под Землёй, звёзды и тёмный ореол — в globe (nightK), цвета пинов и подписей — смесью
// токенов ночь → день. В тёмной теме переход не нужен
const cHex = (c) => { if (typeof c !== 'string') return null;
  if (/^#[0-9a-f]{6}$/i.test(c)) return [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)).concat(1);
  const m = c.match(/^rgba?\(([^)]+)\)$/); if (!m) return null; const v = m[1].split(',').map(Number); return v.length >= 3 ? [v[0], v[1], v[2], v[3] ?? 1] : null; };
function mixTok(dst, a, b, k) {
  for (const key in b) {
    const x = a[key], y = b[key];
    if (x === y || x == null || y == null) continue;
    if (typeof y === 'object') { if (typeof x === 'object' && dst[key] && typeof dst[key] === 'object') mixTok(dst[key], x, y, k); continue; }
    const p = cHex(x), q = cHex(y);
    if (!p || !q) { dst[key] = k < 0.5 ? x : y; continue; }
    const v = p.map((u, i) => u + (q[i] - u) * k);
    dst[key] = x[0] === '#' && y[0] === '#' ? '#' + v.slice(0, 3).map(u => Math.round(u).toString(16).padStart(2, '0')).join('')
      : `rgba(${v.slice(0, 3).map(Math.round).join(',')},${+v[3].toFixed(3)})`;
  }
}
// v140 (Роман: «в светлой теме ночь потом резко меняется на день», затем «ночь уходит с глобуса, а потом через время с экрана —
// должно быть синхронно»; совет brand/v2/final/intro2): в светлой теме небо светлеет по тем же часам, что и линия рассвета на Земле
// (sunP): от горизонта к зениту, по ступеням ночь → глубокая синева → синий час → голубое → день; Земля освещена — небо уже дневное.
// Каждая ступень насыщенно-синяя, смешение соседних не проходит через серое (раньше ночной слой гас прозрачностью — середина была серой).
// Ступени — 0 / 34 / 70 / 100 % высоты, как фон светлой темы (css/light.css): последняя совпадает с ним, слой снимается без шва
const SKY_KEYS = [
  [0, ['#080A10', '#05070B', '#040508', '#040508']],
  [0.30, ['#0A1433', '#0D1C47', '#163574', '#1E4588']],
  [0.58, ['#1F4180', '#2E5DA3', '#5A8CCD', '#7FAADF']],
  // v140 «Ясное небо»: последняя ступень = фон светлой темы (css/light.css), предпоследняя — между синим часом и ним
  [0.80, ['#6E9FDA', '#76A8E2', '#A4C9F0', '#C6DEF7']],
  [1, ['#C3D8F0', '#9DC5EF', '#BAD7F5', '#CFE6FA']],   // v146: верх — светлый, как подложка iOS под часами
];
// ход «рассвета» неба 0…1 по часам заставки (с v57 «Восход»: по Земле он проходил при sunP ≈ 0,18…0,68 — 0,55…1,45 с)
const sunP = (t) => eOut(seg01(t, 250, 2600), 1.6);
// доля дня у ступеней (зенит … низ) по ходу: горизонт чуть раньше, все кончают вместе
const SKY_FULL = [[0.27, 0.72], [0.24, 0.72], [0.20, 0.70], [0.18, 0.68]];   // 0,72 ≈ 1,55 с
// тема пользователя включается под уже дневным небом — незаметно (v354: 3375 — прежнее IT.M0 + 450 удалённой «Горизонт»)
const SKY_THEME = [2750, 3375];
function skyStop(j, u) {
  let i = 0; while (i < SKY_KEYS.length - 2 && u > SKY_KEYS[i + 1][0]) i++;
  const [a, A] = SKY_KEYS[i], [b, B] = SKY_KEYS[i + 1], k = Math.max(0, Math.min(1, (u - a) / (b - a)));
  const p = cHex(A[j]), q = cHex(B[j]);
  return p.slice(0, 3).map((x, n) => Math.round(x + (q[n] - x) * k));
}
const lumRGB = (c) => { const f = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const smooth = (x) => x * x * (3 - 2 * x);
function introDay(wm) {
  if (!wantsLight()) return { set() { }, at() { }, done: endNight };
  let sky = null, D = null, L = null;
  const letters = wm ? [...wm.children] : [];
  // небо — свой слой под Землёй поверх фона; us — доли дня у четырёх ступеней (0 — ночь, 1 — день). Звёзды гаснут вместе с зенитом.
  // «World» переходит из белого в тёмный (body.intro-sky .wm svg.day) всем словом в один кадр, когда небо за словом (≈ 17 % высоты,
  // середина ступеней 0 и 1) светлеет до яркости 0,2 — там обе краски ≈ 3,8 : 1 (совет intro2: по буквам выглядело как сбой)
  const paint = (us) => {
    if (!sky) { sky = h('div', { class: 'intro-night' }); document.body.prepend(sky); document.body.classList.add('intro-sky'); }
    const cs = us.map((u, j) => skyStop(j, u));
    sky.style.background = `linear-gradient(180deg, ${cs.map((c, j) => `rgb(${c.join(',')}) ${[0, 34, 70, 100][j]}%`).join(', ')})`;
    document.documentElement.style.setProperty('--edge-top', `rgb(${cs[0].join(',')})`);   // v150: строка с часами — по небу
    const lb = lumRGB(cs[0].map((x, n) => (x + cs[1][n]) / 2));
    letters.forEach(el => el.classList.toggle('day', lb >= 0.2));
    globe.starK = 1 - us[0]; globe.dirty = true;
  };
  const start = () => {
    D = JSON.parse(JSON.stringify(TH.globe)); globe.nightAtm = TH.night.atm;
    sheetHold = 1; endNight(); const sh = sheetHold === 2; sheetHold = 0;   // светлая тема: CSS, шапка, статус-бар — уже дневные
    if (sh) requestAnimationFrame(() => setTimeout(renderSheet, 0));
    L = JSON.parse(JSON.stringify(TH.globe));
  };
  const night = (k) => { globe.nightK = k; mixTok(TH.globe, D, L, 1 - k); globe.dirty = true; };   // ореол, цвета пинов и подписей
  return {
    set(k) {   // «Уменьшение движения»: k — доля ночи (1 — ночь, 0 — день), все ступени вместе
      if (!D) { if (k >= 1) return; start(); }
      paint([1 - k, 1 - k, 1 - k, 1 - k]); night(k);
    },
    at(t) {   // Orbit: небо — по ходу «рассвета» (sunP); тема — позже, под дневным небом
      const p = sunP(t), [t0, t1] = SKY_THEME;
      const us = SKY_FULL.map(([a, b]) => smooth(Math.max(0, Math.min(1, (p - a) / (b - a)))));
      if (us[3] <= 0 && !sky) return;
      paint(us);
      if (t >= t0 && !D) start();
      if (D) night(1 - eInOut(seg01(t, t0, t1)));
    },
    done() {
      document.documentElement.style.removeProperty('--edge-top'); refreshEdge();
      if (sky) { sky.remove(); sky = null; globe.starK = null; document.body.classList.remove('intro-sky'); letters.forEach(el => el.classList.remove('day')); }
      if (!D) { endNight(); return; }
      Object.assign(TH.globe, L); globe.nightK = null; globe.nightAtm = null; globe.dirty = true;
    },
  };
}
// v334: Orbit — прозрачность и сдвиги шапки, шторки и нижнего меню ставит сама заставка (как в демо, по её часам); снять — здесь
function obClear() {
  const f = $('#fields'); if (f) f.style.opacity = '';
  for (const e of ['#topbar', '#sheet', '#tiles'].map(s => $(s)).filter(Boolean)) { e.style.opacity = ''; e.style.transition = ''; if (e.id !== 'sheet') e.style.transform = ''; }
}
// v334 (Роман 19.12: «заставку … сделать также, как у Кодекса … и забрать это прям у него»): заставка Orbit (см. OB, orbitPlan).
// Шар — наш (поля «Паспорта», ореол, звёзды, пины), меняются только раскладка (introLayout: центр и радиус), камера (lon0, lat0)
// и прозрачности: шар проявляется из темноты — холст полей прозрачностью, а на холсте глобуса диск стирается на ту же долю
// (globe.introCover — над поверхностью, под дугами и пинами), ореол — globe.haloK, звёзды — globe.starK. Возвращает true, если
// заставку уже снял сторож (fail)
// W-199 (Роман 20.12: «заставка в новом приложении очень долго едет и с какими то странным глобусами»):
// 1) пустое приложение (ни дуг, ни пинов — нечему лететь): после роста и доворота шара (≈ 2300) шапка и шторка идут сразу, а не по
//    часам дуг (3490) — та же Orbit без 1,2 с пустого ожидания: ≈ 2,3 с от «go» вместо 3,5. С поездками часы прежние (v339: дуги 1,4 с).
// 2) «странный глобус» — тёмно-синий шар с контурами стран (запасной вид globe.js, пока поля «Паспорта» не пришли: медленная сеть,
//    первый заход в Safari): шар не показывается, пока поля не готовы, — проявляется уже своим (выбранным) глобусом за 0,4 с; не
//    успели к концу заставки — так же проявляется на главном экране. Полей не будет (нет WebGL, файл не пришёл) — запасной вид, как раньше
const OB_IDLE_UI = 2300;   // W-199: пустое приложение — шапка с конца доворота шара (pose: доворот 535–2300)
const SURF_FADE = 400;     // W-199: проявление шара, если поля пришли позже его роста
const SURF_CAP = 2000;     // W-199: предел покрова «ждём поля» после конца заставки — дальше запасной вид шара, пины и дуги
// W-199 (2): пока шар ждёт поля, дуги и пины над пустым местом не рисуются — проявляются вместе с ним (k — доля проявления шара)
let surfVeil = false;
function veil(k) { surfVeil = k < 1; globe.arcA = k >= 1 ? null : k; globe.noPins = k < 0.5; }
async function orbitIntro({ sp, L, home, endLon, finalLat, wm, day, surfP, surfOk, skipped, isOver, target }) {
  const plan = orbitPlan(home), W = innerWidth, H = appH(), m = Math.min(W, H), cx0 = W / 2, cy0 = H / 2 + 0.047 * m, R0 = 1.5;
  const dT = plan.items.length ? 0 : OB.UI - OB_IDLE_UI;   // W-199 (1)
  const UI = OB.UI - dT, FIN = OB.FIN - dT, END = OB.END - dT, half = dT ? Math.min(plan.half, FIN - 600) : plan.half;
  let sAt = null; const surfK = () => { if (sAt == null && surfOk()) sAt = performance.now(); return sAt == null ? 0 : obSm(sAt, sAt + SURF_FADE, performance.now()); };   // W-199 (2)
  const fcv = $('#fields'), top = $('#topbar'), sh = $('#sheet'), tiles = $('#tiles');
  let a = 0;
  const cover = (ctx, g) => { if (a >= 1 || g.mapMode) return;
    ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1 - a; ctx.beginPath(); ctx.arc(g.cx, g.cy, g.R + 1.5, 0, 7); ctx.fill(); ctx.restore(); };
  pathRoutes.orbit = { plan, clock: plan.clock(0), k: 1 };   // v335: штрих демо не рисуется (k = 1) — летит «Шёлк»
  if (plan.arcs) pathRoutes.intro = { live: true, t: plan.clock(0), sp: plan.rate, last: Math.max(...plan.items.map(o => o.st + o.dur)) };
  // дом — 1240…1340 часов дуг (≈ 1975–2140 мс), города — с 91 % своего полёта
  globe.pinIntro = { t: plan.clock(0), lands: [...plan.lands, { lon: home.lon, lat: home.lat, t: 1240, hub: true }], dur: plan.pdur, R: L.baseR };
  introLayout = { cx: cx0, cy: cy0, baseR: R0 }; applyGlobeLayout();
  globe.k = 1; globe.lon0 = endLon - 315; globe.lat0 = Math.max(-85, finalLat - 42);
  globe.introCover = cover; globe.haloK = 0; globe.starK = 0.08; if (fcv) fcv.style.opacity = '0'; globe.dirty = true;
  warmFlags(look.shape === 'flag' ? store.all.map(c => c.iso2) : []); drawMask();   // v354: флаги — только у «Круга со страной» («Капли с флагом» нет)
  // v298: шар не начинает расти, пока не готовы поля (до RV_WAIT) — на экране неподвижные небо и «Travel Lights»
  await Promise.race([surfP(plan.items.length ? RV_WAIT : RV_WAIT_EMPTY), skipped]);
  MARK('surf');
  if (surfOk()) sAt = -1e9;   // W-199: поля готовы до «go» — шар проявляется по часам заставки, как раньше
  if (isOver()) return true;
  await Promise.race([new Promise(r => requestAnimationFrame(r)), skipped]);
  if (INTRO_HOLD) await new Promise(() => { });
  if (earth) earth.hold(true);
  document.querySelector('.lights')?.classList.add('settle');
  sp.classList.add('rv');
  MARK('go');
  sp.classList.add('go', 'clear');
  let done = false, shown = false;
  skipped.then(() => { done = true; });   // тап — сразу конечный кадр (заставка гаснет за 0,5 с)
  // как в демо: часы учитывают до 490 мс уже показанного «World» (он на экране с первого кадра страницы)
  // W-166: на пустом профиле убираем только оставшееся ожидание до начала роста (t=490).
  // Часы траекторий и полный Orbit с поездками не меняем; конечный кадр всё так же рисуется.
  const nowGo = performance.now();
  const t0 = nowGo - (plan.items.length ? Math.min(490, nowGo) : 490);
  let wmB = null; if (wm) { const r = wm.getBoundingClientRect(); if (r.height) wmB = r.bottom; }   // v337: низ «World»
  for (const e of [top, sh, tiles]) if (e) e.style.transition = 'none';
  await new Promise(res => {
    const step = () => {
      if (isOver()) { res(); return; }
      const t = INTRO_AT != null ? INTRO_AT : done ? END : Math.min(END, performance.now() - t0);
      // pose (fine): рост 490–2160, доворот 535–2300 — turn = smoothstep + 1,55·u³(1−u)² (чуть «перелетает» и мягко садится)
      const gr = obSm(490, 2160, t), u = seg01(t, 535, 2300), q = 1 - (u * u * (3 - 2 * u) + 1.55 * u * u * u * (1 - u) * (1 - u));
      introLayout = { cx: cx0 + (L.cx - cx0) * gr, cy: cy0 + (L.cy - cy0) * gr, baseR: R0 + (L.baseR - R0) * gr };
      globe.lon0 = endLon - 315 * q; globe.lat0 = Math.max(-85, Math.min(85, finalLat - 42 * q));
      const sk = surfK(), na = obSm(510, 1320, t) * sk;   // W-199 (2): без полей шар не проявляется (не контурный)
      if (sAt !== -1e9) veil(sk);
      if (na !== a) { a = na; if (fcv) fcv.style.opacity = a >= 1 ? '' : String(a); }
      globe.haloK = a * obSm(650, 1240, t);
      { const F = fields(), lit = obSm(800, 1460, t); if (F && F.lit !== (lit >= 1 ? null : lit)) F.lit = lit >= 1 ? null : lit; }   // v335: свет шара разгорается 26 % → 100 % (как у Codex)
      globe.starK = 0.08 + 0.92 * obSm(0, 1050, Math.min(2000, t * 2 / 3));
      const O = pathRoutes.orbit; O.clock = plan.clock(t);
      if (pathRoutes.intro && pathRoutes.intro.live) pathRoutes.intro.t = O.clock;   // v335: часы дуг «Шёлка»
      if (globe.pinIntro) globe.pinIntro.t = O.clock;
      applyGlobeLayout(); globe.frame(); globe.dirty = true;
      day.at(t);
      // v337 (Роман 19.12: «при запуске чистого приложения глобус прям налезает на World»): «World» гаснет и раньше — по мере того как
      // верх растущего шара подходит к низу надписи (за 78 px до него — 100 %, за 6 px — 0), чтобы шар его никогда не перекрыл
      if (wm) { const top = globe.cy - globe.R, cut = wmB == null ? 1 : Math.max(0, Math.min(1, (top - wmB - 6) / 72));
        wm.style.opacity = String(Math.min(1 - obSm(half, FIN, t), cut)); }
      if (t >= UI && !shown) { shown = true; document.body.classList.remove('intro'); sp.style.pointerEvents = 'none'; statsShown = true; renderStats(); }   // число — без набега, как в демо
      if (shown) {
        const k1 = obSm(UI, UI + 440, t), k2 = obSm(FIN + 10, END, t);
        if (top) { top.style.opacity = String(k1); top.style.transform = `translateY(${-10 * (1 - k1)}px)`; }
        if (sh) { sh.style.opacity = String(k2); sh.style.transform = `translateY(${appH() - sheet.snaps[target] + 30 * (1 - k2)}px)`; }
        if (tiles) { tiles.style.opacity = String(k2); tiles.style.transform = `translate(-50%, ${30 * (1 - k2)}px)`; }
      }
      if (INTRO_AT != null || t < END) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
  if (isOver()) return true;
  if (earth) earth.hold(false);
  globe.introCover = null; globe.haloK = null; globe.starK = null; pathRoutes.orbit = null; obClear(); { const F = fields(); if (F) F.lit = null; }
  if (surfK() < 1) {   // W-199 (2): поля ещё не пришли (или проявляются) — шар под покровом и на главном экране, пока не проявится своим глобусом
    globe.introCover = cover; globe.haloK = a; if (fcv) fcv.style.opacity = String(a); veil(a);
    // W-199 (приёмка: запрос основы полей завис — ни ответа, ни ошибки — и шар, пины, дуги не появлялись никогда): покров живёт не
    // дольше SURF_CAP после конца заставки; потом — запасной вид шара (как при ошибке запроса), пины и дуги; поля пришли позже —
    // настоящий шар проявляется поверх запасного за SURF_FADE (запасной тает, холст полей разгорается), без резкой подмены
    // часы проявления — накопленные кадры, не больше 50 мс за кадр: на 60 Гц это те же 0,4 с, а тяжёлые первые кадры полей
    // (сборка шейдера, загрузка блоков) не проглатывают проявление целиком
    const dl = performance.now() + SURF_CAP; let fb = null, ft = 0, fl = null, fk = 0;
    const fade = (ctx, g) => { if (fb == null || g.mapMode) return; const k = fk; if (k >= 1) return;
      ctx.save(); ctx.globalAlpha = 1 - k; ctx.fillStyle = '#0A1022'; ctx.beginPath(); ctx.arc(g.cx, g.cy, g.R, 0, 7); ctx.fill();
      const c = g._fbc; if (c && c.P && c.key === [g.lon0, g.lat0, g.R, g.cx, g.cy, g.curv, false].join('|')) {   // берега запасного вида — пока шар не сдвинулся
        ctx.clip(); ctx.strokeStyle = rgba(TH.globe.frost, 0.18); ctx.lineWidth = 0.8; ctx.lineJoin = 'round'; ctx.stroke(c.P); }
      ctx.restore(); };
    // W-166: cap must not depend on getting another animation frame (slow GPU/hidden tab).
    // The timer changes the same live state as the frame loop; the next render shows the fallback.
    // An arrived surface or a superseding cover must never be replaced by the watchdog.
    const releaseCap = () => {
      if (globe.introCover !== cover || sAt != null || surfOk()) return false;
      fb = -1; globe.introCover = null; globe.haloK = null; a = 0;
      if (fcv) fcv.style.opacity = '0'; veil(1); globe.dirty = true; MARK('surf-cap');
      return true;
    };
    const capTimer = setTimeout(releaseCap, SURF_CAP);
    const late = () => {
      if (globe.introCover === fade) {   // запасной вид → настоящий шар
        const n = performance.now(); if (fl != null) ft += Math.min(50, n - fl); fl = n;
        const k = fk = obSm(0, SURF_FADE, ft); if (fcv) fcv.style.opacity = k >= 1 ? '' : String(k); globe.dirty = true;
        if (k < 1) requestAnimationFrame(late); else globe.introCover = null;
        return; }
      if (globe.introCover === null && fb === -1) {   // запасной вид: ждём поля (или их отказ — тогда растворяется к запасному без полей)
        if (surfOk()) { fb = 1; globe.introCover = fade; globe.dirty = true; }
        requestAnimationFrame(late); return; }
      if (globe.introCover !== cover) { clearTimeout(capTimer); return; }   // покров снял кто-то другой (сторож заставки fail)
      if (performance.now() >= dl && releaseCap()) {   // предел, если кадр пришёл раньше очереди таймеров
        clearTimeout(capTimer); requestAnimationFrame(late); return; }
      a = surfK(); globe.haloK = a; if (fcv) fcv.style.opacity = a >= 1 ? '' : String(a); veil(a); globe.dirty = true;
      if (a < 1) requestAnimationFrame(late); else { clearTimeout(capTimer); globe.introCover = null; globe.haloK = null; } };
    requestAnimationFrame(late);
  }
  if (pathRoutes.intro) Object.assign(pathRoutes.intro, { live: false, tEnd: performance.now() });
  day.done();
  sp.classList.add('hide');
  if (!shown) { statsShown = true; renderStats(); }
  return false;
}
// All profiles. The actual home camera, palette and lighting are final
// before the first visible frame. CSS fades the scrim independently of rendering.
async function stillIntro({sp,L,endLon,finalLat,target,day,skipped,surfOk,isOver}) {
  const root=document.documentElement;
  sp.style.setProperty('--cx',L.cx+'px');
  sp.style.setProperty('--cy',L.cy+'px');
  sp.style.setProperty('--radius',L.baseR+'px');
  const matchCamera=()=>{
    const pose=introLayout||L;
    sp.style.setProperty('--cx',pose.cx+'px');
    sp.style.setProperty('--cy',pose.cy+'px');
    sp.style.setProperty('--radius',pose.baseR+'px');
  };
  window.addEventListener('resize',matchCamera,{passive:true});
  const splashClock=sp.querySelector('.wm')?.getAnimations?.()[0];
  let origin=splashClock?.startTime ?? performance.now();
  const layers=[...sp.getAnimations({subtree:true}),
    ...['.lights','#sheet','#tiles','#topbar'].flatMap(sel=>$(sel)?.getAnimations?.() || [])]
    .filter(a=>a.animationName==='tlSoftIn'||a.animationName==='tlDarkOut');
  const sky=$('.lights');
  sky?.classList.add('settle');
  globe.lon0=endLon; globe.lat0=finalLat; globe.k=1;
  introLayout=L; applyGlobeLayout();
  globe.pinIntro=null; globe.haloK=null; globe.starK=null;
  day.done(); drawMask(); globe.dirty=true;
  const canvases=['#globe','#fields','#earth'].map(sel=>$(sel)).filter(Boolean);
  // M17: раскрытие начинается по готовности, а не по часам. Готово — это отправленный кадр с основой, полными высотами и льдом
  // в родном разрешении (Fields.fullDrawn). Без WebGL или на карте ждать нечего
  const F=passMode()?fields():null;
  const fullOk=()=>!F||(!F.ok&&!F.lost)||(F.ready&&F.reliefDone&&(F.fullDrawn||!F.tHL));
  globe.stillIntro=true;                       // шар неподвижен: сразу родная плотность, без смены размера буфера в конце
  // рельеф, пришедший, пока шар закрыт заставкой или спрятан, — без проявления за 400 мс
  let revealAt=0, hidden=false;
  const cover=()=>{ if(F) F.covered=hidden||!revealAt; };
  cover();
  if (!surfOk()) {
    // Don't expose the outline-only loader while the selected relief is pending.
    for(const el of canvases) el.style.visibility='hidden';
    hidden=true; cover();
    const readyBy=performance.now()+5500; let baseAt=0;
    const revealOriginal=()=>{
      // M17: основа готова, рельеф ещё едет — под закрытой заставкой ждём его до 1,2 с: шар появляется один раз и целиком, лёд не
      // меняет яркость на виду. Заставка уже раскрыта или пропущена — показываем сразу, как раньше: шар нужен под пальцем
      if(!baseAt && surfOk()) baseAt=performance.now();
      if (performance.now()<readyBy && (!baseAt || (!revealAt && !fullOk() && performance.now()-baseAt<1200))) {
        requestAnimationFrame(revealOriginal);
        return;
      }
      hidden=false; cover(); globe.dirty=true;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        for(const el of canvases) {
          el.style.visibility='';
          if(!isOver() && (!revealAt || performance.now()-revealAt<270)) continue;   // заставка ещё закрывает шар (прежние 1800 мс) — раскроется вместе с ней
          el.animate?.([{opacity:0},{opacity:1}],{duration:Math.min(620,Math.max(360,1000-(performance.now()-revealAt))),easing:'cubic-bezier(.32,0,.28,1)'});
        }
      }));
    };
    revealOriginal();
  }
  MARK('go');

  // M17: B Final без изменений рисунка — те же слои, кривые, порядок и перекрытия. До HOLD (первая задержка слоёв) на экране только
  // надпись, поэтому лишнее ожидание пропускается без видимого скачка; остаток 1300…3500 мс идёт ровно в RATE раз быстрее.
  // Не готово — ждём, но не дольше прежнего плана: конец не позже 3500 мс, дальше шар проявляет revealOriginal, как раньше
  const HOLD=1300, PLAN=3500, READ=350, REVEAL=1200, RATE=(PLAN-HOLD)/REVEAL;
  let timer=0, headerTimer=0, raf=0, stopped=false;
  await new Promise(resolve=>{
    const finish=()=>{
      if(stopped)return;
      stopped=true; clearTimeout(timer);clearTimeout(headerTimer);cancelAnimationFrame(raf);
      resolve();
    };
    skipped.then(finish);
    const sync=()=>{
      if(stopped||isOver())return finish();
      const fcp=performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
      const now=performance.now();
      if(fcp==null && !splashSeen && now-origin<240){ raf=requestAnimationFrame(sync);return; }
      origin=fcp ?? splashClock?.startTime ?? (splashSeen || origin);
      for(const effect of layers) effect.startTime=origin;
      const since=performance.now()-origin;
      if(since<PLAN-REVEAL){ hold(); raf=requestAnimationFrame(wait4); return; }
      reveal();
    };
    // Часы слоёв стоят на границе HOLD, пока шар не готов: до неё ни один слой не меняется. Сразу, а не у самой границы: иначе
    // заминка главного потока пропустит её, слои начнут раскрытие сами и потом отскочат назад
    const hold=()=>{ for(const a of layers){a.pause();a.currentTime=HOLD-1;} };
    // Отправленный кадр ещё не показан: первый полный кадр и запись атласа видеокарта разбирает с опозданием на 2–3 кадра, и цикл
    // встаёт. Раскрываем после CALM ровных кадров подряд, чтобы заминка осталась под неподвижной надписью, но не дольше CALM_MAX
    const CALM=4, GAP=50, CALM_MAX=900;
    let calm=0, okAt=0, last=0;
    const wait4=()=>{
      if(stopped||isOver())return finish();
      const since=performance.now()-origin;
      if(since>=PLAN-REVEAL)return reveal();
      const now=performance.now();
      if(!fullOk()) okAt=calm=0;
      else { okAt||=now; calm=now-last<GAP?calm+1:0; }
      last=now;
      if((since>=READ || (splashSeen && now-splashSeen>=READ)) && okAt && (calm>=CALM || now-okAt>CALM_MAX))return reveal();
      raf=requestAnimationFrame(wait4);
    };
    const reveal=()=>{
      if(revealAt||stopped)return; clearTimeout(timer);
      MARK('reveal');
      const now=performance.now(), start=now-HOLD/RATE;
      for(const a of layers){ if(a.playState==='paused')a.play(); a.playbackRate=RATE; a.startTime=start; }
      origin=now; revealAt=now; cover();
      const prepare=()=>{
        if(stopped || isOver())return;
        statsShown=true; renderStats();
        $('#sheet').style.transform='translateY('+(appH()-sheet.snaps[target])+'px)';
        document.body.classList.remove('intro');
      };
      // Prepare under zero opacity before all three controls appear together.
      headerTimer=setTimeout(prepare,(2900-HOLD)/RATE);
      const tick=()=>{
        const left=origin+REVEAL-performance.now();
        if(left>0)timer=setTimeout(tick,Math.ceil(left));else finish();
      };
      tick();
    };
    sync();
    // вкладка в фоне: кадров нет — раскрываем по таймеру не позже прежнего плана
    if(!revealAt&&!stopped) timer=setTimeout(reveal,PLAN-REVEAL+300);
  });
  window.removeEventListener('resize',matchCamera);
  revealAt||=performance.now(); cover();   // пропустили тапом
  if(isOver())return true;
  if(!statsShown){statsShown=true;renderStats();}
  document.body.classList.remove('intro');
  root.classList.remove('still388');
  sp.remove();
  return false;
}

async function runIntro() {
  MARK('intro');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sp = $('#splash');
  // v273 (Роман: «зум заблокирован»): защита — заставка (position: fixed, z-index 200, pointer-events auto) и класс body.intro
  // (body.intro #globe { pointer-events: none }) не должны остаться, что бы ни случилось: упала с ошибкой — главный экран сразу
  // (catch ниже); через 6 с касания идут сквозь заставку; не кончилась за 9 с (цикл кадров оборвался исключением) — снимается
  // принудительно; ошибка — в консоль (раньше глоталась молча в boot: runIntro().catch(() => {}))
  let day = null, over = false;
  const fail = (e) => {
    if (over) return; over = true;
    document.documentElement.classList.remove('still388');
    console.warn('intro', e);
    globe.orbitActive=globe.stillIntro=false;{const F=window._fields;if(F)F.covered=false;}introRunning = false; introLayout = null; globe.pinIntro = null; globe.noPins = false; globe.introCover = null; globe.haloK = null;
    if (surfVeil) { surfVeil = false; globe.arcA = null; }   // W-199: покров «ждём поля» снят вместе с заставкой
    if (pathRoutes.intro) Object.assign(pathRoutes.intro, { live: false, tEnd: performance.now() });
    pathRoutes.orbit = null; globe.starK = null; obClear(); try { const F = fields(); if (F) F.lit = null; } catch { }   // v334: Orbit — прозрачность шара, шапки и шторки
    if (earth) earth.hold(false);
    sp.style.pointerEvents = 'none'; sp.classList.add('go', 'clear', 'hide');
    document.body.classList.remove('intro', 'intro-sky'); document.documentElement.style.removeProperty('--edge-top');
    try { if (day) day.done(); } catch { }
    statsShown = true; try { renderStats(); } catch { }
    snapTo(store.all.length ? 'peek' : 'mid', false); applyGlobeLayout(); globe.dirty = true;
    setTimeout(() => sp.remove(), 800);
  };
  const wd = setTimeout(() => { sp.style.pointerEvents = 'none'; }, 6000), wd2 = INTRO_HOLD || INTRO_AT != null ? 0 : setTimeout(() => fail(new Error('intro timeout 9 s')), 9000);
  try {   // тело заставки без переотступа — ради читаемого диффа
  // v104: пины видны и на заставке — каждый проявляется, когда до него долетела дуга (globe.pinIntro); подписей нет
  globe.noPins = false;
  globe.home = store.data.home; globe.homePulse = 0;
  let skip; const skipped = new Promise(r => { skip = r; });
  sp.style.pointerEvents = 'auto'; sp.addEventListener('click', () => skip(), { once: true });   // тап — пропустить
  if (THEME_RELOAD) skip();   // v157: перезапуск после смены темы — без заставки
  const cv = h('canvas', { class: 'intro-arcs' }); sp.prepend(cv);
  const dpr = Math.min(2, devicePixelRatio || 1);
  const ctx = cv.getContext('2d');
  cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(appH() * dpr);
  const target = store.all.length ? 'peek' : 'mid';
  const L = globeLayout(sheet.snaps[target]);
  // v295 (QA: заставка на карте — карта дёргалась 174 → 137 px после заставки): низ просвета карты на заставке — сразу конечный
  // (край шторки на target), а не низ экрана: карта с первого кадра в конечной раскладке, шторка выезжает под неё без сдвига
  L.mapB = appH() - Math.max(sheet.barZone || 0, Math.min(sheet.snaps[target], sheet.snaps.mid || sheet.snaps[target]));
  const home = introHub() || NO_HUB;
  // d177: дуги заставки и есть маршруты глобуса: собираем их сразу (на заставке Orbit они растут по её часам, после — остаются)
  globe.orbitActive=true;introRunning = true; syncPathRoutes();
  // v354 (Роман 20.12: «удалить старую заставку»): заставка одна — Orbit. Без Orbit — «простой показ»: при «Уменьшении
  // движения», на виде «Карта» (у карты нет шара, Orbit нечего растить) и при ?intro= не O (проверки — быстрый запуск)
  const orbit = !reduce && !globe.mapMode && INTRO_PLAIN_Q == null;
  // The rotating timeline is only available to explicit frame diagnostics.
  const still = orbit && !THEME_RELOAD && !INTRO_HOLD && INTRO_AT == null;
  document.documentElement.classList.toggle('still388',still);
  sp.dataset.v = orbit ? 'O' : 'P';
  globe.pinIntro = null;   // простой показ — пины сразу на месте; Orbit ставит свои (orbitIntro)
  const endLon = home.lon;   // v286 (Роман: «сразу с нашим домом по центру»): дом — посередине экрана
  const finalLat = passMode() ? 33 : Math.max(-35, Math.min(45, home.lat - 10));   // pI (ревьюер): ≈35° с. ш. — Европа, Африка, Индия; Россия уходит за верхний край
  const wm = $('.wm', sp);
  day = introDay(wm);
  // v298: поверхность шара готова — поля «Паспорта» загружены (или их не будет: нет WebGL / файл не пришёл — тогда шар рисует
  // запасной вид, ждать нечего). До того шар не показываем: на экране «Travel Lights» и небо, контурного шара нет
  const surfOk = () => !passMode() || !fields().ok || fields().ready;
  const surfP = (ms) => Promise.race([new Promise(res => { const w0 = performance.now(), ck = () => surfOk() || over || performance.now() - w0 > ms ? res() : setTimeout(ck, 25); ck(); }),
    passMode() ? fields().readyP : new Promise(() => { })]);   // readyP — в ту же задачу, что поля готовы (опрос — страховка и предел ms)

  if (!orbit) {
    // v354 «простой показ» (раньше в этих случаях шла прежняя заставка «От дома»): глобус или карта сразу в конечной раскладке, на
    // ночном небе — «Travel Lights» и точка дома; когда поля готовы (не дольше RV_WAIT) и прошло 0,25 с — заставка гаснет за 0,4 с, под ней
    // уже готовый экран. Без пятна, дуг и роста шара. Прозрачность — из JS (при «Уменьшении движения» CSS-переходы выключены)
    introLayout = L; applyGlobeLayout(); globe.k = 1; globe.lon0 = endLon; globe.lat0 = finalLat; if (globe.mapMode) globe.clampMap(); globe.dirty = true;
    warmFlags(look.shape === 'flag' ? store.all.map(c => c.iso2) : []); drawMask();
    const hp = store.data.home ? globe.project(store.data.home.lon, store.data.home.lat) : null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (hp && hp.visible) globe.drawHome(ctx, Math.max(3, Math.min(5.5, 2 + globe.R / 300)), []);
    await Promise.race([Promise.all([wait(250), surfP(RV_WAIT)]), skipped]);
    if (over) return;
    MARK('go');
    document.body.classList.remove('intro');
    const top = $('#topbar'), f0 = performance.now();
    // W-166: reduced motion is a static reveal, not a 400ms animation waiting on the GPU.
    // Preserve the plain fade for map/normal motion; the accessible mode opens in the timer task.
    if (reduce) { sp.style.opacity = '0'; if (top) top.style.opacity = ''; }
    else await new Promise(res => { const st = () => { if (over) { res(); return; } const k = Math.min(1, (performance.now() - f0) / 400);
      sp.style.opacity = String(1 - k); if (top) top.style.opacity = String(k); day.set(1 - k); if (k < 1) requestAnimationFrame(st); else { if (top) top.style.opacity = ''; res(); } };
      requestAnimationFrame(st); });
    if (over) return;
    day.done();
    sp.classList.add('hide');
    statsShown = reduce || !!THEME_RELOAD; renderStats();   // карта — число набегает, пока выезжает шторка; «Уменьшение движения» — сразу
  } else if (still) {
    if(await stillIntro({sp,L,endLon,finalLat,target,day,skipped,surfOk,surfP,isOver:()=>over}))return;
  } else if (THEME_RELOAD) {
    day.done(); statsShown=true; renderStats(); sp.remove();
  } else if (await orbitIntro({ sp, L, home, endLon, finalLat, wm, day, surfP, surfOk, skipped, isOver: () => over, target })) return;
  MARK('end');
  globe.orbitActive=globe.stillIntro=false;globe.dirty=true;introRunning = false; spinA=0; spinSince = -Infinity; // No automatic motion on landing.
  // d177: часы дуг идут дальше, пока не догорят «горячие» концы последних посадок; дуги остаются как есть
  if (pathRoutes.intro) { const n = performance.now(); Object.assign(pathRoutes.intro, { live: false, tEnd: n }); pathRoutes.busy = Math.max(pathRoutes.busy, n + ROUTE_HOT + 100); }
  revealPathRoutes();
  introLayout = L;                                      // глобус стоит на месте, пока выезжает шторка
  globe.lon0 = endLon; globe.lat0 = finalLat; if (globe.mapMode) globe.clampMap();   // v295
  sp.style.pointerEvents = 'none';
  document.body.classList.remove('intro');
  if (!surfVeil) globe.noPins = false;   // W-199: шар ещё ждёт поля — пины проявятся вместе с ним (veil)
  globe.homePulse = 0; globe.dirty = true;
  // v104: пины уже на месте — проявились на заставке; после пропуска тапом pinIntro.tail доводит недопроявленные и сам снимается
  if (globe.pinIntro && !globe.pinIntro.tail) globe.pinIntro = null;
  if (orbit && !THEME_RELOAD) {   // v334: Orbit — шторка уже на месте (проявилась на заставке), без выезда
    snapTo(target, false); introLayout = null; applyGlobeLayout(); globe.dirty = true;
  } else if (THEME_RELOAD) {   // v158: перезапуск после смены темы — тот же экран сразу, под гаснущей заставкой; ничего не выезжает
    snapTo(target, false); introLayout = null;
    if (THEME_RELOAD === 'look') openLook('style', { instant: true });
    applyGlobeLayout(); globe.dirty = true;
  } else if (reduce) {
    snapTo(target, false); introLayout = null; applyGlobeLayout(); globe.dirty = true;
  } else {
    snapTo(target);                                       // простой показ: шторка с плитками выезжает в хвосте заставки
    setTimeout(() => { introLayout = null; applyGlobeLayout(); globe.dirty = true; }, 420);
  }
  if (!still) setTimeout(() => sp.remove(), 800);
  over = true;   // v273: дошли до конца — сторожа не нужны
  } catch (e) { fail(e); }   // v273: заставка упала — главный экран сразу, заставка снимается и не перекрывает шар
  finally { clearTimeout(wd); clearTimeout(wd2); sp.style.pointerEvents = 'none'; }
}

// ————————————————————————————————— фото-Земля (WebGL) и режимы карты
let earthReady = Promise.resolve();
let earth = null, earthErr = '';
const MAP_MODES = { night: 'День и ночь', day: 'Спутник', scheme: 'Паспорт' };   // вариант В: «Схема» — шар паспорта
// v272 (Роман 17.12): «Спутник» и «День и ночь» убраны из приложения, код оставлен — «потом может быть вернёмся».
// Пока false: единственный режим — 'scheme' («Паспорт»); сохранённый 'night'/'day' переводится в 'scheme' при старте (setMapMode пишет
// localStorage 'world-map'); шторка «Вид глобуса» и кнопка «Слои» (#btn-map) спрятаны; снимки earth-day/night/water не грузятся
const MAP_MODES_ON = false;
function setupEarth() {
  let mode = 'scheme';   // вариант В: главный глобус — нарисованный шар паспорта
  try { mode = localStorage.getItem('world-map') || 'scheme'; } catch { }
  if (!MAP_MODES_ON) mode = 'scheme';   // v272: один глобус — сохранённый «День и ночь» / «Спутник» становится «Паспортом»
  try { earth = new Earth($('#earth')); } catch (e) { console.warn('webgl', e); earthErr = String(e && e.message || e).slice(0, 120); earth = null; }
  if (!earth || !earth.ok) { earth = null; mode = 'scheme'; }
  if (earth) earth.onchange = onEarthChange;
  const sky = document.querySelector('.lights');
  if(sky){
    const pts = [[7, 21], [87, 18], [5, 51], [95, 53], [21, 59], [78, 59], [30, 8], [69, 9], [14, 26], [93, 29], [48, 7], [57, 61]];
    let prev='';
    globe.checkSky=(x,y,r,map)=>{
      const off=!!map;
      const key=off?'off':[x,y,r,globe.w,globe.h].join('/');
      if(key===prev)return;
      prev=key;
      sky.classList.toggle('off',off);
      if(off)return;
      pts.forEach(([u,v],j)=>{
        const inside=(u*globe.w/100-x)**2+(v*globe.h/100-y)**2<(r+10)**2;
        const el=sky.children[j];
        if(el.hidden!==inside)el.hidden=inside;
      });
    };
    const finish=()=>{
      if(document.getElementById('splash'))return;
      obs.disconnect();
      sky.classList.add('settle','home');
      attachSky(globe);
      if(sky.classList.contains('b')) for(const a of sky.getAnimations({subtree:true})) if(a.animationName==='tlglint')a.updatePlaybackRate?.(.74);
    };
    const obs=new MutationObserver(finish);
    obs.observe(document.body,{childList:true});finish();
  }
  globe.beforeRender = (g) => { applyPass(); if (earth) { earth.draw(g); g.textured = earth.active ? earth.drawMode : false; } pickPlaceCard(); };   // pE: карточка места выбирается до пинов — её город не подписывается дважды
  setMapMode(mode, false);
  // v121: «День и ночь» — терминатор сдвигается на ¼° в минуту: раз в минуту один кадр (глобус стоит — больше не рисуем)
  setInterval(() => { if (earth && earth.mode === 'night' && !document.hidden) globe.dirty = true; }, 60000);
}
function onEarthChange(restored) {
  if (restored) setMapMode(earth.mode, false);
  else setTimeout(() => { if (earth && !earth.ok) recreateEarth(); }, 1200);   // iOS не вернул контекст — создаём заново
  globe.dirty = true;
}
function recreateEarth() {
  const old = $('#earth'), cv = old.cloneNode(false);
  old.replaceWith(cv);
  const mode = earth ? earth.mode : 'day';
  try { earth = new Earth(cv); } catch { earth = null; }
  if (!earth || !earth.ok) { earth = null; globe.dirty = true; return; }
  earth.onchange = onEarthChange;
  earth.resize(innerWidth, appH(), Math.min(2, globe.dpr));
  if (maskCanvas) earth.setMask(maskCanvas);
  setMapMode(mode, false);
}
// v125: снимки по теме. Тёмная — как было (ночь 4096, день 4096, маска воды). Светлая — запечённый «Голубой мрамор» (img/earth-day-marble.webp,
// 4096, дневной тон уже посчитан) и на «Дне и ночи» ночной снимок; маска воды не нужна (вода — по цвету мрамора). Снимки другой темы
// отпускаются сразу: два набора по ≈32 МБ видеопамяти iOS не держит. Мрамор грузится только в светлой теме
const MARBLE_URL = EARTH.tex;   // v133: один снимок в обеих темах — при смене темы текстура не перезагружается
// v129: тёмные глобусы — свой запечённый снимок (marble — тот же мрамор, deep/vivid — свои 4096) под именем текстуры 'marble';
// при смене направления старый снимок отпускается (в памяти всегда один 4096 дневного тона)
const bakedURL = () => isLight() ? MARBLE_URL : (darkGlobe() || {}).tex || null;
function setLightTextures(mode) {
  earth.mode = mode;
  for (const m of ['day', 'water', 'night2k']) earth.release(m);
  if (mode !== 'night') earth.release('night');
  if (mode === 'scheme') { earth.release('marble'); return; }
  if (earth.bakedURL !== earth.baked) { earth.release('marble'); earth.bakedURL = earth.baked; }
  const ps = [earth.load('marble', earth.baked)];
  if (mode === 'night') ps.push(earth.load('night', 'img/earth-night.jpg'));
  earthReady = Promise.all(ps).then(() => { globe.dirty = true; });
}
function setMapMode(mode, announce = true) {
  if ((!earth || !MAP_MODES_ON) && mode !== 'scheme') mode = 'scheme';   // v272: без Земли и пока режимы выключены — только «Паспорт»
  try { localStorage.setItem('world-map', mode); } catch { }
  if (earth) { earth.light = isLight(); earth.baked = bakedURL(); }
  if (earth && earth.baked) setLightTextures(mode);
  else if (earth) {
    earth.release('marble');
    earth.mode = mode;
    const url = { night: 'img/earth-night.jpg', day: 'img/earth-day.jpg' }[mode];
    if (url) earthReady = earth.load(mode, url).then(() => { globe.dirty = true; });
    // второй снимок не держим в памяти (≈32 МБ видеопамяти каждый) — при возврате догрузится из кэша
    for (const m of ['night', 'day']) if (m !== mode && !(mode === 'night' && m === 'day')) earth.release(m);
    if (mode === 'night') earth.load('day', 'img/earth-day.jpg').then(() => { globe.dirty = true; });   // v121: «День и ночь» — дневная сторона
    if (mode !== 'scheme') earth.load('water', 'img/earth-water.png').then(() => { globe.dirty = true; });   // v272: «Паспорту» маска воды не нужна
    else earth.release('water');
  }
  globe.dirty = true;
  if (announce) haptic();
}
// ————————————————————————————————— v117 → v120: «Оформление» и «Вид глобуса»
// v120 (Роман): акцент — про само приложение (меню, кнопки, переключатели, прогресс, график и плеер «Пути») — живёт в Настройках
// → «Оформление» (отдельная страница, ui.profPage = 'look'). Цвета глобуса — в шторке «Вид глобуса»: дом (только маяк), маршруты,
// пины; у всех один набор из 8 проверенных цветов (theme.js SWATCH), у пинов ещё «светлые». Палитр больше нет.
// Хранится в localStorage 'world-look' — только этот телефон, в копию не входит.
const lookUI = { root: null, body: null, close: null, kind: null, h: 0 };   // v131: kind — 'map' | 'style', h — высота шторки для глобуса
// v125: стандартные пины в светлой теме тёмные (тело #22304D, белый кант) — так и называются, и образец такой же
const pinStd = () => isLight() ? '#22304D' : PIN_LIGHT;
const swName = (k) => k === 'light' ? (isLight() ? 'тёмные' : 'светлые') : SWATCH[k].name;
const shapeName = (k) => (SHAPES.find(s => s[0] === k) || SHAPES[0])[1];
// кружок-образец: kind — color (один из 8) или light (светлые пины)
function swatch(kind, key, on, onTap, { label, sub, dim, tone } = {}) {
  const dot = h('span', { class: 'sw-dot' });
  dot.style.background = kind === 'light' ? pinStd() : tone === 'ln' ? SWATCH[key].ln : SWATCH[key].base;   // v148: акцент в светлой — та ступень, что будет на экране
  return h('button', { type: 'button', class: 'sw' + (on ? ' on' : '') + (label ? ' lab' : ''),
    'data-k': (sub ? sub + ':' : '') + key, disabled: dim || null,
    onclick: () => { haptic(); onTap(); } }, dot, label ? h('span', { class: 'sw-l' }, label) : null);
}
// ряд цветов: field — поле look. W-195 (Роман 20.12: «2 строчки это 16 цветовых кругов»): 16 цветов SWATCH_ORDER, сетка 8 в ряд;
// у пинов (light) на месте Инея — «светлые», поэтому и у них 16, а не 17
function swLine(field, sub, { light = false, dim = false } = {}) {
  return h('div', { class: 'sw-line' },
    ['snow','azure','sapphire','violet','orchid','rose','coral','amber','jade','mint'].map(k => light && k === 'snow' ? swatch('light', 'light', look[field] === 'light', () => setLook({ [field]: 'light' }), { sub, dim })
      : swatch('color', k, look[field] === k, () => setLook({ [field]: k }), { sub, dim, tone: field === 'accent' && isLight() ? 'ln' : 'base' })));
}
// v121: сегмент шторки (вид дома, размер пинов): items — [ключ, подпись], выбранный — на подложке с кантом акцента
function lkSeg(sub, key, items, cur, onPick, cls = '') {
  return h('div', { class: 'lk-seg n' + items.length + (cls ? ' ' + cls : '') }, items.map(([k, t]) =>
    h('button', { type: 'button', class: k === cur ? 'on' : null, 'data-k': key + ':' + k,
      onclick: () => { haptic(); if (k !== cur) onPick(k); } }, t)));
}
// v122: шапка блока шторки — как у «Маршрутов»: название, под ним вторая строка (что выбрано), справа — управление
const lkHead = (title, sub, right) => h('div', { class: 'lk-hd' },
  h('span', { class: 'tx' }, h('span', { class: 't' }, title), h('span', { class: 's' }, sub)), right || null);
// значок формы — тем же цветом, что пины на глобусе
// рамка рисунка формы с кантом (центр по y, высота) в единицах viewBox 24
const SHAPE_BOX = { drop: [13.1, 18.1], pin: [14.2, 16.6], flag: [12, 14.8], circle: [12, 12.8] };
function shapeIcon(k) {
  const f = look.pin === 'light' ? pinStd() : SWATCH[look.pin].base, e = isLight() ? '#22304D' : '#05070C', ring = look.pin === 'light' ? '' : ` stroke="#FFFFFF" stroke-width="1.4"`;
  const body = {
    drop: `<path d="M12 21.5s-6.2-5.8-6.2-10.6a6.2 6.2 0 0 1 12.4 0c0 4.8-6.2 10.6-6.2 10.6z" fill="${f}" stroke="${e}" stroke-width="1.3"/><circle cx="12" cy="10.8" r="2.3" fill="${TH.globe.dropDot}" stroke="${e}" stroke-width=".8"/>`,
    // v354 (Роман 20.12: «круг с точкой. Точка пожирнее»): кольцо цветом пинов и жирная ночная точка ≈ 45 % радиуса, как на глобусе
    circle: `<circle cx="12" cy="12" r="6.4" fill="${e}"/><circle cx="12" cy="12" r="5.2" fill="${f}"${ring}/><circle cx="12" cy="12" r="2.4" fill="${e}"/>`,
    flag: `<defs><clipPath id="lk-fc"><circle cx="12" cy="12" r="6.2"/></clipPath></defs><circle cx="12" cy="12" r="7.4" fill="${e}"/><circle cx="12" cy="12" r="6.6" fill="#FFFFFF"/><g clip-path="url(#lk-fc)"><rect x="5" y="5" width="4.6" height="14" fill="#2E9E57"/><rect x="9.6" y="5" width="4.8" height="14" fill="#F4F6FA"/><rect x="14.4" y="5" width="4.8" height="14" fill="#D9453F"/></g>`,   // v354: «Круг со страной» — флаг целиком, без ядра (Роман: «не в круге со страной»)
    // v354 (Роман 20.12: «Третье — булавка»; «капля с флагом вообще не нужна»): головка-шарик цветом акцента (цветной пин — его цвет),
    // светлая игла в тёмном канте — как pushPin на глобусе. v355 (Роман 20.12: «Булавка вариант C. Только мне не нужен белый блик
    // внутри удали его»): маленький однотонный шар в тонком тёмном канте — без белого кольца и без блика; пропорции как на глобусе (5 : 16)
    pin: `<path d="M12 21.4V10.2" stroke="${e}" stroke-width="2.1" stroke-linecap="round"/><path d="M12 21.4V10.2" stroke="#DCE2EC" stroke-width=".9" stroke-linecap="round"/><circle cx="12" cy="10.2" r="4.3" fill="${e}"/><circle cx="12" cy="10.2" r="3.5" fill="${look.pin === 'light' ? TH.accent.base : f}"/>`,
  }[k];
  // v179 (Роман: значки форм разного размера): рисунок каждой формы (с кантом) вписан в одну рамку и стоит по центру плитки;
  // круг на глаз крупнее капли той же высоты, поэтому круги — 17 из 24, капли — 20 из 24 (один визуальный размер)
  const [cy, hh] = SHAPE_BOX[k] || [12, 19], sc = (k === 'flag' || k === 'circle' ? 17 : 20) / hh;
  return `<svg viewBox="0 0 24 24" width="36" height="36"><g transform="translate(12 12) scale(${sc.toFixed(3)}) translate(-12 ${-cy})">${body}</g></svg>`;   // v129 (Роман: «пины в шторке совсем не видно»): 26 → 36
}
// v119 → v120 (Роман: «удали заголовок „Карта“, блоки подними»; «палитру и акцент из шторки убрать»; «дом, маршруты, пины —
// цвета независимо»). Сверху вниз: три карточки-глобуса (выбранная залита акцентом) · Дом (8) · Маршруты (переключатель + 8) ·
// Пины (формы + светлые + 8) — каждый блок одной карточкой · «Сбросить» (дом, маршруты, пины, форма; не акцент).
// превью — готовые глобусы (img/prev-*.webp, 240 px): ортографическая проекция тех же текстур, Европа и Африка
const MAPS = [['night', 'День и ночь', 'img/prev-night.webp'], ['day', 'Спутник', 'img/prev-day.webp'], ['scheme', 'Паспорт', 'img/prev-scheme.webp']];
// v125: в светлой теме — светлые шары «Голубого мрамора» (снято в лаборатории на 16:30 UTC; ночь на превью статичная)
// v28x (Роман 18.12, дословно: «нужно вернуть кнопку слои — добавить туда выбор карта или глобус — нарисовать плоскую карту, все
// особенности взять у нашего глобуса — ни в коем случае не выпрямлять наш глобус — просто нарисовать — и не нужно чтобы карта была
// как-то обрывистой, карта должна быть всегда в рамках экрана»): вид 'globe' | 'map' — localStorage world-view (только этот телефон).
// Карта — отдельный вид того же слоя (шейдер полей с проекцией карты, тот же 2D-слой), а не разворот шара: смена — перекрёстное
// проявление (холсты гаснут 140 мс → вид меняется → проявляются 140 мс), «Уменьшить движение» — сразу
const VIEWS = [['globe', 'Глобус', 'img/prev-globe.webp'], ['map', 'Карта', 'img/prev-map.webp']];
// v297 (Роман 18.12 08:39: «слои карту — удали совсем — нам сначала нужны доработки глобуса»): вид всегда «Глобус», кнопка «Слои» убрана; код карты оставлен
function MAP_VIEW_ON_() { return false; }   // функция, не const: viewPref вызывается при старте раньше этой строки
function viewPref() { if (!MAP_VIEW_ON_()) return 'globe'; try { return localStorage.getItem('world-view') === 'map' ? 'map' : 'globe'; } catch { return 'globe'; } }
function setView(v, { instant = false } = {}) {
  v = v === 'map' ? 'map' : 'globe';
  try { localStorage.setItem('world-view', v); } catch { }
  if (!globe || globe.mapMode === (v === 'map')) return;
  const swap = () => {
    anim = null; inertia = null; spin = null; zin = null; spinA = 0;
    CURV.c = null; globe.curv = 1;   // разворот страны (Б3-2) — только у шара
    globe.mapMode = v === 'map'; applyGlobeLayout();
    if (globe.mapMode) { const c = globe.invert(globe.cx, globe.cy) || [globe.lon0, globe.lat0]; void c; globe.k = globe.mapMinK(); globe.lon0 = MAP.L0; globe.lat0 = mapLat((mapY(MAP.N * Math.PI / 180) + mapY(MAP.S * Math.PI / 180)) / 2) * 180 / Math.PI; globe.clampMap(); }
    else { globe.k = 1; globe.lat0 = clampLat(Math.max(-35, Math.min(45, globe.lat0))); }
    globe.frame(); globe.dirty = true;
    if (ui.selected && !ui.cityView) openCountrySheet(ui.selected);
  };
  if (instant || rm()) { swap(); return; }
  const els = ['#fields', '#globe'].map(s => $(s)).filter(Boolean);
  for (const e of els) { e.style.transition = 'opacity 140ms cubic-bezier(.22,.9,.3,1)'; e.style.opacity = '0'; }
  setTimeout(() => { swap(); globe.render(); for (const e of els) e.style.opacity = '1'; setTimeout(() => { for (const e of els) e.style.transition = ''; }, 160); }, 150);
}
const mapPrev = (k, img) => isLight() ? `img/prev-marble-${k}.webp` : darkGlobe() ? `img/prev-d${darkSky}-${k}.webp` : img;
// v353 (Роман 20.12: «выбор глобуса перенесем в профиль, в оформление на самый верх … блок «Выбор глобуса» … синий и черный»):
// карточки-глобусы (превью img/prev-skin-*.webp — сняты с самих шаров); выбранная — с кантом акцента. Те же — в lookContent, если «Слои» вернутся
// W-200 (Роман 20.12: «в Оформлении в плитке — глобусы почему то очень сильно грузятся прям очень сильно»): превью были CSS-фоном —
// картинка качалась (мимо кэша sw.js) и декодировалась только когда лист уже открыт, и заново после каждого refreshLook. Теперь
// обе картинки (те же файлы, 240 px, ≈ 7 КБ) скачиваются и декодируются один раз заранее — после запуска и при входе в «Профиль» —
// и в карточку ставится этот же готовый <img>: шар виден с первого кадра листа. Файлы — в постоянном кэше MEDIA (sw.js, MEDIA_SHELL),
// без сети тоже есть. Живого рендера и второго WebGL-контекста нет (tests/ui_look_globes.py)
const SKIN_IMG = {};
function skinImg(k) {
  let im = SKIN_IMG[k];
  if (!im) {
    im = SKIN_IMG[k] = h('img', { alt: '', 'aria-hidden': 'true', decoding: 'sync', draggable: 'false' });
    im.src = `img/prev-skin-${k}.webp`;
    if (im.decode) im.decode().catch(() => { });
  }
  return im;
}
function preloadSkins() { for (const [k] of GLOBE_SKINS) skinImg(k); }
function skinCards() {
  return h('div', { class: 'map-cards skin-cards' }, GLOBE_SKINS.map(([k, t]) => {
    const on = k === PASS.skin;
    return h('button', { type: 'button', class: 'map-card skin-card' + (on ? ' on' : ''), 'data-k': 'skin:' + k,
      onclick: () => { haptic(); if (k !== PASS.skin) { setGlobeSkin(k); globe.dirty = true; refreshLook(); } } },
      h('span', { class: 'mc-globe' }, skinImg(k)),   // W-200: готовая картинка, не фон
      h('span', { class: 'mc-t' }, t));
  }));
}
function lookContent() {
  // v272: режимы снимков выключены. v28x (Роман 18.12: «Слои — Глобус или Карта»): две карточки — «Глобус» (шар «Паспорт»)
  // и «Карта» (плоская карта мира, globe.mapMode); превью — снимки того же вида (img/prev-globe.webp, img/prev-map.webp — сняты с этих же видов)
  // v343 (Роман 19.12: «из Оформления перенесём выбор глобуса на основной экран — кнопка Слои, там выбор 3 глобусов: Синий, Тёмный,
  // Чёрный»): карточки-глобуса (v348: две — Синий и Чёрный) (превью img/prev-skin-*.webp — сняты с самих шаров); выбранная — с кантом акцента
  if (!MAP_MODES_ON && !MAP_VIEW_ON_()) {
    return [skinCards()];
  }
  if (!MAP_MODES_ON) {
    const cur = viewPref();
    return [h('div', { class: 'map-cards view-cards' }, VIEWS.map(([k, t, img]) => {
      const on = k === cur;
      return h('button', { type: 'button', class: 'map-card view-card' + (on ? ' on' : ''), 'data-k': 'view:' + k,
        onclick: () => { haptic(); if (k !== viewPref()) { setView(k); refreshLook(); } } },
        h('span', { class: 'mc-globe mc-view ' + k, style: `background-image:url(${img})` }),
        h('span', { class: 'mc-t' }, t));
    }))];
  }
  const curMap = earth ? earth.mode : 'scheme';
  // 1) Карта — три глобуса в ряд; выбранная карточка целиком залита акцентом
  const maps = h('div', { class: 'map-cards' }, MAPS.map(([k, t, img]) => {
    const on = k === curMap, off = !earth && k !== 'scheme';
    return h('button', { type: 'button', class: 'map-card' + (on ? ' on' : ''), 'data-k': 'map:' + k,
      disabled: off || null, onclick: () => { haptic(); if (k !== (earth ? earth.mode : 'scheme')) { setMapMode(k, false); refreshLook(); } } },
      h('span', { class: 'mc-globe ' + k, style: `background-image:url(${mapPrev(k, img)})` }),
      h('span', { class: 'mc-t' }, t));
  }));
  // v266 (Роман, просмотр п. 11–12: «оставь только выбор глобуса — всё выбирается в оформлении»): переключатель «Маршруты»,
  // «Свои страны» (акцент/иней) и строка «Цвета и пины» ушли в «Оформление»
  return [maps];
}
// v355 (Роман, бэклог d-routes: «… добавить „Нить“, „Сияние“, „Пунктир“ и выбор стиля»): превью стиля дуги для плитки «Маршрутов»,
// как на слайде Романа — дуга из кольца дома в точку, цветом «Маршрутов»; ширины — T.silk / T.routeStyle ×1,5 (плитка меньше шара)
function routeIcon(k) {
  // v355 (приёмка п.1): setLook → paint() пересобирает TH.globe.scheme без .pass, а плитки перерисовываются до кадра (applyPass в
  // beforeRender) — passMode() был бы false и «Шёлк» в плитке не совпал бы с шаром. Схему «Паспорта» ставим здесь же, как кадр
  applyPass();
  const S = TH.silk, R = TH.routeStyle, z = 1.5, D = 'M9 25 Q32 1 55 25', id = 'rsg-' + k;
  const ln = (w, c, a = 1, extra = '') => `<path d="${D}" fill="none" stroke="${c}" stroke-width="${(w * z).toFixed(2)}" stroke-opacity="${a}" stroke-linecap="round"${extra}/>`;
  const grad = `<defs><linearGradient id="${id}" x1="9" y1="0" x2="55" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${S.from}"/><stop offset="${S.mid}" stop-color="${S.route}"/><stop offset="1" stop-color="#FFFFFF"/></linearGradient></defs>`;
  const g = `url(#${id})`;
  const body = {
    // «Шёлк» на шаре «Паспорт» — та дуга, что рисует strokeArc (pE/pI: 1 px, от дома прозрачный Фиолет → белый 0,7, ореол 3 px 22 %)
    silk: passMode() ? `<defs><linearGradient id="${id}p" x1="9" y1="0" x2="55" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#9B6BFF" stop-opacity="0"/><stop offset=".15" stop-color="#9B6BFF" stop-opacity=".25"/><stop offset=".6" stop-color="#CDB9FF" stop-opacity=".45"/><stop offset="1" stop-color="#FFFFFF" stop-opacity=".7"/></linearGradient></defs>` + ln(3, `url(#${id}p)`, 0.22) + ln(1, `url(#${id}p)`)
      : ln(S.under, '#050813', 0.63) + ln(S.w, g) + ln(S.core, '#FFFFFF', S.coreA),
    thread: ln(R.thread.under, '#050813', 0.5) + ln(R.thread.w, S.route),
    glow: R.glow.halo.map(([w, a]) => ln(w, S.from, a)).join('') + ln(R.glow.w, g) + ln(R.glow.core, '#FFFFFF', R.glow.coreA),
    dash: ln(R.dash.under, '#050813', 0.55, ` stroke-dasharray="${R.dash.dash.map(v => v * z).join(' ')}"`) + ln(R.dash.w, S.route, 1, ` stroke-dasharray="${R.dash.dash.map(v => v * z).join(' ')}"`),   // как на слайде — одним цветом
  }[k] || '';
  return `<svg viewBox="0 0 64 32" width="64" height="32" aria-hidden="true">${grad}${body}<circle cx="9" cy="25" r="3.4" fill="#0B0F1A" stroke="${S.route}" stroke-width="1.6"/><circle cx="55" cy="25" r="2.6" fill="#FFFFFF"/></svg>`;
}
const routeStyleName = (k) => (ROUTE_STYLES.find(s => s[0] === k) || ROUTE_STYLES[0])[1];
function routeStyleTiles() {
  return h('div', { class: 'rst-line' }, ROUTE_STYLES.map(([k, t]) => h('button', { type: 'button', class: 'rst' + (look.routeStyle === k ? ' on' : ''), 'data-k': 'rstyle:' + k,
    'aria-pressed': look.routeStyle === k ? 'true' : 'false', onclick: () => { haptic(); if (look.routeStyle !== k) { setLook({ routeStyle: k }); if (globe) globe.dirty = true; } } },
    h('span', { class: 'rst-i', html: routeIcon(k) }), h('span', { class: 'rst-t' }, t))));
}
// v266: переключатель маршрутов — в шапке блока «Маршруты» «Оформления»
function routesSwitch() {
  return h('input', { type: 'checkbox', class: 'ios-switch', checked: pathRoutes.on, 'data-k': 'routes',
    onchange: (e) => { const on = e.target.checked; haptic(); setPathRoutes(on); refreshLook(); } });
}
// v131 (совет, «гибрид А3»): «Оформление» — шторка поверх живого глобуса: тема, акцент, цвет маршрутов, пины (форма, размер, цвет),
// «Сбросить». Блоки — те же, что были в «Виде глобуса» (v123–v129): между блоками 16, плитки через 10, строки через 12
const THEMES = [['dark', 'Тёмная'], ['light', 'Светлая'], ['auto', 'Как в системе']];
let stylePage=0;
function styleContent() {
  const amberNight = earth && earth.mode === 'night' && [look.route, look.pin].includes('amber');
  const tName = (THEMES.find(x => x[0] === themePref) || THEMES[0])[1];
  // тема — сегмент как «Размер» (выбранное залито акцентом); «Как в системе» следует prefers-color-scheme на лету (theme.js)
  const theme = h('div', { class: 'lk-blk lk-theme' }, lkHead('Тема', themePref === 'auto' ? `Как в системе · сейчас ${isLight() ? 'светлая' : 'тёмная'}` : tName),
    lkSeg('Тема', 'theme', THEMES, themePref, (k) => switchTheme(k), 'theme3'));
  // v139: плитки с самими иконками (v187: три в ряд — «Земля», «Глобус», «Светлый глобус», theme.js ICONS). iOS берёт иконку
  // только в момент «На экран „Домой“», а у приложения на экране «Домой» своё хранилище, отдельное от Safari, — отсюда сноска
  const icon = h('div', { class: 'lk-blk lk-icon' }, lkHead('Иконка', `На экране «Домой» · ${(ICONS.find(x => x[0] === iconPref) || ICONS[0])[1]}`),
    h('div', { class: 'map-cards icon-cards' }, ICONS.map(([k, t, src]) => {
      const on = k === iconPref;
      return h('button', { type: 'button', class: 'map-card icon-card' + (on ? ' on' : ''), 'data-k': 'icon:' + k,
        onclick: () => { haptic(); if (k !== iconPref) { setIcon(k); refreshLook(); toast(isStandalone() ? 'Иконка сменится, только если выбрать её в Safari и добавить Travel Lights на экран «Домой» заново — см. ниже' : 'Иконка выбрана. Теперь в Safari: «Поделиться» → «На экран „Домой“»', 6000); } } },
        h('img', { class: 'ic-img', src, alt: '', width: 64, height: 64, draggable: 'false' }), h('span', { class: 'mc-t' }, t));
    })),
    h('details', { class: 'lk-note ic-note' }, h('summary', null, 'Как сменить уже установленную иконку?'), h('div', null, ty('iPhone берёт иконку только при «На экран „Домой“». Сменить уже установленную: 1)\u00A0в «Данных» сохраните копию; 2)\u00A0в Safari выберите иконку здесь; 3)\u00A0удалите Travel Lights с экрана «Домой» и добавьте заново; 4)\u00A0восстановите копию. У Travel Lights на экране «Домой» свои данные, не те, что в Safari, — с удалением иконки они стираются.'))));
  // v235: 12 цветов и 3 контраста (палитра Codex; W-195 — 16 цветов, 2 ряда по 8). W-192 (Роман 20.12: «Сначала должны идти плитки а потом цвета в акценте блоке»):
  // плитки «Мягкий / Обычный / Высокий» — над цветами, как у «Маршрутов» и «Пинов» (плитки → цвета)
  const acc = h('div', { class: 'lk-blk lk-acc' }, lkHead('Акцент', `Меню, кнопки, плеер «Пути» · ${SWATCH[look.accent].name}`),
    lkSeg('Контраст', 'contrast', CONTRASTS, look.contrast, (k) => setLook({ contrast: k })), swLine('accent', 'Акцент'));
  // v266: переключатель дуг — здесь же, в шапке блока; выключены — палитра спрятана
  // v355: под переключателем — стиль дуг (4 плитки с превью), под ним цвет
  const routes = h('div', { class: 'lk-blk lk-rcol' }, lkHead('Маршруты', pathRoutes.on ? `${routeStyleName(look.routeStyle)} · ${SWATCH[look.route].name}` : 'Дуги из дома скрыты', routesSwitch()),
    pathRoutes.on ? routeStyleTiles() : null, pathRoutes.on ? swLine('route', 'Маршруты') : null);
  // v266: свои страны на шаре «Паспорта» (перенесено из «Вида глобуса»)
  // v288 (Роман 18.12: «заливать свои страны да/нет»): переключатель в шапке блока (как у «Маршрутов»); «нет» — свои страны на шаре
  // как чужие (заливка, граница, рельеф, огни, подписи). Статистика, «Был», шторка — без изменений
  // v29x (Роман 18.12: «вместо блока Заливать свои страны сделал блок Заливка стран — там должен быть тогл заливать или не заливать…
  // и ещё 3 маленьких плитки — это яркость заливки — мягкая, средняя, сильная… прямо сейчас у нас сильная»): «Акцент / Иней» убраны —
  // цвет заливки всегда из палитры «Акцент» выше; под переключателем — сегмент яркости (как «Контраст»), при «нет» спрятан
  const level=PASS.fill?Math.round(fillAmount()*100):0;
  const pct=h('strong',null,level?level+'%':'Выкл.');
  const slider=h('input',{type:'range',min:0,max:100,step:1,value:String(level),class:'tl-range','aria-label':'Заливка стран',oninput:e=>{
    const p=Number(e.target.value),was=PASS.fill; setAmount(p);
    pct.textContent=p?p+'%':'Выкл.'; if(was!==PASS.fill)syncGlobe(); globe.dirty=true;
  }});
  const own=h('div',{class:'tl-level'},h('label',null,'Заливка стран',pct),slider);
  const shapes = h('div', { class: 'shape-line' },
    SHAPES.map(([k]) => h('button', { type: 'button', class: 'shp' + (look.shape === k ? ' on' : ''), 'data-k': 'shape:' + k, html: shapeIcon(k), onclick: () => { haptic(); setLook({ shape: k }); } })));
  const size = lkSeg('Размер пинов', 'size', PIN_SIZES, look.pinSize, (k) => setLook({ pinSize: k }));
  // v343: блока «Заставка» нет (одна заставка — Orbit). v353: выбор глобуса — первый блок «Оформления»
  const skinName = (GLOBE_SKINS.find(x => x[0] === PASS.skin) || GLOBE_SKINS[0])[1];
  const skin = h('div', { class: 'lk-blk lk-skin' }, skinCards(),own);
  const pins = h('div', { class: 'lk-blk lk-pins' }, lkHead('Пины', `${shapeName(look.shape)} у стран · ${swName(look.pin)}`), shapes, size, swLine('pin', 'Пины', { light: true }));
  // v354 (Роман 20.12: «группировка должна быть полностью в оформлении»): «Группировать отметки» — блок сразу под «Пинами»,
  // переключатель в шапке блока (как у «Маршрутов» и «Заливки стран»); в «Профиле» строки больше нет. По умолчанию включено (v344)
  const grpSw = h('input', { type: 'checkbox', class: 'ios-switch', checked: PIN_GROUP.on, 'data-k': 'pin-group',
    onchange: (e) => { haptic(); setPinGroup(e.target.checked); globe.dirty = true; refreshLook(); } });
  // W-191 (Роман 20.12: «Градуировать должно быть в блоке пины»; выбран вариант B): отдельной карточки нет — строка «Группировать
  // близкие» с тумблером справа сразу под заголовком «Пины», над формами; нажимается вся строка (label), зона касания 44 pt
  pins.querySelector('.lk-hd').after(h('label', { class: 'lk-grp-row', 'data-k': 'pin-group-row' }, h('span', { class: 'tx' }, h('span', { class: 't' }, 'Группировать близкие')), grpSw));
  const tabs=h('div',{class:'tl-tabs'},['Глобус','Акцент','Маршруты','Пины'].map((name,i)=>h('button',{type:'button','aria-pressed':String(stylePage===i),onclick:()=>{if(stylePage===i)return;stylePage=i;haptic();refreshLook();lookUI.body.scrollTop=0}},name)));
  const active=[skin,acc,routes,pins][stylePage];
  if(stylePage===1){
    acc.querySelector('.lk-hd .t').textContent='Цвет акцента';
    acc.querySelector('.lk-hd .s').textContent=look.accent==='violet'?'Фиолетовый':SWATCH[look.accent].name;
    acc.querySelector('.lk-seg').before(h('div',{class:'tl-contrast'},'Контраст интерфейса'));
  }
  return [tabs,active,stylePage===0&&!LIGHT_OFF?theme:null,amberNight&&stylePage>1?h('div',{class:'lk-note'},'На ночной стороне янтарь похож на огни городов'):null,
    stylePage>1?h('button',{type:'button',class:'lk-reset',onclick:()=>{resetLook();refreshLook();toast('Маршруты и пины сброшены')}},'Сбросить маршруты и пины'):null];
}
function refreshLook() {
  if (lookUI.body) {
    const k = document.activeElement && lookUI.body.contains(document.activeElement) ? document.activeElement.dataset.k : null, st = lookUI.body.scrollTop;
    lookUI.body.replaceChildren(...(lookUI.kind === 'style' ? styleContent() : lookContent()).filter(Boolean));
    lookUI.body.scrollTop = st;
    if (k) { const b = lookUI.body.querySelector(`[data-k="${k}"]`); if (b) b.focus({ preventScroll: true }); }
  }
}
// v131: высота шторки. «Вид глобуса» — по содержимому (не выше 55 % экрана, на маленьких — 62 %); «Оформление» — 57 % экрана:
// глобус целиком в верхних ~43 %
function lookHeight(kind, panel) {
  const H = appH();
  if (kind === 'style') return Math.min(Math.round(H*.75),Math.max(Math.round(H*.57),525+satPx()/3));
  const cap = Math.round(H * (H < 700 ? 0.62 : 0.55));   // на 320×568 строка «Цвета и пины» тоже видна сразу
  const body = panel.querySelector('.lk-body'), cs = getComputedStyle(body);
  let need = 0; for (const el of panel.children) if (el !== body) need += el.offsetHeight;
  for (const el of body.children) need += el.offsetHeight + parseFloat(getComputedStyle(el).marginTop);
  need += parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 2;
  return Math.min(cap, Math.ceil(need));
}
// v131: глобус над шторкой — высота шторки плавно, глобус следует за ней.
// v259 (Роман: «ужасно прыгает шар, когда из слоёв выходишь… подпрыгивает и встаёт на место»): раньше при открытии шар
// перескакивал в верхнюю раскладку сразу (шторка ещё внизу), а при закрытии ехал по промежуточной формуле и в конце
// допрыгивал до обычной. Теперь lookUI.h — целевая высота, а сам шар едет от текущего места к конечной раскладке одной
// кривой со шторкой (tweenLayout: 420 мс открытие, 260 мс закрытие, 380 мс смена высоты — как в CSS .modal.look .panel)
function animLookH(to, dur) {
  const from = lookUI.h || 0;
  lookUI.hAnim = null;
  lookUI.h = to;
  if (Math.abs(to - from) < 1 || !from && !to) { applyGlobeLayout(); globe.dirty = true; return; }
  tweenLayout(dur || (to ? 420 : 260));
}
// v131: смена шторки на месте («Вид глобуса» ⇄ «Оформление»): шапка, содержимое, высота; камера «Оформления» — весь глобус
function setLookKind(kind) {
  const { root, panel, body } = lookUI;
  if (!root) return;
  const prev = lookUI.kind;
  lookUI.kind = kind;
  lookUI.title.textContent = kind === 'style' ? 'Оформление' : MAP_MODES_ON || !MAP_VIEW_ON_() ? 'Глобус' : 'Вид';   // v343: «Слои» — выбор глобуса   // v28x: «Глобус» / «Карта»
  lookUI.backB.hidden = kind !== 'style';
  lookUI.doneB.hidden = kind === 'style';
  root.classList.toggle('style', kind === 'style');
  body.scrollTop = 0; body.classList.remove('scrolled');
  body.replaceChildren(...(kind === 'style' ? styleContent() : lookContent()).filter(Boolean));
  const hh = lookHeight(kind, panel);
  panel.style.height = hh + 'px';
  if (lookUI.shown) animLookH(hh, 380); else lookUI.h = hh;
  if (kind === 'style' && prev !== 'style') fitStyleCam();
  if (lookUI.shown) lookUI.root.focus({ preventScroll: true });   // фокус — на шторку (без рамки на кнопке); Tab ведёт по порядку
}
// камера «Оформления»: весь глобус (k = 1) с домом в центре — пины и дуги из дома видны целиком; при закрытии — прежняя камера
function fitStyleCam() {
  if (!lookUI.cam) lookUI.cam = { lon: globe.lon0, lat: globe.lat0, k: globe.k };
  const hm = store.data.home, c = hm && hm.lon != null ? hm : { lon: globe.lon0, lat: globe.lat0 }, lat = clampLat(Math.max(-35, Math.min(45, c.lat)));
  // из Настроек глобус был скрыт — сразу на место, без полёта; над картой — короткий перелёт
  if ((ui.tab === 'profile' || lookUI.instant) && !lookUI.shown) { anim = null; inertia = null; spin = null; Object.assign(globe, { lon0: c.lon, lat0: lat, k: 1 }); globe.dirty = true; }
  else flyTo(c.lon, lat, 1, 700);
}
// kind: 'map' — кнопка слоёв («Вид глобуса»), 'style' — Настройки → «Оформление» (с любой вкладки — та же шторка над глобусом)
function openLook(kind = 'map', { instant = false } = {}) {
  if (typeof kind !== 'string') kind = 'map';
  // v272: «Вида глобуса» не было — вход вёл в «Оформление»; v28x: «Вид» — выбор «Глобус» / «Карта» (lookContent)
  if (lookUI.root) { lookUI.close && lookUI.close(); return; }   // кнопка слоёв — открыть/закрыть
  if (!globe) return;
  stylePage=0;
  const prevFocus = document.activeElement;
  const root = h('div', { class: 'modal look', tabindex: '-1' });
  const body = h('div', { class: 'mb lk-body' });
  body.addEventListener('scroll', () => body.classList.toggle('scrolled', body.scrollTop > 2), { passive: true });
  const from = kind;   // откуда открыли: «назад» из «Оформления» ведёт туда же (в Настройки или в «Вид глобуса»)
  const close = () => {
    if (!lookUI.root) return;
    const cam = lookUI.cam;
    Object.assign(lookUI, { root: null, body: null, close: null, panel: null, kind: null, cam: null, shown: false });
    root.classList.remove('show'); setTimeout(() => root.remove(), 380);
    removeEventListener('keydown', onKey);
    document.body.classList.remove('look-open');
    setScreen();
    animLookH(0);
    if (ui.tab === 'profile') {   // в Настройках глобуса не видно — камера на место сразу, строка «Оформление» — с новым акцентом
      lookUI.hAnim = null; lookUI.h = 0; layTween = null; applyGlobeLayout();
      if (cam) { anim = null; Object.assign(globe, { lon0: cam.lon, lat0: cam.lat, k: cam.k }); globe.dirty = true; }
      syncGlobe();
      renderProfile();
    } else {
      setSheetY(sheet.y);
      if (cam) flyTo(cam.lon, cam.lat, cam.k, 600);
    }
    renderSheet();
    try { prevFocus && prevFocus.isConnected && prevFocus.focus && prevFocus.focus({ preventScroll: true }); } catch { }
  };
  // «назад»: «Оформление», открытое из «Вида глобуса», возвращает в него; иначе — закрыть (в Настройках — к списку)
  const back = () => { if (lookUI.kind === 'style' && from === 'map') { haptic(); setLookKind('map'); } else close(); };
  const onKey = (e) => { if (e.key === 'Escape' && !$('.modal.top')) back(); };
  addEventListener('keydown', onKey);
  const title = h('h2', null, 'Вид глобуса');
  const backB = h('button', { class: 'x lk-back', onclick: back }, ico('back', 26, 2.2));
  const doneB = h('button', { class: 'x r', onclick: close }, 'Готово');
  const panel = h('div', { class: 'panel' },
    h('div', { class: 'grab' }),
    h('div', { class: 'mh' }, h('span', { class: 'lk-l' }, backB), title, h('span', { class: 'lk-r' }, doneB)),
    body);
  root.append(panel);
  Object.assign(lookUI, { root, body, panel, close, title, backB, doneB, cam: null, shown: false, instant });
  $('#modals').append(root);
  setLookKind(kind);
  document.body.classList.add('look-open');
  setScreen();
  if (ui.tab === 'profile') syncGlobe();   // v131: глобус «Стран» (globeTab)
  if (instant || ui.tab === 'profile') { layTween = null; applyGlobeLayout(); } else tweenLayout(420);   // v259: шар едет вверх вместе со шторкой
  swipeToClose(panel, back);
  edgeBack.init();   // v180: смахивание от левого края = «‹» (только когда «‹» видна — в «Оформлении»)
  if (kind === 'map') { const hm = store.data.home; if (hm && hm.lon != null) flyTo(hm.lon, clampLat(hm.lat), Math.min(globe.k, 1.4)); }
  globe.dirty = true;
  if (instant) { root.classList.add('instant', 'show'); lookUI.shown = true; requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('instant'))); }
  else requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.add('show'); lookUI.shown = true; }));
  // фокус — на саму шторку (без рамки на «Готово»); Tab ведёт дальше по порядку
  setTimeout(() => { if (!root.contains(document.activeElement)) root.focus({ preventScroll: true }); }, 420);
}
// строка в Настройках: точка и имя акцента → шторка «Оформление» над глобусом (v131; раньше — отдельная страница)
function lookTile() {
  return profTile('look', 'Оформление', null, () => { haptic(); openLook('style'); }, { cls: 'prof-look' });
}
// перекраска на лету: глобус (токены читаются при рисовании), меню (CSS-переменные), график «Пути» и строки — перерисовкой
onLook(() => {
  if (globe) globe.dirty = true;
  refreshLook();
  if (store) renderSheet();
});
// v125: смена темы — фон плавно сменяется за 0,3 с. View Transitions (iOS 18+, Chrome): снимок старого экрана растворяется в новом;
// новый кадр — когда догрузился снимок Земли новой темы (не дольше 0,8 с). Без них — слой цвета старого фона гаснет поверх.
// prefers-reduced-motion — сразу, без анимации. Смена «Как в системе» на лету идёт тем же путём (themeFade из onTheme не нужен: фон CSS)
// v138: шторка на смене темы спрятана под «Оформлением» — её перерисовка не задерживает кадр перехода (отдельной задачей после него)
// v157: в приложении с экрана «Домой» iOS не перекрашивает строку с часами, пока оно открыто (снимки Романа: после смены темы строка
// оставалась прежнего цвета). На свежем запуске цвет верный — поэтому при смене светлая ↔ тёмная приложение быстро перезапускается
// без заставки и снова открывает «Оформление». В Safari перезапуск не нужен
let themeReloading = false;
function themeReload(back) { if (themeReloading) return; themeReloading = true; try { sessionStorage.setItem(THEME_RELOAD_KEY, back); } catch { } location.reload(); }
// «Как в системе»: iPhone сменил тему, пока приложение открыто — тот же быстрый перезапуск, на тот экран, где был человек
{ const sa = matchMedia('(display-mode: standalone)').matches || navigator.standalone; let lastL = wantsLight();
  // v158: не прямо сейчас (стёр бы набранный текст и мог прервать восстановление копии) — когда приложение уйдёт в фон
  let pend = false;
  if (sa) {
    onTheme(() => { const L = wantsLight(); if (L !== lastL && !introRunning && themePref === 'auto') pend = true; lastL = L; });
    document.addEventListener('visibilitychange', () => { if (pend && document.hidden) themeReload('stay'); });
  } }
function switchTheme(k) {
  const sa = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const was = wantsLight();
  if (sa) { setTheme(k); if (wantsLight() !== was) themeReload('look'); return; }
  themeFade(() => { sheetHold = 1; setTheme(k); const sh = sheetHold === 2; sheetHold = 0; if (sh) setTimeout(renderSheet, 350); });
}
function themeFade(apply) {
  const was = isLight();
  if ((RMQ && RMQ.matches) || document.hidden) { apply(); return; }
  if (document.startViewTransition) {
    try {
      document.startViewTransition(async () => { apply(); if (isLight() !== was) await Promise.race([earthReady, wait(800)]); });
      return;
    } catch { }
  }
  const old = getComputedStyle(document.body).backgroundColor, f = h('div', { class: 'theme-fade' });
  f.style.backgroundColor = old;
  document.body.append(f);
  apply();
  requestAnimationFrame(() => requestAnimationFrame(() => { f.classList.add('go'); setTimeout(() => f.remove(), 400); }));
}
// светлая ↔ тёмная (в том числе «Как в системе» на лету): снимки Земли своей темы; превью шторки и меню перерисует onLook
onTheme(() => { if (earth) setMapMode(earth.mode, false); if (globe) globe.dirty = true; refreshEdge(); });
function cycleMapMode() {
  if (!MAP_MODES_ON) return;   // v272: переключать нечего
  const order = earth ? ['night', 'day', 'scheme'] : ['scheme'];
  const cur = earth ? earth.mode : 'scheme';
  setMapMode(order[(order.indexOf(cur) + 1) % order.length]);
}

// ————————————————————————————————— глобус: данные, цикл, анимации
// ——— «Путь»: мир на выбранный год (вкладка «Путь», до v59 — «Даты»)
let pathState = null;        // { year, focus, all } — пока открыта вкладка «Путь»
// v100: страна появляется в «Пути» с первой поездки или с года, когда в ней начался дом (история домов, Профиль)
const homeStart = (c) => { let m = null; for (const x of store.homesIn(c.id)) if (x.from && (m == null || x.from < m)) m = x.from; return m; };
const pathFirst = (c) => { const a = firstYear(c), b = homeStart(c); return (a && b ? Math.min(a, b) : a || b) || null; };
// v232: прежняя tripYears (годы страны без лет жизни в ней) удалена — она расходилась с поездками v230 («Итоги», «путешествую с»,
// «Первая поездка»). Годы поездок — только из countryTrips (ниже): roadYears, firstTripY, newTripY
// v230 (Роман: «поездок более 60 — ты криво считал»): поездка — отдельный выезд, а не «страна в году». Визиты городов
// (cityTrips) группируются по стране и (году, месяцу): одна страна в один месяц года — 1 поездка (два города в мае — одна),
// разные месяцы — разные поездки (Армения в марте и в сентябре — две); визит без месяца в году, где у страны есть визиты
// с месяцем, — относится к ним; все визиты года без месяца — 1 поездка. Год страны без городов (c.years) — 1 поездка, если
// в этот год нет визитов городов. Годы жизни — не поездки: год страны (c.years), когда в ней был дом, и визиты в город-дом
// (cityHomes, как у «Городов»), пока там жил; поездка в другой город той же страны в эти годы — поездка (Ереван → Дилижан).
// Транзит сюда не попадает (store.counted). Одно определение — «Итоги», «Мои годы», график, плитки и «Путь»
function countryTrips(c) {
  const hs = store.homesIn(c.id), lived = (y) => hs.some(x => homeCovers(x, y));
  const separate=[], by = new Map();   // год → месяц (0 — без месяца) → города
  for (const x of c.cities) { const xh = cityHomes(c, x); for (const t of cityTrips(x)) {
    if (xh.some(hm => homeCovers(hm,t.y) && hm.from!=null &&
      !(t.m&&((hm.from===t.y&&hm.fromM>t.m)||(hm.to===t.y&&hm.toM&&hm.toM<t.m))))) continue;
    if(t.visit||t.journey){
      separate.push({c,y:t.y,m:t.m,xs:[x],visit:t.visit,journey:t.journey});
      continue;
    }
    if (!by.has(t.y)) by.set(t.y, new Map());
    const mm = by.get(t.y), k = t.m || 0; if (!mm.has(k)) mm.set(k, []);
    if (!mm.get(k).includes(x)) mm.get(k).push(x);
  } }
  const out = [];
  for (const [y, mm] of by) {
    const ms = [...mm.keys()].filter(Boolean).sort((a, b) => a - b), none = mm.get(0) || [];
    if (!ms.length) { out.push({ c, y, m: null, xs: none }); continue; }
    // города без месяца — к первой поездке года (если города нет в поездках года с месяцем)
    ms.forEach((m, i) => out.push({ c, y, m, xs: [...mm.get(m), ...(i ? [] : none.filter(x => !ms.some(q => mm.get(q).includes(x))))] }));
  }
  for (const y of uniq(c.years || [])) if (!by.has(y) && !separate.some(t=>t.y===y) && !lived(y)) out.push({ c, y, m: null, xs: [] });
  out.push(...separate);
  out.sort((a, b) => a.y - b.y || (a.m || 0) - (b.m || 0));
  // «в новую страну» — первая поездка в страну; если до неё в стране жил (дом начался раньше) — «снова»
  const pre = (y) => hs.some(x => x.from != null ? x.from < y : homeIsNow(x));
  out.forEach((t, i) => { t.nw = i === 0 && !store.bornIn(c.id) && !pre(t.y) && !hs.some(x=>x.from===t.y && x.fromM && t.m && x.fromM<=t.m); });
  return out;
}
const tripKeyOf = (t) => t.y * 13 + (t.m || 0);
// все поездки (без транзита), по времени; внутри месяца — по названию страны
const allTrips = () => store.counted.flatMap(countryTrips).sort((a, b) => tripKeyOf(a) - tripKeyOf(b) || byName(a.c, b.c));
// v232 (Роман, В1 А: «N лет в пути» — годы, когда были поездки, «N лет в пути из M · с ГГГГ» везде; начало — первая поездка, включая
// страну дома, кроме лет, когда там был дом): одно определение для шапки и плеера «Пути», «Рекордов» и Настроек («путешествую с»).
// k — сколько лет с поездками, y0 — год первой поездки, y1 — последней, span — лет с y0 по сей год (или по последний год поездок)
function roadYears(list = allTrips()) {
  const ys = [...new Set(list.map(t => t.y))].filter(Number.isFinite).sort((a, b) => a - b);
  if (!ys.length) return null;
  const y0 = ys[0], y1 = ys[ys.length - 1];
  return { k: ys.length, y0, y1, span: Math.max(nowYear(), y1) - y0 + 1 };
}
const roadText = (R) => `${R.k} ${plural(R.k, 'год', 'года', 'лет')} в пути из ${R.span} · с ${R.y0}`;
// год первой поездки в страну (любой, и «снова» после жизни там) и год первой поездки «в новую страну» (nw) — из countryTrips
const firstTripY = (c) => countryTrips(c)[0]?.y ?? null;
const newTripY = (c) => countryTrips(c).find(t => t.nw)?.y ?? null;
const pathOrder = (a, b) => pathFirst(a) - pathFirst(b) || (homeStart(b) === pathFirst(b)) - (homeStart(a) === pathFirst(a)) || byName(a, b);
function visibleStatus(c) {
  if (!pathState) return c.status;
  if (c.status === 'wish') return null;
  const f = pathFirst(c);
  if (f == null) return pathState.all ? c.status : null;
  if (pathState.arriving === c.id || pathState.later?.includes(c.id)) return null;   // v118: подлёт — бегунок уже на её году, страна загорится по прилёте; страны года после неё — ещё впереди
  return f <= pathState.year ? c.status : null;
}
// что рисуется на глобусе: свои страны — янтарём (v100: статус только «Был»).
// «Хочу» — свой слой: виден только во вкладке «Планах» (globe.plans), вне её не рисуется (v48)
function globeStatus(c) {
  const v = visibleStatus(c);
  if (v && v !== 'wish' && pathState && pathState.sel && c.id !== pathState.sel) return 'dim';   // v79: «Путь» с выбранной страной
  if (v && v !== 'wish' && isTransit(c)) return 'transit';   // v102: «Только транзит» — пунктирный янтарный контур, без полной заливки
  return v === 'wish' ? 'wish' : v ? 'visited' : null;
}
// ——— v79: дома по годам. v100: из истории домов (data.homes, Профиль → «Где я жил»): город и годы — из записи;
// нынешний дом — запись «сейчас» (to = Infinity). Год не указан — from = −∞ (на «Странах» дом виден, в ленте лет его нет).
// В год переезда — уже из нового дома
function homePeriods() {
  return store.homes.map(x => {
    const k = x.iso2 && store.byIso.get(x.iso2), c = k && store.country(k.id);
    if (!c) return null;
    const from = x.from ?? -Infinity, to = homeIsNow(x) ? Infinity : (x.to ?? x.from ?? -Infinity);
    return { c, h: x, from, to, pt: { name: x.city, lon: x.lon, lat: x.lat } };
  }).filter(Boolean).sort((a, b) => a.from - b.from || a.to - b.to);
}
function homeAt(y, ps = homePeriods()) {
  if (y == null) return store.data.home;
  let cur = null;
  for (const p of ps) if (p.from <= y && y <= p.to) cur = p;
  return cur ? cur.pt : null;
}
// откуда переехали в этот дом: предыдущий по началу период; первого периода нет — это начало пути, дуги нет
function movedFrom(p, ps) {
  let prev = null;
  if (!Number.isFinite(p.from)) return null;   // v100: дом без года — ни переезда в него, ни из него
  for (const q of ps) if (q !== p && Number.isFinite(q.from) && q.from < p.from) prev = q;
  return prev && distanceKm(prev.pt, p.pt) > 100 ? prev.pt : null;
}
const samePlace = (a, b) => !!a && !!b && distanceKm(a, b) < 25;
// вкладка «Планы» открыта — глобус показывает «Хочу» вместо своих стран (кроссфейд в globe.setPlans)
function syncPlans() {
  const on = !introRunning && ui.tab === 'plans' && !pathState;   // v74: вкладка выбрана всегда, и при свёрнутой шторке
  if (globe && (globe._plansTo === 1) !== on) {
    globe.setPlans(on);
    // v52: в «Планах» глобус встаёт домом в центр (k = 1 — видно все маршруты); без дома — к странам «Хочу», как в v49.
    // При уходе с «Планов» — обратно к своим
    // v91 (решение Романа): при входе в «Планы» глобус НЕ поворачивается — остаётся в том же положении, что на «Странах»;
    // дуги от дома растут сразу
    globe.arcT0 = on && !rm() ? performance.now() : 0;
    syncPlans.flew = false;
    // v93 (решение Романа): в «Планах» глобус крупнее — почти во всю ширину (plansK), приближается плавно, без поворота;
    // самовращение — как на «Странах», до первого касания уже в «Планах» (касание на «Странах» его не отменяет).
    // Ушли из «Планов» — масштаб обратно к обзорному (если его не меняли руками), а «трогали ли» — как было на «Странах»
    if (on) {
      ui.touchedOut = ui.touched; ui.touched = false; spinSince = performance.now();
      syncPlans.k = plansK();
      if (!ui.selected && Math.abs(globe.k - 1) < 0.05) flyTo(globe.lon0, globe.lat0, syncPlans.k, 900);
    } else {
      ui.touched = ui.touched || !!ui.touchedOut;
      if (!ui.selected && Math.abs(globe.k - (syncPlans.k || 1)) < 0.05 && globe.k !== 1) flyTo(globe.lon0, globe.lat0, 1, 700);
    }
  }
}
// v93: масштаб «Планов» — по шторке, свёрнутой до капсулы: радиус 0,5 ширины экрана (с k = 1 — 0,46), но не выше, чем
// помещается между шапкой и меню. Ракурс тот же (шар не поворачивается); если дом при таком масштабе ушёл бы за край
// кадра — масштаб меньше, до k = 1
function plansK() {
  return 1;   // v99 (решение Романа): глобус во всех вкладках одного размера и в одном месте — в «Планах» не крупнее
  const L = globeLayout(0), W = innerWidth;
  const kMax = Math.max(1, Math.min(1.15, Math.min(W * 0.5, L.avail * 0.5) / L.baseR));
  const hm = store.data.home;
  if (!hm) return kMax;
  const top = ($('#stats')?.getBoundingClientRect().bottom || 100) + 6, bot = appH() - (sheet.barZone || 82) - 6;
  const a = toVec(hm.lon, hm.lat), q = globe.view(a[0], a[1], a[2]);
  const inside = (k) => { const R = L.baseR * k, x = L.cx + R * q[0], y = L.cy - R * q[1]; return x > 16 && x < W - 16 && y > top + 16 && y < bot - 16; };
  for (let k = kMax; k > 1; k -= 0.01) if (inside(k)) return k;
  return 1;
}
// v54: маршруты «Планов» — от дома к каждой стране «Хочу» по большому кругу, приподнятые над Землёй (как на заставке).
// Рисуются всегда целиком и одной линией: то, что видно, — ярко; то, что ушло за Землю, — тем же цветом, но тускло
// («за шаром»). Поэтому при вращении ничего не появляется кусками и не висит отдельно.
const WISH_LIFT = 0.2;
const wishLift = (om) => WISH_LIFT * Math.min(1, om / 1.3);
// поворот «мир → вид» для произвольной камеры (как Globe.view)
function viewAt(lon0, lat0) {
  const l = lon0 * Math.PI / 180, p = lat0 * Math.PI / 180, c0 = Math.cos(l), s0 = Math.sin(l), cp = Math.cos(p), sp = Math.sin(p);
  return (X, Y, Z) => { const W = X * c0 + Y * s0; return [Y * c0 - X * s0, cp * Z - sp * W, sp * Z + cp * W]; };
}
// точки дуги: [x, y, z] в долях радиуса (z — глубина поднятой точки), t — доля пути
function wishArcSamples(a, b, e, view, N0) {
  const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), om = Math.acos(dot), so = Math.sin(om) || 1;
  const N = N0 || Math.max(16, Math.round(om * 40)), hmax = wishLift(om), out = [];
  for (let i = 0; i <= N; i++) {
    const t = Math.min(e, i / N), k1 = Math.sin((1 - t) * om) / so, k2 = Math.sin(t * om) / so;
    const q = view(a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2);
    // v215 (Роман: «дуги на „Планах“ кривые и плоские, прилипли к краю шара»): подъём — как у дуг «Стран»/«Пути», в мире, без
    // сплющивания у горизонта (v201 прижимала дугу к силуэту — отсюда изломы и обрыв на краю). Дуга — выпуклая, над шаром;
    // за шаром скрыто только то, что закрыто самой Землёй (поднятая точка внутри круга и позади)
    const L = globe && globe.mapMode ? 1 : 1 + hmax * Math.sin(Math.PI * t);   // v28x: на карте — большой круг в проекции, без подъёма
    const x = q[0] * L, y = q[1] * L, z = q[2] * L;
    out.push([x, y, z, x * x + y * y < 1 && z < 0]);
    if (t >= e) break;
  }
  return out;
}
// камера для «Планов»: дом виден (не дальше 60° от центра), а маршрутов видно как можно больше целиком.
// Перебор центров вокруг дома; при равенстве — ближе к «дом чуть ниже центра» (v53)
// v86: ракурс «Планов» — только поворот, масштаб прежний (k = 1, решение Романа). Сначала прежний ракурс (v58: видимая
// доля маршрутов и страны на видимой стороне), затем его доворот не больше чем на 35° — до того, при котором на экране
// (между шапкой и шторкой, по ширине; при шторке посередине и спрятанной) больше всего маршрута, включая тусклую часть
// «за шаром», поднятую над Землёй, и капли-метки. Стран на видимой стороне не меньше, чем было; из равных — ближе к прежнему
function wishCamera(hm, wishes) {
  const a = toVec(hm.lon, hm.lat), bs = wishes.map(w => toVec(w.lon, w.lat));
  const LAT_MAX = 60;   // v58: без вида «через полюс»
  const pref = { lon: hm.lon, lat: Math.max(-LAT_MAX, Math.min(LAT_MAX, hm.lat + 12)) };
  const W = innerWidth, M = 8, PIN = 34;
  const top = ($('#stats')?.getBoundingClientRect().bottom || 100) + 10;
  const boxes = [sheet.snaps.mid, 0].map(v => { const L = globeLayout(v); return { R: L.baseR, cx: L.cx, cy: L.cy, bot: appH() - Math.max(sheet.barZone || 0, Math.min(v, sheet.snaps.mid)) - 6 }; });
  const Bm = boxes[0];
  const look = (lon, lat) => {
    const view = viewAt(lon, lat), hq = view(a[0], a[1], a[2]);
    if (hq[2] < 0.5) return null;
    const pts = [[hq, 0]];
    let old = 0, ends = 0;
    for (const b of bs) {
      const sm = wishArcSamples(a, b, 1, view, 24);
      for (const p of sm) pts.push([p, 0]);
      old += sm.filter(p => !p[3] && (() => { const x = Bm.cx + Bm.R * p[0], y = Bm.cy - Bm.R * p[1]; return x > 8 && x < W - 8 && y > top && y < Bm.bot; })()).length / sm.length;
      const end = sm[sm.length - 1];
      if (end[2] > 0.1) { ends++; pts.push([end, PIN]); const x = Bm.cx + Bm.R * end[0], y = Bm.cy - Bm.R * end[1]; if (x > 8 && x < W - 8 && y > top + 34 && y < Bm.bot) old += 1; }
    }
    let inside = 1;
    for (const b of boxes) {
      let n = 0;
      for (const [p, m] of pts) { const x = b.cx + b.R * p[0], y = b.cy - b.R * p[1]; if (x > M && x < W - M && y > top + m && y < b.bot) n++; }
      inside = Math.min(inside, n / pts.length);
    }
    return { lon, lat, old, ends, inside };
  };
  // 1) прежний ракурс
  let base = null;
  for (let dlat = -70; dlat <= 70; dlat += 10) for (let dlon = -120; dlon <= 120; dlon += 10) {
    const lat = Math.max(-LAT_MAX, Math.min(LAT_MAX, hm.lat + dlat)), c = look(hm.lon + dlon, lat);
    if (!c) continue;
    c.d = angularDistance(c.lon, c.lat, pref.lon, pref.lat);
    if (!base || c.old > base.old + 0.02 || (Math.abs(c.old - base.old) <= 0.02 && c.d < base.d)) base = c;
  }
  if (!base) return pref;
  // 2) небольшой доворот (не дальше 35° от прежнего), чтобы маршруты поместились
  let best = { ...base, d: 0 };
  for (let dlat = -35; dlat <= 35; dlat += 5) for (let dlon = -70; dlon <= 70; dlon += 5) {
    const lat = Math.max(-LAT_MAX, Math.min(LAT_MAX, base.lat + dlat)), c = look(base.lon + dlon, lat);
    if (!c || c.ends < base.ends) continue;
    c.d = angularDistance(c.lon, c.lat, base.lon, base.lat);
    if (c.d > 35) continue;
    if (c.inside > best.inside + 0.01 || (Math.abs(c.inside - best.inside) <= 0.01 && c.d < best.d)) best = c;
  }
  return { lon: best.lon, lat: best.lat };
}
function flyToHome() {
  const hm = store.data.home;
  flyToHome.ok = !!hm && store.all.some(c => c.status === 'wish');
  if (!flyToHome.ok) return false;
  if (globe.mapMode) { flyOverview(); return true; }   // v28x: на карте «Планы» — вся карта (дом и дуги видны целиком)
  const cam = wishCamera(hm, globe.wishMarks.length ? globe.wishMarks : []);
  flyTo(cam.lon, cam.lat, 1);
  return true;
}
// v76: общий штрих дуг «Планов» и «Пути»: 2 px цветом, тёмная подложка 4,5 px; часть за шаром — 1,5 px, прозрачность 28%;
// конец за шаром — тусклая точка. xy — экранные точки [x, y, за шаром].
// Цвет (v107): «Планы» — T.wish пунктиром без свечения (вариант В: Фиолет #AB83FF, 5/4, 1,7 px), «Путь» — белое ядро + свечение акцента.
// v107: свечение линии — три слоя штриха акцента (шире и прозрачнее → уже и плотнее): «градиент» поперёк линии.
// Не shadowBlur: Safari рисует тень мимо globalAlpha
function glowStroke(ctx, pts, core = 1.8, alpha = 1, k = 1) {
  const c = TH.globe.routeGlow;
  for (const [w, a] of [[core * 5.2, 0.07], [core * 3.4, 0.13], [core * 2.1, 0.30]]) { ctx.globalAlpha = alpha * a * k; ctx.lineWidth = w; ctx.strokeStyle = c; strokePts(ctx, pts); }
}
// маршрут «Пути» (v108, решение Романа): так же, как маршруты «Планов» (strokeArc), только сплошной линией — T.pathRoute #AB83FF 1,7 px,
// тёмная подложка, тусклая часть за шаром; без белого ядра и свечения. Только что прилетевшая дуга (hot) — чуть толще и светлее.
// Переезд между домами — прежний нейтральный пунктир
function strokeRoute(ctx, xy, alpha, { endDot = false, dash = false, hot = 0, paint = null, ends = null } = {}) {
  if (dash) {   // переезд между домами — как в v107: подложка, слабое свечение, нейтральный пунктир
    ctx.setLineDash([6, 5]);
    const fr = xy.map(p => [p[0], p[1], !p[2]]);
    ctx.globalAlpha = alpha; ctx.lineWidth = 4.2; ctx.strokeStyle = TH.globe.routeUnder; strokePts(ctx, fr);
    glowStroke(ctx, fr, 1.7, alpha, 1 + hot * 1.4);
    ctx.globalAlpha = alpha; ctx.lineWidth = 1.4; ctx.strokeStyle = rgba(TH.globe.neutral, 0.7); strokePts(ctx, fr);
    ctx.setLineDash([]);
    return;
  }
  // v234: «Шёлк» — paint: градиент дуги (silkGrad, кэш на маршруте); только что прилетевшая — свой, светлее, пока горит
  const P = TH.pathRoute, g = hot > 0 && ends ? silkGrad(ctx, ends, hot) : paint || TH.silk.route;
  strokeArc(ctx, xy, g, alpha, { endDot, w: TH.silk.w + P.hotW * hot });
}
// v234 «Шёлк» (прототип Codex World-Colors, MODEL.drawing.silk): линейный градиент по хорде дуги — от дома (0) к концу (1):
// base цвета маршрутов → route (54 %) → белый. ends — [x0, y0, x1, y1] экранные начало и конец всей дуги. hot — светлее к белому
function silkGrad(ctx, ends, hot = 0) {
  const S = TH.silk, [x0, y0, x1, y1] = ends, k = hot > 0 ? TH.pathRoute.hotLight * hot : 0;
  const from = k ? mixHex(S.from, '#FFFFFF', k) : S.from, mid = k ? mixHex(S.route, '#FFFFFF', k) : S.route;
  if (Math.abs(x1 - x0) + Math.abs(y1 - y0) < 1) return mid;   // нулевая хорда — градиент не рисуется, берём цвет маршрута
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, from); g.addColorStop(S.mid, mid); g.addColorStop(1, '#FFFFFF');
  return g;
}
// концы всей дуги на экране (дом и цель): a, b — точки на шаре (toVec)
function arcEnds(a, b) {
  const R = globe.R, cx = globe.cx, cy = globe.cy, p = globe.view(a[0], a[1], a[2]), q = globe.view(b[0], b[1], b[2]);
  return [cx + R * p[0], cy - R * p[1], cx + R * q[0], cy - R * q[1]];
}
const mixHex = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
// 8 дек.: dash — массив штриха (маршруты «Планов» — пунктир без свечения, см. T.wishRoute), w — толщина линии
// v234 «Шёлк»: подложка T.silk.under (#050813 63 %), цветная линия w (color — градиент silkGrad или цвет), светлая середина
// T.silk.core белым 88 %; подложка и середина растут вместе с w (горячая дуга). Без shadowBlur
function strokeArc(ctx, xy, color, alpha, { endDot = false, dash = false, w = 2 } = {}) {
  // v355: на шаре «Паспорт» «Шёлк» (по умолчанию) — та дуга, что на экране сейчас (pE/pI ниже); Нить, Сияние, Пунктир — stylePts (через silkPts)
  // v356 (Роман 20.12: «Я хочу как раньше плиз»): «Шёлк как на слайде» отменён — паспортная дуга возвращена дословно как в v353
  if (!dash && passMode() && TH.silk.style === 'silk') {   // pE: «Паспорт» — дуга как в карточке: тёмная подложка, ореол акцента, яркая линия, светлое ядро
    const fr = xy.map(p => [p[0], p[1], !p[2]]);
    // pI (ревьюер п.3): 1 px, градиент вдоль дуги — у города белая 0,7, к дому #9B6BFF 0,25, последние 15 % у дома гаснут (без «паука»)
    const a0 = fr[0], a1 = fr[fr.length - 1];
    if (!a0 || !a1 || (Math.abs(a1[0] - a0[0]) + Math.abs(a1[1] - a0[1]) < 1)) return;
    // v28x: на карте дуга через шов — два куска; градиент «дом → город» идёт по каждому куску своей частью (по длине пути), а не по хорде
    // дом → город (хорда через весь мир гасила кусок у дома целиком)
    if (globe.mapMode && fr.length > 2) {
      const seam = globe.R * Math.PI, parts = [[]]; let L = 0, lx = null, ly = 0;
      for (const p of fr) { if (!p[2]) { if (parts[parts.length - 1].length) parts.push([]); lx = null; continue; } if (lx != null && Math.abs(p[0] - lx) > seam) parts.push([]); else if (lx != null) L += Math.hypot(p[0] - lx, p[1] - ly); parts[parts.length - 1].push([p[0], p[1], L]); lx = p[0]; ly = p[1]; }
      if (parts.filter(q => q.length > 1).length > 1 && L > 1) {
        const S = [[0, [155, 107, 255, 0]], [0.15, [155, 107, 255, 0.25]], [0.6, [205, 185, 255, 0.45]], [1, [255, 255, 255, 0.7]]];
        const at = (t) => { let i = 0; while (i < S.length - 2 && t > S[i + 1][0]) i++; const [t0, c0] = S[i], [t1, c1] = S[i + 1], f = Math.max(0, Math.min(1, (t - t0) / (t1 - t0))); return `rgba(${c0.slice(0, 3).map((v, j) => Math.round(v + (c1[j] - v) * f)).join(',')},${+(c0[3] + (c1[3] - c0[3]) * f).toFixed(3)})`; };
        for (const q of parts) {
          if (q.length < 2) continue;
          const A = q[0], B = q[q.length - 1], ta = A[2] / L, tb = B[2] / L, g = ctx.createLinearGradient(A[0], A[1], B[0], B[1]);
          g.addColorStop(0, at(ta)); for (const [t] of S) if (t > ta && t < tb) g.addColorStop((t - ta) / (tb - ta), at(t)); g.addColorStop(1, at(tb));
          const seg = q.map(v => [v[0], v[1], true]);
          ctx.strokeStyle = g; ctx.globalAlpha = alpha * 0.22; ctx.lineWidth = 3; strokePts(ctx, seg);
          ctx.globalAlpha = alpha; ctx.lineWidth = 1; strokePts(ctx, seg);
        }
        return;
      }
    }
    const lg = ctx.createLinearGradient(a0[0], a0[1], a1[0], a1[1]);
    lg.addColorStop(0, 'rgba(155,107,255,0)'); lg.addColorStop(0.15, 'rgba(155,107,255,0.25)'); lg.addColorStop(0.6, 'rgba(205,185,255,0.45)'); lg.addColorStop(1, 'rgba(255,255,255,0.7)');
    ctx.strokeStyle = lg;
    ctx.globalAlpha = alpha * 0.22; ctx.lineWidth = 3; strokePts(ctx, fr);
    ctx.globalAlpha = alpha; ctx.lineWidth = 1; strokePts(ctx, fr);
    return;
  }
  if (dash) ctx.setLineDash(Array.isArray(dash) ? dash : [6, 5]);   // v79: переезд между домами — пунктир
  // v127 (Роман: «ужасно отображаются маршруты»): часть дуги за шаром и точка конца за шаром больше не рисуются —
  // сквозь глобус просвечивал веер дуг на обратной стороне. Видно только то, что над видимой стороной шара
  ctx.globalAlpha = alpha;
  const fr = xy.map(p => [p[0], p[1], !p[2]]);
  silkPts(ctx, fr, color, alpha, w);
  if (dash) ctx.setLineDash([]);
}
function silkPts(ctx, fr, color, alpha, w) {
  const S = TH.silk, d = w - S.w;
  if (S.style !== 'silk' && TH.routeStyle[S.style]) { stylePts(ctx, fr, color, alpha, d, S.style); return; }   // v355: Нить / Сияние / Пунктир
  ctx.globalAlpha = alpha; ctx.lineWidth = S.under + d; ctx.strokeStyle = S.underC; strokePts(ctx, fr);   // тёмная подложка (обе темы): читается на снимке и на снегу
  ctx.lineWidth = w; ctx.strokeStyle = color; strokePts(ctx, fr);
  ctx.globalAlpha = alpha * S.coreA; ctx.lineWidth = S.core + d * 0.5; ctx.strokeStyle = '#FFFFFF'; strokePts(ctx, fr);
  ctx.globalAlpha = alpha;
}
// v355 (Роман, бэклог d-routes: «Типы маршрутов: Шёлк, Нить, Сияние, Пунктир … по умолчанию „Шёлк“»): три стиля к «Шёлку» —
// параметры T.routeStyle (по слайду Романа). color — градиент дуги silkGrad (кэш на маршруте) или цвет; d — прибавка «горячей» дуги.
// Без shadowBlur и без новых объектов в кадре (массив штриха — токен)
function stylePts(ctx, fr, color, alpha, d, st) {
  const P = TH.routeStyle[st], S = TH.silk;
  if (st === 'thread') {   // Нить: тонкая чёткая линия одним цветом маршрутов на узкой подложке
    ctx.globalAlpha = alpha; ctx.lineWidth = P.under + d; ctx.strokeStyle = P.underC; strokePts(ctx, fr);
    ctx.lineWidth = P.w + d * 0.5; ctx.strokeStyle = S.route; strokePts(ctx, fr);
  } else if (st === 'glow') {   // Сияние: мягкий ореол base (шире и прозрачнее → уже и плотнее), линия, белая середина
    ctx.strokeStyle = S.from;
    for (const [hw, a] of P.halo) { ctx.globalAlpha = alpha * a; ctx.lineWidth = hw + d * 2; strokePts(ctx, fr); }
    ctx.globalAlpha = alpha; ctx.lineWidth = P.w + d; ctx.strokeStyle = color; strokePts(ctx, fr);
    ctx.globalAlpha = alpha * P.coreA; ctx.lineWidth = P.core + d * 0.5; ctx.strokeStyle = '#FFFFFF'; strokePts(ctx, fr);
  } else {   // Пунктир: штрих с круглыми концами на такой же пунктирной подложке, одним цветом маршрутов (как на слайде, без градиента)
    ctx.setLineDash(P.dash);   // фаза штриха — ctx.lineDashOffset (ставит вызывающий: «Планы» — по длине дуги)
    ctx.globalAlpha = alpha; ctx.lineWidth = P.under + d; ctx.strokeStyle = P.underC; strokePts(ctx, fr);
    ctx.lineWidth = P.w + d; ctx.strokeStyle = S.route; strokePts(ctx, fr);
    ctx.setLineDash(P.none);
  }
  ctx.globalAlpha = alpha;
}
// v115: маршруты «Хочу» тоже под общим переключателем «Маршруты» (pathRoutes.on): выключили — гаснут за ROUTE_FADE, включили — проявляются
function syncWishRoutes() {
  const W = pathRoutes.wish, to = pathRoutes.on ? 1 : 0;
  if (W.to === to) return;
  const now = performance.now(), v = wishRoutesA(now);
  if (rm() || !globe) { pathRoutes.wish = { from: to, to, t0: 0 }; return; }
  pathRoutes.wish = { from: v, to, t0: now }; pathRoutes.busy = Math.max(pathRoutes.busy, now + ROUTE_FADE); globe.dirty = true;
}
function wishRoutesA(now = performance.now()) {
  const W = pathRoutes.wish; if (!W.t0) return W.to;
  const k = Math.min(1, (now - W.t0) / ROUTE_FADE);
  return W.from + (W.to - W.from) * k;
}
function drawWishArcs(ctx) {
  const m = globe.plans * wishRoutesA(), hm = store.data.home;
  const arcs = globe.wishArcs || globe.wishMarks;
  if (m <= 0 || !hm || !arcs.length) return;
  const a = toVec(hm.lon, hm.lat);
  const now = performance.now(), growing = globe._plansTo === 1;
  // появляются — растут из дома (после того как камера почти доехала, с шагом 60 мс); уходят — гаснут
  const grow = (i) => { if (!growing) return 1; const g = globe.arcT0 ? Math.max(0, Math.min(1, (now - globe.arcT0 - i * 60) / 600)) : m; return Math.max(0.001, 1 - Math.pow(1 - g, 2)); };
  let wi = -1;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const w of arcs) {
    const b = toVec(w.lon, w.lat), e = grow(++wi);
    globe.frame();
    const R = globe.R, cx = globe.cx, cy = globe.cy;
    const sm = wishArcSamples(a, b, e, (X, Y, Z) => globe.view(X, Y, Z));
    // страна на обратной стороне — тусклая точка в конце маршрута (капля там не рисуется)
    const end = sm[sm.length - 1];
    // v190 (Роман: «дуги на „Планах“ такие же, как на „Странах“»): сплошные, цвет, толщина и подъём — как маршруты «Стран»/«Пути»
    // (T.pathRoute, тот же wishArcSamples); пунктира T.wishRoute больше нет
    // v215: часть дуги, ушедшая за плоскость горизонта (поднятая над краем, но уже «за» шаром), гаснет плавно — без обрыва
    // на краю и без узкой петли над домом, когда дуга уходит через полюс на обратную сторону
    const xy = sm.map(p => [cx + R * p[0], cy - R * p[1], p[3]]), fa = sm.map(p => p[3] ? 0 : p[2] >= 0 ? 1 : Math.max(0, 1 + p[2] / 0.2));
    // v234: «Шёлк», как на «Странах» и «Пути» (градиент по хорде дом → цель; дуг «Планов» мало — градиент на кадр)
    const gr = silkGrad(ctx, arcEnds(a, b));
    // v355 (приёмка п.2): «Пунктир» — фаза штриха по длине дуги от дома (sL), чтобы куски у горизонта (по 2 точки) и основная дуга
    // шли одним рисунком, а не начинали штрих заново
    const dsh = TH.silk.style === 'dash', sL = dsh ? [0] : null;
    if (dsh) for (let i = 1; i < xy.length; i++) sL.push(sL[i - 1] + Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]));
    const vis = xy.map((p, i) => [p[0], p[1], p[2] || fa[i] < 1]);
    if (dsh) { const j = vis.findIndex(p => !p[2]); ctx.lineDashOffset = j > 0 ? sL[j] : 0; }
    strokeArc(ctx, vis, gr, m, { endDot: e >= 1 && end[2] <= 0.05, w: TH.silk.w });
    for (let i = 1; i < xy.length; i++) {
      const f = Math.min(fa[i - 1], fa[i]), g = Math.max(fa[i - 1], fa[i]);
      if (g <= 0 || (f >= 1)) continue;
      const seg = [[xy[i - 1][0], xy[i - 1][1], true], [xy[i][0], xy[i][1], true]];
      if (dsh) ctx.lineDashOffset = sL[i - 1];
      silkPts(ctx, seg, gr, m * (f + g) / 2, TH.silk.w);
    }
    if (dsh) ctx.lineDashOffset = 0;
  }
  ctx.restore();
}
// ——— v65: «Показать маршруты» во вкладке «Путь». Дуга вылетает из дома (без дома — от предыдущей страны, цепочкой)
// в страну, когда та загорается: растёт ~0,7 с янтарём с ярким «кометным» концом, потом остаётся тонкой и полупрозрачной.
// Прошлые дуги остаются — к концу веер всех маршрутов. Вне проигрывания — все дуги до выбранного года, статично.
// Подъём и «за шаром» — как у маршрутов «Планов» (wishArcSamples); точки дуги в мире считаются один раз на маршрут,
// на кадр — только поворот к камере, и только если камера сдвинулась или дуга растёт.
const ROUTE_GROW = 1300, ROUTE_HOT = 600, ROUTE_FADE = 350;   // v337 (Роман 19.12: «когда ставишь дуги, сильно быстро летят — плавнее запускать»): рост 700 → 1300 мс
// v76: маршруты включены по умолчанию; выключили галочкой — запоминается ('0'; '' — так выключали до v76)
const pathRoutes = { on: (() => { try { const v = localStorage.getItem('world-path-routes'); return v == null || v === '1'; } catch { return true; } })(), map: new Map(), fade: null, busy: 0, wish: null, intro: null, orbit: null };   // v334: orbit — дуги заставки Orbit { plan, clock, k }
pathRoutes.wish = { from: pathRoutes.on ? 1 : 0, to: pathRoutes.on ? 1 : 0, t0: 0 };
const ID_VIEW = (X, Y, Z) => [X, Y, Z];
function routeTarget(c) {
  const x = keyCity(c); if (x) return [x.lon, x.lat];   // v76: главный из ваших городов (v90: капля «Стран» — в столице, дуга «Пути» — в город, где были)
  const rs = (globe.hi || globe.lo)?.get(c.id);
  return rs && rs.length ? labelPoint(rs.reduce((a, b) => (b.area > a.area ? b : a))) : null;
}
function setPathRoutes(on) {
  pathRoutes.on = on;
  try { localStorage.setItem('world-path-routes', on ? '1' : '0'); } catch { }
  syncPathRoutes();
}
// конец дуги «Пути»: страна бывшего дома — сам бывший дом (город из истории домов), иначе главный из ваших городов (routeTarget)
function routeEnd(c, ps) {
  const p = ps.find(p => p.c.id === c.id && !samePlace(p.pt, store.data.home));
  if (p) return p.pt;
  const tg = routeTarget(c);
  return tg ? { lon: tg[0], lat: tg[1] } : null;
}
// v79: какие дуги должны быть сейчас. v96 (решение Романа): все дуги — из нынешнего дома (не из дома, где жили в год поездки;
// и при проигрывании по годам), к бывшему дому — своя дуга. Ближе 100 км к дому дуги нет (поездки по своему городу и окрестностям).
// Выбрана страна — только её дуга: одна, из дома. Иначе — по одной дуге на страну, по порядку, до текущей загорающейся;
// без дома — цепочкой от предыдущей страны
// v115: вкладка, на которой сейчас рисуются дуги «Маршрутов» из pathRoutes.map: «Путь» или «Страны» (как у капель — globe.dropMode)
// v131: «Оформление» из Настроек — над глобусом «Стран» (капли или флаги, дуги из дома): пины и маршруты меняются на глазах
const globeTab = () => (ui.tab === 'profile' && lookUI.root) || ui.tab === 'add' ? 'countries' : ui.tab;
const countriesRoutes = () => globeTab() === 'countries' && !pathState;
function pathRouteWant() {
  const want = [], seen = new Set();
  if (!globe || !(pathState || countriesRoutes())) return want;
  const ps = homePeriods(), home = store.data.home;
  const add = (a, b, move, cid) => {
    if (!a || !b || distanceKm(a, b) <= 100) return;
    const key = `${a.lon.toFixed(3)},${a.lat.toFixed(3)}|${b.lon.toFixed(3)},${b.lat.toFixed(3)}`;
    if (seen.has(key)) return;
    seen.add(key); want.push({ key, a, b, move, cid });
  };
  // v115 (Роман: «тоггл по маршрутам — рабочим на всех вкладках»): «Страны» — дуги из нынешнего дома к каждой своей стране,
  // тем же штрихом, что на «Пути» (strokeRoute: #AB83FF 1,7 px, тёмная подложка, без свечения). Конец — там, где капля страны
  // (столица, capitalPoint; без координат столицы — главный город), страна бывшего дома — сам бывший дом (как на «Пути»).
  // Без нынешнего дома дуг нет (цепочка «Пути» держится на датах, а на «Странах» порядка нет). Открыта страна — только её дуга
  if (!pathState) {
    if (!home) return want;
    for (const c of store.countries) {
      if (c.status === 'wish' || (ui.selected && c.id !== ui.selected)) continue;
      const p = ps.find(p => p.c.id === c.id && !samePlace(p.pt, home));
      const cp = !p && c.cities.length ? capitalPoint(c) : null;
      add(home, p ? p.pt : cp || routeEnd(c, ps), false, c.id);
    }
    return want;
  }
  if (pathState.sel) {
    const c = store.country(pathState.sel);
    if (!c) return want;
    // v81: одна дуга в страну (главный город). v96 (решение Романа): только из нынешнего дома — не из дома каждой поездки
    const b = routeEnd(c, ps), f = pathFirst(c);
    if (b && (pathState.all || f == null || f <= pathState.year)) add(home, b, false, c.id);
    return want;
  }
  const dated = store.countries.filter(c => pathFirst(c)).sort(pathOrder);
  const fi = pathState.focus && !pathState.all ? dated.findIndex(c => c.id === pathState.focus) : -1;
  let prev = null;
  for (let i = 0; i < dated.length; i++) {
    const c = dated[i];
    if (fi >= 0 && i > fi) break;
    // v82: переезды дугой не рисуем. v96 (решение Романа): все дуги — из нынешнего дома (и в год, когда жили в другом месте);
    // страна бывшего дома — дуга к нему ([дом] → [бывший дом]); страна нынешнего дома — дом там же, дуги нет
    const b = routeEnd(c, ps); if (!b) continue;
    const a = home || prev; prev = b;
    if (visibleStatus(c)) add(a, b, false, c.id);
  }
  return want;
}
function syncPathRoutes() {
  const M = pathRoutes.map, now = performance.now();
  syncWishRoutes();
  if (!pathRoutes.on || !globe || !(pathState || countriesRoutes())) {
    if (M.size) { pathRoutes.fade = { t0: now, list: [...M.values()] }; pathRoutes.busy = now + ROUTE_FADE; M.clear(); globe.dirty = true; }
    return;
  }
  const keep = new Set();
  for (const w of pathRouteWant()) {
    keep.add(w.key);
    let r = M.get(w.key);
    if (!r) {
      const a = toVec(w.a.lon, w.a.lat), b = toVec(w.b.lon, w.b.lat);
      const grow = pathPlaying && w.cid === pathState.focus && !rm();
      // v115: на «Странах» (и при включении переключателем) новые дуги проявляются за ROUTE_FADE, а не появляются рывком
      const fi = !grow && !pathState && !rm() && !introRunning ? now : 0;   // d177: на заставке растут по её часам (pathRoutes.intro)
      r = { key: w.key, cid: w.cid, end: w.b, a, b, move: w.move, world: wishArcSamples(a, b, 1, ID_VIEW), t0: grow ? now : 0, tf: null, cam: '', xy: null, fi };
      M.set(w.key, r);
      if (fi) pathRoutes.busy = Math.max(pathRoutes.busy, now + ROUTE_FADE);
      if (grow) pathRoutes.busy = Math.max(pathRoutes.busy, now + ROUTE_GROW + ROUTE_HOT);
    } else if (r.tf != null && pathPlaying) { r.t0 += now - r.tf; r.tf = null; pathRoutes.busy = Math.max(pathRoutes.busy, r.t0 + ROUTE_GROW + ROUTE_HOT); }   // пауза снята — дуга продолжает с того же места
  }
  for (const k of [...M.keys()]) if (!keep.has(k)) M.delete(k);
  if (!M.size) pathRoutes.fade = null;
  globe.dirty = true;
}
// пауза: растущие дуги и их «горячий» хвост замирают
function freezePathRoutes() { const now = performance.now(); for (const r of pathRoutes.map.values()) if (r.t0 && r.tf == null && now - r.t0 < ROUTE_GROW + ROUTE_HOT) r.tf = now; pathRoutes.busy = 0; }
// экранные точки дуги до доли e: [x, y, за шаром]; кэш по положению камеры и e
function routeXY(r, e) {
  const cam = `${globe.lon0},${globe.lat0},${globe.R},${globe.cx},${globe.cy},${e},${globe.mapMode}`;
  if (r.cam === cam) return r.xy;
  const W = r.world, N = W.length - 1, f = e * N, n = Math.floor(f), R = globe.R, cx = globe.cx, cy = globe.cy;
  const pt = (x, y, z) => { const q = globe.view(x, y, z); return [cx + R * q[0], cy - R * q[1], q[0] * q[0] + q[1] * q[1] < 1 && q[2] < 0]; };
  const xy = [];
  for (let i = 0; i <= Math.min(n, N); i++) xy.push(pt(W[i][0], W[i][1], W[i][2]));
  if (n < N && f > n) { const u = f - n, p = W[n], q = W[n + 1]; xy.push(pt(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u)); }
  r.cam = cam; r.xy = xy;
  return xy;
}
// после заставки: дуги уже на глобусе — выросли на заставке (d177), ничего не проявляется заново
function revealPathRoutes() { syncPathRoutes(); }
function drawPathRoutes(ctx) {
  const PR = pathRoutes, now = performance.now();
  // d177: часы заставки для дуг (PR.intro): live — t ставит runIntro; после заставки идут дальше, пока не догорят «горячие» концы
  const IP = PR.intro, T = IP ? (IP.live ? IP.t : IP.t + (now - IP.tEnd) * IP.sp) : null;
  if (IP && !IP.live && T > IP.last + ROUTE_HOT) PR.intro = null;
  // pD: на шаре «Паспорт» дуги гаснут при приближении (k 2,2 → 7: 100 % → 10 %) — вблизи не перечёркивают карту
  // pE (ревью): k 1,6 → 3 — до 40 %, к k 10 — до нуля (вблизи дуги не перечёркивают карту вовсе)
  const kk = globe.k, zA = passMode() ? (kk <= 1.4 ? 1 : Math.max(0, 1 - (kk - 1.4) / 1.8) ** 1.5) : 1;   // pG (п.7): гаснут при приближении — к k 3,2 нет   // pF: к k 3 — 25 %
  if (zA <= 0.01) return;
  let list = [...PR.map.values()], fadeA = zA;
  if (!list.length && PR.fade) {
    fadeA = zA * (1 - (now - PR.fade.t0) / ROUTE_FADE);
    if (fadeA <= 0) { PR.fade = null; return; }
    list = PR.fade.list;
  }
  if (!list.length) return;
  // Combine active country arcs at the geographic centre of the visible cluster.
  if(!pathState&&!IP&&!introRunning&&!ui.selected&&PIN_GROUP.on&&globe.arcClusters?.size){
    const buckets=new Map(), grouped=[];
    for(const r of list){
      const key=globe.arcClusters.get(r.cid);
      if(!key){grouped.push(r);continue}
      if(!buckets.has(key))buckets.set(key,[]);
      buckets.get(key).push(r);
    }
    for(const [key,rows] of buckets){
      const r=rows[0];if(rows.length===1){grouped.push(r);continue}
      if(r.combined?.key!==key||r.combined.count!==rows.length){
        const v=[0,0,0];for(const o of rows)for(let i=0;i<3;i++)v[i]+=o.b[i];
        const len=Math.hypot(...v);if(len<.001){grouped.push(r);continue}
        const b=v.map(n=>n/len);
        r.combined={key,count:rows.length,b,a:r.a,world:wishArcSamples(r.a,b,1,ID_VIEW),cam:'',xy:null,t0:0,fi:0};
      }
      grouped.push(r.combined);
    }
    list=grouped;
  }
  globe.frame();
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const heads = [];
  for (const r of list) {
    const t = r.tf ?? now, iv = T != null && r.it0 != null;
    const g = iv ? Math.max(0, Math.min(1, (T - r.it0) / r.idur)) : r.t0 ? Math.max(0, Math.min(1, (t - r.t0) / ROUTE_GROW)) : 1;
    if (g <= 0) continue;   // d177: дуга заставки ещё не вылетела
    // v187: дуга заставки тормозит мягче (1,4 вместо 2,4) — иначе она «доползала» последние проценты дольше, чем растёт пин
    const e = iv && r.ef ? Math.max(0.001, r.ef(T)) : Math.max(0.001, iv ? 1 - Math.pow(1 - g, 1.4) : g * g * g * (g * (g * 6 - 15) + 10));   // v337: новая дуга — мягкий старт и мягкая посадка (как Orbit)   // v311 a: конец дуги — ровно на краю пятна
    // v187 (Роман: «на концах загораются белые точки — плохо; должны органично появляться наши пины»): у дуг заставки (iv) нет
    // ни белой головы, ни белёсого «горячего» конца — дуга растёт своим цветом, а в точке посадки вырастает пин страны (globe.pinIntro)
    const hot = iv ? 0 : r.t0 ? (g < 1 ? 1 : Math.max(0, 1 - (t - r.t0 - ROUTE_GROW) / ROUTE_HOT)) : 0;   // только что прилетела — ещё горит
    const xy = routeXY(r, g < 1 ? Math.round(e * 400) / 400 : 1);
    // v76: штрих — общий с «Планами» (strokeArc), янтарём; «Был»/«Жил» одной толщины.
    // Только что прилетевшая дуга коротко светится, растущая — со светлым «кометным» концом (анимация проигрывания)
    // v108: «Путь» — как «Планы», сплошной линией #AB83FF; только что прилетевшая дуга чуть толще и светлее (hot)
    // v118: при ▶ / выбранном годе дуги прошлых лет приглушены до 30 %, дуги текущего года яркие
    const fa = fadeA * (r.fi ? Math.min(1, (now - r.fi) / ROUTE_FADE) : 1) * (pathFlagsOn() && r.cid && pathFirst(store.country(r.cid) || {}) !== pathState.year ? 0.3 : 1);
    // v234 «Шёлк»: градиент по хорде дуги кэшируется на маршруте — новый, только когда сдвинулась камера (r.cam), сменился цвет или слой
    const gk = r.cam + TH.silk.from + TH.silk.route + TH.silk.style;   // v355: ключ со стилем — при смене стиля градиент пересобирается (v356: оставлен)
    if (r.gk !== gk || r.gx !== ctx) { r.ends = arcEnds(r.a, r.b); r.grad = silkGrad(ctx, r.ends); r.gk = gk; r.gx = ctx; }
    strokeRoute(ctx, xy, fa, { endDot: g >= 1 && xy[xy.length - 1][2], dash: r.move, hot, paint: r.grad, ends: r.ends });
    if (iv) {
      // заставка: передний край чуть светлее цвета маршрутов (без белого и без точки) — дуга «летит», а не зажигает огонёк
      if (g < 1 && !r.orb) { const front = xy.map(p => [p[0], p[1], !p[2]]), tail = front.slice(Math.max(0, Math.floor(front.length * 0.75) - 1));
        ctx.globalAlpha = fadeA * 0.9; ctx.lineWidth = TH.silk.w + 0.5; ctx.strokeStyle = mixHex(TH.silk.route, '#FFFFFF', 0.3); strokePts(ctx, tail); }
    } else if (g < 1) {
      const front = xy.map(p => [p[0], p[1], !p[2]]), tail = front.slice(Math.max(0, Math.floor(front.length * 0.8) - 1));
      ctx.globalAlpha = fadeA; ctx.lineWidth = 2.4; ctx.strokeStyle = TH.globe.routeCore; strokePts(ctx, tail);
      const hd = xy[xy.length - 1]; if (!hd[2]) heads.push(hd);
    } else if (hot > 0) { const hd = xy[xy.length - 1]; if (!hd[2]) heads.push([hd[0], hd[1], hot]); }
  }
  // pE: узел дуг у дома — кольцо-хаб, как на карточке паспорта (под флагом страны, видно кольцом вокруг)
  const hm = store.data.home;
  if (passMode() && hm && Number.isFinite(hm.lat) && fadeA > 0.05) {
    const q = globe.project(hm.lon, hm.lat);
    // v338 (Роман 19.12: «не нравится самое начало заставки — там круг, наш дом»): в Orbit кольцо дома не висит в пустоте над
    // шаром в 3 px, а проявляется вместе с вылетом первой дуги (часы дуг 1180–1340, шар уже почти вырос) и чуть «вырастает» 60 → 100 %
    const O = pathRoutes.orbit, hk = O ? obSm(1180, 1340, O.clock) : 1;
    if (q.visible && q.z > 0.1 && hk > 0.01) {
      // v262 (Роман: «дом огромный — посмотри, какой круг»): кольцо-хаб вдвое меньше (17 → 8,5), обводки тоньше
      const rs = 0.6 + 0.4 * hk;
      ctx.globalAlpha = fadeA * hk; ctx.beginPath(); ctx.arc(q.x, q.y, 8.5 * rs, 0, 7); ctx.fillStyle = 'rgba(6,10,24,0.55)'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = TH.pathRoute.color; ctx.stroke();
      ctx.beginPath(); ctx.arc(q.x, q.y, 7.3 * rs, 0, 7); ctx.lineWidth = 1; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
    }
  }
  for (const [x, y, k] of heads) {
    const a = fadeA * (typeof k === 'number' ? k : 1), gr = ctx.createRadialGradient(x, y, 0, x, y, 11);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.35, rgba(TH.globe.routeGlow, 0.55)); gr.addColorStop(1, rgba(TH.globe.routeGlow, 0));
    ctx.globalAlpha = a; ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function flyToWish() {
  flyToWish.ok = false;
  const pts = store.all.filter(c => c.status === 'wish').map(c => countryCenter(c.id)).filter(Boolean);
  if (!pts.length) return;
  const fit = globe.fitFor([], pts);
  if (!fit) return;
  flyToWish.ok = true;
  // одна-две страны рядом — чуть ближе, разбросаны по миру — весь глобус
  const k = Math.max(1, Math.min(2.2, zoomForRadius(Math.max(fit.rad * 1.3, 0.25), globe.baseR, availHalf())));
  flyTo(fit.lon, Math.max(-35, Math.min(45, fit.lat)), k);
}
// v76: главный город страны — куда приходит дуга «Пути» (и капля «Стран», если координат столицы нет — v90):
// столица (по строке «Столица — …» в фактах справочника), если вы в ней были; иначе самый ранний по году; без годов — первый добавленный
const capCache = new Map();
function capitalNames(iso2) {
  if (capCache.has(iso2)) return capCache.get(iso2);
  const f = (facts[iso2] || []).find(t => /^Столица/.test(t)) || '';
  let m = (f.match(/^Столица[^—]*—\s*(.+)$/) || [])[1] || '';
  if (m.includes(':')) m = m.slice(m.indexOf(':') + 1);   // «Столица — сразу три: Претория, Кейптаун и Блумфонтейн.»
  const out = m.split(/[(.]/)[0].split(/,|\sи\s/).map(normName).filter(Boolean);
  capCache.set(iso2, out);
  return out;
}
const normName = (t) => String(t || '').trim().toLowerCase().replace(/ё/g, 'е');
function keyCity(c) {
  if (!c.cities.length) return null;
  const caps = capitalNames(c.iso2);
  const cap = caps.length && c.cities.find(x => caps.includes(normName(x.name)));
  if (cap) return cap;
  let best = c.cities[0], by = Infinity;
  for (const x of c.cities) { const y = x.years && x.years.length ? Math.min(...x.years) : Infinity; if (y < by) { by = y; best = x; } }
  return best;
}
// v100: город дома при переносе страны «Жил» в историю домов: главный из ваших городов (keyCity), иначе столица
// (координаты — data/capitals.json, название — из строки «Столица — …» справочника)
function homeCityFor(c) {
  const x = keyCity(c); if (x) return { name: x.name, lat: x.lat, lon: x.lon };
  const v = capitals[c.iso2]; if (!Array.isArray(v) || v.length !== 2) return null;
  const f = (facts[c.iso2] || []).find(t => /^Столица/.test(t)) || '';
  let m = (f.match(/^Столица[^—]*—\s*(.+)$/) || [])[1] || '';
  if (m.includes(':')) m = m.slice(m.indexOf(':') + 1);
  return { name: (m.split(/[(.]/)[0].split(/,|\sи\s/)[0] || '').trim().slice(0, 80) || c.name, lat: v[0], lon: v[1] };
}
// v90 (решение Романа): на «Странах» капля страны ВСЕГДА в столице (data/capitals.json), даже если вы там не были;
// город, совпадающий со столицей (по названию из фактов или ближе 15 км), отдельной точкой не рисуется — капля и есть этот город
function capitalPoint(c) {
  const v = capitals[c.iso2];
  return Array.isArray(v) && v.length === 2 ? { lon: v[1], lat: v[0] } : null;
}
function capitalCity(c, cp) {
  const caps = [...capitalNames(c.iso2), normName(c.name)];   // город-государство: «Монако», «Сингапур», «Гонконг»
  let best = null, bd = 15 / 6371;   // 15 км
  for (const x of c.cities) {
    if (x.lat == null) continue;
    const d = angularDistance(cp.lon, cp.lat, x.lon, x.lat);
    if (caps.includes(normName(x.name)) && d < 100 / 6371) return x;   // то же название и не дальше 100 км (тёзка в другой части страны — не столица)
    if (d < bd) { bd = d; best = x; }
  }
  return best;
}
function syncGlobe() {
  globe.styles = new Map(store.all.map(c => [c.id, fillStyle(globeStatus(c))]).filter(e => e[1]));   // v287: «Заливать свои страны: нет» — свои на шаре как чужие
  globe.isoOf = (id) => { const k = store.byId && store.byId.get(id); return k ? k.iso2 : null; };   // pJ: маска «своё» для шейдера полей
  // pE (ревью): на странице страны в «Паспорте» соседние свои страны гаснут до 25 % — герой страницы один
  if (passMode() && ui.selected) for (const [id, st] of globe.styles) if (id !== ui.selected && (st === 'visited' || st === 'lived')) globe.styles.set(id, 'dim');
  // первое фото города — миниатюра над пином при приближении (один проход по фото, а не поиск на каждый город)
  const firstPhoto = new Map();
  for (const p of photos.cache) { const k = p.country + '\u0001' + p.city, q = firstPhoto.get(k); if (!q || (p.added || 0) < (q.added || 0)) firstPhoto.set(k, p); }
  const pins = [], dropMode = globeTab() === 'countries' && !pathState;
  for (const c of store.all) {
    if (c.status === 'wish' || !visibleStatus(c)) continue;
    if (pathState && pathState.sel && c.id !== pathState.sel) continue;   // v79: в «Пути» с выбранной страной — только её города
    const on = c.id === ui.selected || (!!pathState && c.id === pathState.sel);
    const faint = isTransit(c) && !on;   // v102: транзит — капля и кружки приглушены (полупрозрачные); открытая страна — как обычно
    // v90: «Страны» — капля в столице (отдельный пин capDrop); нет координат столицы — старое правило (pin.key у главного города)
    const cp = dropMode && c.cities.length ? capitalPoint(c) : null;
    const cc = cp ? capitalCity(c, cp) : null;
    const capHome = false;   // v124: дом и бывшие дома — обычные пины (капля столицы есть и на доме)
    if (cp) pins.push({ lon: cp.lon, lat: cp.lat, label: cc ? cc.name : '', country: c.id, iso: c.iso2, city: cc ? cc.name : null, capDrop: true, open: on, n: c.cities.length, atHome: capHome, faint });
    const kc = cp ? null : keyCity(c);
    for (const x of c.cities) {
      const ph = firstPhoto.get(c.id + '\u0001' + x.name);
      pins.push({ lon: x.lon, lat: x.lat, label: x.name, country: c.id, iso: c.iso2, city: x.name, photo: !!ph, thumb: ph ? photos.thumbURL(ph.id) || null : null, always: on, prio: on ? 2 : 0,
        key: x === kc, underDrop: x === cc && !capHome, atHome: false, n: c.cities.length, faint });   // v96: в «Странах» снова дом (маяк, как в «Пути»; v84 убирал)
    }
  }
  globe.pins = pathFlagsOn() ? [] : pins;   // v118: при ▶ / выбранном годе вместо кружков городов с числами — флаги года и точки прошлых (drawPathFlags)
  // v76: «Страны» — одна капля на страну (globe.dropGroups); «Путь» — города кружками с числами, как раньше
  globe.dropMode = dropMode;
  syncHomes();
  globe.selected = pathState ? (pathState.sel || pathState.focus) : ui.selected;
  // атласный слой: названия своих стран; и маска для шейдера «свет там, где вы были»
  const src = globe.hi || globe.lo;
  globe.countryGeo = new Map();
  globe.countryLabels = store.all.filter(c => c.status !== 'wish' && visibleStatus(c) && !(pathState && pathState.sel && c.id !== pathState.sel)).map(c => {
    const rs = src.get(c.id); if (!rs || !rs.length) return null;
    const main = rs.reduce((a, b) => (b.area > a.area ? b : a));
    const [lon, lat] = labelPoint(main);
    globe.countryGeo.set(c.id, { lon, lat, rad: main.rad });   // v76: приблизили к стране — видны все её города
    return { name: c.name, rad: main.rad, lon, lat };
  }).filter(Boolean);
  // v48: метки стран «Хочу» для «Планов» — капля в глубине основного контура
  // v192: и страны «хочу снова» — одна метка в стране (их города — прошлые поездки, не планы), дуга от дома — как к остальным планам
  globe.wishMarks = store.all.filter(c => globeStatus(c) === 'wish' || (c.again && c.status !== 'wish' && !pathState)).map(c => {
    if (c.status !== 'wish') { const rs = src.get(c.id); if (!rs || !rs.length) return null; const [lon, lat] = labelPoint(rs.reduce((a, b) => (b.area > a.area ? b : a))); return { name: c.name, lon, lat, country: c.id, iso: c.iso2, again: true }; }
    // v132: у страны «Хочу» с городами — пин и маршрут в каждый город; без городов — как раньше, одна метка в стране
    if (c.cities.length) return c.cities.map(x => ({ name: x.name, lon: x.lon, lat: x.lat, country: c.id, iso: c.iso2 }));
    // v213: без городов — метка в столице (туда же идёт дуга); столицы нет в справочнике — середина страны
    const cp = capitalPoint(c); if (cp) return { name: c.name, lon: cp.lon, lat: cp.lat, country: c.id, iso: c.iso2 };
    const rs = src.get(c.id); if (!rs || !rs.length) return null;
    const [lon, lat] = labelPoint(rs.reduce((a, b) => (b.area > a.area ? b : a)));
    return { name: c.name, lon, lat, country: c.id, iso: c.iso2 };
  }).flat().filter(Boolean);
  // v213 (Роман, п.6): дуга «Хочу поехать» — ОДНА на страну, к столице: город-столица из ваших (если есть), иначе точка столицы
  // из справочника; столицы нет — к первому городу или метке страны. Метки (пины) городов остаются у каждого города
  const arcs = new Map();
  for (const w of globe.wishMarks) {
    if (arcs.has(w.country)) continue;
    const c = store.country(w.country); if (!c) continue;
    const cp = capitalPoint(c), cc = cp && c.status === 'wish' && c.cities.length ? capitalCity(c, cp) : null;
    const t = w.again ? w : cc ? { lon: cc.lon, lat: cc.lat } : cp || w;
    arcs.set(w.country, { name: c.name, lon: t.lon, lat: t.lat, country: c.id, iso: c.iso2 });
  }
  globe.wishArcs = [...arcs.values()];
  buildMask();
  const sc = ui.selected && store.country(ui.selected);
  // места — все одинаковые янтарные пины (тип места в данных остаётся, но не показывается)
  globe.markers = sc ? sc.places.filter(p => p.lat != null).map(p => ({ lon: p.lon, lat: p.lat, name: p.name, place: p.id })) : [];
  syncPathRoutes();
  globe.dirty = true;
}

// точка «глубже всего внутри» контура (упрощённый polylabel по сетке 24×24) — для подписи страны;
// у вытянутых стран (Чили, Норвегия, Хорватия) середина контура лежит снаружи. Считается один раз на контур.
function labelPoint(r) {
  if (r._lab) return r._lab;
  const f = r.flat, n = r.n, [x0, y0, x1, y1] = r.bbox;
  const inside = (X, Y) => { let o = false; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = f[2 * i], yi = f[2 * i + 1], xj = f[2 * j], yj = f[2 * j + 1]; if ((yi > Y) !== (yj > Y) && X < (xj - xi) * (Y - yi) / (yj - yi) + xi) o = !o; } return o; };
  const step = Math.max(1, Math.floor(n / 300));
  let best = null, bd = -1;
  for (let a = 1; a < 24; a++) for (let b = 1; b < 24; b++) {
    const X = x0 + (x1 - x0) * a / 24, Y = y0 + (y1 - y0) * b / 24;
    if (!inside(X, Y)) continue;
    const cl = Math.cos(Y * Math.PI / 180);
    let d = 1e9; for (let i = 0; i < n; i += step) { const dx = (f[2 * i] - X) * cl * 1.6, dy = f[2 * i + 1] - Y; const q = dx * dx + dy * dy; if (q < d) d = q; }
    if (d > bd) { bd = d; best = [X, Y]; }
  }
  r._lab = best ? [best[0] > 180 ? best[0] - 360 : best[0], best[1]] : [Math.atan2(r.c[1], r.c[0]) * 180 / Math.PI, Math.asin(r.c[2]) * 180 / Math.PI];
  return r._lab;
}

// маска перерисовывается только при смене набора стран/статусов (не на каждый syncGlobe и не на каждое движение «Пути»),
// и не чаще раза за кадр
let maskCanvas = null, maskKey = '', maskSrc = null, maskEarth = null, maskRaf = 0;
// v79: дом на глобусе. v96 (решения Романа): всюду один рисунок — маяк (globe.js beaconHome): нынешний дом — янтарный,
// бывшие — пунктирные. «Страны» — нынешний и все бывшие; «Планы» — только нынешний (дуги к «Хочу» идут от него);
// «Путь» — нынешний всегда (все дуги из него, и при проигрывании), бывшие — с года переезда туда;
// с выбранной страной бывший дом горит, только если дуга идёт к нему (страна бывшего дома)
function syncHomes() {
  const home = store.data.home, ps = homePeriods();
  globe.oldHomes = []; globe.pathMode = !!pathState; globe.home = home;
  // v129 (Роман: «[город] везде, а на „Планах“ нет — от неё идут маршруты»): страна дома — для пина дома на «Планах»
  { const hp = home && homePeriods().find(p => samePlace(p.pt, home)); globe.homeIso = hp ? hp.c.iso2 : null; }

  // v106 (решение Романа): места рождения на глобусе нет — ни звёздочки, ни значка на маяке или капле, ни тапа «Родился здесь»;
  // оно остаётся строкой в карточке страны (v316: в «Рекордах» его больше нет — там был только возраст)
  if (!pathState && globeTab() !== 'countries') return;
  const y = !pathState || pathState.all ? Infinity : pathState.year;
  const ends = pathState && pathState.sel ? pathRouteWant().map(w => w.b) : null;
  for (const p of ps) {
    if (p.from > y || samePlace(p.pt, home) || globe.oldHomes.some(o => samePlace(o, p.pt))) continue;
    if (ends && !ends.some(e => samePlace(e, p.pt))) continue;
    globe.oldHomes.push({ name: p.pt.name, lon: p.pt.lon, lat: p.pt.lat, country: p.c.id, yrs: homeYears(p.h) });
  }
}
function buildMask() {
  if (!earth || maskRaf) return;
  maskRaf = requestAnimationFrame(() => { maskRaf = 0; drawMask(); });
}
function drawMask() {
  if (!earth) return;
  const src = globe.hi || globe.lo;
  const key = store.all.map(c => (globeStatus(c) || '')[0] + c.id).join(',');
  if (key === maskKey && src === maskSrc && earth === maskEarth) return;
  maskKey = key; maskSrc = src; maskEarth = earth;
  const W = 2048, H = 1024;
  if (!maskCanvas) { maskCanvas = document.createElement('canvas'); maskCanvas.width = W; maskCanvas.height = H; }
  const ctx = maskCanvas.getContext('2d');
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  for (const c of store.all) {
    const gs = globeStatus(c); if (!gs) continue;
    const rs = src.get(c.id); if (!rs) continue;
    ctx.fillStyle = gs === 'wish' ? '#00FF00' : gs === 'dim' || gs === 'transit' ? '#4A0000' : '#FF0000';   // v79: приглушённые — слабое свечение   // r — свои страны, g — «Хочу» (шейдер смешивает их по globe.plans)
    for (const r of rs) {
      for (const shift of r.wrap ? [0, -W] : [0]) {
        ctx.beginPath();
        for (let i = 0; i < r.n; i++) {
          const x = (r.flat[2 * i] + 180) / 360 * W + shift, y = (90 - r.flat[2 * i + 1]) / 180 * H;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath(); ctx.fill();
      }
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  earth.setMask(maskCanvas);
  globe.dirty = true;
}

let anim = null, inertia = null, spin = null, lastT = 0, zin = null;   // pG: zin — инерция щипка (скорость log k в мс)
// эксперимент Б — смена уровня детализации без «щелчка»: последний кадр движения кладём поверх и гасим за 220 мс (ease-out),
// новый (подробный) кадр проступает под ним. Касание сразу убирает слой (прерываемо)
function xfadeSnap() {
  const cv = globe.canvas; if (!cv || !cv.width) return;
  let o = document.getElementById('xfade');
  if (!o) { o = document.createElement('canvas'); o.id = 'xfade'; o.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;opacity:0'; cv.after(o);
    cv.addEventListener('pointerdown', () => { o.style.transition = 'none'; o.style.opacity = '0'; }); }
  o.width = cv.width; o.height = cv.height; o.style.width = cv.style.width || cv.clientWidth + 'px'; o.style.height = cv.style.height || cv.clientHeight + 'px';
  o.getContext('2d').drawImage(cv, 0, 0);
  o.style.transition = 'none'; o.style.opacity = '1'; void o.offsetWidth;
  o.style.transition = `opacity ${ARTX.xfd}ms cubic-bezier(0.23, 1, 0.32, 1)`; o.style.opacity = '0';
}
// v219: центр шара, сдвинутый к кадру карты страницы страны, и отрезки полёта «шар ↔ карта» (см. pgFlyIn)
let gOff = null;
// v221 (разбор d1): поворот ведёт, зум догоняет — страна не «проскакивает» мимо (у Армении не видно Аравии, см. pgStep);
// подъём центра шара к кадру карты — вторая половина, лист страницы проявляется вместе с ним (CSS pg-mi), всё на месте к PG_FLY_MAP
// Центр шара идёт по плавной кривой через середину экрана (cm): страна приближается посередине (a: отрезок m0), затем, не
// останавливаясь, едет вверх в кадр карты (b: отрезок m) — отрезки перекрываются, остановки в середине нет. Назад — зеркально
const PGF = { in: { r: [0, 0.55], z: [0.02, 0.86], m0: [0, 0.5], m: [0.34, 1] }, out: { r: [0.12, 1], z: [0, 0.92], m0: [0, 0.55], m: [0.4, 1] } };
// v46: шторку смахнули вниз до конца — глобус делает оборот и плавно останавливается.
// v59 (решение Романа, вариант Б): крутим только от БЫСТРОГО смахивания и с силой по скорости пальца:
// скорость у отпускания > 1,2 px/мс → от 0,3 до 2 оборотов за 1,2–1,8 с; медленно стянули — вращения нет.
// Пик скорости не больше 20°/кадр (1200°/с, motion.md п.3–4): при «потолке» число оборотов урезается.
const GLOBE_SPEED_401 = 0.68;
const SPIN = { vMin: 1.2, vMax: 4, tMin: 0.3, tMax: 2, dMin: 1200, dMax: 1800, ramp: 0.07, peak: 1200 };
function spinFor(v) {   // v — скорость пальца вниз, px/мс → { total°, dur } или null
  if (!(v > SPIN.vMin)) return null;
  const f = Math.min(1, (v - SPIN.vMin) / (SPIN.vMax - SPIN.vMin));
  const dur = SPIN.dMin + (SPIN.dMax - SPIN.dMin) * f;
  // пик кривой ниже (конец разгона): 3·(1 − q)² / (1 − ramp/2) от средней скорости, q = (ramp/2) / (1 − ramp/2) → ≈ 2,89
  const qa = (SPIN.ramp / 2) / (1 - SPIN.ramp / 2), k = 3 * (1 - qa) ** 2 / (1 - SPIN.ramp / 2);
  const cap = SPIN.peak * (dur / 1000) / k;
  const deg = Math.min(cap, 360 * (SPIN.tMin + (SPIN.tMax - SPIN.tMin) * f));
  return { total: -deg * GLOBE_SPEED_401, dur };
}
function startSpin(v) {
  if (rm() || ui.selected || anim || globe.k > 1.35 || globe.mapMode) return;
  const s = spinFor(v); if (!s) return;
  inertia = null;
  spin = { t0: performance.now(), from: globe.lon0, total: s.total, dur: s.dur };
  globe.interacting = true;
  haptic();   // вибрация — только когда вращение действительно есть
}
// «уменьшение движения»: без самовращения, камера и шторка — сразу
const RMQ = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
function rm() { return !!(RMQ && RMQ.matches); }
// v174 (Роман: «движение — ок»; моушн-дизайнер, навык animate):
// 1) самовращение набирает и теряет скорость плавно (было: рывок с места и стоп-кадр на 30-й секунде / при подъёме шторки);
// 2) новый город в уже открытой стране «приземляется» с одним кольцом (было: точка просто появлялась);
// 3) бросок пальцем не быстрее 0,75°/мс (~12° за кадр) — сильный бросок больше не «стробит»
const GA = true;
let spinA = 0, pendingDrop = null;
function loop(t) {
  const dt = Math.min(50, t - (lastT || t)); lastT = t;
  if (pgJobs.length) pgJobsStep();   // v222: снимок Земли и линии карты страницы — вне кадра тапа (pgMap)
  // v74: открыт Профиль — глобус скрыт и не рисуется (батарея); при возврате кадр рисуется заново (setScreen)
  // v131: «Оформление» из Настроек — над живым глобусом: кадры рисуются (раньше здесь стоял старый кадр — «огромный и обрезанный»)
  if (ui.tab === 'profile' && !introRunning && !aim && !lookUI.root) { requestAnimationFrame(loop); return; }
  // v209: страница страны или города закрыла глобус целиком — кадры не рисуем, пока не закончится полёт к стране
  if (document.body.classList.contains('pg-on') && !anim && !aim && !introRunning) { requestAnimationFrame(loop); return; }
  if (GA) {   // скорость самовращения 0…1: разгон ~0,45 с, выбег ~0,6 с (постоянная времени, до остановки ~2 с); палец, полёт, «уменьшение движения» — сразу 0
    const tgt = autoSpin() ? 1 : 0;
    if (ui.touched || spin || anim || inertia || globe.interacting || rm()) spinA = 0;
    else spinA += (tgt - spinA) * (1 - Math.exp(-dt / (tgt ? 450 : 600)));
    if (spinA < 0.03 && !tgt) spinA = 0;   // 0,04°/с — глазу уже стоит; дальше кадры не тратим
  }
  if (spin) {
    const p = Math.min(1, Math.max(0, (t - spin.t0) / spin.dur)), a = SPIN.ramp;
    const q = (p < a ? p * p / (2 * a) : p - a / 2) / (1 - a / 2), e = 1 - Math.pow(1 - q, 3);   // плавный разгон, потом долгое замедление
    globe.lon0 = spin.from + spin.total * e; globe.dirty = true;
    if (p >= 1) { spin = null; globe.interacting = false; }
  } else if (anim) {
    const p = Math.max(0, Math.min(1, (t - anim.t0) / anim.dur));
    if (anim.pg) pgStep(p); else {
    const e = anim.bump ? eInOut(p) : (anim.ease || eCam)(p);   // v158: «нырок» — симметрично (вверх-через-вниз), остальное — сразу в путь
    // дальний перелёт с приближенной карты: сначала отдаляемся, поворачиваем на «высоте», потом приближаемся
    const em = anim.bump ? Math.max(0, Math.min(1, (e - 0.18) / 0.64)) : e;
    // v217 (Сейшелы): сильное приближение — поворот опережает зум так, чтобы остаток пути на экране (угол × радиус шара) убывал
    // ровно; раньше зум успевал вырасти в десятки раз, пока поворот не закончен, и страна в конце «въезжала» из-за края экрана
    const ep = anim.bump ? em * em * (3 - 2 * em) : anim.zin ? 1 - (1 - e) * Math.pow(anim.k[0] / anim.k[1], e) : e;
    globe.lon0 = anim.lon[0] + anim.dlon * ep;
    globe.lat0 = anim.lat[0] + (anim.lat[1] - anim.lat[0]) * ep;
    if (anim.bump) {   // зум: до «высоты» kMid и обратно, без провала ниже цели
      const h = p < 0.5 ? p * 2 : p * 2 - 1, sh = h * h * (3 - 2 * h);
      globe.k = Math.exp(p < 0.5 ? Math.log(anim.k[0]) + (Math.log(anim.km) - Math.log(anim.k[0])) * sh : Math.log(anim.km) + (Math.log(anim.k[1]) - Math.log(anim.km)) * sh);
    } else globe.k = Math.exp(Math.log(anim.k[0]) + (Math.log(anim.k[1]) - Math.log(anim.k[0])) * e);
    }
    globe.dirty = true;
    globe.interacting = p < 1;
    if (p >= 1) { anim = null; globe.interacting = false; }
  } else if (inertia) {
    { const f = degPerPx(); globe.starNudge(inertia.vx * dt / f.x, inertia.vy * dt / f.y); }   // v29x (план глобуса п. 13): инерция — продолжение жеста
    globe.lon0 -= inertia.vx * dt; globe.lat0 = clampLat(globe.lat0 + inertia.vy * dt);
    const dk = rm() ? 0 : globe.k < 2 ? 0.965 : 0.95;   // pG (арт 2.3): шар — тяжёлый предмет (τ ≈ 450 мс), карта летит меньше
    inertia.vx *= Math.pow(dk, dt / 16); inertia.vy *= Math.pow(dk, dt / 16);
    globe.dirty = true;
    if (Math.abs(inertia.vx) + Math.abs(inertia.vy) < 0.0005) { inertia = null; globe.interacting = false; }
  } else if (zin) {   // pG (арт 2.3): щипок «досматывает», как в Apple Maps — log k с затуханием 0,90 / 16 мс, у предела останавливается
    const KZ = Math.max(maxK(), globe.k);   // pM (ревью pL: инерция резала k до предела места скачком): не ниже текущего k — дальше ведёт пружина предела
    const k1 = Math.max(minK(), Math.min(KZ, globe.k * Math.exp(zin.v * dt)));
    if (zin.x != null) { const a0 = globe.invert(zin.x, zin.y); globe.k = k1; const a1 = globe.invert(zin.x, zin.y); if (a0 && a1) { globe.lon0 += norm180(a0[0] - a1[0]); globe.lat0 = clampLat(globe.lat0 + a0[1] - a1[1]); } } else globe.k = k1;
    zin.v *= Math.pow(0.90, dt / 16); globe.dirty = true;
    if (Math.abs(zin.v) < 0.00015 || k1 === KZ || k1 === minK()) { zin = null; globe.interacting = false; }
  } else if (GA ? spinA > 0 : autoSpin()) {
    globe.lon0 -= 0.0012 * GLOBE_SPEED_401 * dt * (GA ? spinA : 1);   // медленное вращение до первого касания
    globe.dirty = true;
  }
  // v259: шар в покое — долгота в пределах ±180 (после оборотов пальцем и самовращения набегали сотни градусов)
  if (!(spin || anim || inertia || zin || globe.interacting) && Math.abs(globe.lon0) > 180) globe.lon0 = norm180(globe.lon0);
  if (globe.arcT0 && globe._plansTo === 1 && t < globe.arcT0 + 600 + 60 * (globe.wishArcs || globe.wishMarks).length) globe.dirty = true;
  if (pathRoutes.busy && t < pathRoutes.busy) globe.dirty = true;   // v65: дуги «Пути» растут или гаснут
  if (pathFlagsBusy) globe.dirty = true;   // v118: флаг года вырастает
  if (sheet.animating) stepSheet(t);
  if (CURV.c || CURV.dim || CURV.arc) curvStep(t);   // Б3-2: разворот шар ↔ карта и гашение — после камеры
  marksStep(dt);   // v221: дуги и пины гаснут на время полёта «флаг ↔ страница»
  // pM (ревью pL, п.1: рывок 87 → 30 у края блоков ≈1 км): k выше предела места (сдвиг за край блоков, щипок со сдвигом) плавно
  // ведётся к пределу — экспонента по log k, τ ≈ 160 мс, шаг не больше ×1,12 за кадр (80 → 24 на 60 Гц ≈ 0,5 с), центр экрана на месте;
  // во время щипка и полёта — нет; pN: и пока хоть один палец на экране — спуск после отпускания (pinchLive)
  limGlide = false;
  if (!anim && !zin && !pinchLive()) {
    const L = maxK();
    if (globe.k > L * 1.002) {
      limGlide = true;
      const lk = Math.log(globe.k) - Math.log(L), st = Math.min(0.12, lk * (1 - Math.exp(-Math.min(dt, 50) / 160)));   // шаг ≤ ×1,12 за кадр
      globe.k = rm() ? L : Math.exp(Math.log(globe.k) - Math.max(st, Math.min(lk, 0.004)));
      if (globe.k < L * 1.002) globe.k = L;
      globe.dirty = true;
    }
  }
  // во время движения рисуем упрощённые границы, после 150 мс покоя — подробные
  const moving = limGlide || introRunning || !!spin || !!anim || !!inertia || !!zin || !!sheet.animating || sheet.dragging || globe.interacting || autoSpin() || spinA > 0 || !!CURV.c;   // Б3-2: во время разворота — как в движении (geo10 подписи не перекладываются)
  if (moving) { globe.moving = true; loop.still = 0; }
  // v275 (Роман: «моргали дуги, когда крутил шар и останавливался»): в «Паспорте» шар рисует шейдер на #fields, а #globe над ним
  // прозрачный (globe._noPunch) — снимок xfadeSnap клал копию полупрозрачных дуг, границ и пинов поверх таких же: альфа удваивалась,
  // дуги вспыхивали на +48 % яркости и гасли 220 мс (замер /tmp/team/arcs_before.png). Кадр движения и покоя там одинаковы
  // (контуры и рельеф — в шейдере, pJ), так что снимок не нужен; остаётся для непрозрачных режимов («Спутник», «Схема»)
  else if (globe.moving) { loop.still = (loop.still || 0) + dt; if (loop.still > 150) { if (ARTX.xf && !globe._noPunch) xfadeSnap(); globe.moving = false; globe.dirty = true; } }
  updateChrome();
  if (aim) aimFrame();
  // v60: загорание страны после добавления — когда полёт закончился (motion.md п.5)
  if (pendingIgnite && !anim && !introRunning) startIgnite();
  if (pendingDrop && !anim && !introRunning && !sheet.animating) {
    if (performance.now() - pendingDrop.at < 6000) { globe.pinDrop = { country: pendingDrop.country, city: pendingDrop.city, t0: performance.now(), dur: 650 }; globe.dirty = true; }
    pendingDrop = null;
  }
  // v60: самовращение (единственное движение) — кадр не чаще ~30 в секунду: сдвиг за кадр меньше пикселя, на глаз так же плавно
  const onlyAuto = (autoSpin() || spinA > 0) && !spin && !anim && !inertia && !sheet.animating && !sheet.dragging && !globe.interacting && !globe.ignite && !globe.pinsWave && !globe._plansAnim;
  globe.spinOnly = onlyAuto || !!(anim && anim.calm);   // pI: полёт камеры к карточке места рисуется полным проходом   // pH: самовращение до касания — полный рельеф и фаска (первый кадр «вау»), упрощение только под пальцем и в инерции
  const draw = globe.dirty && !(onlyAuto && t - (loop.drawn || 0) < 30);
  stepTick(t, draw);
  if (draw) { const _t0 = performance.now(); globe.render(); loop.drawn = t; globe._msR = performance.now() - _t0; globe._nR = (globe._nR || 0) + 1; stepProbe(t, moving && !onlyAuto); }   // v241: время кадра JS (bench)
  // r12-02: в покое цикл кадров спит (раньше вызывался 60 раз/с и будил процессор). Будят: globe.dirty = true, касание, таймер-сторож
  if (!globe.dirty && !moving && !loopBusy() && !(pathRoutes.busy && t < pathRoutes.busy)) { loop.sleeping = true; loop.n0 = 0; return; }
  requestAnimationFrame(loop);
}
let limGlide = false, pinchLive = () => false;
// v238 (Роман: «чтобы никаких замедлений при вращении и зуме»): ступень разрешения буфера шара — один замер на сеанс.
// Первые 60 кадров движения (заставка, жест, инерция, полёт), когда поля готовы и в кадре не писались полосы текстур:
// среднее больше 20 мс → ступень 0,75 (буфер шейдера меньше; холст подписей и пинов тот же, картинка и стиль те же).
// Ступень не меняется по жесту или паузе — картинка зависит только от k, мерцанию взяться неоткуда
// v303 (разбор Команды дизайна 18.12, «мыло» на iPhone): буфер шара теперь до ×3, поэтому замер ступенчатый — после каждой
// ступени ещё 60 кадров движения; медленно → следующая ступень (×3 → ×2,5 → ×2 → ×1,5). Быстрый телефон остаётся на родных ×3
const GSTEPS = [1, 0.83, 0.67, 0.5];
// M17 (28 из 112 кадров с пониженным разрешением): ступень падала, когда шейдер ни при чём.
// 1) система сама отдаёт 30 кадров в секунду (энергосбережение iOS и macOS): все интервалы 33 мс, и ступень уходила до ×0,5 на весь
//    сеанс, хотя быстрее не становилось. Ритм экрана мерим по пустым тикам цикла (stepProbe.idle) и сравниваем кадр с ним;
// 2) интервал брался между нарисованными кадрами, а не соседними тиками: пропущенный за ненадобностью кадр считался медленным.
// Настоящая перегрузка понижает ступень как прежде: порог 20 мс и 60 кадров те же. Ни одна ступень не ускорила — вернуть полную
function stepTick(t, drew) {
  const p = stepProbe, dt = p.tick ? t - p.tick : 0; p.tick = t;
  p.near = p.drew && drew;
  if (!drew && !p.drew && dt > 4 && dt < 60) { (p.idles ||= []).push(dt); if (p.idles.length > 30) p.idles.shift(); }
  p.drew = drew;
}
const stepBase = () => { const a = stepProbe.idles; return a && a.length >= 12 ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0; };
function stepProbe(t, moving) {
  if (stepProbe.done) return;
  const F = window._fields; if (!F || !F.ready) return;
  const i = GSTEPS.indexOf(F.step);
  if (i < 0 || (i === GSTEPS.length - 1 && !stepProbe.first)) { stepProbe.done = true; return; }
  const dt = stepProbe.last ? t - stepProbe.last : 0; stepProbe.last = t;
  if (!moving || !stepProbe.near || !dt || dt > 100 || F.pumped || F.jobs.length) return;
  stepProbe.n = (stepProbe.n || 0) + 1; stepProbe.sum = (stepProbe.sum || 0) + dt;
  if (stepProbe.n >= 60) {
    stepProbe.avg = stepProbe.sum / stepProbe.n; stepProbe.n = stepProbe.sum = 0;
    if (stepProbe.avg <= Math.max(20, stepBase() * 1.2)) stepProbe.done = true;
    else if (i < GSTEPS.length - 1) { stepProbe.first ||= stepProbe.avg; F.setStep(GSTEPS[i + 1]); }
    else { stepProbe.done = true; if (stepProbe.avg > stepProbe.first * 0.9) F.setStep(1); }
  }
}
window._stepProbe = stepProbe;
let cvTap = null;
const ghostClick = (e) => !!(cvTap && performance.now() - cvTap.t < 450 && Math.hypot(e.clientX - cvTap.x, e.clientY - cvTap.y) < 30);
// pM: click того же касания, попавший не в шар (страница или шторка успели появиться под пальцем), — гасится
addEventListener('click', (e) => { if (ghostClick(e) && !(e.target && e.target.id === 'globe')) { e.preventDefault(); e.stopPropagation(); } }, true);
const loopBusy = () => !!(limGlide || (ARTX.fix && globe.moving) || zin || anim || spin || inertia || aim || introRunning || sheet.animating || sheet.dragging || pgJobs.length || pendingIgnite || pendingDrop || pathFlagsBusy || (MK.a > 0.004 && MK.a < 0.996) || curvBusy());
function wakeLoop() { if (loop.sleeping) { loop.sleeping = false; lastT = 0; requestAnimationFrame(loop); } }
function setupLoopSleep() {
  let d = globe.dirty;
  Object.defineProperty(globe, 'dirty', { get: () => d, set: (v) => { d = v; if (v) wakeLoop(); }, configurable: true });
  for (const ev of ['pointerdown', 'pointermove', 'touchstart', 'touchmove', 'wheel', 'keydown', 'resize', 'visibilitychange', 'transitionend'])
    addEventListener(ev, wakeLoop, { capture: true, passive: true });
  setInterval(() => { if (loop.sleeping && loopBusy()) wakeLoop(); }, 250);
}
// v60 (motion.md п.5): страна, добавленная пользователем, загорается на глобусе, когда камера долетела до неё
let pendingIgnite = null;
function igniteAfterFlight(ids) { ids = (Array.isArray(ids) ? ids : [ids]).filter(Boolean); if (!ids.length || rm()) return; pendingIgnite = { ids: new Set(ids), at: performance.now() }; }
function startIgnite() {
  const p = pendingIgnite; pendingIgnite = null;
  if (performance.now() - p.at > 6000) return;   // полёт прервали надолго — уже не к месту
  const ids = [...p.ids].filter(id => globe.styles.get(id) && globe.styles.get(id) !== 'wish');
  if (!ids.length) return;
  globe.ignite = { ids: new Set(ids), id: ids[0], t0: performance.now(), dur: 700 }; globe.dirty = true;
  haptic();
}
// медленное самовращение до первого касания
// v93: и в «Планах» (решение Романа); касание там останавливает его так же (см. syncPlans)
// v158 (скорость, батарея): самовращение — не дольше 30 с и только когда глобус виден (шторка внизу, окон нет);
// раньше крутилось до первого касания, в том числе под поднятой шторкой и окнами, 30 кадров в секунду
let spinSince = -Infinity;
function autoSpin() {
  if (ui.touched || ui.selected || introRunning || rm() || (globe && globe.mapMode)) return false;   // v28x: карта не «крутится»
  if (performance.now() - spinSince > 30000) return false;
  return sheet.snap === 'peek' && !document.querySelector('#modals .modal');
}
const clampLat = (v) => globe && globe.mapMode ? Math.max(MAP.S, Math.min(MAP.N, v)) : Math.max(-80, Math.min(80, v));   // v28x: карта — до обреза 84° с. / 60° ю.
const norm180 = (v) => ((v % 360) + 540) % 360 - 180;   // v259: и для v < −540 (шар, прокрученный на несколько оборотов, летел «через весь мир»)

function flyTo(lon, lat, k, dur, ease, soft) {
  // pM: soft — не ниже текущего k (конец щипка за пределом): остаток до предела места ведёт пружина, без скачка
  inertia = null; k = soft ? Math.min(k, Math.max(maxKAt(lon, lat), globe.k)) : Math.min(maxKAt(lon, lat), k);
  // v28x: на карте — без перелёта через шов (долгота по карте, а не кратчайшим путём по шару)
  const mw = (x) => norm180(x - MAP.L0), dlon = globe.mapMode ? mw(lon) - mw(globe.lon0) : norm180(lon - globe.lon0);
  const far = globe.mapMode ? Math.hypot(dlon * Math.PI / 180, mapY(lat * Math.PI / 180) - mapY(globe.lat0 * Math.PI / 180)) / 2 : angularDistance(globe.lon0, globe.lat0, lon, lat);
  // «нырок»: в середине пути карта отдаляется так, чтобы обе точки были на экране (Япония → Португалия — целая Земля),
  // иначе приближенная карта «размазывается» на тысячи пикселей в секунду
  const kFit = Math.max(minK(), zoomForRadius(Math.max(0.01, far * 0.6), globe.baseR, availHalf()));
  const kMid = Math.min(globe.k, k, kFit);
  const out = Math.log(globe.k) - Math.log(kMid);   // v158: «нырок» — только если камере правда нужно отдалиться (с обзора k=1 — нет)
  const bump = far > 0.12 && out > 0.1 ? Math.max(0, (Math.log(globe.k) + Math.log(k)) / 2 - Math.log(kMid)) : 0;
  spin = null;
  const prev = anim;
  anim = {
    // «уменьшение движения»: камера переходит сразу, без полёта
    t0: Math.max(performance.now(), PG.holdCam || 0), dur: dur || (bump > 0.05 ? Math.min(1600, 700 + far * 250 + 250 * Math.min(2.5, bump)) : Math.min(1100, 600 + far * 250)),
    lon: [globe.lon0], dlon, lat: [globe.lat0, clampLat(lat)], k: [globe.k, k], bump: bump > 0.05 ? bump : 0, km: kMid, ease: ease || null,
    zin: !(bump > 0.05) && k > globe.k * 1.5,
  };
  // v219: шар сдвинут к кадру карты страницы — любой полёт сначала опускает его на место (см. PGF.out)
  // v222: «назад» посреди полёта туда (‹, смахивание, вкладка, второй тап) — разворот с текущего места шара, сразу и не дольше пройденного
  if (gOff) {
    const rev = !!(prev && prev.pg && prev.pg.ph === PGF.in), now = performance.now();
    anim.pg = { ph: PGF.out, c0: [gOff.cx, gOff.cy], c1: () => { const l = globeLayout(sheet.y); return [l.cx, l.cy]; } }; pgPath(anim.pg, lon, lat, k, false); anim.bump = 0;
    if (rev) anim.t0 = now;
    if (!dur) anim.dur = rev ? pgRevDur(prev, now) : PG_BACK;   // v250: и при «уменьшении движения»
  }
}
// v221: путь камеры полёта «шар ↔ карта»: по большому кругу (прямо в страну, без «пролёта» соседей); поворот больше 90° — лёгкое
// отдаление и приближение по дуге (B, лог. зума). D — «экранная длина» остатка пути у дальнего конца (радиус × h(угол)), см. pgStep
const hArc = (a) => a <= Math.PI / 2 ? Math.sin(a) : 2 - Math.sin(a);   // 0…2, монотонно на 0…π (за горизонтом — «развёрнутый» край)
const hArcInv = (y) => y <= 1 ? Math.asin(Math.max(0, y)) : Math.PI - Math.asin(Math.max(0, 2 - y));
function pgPath(G, lon, lat, k, inward) {
  const v0 = toVec(globe.lon0, globe.lat0), v1 = toVec(lon, lat);
  const Th = Math.acos(Math.max(-1, Math.min(1, v0[0] * v1[0] + v0[1] * v1[1] + v0[2] * v1[2])));
  const Rfar = globe.baseR * (inward ? globe.k : k);
  Object.assign(G, { v0, v1, Th, inward, D: Rfar * hArc(Th), B: Th > Math.PI / 2 ? Math.log(1 + 0.4 * Math.min(1, (Th - Math.PI / 2) / (Math.PI / 2))) : 0 });
}
function slerpLL(a, b, Th, f) {
  if (Th < 1e-6) return [norm180(Math.atan2(b[1], b[0]) * 180 / Math.PI), Math.asin(Math.max(-1, Math.min(1, b[2]))) * 180 / Math.PI];
  const s = Math.sin(Th), wa = Math.sin((1 - f) * Th) / s, wb = Math.sin(f * Th) / s;
  const x = a[0] * wa + b[0] * wb, y = a[1] * wa + b[1] * wb, z = a[2] * wa + b[2] * wb, L = Math.hypot(x, y, z) || 1;
  return [Math.atan2(y, x) * 180 / Math.PI, Math.asin(Math.max(-1, Math.min(1, z / L))) * 180 / Math.PI];
}
// v219: шаг полёта «шар ↔ карта страницы» (anim.pg): поворот, приближение и место центра шара — каждое на своём отрезке времени.
// v221: поворот по большому кругу, и остаток пути на экране (радиус шара × h(угол до страны)) только убывает: пока зум растёт,
// поворот обязан опережать его — страна всё время на экране и подходит к своему месту, а не «проезжает» соседей. Назад — зеркально:
// страна уходит от центра не быстрее, чем шар отдаляется
function pgStep(p) {
  const G = anim.pg, ph = G.ph, seg = (a) => Math.max(0, Math.min(1, (p - a[0]) / (a[1] - a[0])));
  const sz = seg(ph.z), ez = eInOut(sz), em = eInOut(seg(ph.m)), er = eInOut(seg(ph.r));
  const k1 = G.R1 ? G.R1 / globe.baseR : anim.k[1];   // туда — ровно радиус карты, даже если раскладка шара поменялась
  const bump = G.B ? G.B * Math.pow(Math.sin(Math.PI * sz), 2) : 0;
  globe.k = Math.exp(Math.log(anim.k[0]) + (Math.log(k1) - Math.log(anim.k[0])) * ez - bump);
  const R = globe.baseR * globe.k, Th = G.Th || 0;
  let f = 1;
  if (Th > 1e-6) {
    const left = G.inward ? 1 - er : er;   // доля пути между камерой и «ближним» концом (страной)
    const a = Math.min(Th * left, hArcInv(Math.min(2, G.D * left / R)));
    f = G.inward ? 1 - a / Th : a / Th;
  }
  if (p >= 1) f = 1;
  const [lo, la] = slerpLL(G.v0, G.v1, Th, f);
  globe.lon0 = lo; globe.lat0 = la;
  const c1 = G.c1(), cm = G.cm || (G.cm = [innerWidth / 2, appH() * 0.42]), am = eInOut(seg(ph.m0));
  gOff = p >= 1 && ph === PGF.out ? null : { cx: G.c0[0] + (cm[0] - G.c0[0]) * am + (c1[0] - cm[0]) * em, cy: G.c0[1] + (cm[1] - G.c0[1]) * am + (c1[1] - cm[1]) * em };
  if (gOff) { globe.cx = gOff.cx; globe.cy = gOff.cy; } else applyGlobeLayout();
  G.mk = ph === PGF.out && p > 1 - 220 / anim.dur ? 1 : 0;   // назад: дуги и пины возвращаются на последних ~200 мс полёта
}
// v221: дуги, пины и флажки на время полёта «флаг ↔ страница» (MK.a: 0 — нет, 1 — как обычно; ~200 мс на переход) и кольцо-ореол
// мелкой страны (MK.halo — то же, что .pc-halo на карте страницы): видно уже в полёте, гаснет вместе с возвратом пинов
const MK = { a: 1, ctx: null, L: null, halo: null };
function marksStep(dt) {
  const want = anim && anim.pg ? anim.pg.mk : gOff ? 0 : 1;
  const a = rm() ? want : want > MK.a ? Math.min(want, MK.a + dt / 200) : Math.max(want, MK.a - dt / 180);
  if (a !== MK.a) { MK.a = a; globe.dirty = true; }
  if (MK.a >= 1 && MK.halo && !MK.halo.band && !gOff && !(anim && anim.pg)) { MK.halo = null; globe.dirty = true; }
  if (MK.halo && MK.halo.band && !(ui.selected && band && band.id === ui.selected)) { MK.halo = null; globe.dirty = true; }   // Б3-1: ореол мелкой страны в просвете — пока она открыта
}
function marksBegin(ctx) {
  if (MK.a <= 0.004) return (MK.ctx = null);
  if (MK.a >= 0.996) return (MK.ctx = ctx);
  const cv = globe.canvas, L = MK.L || (MK.L = document.createElement('canvas'));
  if (L.width !== cv.width || L.height !== cv.height) { L.width = cv.width; L.height = cv.height; }
  const c = L.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, L.width, L.height); c.setTransform(globe.dpr, 0, 0, globe.dpr, 0, 0);
  return (MK.ctx = c);
}
function marksEnd(ctx) {
  if (MK.ctx && MK.ctx !== ctx) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = MK.a; ctx.drawImage(MK.L, 0, 0); ctx.restore(); }
  MK.ctx = null;
  const H = MK.halo, ha = H ? (H.band ? 1 : 1 - MK.a) : 0;
  if (ha <= 0.004 || globe.flat) return;
  const q = globe.view(H.v[0], H.v[1], H.v[2]); if (q[2] <= 0) return;
  const x = globe.cx + globe.R * q[0], y = globe.cy - globe.R * q[1];
  ctx.save(); ctx.globalAlpha = ha;
  ctx.beginPath(); ctx.arc(x, y, 26, 0, 7); ctx.shadowColor = rgba(H.c, 0.7); ctx.shadowBlur = 14; ctx.fillStyle = rgba(H.c, 0.14); ctx.fill();
  ctx.shadowBlur = 0; ctx.beginPath(); ctx.arc(x, y, 25.25, 0, 7); ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}
function availHalf() { const l = globeLayout(sheet.snaps.mid); return Math.min(innerWidth, l.avail) * 0.36; }
// v256 (Роман: «сначала к стране, а потом плавно страну показывать вверху»): поворот к стране так, чтобы она встала в просвет над
// шторкой (центр полосы над snaps.mid), а не в центр экрана, который накроет окно «Добавить». false — контура нет
// Б3-1: контуры страны для подбора вида — как их рисует geo10: для 16 стран из extra (Антарктида целиком, Гибралтар, Ватикан, Свальбард…)
// контуры оттуда (в hi у Антарктиды только острова — камера попадала на полуостров), у остальных — hi/lo
function countryRings(id) { const d = globe.detail, ex = d && d.extra && d.extra.get(id); return (ex && ex.length ? ex : (globe.hi || globe.lo).get(id)) || []; }
function flyToCountry(id, dur, ease) {
  const c = store.country(id) || store.byId.get(id);
  const rings = countryRings(id);
  const pts = c && c.cities ? c.cities : [];
  const fit = globe.fitFor(rings, pts);
  if (!fit) return;
  flyTo(fit.lon, fit.lat, zoomForRadius(Math.max(fit.rad, 0.01), globe.baseR, availHalf()), dur, ease);
}
function flyToCity(x, dur, ease) { flyTo(x.lon, x.lat, zoomForRadius(0.045, globe.baseR, availHalf()), dur, ease); }
function flyOverview() {
  if (globe.mapMode) { const D = Math.PI / 180; flyTo(MAP.L0, mapLat((mapY(MAP.N * D) + mapY(MAP.S * D)) / 2) / D, globe.mapMinK()); return; }   // v28x: карта — целиком, по ширине
  const cs = store.countries;
  const c0 = store.data.home || cs.flatMap(c => c.cities)[0] || (store.all[0] && countryCenter(store.all[0].id)) || NO_HUB;
  let lon = c0.lon, lat = c0.lat;
  if (cs.length) {
    const fit = globe.fitFor([], cs.flatMap(c => c.cities));
    if (fit) { lon = fit.lon; lat = fit.lat; }
  }
  flyTo(lon, passMode() ? 33 : Math.max(-35, Math.min(45, lat)), ui.tab === 'plans' && !pathState ? (syncPlans.k = plansK()) : 1);   // v93: обзор «Планов» — крупнее
}

// ————————————————————————————————— жесты на глобусе
function setupGestures() {
  // pJ (мерцание на iPhone): Safari сам пытается масштабировать страницу щипком (gesturestart/change) — запрещаем
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  const cv = $('#globe');
  const pts = new Map();
  let start = null, pinch = null, moved = false, last = null, samples = [];
  // M16 touch: keep the actual event duration, not main-thread scheduling delay.
  const elapsed = (e, s) => Number.isFinite(e.timeStamp) && Number.isFinite(s.stamp) && e.timeStamp > 0 && s.stamp > 0 && e.timeStamp >= s.stamp ? e.timeStamp - s.stamp : performance.now() - s.t;
  let nativeTap = null;
  pinchLive = () => !!pinch || pts.size > 0;   // pN (ревью pM): пальцы на экране (щипок или сдвиг) — предел не спускается, точка под пальцем держится
  // v43: долгое нажатие (~500 мс) — «Точка на карте» прямо здесь: лёгкая вибрация и прицел в этой точке
  let lp = 0, lpFired = false;
  const lpCancel = () => { clearTimeout(lp); lp = 0; };
  // v60 (ux.md п.3.1): двойной тап одним пальцем — приблизить ×2 к точке; тап двумя пальцами — отдалить ×2.
  // Первый тап по стране выделяет её сразу (как раньше); тап, который снимает выделение (повторный по той же стране
  // или по пустому месту), ждёт 280 мс — вдруг это начало двойного тапа
  let lastTap = null, tapTimer = 0, twoTap = null;
  const DT = 280, DR = 28;
  const zoomAt = (x, y, f) => {
    const ll = f > 1 ? globe.invert(x, y) : null;
    const k = Math.max(minK(), Math.min(maxK(), globe.k * f));
    if (ll) flyTo(ll[0], ll[1], k, 245, (t) => 1 - Math.pow(1 - t, 3)); else flyTo(globe.lon0, globe.lat0, k, 245, (t) => 1 - Math.pow(1 - t, 3));   // pJ: 245 мс easeOutCubic (как Codex)
  };
  const tap = (x, y) => {
    const now = performance.now();
    if (lastTap && now - lastTap.t < DT && Math.hypot(x - lastTap.x, y - lastTap.y) < DR) {
      clearTimeout(tapTimer); tapTimer = 0; lastTap = null;
      if (!aim) zoomAt(x, y, 2);
      return;
    }
    lastTap = { x, y, t: now };
    const pin = globe.pinAt(x, y, 14);  // onTap owns the country hit-test; do not repeat it here.
    const unselects = ui.selected && !pathState && !pinOfSelected(pin);
    clearTimeout(tapTimer);
    if (unselects) tapTimer = setTimeout(() => { tapTimer = 0; onTap(x, y); }, DT);
    else onTap(x, y);
  };
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('selectstart', (e) => e.preventDefault());   // pN: долгое нажатие (веер стопки) — без выделения и лупы iOS
  const down = (e) => {
    try { cv.setPointerCapture(e.pointerId); } catch { }
    if (e.isPrimary) { pts.clear(); pinch = null; }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    ui.touched = true; anim = null; inertia = null; spin = null; zin = null; if (CURV.c) CURV.c.k1 = null;   // Б3-2: палец ведёт k сам
    if (pts.size === 1) { start = { x: e.clientX, y: e.clientY, t: performance.now(), stamp: e.timeStamp }; moved = false; last = { x: e.clientX, y: e.clientY }; samples = []; }
    lpCancel(); lpFired = false;
    if (pts.size === 1 && !aim && !document.querySelector('#modals .modal')) {
      const x0 = e.clientX, y0 = e.clientY;
      // v212 (Роман, п.6): долгое нажатие на карту больше не ставит место (мест в городах нет)
      // pM: долгое нажатие на стопку флагов (380 мс) — веер
      const sp = globe.pinAt(x0, y0, 14);
      lp = sp && sp.stack > 0 && !pathState && !(globe.fan && globe.fan.dir > 0) ? setTimeout(() => { lp = 0; if (moved || pts.size !== 1) return; lpFired = true; haptic(); globe.fanOpen(sp.country); }, 380) : 0;
    }
    if (pts.size === 2) {
      if (nativeTap) nativeTap.invalid = true;
      lpCancel();
      const [a, b] = [...pts.values()];
      globe.frame(); pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: globe.k, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, raw: globe.k, hist: [], ok: PC.open };
      pinch.ll = globe.invert(pinch.mx, pinch.my);   // pJ: точка под пальцами в начале щипка
      pinch.KM = Math.max(maxK(), globe.k);   // pL: честный предел — по месту в начале щипка, в жесте не меняется (уже приближенное не «прыгает»)
      twoTap = start && performance.now() - start.t < 200 ? { t: performance.now(), d: pinch.d, mx: pinch.mx, my: pinch.my } : null;
      moved = true; tapTok = null;   // v256: щипок после тапа — окно «Добавить» не открываем
    }
    if (pts.size > 2) twoTap = null;
  };
  cv.addEventListener('pointerdown', down);
  // v273 (Роман: «зум заблокирован»): страна или список открыты — шторка стоит ровно на середине экрана, а щипок в симуляторе iPhone
  // (Option + мышь) ставит оба пальца вокруг центра экрана — то есть на ручку шторки, и до шара они не доходят (в Chromium:
  // щипок в центре при шторке «mid» — k 1 → 1, у центра шара — 1 → 4). Теперь два пальца на ручке — щипок шара, и второй
  // палец, упавший на шторку, когда первый уже на шаре, — тоже: такие указатели захватываются холстом (setPointerCapture)
  // и идут в те же обработчики; шторка свой жест при двух касаниях отменяет (setupSheet)
  const touchPts = new Map();   // все активные касания страницы: id → { x, y, t: цель }
  const dropT = (e) => touchPts.delete(e.pointerId);
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    touchPts.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.target });
    const t = e.target; if (t === cv || pts.has(e.pointerId) || !t.closest) return;
    if (aim || sheet.snap === 'full' || document.querySelector('#modals .modal') || document.body.classList.contains('pg-on')) return;
    const inSheet = t.closest('#sheet'), inGrab = t.closest('#grab'), ctl = t.closest('button, a, input, textarea, select, [contenteditable]');
    let join = null;
    if (pts.size === 1 && inSheet && !ctl) join = [e];   // второй палец — на шторке
    else if (!pts.size && inGrab && touchPts.size === 2) {   // оба пальца — на ручке
      const o = [...touchPts].find(([id]) => id !== e.pointerId);
      if (o && o[1].t.closest && o[1].t.closest('#grab')) join = [{ pointerId: o[0], clientX: o[1].x, clientY: o[1].y, isPrimary: true }, e];
    }
    if (join) for (const p of join) down(p);
  }, { capture: true, passive: true });
  document.addEventListener('pointerup', dropT, { capture: true, passive: true });
  document.addEventListener('pointercancel', dropT, { capture: true, passive: true });
  cv.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && pinch) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      // pL (ревью pK: мёртвая зона ~100 мс в начале щипка): карта идёт за пальцами с первого события; тап двумя пальцами — только если
      // пальцы так и не сдвинулись дальше 12 px (тогда отдаление ×0,5 идёт от почти неизменного k)
      if (twoTap && (Math.abs(d - twoTap.d) > 12 || Math.hypot((a.x + b.x) / 2 - twoTap.mx, (a.y + b.y) / 2 - twoTap.my) > 12)) twoTap = null;
      // pK (ревью pJ: ×4 пальцев давали ×3,2 k): масштаб — от расстояния пальцев в начале щипка (1:1). Накопленные за «защиту от тапа»
      // 12 px не прыгают в один кадр, а догоняются за ≈0,4 с (поправка lc гаснет экспонентой)
      if (pinch.lc) { const tn0 = performance.now(); pinch.lc *= Math.max(0.85, Math.exp(-(tn0 - pinch.lt) / 150));   /* при редких событиях — не больше 15 % за событие */ pinch.lt = tn0; if (Math.abs(pinch.lc) < 0.002) pinch.lc = 0; }
      // pG (арт 2.3, 5): за пределом — резинка k = kMax·(k/kMax)^0,3; за k 18 снизу выглядывает карточка места
      const raw = pinch.k * d / pinch.d * Math.exp(pinch.lc || 0), KM = pinch.KM || maxK(), mn = minK(); pinch.raw = raw;
      // pL (ревью pK: резинка ×1,33 и отскок): за пределом — потолок ×1,1 (мягко: наклон у предела как прежде, дальше упор)
      const rb = (r) => Math.exp(Math.log(1.1) * Math.tanh(Math.log(r) / Math.log(1.1) * 0.3));
      globe.k = rm() ? Math.max(mn, Math.min(KM, raw)) : raw > KM ? KM * rb(raw / KM) : raw < mn ? mn / rb(mn / raw) : raw;
      const tn = performance.now(); pinch.hist.push([tn, Math.log(globe.k), (a.x + b.x) / 2, (a.y + b.y) / 2]); while (pinch.hist.length > 2 && tn - pinch.hist[0][0] > 80) pinch.hist.shift();
      if (PC.open && raw < pinch.k * 0.88) closePlaceCard();   // pI: щипок карточку не открывает
      // Б3-2 (решение оркестратора): на карте страны щипок до k < 0,6·k просвета — закрыть страну (карта сворачивается в шар); жест отпускаем
      if (ui.selected && !ui.cityView && globe.curv < 1 && band && globe.k < 0.6 * band.k) { closeCountry(); pinch = null; pts.clear(); globe.interacting = false; globe.dirty = true; return; }
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      // pJ (по образцу Codex Camera.pin): географическая точка под пальцами остаётся под пальцами
      if (pinch.ll) pinTo(pinch.ll, mx, my); else rotateBy(mx - pinch.mx, my - pinch.my);
      pinch.mx = mx; pinch.my = my;
      globe.interacting = true; globe.dirty = true;
      return;
    }
    if (pts.size !== 1) return;
    const dx = e.clientX - last.x, dy = e.clientY - last.y;
    if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return;
    moved = true; if (nativeTap) nativeTap.invalid = true; lpCancel(); tapTok = null;   // v256: начался жест — окно «Добавить» после тапа не открываем
    rotateBy(dx, dy);
    samples.push({ dx, dy, t: performance.now() }); if (samples.length > 5) samples.shift();
    last = { x: e.clientX, y: e.clientY };
    globe.interacting = true; globe.dirty = true;
  });
  const deliverTap = (x, y, native = false) => {
    if (nativeTap && native) nativeTap.delivered = true;
    cvTap = { t: performance.now(), x, y };
    tap(x, y); globe.interacting = false; globe.dirty = true;
  };
  const end = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    lpCancel();
    if (lpFired) { if (nativeTap) nativeTap.invalid = true; if (!pts.size) { lpFired = false; pinch = null; globe.interacting = false; globe.dirty = true; } return; }   // долгое нажатие уже открыло прицел — не тап
    if (pts.size === 1) { const p = [...pts.values()][0]; last = { x: p.x, y: p.y }; pinchEnd(pinch); pinch = null; return; }
    if (pts.size > 0) return;
    if (pinch) { pinchEnd(pinch); pinch = null; globe.dirty = true; if (!twoTap) return; }
    pinch = null;
    if (twoTap) {   // оба пальца коснулись и ушли, не двигаясь, быстрее 350 мс — отдалить
      const ok = performance.now() - twoTap.t < 350; twoTap = null;
      if (ok && !aim) { zoomAt(0, 0, 0.5); globe.interacting = false; globe.dirty = true; return; }
    }
    if (!moved && start && elapsed(e, start) < 500 && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) { deliverTap(e.clientX, e.clientY, e.pointerType === 'touch'); return; }
    const recent = samples.filter(s => performance.now() - s.t < 80);   // pG (арт 2.3): 80 мс, не меньше 2 сэмплов; медленнее 0,02°/мс — без инерции
    const vs = recent.length >= 2 ? (() => { const span = Math.max(16, performance.now() - recent[0].t), f = degPerPx(); return Math.hypot(recent.reduce((a, s) => a + s.dx, 0) / span * f.x, recent.reduce((a, s) => a + s.dy, 0) / span * f.y); })() : 0;
    if (recent.length >= 2 && vs >= 0.02 && !rm()) {
      const span = Math.max(16, performance.now() - recent[0].t);
      const sx = recent.reduce((a, s) => a + s.dx, 0), sy = recent.reduce((a, s) => a + s.dy, 0);
      const f = degPerPx();
      inertia = { vx: (sx / span) * f.x, vy: (sy / span) * f.y };
      if (GA) { const sp = Math.hypot(inertia.vx, inertia.vy), cap = 0.75; if (sp > cap) { inertia.vx *= cap / sp; inertia.vy *= cap / sp; } }
    } else { globe.interacting = false; globe.dirty = true; }
  };
  cv.addEventListener('pointerup', end);
  // A WKWebView can retarget pointerup after unsuccessful pointer capture.
  document.addEventListener('pointerup', e => { if (e.target !== cv && pts.has(e.pointerId)) end(e); }, { capture: true, passive: true });
  const cancel = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId); lpCancel();
    if (nativeTap && (moved || pinch || lpFired)) nativeTap.invalid = true;
    if (pts.size === 1) { const p = pts.values().next().value; last = { x: p.x, y: p.y }; moved = true; pinch = null; twoTap = null; }
    if (!pts.size) { pinch = null; twoTap = null; start = null; lpFired = false; globe.interacting = false; globe.dirty = true; }
  };
  cv.addEventListener('pointercancel', cancel);
  document.addEventListener('pointercancel', e => { if (e.target !== cv) cancel(e); }, { capture: true, passive: true });
  // Real touch fallback only for one unmoved tap originating on this canvas.
  // Pointer events still drive all drags/pinches/double taps; normal pointerup
  // marks the same touch as delivered, so its native touchend cannot open twice.
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) { if (nativeTap) nativeTap.invalid = true; return; }
    if (e.target !== cv || introRunning || aim || document.querySelector('#modals .modal')) { nativeTap = null; return; }
    const t = e.touches[0];
    nativeTap = { id: t.identifier, x: t.clientX, y: t.clientY, stamp: e.timeStamp, t: performance.now(), invalid: false, delivered: false };
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', e => {
    const s = nativeTap; if (!s || s.invalid || s.delivered) return;
    const t = Array.from(e.touches).find(t => t.identifier === s.id);
    if (e.touches.length !== 1 || !t || Math.hypot(t.clientX - s.x, t.clientY - s.y) >= 6) s.invalid = true;
  }, { capture: true, passive: true });
  document.addEventListener('touchcancel', e => {
    if (nativeTap) nativeTap.invalid = true;
    if (nativeTap || e.target === cv) { lpCancel(); pts.clear(); pinch = null; twoTap = null; start = null; lpFired = false; globe.interacting = false; globe.dirty = true; }
    nativeTap = null;
  }, { capture: true, passive: true });
  document.addEventListener('touchend', e => {
    const s = nativeTap; if (!s) return;
    const t = Array.from(e.changedTouches).find(t => t.identifier === s.id); if (!t) return;
    const x = t.clientX, y = t.clientY;
    if (s.invalid || s.delivered || e.touches.length || elapsed(e, s) >= 500 || Math.hypot(x - s.x, y - s.y) >= 6 || lpFired) { nativeTap = null; return; }
    // Give the normal pointerup delivery a chance in either event ordering.
    setTimeout(() => {
      if (nativeTap !== s) return;
      if (s.invalid || s.delivered || lpFired || pts.size > 1 || pinch || introRunning || aim || document.querySelector('#modals .modal') || document.elementFromPoint(x, y) !== cv) { nativeTap = null; return; }
      // Do not turn a drag, pinch, hold or cancelled native touch into selection.
      // The touchend itself proves the finger was released, even without pointerup.
      lpCancel(); pts.clear(); pinch = null; twoTap = null; start = null; moved = false;
      ui.touched = true; anim = null; inertia = null; spin = null; zin = null; if (CURV.c) CURV.c.k1 = null;
      nativeTap = null; deliverTap(x, y);
    }, 0);
  }, { capture: true, passive: true });
  cv.addEventListener('wheel', (e) => {
    e.preventDefault(); ui.touched = true; anim = null; spin = null; if (CURV.c) CURV.c.k1 = null;
    globe.k = Math.max(minK(), Math.min(Math.max(maxK(), globe.k), globe.k * Math.exp(-e.deltaY * 0.0015)));
    if (ui.selected && !ui.cityView && globe.curv < 1 && band && globe.k < 0.6 * band.k) closeCountry();   // Б3-2: отдалили карту страны — назад к шару
    globe.dirty = true;
  }, { passive: false });
}
// pG: конец щипка — за пределом пружина назад (≈350 мс, без отскока) и, если тянули далеко или быстро, карточка места;
// в пределах — инерция зума из последних 80 мс
function pinchEnd(P) {
  if (!P) return;
  const KM = P.KM || maxK(), mn = minK(), h0 = P.hist[0], h1 = P.hist[P.hist.length - 1];
  const v = h0 && h1 && h1[0] - h0[0] > 8 ? (h1[1] - h0[1]) / (h1[0] - h0[0]) : 0;
  if (P.raw > KM * 1.001) {
    const p = Math.log(P.raw / KM) / Math.log(26 / 18);
    void p;
    flyTo(globe.lon0, globe.lat0, KM, rm() ? 1 : 350, null, true); return;
  }
  placeCardPeek(0, true);
  if (P.raw < mn * 0.999) { flyTo(globe.lon0, globe.lat0, mn, rm() ? 1 : 350); return; }
  if (!rm() && Math.abs(v) > 0.0004) { zin = { v: Math.max(-0.004, Math.min(0.004, v)), x: h1[2], y: h1[3] }; globe.interacting = true; wakeLoop(); }
}
// ——— pG (арт 5): карточка места на пределе зума k 18. Дальше карту не приближаем — открываем место: флаг, город, факты, соседи, «Открыть город»
function pcNearest() {
  let best = null, bd = 170;
  for (const c of store.all) {
    if (c.status === 'wish' || !c.cities) continue;
    for (const x of c.cities) {
      if (!Number.isFinite(x.lat)) continue;
      const q = globe.project(x.lon, x.lat); if (!q.visible) continue;
      const d = Math.hypot(q.x - globe.cx, q.y - globe.cy) + (x.name === c.name && c.cities.length === 1 ? 24 : 0);
      if (d < bd) { bd = d; best = { c, x }; }
    }
  }
  return best;
}
// pH (ревьюер п.5): камера над карточкой — точка места на 38 % высоты экрана (над карточкой), а не под ней
function pcCam(best) {
  if (!best) return null; const q = globe.project(best.x.lon, best.x.lat); if (!q.visible) return null;
  const sc = KMAX_SCALE(), ll = globe.invert(q.x, q.y + (globe.cy - globe.h * 0.38) * sc);
  return ll;
}
const KMAX_SCALE = () => Math.max(1, globe.k / maxK());
// точка места поверх затемнения: белая с кольцом #9B6BFF 2 px — DOM над .plc-dim, следует за картой
// W-201 (Роман 21.12: «поверх булавки ставится точка… не ставить на нее точку ни в коем случае»): вместо белой точки — сам пин
// места поверх затемнения, крупнее и с подсветкой. Варианты подсветки (PC_SEL): A — крупнее ×1,6 с мягкой тенью; B — ×1,3 в белом
// кольце; C — ×1,3 с ореолом акцента
const PC_SEL = () => window.__sel || new URLSearchParams(location.search).get('sel') || 'C', PCD = 120;   // Роман 21.12: «3C»   // ?sel=A|B|C
function pcDot() {
  if (!PC.dot) return;
  if (!PC.open || !PC.best) { PC.dotKey = null; PC.dot.style.opacity = '0'; return; }
  const q = globe.project(PC.best.x.lon, PC.best.x.lat);
  const V = PC_SEL(), shp = markShape(), G = TH.globe, iso = PC.best.c.iso2;
  // Ключ растра, не координат: учитываем страну, токены пина и ореола, DPR.
  // При догрузке флага globe.js помечает глобус dirty — на следующем кадре
  // готовность именно этого флага меняет ключ; эмодзи не остаётся в PC.dot.
  const key = JSON.stringify([V, shp, PC.best.x.name, iso, G.pinK || 1,
    G.scheme.ownA || '#9B6BFF', TH.accent.base, G.pin, G.pinColored, G.pinEdge, G.dropDot,
    Math.min(3, devicePixelRatio || 1), shp === 'flag' && flagRasterReady(iso)]);
  if (PC.dotKey !== key) { pcDotDraw(V); PC.dotKey = key; }
  PC.dot.style.opacity = q.visible ? '1' : '0'; PC.dot.style.transform = `translate(${(q.x - PCD / 2).toFixed(1)}px, ${(q.y - PCD / 2).toFixed(1)}px)`;
}
function pcDotDraw(V) {
  const cv = PC.dot, d = Math.min(3, devicePixelRatio || 1), ctx = cv.getContext('2d');
  cv.width = cv.height = Math.round(PCD * d); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, PCD, PCD);
  const shp = markShape(), x = PCD / 2, y = PCD / 2;
  const s = 0.7 * (TH.globe.pinK || 1) * (V === 'A' ? 1.6 : 1.3);
  const [rdy, rb] = markBody(shp, s), cy = y - rdy, ACC = TH.globe.scheme.ownA || '#9B6BFF';
  if (V === 'B') { ctx.beginPath(); ctx.arc(x, cy, rb + 6, 0, 7); ctx.fillStyle = 'rgba(4,5,8,0.35)'; ctx.fill(); ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(4,5,8,0.55)'; ctx.stroke(); ctx.lineWidth = 2.4; ctx.strokeStyle = '#FFFFFF'; ctx.stroke(); }
  if (V === 'C') { const g = ctx.createRadialGradient(x, cy, rb * 0.6, x, cy, rb + 16); g.addColorStop(0, ACC + 'CC'); g.addColorStop(0.55, ACC + '55'); g.addColorStop(1, ACC + '00'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, cy, rb + 16, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x, cy, rb + 5, 0, 7); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke(); }
  if (V === 'A') { ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3; }
  if (shp === 'drop' || shp === 'pin') anchoredMark(ctx, x, y, s, shp);
  else shapeMark(ctx, x, y, 10 * s, { shape: shp, iso: PC.best.c.iso2 });
}
function pcEnsure() {
  if (PC.el) return;
  PC.dim = h('div', { class: 'plc-dim', onclick: () => { if (performance.now() - (PC.t0 || 0) > 450) closePlaceCard(); } });   // pI: «призрачный» клик того же касания, что открыло карточку, её не закрывает
  PC.el = h('div', { class: 'plc-card' });
  PC.dot = h('canvas', { class: 'plc-dot' });
  document.body.append(PC.dim, PC.dot, PC.el);
  let y0 = null, dy = 0;
  PC.el.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; y0 = e.clientY; dy = 0; PC.el.style.transition = 'none'; });
  PC.el.addEventListener('pointermove', (e) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); PC.el.style.transform = `translateY(${dy}px)`; });
  const up = () => { if (y0 == null) return; y0 = null; if (dy > 60) closePlaceCard(); else { PC.el.style.transition = 'transform .3s cubic-bezier(.32,.72,0,1)'; PC.el.style.transform = 'translateY(0)'; } };
  PC.el.addEventListener('pointerup', up); PC.el.addEventListener('pointercancel', up);
}
function pcFill(best) {
  const { c, x } = best, ts = cityTrips(x), ys = [...new Set(ts.map(t => t.y).filter(Boolean))].sort(), km = homeKm(c, x);
  // pH: год уже в подзаголовке — вместо плитки «год» плитка «N городов в стране»
  const nc = c.cities.length;
  const facts = [[String(nc), plural(nc, 'город', 'города', 'городов') + ' в стране'],
    [String(Math.max(1, ts.length)), plural(Math.max(1, ts.length), 'поездка', 'поездки', 'поездок')], km ? [km.replace(/\s*км$/, ''), 'км от дома'] : null].filter(Boolean);
  const near = c.cities.filter(y => y !== x && Number.isFinite(y.lat)).map(y => [y, distanceKm(x, y)]).sort((a, b) => a[1] - b[1]).slice(0, 6).map(([y]) => y);
  const iso = (c.iso2 || '').toLowerCase();
  PC.el.replaceChildren(
    h('div', { class: 'plc-grab' }),
    h('div', { class: 'plc-head' }, h('span', { class: 'plc-flag' }, iso ? h('img', { src: `img/flags-1x1/${iso}.webp`, alt: '', onerror: (e) => { e.target.replaceWith(document.createTextNode(flag(c.iso2))); } }) : flag(c.iso2)),
      h('div', null, h('div', { class: 'plc-name' }, x.name), h('div', { class: 'plc-sub' }, [c.name !== x.name ? c.name : null, ys.length ? ys.join(', ') : null].filter(Boolean).join(' · ')))),
    h('div', { class: 'plc-facts' }, facts.map(([v, l]) => h('div', { class: 'plc-fact' }, h('b', null, v), h('span', null, l)))),
    near.length ? h('div', { class: 'plc-near' }, h('div', { class: 'plc-nh' }, 'Рядом, ' + c.name),
      h('div', { class: 'plc-chips' }, near.map(y => h('button', { type: 'button', class: 'plc-chip', onclick: () => { haptic(); PC.best = { c, x: y }; pcFill(PC.best); globe.hideLabel = y.name; const q0 = globe.project(y.lon, y.lat), ll = q0.visible ? globe.invert(q0.x, q0.y + (globe.cy - globe.h * 0.38)) : null; flyTo(ll ? ll[0] : y.lon, ll ? ll[1] : y.lat, maxK(), 700); } }, y.name)))) : null,
    h('button', { type: 'button', class: 'plc-open', onclick: () => { closePlaceCard(); openCity(c, x); } }, 'Открыть город'));
}
function placeCardPeek(raw, done) {
  if (!passMode() || PC.open) return;
  const KM = maxK(), p = raw > KM ? Math.min(1, Math.log(raw / KM) / Math.log(26 / 18)) : 0;
  if (p <= 0) { if (PC.el && PC.peek) { PC.peek = false; PC.el.style.transition = 'transform .3s cubic-bezier(.32,.72,0,1)'; PC.el.style.transform = 'translateY(115%)'; PC.dim.style.transition = 'opacity .3s'; PC.dim.style.opacity = '0'; } return; }
  if (!PC.peek) { PC.best = pcNearest(); if (!PC.best) return; pcEnsure(); pcFill(PC.best); PC.peek = true; }
  PC.el.style.transition = 'none'; PC.dim.style.transition = 'none';
  PC.el.style.transform = `translateY(${(1 - p) * 100}%) scale(${0.94 + 0.06 * p})`; PC.dim.style.opacity = String(0.3 * p); PC.dim.style.pointerEvents = 'none';
}
function openPlaceCard(best) {
  best = best || (PC.peek && PC.best) || pcNearest(); if (!best) return;
  pcEnsure(); if (!PC.peek || PC.best !== best) pcFill(best);
  PC.best = best; PC.open = true; PC.peek = false; globe.hideLabel = best.x.name; PC.t0 = performance.now();
  PC.el.style.transition = rm() ? 'none' : 'transform .45s cubic-bezier(.34,1.25,.64,1)'; PC.el.style.transform = 'translateY(0) scale(1)';
  PC.dim.style.transition = rm() ? 'none' : 'opacity .3s'; PC.dim.style.opacity = '0.3'; PC.dim.style.pointerEvents = 'auto';   // pH: затемнение 0,3
  document.body.classList.add('pc-on'); haptic(); pcDot();
}
function closePlaceCard() {
  if (!PC.el) return;
  PC.open = false; PC.peek = false; globe.hideLabel = null; globe.dirty = true; wakeLoop();
  PC.el.style.transition = rm() ? 'none' : 'transform .3s cubic-bezier(.32,.72,0,1)'; PC.el.style.transform = 'translateY(115%)';
  PC.dim.style.transition = rm() ? 'none' : 'opacity .3s'; PC.dim.style.opacity = '0'; PC.dim.style.pointerEvents = 'none';
  document.body.classList.remove('pc-on'); pcDot();
}
window._pc = { open: openPlaceCard, close: closePlaceCard };
const minK = () => globe && globe.mapMode ? globe.mapMinK() : 0.7;   // v28x: карта — не мельче «по ширине экрана»
// pD: шар «Паспорт» (вектор NE 1:10m) — предел приближения k = 40 (≈ z 7,4): ближе у атласа нет данных, был бы пустой лист
function passMode() { return !!(TH.globe.scheme && TH.globe.scheme.pass) && (!earth || earth.mode === 'scheme'); }
// pL (ревью pK, п.1): честный предел — k 90 там, где есть блоки ≈1 км (Европа, Ближний Восток), иначе k 30 (данные 3,3 км).
// Предел берётся по точке в центре экрана; щипок, начатый над Европой, не «упирается» на полпути при сдвиге
// pM (ревью pL, п.7: ступени текселей вне блоков на k30): где блоков ≈1 км нет, честный предел k 24 (данные 3,3 км)
function maxKAt(lon, lat) { const f = window._fields; if (!f || !f.have2 || !Number.isFinite(lon)) return 90; if (f.peakAt && f.peakAt(lon, lat, 0.8)) return 150; return f.hasL2(lon, lat) ? 90 : 24; }   // pO: в месте с подробным рельефом (1,28°, ≈125 м) — до k 150
function maxK() { const c = globe && globe.invert ? globe.invert(globe.cx, globe.cy) : null; return c ? maxKAt(c[0], c[1]) : 90; }   // pI (Роман: «почему не даёт приближать»): предел снова k 90, карточка места — по касанию города   // pG (п.9, путь 1 ревьюера): предел «Паспорта» k 18 — дальше карточка места
function degPerPx() {
  const d = 180 / Math.PI / globe.R;
  if (globe.mapMode) { const p = globe.lat0 * Math.PI / 180, p2 = p * p; return { x: d, y: d / (1.0148 + p2 * p2 * (1.15925 + p2 * (-1.01493 + 0.21654 * p2))) }; }   // v28x: карта — сдвиг ровно за пальцем (Паттерсон: dy/dφ)
  const speed = GLOBE_SPEED_401 + (1 - GLOBE_SPEED_401) * Math.min(1, Math.max(0, globe.k - 1));
  return { x: d * speed / Math.max(0.25, Math.cos(globe.lat0 * Math.PI / 180)), y: d * speed };
}
// pJ: повернуть шар так, чтобы точка ll [lon, lat] оказалась в (x, y) экрана — 3 шага Ньютона по численному якобиану
function pinTo(ll, x, y) {
  const g = globe, P = () => { g.frame(); const p = g.project(ll[0], ll[1]); return [p.x - x, p.y - y]; };
  for (let i = 0; i < 4; i++) {
    const e = P(); if (Math.hypot(e[0], e[1]) < 0.3) break; const h = 0.02 / Math.max(1, g.k);
    g.lon0 += h; const a = P(); g.lon0 -= h; g.lat0 += h; const b = P(); g.lat0 -= h;
    const J = [[(a[0] - e[0]) / h, (b[0] - e[0]) / h], [(a[1] - e[1]) / h, (b[1] - e[1]) / h]], d = J[0][0] * J[1][1] - J[0][1] * J[1][0]; if (!d) break;
    g.lon0 -= (J[1][1] * e[0] - J[0][1] * e[1]) / d; g.lat0 = clampLat(g.lat0 - (-J[1][0] * e[0] + J[0][0] * e[1]) / d);
  }
}
function rotateBy(dx, dy) {
  const f = degPerPx();
  globe.starNudge(dx, dy);   // v29x (план глобуса п. 13): дальние звёзды — только в ответ на жест
  globe.lon0 -= dx * f.x;
  globe.lat0 = clampLat(globe.lat0 + dy * f.y);
}

// v204: метка открытой страны (её город, место или кружок из них) — касание по ней не «свободное место»
function pinOfSelected(pin) {
  if (!pin || !ui.selected) return false;
  if (pin.kind === 'place' || (pin.kind === 'cluster' && pin.places)) return true;
  if (pin.kind === 'cluster') return (pin.members || []).some(m => m.country === ui.selected);
  return pin.country === ui.selected;
}
// v204 (Роман): открыта страна или город — тап по свободному месту над шторкой (космос, море, любая другая страна или её метка)
// закрывает карточку и шторку: виден весь шар, вкладка без открытой страны
function toBall() { select(null, null, {keepCamera:true}); flyOverview(); if (sheet.snap !== 'peek') snapTo('peek'); }
function onTap(x, y) {
  if (aim) return;   // в режиме прицела тап по карте ничего не открывает — точку ставит кнопка
  const pin = globe.pinAt(x, y, 14);
  // v233 (Роман: «Б» — стопка флагов: тёмный диск + веер): тап по стопке раскрывает веер; повторный тап или тап мимо — свернуть;
  // тап по флагу в веере — как тап по флагу
  // pM (ревью pL: ведущую страну стопки тапом не выбрать, «пинг-понг»): тап по ведущему флагу — его страна (как у одиночного флага);
  // веер — тапом по краю стопки (серп диска справа сверху: дальше 0,75 радиуса флага от центра в сторону диска, до ≈ 25 pt) или
  // долгим нажатием на стопку (380 мс). Открытый веер: флаг веера или ведущий — выбор страны; край или мимо — свернуть
  // pN (ревью pM: край съедал 13–26 % тапов по флагу): веер — только видимый серп диска (дальше радиуса флага + 1 pt, в сторону диска),
  // весь флаг — выбор страны
  const edgeTap = !!(pin && pin.stack > 0 && pin.sx != null && (() => { const dx = x - pin.sx, dy = y - pin.sy, d = Math.hypot(dx, dy); return d > pin.mr + 1 && dx > -0.35 * d && dy < 0.35 * d; })());
  if (globe.fan && globe.fan.dir > 0) { const fid = globe.fan.id; globe.fanClose(); if (!(pin && (pin.fan || (pin.country === fid && !edgeTap)))) return; }
  else if (edgeTap && !pathState) { haptic(); globe.fanOpen(pin.country); return; }
  if (ui.selected && !pathState && !pinOfSelected(pin)) { toBall(); return; }
  if (pin && pin.kind === 'cluster') {
    // v79: «Путь» — кружок из городов одной страны выбирает эту страну
    if (pathState && !pin.places) { const ids = new Set(pin.members.map(m => m.country).filter(Boolean)); if (ids.size === 1) { const [cid] = ids; pathSelect(pathState.sel === cid ? null : cid); return; } }
    const fit = globe.fitFor([], pin.members);
    // места рядом: приближаем, пока не разойдутся (с SPREAD_K слипшиеся раскрываются веером); если уже ближе некуда — список мест
    const fk = fit ? zoomForRadius(Math.max(fit.rad * 1.3, pin.places ? 0.0015 : 0.02), globe.baseR, availHalf()) : 0;
    const k = pin.places ? Math.min(maxK(), Math.max(SPREAD_K, fk)) : Math.min(60, fk);
    if (pin.places && (!fit || globe.k >= k * 0.85)) {
      const c = store.country(ui.selected);
      if (c) actionSheet(`${pin.members.length} ${plural(pin.members.length, 'место', 'места', 'мест')}`, pin.members.map(m => [m.name, () => { const p = c.places.find(p => p.id === m.place); if (p) openPlaceEditor(c, p); }]));
      return;
    }
    if (fit) flyTo(fit.lon, fit.lat, k);
    return;
  }
  if (pin && pin.kind === 'place') { const c = store.country(ui.selected); const p = c?.places.find(p => p.id === pin.place); if (p) openPlaceEditor(c, p); return; }
  if (pin && pin.country && pathState && pathState.sel !== pin.country) { pathSelect(pin.country); return; }   // v79: в «Пути» город — это его страна в пути
  // pI (Роман): карточка места — по касанию своего города на «Паспорте» вблизи (k ≥ 6); камера ставит город над карточкой
  const pcName = pin && (pin.city || (pin.kind === 'drop' ? pin.label : null));   // флаг страны стоит на столице — это тоже её город
  if (pin && pin.country && pcName && passMode() && globe.k >= 6 && !pathState) {
    const c = store.country(pin.country), x = c && c.cities && c.cities.find(y => y.name === pcName);
    if (x) { openPlaceCard({ c, x }); const t = pcCam({ c, x }); if (t) { flyTo(t[0], t[1], globe.k, rm() ? 1 : 300); if (anim) anim.calm = true; } return; }
  }
  if (pin && pin.country) { select(pin.country, pin.city); return; }
  if (pin && pin.kind === 'home') { toast('Дом: ' + (globe.home?.name || store.data.home?.name || '')); return; }
  if (pin && pin.kind === 'oldhome') { toast(`${'Жил(а)'} здесь: ${pin.name}${pin.yrs ? ', ' + pin.yrs : ''}`); return; }
  const id = globe.hitTest(x, y);
  // v79: «Путь» — тап по своей стране подсвечивает её путь (повторный тап или пустое место — весь путь), карточка не открывается
  if (pathState) {
    const pc = id && store.country(id);
    if (pc && visibleStatus(pc) && pc.status !== 'wish') { pathSelect(pathState.sel === id ? null : id); return; }
    if (!id && pathState.sel) { pathSelect(null); return; }
  }
  // v204: без открытой страны тап по пустому месту (космос, море) убирает шторку — виден весь шар
  // v255 (Роман: «тап по шару — плавный поворот к этому месту, не важно, страна или океан»): море/суша без страны — шар плавно
  // поворачивается к точке касания (масштаб тот же); космос — как раньше
  if (!id) { if (ui.selected && !ui.cityView) { closeCountry(); return; } if (sheet.snap === 'mid' || sheet.snap === 'full') snapTo('peek'); const ll = globe.flat ? null : globe.invert(x, y); if (ll && !ui.selected) flyTo(ll[0], ll[1], globe.k, PRE_SPIN, eFly); return; }   // v262: тап по морю при открытой стране — назад
  if (store.country(id)) { select(id, null, { spin: true }); return; }   // v251 (Роман): по тапу на шаре — сначала поворот к стране
  const cat = store.byId.get(id);
  // v254 (Роман: «тап по шару плавно не поворачивает шар»): и для чужой страны — сначала поворот к ней (PRE_SPIN), потом окно «Добавить»;
  // если за это время начался новый жест или тап — окно не открываем
  // v260 (Роман: «все страны должны одинаково открываться: шар плавно поворачивается к стране, страна поднимается наверх,
  // внизу шторка страны — своя и не своя»): чужая страна открывается той же страницей, что и своя (store.ghost — страна,
  // которой в данных ещё нет); форма «Был | Хочу», город, когда — на самой странице вместо окна «Добавить»
  if (cat) { store.ghost = store.ghostOf(cat); select(id, null, { spin: true }); }
}
let tapTok = null;   // v254: метка последнего тапа по шару (сбрасывается жестом)

// ——— вкладка «Путь» (v59: была «Даты»): путь по годам — проигрывание и промотка по кривой
let pathRun = 0, pathPlaying = false;
// v112 (Роман: «кнопки — ровно в стилистике иконок внизу, рисунок фиолетовый, как график»): ⏮ ▶ ⏸ — залитые мягкие значки
// почерком меню (js/tabbar.js): сетка 28, силуэт залит, углы скруглены обводкой тем же цветом (как самолёт «Планов», FSw),
// прямоугольники rx 1,5 (как столбики «Пути»); вырез между частями ≥ 2. Отцентрованы по центру тяжести: ▶ — центроид
// треугольника на 14, ⏸ — пара столбиков симметрична, ⏮ — знак целиком (столбик + треугольник) по центру поля
const PIC = (b) => `<svg width="26" height="26" viewBox="0 0 28 28">${b}</svg>`;
const SOFT = 'fill="currentColor" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"';
const PLAY_SVG = PIC(`<path d="M10.3 7.6v12.8l10.9-6.4z" ${SOFT}/>`);
const PAUSE_SVG = PIC('<rect x="7.5" y="6.5" width="5" height="15" rx="1.5" fill="currentColor"/><rect x="15.5" y="6.5" width="5" height="15" rx="1.5" fill="currentColor"/>');
const RESTART_SVG = PIC(`<rect x="6" y="7" width="3.6" height="14" rx="1.5" fill="currentColor"/><path d="M21.4 8.6v10.8l-8.8-5.4z" ${SOFT}/>`);
// ——— v118: флаги года на глобусе (лаборатория pathlab, общая «магия» всех концепций). При ▶ и выбранном годе флаги-капли —
// только у стран ТЕКУЩЕГО года: флаг вырастает из точки страны с лёгким перелётом (≈0,5 с), пока страна «в пути» (arriving) —
// флага нет. У прошлых лет флагов нет, только маленькие точки акцента с ночным кантом — флаги не копятся кашей. Соседи года
// (Гонконг и Макао) не налезают: ряд над группой и тонкие выноски к точкам; одиночная страна — капля с остриём. Кружки городов
// при этом скрыты (syncGlobe), дуги прошлых лет приглушены (drawPathRoutes). Цвета — из текущей палитры «Оформления»; форма —
// всегда флаг-капля, независимо от формы пина (это флаги года, а не пины)
const pathFlagT = new Map();   // id → момент появления флага (анимация роста)
let pathFlagsBusy = false;
function pathFlagsOn() { return !!pathState && !pathState.all && !pathState.sel && ui.tab === 'years' && !introRunning; }
const easeBack = (k) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
const FLAG_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",-apple-system,system-ui,sans-serif';
function drawPathFlags(ctx) {
  pathFlagsBusy = false;
  if (!pathFlagsOn()) { pathFlagT.clear(); return; }
  const y = pathState.year, now = performance.now(), cur = [], past = [];
  // v191: флаги — у всех стран, где был в этом году (новых и повторных), по мере прохода ▶ (pathState.flags); остальные — точки
  const fl = pathState.flags ? new Set(pathState.flags) : null;
  for (const c of store.counted) { const f = pathFirst(c); if (!f) continue;
    if (fl ? fl.has(c.id) : f === y && visibleStatus(c)) cur.push(c); else if (visibleStatus(c)) past.push(c); }
  ctx.save();
  for (const c of past) {
    const t = routeTarget(c); if (!t) continue; const p = globe.project(t[0], t[1]); if (!p.visible) continue;
    ctx.globalAlpha = 1; ctx.fillStyle = TH.night.bg; ctx.beginPath(); ctx.arc(p.x, p.y, 3.8, 0, 7); ctx.fill();
    ctx.fillStyle = TH.accent.line || TH.accent.ink; ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, 7); ctx.fill();
  }
  const R = 15, LIFT = 31, GAP = 5, its = [];
  for (const c of cur) {
    const t = routeTarget(c); if (!t) continue; const p = globe.project(t[0], t[1]); if (!p.visible) continue;
    if (!pathFlagT.has(c.id)) pathFlagT.set(c.id, rm() ? now - 1000 : now);
    its.push({ c, ax: p.x, ay: p.y, k: Math.min(1, (now - pathFlagT.get(c.id)) / 480) });
  }
  for (const id of [...pathFlagT.keys()]) if (!cur.some(c => c.id === id)) pathFlagT.delete(id);
  // соседи: капли пересекаются — одна группа; группа выстраивается в ряд над самой верхней точкой
  its.sort((a, b) => a.ax - b.ax);
  const groups = [];
  for (const it of its) {
    const g = groups.find(g => g.some(o => Math.abs(o.ax - it.ax) < 2 * R + GAP + 2 && Math.abs(o.ay - it.ay) < 2 * R + 6));
    if (g) g.push(it); else groups.push([it]);
  }
  for (const g of groups) {
    const n = g.length, mx = g.reduce((s, o) => s + o.ax, 0) / n, top = Math.min(...g.map(o => o.ay)) - (n > 1 ? LIFT + 8 : LIFT);
    const w = (n - 1) * (2 * R + GAP), x0 = Math.max(R + 6, Math.min(globe.w - R - 6 - w, mx - w / 2));
    g.sort((a, b) => a.ax - b.ax).forEach((o, i) => { o.bx = n > 1 ? x0 + i * (2 * R + GAP) : o.ax; o.by = top; o.single = n === 1; });
  }
  ctx.font = `${Math.round(R * 2.3)}px ${FLAG_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const rim = '#FFFFFF';
  for (const o of its) {
    const s = easeBack(o.k), a = Math.min(1, o.k * 2.2), bx = o.bx, by = o.by;
    ctx.globalAlpha = a;
    ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(o.ax, o.ay, 3.4, 0, 7); ctx.fill();          // точка страны — акцент в белой кайме
    ctx.fillStyle = TH.accent.base; ctx.beginPath(); ctx.arc(o.ax, o.ay, 2, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(o.ax, o.ay); ctx.scale(s, s); ctx.translate(-o.ax, -o.ay);
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fillStyle = rim;
    if (o.single) {   // капля: круг + остриё в точку страны
      const dy = o.ay - by, ang = Math.asin(Math.min(1, R / dy));
      ctx.beginPath(); ctx.moveTo(o.ax, o.ay - 4);
      ctx.arc(bx, by, R + 2, Math.PI / 2 + ang, Math.PI / 2 - ang + Math.PI * 2, false); ctx.closePath(); ctx.fill();
    } else {          // в ряду: круг и тонкая выноска к точке
      ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(bx, by + R + 2); ctx.lineTo(o.ax, o.ay - 3.5); ctx.stroke();
      ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(bx, by, R + 2, 0, 7); ctx.fill();
    }
    ctx.shadowColor = 'transparent';
    ctx.save(); ctx.beginPath(); ctx.arc(bx, by, R, 0, 7); ctx.clip();
    ctx.fillStyle = TH.surface.raised; ctx.fillRect(bx - R, by - R, 2 * R, 2 * R);
    // v178: флаг заливает всю головку («с обрезкой» по кругу), а не эмодзи-прямоугольник с тёмными полями сверху и снизу
    if (!flagCircle(ctx, o.c.iso2, bx, by, R)) ctx.fillText(flag(o.c.iso2), bx, by + 1.5);
    ctx.restore();
    ctx.restore();
  }
  ctx.restore();
  pathFlagsBusy = its.some(o => o.k < 1);
}
function pathData() {
  // v102: транзитные страны — не в счёте «Пути» (кривая, лента лет, «Рекорды», итог); на глобусе и дугой — остаются
  const dated = store.counted.filter(c => pathFirst(c)).sort(pathOrder);
  const undated = store.counted.filter(c => !pathFirst(c));
  // v58: конец шкалы — не раньше последнего года в данных (часы телефона сбиты или подменены — шкала не уезжает в 1967–1970)
  const Y0 = dated.length ? pathFirst(dated[0]) : nowYear(), Y1 = Math.max(nowYear(), dated.length ? Math.max(...dated.map(pathFirst)) : nowYear());
  const byYear = new Map(); for (const c of dated) { const y = pathFirst(c); if (!byYear.has(y)) byYear.set(y, []); byYear.get(y).push(c); }
  // v232: рекорд при ▶ — год с наибольшим числом поездок «в новую страну» (countryTrips: nw), как ▲ графика «Рекордов»:
  // от 2 стран, при равенстве — более ранний год. Годы поездок для подписей — roadYears (одно определение, В1 А)
  const nwBy = new Map(); for (const t of allTrips()) if (t.nw) nwBy.set(t.y, (nwBy.get(t.y) || 0) + 1);
  let rec = null, recN = 1; for (const [y, n] of [...nwBy].sort((a, b) => a[0] - b[0])) if (n > recN) { recN = n; rec = y; }
  return { dated, undated, Y0, Y1, byYear, rec, recN, road: roadYears() };
}
let pathRedraw = null;       // перерисовать блок «Пути» (поворот, смена окна, снап шторки)
// v188 (выбор Романа, d188 вариант A «как альбом в Музыке»): плеер и «Год за годом» — один блок (pathBlock): липкая шапка с ▶,
// годом и тонкой шкалой протяжки, под ней лента лет. Заменил карточку-плеер v118–v181 (гистограмма + ползунок) и отдельный
// блок «Год за годом». Всё внимание — глобусу: там флаги-капли стран текущего года (drawPathFlags)
function pathView() {
  const P = pathData();
  pathRedraw = null;
  const wrap = h('div', { class: 'path' });
  const play = h('button', { class: 'p5-play', html: PLAY_SVG });
  const restart = h('button', { class: 'p5-re', html: RESTART_SVG });
  const total = Math.max(1, store.countryCount);
  // v190 (Роман: «сразу всё пролистывается вправо — до 20-с-чем-то лет было всего 3 страны»): шкала и ▶ — по ГОДАМ ПОЕЗДОК,
  // а не по календарю, равными шагами. v193 (Роман: «Путь — по НОВЫМ странам»): снова только годы, где появились новые страны
  // (P.byYear), повторных поездок здесь нет — полный список поездок по годам — «Путь» → «Все поездки»
  const YS = [...P.byYear.keys()].sort((a, b) => a - b);
  const isNew = (c, y) => pathFirst(c) === y;
  // v216 (Роман, «Путь»: вариант 1): лента — все поездки по годам (tripsByYear), свежие сверху; tripIds — страны поездок года
  // (новые и повторные, без транзита): флаги на глобусе у года в покое и подпись «снова: …» у года без новых стран
  const TY = tripsByYear().filter(g => g.y != null);
  const tripIds = new Map(TY.map(g => [g.y, [...new Set(g.items.filter(e => !isTransit(e.c)).map(e => e.c.id))]]));   // v230: страна — один раз (поездок в году может быть несколько)
  const yIdx = (y) => { let i = -1; for (let j = 0; j < YS.length && YS[j] <= y; j++) i = j; return i; };   // последний год поездок ≤ y
  // страны года до текущей (при ▶ — по очереди); последняя может быть ещё «в пути» (arriving)
  const yearList = (y) => {
    let a = P.byYear.get(y) || [];
    const fi = pathState?.focus ? a.findIndex(c => c.id === pathState.focus) : -1;
    if (fi >= 0) a = a.slice(0, fi + 1);
    return a;
  };
  const litCount = () => P.dated.filter(c => visibleStatus(c)).length;
  // покой: «[N] стран · [флаг] [год] → [флаг] [год]»
  // v232 (S-004, В1 А): диапазон — годы ПОЕЗДОК (roadYears: первая → последняя поездка, с поездками по стране дома), а не год
  // первого дома → последняя новая страна. Поездок нет (только дома) — прежний диапазон «Пути»
  const restSub = () => { const a = P.dated[0], b = P.dated[P.dated.length - 1], n = `${total} ${plural(total, 'страна', 'страны', 'стран')}`, R = P.road;
    const y0 = R ? R.y0 : pathFirst(a), y1 = R ? R.y1 : pathFirst(b);
    // v196 (Роман: во вкладке флаги одного размера) — в шапке без флагов, только годы
    return y0 === y1 ? [`${n} · ${y0}`] : [`${n} · ${y0} → ${y1}`]; };
  // ——— лента «Год за годом»
  const rows = [];
  let vHook = null;   // v188: перерисовка блока «Путь» при смене года и ▶/⏸
  const markRibbon = (y, all) => { for (const r of rows) { const on = !all && y >= r.y0 && y <= r.y1; r.el.classList.toggle('cur', on); } };
  // v118 (баг ▶ v112: шапка опережала бегунок): во время подлёта страна уже на своём году, но не горит (arriving) — шапка,
  // бегунок и счётчик показывают один год; загорается по прилёте
  const show = (year, focus = null, all = false, arriving = false) => {
    const was = focus && pathState ? visibleStatus(focus) : null;
    // later — страны того же года, до которых ▶ ещё не дошёл: год загорается по одной стране (счётчик, шапка, флаги на глобусе)
    // v191: в году и повторные страны — они уже горят: «в пути» и «впереди» — только новые; flags — страны года, до которых дошёл ▶
    const yl = P.byYear.get(year) || [], fi = focus ? yl.indexOf(focus) : -1;
    pathState = { year, focus: focus ? focus.id : null, all, arriving: arriving && focus && isNew(focus, year) ? focus.id : null,
      later: fi >= 0 ? yl.slice(fi + 1).filter(c => isNew(c, year)).map(c => c.id) : null,
      flags: fi >= 0 ? yl.slice(0, fi + (arriving ? 0 : 1)).map(c => c.id) : (tripIds.get(year) || yl.map(c => c.id)) }; syncGlobe(); renderStats(); markRibbon(year, all); vHook?.();
    // страна загорается ~0,7 с (с «уменьшением движения» — сразу)
    if (focus && !was && visibleStatus(focus) && !matchMedia('(prefers-reduced-motion: reduce)').matches) { globe.ignite = { id: focus.id, t0: performance.now(), dur: 700 }; globe.dirty = true; }
  };
  // v190: ▶ — шторка опускается до шапки плеера (глобус целиком), пауза и конец — возвращается (pathSheetPlay)
  const setPlaying = (v) => { pathPlaying = v; play.innerHTML = v ? PAUSE_SVG : PLAY_SVG; pathSheetPlay(v); vHook?.(); };
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  let yi = 0, ei = 0;   // v190: yi — номер года в YS
  // v158: темп «Пути»: первые 3 страны — спокойно, дальше ×0,7; страна уже в кадре — без перелёта (только загорается)
  const PACE = { fly: 1000, hold: 550, ramp: 3, fast: 0.6 };
  const inView = (fit, k) => { const q = globe.project(fit.lon, fit.lat); if (!q || !q.visible) return false; const l = globeLayout(sheet.y); return Math.hypot(q.x - l.cx, q.y - l.cy) < availHalf() * 0.7 && Math.abs(Math.log(k / globe.k)) < 0.35; };
  let played = 0;
  const finale = () => { show(P.Y1, null, true); flyOverview(); };
  const run = async () => {
    const my = ++pathRun;
    if (yi === 0 && ei === 0) { played = 0; show(YS[0] - 1); await wait(300); }
    for (; yi < YS.length; yi++, ei = 0) {
      const y = YS[yi], evs = P.byYear.get(y) || [];   // v193: только новые страны года
      if (y === P.rec && ei === 0) toast(h('span', null, `${y} — рекорд: `, h('b', null, String(P.recN)), ` ${plural(P.recN, 'новая страна', 'новые страны', 'новых стран')}`), 1600, 'record');
      for (; ei < evs.length; ei++) {
        const c = evs[ei];
        show(y, c, false, true);   // v118: было show(yi - 1, c) — шапка опережала бегунок
        { // v65: с маршрутами в кадр берётся и начало дуги (дом или предыдущая страна) — видно, откуда она вылетает
          const from = pathRoutes.on ? (store.data.home || P.dated[P.dated.indexOf(c) - 1]?.cities[0]) : null;
          const fit = globe.fitFor((globe.hi || globe.lo).get(c.id) || [], from ? [...c.cities, from] : c.cities);   // умеренное приближение: видно соседей
          const kk = fit && Math.max(1.1, Math.min(3.2, zoomForRadius(Math.max(fit.rad * 1.6, 0.12), globe.baseR, availHalf())));
          if (fit && !inView(fit, kk)) flyTo(fit.lon, Math.max(-40, Math.min(60, fit.lat)), kk, Math.round(PACE.fly * (played < PACE.ramp ? 1 : PACE.fast))); }
        const sp = played++ < PACE.ramp ? 1 : PACE.fast;
        await wait(anim ? anim.dur : 250 * sp);
        if (my !== pathRun) return;
        show(y, c); haptic();
        await wait(PACE.hold * sp);
        if (my !== pathRun) return;
      }
    }
    setPlaying(false); yi = 0; ei = 0; finale();
  };
  play.onclick = () => { if (pathPlaying) { setPlaying(false); pathRun++; freezePathRoutes(); globe.dirty = true; } else { setPlaying(true); run(); } };
  restart.onclick = () => { pathRun++; yi = 0; ei = 0; setPlaying(true); run(); };
  // выбрать год: протяжка шкалы, клавиши, тап по году в ленте
  // v190: год — всегда один из годов поездок (YS); между ними — ближайший предыдущий
  const pick = (y) => {
    const i = Math.max(0, yIdx(y)); if (!tripIds.has(y)) y = YS[i];   // v216: год только с повторными поездками — сам этот год
    if (!pathPlaying && pathState && !pathState.all && pathState.year === y) return;
    pathRun++; setPlaying(false);
    const evs = P.byYear.get(y) || [];
    show(y, evs[evs.length - 1] || null);
    yi = i + 1; ei = 0;
    if (yi >= YS.length) yi = 0;
  };
  const flyToYear = () => { const evs = P.dated.filter(c => pathFirst(c) <= (pathState?.year ?? P.Y1)); const fit = evs.length && globe.fitFor([], evs.flatMap(c => c.cities)); if (fit) flyTo(fit.lon, Math.max(-30, Math.min(50, fit.lat)), 1); };

  if (!P.dated.length) {
    // v76: стран нет без года — свой экран «Пути»: что здесь будет и одна кнопка
    const n = P.undated.length;
    wrap.append(h('div', { class: 'empty' }, h('h2', null, 'Здесь появится ваш путь'),
      h('p', null, `Отметьте, в\u00A0каком году вы впервые побывали в\u00A0${n === 1 ? 'стране' : `${n} ${plural(n, 'стране', 'странах', 'странах')}`},\u00A0— и\u00A0путь можно будет проиграть: страны загорятся по\u00A0порядку, а\u00A0от\u00A0дома к\u00A0ним протянутся маршруты.`),
      h('button', { class: 'btn', onclick: openQuickYears }, ico('calendar', 18), 'Отметить годы')));
    return wrap;
  }
  // v216 (Роман, консилиум «Путь», вариант 1): переключателя «Первые / Все поездки» нет — сразу все поездки по годам, свежие сверху.
  // Плеер «Путь по странам ▶» — отдельная карточка сверху (липнет к верху шторки), под ней «Поездки»: год (касание — глобус к году)
  // с итогом «2 страны · 1 впервые» и плашка строк: флаг, страна, метка «впервые», города с месяцем («Вена (май)»), переезд.
  // Касание строки — страница страны
  const prompt = P.undated.length ? h('button', { class: 'prompt-row', onclick: openQuickYears },
    h('span', { class: 'ico' }, ico('calendar', 20)),
    h('div', null, h('div', { class: 't' }, `${P.undated.length} ${plural(P.undated.length, 'страна', 'страны', 'стран')} без года`),
      h('div', { class: 's' }, `${P.undated.slice(0, 3).map(c => c.name).join(', ')}${P.undated.length > 3 ? ' и ещё ' + (P.undated.length - 3) : ''} — загорятся в конце`))) : null;
  const tap = (y) => () => { haptic(); pick(y); flyToYear(); };
  // «впервые» — первый год страны в «Пути», кроме года, когда в ней начался дом без поездки (это переезд); транзит — не в счёте
  // v230: «впервые» — первая поездка в страну (countryTrips: nw), строка — одна поездка
  const MOVE_SVG = '<svg viewBox="0 0 16 16"><path d="M2.5 7.5 8 3l5.5 4.5V13h-3.5V9.5h-4V13H2.5z"/></svg>';
  const list = h('div', { class: 'pv-list' });
  let visits = 0, tyN = 0;
  for (const g of TY) {
    visits += g.n; if (g.n) tyN++;
    const sum = tripYearSum(g);
    const el = h('section', { class: 'pv-y' },
      h('button', { type: 'button', class: 'pv-yh', onclick: tap(g.y) }, h('h3', null, String(g.y)), h('span', null, sum)),
      h('div', { class: 'pv-grp' }, g.items.map(({ c, cities, moves, nw }) => {
        const sub = [...(cities.length ? [cities.join(', ')] : []), ...(isTransit(c) ? ['транзит'] : [])].join(' · ');
        const mv = moves.map(x => `переезд: ${x.city}${x.fromM ? ', ' + MON_FULL[x.fromM - 1] : ''}`);
        return h('button', { type: 'button', class: 'pv-row', onclick: () => { haptic(); select(c.id); } },
          flagEl(c.iso2, 'm'),
          h('span', { class: 'main' }, h('span', { class: 't' }, h('span', { class: 'nm' }, c.name), nw ? h('span', { class: 'new' }, 'впервые') : null),
            sub ? h('span', { class: 's' }, sub) : null,
            ...mv.map(x => h('span', { class: 's mv' }, h('span', { class: 'hi', html: MOVE_SVG }), x))),
          h('span', { class: 'chev', html: svg.chev }));
      })));
    rows.push({ el, y0: g.y, y1: g.y }); list.append(el);
  }
  const listHead = h('div', { class: 'pv-h' }, h('h2', null, 'Поездки'), h('span', null, `${visits}\u00A0${plural(visits, 'поездка', 'поездки', 'поездок')} · ${tyN}\u00A0${plural(tyN, 'год', 'года', 'лет')}`));
  // v181: дома нет — строка «+ Указать дом»; дома есть — строка «Где я жил» (экран переездов; в Настройках его нет)
  const hs = homesOrdered();
  const homesRow = !store.homes.length && !store.data.home
    ? h('button', { type: 'button', class: 'pv-row pv-home add', onclick: () => openAdd({ mode: 'home' }) },
      h('span', { class: 'lead' }, ico('plus', 18, 2.4)), h('span', { class: 'main' }, h('span', { class: 't' }, 'Указать дом')))
    : h('button', { type: 'button', class: 'pv-row pv-home', onclick: openPathHomes },
      h('span', { class: 'lead' }, ico('home', 18)),
      h('span', { class: 'main' }, h('span', { class: 't' }, homesTitle()), h('span', { class: 's' }, hs.length ? hs[0].city + (hs.length > 1 ? ` · ещё ${hs.length - 1}` : '') : store.data.home.name)),
      h('span', { class: 'chev', html: svg.chev }));
  // v121, v112: «Хочу» и подсказок в ленте нет
  wrap.append(pathBlock({ P, YS, yIdx, rows, play, restart, pick, flyToYear, total, litCount, yearList, restSub, again: (y) => (tripIds.get(y) || []).map(id => store.country(id)?.name).filter(Boolean), setHook: (f) => { vHook = f; } }),
    listHead, list, h('div', { class: 'pv-grp pv-homes' }, homesRow), ...(prompt ? [prompt] : []));
  pathRedraw = () => vHook?.();
  markRibbon(pathState?.year ?? P.Y1, !pathState || pathState.all); vHook?.();
  return wrap;
}
// ——— v188 (d188 A): плеер и «Год за годом» — один блок «как альбом в Музыке»: ▶ и тонкая шкала сверху (шапка липнет к верху
// шторки), ниже лента лет; текущий год — светлая плашка, будущие годы тише, лента сама подъезжает за ▶ и протяжкой
const p5Scroll = (el, top, left) => el.scrollTo({ top, left, behavior: rm() ? 'auto' : 'smooth' });
function pathBlock(o) {
  const { P, YS, yIdx, rows, play, restart, pick, flyToYear, total, litCount, yearList, restSub, again, setHook } = o;
  const N1 = Math.max(1, YS.length - 1);
  const ttl = h('div', { class: 'p5-ttl' }), sub = h('div', { class: 'p5-sub' });
  const fill = h('span', { class: 'p5-fill' }), kw = h('span', { class: 'p5-kw' }, h('span', { class: 'p5-knob' }));
  const bar = h('div', { class: 'p5-bar', tabindex: '0' },
    h('span', { class: 'p5-rail' }, ...YS.length > 2 && YS.length <= 60 ? YS.slice(1, -1).map((_, i) => { const t = h('i', { class: 'p5-tick' }); t.style.left = `${((i + 1) / N1 * 100).toFixed(3)}%`; return t; }) : [], fill, kw));
  // v190: подписи — первый и последний год поездок (шкала — по годам поездок, равными шагами)
  const ends = h('div', { class: 'p5-ends' }, h('span', null, String(YS[0])), YS.length > 1 ? h('span', null, String(YS[YS.length - 1])) : null);
  // v196 (Роман): перфорации (дырочек) нет — липкая шапка плеера, под ней лента лет
  const head = h('div', { class: 'p5-head' }, h('div', { class: 'p5-row' }, h('div', { class: 'p5-meta' }, ttl, sub), restart, play), bar, ends);
  // v191 («Паспорт»): одна карточка-страница, как континент «Стран»: плеер и лента лет
  // v216 (вариант 1): плеер — отдельная карточка (липнет к верху шторки), лента поездок — ниже, вне карточки
  const blk = h('div', { class: 'path-block p5 p5a p5-card rest' }, head);
  // v193: при ▶ шапка-плеер переезжает в #pfloat (парит над меню). Шторку перерисовали во время ▶ — в #pfloat новая шапка
  pfl = { head, blk };
  { const fb = $('#pfloat'); if (fb && fb.firstChild) fb.replaceChildren(...(document.body.classList.contains('pfloat') ? [head] : [])); }
  const yOf = (x) => { const r = bar.getBoundingClientRect(), k = Math.max(0, Math.min(1, (x - r.left - 10) / Math.max(1, r.width - 20))); return YS[Math.round(k * N1)] ?? YS[0]; };
  const go = (y) => { if (!pathState || pathState.all || pathState.year !== y) haptic(); pick(y); };
  bar.addEventListener('pointerdown', e => { bar.setPointerCapture(e.pointerId); bar.classList.add('drag'); go(yOf(e.clientX)); });
  bar.addEventListener('pointermove', e => { if (bar.hasPointerCapture(e.pointerId)) go(yOf(e.clientX)); });
  const up = () => { if (!bar.classList.contains('drag')) return; bar.classList.remove('drag'); flyToYear(); };
  bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
  bar.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (d) { e.preventDefault(); const i = pathState && !pathState.all ? yIdx(pathState.year) : YS.length - 1; go(YS[Math.max(0, Math.min(YS.length - 1, i + d))]); flyToYear(); } });
  let lastY = null;
  setHook(() => {
    const all = !pathState || pathState.all, y = all ? P.Y1 : pathState.year;
    blk.classList.toggle('rest', all); blk.classList.toggle('playing', pathPlaying);
    if (all) { ttl.textContent = 'Путь по странам'; sub.replaceChildren(...restSub()); }
    else { const a = yearList(y); ttl.textContent = String(y);
      sub.replaceChildren(h('b', null, String(litCount())), ` из ${total}`, a.length ? ` · ${a.map(c => c.name).join(', ')}` : y < P.Y0 ? ' · до первой поездки' : again(y).length ? ` · снова: ${again(y).join(', ')}` : ' · новых стран нет'); }
    const k = all || YS.length < 2 ? 1 : Math.max(0, yIdx(y)) / N1;   // v190: доля — номер года поездок, не календарь
    fill.style.transform = `scaleX(${k.toFixed(4)})`; kw.style.transform = `translateX(${(k * 100).toFixed(2)}%)`;    for (const r of rows) r.el.classList.toggle('fut', !all && r.y0 > y);
    // при ▶ лента подъезжает: текущий год — второй строкой под шапкой (видно, откуда пришли)
    // протяжка шкалы — подъезжает, только если год ушёл из виду (под шапку или под меню)
    // v193: шапка парит (▶) — лента скрыта, не листаем; вернётся в шторку — подъедет к году (lastY сброшен)
    if (head.parentNode !== blk) { lastY = null; return; }
    if (!all && y !== lastY && blk.isConnected) {
      const row = rows.find(r => y >= r.y0 && y <= r.y1)?.el, sb = $('#sheet-body');
      if (row && sb) { const sr = sb.getBoundingClientRect(), rr = row.getBoundingClientRect(), hr = head.getBoundingClientRect();
        const prev = row.previousElementSibling?.getBoundingClientRect().height || 0, tb = $('#tiles')?.getBoundingClientRect().top ?? sr.bottom;
        if (pathPlaying || rr.top < hr.bottom || rr.bottom > Math.min(sr.bottom, tb) - 8) p5Scroll(sb, Math.max(0, sb.scrollTop + rr.top - hr.bottom - prev - 4)); }
    }
    lastY = all ? null : y;
  });
  return blk;
}
// v79: выбрать страну в «Пути» (null — весь путь). Проигрывание встаёт на паузу; глобус подлетает к стране и обратно
function pathSelect(id) {
  if (!pathState) return;
  if (pathPlaying) { pathRun++; pathPlaying = false; freezePathRoutes(); pathSheetPlay(false); }
  const was = pathState.sel;
  ui.pathHomes = false;   // v181: тап по стране на глобусе — из «Где я жил» к стране
  pathState = { ...pathState, sel: id || null };
  if (id) haptic();
  syncGlobe(); renderSheet();
  if (id) { if (sheet.snap === 'peek') snapTo('mid'); flyToCountry(id); $('#sheet-body').scrollTop = 0; }
  else if (was) flyOverview();
}
// v79: шторка «Пути» для выбранной страны — сводка пути по ней, а не полная карточка страны (она — по кнопке)
function pathCountryView(c) {
  const ps = homePeriods(), p = ps.find(p => p.c.id === c.id && p.h.from), ys = allYears(c);
  // v232 (приёмка): транзит — не поездка: «Транзит · 2017, 2019», без «Впервые» и «N поездок» (как шапка «Пути»)
  const tr = isTransit(c);
  const sub = p ? homeLine(p.h) + ` · ${p.pt.name}` : tr ? 'Транзит' + (ys.length ? ` · ${ys.join(', ')}` : '') : ys.length ?`Впервые\u00A0— в\u00A0${ys[0]}\u00A0году` : (c.region || '');
  const wrap = h('div', { class: 'path path-country' });
  fitTitle(wrap);
  wrap.append(h('div', { class: 'ch' },
    flagEl(c.iso2, 'l'),
    h('div', { class: 'main' }, h('h2', { class: c.name.length > 16 ? 'long' : null }, c.name), h('div', { class: 's' }, sub)),
    h('div', { class: 'acts' }, h('button', { class: 'icon-btn', onclick: () => pathSelect(null), html: svg.close }))));
  wrap.append(h('button', { class: 'btn secondary pc-open', onclick: () => select(c.id) }, 'Открыть страну'));
  // годы: по городам с годами; города без года — к первому году страны
  const f0 = pathFirst(c), byY = new Map();
  for (const x of c.cities) for (const y of (x.years && x.years.length ? x.years : [f0])) { const k = y ?? 0; if (!byY.has(k)) byY.set(k, []); byY.get(k).push(x.name); }
  for (const y of c.years || []) if (!byY.has(y)) byY.set(y, []);
  const cur = store.data.home, rib = h('div', { class: 'ribbon' }, h('div', { class: 'spine' }));
  if (p) {
    const from = movedFrom(p, ps);
    rib.append(h('div', { class: 'yr-row' }, h('span', { class: 'y' }, String(p.from)), h('span', { class: 'node home' }),
      h('span', { class: 'what' }, h('span', { class: 'cs' }, from ? `Переезд: ${from.name} → ${p.pt.name}` : `${'Жил(а)'}: ${p.pt.name}`),
        h('span', { class: 'ci' }, p.to === Infinity ? 'живу здесь' : `до ${p.to} года`))));
  }
  for (const y of [...byY.keys()].sort((a, b) => (a || 1e4) - (b || 1e4))) {
    const names = [...new Set(byY.get(y))], hm = y ? homeAt(y, ps) : cur;
    const away = hm && cur && !samePlace(hm, cur) ? `дом тогда — ${hm.name}` : '';
    if (!names.length && !away && p) continue;
    rib.append(h('div', { class: 'yr-row' }, h('span', { class: 'y' }, y ? String(y) : '—'), h('span', { class: 'node' }),
      h('span', { class: 'what' }, h('span', { class: 'cs' }, names.length ? names.slice(0, 6).join(', ') + (names.length > 6 ? ` и ещё ${names.length - 6}` : '') : 'города не отмечены'),
        away ? h('span', { class: 'ci' }, away) : null)));
  }
  const n = countryTrips(c).length;   // v230: число поездок — как в «Итогах» (countryTrips), строки ленты — по годам
  wrap.append(h('div', { class: 'path-h' }, h('h3', null, p ? 'Жизнь и поездки' : tr ? (ys.length > 1 ? `${ys.length} ${plural(ys.length, 'пересадка', 'пересадки', 'пересадок')}` : 'Пересадка') : n > 1 ? `${n} ${plural(n, 'поездка', 'поездки', 'поездок')}` : 'Поездка'), h('span', null, 'дуга — из нынешнего дома')), rib);
  return wrap;
}
// v181 (Роман, «Где я жил» — вариант 1): экран переездов открывается из «Года за годом» (строки в Настройках больше нет);
// это тот же экран, в шторке «Пути»: «‹» и жест от левого края возвращают в «Путь» на прежнее место ленты
function openPathHomes() {
  haptic();
  if (pathPlaying) { pathRun++; pathPlaying = false; freezePathRoutes(); pathSheetPlay(false); }
  ui.pathScroll = $('#sheet-body').scrollTop; ui.pathSnap = sheet.snap;
  ui.pathHomes = true; renderSheet(); $('#sheet-body').scrollTop = 0;
  if (sheet.snap !== 'full') snapTo('full');
}
function closePathHomes() {
  haptic();
  ui.pathHomes = false; renderSheet(); $('#sheet-body').scrollTop = ui.pathScroll || 0;
  if (ui.pathSnap && ui.pathSnap !== sheet.snap) snapTo(ui.pathSnap);
}
function stopPath() { pathRun++; pathPlaying = false; pathSheetPlay(false); pathState = null; syncGlobe(); renderStats(); }
// v190 (Роман): ▶ — шторка пружиной опускается до шапки плеера (⏮ ▶ и год над меню), чтобы глобус был виден целиком;
// пауза, конец, протяжка, выбор страны, смена вкладки — возвращается туда, где была. «Уменьшение движения» — сразу, без анимации
// v193 (Роман): при ▶ шторка с «Годом за годом» прячется, а шапка-плеер парит внизу над меню с отступом (#pfloat); глобус —
// весь. Три вида за localStorage 'float': a — тёмное стекло с сильным размытием, b — почти прозрачный (без плашки),
// c — узкая капсула во всю ширину (год · шкала · ⏮ ▶). На паузе и в конце шапка возвращается в шторку
let playPrevSnap = null, pfl = null;
// v194 (Роман): выбран вид B — без плашки, поверх глобуса
const floatKind = () => 'b';
try { localStorage.removeItem('float'); } catch {}
function pathFloat(on) {
  let box = $('#pfloat');
  if (on) {
    if (!pfl || !pfl.blk.isConnected) return false;
    if (!box) { box = h('div', { id: 'pfloat' }); document.body.append(box); }
    box.className = 'f-' + floatKind();
    box.replaceChildren(pfl.head);
    document.body.classList.add('pfloat');
    void box.offsetWidth; box.classList.add('show');
    return true;
  }
  document.body.classList.remove('pfloat');
  if (!box) return false;
  box.classList.remove('show');
  if (pfl && pfl.head.parentNode === box) pfl.blk.prepend(pfl.head);
  box.replaceChildren();
  return true;
}
function pathSheetPlay(on) {
  if (on) {
    if (sheet.snap === 'peek' || sheet.dragging) return;
    if (sheet.snap !== 'play') playPrevSnap = sheet.snap;
    pathFloat(true);
    fitFull(); if (sheet.snaps.play && sheet.snaps.play < sheet.y - 4) snapTo('play', true, 0, true);
    return;
  }
  const fl = document.body.classList.contains('pfloat');
  pathFloat(false);
  if (sheet.snap !== 'play') { if (fl) pathRedraw?.(); return; }
  const to = playPrevSnap && playPrevSnap !== 'peek' && playPrevSnap !== 'play' ? playPrevSnap : 'mid'; playPrevSnap = null;
  snapTo(to, true, 0, true);
  pathRedraw?.();
}
// v58: закрыть страну («×», удаление) — как повторное касание: камера к общему виду, шапка и «+» возвращаются.
// В «Планах» select(null) сам ведёт камеру к дому и маршрутам
function closeCountry() {
  const back = ui.tab === 'years' && ui.pathBack;
  select(null, null, {keepCamera:true});
  if (!back && sheet.snap !== 'peek') snapTo('peek'); else tweenLayout(380);   // v262: страна закрыта — шторка уходит, шар возвращается к обзору (v266: раскладка — плавно)
  if (back && pathState && pathState.sel) flyToCountry(pathState.sel);
  else flyOverview();   // v99: в «Планах» тоже — к общему виду того же размера
}
function select(id, city = null, opts = {}) {
  if (PC.open) closePlaceCard();   // pG: карточка места уступает странице
  if (id) ui.pathHomes = false;
  // v211: страну открыли из сводки страны в «Пути» — «‹ Путь» возвращает к этой сводке, а не ко всему пути
  if (pathState && id) { ui.pathBack = ui.tab === 'years' ? pathState.sel || null : null; stopPath(); }
  const changed = ui.selected !== id, fresh = !ui.selected && !!id;
  if (!id && changed) curvBack();   // Б3-2: страна закрыта — карта сворачивается в шар, гашение уходит
  // v54: в «Планах» закрыли страну — глобус возвращается к дому и маршрутам (раньше оставался на стране)
  if (changed && id) haptic();
  if (id && (ui.tab === 'profile' || ui.tab === 'add')) { ui.tab = 'countries'; ui.profPage = null; }   // v74: в Профиле глобуса нет — страна открывается в «Странах»
  ui.selected = id; ui.focusCity = city; ui.cityView = city || null;
  ui.query = '';
  if (store.ghost && store.ghost.id !== id) { const g = store.ghost; setTimeout(() => { if (store.ghost === g && ui.selected !== g.id) store.ghost = null; }, 1600); }   // v260: после обратного полёта
  // v79: закрыли страну во вкладке «Путь» — путь возвращается (раньше маршруты пропадали до смены вкладки)
  if (!id && ui.tab === 'years' && !pathState && store.countries.length) { const b = ui.pathBack && store.country(ui.pathBack) ? ui.pathBack : null; pathState = { year: nowYear(), focus: null, all: true, sel: b }; }
  if (!id) ui.pathBack = null;
  // v251 (Роман: «тап по стране просто открывает страну, а хочу плавное вращение к ней»): по тапу на шаре — сначала шар
  // поворачивается к стране крупно и по центру (PRE_SPIN), и только потом летит в карту страницы (pgFlyIn); из списка — как раньше
  const spin = !!(fresh && !city && !ui.pathBack);   // v253 (Роман: «при выборе страны шар сначала плавно поворачивается — не сделано»): для любого первого выбора страны — с шара и из списка, и при «уменьшении движения»
  PG.moT = 0;
  syncGlobe();
  renderSheet();
  // v262 (Роман: «тап по стране: шар плавно поворачивается к стране, потом страна плавно поднимается наверх и появляется шторка —
  // так для всех, своих и не своих»): страна живёт в шторке (как до v209), а не на странице поверх шара. По тапу на шаре — сначала
  // поворот к стране крупно и по центру (PRE_SPIN), затем шторка поднимается до середины, а шар вместе с ней уезжает в просвет
  // над ней (openCountrySheet). Из списка (шторка уже поднята) — сразу перелёт к стране в просвет. Город — страница поверх (как было)
  if (id && city) { const x = store.city(id, city); if (x) flyToCity(x, fresh ? PG_FLY : undefined, fresh ? eFly : undefined); }
  else if (id && spin) {
    flyToCountry(id, PRE_SPIN, eFly);
    setTimeout(() => { if (ui.selected === id && !ui.cityView) openCountrySheet(id); }, PRE_SPIN - 40);
  } else if (id && changed) openCountrySheet(id);
  else if (!id && changed && !opts.keepCamera) flyOverview();
}
// v262: шторка со страной — до середины экрана; шар едет в просвет над ней (globeLayout по каждому кадру шторки), страна —
// в центр шара тем масштабом, что впишет её в просвет (flyToBand). Шторка уже поднята — только перелёт
function openCountrySheet(id) {
  const dur = 380;
  if (sheet.snap === 'peek') snapTo('mid'); else tweenLayout(dur);   // v266: раскладка «страна открыта» (просвет без шапки) — плавно
  const wasFlat = globe.curv < 1;
  globe.focus = id;   // Б3-3: гашение соседей — вокруг этой страны (сила — globe.dim)
  if (!flyToBand(id, dur)) return;
  // v28x: на карте разворота нет — дуги гаснут, соседи гаснут (Б3-3) вместе с подлётом
  if (globe.mapMode) { CURV.tok = (CURV.tok || 0) + 1; tweenTo('arc', 0, 200); tweenTo('dim', 1, rm() ? 200 : 400, rm() ? 0 : 200); return; }
  // Б3-2 (v273, Роман 17.12: «страна уезжает плавно в просвет, и из страны глобуса красиво и плавно разворачивается в страну карты»):
  // разворот шар → карта стартует через 200 мс после начала подъёма (решение оркестратора: внахлёст), 520 мс кривой .22,.9,.3,1,
  // одновременно log k сферы → k плоскости; гашение соседей 0 → 1 за 400 мс (Б3-3); дуги гаснут за 200 мс до разворота.
  // Антарктида — без разворота; тап по соседу уже на карте — остаёмся на карте и переезжаем к нему
  if (id === '010' || wasFlat) { if (wasFlat && CURV.c) CURV.c.k1 = null; return; }
  const b = band; CURV.tok = (CURV.tok || 0) + 1; const tok = CURV.tok;
  tweenTo('arc', 0, 200);
  if (rm()) { setTimeout(() => { if (CURV.tok !== tok || ui.selected !== id) return; globe.curv = 0; if (!anim) globe.k = b.k; else anim.k[1] = b.k; globe.dirty = true; tweenTo('dim', 1, 200); }, dur); return; }
  setTimeout(() => { if (CURV.tok !== tok || ui.selected !== id) return; tweenTo('c', 0, 520, { kb: b.kS, k1: b.k }); tweenTo('dim', 1, 400); }, 200);
}
// Б3-2: назад (‹, смахивание шторки, тап по океану, вкладка — всё через select(null)): карта сворачивается в шар за 420 мс вместе с уходом
// шторки и flyOverview, гашение 1 → 0 за 240 мс, дуги возвращаются
function curvBack() {
  CURV.tok = (CURV.tok || 0) + 1; band = null;
  if (!(globe.curv < 1 || CURV.c || CURV.dim || (globe.arcA != null && globe.arcA < 1))) return;
  if (rm()) { CURV.c = null; globe.curv = 1; globe.dirty = true; tweenTo('dim', 0, 200); tweenTo('arc', 1, 200); return; }
  tweenTo('c', 1, 420); tweenTo('dim', 0, 240); tweenTo('arc', 1, 220, 200);
  // W-166: дуги должны закончить возврат в том же кадре, что и сфера (не на 60 мс позже).
  // Общая точка времени исключает расхождение даже при задержке кадра.
  if (CURV.c && CURV.arc) CURV.arc.t0 = CURV.c.t0 + 200;
}
// Б3-2: твины разворота — по образцу layTween, шаг в loop после камеры: c — globe.curv (c(t) = √(1 − e) туда, √e обратно — заметная часть
// разворота у шара проходит ровно; вместе с c, если задано k1, масштаб идёт log k сферы (kb) → k плоскости (k1) поверх полёта),
// dim — globe.dim (гашение соседей, uDim), arc — globe.arcA (дуги). Жест (anim = null) отвязывает k от разворота (k1 = null)
const CURV = { c: null, dim: null, arc: null, tok: 0 };
function tweenTo(what, to, dur, extra = 0) {
  const from = what === 'c' ? globe.curv : what === 'dim' ? (globe.dim || 0) : (globe.arcA == null ? 1 : globe.arcA);
  const o = typeof extra === 'object' ? extra : {}, delay = typeof extra === 'number' ? extra : 0;
  if (from === to && !o.k1) { CURV[what] = null; return; }
  CURV[what] = { t0: performance.now() + delay, dur, from, to, kb: o.kb, k1: o.k1 || null };
  globe.dirty = true;
}
function curvStep(t) {
  const T = CURV.c;
  if (T) {
    const p = Math.max(0, Math.min(1, (t - T.t0) / T.dur)), e = eUI(p);
    globe.curv = T.to < T.from ? Math.sqrt(1 - e) * (T.from - T.to) + T.to : T.from + (T.to - T.from) * Math.sqrt(e);
    if (T.k1) { const base = anim ? globe.k : T.kb; globe.k = Math.exp(Math.log(base) + (Math.log(T.k1) - Math.log(T.kb)) * e); }
    if (p >= 1) { globe.curv = T.to; if (T.k1 && !anim) globe.k = T.k1; CURV.c = null; }
    globe.dirty = true;
  }
  for (const w of ['dim', 'arc']) {
    const D = CURV[w]; if (!D) continue;
    const p = Math.max(0, Math.min(1, (t - D.t0) / D.dur)), e = eUI(p), v = D.from + (D.to - D.from) * e;
    if (w === 'dim') globe.dim = v; else globe.arcA = v;
    if (p >= 1) { CURV[w] = null; if (w === 'dim' && D.to === 0) globe.focus = null; }
    globe.dirty = true;
  }
}
const curvBusy = () => !!(CURV.c || CURV.dim || CURV.arc);
// Б3-1 (v273, Роман 17.12: «все страны помещаются вверх неравномерно — кто-то больше, кто-то меньше»): единое правило размера —
// рамка главной части страны (globe.fitBox) занимает 82 % ширины просвета или 80 % его высоты (что раньше), центр рамки — в центре
// просвета. Раньше в просвет вписывалась сфера fit.rad: у вытянутых и «хвостатых» стран рамка выходила на 55–75 % (замер роли 6:
// /tmp/team/design/measure.json). Итерации: k0 из zoomForRadius → рамка → масштаб → центр рамки через azInvert → камера, трижды.
// Потолок — maxKAt; страна мельче 16 px на экране получает кольцо-ореол (MK.halo). curv — кривизна, под которую считаем (Б3-2)
const BAND_FILL = [0.82, 0.80];
let band = null;   // { id, lon, lat, k, box } — последняя раскладка «страна в просвете» (щипок: k < 0,6·band.k → закрыть)
function bandFit(rings, pts, fit, l, curv = 1) {
  const W = innerWidth, av = l.avail;
  let lon = fit.lon, lat = fit.lat, k = zoomForRadius(Math.max(fit.rad, 0.01), l.baseR, Math.min(W, av) * 0.46), box = null;
  // на шаре рамка широкой северной страны (Канада, Россия) заметно зависит от центра — шагов до 8, пока масштаб и центр не устоятся (<0,5 %, <0,5 px)
  for (let it = 0; it < 8; it++) {
    const S = l.baseR * k, b = globe.fitBox(rings, pts, lon, lat, S, curv); if (!b) break;
    const f = Math.min(BAND_FILL[0] * W / Math.max(1, b.x1 - b.x0), BAND_FILL[1] * av / Math.max(1, b.y1 - b.y0));
    const k1 = Math.max(1, Math.min(k * f, maxKAt(lon, lat), 150)), g = k1 / k, mx = (b.x0 + b.x1) / 2 * g, my = (b.y0 + b.y1) / 2 * g;
    box = { x0: b.x0 * g - mx, y0: b.y0 * g - my, x1: b.x1 * g - mx, y1: b.y1 * g - my, n: b.n }; k = k1;
    const ll = azInvert(lon, lat, l.baseR * k, curv, mx, my);
    if (ll) { lon = ll[0]; lat = ll[1]; }
    if (Math.abs(g - 1) < 0.005 && Math.hypot(mx, my) < 0.5) break;
  }
  return { lon, lat, k, box };
}
function flyToBand(id, dur) {
  const c = store.country(id) || store.byId.get(id);
  const rings = countryRings(id), pts = c && c.cities ? c.cities : [];
  const fit = globe.fitFor(rings, pts); if (!fit) return false;
  const l = globeLayout(sheet.snaps[sheet.snap === 'peek' ? 'mid' : sheet.snap]);
  if (globe.mapMode) {
    // v28x (Роман 18.12: «Слои — Глобус или Карта»): на карте — без разворота: подлёт, рамка главной части страны в единицах карты
    // (globe.mapBox) — 82 % ширины или 80 % высоты просвета (v274), центр рамки — центр просвета; у края карты центр уступает
    // правилу «в рамках экрана» (clampMap)
    const b = globe.mapBox(rings, pts); if (!b) return false;
    const W = innerWidth, av = l.avail, D = Math.PI / 180;
    const lon = norm180((b.x0 + b.x1) / 2 / D + MAP.L0), lat = mapLat((b.y0 + b.y1) / 2) / D;
    const kMin = W / (2 * Math.PI * l.baseR);
    const k = Math.max(kMin, Math.min(Math.min(BAND_FILL[0] * W / Math.max(1e-6, b.x1 - b.x0), BAND_FILL[1] * av / Math.max(1e-6, b.y1 - b.y0)) / l.baseR, maxKAt(lon, lat), 150));
    band = { id, lon, lat, k, kS: k, box: null, map: true };
    flyTo(lon, lat, k, dur, eFly);
    const px = Math.max(b.x1 - b.x0, b.y1 - b.y0) * l.baseR * k;
    if (px < 16 && c && c.iso2 !== 'AQ') { const cd = countryDot(c); const ac = getComputedStyle(document.documentElement).getPropertyValue('--accent-ink').trim(); if (cd) MK.halo = { v: toVec(cd.lon, cd.lat), c: /^#[0-9a-f]{6}$/i.test(ac) ? ac : '#AB83FF', band: 1 }; }
    return true;
  }
  // Б3-2: цель — плоская карта (curv 0); на шаре летим к её центру тем k, что даёт ту же рамку на сфере (kS), разворот ведёт kS → k.
  // Антарктида остаётся шаром — рамка по сфере; уже на карте (тап по соседу) — сразу к плоской рамке
  const onBall = globe.curv >= 1, ant = id === '010';
  const t = ant ? bandFit(rings, pts, fit, l, 1) : bandFit(rings, pts, fit, l, 0), tS = ant || !onBall ? t : bandFit(rings, pts, fit, l, 1);
  band = { id, lon: t.lon, lat: t.lat, k: t.k, kS: tS.k, box: t.box };
  flyTo(t.lon, t.lat, tS.k, dur, eFly); if (anim) anim.lat[1] = Math.max(-88, Math.min(88, t.lat));
  if (t.box && c && Math.max(t.box.x1 - t.box.x0, t.box.y1 - t.box.y0) < 16 && c.iso2 !== 'AQ') { const cd = countryDot(c); const ac = getComputedStyle(document.documentElement).getPropertyValue('--accent-ink').trim(); if (cd) MK.halo = { v: toVec(cd.lon, cd.lat), c: /^#[0-9a-f]{6}$/i.test(ac) ? ac : '#AB83FF', band: 1 }; }
  return true;
}

// ————————————————————————————————— шторка
const sheet = { snap: 'peek', y: 0, snaps: {}, animating: false };
function safe(name) {
  const p = h('div', { style: `position:fixed;height:env(safe-area-inset-${name},0px)` });
  document.body.append(p); const v = p.getBoundingClientRect().height; p.remove(); return v;
}
function setupSheet() {
  sheet.sat = safe('top'); sheet.sab = safe('bottom');
  const el = $('#sheet'), body = $('#sheet-body');
  let drag = null;
  // v190 (Роман: «блок „Пути“ ездит из стороны в сторону»): бегунок шкалы в конце (translateX 100 %) давал шторке ширину прокрутки
  // ~680 px, и шторка листалась вбок (жестом, «назад» от края, прокруткой ленты) — весь блок уезжал влево. Теперь шторка вбок не листается
  // (overflow-x: hidden, шкала обрезает бегунок), а если что-то всё же сдвинуло её вбок — сразу на место
  body.addEventListener('scroll', () => { if (body.scrollLeft) body.scrollLeft = 0; }, { passive: true });
  // v204 (Роман): у карточки страны и экрана города жест вниз — «назад» (город → страна → откуда открыли). Вниз шторка едет,
  // только если список прокручен в самый верх или палец начал на шапке («‹», название) или ручке — иначе это прокрутка
  const onStart = (y, fromBody, target) => {
    sheet.animating = false;   // v158: схватили на лету — шторка у пальца, доводка не спорит с ним
    const head = !fromBody || !!(target && target.closest && target.closest('.ch, .city-head'));
    drag = { y0: y, v0: sheet.y, snap0: sheet.snap, fromBody, head, active: !fromBody, t: performance.now(), last: y, vel: 0 };
    sheet.dragging = true;
  };
  const onMove = (y, ev) => {
    if (!drag) return;
    const dy = y - drag.y0;
    if (drag.fromBody && !drag.active) {
      const atFull = sheet.snap === 'full';
      if (atFull && (body.scrollTop > 0 || dy < 0)) { drag = null; sheet.dragging = false; return; }
      if (dy > 0 && body.scrollTop > 0 && !drag.head) { drag = null; sheet.dragging = false; return; }   // v204: вниз по прокрученному списку — прокрутка
      // v266 (Роман, просмотр п. 2: «шторка страны прыгает в полный экран»): страна открыта — жест вверх по карточке листает её,
      // шторка остаётся на середине, страна видна в просвете (в полный экран — только тапом по ручке)
      if (dy < 0 && sheet.snap === 'mid' && ui.selected && !ui.cityView && !drag.head) { drag = null; sheet.dragging = false; return; }
      if (Math.abs(dy) < 6) return;
      drag.active = true; drag.y0 = y; drag.v0 = sheet.y;
    }
    ev.preventDefault();
    const now = performance.now();
    // v59: скорость сглаженная (один замер шумит), px/мс, вниз — плюс
    const vi = (y - drag.last) / Math.max(1, now - drag.t); drag.vel = drag.vel ? drag.vel * 0.4 + vi * 0.6 : vi; drag.last = y; drag.t = now;
    setSheetY(Math.max(sheet.snaps.peek - 40, Math.min(sheet.snaps.full + 20, drag.v0 - (y - drag.y0))));
  };
  const onEnd = () => {
    if (!drag) return;
    if (drag.active) {
      const v = sheet.y - drag.vel * 220;
      const order = ['peek', 'mid', 'full'];
      let best = 'peek', bd = Infinity;
      for (const s of order) { const d = Math.abs(sheet.snaps[s] - v); if (d < bd) { bd = d; best = s; } }
      const wasOpen = sheet.snap !== 'peek';
      // палец остановился перед отпусканием (>90 мс без движения) — это не смахивание
      const vEnd = performance.now() - drag.t > 90 ? 0 : drag.vel;
      snapTo(best, true, -vEnd);   // v158: доводка пружиной со скоростью пальца (вниз у пальца — плюс, у шторки — минус)
      if (best === 'peek' && wasOpen && ui.selected && !ui.cityView) { closeCountry(); }   // v262: шторку со страной стянули вниз — назад к обзору
      else if (best === 'peek' && wasOpen) startSpin(vEnd);
    }
    drag = null; sheet.dragging = false;
  };
  const grab = $('#grab');
  grab.setAttribute('tabindex', '0');
  grab.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); grab.click(); } });
  // v273 (Роман: «зум заблокирован»): два касания — это щипок шара (setupGestures), а не жест шторки: начатый жест отменяется
  const two = (e) => { if (e.touches.length < 2) return false; drag = null; sheet.dragging = false; return true; };
  grab.addEventListener('touchstart', e => { if (!two(e)) onStart(e.touches[0].clientY, false); }, { passive: true });
  body.addEventListener('touchstart', e => { if (!two(e)) onStart(e.touches[0].clientY, true, e.target); }, { passive: true });
  el.addEventListener('touchmove', e => { if (!two(e)) onMove(e.touches[0].clientY, e); }, { passive: false });
  el.addEventListener('touchend', onEnd); el.addEventListener('touchcancel', onEnd);
  // мышь (компьютер): тянем за ручку
  grab.addEventListener('mousedown', e => { onStart(e.clientY, false); const mm = ev => onMove(ev.clientY, ev); const mu = () => { onEnd(); removeEventListener('mousemove', mm); removeEventListener('mouseup', mu); }; addEventListener('mousemove', mm); addEventListener('mouseup', mu); });
  // «полностью» совпадает с серединой (мало содержимого в «Планах»/«Пути») — из середины сразу вниз
  // v74: свёрнутая шторка (видны ручка и заголовок вкладки) — касание раскрывает её до середины
  el.addEventListener('click', (e) => { if (sheet.snap === 'peek' && !sheet.animating && !e.target.closest('#grab')) snapTo('mid'); });   // v262: клик «‹ Страны» внутри шторки только что опустил её — не поднимать обратно
  grab.addEventListener('click', () => { if (!drag) { fitFull(); snapTo(sheet.snap === 'peek' || sheet.snap === 'play' ? 'mid' : sheet.snap === 'mid' && sheet.snaps.full > sheet.snaps.mid + 4 ? 'full' : 'peek'); } });
}
// v153: iOS запоминает цвет строки с часами и сам не обновляет — снимаем полосу на кадр, и он перечитывает её цвет
function refreshEdge() {
  const e = document.getElementById('edge'); if (!e) return;
  e.classList.add('off'); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.remove('off')));
}
// окна (#modals) закрываются — строка часов снова берёт цвет экрана под ними
{ const m = document.getElementById('modals');
  if (m) new MutationObserver(() => { document.body.classList.toggle('edge-dim', !!m.querySelector('.modal:not(.look)')); refreshEdge(); }).observe(m, { childList: true }); }
function satPx() { const d = h('div'); d.style.position = 'fixed'; d.style.paddingTop = 'env(safe-area-inset-top)'; d.style.visibility = 'hidden'; document.body.append(d); const v = parseFloat(getComputedStyle(d).paddingTop) || 0; d.remove(); return v; }
// В приложении с экрана «Домой» iOS занижает innerHeight на высоту статус-бара — берём реальную высоту экрана.
function appH() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const scr = innerWidth < innerHeight ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  // v150: только когда страница идёт под часами (старые установки с 'black-translucent': отступ сверху > 0). С 'default' страница
  // начинается под часами и innerHeight верный — высота экрана здесь вывела бы меню за низ
  if (!standalone || !(appH.sat ??= satPx())) return innerHeight;
  return Math.max(innerHeight, scr);
}
// v75: свайп вверх по капсуле вкладок открывает спрятанную шторку
(() => { const t = document.getElementById('tiles'); if (!t) return; let y0 = null;
  t.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, { passive: true });
  t.addEventListener('touchend', (e) => { if (y0 == null) return; const dy = y0 - e.changedTouches[0].clientY; y0 = null;
    if (dy > 30 && sheet.snap === 'peek' && ui.tab !== 'profile') snapTo('mid'); }, { passive: true }); })();
function layout() {
  const H = appH();
  document.documentElement.style.setProperty('--app-h', H + 'px');
  sheet.fullMax = H - sheet.sat - 66;
  // v343 (Роман 19.12: «нажимаешь вкладку — шторка частично наезжает на глобус; шторку немного ниже»): середина шторки 50 → 47 % экрана
  sheet.midBase = Math.round(H * 0.47);
  // v74: вкладки — капсула внизу экрана (#tiles), шторка над ней; свёрнутая шторка показывает ручку и заголовок вкладки
  sheet.barZone = menuSpace();
  // v75: свёрнутая шторка спрятана целиком — видна только капсула вкладок; касание вкладки или свайп вверх по капсуле её открывают
  sheet.snaps = { peek: 0, mid: Math.max(sheet.midBase, sheet.barZone + 200), full: sheet.fullMax };
  sheet.midBase = sheet.snaps.mid;
  $('#sheet').style.height = sheet.fullMax + 'px';
  fitFull();
  // v131: открыта шторка «Вид глобуса» / «Оформление» — её высота от нового размера экрана (поворот, клавиатура)
  if (lookUI.root && lookUI.panel) { const hh = lookHeight(lookUI.kind, lookUI.panel); lookUI.panel.style.height = hh + 'px'; lookUI.hAnim = null; lookUI.h = hh; layTween = null; }
  setSheetY(aim ? 0 : sheet.snaps[sheet.snap] ?? sheet.snaps.peek);   // прицел «Точки на карте»: шторка спрятана
}
function globeLayout(v) {
  const H = appH(), W = innerWidth;
  const top = ($('#topbar')?.offsetHeight || sheet.sat + 110) - 12;
  // v131: открыта шторка «Вид глобуса» / «Оформление» — глобус вписан в просвет над ней (шапка спрятана — от верхней безопасной зоны)
  if (lookUI.h) { const t2 = sheet.sat + 10, av = Math.max(120, H - lookUI.h - t2); return { cx: W / 2, cy: t2 + av / 2, baseR: Math.min(W * 0.46, av * 0.45), avail: av }; }
  const sheetTop = H - Math.max(sheet.barZone || 0, Math.min(v, sheet.snaps.mid));
  // v266 (Роман, просмотр п. 2: «наверху много пустого места, страна мелкая»): страна открыта в шторке — шапки нет, просвет
  // от верхней безопасной зоны до шторки, шар по его центру и крупнее
  if (ui.selected && !ui.cityView && !introLayout) { const t2 = sheet.sat + 8, av = Math.max(120, sheetTop - t2); return { cx: W / 2, cy: t2 + av * 0.5, baseR: Math.min(W * 0.52, av * 0.47), avail: av }; }
  const avail = Math.max(120, sheetTop - top);
  // v201 (Роман): шар чуть выше — центр на 5 % места выше середины между шапкой и шторкой
  // pF (ревью): «Паспорт» — шар выше на ~35 pt (≈ 70 px @2) и на 6 % крупнее: меньше пустоты под шапкой
  // r4/art: эксперимент А — «шар-горизонт»: шар шире экрана (выходит за края на ~7 %), центр ниже — пустота под шаром уходит
  // pI (ревьюер): целый диск 0,88 W (≈346 pt), центр на 0,50 высоты экрана — атмосфера видна по всему кругу
  // v343: шар (с ореолом) не заходит под шторку — между низом шара и шторкой не меньше 24 px
  // 1.4 · Orbit B. Use one landing pose throughout the reveal and at rest.
  if (!store.all.length && !ui.selected && passMode() && ARTX.lay && !globe.mapMode) {
    const R = Math.max(36, Math.min(W * .459, (avail - (H < 705 ? 34 : 52)) / 2));
    return { cx: W/2, cy: top + R + (avail - 2*R) * .49, baseR: R, avail };
  }
  if (passMode() && ARTX.lay) { const R0 = Math.min(W * 0.44, avail * 0.45, (avail - 34 - 24) / 2); return { cx: W / 2, cy: Math.max(top + R0 + 34, Math.min(H * 0.5, top + avail - R0 - 30)), baseR: R0, avail }; }
  if (passMode()) return { cx: W / 2, cy: top + avail * 0.39, baseR: Math.min(W * 0.49, avail * 0.44), avail };
  return { cx: W / 2, cy: top + avail * 0.45, baseR: Math.min(W * 0.46, avail * 0.44), avail };
}
let introLayout = null;     // на заставке глобус большой и низко, как горизонт
// v259: переезд шара между раскладками — одной кривой с шторкой (--ease: cubic-bezier(.22,.9,.3,1)); from — где шар сейчас,
// цель считается каждый кадр заново (globeLayout), так что конец пути всегда совпадает с конечной раскладкой — без допрыга
function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t, sy = (t) => ((ay * t + by) * t + cy) * t, dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => { let t = x; for (let i = 0; i < 8; i++) { const e = sx(t) - x; if (Math.abs(e) < 1e-5) break; const d = dx(t); if (Math.abs(d) < 1e-6) break; t -= e / d; } return sy(Math.max(0, Math.min(1, t))); };
}
const eUI = cubicBezier(.22, .9, .3, 1);
let layTween = null;        // { t0, dur, from: { cx, cy, baseR } }
function tweenLayout(dur = 420) {
  if (!globe || introLayout) return;
  layTween = { t0: performance.now(), dur, from: { cx: globe.cx, cy: globe.cy, baseR: globe.baseR } };
  const step = () => { if (!layTween) return; applyGlobeLayout(); globe.dirty = true; if (layTween) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function applyGlobeLayout() {
  let l = introLayout || globeLayout(sheet.y);
  if (layTween && !introLayout) {
    const p = Math.min(1, (performance.now() - layTween.t0) / layTween.dur), f = layTween.from;
    if (p >= 1) layTween = null;
    else { const e = eUI(p); l = { cx: f.cx + (l.cx - f.cx) * e, cy: f.cy + (l.cy - f.cy) * e, baseR: f.baseR + (l.baseR - f.baseR) * e, avail: l.avail }; }
  }
  globe.resize(innerWidth, appH(), gOff && !introLayout ? gOff.cx : l.cx, gOff && !introLayout ? gOff.cy : l.cy, l.baseR);   // v219: шар под страницей страны — в кадре её карты
  // v28x: карта держится «в рамках» просвета от верха экрана до шторки (или шторки «Вида»)
  globe.mapBand = [0, introLayout ? (globe.mapMode && introLayout.mapB > 0 ? introLayout.mapB : appH()) : lookUI.h ? appH() - lookUI.h : appH() - Math.max(sheet.barZone || 0, Math.min(sheet.y, sheet.snaps.mid || sheet.y))];
  if (earth) earth.resize(innerWidth, appH(), Math.min(2, globe.dpr));
}
function syncCcMid() {
  const ccMid = !!ui.selected && !ui.cityView && sheet.snap !== 'peek' && !introRunning;
  if (ccMid !== sheet._ccMid) { sheet._ccMid = ccMid; document.body.classList.toggle('cc-mid', ccMid); }
  if (ccMid) $('#sheet-body').style.setProperty('--sheet-off', Math.max(0, appH() - sheet.y) + 'px');
}
function setSheetY(y) {
  if (introRunning) y = 0;                            // на заставке шторки нет, даже если iOS пришлёт resize
  sheet.y = y;
  $('#sheet').style.transform = `translateY(${appH() - y}px)`;
  // v266: на середине нижняя часть шторки за экраном — карточка страны получает отступ снизу на эту высоту и листается, не поднимая шторку
  syncCcMid();
  placeMapCtl();
  applyGlobeLayout();
}
// v223: поднятая шторка — до одного верха на всех вкладках (до v223 «Планы» и «Путь» — не выше содержимого)
// Measure layout, never the animated position of the navigation bar.
function menuSpace(){
 const bar=$('#tiles'), cs=getComputedStyle(bar);
 return Math.ceil((bar.offsetHeight||62)+(parseFloat(cs.bottom)||0));
}
function fitFull() {
  if (!sheet.fullMax) return;
  let f = sheet.fullMax;
  const body = $('#sheet-body');
  // v52: середина шторки одна для всех вкладок (раньше «Путь» поднимался выше под график)
  let mid = sheet.midBase || sheet.snaps.mid;
  // v337 (Роман 19.12: «в чистом приложении во всех шторках просто огромное количество места»): пустой экран вкладки (.empty — «Где вы
  // уже были?», «Куда хотите поехать?», «Здесь появится ваш путь») — середина шторки по высоте содержимого (+ меню вкладок и 24 px),
  // не выше обычной половины экрана; глобус получает освободившееся место
  // W-198 (Роман 20.12: «разная высота у пустого приложения у всех шторок - нельзя так»): середина одна на всех вкладках. Раньше каждая
  // вкладка садилась по своему пустому экрану («Где вы уже были?» выше «Куда хотите поехать?») — на 390×844 верх 487 / 498 / 521.
  // Теперь только в чистом приложении (store.all пуст — пусты все три вкладки) и по самому высокому из трёх пустых экранов.
  // W-198, второй заход (Роман: «можно кажется еще будет немного понизить высоту шторки»): без «Есть копия?» у «Стран» и с текстом
  // «Пути» в 3 строки самый высокий пустой экран ниже — на 390×844 верх 487 → 521 (до меню над кнопкой те же 24 px)
  const emp = !ui.selected && !store.all.length && body && body.querySelector('#summary-main > .empty');
  if (emp && emp.offsetHeight) {
    // pad — поля настоящего пустого экрана (первый в вкладке; на низких экранах без полей — css W-198), у примерки свои — заменяются
    const pads = (x) => { const c = getComputedStyle(x); return (parseFloat(c.paddingTop) || 0) + (parseFloat(c.paddingBottom) || 0); };
    const base = emp.getBoundingClientRect(), pad = pads(emp);
    let tall = base.height;
    // пустые экраны других вкладок — той же ширины рядом с настоящим (до отрисовки кадра убираются, на экране их нет)
    const tab0 = ui.tab;
    for (const t of ['countries', 'years', 'add', 'plans']) {
      if (t === tab0) continue;
      ui.tab = t; const e = summaryView().querySelector('.empty'); ui.tab = tab0;
      if (!e) continue;
      e.style.visibility = 'hidden'; emp.after(e);
      tall = Math.max(tall, e.getBoundingClientRect().height - pads(e) + pad);
      e.remove();
    }
    sheet.barZone=menuSpace();
    // Orbit B · align the highest empty state with the actual menu, including safe area.
    const gap = appH() <= 700 ? 24 : 28;
    const inset = parseFloat(getComputedStyle($('#sheet')).getPropertyValue('--empty-heading'));
    const need = Math.ceil(inset + tall + sheet.barZone + gap);
    if (need > 120) mid = Math.min(sheet.fullMax,need);
  }
  sheet.snaps.mid = mid;
  // v223 (Роман: «вкладки в одном положении начинаются?»): поднятая шторка — до одного верха на всех вкладках; раньше «Планы» и «Путь»
  // с короткой страницей поднимались только до конца содержимого и начинались ниже «Стран»
  sheet.snaps.full = emp && mid <= appH() * .58 ? mid : f;
  // v190: «Путь» во время ▶ — видна только шапка плеера (ручка + ⏮ ▶, год, шкала) над меню вкладок
  const ph = !ui.selected && ui.tab === 'years' && body && body.querySelector('.p5-head');
  // v193: шапка парит над меню (#pfloat) — шторка (скрытая) опускается до верха плеера: глобус считается по свободному месту над ним
  const fb = document.body.classList.contains('pfloat') && $('#pfloat');
  sheet.snaps.play = fb ? Math.min(sheet.snaps.mid, Math.ceil((sheet.barZone || 82) + fb.offsetHeight + 12))
    : ph ? Math.min(sheet.snaps.mid, Math.ceil((sheet.barZone || 82) + ($('#grab')?.offsetHeight || 0) + ph.offsetHeight + 2)) : sheet.snaps.mid;
}
// v158: пружина доводки после броска — Apple-style { duration: .5, bounce: .2 }: k = (2π/0,5)² ≈ 158, c = 2·0,8·√158 ≈ 20, масса 1
const SHEET_SPR = { k: 158, c: 20 };
function snapTo(name, animate = true, v0 = 0, spring = false) {
  sheet.snap = name;
  fitFull();
  if(name==='full' && sheet.snaps.full===sheet.snaps.mid) sheet.snap='mid';
  const sb = $('#sheet-body'); if (sb) { if (name === 'peek') sb.setAttribute('inert', ''); else sb.removeAttribute('inert'); }
  if (name === 'peek') { const b = $('#sheet-body'); if (b) b.scrollTop = 0; }
  const target = sheet.snaps[name];
  if (!animate || rm()) { sheet.animating = false; setSheetY(target); pathRedraw?.(); return; }
  sheet.animating = v0 || spring ? { spring: true, x: sheet.y, v: v0 * 1000, to: target, t: performance.now() } : { from: sheet.y, to: target, t0: performance.now(), dur: 340 };
}
function stepSheet(t) {
  const a = sheet.animating;
  if (a.spring) {
    for (let s = Math.min(48, t - a.t) / 1000; s > 0; s -= 0.004) { const h = Math.min(0.004, s), acc = -SHEET_SPR.k * (a.x - a.to) - SHEET_SPR.c * a.v; a.v += acc * h; a.x += a.v * h; }
    a.t = t;
    const done = Math.abs(a.x - a.to) < 0.5 && Math.abs(a.v) < 20;
    setSheetY(done ? a.to : Math.max(sheet.snaps.peek - 40, Math.min(sheet.snaps.full + 20, a.x)));
    if (done) { sheet.animating = false; pathRedraw?.(); }
    return;
  }
  const p = Math.min(1, (t - a.t0) / a.dur), e = 1 - Math.pow(1 - p, 3);
  setSheetY(a.from + (a.to - a.from) * e);
  if (p >= 1) { sheet.animating = false; pathRedraw?.(); }   // v109: ползунок «Пути» (v118) — точная ширина после снапа
}

// кнопки камеры — над шторкой справа; верх сжимается, когда шторка высоко, выбрана страна или крупный зум
function placeMapCtl() {
  const mc = $('#mapctl'); if (!mc) return;
  // v87 (просьба Романа): кнопки карты — внизу справа, сразу над капсулой вкладок; шторка открыта — прячутся
  const tb = $('#tiles')?.getBoundingClientRect();
  const top = (tb && tb.height ? tb.top : appH() - (sheet.barZone || 82)) - 10 - mc.offsetHeight;
  mc.style.transform = `translateY(${Math.max(sheet.sat + 120, top)}px)`;
  mc.classList.toggle('hidden', sheet.y > 8);
  safeZones();
}
// безопасные зоны для подписей и миниатюр на карте: шапка со счётчиком сверху, полоса ~60 px справа («+» и кнопки камеры)
function safeZones() {
  const mc = $('#mapctl'), st = $('#stats'), W = innerWidth;
  const hdr = st ? st.offsetTop + st.offsetHeight + 6 : sheet.sat + 60;
  const right = sheet.sat + 64;   // «+» справа вверху
  const mr = mc && !mc.classList.contains('hidden') ? mc.getBoundingClientRect() : null;   // v87: кнопки карты — внизу справа
  // v55: точная рамка шапки «[N] стран / [N] городов…» (+ запас) — под ней не рисуем метки «Хочу»
  if (st) {   // рамка #stats уже строки фактов — берём объединение всех её строк
    let l = Infinity, rr = -Infinity, b = 0;
    for (const el of [st, ...st.children]) { const r = el.getBoundingClientRect(); if (!r.width) continue; l = Math.min(l, r.left); rr = Math.max(rr, r.right); b = Math.max(b, r.bottom); }
    globe.headerBox = b && !lastHideTop ? [l - 8, 0, rr + 8, b + 6] : null;   // шапка скрыта при приближении — метки «Хочу» под ней можно рисовать
  }
  const n = [[0, 0, W, hdr], [W - 60, 0, W, right]];
  if (mr && mr.height) n.push([Math.round(mr.left) - 6, Math.round(mr.top) - 6, W, Math.round(mr.bottom) + 6]);
  const a = globe.avoid;
  if (!a || a.length !== n.length || a.some((b, i) => b.some((v, j) => v !== n[i][j]))) { globe.avoid = n; globe.dirty = true; }
}
let lastCompact = null, lastOverview = null, lastZoomed = null, lastHideTop = null;
function updateChrome() {
  // v52: шапка «[N] стран / [N] городов…» никогда не меняет размер и место (раньше класс compact уменьшал её при поднятой
  // шторке, выбранной стране и приближении — отсюда «прыжки» при смене вкладок). Высокая шторка просто перекрывает её.
  // мягкое затемнение под шапкой — только когда карта приближена (светлая суша под текстом); на общем виде без тени
  const zoomed = globe.k > 1.25;
  if (zoomed !== lastZoomed) { $('#topbar').classList.toggle('zoomed', zoomed); lastZoomed = zoomed; }
  // v56: карта приближена (k заметно больше обзорного) или выбрана страна/город — шапка «[N] стран…», «+» и тень плавно уходят
  // (только прозрачность, без сдвига и масштаба — правило v52); вернулись к обзору — плавно возвращаются
  const hideTop = !aim && (globe.k > 1.6 || !!ui.selected);
  if (hideTop !== lastHideTop) { $('#topbar').classList.toggle('zoom-hide', hideTop); lastHideTop = hideTop; safeZones(); }
  const showOv = !!ui.selected || globe.k > (globe.mapMode ? globe.mapMinK() * 1.2 : 1.2);   // v28x: на карте «весь мир» — масштаб «по ширине»
  if (showOv !== lastOverview) { $('#btn-overview').classList.toggle('off', !showOv); lastOverview = showOv; placeMapCtl(); }
  // pO (V51): быстрые перелёты — видны на «Странах» без выбранной страны при свёрнутой шторке; подпись кнопки — по месту и k
  { const pl = $('#places47');
    if (pl) {
      const hide = true;   // v252 (Роман: «надоела надпись про Эверест и Альпы — удали»): быстрые перелёты pO убраны; те же места доступны поиском
      if (pl.hidden !== hide) pl.hidden = hide;
      const f = window._fields, at = (lon, lat) => Math.abs(norm180(globe.lon0 - lon)) < 4 && Math.abs(globe.lat0 - lat) < 4;
      const inAlps = globe.k >= 10 && at(8.2, 46.2), inEv = globe.k >= 10 && at(86.9, 28), east = globe.k > 10 && Math.abs(globe.lon0) > 165 && globe.lat0 > 55;
      const t1 = !inAlps ? 'Альпы · 14×' : globe.k < 50 ? 'Маттерхорн · 70×' : globe.k < 112 ? 'Вершина · 150×' : 'Весь шар';
      const t2 = inEv ? (globe.k < 100 ? 'Вершина · 150×' : 'Весь шар') : 'Эверест · 40×', t3 = east ? 'Весь шар' : 'Чукотка · 24×';
      for (const [id, t] of [['summit', t1], ['peak2', t2], ['dateline', t3]]) { const b = $('#' + id); if (b && b.textContent !== t) b.textContent = t; }
      { const b = $('#dateline'), h3 = /Маттерхорн|Вершина/.test(t1 + t2); if (b && b.hidden !== h3) b.hidden = h3; }   // длинные подписи — третья кнопка уходит (не заходит под кнопки карты)
    } }
}

// ————————————————————————————————— содержимое шторки
var statsShown = false;
// v176: число стран изменилось (добавили / удалили) — старое уезжает, новое приезжает (больше — снизу вверх, меньше — сверху).
// Если поверх открыто окно, момент ждёт его закрытия: иначе его никто не увидит
const ROLL = { n: null, pend: null, mo: null };
function rollCount(el, num, n) {
  const was = ROLL.n; ROLL.n = n;
  if (!statsShown || was == null || was === n || aReduce()) return;
  const play = () => {
    const cur = el.querySelector('.big .n'); if (!cur || !cur.animate || cur.textContent !== String(ROLL.n)) return;
    const d = ROLL.n > was ? 1 : -1, big = cur.parentElement;
    const ghost = h('span', { class: 'n n-ghost' }, String(was));
    big.classList.add('rolling'); big.prepend(ghost);
    const o = { duration: 460, easing: A_OUT };
    ghost.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${-0.45 * d}em)` }], { ...o, duration: 300, fill: 'forwards' }).onfinish = () => { ghost.remove(); big.classList.remove('rolling'); };
    cur.animate([{ opacity: 0, transform: `translateY(${0.45 * d}em)` }, { opacity: 1, transform: 'none' }], { ...o, delay: 60, fill: 'backwards' });
    const f = el.querySelector('.facts'); if (f) f.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 400, delay: 160, easing: A_OUT, fill: 'backwards' });
    // подпись уже в новом падеже («стран» для 25): прячем её, пока уходит старое число, — иначе мелькает «24 стран»
    const u = big.querySelector('.u'); if (u) u.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 220, easing: A_OUT, fill: 'backwards' });
  };
  const box = $('#modals');
  if (!box || !box.children.length) { requestAnimationFrame(play); return; }
  ROLL.pend = play;
  if (!ROLL.mo) ROLL.mo = new MutationObserver(() => { if (!box.children.length && ROLL.pend) { const f = ROLL.pend; ROLL.pend = null; setTimeout(f, 120); } });
  ROLL.mo.observe(box, { childList: true });
}
function renderStats() {
  // v55: после смены текста шапки пересчитать её рамку для глобуса (раньше это делал класс compact, убранный в v52)
  if (globe) requestAnimationFrame(safeZones);
  const el = $('#stats');
  el.classList.remove('plan', 'path-sum');
  if (statsPath(el) || statsPlans(el)) return;
  // v51: в «Пути» без проигрывания — обычная строка «[N] городов, [N]% мира…», а не «весь путь»
  if (pathState && !pathState.all && store.countries.length) {
    const vis = store.counted.filter(c => visibleStatus(c));   // v102: транзит — не в счёте
    const nw = pathState.all ? 0 : store.counted.filter(c => pathFirst(c) === pathState.year && visibleStatus(c)).length;   // v118: по мере ▶ — сколько уже загорелось
    el.classList.remove('is-empty'); el.onclick = null; el.classList.remove('tap');
    el.replaceChildren(h('div', { class: 'big' }, h('span', { class: 'n' }, String(vis.length)), h('span', { class: 'u' }, plural(vis.length, 'страна', 'страны', 'стран') + (pathState.all ? '' : ` · ${pathState.year}`))),
      h('div', { class: 'facts' }, nw ? h('span', null, h('b', null, '+' + nw), ' за год') : h('span', null, pathState.all ? 'весь путь' : '')));
    return;
  }
  const n = store.countryCount, cc = store.cityCount;
  const num = h('span', { class: 'n' }, String(n));
  const unit = h('span', { class: 'u' }, plural(n, 'страна', 'страны', 'стран'));
  const fact = (v, l) => h('span', null, h('b', null, v), l);
  // класс пустого состояния на body — is-new (раньше «empty»: он совпадал с .empty и красил заголовки всех окон)
  document.body.classList.toggle('is-new', !store.all.length);
  el.classList.toggle('is-empty', n === 0);
  if (n === 0) {
    el.replaceChildren(h('div', { class: 'big', 'aria-hidden': 'true' }, h('span', { class: 'n' }, '\u00a0')));
    el.onclick = null; el.classList.remove('tap');
    return;
  }
  el.replaceChildren(
    h('div', { class: 'big' }, num, unit),
    h('div', { class: 'facts' },
      cc ? fact(cc, plural(cc, 'город', 'города', 'городов')) : null,   // v159: «0 городов» не показываем
      fact(store.world().pct + '%', 'мира'),   // v323 (Роман: «Гренландия считаем страной»): % мира — store.world(), из всего каталога (v347 — 251), территории входят
      fact(store.continentsVisited, plural(store.continentsVisited, 'континент', 'континента', 'континентов'))));
  rollCount(el, num, n);
  // v72 (ux): касание по счётчику стран открывает паспорт
  el.onclick = () => { haptic(); openPassport(); }; el.classList.add('tap');
  // v158 (design-review): число нажимается и с клавиатуры (Enter, пробел) — «Открыть паспорт»
  { const big = el.querySelector('.big'); if (big) { big.tabIndex = 0; big.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); haptic(); openPassport(); } }; } }
  // один авторский момент: при первом показе число стран «набегает»
  if (!statsShown && n > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    statsShown = true;
    const t0 = performance.now();
    num.textContent = '0'; unit.textContent = 'стран';   // v148: счёт сразу с нуля — без кадра с готовым числом перед набегом
    const tick = (t) => { const p = Math.max(0, Math.min(1, (t - t0) / 1100)); const v = Math.round(n * (1 - Math.pow(1 - p, 3))); num.textContent = v; unit.textContent = plural(v, 'страна', 'страны', 'стран'); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  } else if (n > 0) statsShown = true;
}
// v79: шапка «Пути». Выбрана страна — она: поездки (или годы жизни), впервые, города. Весь путь — годы в пути,
// с какого года, переезды и сумма маршрутов. Проигрывание и выбранный год — как раньше (ниже, в renderStats)
function statsPath(el) {
  if (!pathState || !store.countries.length) return false;
  const fact = (v, l) => h('span', null, h('b', null, v), l);
  const set = (n, u, facts) => {
    el.classList.remove('is-empty', 'tap'); el.onclick = null; el.classList.add('path-sum');
    el.replaceChildren(h('div', { class: 'big' }, h('span', { class: 'n' }, String(n)), h('span', { class: 'u' }, u)), h('div', { class: 'facts' }, ...facts.filter(Boolean)));
    return true;
  };
  const c = pathState.sel && store.country(pathState.sel);
  if (c) {
    const ys = allYears(c), nc = c.cities.length, p = store.homesIn(c.id).find(x => x.from);   // v100: дом в этой стране (история домов)
    const ncF = nc ? fact(nc, plural(nc, 'город', 'города', 'городов')) : null;
    if (p) { const to = homeIsNow(p) ? null : (p.to ?? p.from), n = Math.max(1, (to ?? nowYear()) - p.from); return set(n, plural(n, 'год', 'года', 'лет') + ' · ' + c.name, [fact(p.from, to == null ? ' — по сей день' : to !== p.from ? `–${to}` : ''), h('span', null, p.city), ncF]); }
    // v232 (S-008): транзит — не поездка (v230), «1 поездка» у него не пишем — «транзит · 2019»
    if (isTransit(c)) return set(nc, plural(nc, 'город', 'города', 'городов') + ' · ' + c.name, [h('span', null, ys.length ? `транзит · ${ys[0] === ys[ys.length - 1] ? ys[0] : ys[0] + '–' + ys[ys.length - 1]}` : 'транзит')]);
    const trips = countryTrips(c).length || (ys.length ? 1 : 0);   // v230: поездки — как в «Итогах» (countryTrips)
    if (!trips) return set(nc, plural(nc, 'город', 'города', 'городов') + ' · ' + c.name, [h('span', null, 'год поездки не указан')]);
    return set(trips, plural(trips, 'поездка', 'поездки', 'поездок') + ' · ' + c.name, [h('span', null, 'впервые в\u00A0', h('b', { class: 'end' }, ys[0])), ncF]);
  }
  if (!pathState.all) return false;
  // v232 (Роман, В1 А): «N лет в пути из M · с ГГГГ» — годы, когда были поездки (roadYears), как в «Рекордах» и Настройках.
  // Суммарных км нет (отказ №14, S-176)
  const R = roadYears();
  if (!R) return false;
  const ps = homePeriods(), moves = ps.filter(p => movedFrom(p, ps)).length;
  return set(R.k, plural(R.k, 'год', 'года', 'лет') + ' в пути', [
    h('span', null, 'из ', h('b', { class: 'end' }, R.span)),
    h('span', null, 'с\u00A0', h('b', { class: 'end' }, R.y0)),
    moves ? fact(moves, plural(moves, 'переезд', 'переезда', 'переездов')) : fact(store.countryCount, plural(store.countryCount, 'страна', 'страны', 'стран'))]);
}
// v83: шапка «Планов» — тем же образцом, что у «Стран»: крупно «4 страны в планах», ниже обычной строкой — что прибавится
// (+города, если в «Хочу» отмечены, +% мира, +континенты; только ненулевое). Без стрелок и цветных плюсов
function statsPlans(el) {
  if (ui.tab !== 'plans' || ui.selected || introRunning) return false;
  const all = store.wishlist, ws = all.filter(c => c.status === 'wish');   // v192: в счёте планов — и «хочу снова», в прибавках — только новые
  if (!all.length) return false;
  // прибавка % мира — та же store.world(): «Был» + новые «Хочу»; v323 (Роман: «Гренландия считаем страной»): «Хочу» в территории тоже прибавляет
  const p0 = store.world().pct, p1 = store.world([...store.counted, ...ws]).pct;
  const k0 = store.continentSet, k1 = new Set(k0); for (const w of ws) for (const k of countryContinents(w)) k1.add(k);
  const newK = [...k1].filter(k => !k0.has(k)), nc = ws.reduce((t, w) => t + w.cities.length, 0);
  const plus = (v, l) => h('span', null, h('b', null, '+' + v), l);
  const facts = [nc ? plus(nc, plural(nc, 'город', 'города', 'городов')) : null, p1 > p0 ? plus(p1 - p0 + '%', 'мира') : null,
    newK.length ? plus(newK.length, plural(newK.length, 'континент', 'континента', 'континентов')) : null].filter(Boolean);
  el.classList.remove('is-empty', 'tap'); el.onclick = null; el.classList.add('plan');
  el.replaceChildren(h('div', { class: 'big' }, h('span', { class: 'n' }, String(all.length)), h('span', { class: 'u' }, plural(all.length, 'страна', 'страны', 'стран') + ' в\u00A0планах')),
    ...(facts.length ? [h('div', { class: 'facts' }, ...facts)] : []));   // v158: без «null» на экране, когда прибавок нет
  return true;
}
// Единые подписи без выбора пола.
// статус страны словами (для ярлыков)
const statusWord = (c) => c.status === 'wish' ? 'хочу поехать' : 'был(а)';
let sheetHold = 0;   // v138: смена темы на заставке — шторка (спрятана) перерисуется отдельной задачей, не в кадре перехода
function renderSheet() {
  if (sheetHold) { sheetHold = 2; return; }
  syncCcMid();   // v266
  applyGender(store.data.gender);
  renderStats();
  renderTiles();
  setScreen();
  if (ui.tab === 'profile') { renderProfile(); sheetMotion(-1, ''); renderPages(); return; }
  const body = $('#sheet-body');
  const st = body.scrollTop;
  const c = ui.selected && store.country(ui.selected);
  // v262: страна — в шторке (countrySheet); город — страница поверх (renderPages)
  if (c && !(ui.cityView && store.city(c.id, ui.cityView))) { body.replaceChildren(countrySheet(c)); body.scrollTop = 0; sheetMotion(1, 'c:' + c.id); renderPages(); fitFull(); return; }
  // v209: страна и город — страницы поверх (renderPages); в шторке под ними остаётся корень вкладки (список стран, «Планы»).
  // «Путь» под страницей не перестраиваем — проигрыватель остановлен, шторка покажет путь после возврата
  if (!(c && ui.tab === 'years')) { body.replaceChildren(summaryView()); body.scrollTop = st; }
  const ph = !c && ui.tab === 'years' && ui.pathHomes;   // v181: «Где я жил» из «Пути» — уровень глубже, как страна
  if (!c) sheetMotion(ph ? 1 : 0, ph ? 'homes' : '');
  renderPages();
  // содержимое поменялось — пересчитать верхнюю точку шторки; если шторка поднята до верха, подстроить её
  fitFull();
  if ((sheet.snap === 'full' || sheet.snap === 'mid') && !sheet.dragging && !sheet.animating && Math.abs(sheet.y - sheet.snaps[sheet.snap]) > 1) snapTo(sheet.snap);
}

// v176: шторка и шапка меняются не «склейкой». Смена вкладки — въезд 12 px в сторону вкладки; вглубь (страна → город) — справа,
// назад — слева; другая страна на том же уровне — проявление. Перерисовка того же экрана (данные обновились) — без движения
const SM = { tab: null, depth: null, key: null };
function sheetMotion(depth, key) {
  const prev = { ...SM }; SM.tab = ui.tab; SM.depth = depth; SM.key = key;
  if (prev.tab == null) return;
  const ti = (t) => TABS.findIndex(x => x[0] === t);
  if (prev.tab !== ui.tab) {
    const dir = Math.sign(ti(ui.tab) - ti(prev.tab));
    if (ui.tab === 'profile') { swapIn($('#profile'), dir, { dist: 16, dur: 240 }); return; }
    swapIn($('#sheet-body'), dir, {fade:!store.all.length}); swapIn($('#stats'), dir, { dist: 8 });
    if (prev.tab === 'profile') for (const q of ['#earth', '#fields', '#globe', '#sheet', '#mapctl']) swapIn($(q), 0, { dur: 260, fade: true });
    return;
  }
  if (prev.key === key) return;
  if (prev.depth !== depth) swapIn($('#sheet-body'), depth - prev.depth, { dist: 24, dur: 280 });   // как въезд экранов в Настройках
  else swapIn($('#sheet-body'), 0, { dur: 220 });
}

// ——— плитки разделов внизу
// v108: меню «как Telegram» (DESIGN.md, v108): капсула-стекло 62, плашка 96×54 (нейтральная, темнее капсулы),
// значки 28 (контур → заливка у выбранной) со своей короткой анимацией при нажатии, подписи 10/600; последняя вкладка — «Настройки»
const TABS = [['countries', 'Страны'], ['years', 'Путь'], ['add', 'Добавить'], ['plans', 'Планы'], ['profile', 'Профиль']];   // v342 (Роман 19.12: «иконку Настройки переименуем в Профиль»)
function backupOverdue() {
  if(!optOn(tlHint))return false;
  const lastB = +localStorage.getItem('moy-globus-last-backup') || 0;
  return store.all.length > 0 && (!lastB || Date.now() - lastB > 14 * 864e5);
}
// итог 7 дек.: меню с линзой Liquid Glass (js/tabbar.js) — строится один раз; при смене вкладки меняются только состояния,
// при смене фото — только значок «Настроек». Повторное касание — линза «вздрагивает» на месте и значок проигрывает деталь
const TB = { bar: null, cur: null };
addEventListener('keydown',e=>{if(e.key==='Escape'&&ui.tab==='add'&&sheet.snap!=='peek'&&!$('.modal')&&!$('.viewer')){e.preventDefault();snapTo('peek');}});
// DS3.3 — «Добавить» является самостоятельной вкладкой. Поиск и импорт фото
// сохраняют существующие обработчики, но корневой экран живёт в #sheet-body.
function addSummary() {
  const action=(k,t,fn)=>h('button',{class:'add-sheet-action',type:'button',onclick:fn},
    h('i',{class:'add-sheet-symbol',html:lineSvg(k,22)}),h('span',null,t),h('span',{class:'add-sheet-chevron',html:svg.chev}));
  return h('div',{class:'empty add-sheet'},h('h2',null,'Что хотите добавить?'),
    h('div',{class:'add-sheet-options'},
      action('search','Добавить страну или город',()=>openAdd({plus:true})),
      action('camera','Выбрать фото',importPhotos)));
}
function renderTiles() {
  syncPlans();
  const el = $('#tiles'); if (!el) return;
  const av = ''; // canonical profile glyph, regardless of photo or initials
  const i = TABS.findIndex(t => t[0] === ui.tab);
  if (!TB.bar) {
    TB.bar = mountTabbar(el, { tabs: TABS, sel: i, photo: av, roundNav: 'titan-signature', silkWidth: 60, vars: { years: 'yroute2' }, onTap: (k) => openTab(k) });
    TB.bar.select(i, { instant: true }); TB.cur = ui.tab;
  }
  el.classList.toggle('q1-custom-accent', look.accent !== 'violet' || look.contrast !== 'n');
  TB.bar.setPhoto(av);
  TB.bar.setDot(false); // Backup status remains on Profile → Data.
  // переключение не по касанию (из кода): без линзы, сразу
  if (TB.cur !== ui.tab) { TB.bar.select(i, { instant: true }); TB.cur = ui.tab; }
}
function tabAnim(k) {
  if (!TB.bar) return;
  TB.bar.select(TABS.findIndex(t => t[0] === k)); TB.cur = k;
}
// Профиль — отдельный экран без глобуса: глобус, шапка и шторка скрыты и не рисуются; меню вкладок остаётся на месте
function setScreen() {
  const prof = ui.tab === 'profile' && !lookUI.root;   // v117: «Оформление» из Настроек — поверх глобуса
  if (document.body.classList.contains('on-profile') === prof) return;
  document.body.classList.toggle('on-profile', prof);
  refreshEdge();
  $('#profile').hidden = !prof;
  if (!prof && globe) { globe.dirty = true; placeMapCtl(); }
}
function openTab(k) {
  haptic();
  if (k === 'profile') preloadSkins();   // W-200: в «Профиле» — строка «Оформление»; превью шаров готовы до её нажатия
  tabAnim(k);   // v108: линза летит сразу, повторное касание — значок играет свою анимацию
  if (k !== 'years' && pathState) stopPath();
  // с экрана страны или города повторное касание вкладки — к корню вкладки (ниже)
  // v77 (решение Романа): повторное касание вкладки с глобусом прячет открытую шторку (или открывает спрятанную);
  // повторное касание «Профиля» возвращает на «Страны»
  if (ui.tab === k && !ui.selected) {
    if (k === 'profile') { openTab('countries'); return; }
    snapTo(sheet.snap === 'peek' ? 'mid' : 'peek');
    return;
  }
  const fromProfile = ui.tab === 'profile';
  const fromPage = ui.tab === k && !!ui.selected;   // v209: повторное касание вкладки на странице страны или города — назад к списку
  // app-review №1: у каждой вкладки своя прокрутка (раньше при смене вкладки список всегда начинался сверху)
  if (REV && ui.tab !== k && !ui.selected && !ui.profPage) ui.scrollMem[ui.tab] = (ui.tab === 'profile' ? $('#profile') : $('#sheet-body'))?.scrollTop || 0;
  if (ui.tab === k && ui.pathHomes) { closePathHomes(); return; }   // v181: повторное касание «Пути» — из «Где я жил» назад
  if (ui.tab !== k) { if(ui.profPage?.startsWith('editor-b11')){b11PhotoEpoch++;b11ReleaseDraft();} dataBody=null;dataStep='';ui.profPage = null; ui.pathHomes = false; }   // v91: вложенный экран «Данные» — только пока открыт Профиль
  ui.tab = k;
  if (globe && globe.dropMode !== ((k === 'countries' || k === 'add') && !pathState)) syncGlobe();   // v76: капли стран — только на «Странах»
  else if (globe) { syncHomes(); globe.dirty = true; }   // v96: бывшие дома — на «Странах», в «Планах» — нет
  // W-165: страна или город открыты — закрываем, как «назад» (Б3-2: «вкладка — всё через select(null)»): карта сворачивается в шар,
  // гашение соседей и контур фокуса уходят, дуги возвращаются (curvBack); раскладка «страна открыта» (просвет без шапки) — плавно
  // назад к виду вкладки. Раньше здесь сбрасывался только ui.selected: шар оставался плоской картой страны, затемнённым, с контуром над шапкой
  if (ui.selected) { curvBack(); ui.selected = null; ui.focusCity = null; ui.cityView = null; ui.pathBack = null; syncGlobe(); flyOverview(); tweenLayout(380); }
  if (k === 'years' && !pathState && store.countries.length) { pathState = { year: nowYear(), focus: null, all: true }; syncGlobe(); }
  renderSheet();
  if (fromPage) return;
  const keep = REV ? ui.scrollMem[k] || 0 : 0;
  if (k === 'profile') { $('#profile').scrollTop = keep; return; }
  $('#sheet-body').scrollTop = keep;
  // из Профиля — шторка там же, где была; между вкладками с глобусом свёрнутая шторка раскрывается до середины
  // v308 (Роман 18.12: «когда ты на вкладке Настройки и потом нажимаешь снова… хочется, чтобы сразу открывался наш глобус, а не шторка стран»):
  // из Настроек — шторка свёрнута, на экране глобус
  if (fromProfile) { snapTo(k==='add'||!store.all.length?'mid':'peek',false); }   // v309 (Роман 18.12 13:02: «сначала появляются страны — так быть не должно»): без съезда шторки — сразу глобус
  else if (sheet.snap === 'peek') snapTo('mid');
}

// ————————————————————————————————— v134: «Планы» — строки с городами и расстоянием, «Куда ещё», шаг «Города» (консилиум 9 дек., В1 + Д)
// популярные города (data/popular-cities.json): iso2 → [[название, широта, долгота]], сначала столица; грузим при первом обращении
let popCities = null;
const loadPopCities = () => popCities || (popCities = getJSON('data/popular-cities.json').then(pc => { for (const k in pc || {}) if (pc[k] && pc[k][0]) pcFirst[k] = pc[k][0][0]; return pc; }).catch(e => { console.warn(e); popCities = null; return {}; }));
const popFor = (pc, iso2) => (pc[iso2] || []).map(([name, lat, lon]) => ({ name, lat, lon }));
// v134: столица — город у точки столицы (data/capitals.json). v211: только настоящая столица — первый город справочника
// (popular-cities: столица первой), если он уже загружен; иначе — не дальше 3 км от точки (Слима, Мдина — не столицы Мальты)
const isCapital = (iso2, x) => {
  const p = capitals[iso2]; if (!p || !x) return false;
  const d = distanceKm(x, { lat: p[0], lon: p[1] }), first = pcFirst[iso2];
  if (!x.name) return d < 25;   // точка без названия (первая строка справочника) — как раньше
  return first ? x.name === first : d < 3;
};
const pcFirst = {};
// v134: точка страны «Хочу» для расстояния: без городов — столица, иначе «середина» контура
function wishAnchor(c) {
  const p = capitals[c.iso2]; if (p) return { lat: p[0], lon: p[1] };
  return countryPoint(c.id);
}
// v134: «6 700 км»: до ближайшего города страны (картограф: Лима ближе Куско), без городов — до столицы; от 1000 км — до сотен
const kmText = (km) => `${fmtNum(km >= 1000 ? Math.round(km / 100) * 100 : Math.max(10, Math.round(km / 10) * 10))}\u00A0км`;
function wishKm(c) {
  const hm = store.data.home; if (!hm) return null;
  const pts = c.cities.length && c.status === 'wish' ? c.cities : [wishAnchor(c)].filter(Boolean);   // v192: «хочу снова» — до страны, как дуга
  if (!pts.length) return null;
  return Math.min(...pts.map(x => distanceKm(x, hm)));
}
// v134: строка страны «Хочу»: города через запятую (многоточие — CSS); без городов — «+ Города · пока пин в стране» (открывает шаг «Города»)
// v191 («Паспорт», d190): строка — посадочный талон: слева «[город] →», страна и города, справа за перфорацией — флаг и километры
// v192: «хочу снова» (страна, где уже были): подпись «Были 3 раза · последний — 2019» (раз = разные годы поездок), страна дома — «Жили …»
function againNote(c) {
  const hs = store.homesIn(c.id);
  if (hs.length) { const x = hs[hs.length - 1], y = homeYears(x); return homeIsNow(x) ? 'Живу здесь' + (y ? ' ' + y : '') : 'Жил(а)' + (y ? ' ' + y : ' здесь'); }
  const ys = countryTrips(c).map(t => t.y), n = ys.length, w = 'Был(а)';   // v230: раз — поездки (countryTrips)
  if (!n) return w + ' здесь';
  return n === 1 ? `${w} в\u00A0${ys[0]}` : `${w} ${n}\u00A0${plural(n, 'раз', 'раза', 'раз')} · последний\u00A0— ${ys[n - 1]}`;
}
// d195 B (UX, «Одна строка на всё», v196): обе карточки — одинаковые строки списка: метка маршрута (из варианта A: в планах —
// сплошная линия с точками, в «Популярных» — пунктир с кружками) · флаг слева · название · одна подсказка ·
// расстояние справа в одном столбце. Без «пин в стране» (непонятно), «+ Города» → «Выбрать города»
// v198 (Роман): метка слева (точки с линией) убрана в обоих блоках — флаг 36×24 у левого края карточки, как в других списках
function wishRow(c) {
  const again = c.status !== 'wish';
  const n = c.cities.length, km = wishKm(c);
  const add = !again && !n ? h('span', { class: 'pick' }, 'Выбрать города') : null;
  const sub = again ? againNote(c) : n ? c.cities.map(x => x.name).join(', ') : null;
  return h('button', { class: 'row wish-row ux-row' + (again ? ' again' : ''),
    onclick: (e) => { if (add && add.contains(e.target)) { haptic(); openWishCities([c.id]); return; } select(c.id); } },
    h('span', { class: 'lead' }, flagEl(c.iso2, 'm')),
    h('div', { class: 'main' }, h('div', { class: 't' }, c.name), h('div', { class: 's' }, add || h('span', { class: 'cl' }, sub))),
    km != null ? h('span', { class: 'ux-km' }, kmText(km)) : null,
    h('span', { class: 'ux-chev', html: svg.chev }));   // «›» — открыть страну; км стоят в одном столбце с «Популярными»
}
const againRow = wishRow;

// v192: «Хочу снова» / убрать из планов — только отметка again: статус «Был», счёт стран, паспорт и «Путь» не меняются
function wishAgain(c, on = true) {
  if (!c || c.status === 'wish') return;
  if (!!c.again === on) { if (on) toast(`${c.name} уже в\u00A0планах`); return; }
  haptic(); store.setAgain(c.id, on);
  toastAction(on ? `Снова в\u00A0планах: ${c.name}` : `${c.name}: убрано из\u00A0планов`, 'Отменить', () => store.setAgain(c.id, !on), 6000);
}

// v134: соседи по настоящим границам. Контуры borders-lo нарезаны из одной топологии: у соседей общие вершины совпадают точно.
// Две общие вершины и больше — сосед (одна — касание в точке). Считается один раз (~16 тыс. вершин, < 20 мс)
let neighbours = null;
function neighbourMap() {
  if (neighbours) return neighbours;
  const at = new Map(), pairs = new Map();
  for (const [id, rings] of globe.lo) for (const r of rings) {
    const f = r.flat;
    for (let i = 0; i < f.length; i += 2) {
      const k = (((f[i] + 540) % 360) - 180).toFixed(3) + ',' + f[i + 1].toFixed(3);
      let s = at.get(k); if (!s) at.set(k, s = new Set()); s.add(id);
    }
  }
  for (const s of at.values()) if (s.size > 1) {
    const a = [...s];
    for (let i = 0; i < a.length; i++) for (let j = 0; j < a.length; j++) if (i !== j) { const k = a[i] + '|' + a[j]; pairs.set(k, (pairs.get(k) || 0) + 1); }
  }
  neighbours = new Map();
  for (const [k, n] of pairs) { if (n < 2) continue; const [a, b] = k.split('|'); if (!neighbours.has(a)) neighbours.set(a, new Set()); neighbours.get(a).add(b); }
  return neighbours;
}
// v134: «популярность» для порядка подсказок: сначала самые посещаемые туристами страны (UN Tourism, 2023–2024, примерно), дальше — по населению
const TOURISM = 'FR ES US IT TR MX GB DE GR AT AE TH JP PT SA MY HR PL NL CN HK RU VN CA HU CZ CH KR EG ID MA SG DK IE BE SE NO IN ZA GE AL BG RO DO AR BR PE CO CR CL AU NZ IS FI EE LV LT SI ME TN JO OM QA UZ KZ AM AZ LK MV KE TZ PH KH LA NP CU JM'.split(' ');
const popRank = (c) => { const i = TOURISM.indexOf(c.iso2); return i >= 0 ? i : 1000 - Math.log10((popul[c.iso2] || 1)); };
// «Новый континент»: самые посещаемые страны континента, где ещё не были (картограф: «список короткий, ручной»)
const NEW_CONT = { europe: ['FR', 'IT', 'ES', 'GR'], asia: ['JP', 'TH', 'TR', 'VN'], africa: ['MA', 'EG', 'ZA', 'TZ'],
  northAmerica: ['US', 'MX', 'CA', 'CU'], southAmerica: ['BR', 'AR', 'PE', 'CL'], oceania: ['AU', 'NZ', 'FJ'] };
const CONT_SHORT = { europe: 'Европа', asia: 'Азия', africa: 'Африка', northAmerica: 'Северная Америка', southAmerica: 'Южная Америка', oceania: 'Океания' };
// v191 (Роман: «советы — три карточки по 5 стран, подбор с умом»): три подборки без повторов между ними; не предлагаются страны,
// где уже были, и страны из «Хочу» (и транзит — всё, что уже отмечено).
// • Соседи — граничат с вашими странами: выше та, что граничит с бóльшим числом ваших, при равенстве — ближе к дому.
// • Новый континент — континенты, где ещё не были: по самой популярной стране каждого, затем по второй (по ближайшему к дому).
// • Популярное — самые посещаемые туристами страны (UN Tourism, TOURISM), дальше — по населению.
const IDEAS_N = 5;
// v193 (Роман): одна подборка «Популярные направления», 5 стран: по одной самой популярной с непосещённых континентов (до 3,
// ближние к дому — раньше), остальное — самые посещаемые туристами страны (TOURISM, дальше по населению). Без повторов,
// без стран, где были, и без «Хочу» (и транзита — всё, что уже отмечено). Блоков «Соседние страны» и «Новые континенты» больше нет
function ideaGroupsV2() {
  const mine = new Set(store.all.map(c => c.id)), used = new Set();
  const own = store.all.filter(c => c.status !== 'wish');
  if (!own.length) return [];
  const ok = (cat) => cat && cat.un && !mine.has(cat.id) && !used.has(cat.id);
  const hm = store.data.home;
  const kmOf = (cat) => { const p = hm && wishAnchor(cat); return p ? distanceKm(p, hm) : 1e5; };
  const seen = store.continentSet;
  const conts = Object.keys(NEW_CONT).filter(k => !seen.has(k)).map(k => {
    const cs = [...new Set([...NEW_CONT[k].map(i => store.byIso.get(i)), ...store.catalog.filter(c => c.continent === k).sort((a, b) => popRank(a) - popRank(b))])].filter(ok);
    return { k, c: cs[0], km: cs.length ? kmOf(cs[0]) : 1e9 };
  }).filter(o => o.c).sort((a, b) => a.km - b.km).slice(0, 3);
  const nc = conts.map(o => o.c); nc.forEach(c => used.add(c.id));
  // популярные — с других континентов (континент новичка уже представлен своей страной: не «Мексика» рядом с «США»)
  const pop = [...new Set([...TOURISM.map(i => store.byIso.get(i)), ...store.catalog.slice().sort((a, b) => popRank(a) - popRank(b))])].filter(c => ok(c) && !conts.some(o => o.k === c.continent)).slice(0, IDEAS_N - nc.length);
  pop.forEach(c => used.add(c.id));
  const cs = [...pop.map(cat => ({ cat, key: 'pop' })), ...nc.map(cat => ({ cat, key: 'cont' }))];
  return cs.length ? [{ key: 'pop', title: 'Популярные направления', cs }] : [];
}
// причина и расстояние для подсказки: «Рядом: Германия, Чехия» / «Южная Америка» / «Европа»
function ideaFacts(cat, kind) {
  const hm = store.data.home, p = wishAnchor(cat);
  const km = hm && p ? distanceKm(p, hm) : null;
  let why = CONT_SHORT[cat.continent] || '';
  // v195 (Роман): без «Впервые —», только часть света
  if (kind === 'near') {
    const nb = neighbourMap();
    const by = store.all.filter(c => c.status !== 'wish' && nb.get(c.id)?.has(cat.id)).sort((a, b) => popRank(a) - popRank(b)).map(c => c.name);
    why = 'Рядом: ' + by.slice(0, 2).join(', ') + (by.length > 2 ? ` и ещё ${by.length - 2}` : '');
  }
  return { km, why };
}
function ideaAdd(cat) {
  if (store.country(cat.id)) return;
  haptic(); store.addCountry(cat, 'wish');
  toastAction(`В планах: ${cat.name}`, 'Отменить', () => { const c = store.country(cat.id); if (c && c.status === 'wish' && !c.cities.length && !c.places.length) store.deleteCountry(cat.id); }, 6000);
}
const ideaPlus = (cat) => h('button', { type: 'button', class: 'idea-add', onclick: (e) => { e.stopPropagation(); ideaAdd(cat); } }, ico('plus', 15, 2.3));   // v191: «+» как у «+ Страны» — мягкая плашка акцента
// v179 (d177, вариант A): ровный список, как «Хочу поехать»: флаг · название · причина · расстояние · «+».
// v191 (Роман): «Куда ещё» — заголовок раздела и три отдельные карточки (Соседи / Новый континент / Популярное), по 5 стран, без «Ещё N»
// d195 B (v196): «Популярные направления» — те же строки, метка слева — пунктир с кружками («можно и сюда»); касание всей строки добавляет в планы (с «Отменить»), справа — км и «+»
function ideasBlock() {
  const gs = ideaGroupsV2(); if (!gs.length) return null;
  const g = gs[0];
  return h('section', { class: 'ideas-a' },
    h('div', { class: 'cont-block tab-blk ia-card' }, tabHead(g.title),
      h('div', { class: 'list ux-list' }, g.cs.map(({ cat, key }) => { const f = ideaFacts(cat, key);
        return h('button', { type: 'button', class: 'row ia-row ux-row', onclick: () => ideaAdd(cat) },
          h('span', { class: 'lead' }, flagEl(cat.iso2, 'm')),
          h('div', { class: 'main' }, h('div', { class: 't' }, cat.name), h('div', { class: 's' }, h('span', { class: 'cl' }, f.why))),
          f.km != null ? h('span', { class: 'ux-km' }, kmText(f.km)) : null,
          h('span', { class: 'ux-plus' }, ico('plus', 15, 2.4))); }))));
}

// v134: шаг «Города» после «+ Страны» в «Планах» (и из строки «+ Города»): по экрану на страну — «1 из N».
// Популярные — чипами (столица подписана), поиск — тот же, что у «+» (openAdd, только города этой страны, режим «Хочу»),
// выбранные — списком с расстоянием от дома. Города сохраняются сразу (у страны «Хочу» — как её города), «Пропустить» —
// к следующей стране, при N > 3 — «Пропустить для всех». Страна без городов остаётся с пином внутри контура.
async function openWishCities(ids) {
  ids = ids.filter(id => store.country(id)?.status === 'wish');
  if (!ids.length) return;
  const pc = await loadPopCities();
  let i = 0;
  const body = h('div', { class: 'wc' });
  const m = modal({ title: 'Города', left: 'Закрыть', right: 'Далее', full: true, onRight: () => next(), content: body });
  m.root.classList.add('wish-cities');
  const next = () => { if (i < ids.length - 1) { i++; draw(); m.body.scrollTop = 0; } else done(); };
  const done = () => { m.close(); if (ui.tab === 'plans' && !ui.selected) flyOverview(); };
  function draw() {
    const c = store.country(ids[i]);
    if (!c) { next(); return; }
    const last = i === ids.length - 1, n = c.cities.length;
    m.setRight(last ? 'Готово' : 'Далее');
    const has = (x) => c.cities.find(y => y.name.toLowerCase() === x.name.toLowerCase() || distanceKm(y, x) < 3);
    const toggle = (x) => {
      const ex = has(x);
      haptic();
      if (ex) store.deleteCity(c.id, ex.name); else store.addCity(c.id, { name: x.name, lat: x.lat, lon: x.lon, years: [] }, 'wish');
      draw();
    };
    const pop = popFor(pc, c.iso2);
    const hm = store.data.home;
    body.replaceChildren(...[
      h('div', { class: 'wc-head' }, flagEl(c.iso2, 'l'),
        h('div', { class: 'main' }, h('h2', null, c.name), h('div', { class: 's' }, 'Куда хотите поехать?')),
        ids.length > 1 ? h('span', { class: 'wc-step' }, `${i + 1} из ${ids.length}`) : null),
      h('button', { type: 'button', class: 'search wc-search', onclick: () => openAdd({ country: c, only: 'city', wish: true, onCity: (it) => { store.addCity(c.id, { name: it.name.slice(0, 80), lat: it.lat, lon: it.lon, years: [] }, 'wish'); draw(); } }) },
        h('span', { class: 'ico', html: svg.search }), h('span', { class: 'ph' }, `Найти город: ${c.name}`)),
      pop.length ? [h('div', { class: 'lk-sec' }, 'Популярные'),
        h('div', { class: 'chips pop-chips' }, pop.map(x => { const on = !!has(x); return h('button', { type: 'button', class: on ? 'on' : '', onclick: () => toggle(x) },
          h('span', { class: 'pl' }, ico(on ? 'check' : 'plus', 14, 2.6)), x.name, isCapital(c.iso2, x) ? h('span', { class: 'cap' }, 'столица') : null); }))] : null,
      n ? [h('div', { class: 'lk-sec' }, `Выбрано · ${n}`),
        h('div', { class: 'list' }, c.cities.map(x => h('div', { class: 'row' },
          h('span', { class: 'lead' }, h('span', { class: 'kind plain' }, ico('pin', 17))),
          h('div', { class: 'main' }, h('div', { class: 't' }, x.name), hm ? h('div', { class: 's' }, `${kmText(distanceKm(x, hm))} от\u00A0дома`) : null),
          h('button', { type: 'button', class: 'ibtn wc-del', onclick: () => { haptic(); store.deleteCity(c.id, x.name); draw(); } }, icon('close')))))] : null,
      h('div', { class: 'note' }, n ? 'Пины и\u00A0маршруты от\u00A0дома встанут в\u00A0эти города. Добавить или убрать город можно потом в\u00A0карточке страны.'
        : 'Можно пропустить: тогда пин встанет в\u00A0стране, а\u00A0города добавите потом\u00A0— в\u00A0строке «Планов» или в\u00A0карточке страны.'),
      h('button', { type: 'button', class: 'btn' + (n ? '' : ' secondary') + ' wc-next', onclick: next }, n ? (last ? 'Готово' : 'Далее') : 'Пропустить'),
      ids.length > 3 && !last ? h('button', { type: 'button', class: 'btn ghost wc-skip-all', onclick: done }, 'Пропустить для всех') : null].flat(Infinity).filter(Boolean));
  }
  draw();
}

function captionHome(long,short) {
  return h('p',null,h('span',{class:'regular-note'},long),h('span',{class:'compact-note'},short));
}
function journeySymbol(){
  const marks = ['<circle cx="3.5" cy="15.5" r="2"/><circle cx="16.5" cy="4.5" r="2"/><path d="M3.5 10.9C4 4 15.5 16 16.5 9" pathLength="12" stroke-dasharray="1 2.67"/>','<path d="M5 13.5L9 6.5M11.5 6.5L15 12"/><circle cx="4" cy="15" r="2"/><circle cx="10" cy="5" r="2"/><circle cx="16" cy="14" r="2"/>','<circle cx="4" cy="16" r="2"/><circle cx="16" cy="4" r="2"/><path d="M6 16h7a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h7"/>','<path d="M2.5 4v4h4M2.8 7.7a7.5 7.5 0 1 1 .6 6M10 5.7V10l3 1.8"/>'];
  const variant = marks[2];
  return h('span',{style:'display:inline-flex',html:'<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+variant+'</svg>'});
}
function summaryView() {
  const main = h('div', { id: 'summary-main' });
  if (ui.tab === 'add') { main.append(addSummary()); return main; }
  // v58: пустые «Планы» — про планы, с кнопкой «+ Страны» (раньше — «Где вы уже были?»)
  if (!store.all.length && ui.tab === 'plans') {
    main.append(h('div', { class: 'empty plans-empty' },
      h('h2', null, 'Куда хотите поехать?'),
      captionHome('Выберите страны мечты. На глобусе появятся ваши планы.','Выберите страны мечты. На глобусе появятся ваши планы.'),
      h('button', { class: 'btn', onclick: () => openManyCountries('wish') }, 'Выбрать страны')));
    return main;
  }
  // v76: пустой «Путь» — про путь по годам, а не тот же экран, что у «Стран» (newbie.md: «решила, что вкладка не нажалась»)
  if (!store.countries.length && ui.tab === 'years') {
    main.append(h('div', { class: 'empty path-empty' },
      h('h2', null, 'Ваш путь по годам'),
      // W-198 (Роман 20.12: «текст под заголовком сделай чтобы не превышал 3 строчки»): было 4–5 строк — сокращено до ≤ 3 на 320–440
      captionHome('Добавьте город и год поездки. Путешествия сложатся в историю.','Добавьте город и год поездки. Путешествия сложатся в историю.'),
      h('button', { class: 'btn', onclick: () => openAdd({}) }, 'Начать свой путь')));
    return main;
  }
  if (!store.all.length) {
    main.append(h('div', { class: 'empty countries-empty' },
      h('h2', null, 'Где вы уже были?'),
      captionHome('Добавьте город и год поездки. На глобусе загорится страна.','Добавьте город и год поездки. На глобусе загорится страна.'),
      h('button', { class: 'btn', onclick: () => openAdd({}) }, 'Добавить первый город'),
      // v212 (Роман): страна без города появиться не может — «Отметить страны» (флагами, без городов) убрано
      store.data.home ? h('div', { class: 'home' }, 'Дом: ', h('span', { style: 'color:var(--ink)' }, store.data.home.name), '  ', h('button', { class: 'link', onclick: () => openAdd({ mode: 'home' }) }, 'Изменить')) : null));
    // W-198 (Роман 20.12: «тут в стрранах нужно удалить коммментарий снизу плитки»): строки «Есть копия? Восстановить из копии» (v58)
    // здесь больше нет — восстановление в Профиль → Данные → «Восстановить из копии» (там же ?paste=1 для симулятора)
    return main;
  }
  const tab = ui.tab || 'countries';

  if (tab === 'years' && ui.pathHomes) { main.append(h('div', { class: 'prof prof-sub path-homes' }, ...homesContent(closePathHomes).filter(Boolean))); return main; }
  if (tab === 'years') { main.append(pathState && pathState.sel && store.country(pathState.sel) ? pathCountryView(store.country(pathState.sel)) : pathView()); return main; }

  if (tab === 'countries') {
    // v192 (Роман, консилиум d191): карточки «Мои страны» с «Флаги / Список» больше нет — вкладка сразу с континентов, вид — штампы-флаги.
    // v198 (Роман): плитки «Разложить фото по поездкам» во вкладке больше нет — действие «Фото» живёт в «+» нижнего меню (openAddCard)
    // напоминание о копии — только в Профиле (и точка на вкладке «Профиль»)
    // страны по континентам — штампы-флаги. Есть только планы — карточка-подсказка с выбором стран флагами
    if (!store.countries.length) main.append(h('div', { class: 'cont-block tab-blk only-wish' },
      h('div', { class: 'note' }, 'Пока только планы. Отметьте страны, где вы уже ' + 'были' + '.'),
      h('button', { class: 'btn secondary', onclick: () => openAdd({}) }, ico('pin', 18), 'Добавить город')));   // v212: страна — только с городом
    else {
      // v72: флажок «Показывать все страны» убран — на подсчёт он не влиял (только показывал непосещённые флаги);
      // добавить страны — «+ Страны» вверху. Континенты, где ещё не были, — одной строкой в конце (v60).
      // «X из N»: все отметки — страны (территории тоже), N — весь каталог; страна засчитывается континенту и по городам
      const all = false, rest = [], newest = newestCountry();
      for (const [k, t] of Object.entries(CONTINENTS)) {
        const cs = store.inContinent(k);
        const un = store.continentCount(k), tot = store.continentTotals[k] || 1;
        const others = [];
        // v221 (Роман): страна — ровно в одной части света (Россия, Турция, Кавказ и Казахстан — Европа), флаги «через города» убраны
        if (!cs.length) { rest.push(t); continue; }
        // v216 (Роман, консилиум 215, вариант 4 «как в Настройках iOS»): крупный заголовок «Европа» и «22 из 58» — над карточкой,
        // в карточке только флаги 40×27 по 5 в ряд. Полосы-прогресса нет (v211 — убрана вместе с вариантом 4)
        const blk = h('section', { class: 'cont-sec' });
        main.append(blk);
        // v219 (Роман, d219 вариант 2B «плитка — страница паспорта»): заголовок и «22 из 58» — внутри плитки, под ними тонкая линия, ниже флаги
        const head = h('div', { class: 'cont-head' + (cs.length ? '' : ' empty') },
          h('div', { class: 'cont-top' }, h('h3', { class: 't' }, t), h('span', { class: 'val art-n' }, h('b', null, String(un)), h('span', { class: 'of' }, `из\u00A0${tot}`))));
        // v208: счёт континента включает страны, чьи города лежат в этой части света (Россия, Турция в Азии) — показываем и их флаги, иначе «13 из 49» при 11 флагах
        const items = [...cs.map(c => ({ c, mine: true })), ...others.map(c => ({ c, mine: false }))].sort((x, y) => byName(x.c, y.c));
        blk.append(h('div', { class: 'cont-card' }, head, h('div', { class: 'cont-sep' }), h('div', { class: 'flag-grid' }, items.map(({ c, mine }) => { const nw = mine && newest && c.id === newest.id;
          return h('button', { 'data-id': c.id, onclick: () => mine ? select(c.id) : openConfirmCountry(c), title: c.name, class: [mine ? (c.status === 'lived' ? 'lived' : '') : 'no', nw ? 'new' : ''].filter(Boolean).join(' ') }, flagEl(c.iso2, 'l')); }))));   // v193 (Роман): просто флаги — без рамки-штампа и года; v219: точка-акцент под самой свежей страной
      }
      // v206 (Роман): «Транзит» — свой блок после континентов: заголовок, флаги транзитных стран (под флагом мелко — город пересадки)
      // и «+ Транзит». Транзит не входит в счёт стран (store.counted). Пусто — заголовок, пояснение и кнопка
      main.append(transitBlock());
      // v114 (Роман: «удали коммент про новые континенты»): строки «Ещё N континентов ждут: …» внизу больше нет (оба режима)
    }
    // v198: строка «Фото → Разложить фото по поездкам» в конце вкладки убрана — «Фото» в карточке «+» (openAddCard)
    // v101 (решение Романа): «Крайние точки» переехали в Профиль → «Рекорды»
  }

  if (tab === 'plans') {
    const wl = store.wishlist;
    // v192 (Роман): «+ Страны» из шапки карточки убран; выбор стран флагами — тихой строкой «+ Добавить ещё» в конце списка,
    // а в пустой карточке — крупной кнопкой «Выбрать страны»
    const wb = h('div', { class: 'cont-block tab-blk' }, tabHead('Хочу поехать', { id: 'wish-sec' }));
    main.append(wb);
    wb.append(...(wl.length ? [h('div', { class: 'list ux-list' }, wl.map(c => wishRow(c)),
      h('button', { type: 'button', class: 'row ux-row ux-more', onclick: () => openManyCountries('wish') }, h('span', { class: 'lead' }, ico('plus', 18, 2.4)), h('span', { class: 'main' }, 'Добавить ещё')))]
      : [h('div', { class: 'note' }, 'Отметьте страны мечты — здесь на глобусе к ним протянутся маршруты от дома.'),
        h('button', { class: 'btn secondary', onclick: () => openManyCountries('wish') }, ico('plus', 18, 2.3), 'Выбрать страны')]));
    const ideas = ideasBlock(); if (ideas) main.append(ideas);
  }
  return main;
}

// ——— v206 (Роман): блок «Транзит» во вкладке «Страны» — страны, где была только пересадка (c.transit, не в счёте стран)
function transitBlock() {
  // v216 (Роман, вариант 4): «Транзит» — тот же приём, что у частей света. v219 (Роман, d219 вариант 2B): «Транзит» — такая же плитка,
  // как у частей света, но на тон темнее; внутри заголовок «Транзит» (тише) и «не в счёт» справа, тонкая линия, флаги 40×27 по 5 в ряд
  // (под флагом мелко — город пересадки, у страны без города — её название) и сразу за последним флагом — плашка размером с флаг
  // с самолётом и значком «+» (accent218 вариант 5). Транзитов нет — одна тихая строка «+ Транзит» (11A)
  const tr = store.transitCountries;
  const add = () => { haptic(); openTransit(); };
  // v343 (Роман 19.12: «когда транзита нет — сразу плитка блока Транзит и в ней наш флажок с самолётиком, ровно размером с флаг»):
  // пустой блок — та же плитка, в сетке только плашка «+»
  return h('section', { class: 'cont-sec transit-sec' },
    h('div', { class: 'cont-card tr-card' },
      h('div', { class: 'cont-head' }, h('div', { class: 'cont-top' }, h('h3', { class: 't' }, 'Транзит'))),
      h('div', { class: 'cont-sep' }),
      h('div', { class: 'flag-grid tr-grid' }, [...tr].sort(byName).map(c =>
        h('button', { 'data-id': c.id, onclick: () => select(c.id), title: c.name }, flagEl(c.iso2, 'l'))),
        h('button', { type: 'button', class: 'tr-add', onclick: add }, h('span', { class: 'tr-plus', html: TR_PLANE + '<span class="tr-bdg">' + TR_PLUS + '</span>' })))));
}
const TR_PLANE = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>';
const TR_PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
// v219: самая свежая страна — с самой поздней первой поездкой (год, затем месяц); под её флагом в «Странах» — точка-акцент
function newestCountry() {
  let best = null, bk = -1;
  for (const c of store.counted) {
    const y = firstYear(c); if (!y) continue;
    const ms = c.cities.flatMap(x => cityTrips(x)).filter(t => t.y === y && t.m).map(t => t.m);
    const k = y * 13 + (ms.length ? Math.min(...ms) : 0);
    if (k > bk || (k === bk && best && byName(c, best) < 0)) { bk = k; best = c; }
  }
  return best;
}
// ——— v212 (Роман, 12A): долгое нажатие на флаг в «Странах» — всплывает подпись: название и годы. Обычное касание и прокрутку
// не трогает (сдвиг пальца > 8 px или отпустили раньше 450 мс — ничего); после подписи касание не открывает страну;
// системного меню и выделения iOS нет (CSS: -webkit-touch-callout, user-select; contextmenu)
const FLP = { tm: 0, el: null, at: 0, x: 0, y: 0, tip: null, hide: 0 };
function flagYears(c) {
  const ys = allYears(c), tr = isTransit(c) ? 'транзит' : '';
  const y = !ys.length ? '' : ys.length <= 4 ? ys.join(', ') : `${ys[0]}–${ys[ys.length - 1]} · ${ys.length}\u00A0${plural(ys.length, 'год', 'года', 'лет')}`;
  return [tr, y].filter(Boolean).join(' · ') || (c.status === 'wish' ? 'в\u00A0планах' : 'без года');
}
function flagTipHide(now) {
  clearTimeout(FLP.hide); const t = FLP.tip; if (!t) return;
  FLP.tip = null; if (now || rm()) { t.remove(); return; }
  t.classList.remove('show'); setTimeout(() => t.remove(), 200);
}
function flagTipShow(btn) {
  const c = store.country(btn.dataset.id); if (!c) return;
  flagTipHide(true); haptic();
  const tip = h('div', { class: 'flag-tip' }, h('b', null, c.name), h('span', null, flagYears(c)));
  document.body.append(tip); FLP.tip = tip;
  const r = btn.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
  const x = Math.max(8, Math.min(innerWidth - tw - 8, r.left + r.width / 2 - tw / 2)), up = r.top - th - 10 > 8;
  tip.style.left = x.toFixed(0) + 'px'; tip.style.top = (up ? r.top - th - 10 : r.bottom + 10).toFixed(0) + 'px';
  tip.style.setProperty('--ax', (r.left + r.width / 2 - x).toFixed(0) + 'px'); tip.classList.toggle('below', !up);
  requestAnimationFrame(() => tip.classList.add('show'));
}
function setupFlagHold() {
  const body = $('#sheet-body'); if (!body) return;
  const cancel = () => { clearTimeout(FLP.tm); FLP.tm = 0; FLP.el = null; };
  body.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.flag-grid button[data-id]'); flagTipHide(); FLP.at = 0;
    if (!b || !e.isPrimary) return;
    FLP.el = b; FLP.x = e.clientX; FLP.y = e.clientY;
    FLP.tm = setTimeout(() => { FLP.tm = 0; if (!FLP.el) return; FLP.at = performance.now(); flagTipShow(FLP.el); }, 450);
  });
  body.addEventListener('pointermove', (e) => { if (FLP.el && Math.hypot(e.clientX - FLP.x, e.clientY - FLP.y) > 8) cancel(); });
  const up = () => { cancel(); if (FLP.tip) { clearTimeout(FLP.hide); FLP.hide = setTimeout(() => flagTipHide(), 1600); } };
  body.addEventListener('pointerup', up); body.addEventListener('pointercancel', up);
  body.addEventListener('scroll', () => { cancel(); flagTipHide(); }, { passive: true });
  // подпись показали — это касание страну не открывает
  body.addEventListener('click', (e) => { if (FLP.at && performance.now() - FLP.at < 2500 && e.target.closest('.flag-grid button[data-id]')) { FLP.at = 0; e.stopPropagation(); e.preventDefault(); } }, true);
  body.addEventListener('contextmenu', (e) => { if (e.target.closest('.flag-grid button')) e.preventDefault(); });
}
// «+ Транзит»: тот же поиск, что в «Добавить» (свои страны и города, справочник столиц и популярных городов, мир) — страна или город
function openTransit() {
  openAdd({ title: 'Транзит', onTransit: ({ cat, city }) => setTimeout(() => addTransit(cat, city), 200) });
}
// «Он / Она / Они» для подтверждения: «Казахстан… Он перестанет входить в счёт»; не понять — «Страна»
function countryPron(n) {
  if (/(ы|и|о-ва|острова)$/i.test(n) && !/(Чили|Фиджи|Сомали|Мали|Бутан|Гаити|Брунеи|Джибути|Малави|Тимор-Лешти|Тувалу|Сан-Томе и Принсипи)$/.test(n) || /^\S+(ие|ые)\s/.test(n)) return 'Они';
  if (/(Израиль|Лихтенштейн)$/.test(n)) return 'Он';
  if (/[ая]$|ь$/.test(n)) return 'Она';
  if (/[бвгджзйклмнпрстфхцчшщ]$/.test(n)) return 'Он';
  return 'Страна';
}
// v213 (Роман, п.2): транзит спрашивает, как обычная страна: город пересадки (аэропорт или город) обязателен, затем «год → месяц».
// Сначала проверки (дом, рождение, своя страна → «Сделать транзитом?»), потом окно «Новая поездка» в режиме транзита
function addTransit(cat, city) {
  const ex = store.country(cat.id);
  const go = () => openConfirmCountry(cat, 'visited', { city: city || null, transit: true });
  if (ex && isTransit(ex)) { go(); return; }
  if (ex && ex.status !== 'wish') {
    // страна дома или рождения — не транзит (там жили)
    if (!store.canTransit(cat.id)) { toast(store.homesIn(cat.id).length ? `${cat.name}: здесь ${homeIsNow(store.homesIn(cat.id).slice(-1)[0]) ? 'ваш дом' : 'был ваш дом'} — не транзит` : `${cat.name}: здесь вы родились — не транзит`, 4000); return; }
    actionSheet(`${cat.name} уже в ваших странах. Сделать транзитом?\n${countryPron(cat.name)} перестанет входить в счёт`,
      [['Сделать транзитом', () => setTimeout(go, 200), 'tr-ok']]);
    return;
  }
  go();
}
// сохранение транзита из окна: страна (новая, из «Хочу» или своя) → транзит; город пересадки с датой
function commitTransit(cat, city, t) {
  const ex = store.country(cat.id);
  if (ex && !isTransit(ex) && ex.status !== 'wish' && !store.canTransit(cat.id)) return null;
  if (!ex) store.addCountry(store.byId.get(cat.id) || cat, 'visited', []);
  else if (ex.status === 'wish') store.setStatus(cat.id, 'visited');
  store.setTransit(cat.id, true);
  const nm = store.addCity(cat.id, { name: city.name, lat: city.lat, lon: city.lon, hint: city.hint, trips: [t] }, 'visited') || city.name;
  haptic(); if (ui.tab !== 'countries') openTab('countries');
  syncGlobe(); renderSheet();
  toast(`${cat.name}: транзит, ${nm} · ${fmtTrip(t)}`);
  return nm;
}

// значок места в списках: одна янтарная «капля», как пин на глобусе (типы мест не показываем)
const DROP_SVG = () => `<svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 22.5s-7.5-6.9-7.5-12.6a7.5 7.5 0 0 1 15 0c0 5.7-7.5 12.6-7.5 12.6z" fill="${TH.globe.pin}" stroke="${TH.globe.pinEdge}" stroke-width="1.2"/><circle cx="12" cy="10" r="3" fill="${TH.globe.dropDot}" stroke="${TH.globe.pinEdge}" stroke-width=".8"/></svg>`;
const appleMapsUrl = (p) => `https://maps.apple.com/?q=${encodeURIComponent(p.name)}&ll=${(+p.lat).toFixed(5)},${(+p.lon).toFixed(5)}`;
function placeDot() { return h('span', { class: 'kind place', html: DROP_SVG() }); }

// ————————————————————————————————— карточка страны
// v158: название страны в шапке карточки не переносим посреди слова («Ав-стрия») — уменьшаем шрифт, пока слово не влезет
function fitTitle(root) {
  requestAnimationFrame(() => root.querySelectorAll('.ch h2').forEach(t => {
    t.style.fontSize = ''; let fs = parseFloat(getComputedStyle(t).fontSize);
    while (t.scrollWidth > t.clientWidth + 1 && fs > 18) { fs -= 1; t.style.fontSize = fs + 'px'; }
  }));
}
// ——— d208: помощники плиток города и строки дома
const MON_S = ['янв.', 'февр.', 'март', 'апр.', 'май', 'июнь', 'июль', 'авг.', 'сент.', 'окт.', 'нояб.', 'дек.'];
const MON3 = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];   // v212: значок даты в плитке города
const tripShort = (t) => t ? (t.m ? `${MON_S[t.m - 1]}\u00A0${t.y}` : String(t.y)) : '';
// дом коротко: { range: «февр. — июнь 2023», len: «5 месяцев» }
function homeSpan(x) {
  const f = homeFrom(x), t = homeTo(x);
  if (!f) return { range: homeYears(x), len: '' };
  if (homeIsNow(x)) return { range: `с\u00A0${f.m ? MON_S[f.m - 1] + '\u00A0' : ''}${f.y}`, len: '' };
  if (!t) return { range: String(f.y), len: '' };
  const same = f.y === t.y;
  const a = f.m ? MON_S[f.m - 1] + (same ? '' : ' ' + f.y) : String(f.y);
  const b = t.m ? `${MON_S[t.m - 1]} ${t.y}` : String(t.y);
  const range = same && !f.m ? String(f.y) : `${a} — ${b}`;
  let len = '';
  if (f.m && t.m) { const n = (t.y - f.y) * 12 + t.m - f.m + 1; if (n < 12) len = `${n} ${plural(n, 'месяц', 'месяца', 'месяцев')}`; }
  if (!len && t.y > f.y) { const n = t.y - f.y; len = `${n} ${plural(n, 'год', 'года', 'лет')}`; }
  return { range, len };
}
const livedWord = (x) => homeIsNow(x) ? 'Живу' : 'Жил(а)';
function cityStats(c, x) {
  return { cp: photos.forCity(c.id, x.name), ts: c.status !== 'wish' ? cityTrips(x) : [] };
}
// города: последние поездки сверху, без даты — в конце по алфавиту
const lastTrip = (x) => { const t = cityTrips(x).slice(-1)[0]; return t ? t.y * 13 + (t.m || 0) : -1; };
function sortedCities(c) { return [...c.cities].sort((a, b) => (b.name === ui.focusCity) - (a.name === ui.focusCity) || lastTrip(b) - lastTrip(a) || a.name.localeCompare(b.name, 'ru')); }
// касание «+ дата поездки» в плитке — окно даты, остальное — страница города
const cityTap = (c, x) => (e) => { if (e.target.closest('.need-date')) { haptic(); tripPicker(c, x); return; } openCity(c, x); };

// v209 (Роман, консилиум d211, вариант C): содержимое страницы страны (страница во весь экран — renderPages ниже).
// Сверху — карта страны (pgMap), ниже: флаг и название, «4 поездки · 2022–2025», «3 города · 12 фото · 3 места», бейдж «Жил в …»,
// «Города» (плитки K2), «Места», «Удалить страну». «Хочу» — «Был | Хочу» и карточка «Хочу поехать»; транзит — «пересадка, не в счёт»
// v230: число поездок — как в «Итогах» (countryTrips: страна × год × месяц, без лет жизни; было — все даты городов)
function countryTripsText(c) {
  const t = countryTrips(c); if (!t.length) return '';
  const y0 = t[0].y, y1 = t[t.length - 1].y, n = t.length;
  return `${n} ${plural(n, 'поездка', 'поездки', 'поездок')} · ${y0 === y1 ? y0 : y0 + '–' + y1}`;
}
const secN = (title, n, o) => { const s = sec(title, o); if (n) s.querySelector('h3').append(h('span', { class: 'cnt' }, String(n))); return s; };
// v260: страница страны, которой ещё нет в данных (тап по чужой стране на шаре): шапка как у «Хочу» («Ещё не были · 3 400 км
// от дома»), ниже — та же форма, что в окне «Новая страна» (openConfirmCountry): «Был | Хочу», город (свои/популярные, поиск),
// «Когда», кнопка «Добавить». Сохранение — commitVisit / addCountry('wish'): страна становится настоящей, страница перерисовывается на месте
// v262: страна в шторке: строка «‹ Страны» (назад) и та же карточка, что была на странице (countryView / ghostView)
function countrySheet(c) {
  const back = h('button', { type: 'button', class: 'sc-back', onclick: () => { haptic(); closeCountry(); } },
    h('span', { class: 'ic', html: lineSvg('back', 20, 2.4) }), h('span', null, tabName()));
  return h('div', { class: 'sheet-cc' }, back, c.ghost ? ghostView(c) : countryView(c));
}
function ghostView(c) {
  const cat = store.byId.get(c.id) || c;
  const wrap = h('div', { class: 'country-card pg-country pg-new' });
  const km = wishKm(c);
  const head = h('div', { class: 'pc-head' }, h('div', { class: 'pc-fl' }, flagEl(c.iso2, 'l'), h('h1', { class: c.name.length > 16 ? 'long' : null }, c.name)),
    h('div', { class: 'pc-yr' }, 'Ещё не\u00A0были' + (km != null ? ` · ${kmText(km)} от\u00A0дома` : '')),
    h('div', { class: 'pc-facts' }, 'Отметьте поездку или добавьте страну в\u00A0планы'));
  wrap.append(head);
  let status = 'visited', city = null, pc = null;
  const keys = Object.keys(STATUS), thumb = h('span', { class: 'thumb' });
  const segBtns = keys.map(k => h('button', { type: 'button', class: k, onclick: () => { if (status === k) return; haptic(); status = k; syncSeg(); draw(); } }, STATUS[k].title));
  const syncSeg = () => { thumb.style.transform = `translateX(${Math.max(0, keys.indexOf(status)) * 100}%)`; segBtns.forEach((b, i) => { const on = keys[i] === status; b.classList.toggle('on', on); }); };
  const segBox = h('div', { class: 'seg two' }, thumb, segBtns); syncSeg();
  const when = whenField({ sub: () => [city && city.name, cat.name].filter(Boolean).join(', '), onChange: () => { sync(); requestAnimationFrame(() => reveal(btn)); } });
  const box = h('div', { class: 'trip-box' }), hint = h('div', { class: 'note trip-hint' });
  const btn = h('button', { type: 'button', class: 'btn been-here pg-new-go', onclick: () => go() }, 'Добавить');
  const fs = facts[cat.iso2] || [];
  loadPopCities().then(v => { pc = v; if (wrap.isConnected && ui.selected === cat.id) draw(); });
  const same = (a, b) => sameCityPt(a, b, 1e9);
  const reveal = (el) => { const sb = $('#sheet-body'); if (!sb || !el) return; const r = el.getBoundingClientRect(), lim = innerHeight - (sheet.barZone || 82) - 8; if (r.bottom > lim) sb.scrollTo({ top: sb.scrollTop + r.bottom - lim, behavior: rm() ? 'auto' : 'smooth' }); };   // v266: выбранное поле видно над меню
  const pick = (x) => { haptic(); city = city && same(city, x) ? null : { name: x.name, lat: x.lat, lon: x.lon, hint: x.hint }; draw(); city && requestAnimationFrame(() => reveal(when.el)); };
  const search = () => openAdd({ country: cat, only: 'city', onCity: (it) => { city = { name: String(it.name).slice(0, 80), lat: it.lat, lon: it.lon, hint: it.hint }; draw(); requestAnimationFrame(() => reveal(when.el)); } });
  function draw() {
    if (status === 'wish') { box.replaceChildren(...(fs[0] ? [h('div', { class: 'note' }, fs[0])] : [])); sync(); return; }
    const pop = pc ? popFor(pc, cat.iso2) : [], chips = pop.slice(0, 10);
    box.replaceChildren(...[
      sec('Город'),
      city ? h('div', { class: 'row single trip-city' }, h('span', { class: 'lead' }, h('span', { class: 'kind plain' }, ico('pin', 17))),
        h('div', { class: 'main' }, h('div', { class: 't' }, city.name), h('div', { class: 's' }, city.hint || cat.name)),
        h('button', { type: 'button', class: 'link', onclick: () => { haptic(); city = null; draw(); } }, 'Изменить'))
        : h('button', { type: 'button', class: 'search wc-search', onclick: search }, h('span', { class: 'ico', html: svg.search }), h('span', { class: 'ph' }, `Найти город: ${cat.name}`)),
      !city && chips.length ? h('div', { class: 'chips pop-chips' }, chips.map(x => h('button', { type: 'button', onclick: () => pick(x) },
        h('span', { class: 'pl' }, ico('plus', 14, 2.6)), x.name, isCapital(cat.iso2, x) ? h('span', { class: 'cap' }, 'столица') : null))) : null,
      sec('Когда'), when.el, hint,
      h('button', { type: 'button', class: 'btn secondary', onclick: () => {
        if (went || ui.selected !== cat.id) return;
        went = true;
        if (city) { commitVisit(cat, city, null); return; }
        if (!store.addCountry(cat, 'visited', [])) { went = false; return; }
        select(cat.id);
      } }, city ? 'Добавить без даты' : 'Добавить только страну'),
    ].filter(Boolean));
    sync();
  }
  function sync() {
    const need = status !== 'wish' ? [!city && 'город', !when.get() && 'когда были'].filter(Boolean) : [];
    hint.textContent = need.length ? `Выберите ${need.join(' и ')}` : ''; hint.hidden = !need.length;
    btn.disabled = went || need.length > 0; btn.textContent = status === 'wish' ? 'В планы' : 'Добавить';
  }
  let went = false;   // W-164: «Добавить» / «В планы» новой страны срабатывает один раз (двойной тап добавлял поездку дважды)
  function go() {
    if (went) return;
    if (status === 'wish') { went = true; btn.disabled = true; }
    else { const t0 = when.get(); if (!city || !t0) return; went = true; btn.disabled = true; }
    if (status === 'wish') { store.addCountry(cat, 'wish', []); haptic(); syncGlobe(); renderSheet(); renderTiles(); toast(`В планах: ${cat.name}`); maybeFirstRun(); return; }
    const t = when.get(); if (!city || !t) return;
    commitVisit(cat, city, t);
  }
  wrap.append(h('div', { class: 'pg-new-form' }, segBox, box, btn));
  draw();
  return wrap;
}
function countryView(c) {
  const wrap = h('div', { class: 'country-card pg-country' });
  const keys = Object.keys(STATUS);
  const homesHere = store.homesIn(c.id);
  const ph = photos.forCountry(c.id);
  const tr = isTransit(c);
  const head = h('div', { class: 'pc-head' }, h('div', { class: 'pc-fl' }, flagEl(c.iso2, 'l'), h('h1', { class: c.name.length > 16 ? 'long' : null }, c.name)));
  wrap.append(head);
  if (c.status === 'wish') {
    // v212 (Роман, 5A): без «Был | Хочу» и карточки — подзаголовок «В планах · 6 700 км от дома» и одна фиолетовая «✓ Был здесь»
    // (рядом «+ Город», пока городов нет)
    const km = wishKm(c);
    head.append(h('div', { class: 'pc-yr' }, 'В планах' + (km != null ? ` · ${kmText(km)} от\u00A0дома` : '')),
      h('div', { class: 'pc-facts' }, 'Соберите здесь города и\u00A0места, куда хочется'),
      h('div', { class: 'wish-acts' },
        h('button', { type: 'button', class: 'btn been-here', onclick: () => { haptic(); markBeen(c); } }, ico('check', 18, 2.6), 'Был(а) здесь'),
        c.cities.length ? null : h('button', { type: 'button', class: 'btn secondary wish-city', onclick: () => { haptic(); openAdd({ country: c, only: 'city', wish: true }); } }, ico('plus', 16, 2.4), 'Город')));
  } else {
    // v232 (S-008): у транзита — только годы пересадок («2019», «2019–2021»), без «1 поездка»: транзит — не поездка (v230)
    const yt = tr ? (() => { const ys = allYears(c); return ys.length ? (ys.length === 1 ? String(ys[0]) : `${ys[0]}–${ys[ys.length - 1]}`) : ''; })() : countryTripsText(c);
    const b = (v, l) => [h('b', null, v), '\u00A0' + l];
    const items = [];
    if (c.cities.length) items.push(b(c.cities.length, plural(c.cities.length, 'город', 'города', 'городов')));
    if (ph.length) items.push(b(ph.length, 'фото'));
    if (c.places.length) items.push(b(c.places.length, plural(c.places.length, 'место', 'места', 'мест')));
    if (tr) {
      // v212 (Роман, п.3): без пояснения «не входит в счёт стран»
      const city = c.cities.map(x => x.name).join(', ');
      head.append(...[h('div', { class: 'pc-yr' }, city ? `Транзит · пересадка в\u00A0${cityIn(city) || city}` : 'Транзит'), yt ? h('div', { class: 'pc-facts' }, yt) : null].filter(Boolean));   // v213: без «null» у транзита без дат
    } else {
      if (yt) head.append(h('div', { class: 'pc-yr c-years' }, yt));
      if (items.length) head.append(h('div', { class: 'pc-facts meta-line' }, items.map((it, i) => [i ? ' · ' : '', it])));
    }
    // v324 (Роман: «родился здесь должно быть в акценте и выше над жил по хронологии и также в плитке как жил и тихом акценте»):
    // «Родился здесь · [город]» — тот же бейдж, что «Жил в …» (тихий акцент), и выше него; касание — изменить место рождения.
    // v316: без года
    if (store.bornIn(c.id)) head.append(h('button', { type: 'button', class: 'home-badge born-badge', onclick: openBornEditor },
      ico('star', 15, 2.2), h('span', { class: 'hb-t' }, `${bornWord()} здесь`), h('span', { class: 'hb-d' }, store.born.city)));
    // v208 (H1): дом — бейдж «Жил в Ереване · февр. — июнь 2023», касание — изменить дом
    for (const x of homesHere) { const r = homeSpan(x); head.append(h('button', { type: 'button', class: 'home-badge', onclick: () => openHomeEditor(x) },
      ico('home', 15, 2.2), h('span', { class: 'hb-t' }, `${livedWord(x)} в ${cityIn(x.city) || x.city}`), h('span', { class: 'hb-d' }, r.range))); }
  }

  // города
  const addCityBtn = () => { const cat = tr && store.byId.get(c.id); if (cat) openConfirmCountry(cat, 'visited', { transit: true }); else openAdd({ country: c, only: 'city', wish: c.status === 'wish' }); };
  if (c.status !== 'wish' || c.cities.length) {
    wrap.append(secN('Города', c.cities.length, c.cities.length || c.status === 'wish' ? { act: 'Город', onAct: addCityBtn } : {}));
    if (c.cities.length) {
      // v212 (Роман, п.9–10): плитка компактная — без ленты превью; дата слева без рамки: «сен» над «26» (без месяца — «2026»),
      // цветом текста; в подписи — «ещё N поездки · N фото · 70 км от дома»
      // v212 (17А): у городов страны нет ни одной даты — один баннер сверху и тихие строки (без «+ дата поездки» в каждой)
      // v221 (Роман): город-дом (жил или живёт) — без вопроса о дате: годы жизни и есть его дата; баннер — только из-за остальных городов
      const undated = c.status !== 'wish' && c.cities.every(x => !cityTrips(x).length) && c.cities.some(x => !isHomeCity(c, x));
      if (undated) {
        const first = sortedCities(c).find(x => !isHomeCity(c, x));
        wrap.append(h('button', { type: 'button', class: 'nd-banner', onclick: () => { haptic(); tripPicker(c, first); } },
          h('span', { class: 'ic', html: lineSvg('calendar', 20) }), h('span', { class: 'tx' }, 'Добавьте, когда были,\u00A0— у\u00A0городов появятся даты'), h('span', { class: 'chev', html: svg.chev })));
      }
      const list = h('div', { class: 'list city-list tile-k2' + (undated ? ' quiet' : '') });
      for (const x of sortedCities(c)) {
        const { cp, ts } = cityStats(c, x); const t = ts[ts.length - 1], km = homeKm(c, x);
        const home = isHomeCity(c, x), hf = home && c.status !== 'wish' ? homeFrom(home) : null;
        // v232 (приёмка): у транзита — пересадки, не поездки
        const sub = [ts.length > 1 && tr ? `ещё ${ts.length - 1} ${plural(ts.length - 1, 'пересадка', 'пересадки', 'пересадок')}` : null, ts.length > 1 && !tr ? `ещё ${ts.length - 1}\u00A0${plural(ts.length - 1, 'поездка', 'поездки', 'поездок')}` : null, cp.length ? `${cp.length}\u00A0фото` : null, km ? `${km} от\u00A0дома` : null].filter(Boolean).join(' · ');
        const badge = c.status === 'wish' ? h('span', { class: 'ct-lead ct-ico', html: lineSvg('pin', 20) })
          // v221 (Роман: «домик и дата года, с какого живёшь — 84 или 95»): листок города-дома — сверху домик вместо месяца,
          // ниже две последние цифры года, с которого жил или живёт. Поездки в этот город остаются чипами на странице города
          : home ? h('span', { class: 'ct-lead ct-date hm' }, h('span', { class: 'm', html: lineSvg('home', 11, 2.6) }), h('b', null, hf ? String(hf.y).slice(2) : ''))
          : t ? h('span', { class: 'ct-lead ct-date' + (t.m ? '' : ' yo') }, t.m ? h('span', { class: 'm' }, MON3[t.m - 1]) : null, h('b', null, t.m ? String(t.y).slice(2) : String(t.y)))
          // v215 (Роман: «просто без года и без месяца — когда нет даты ещё»): тот же листок календаря 40×44, но пустой —
          // полоса сверху приглушённым акцентом без текста, внутри ничего. Касание листка — окно даты (cityTap: .need-date)
          : h('span', { class: 'ct-lead ct-date blank need-date' }, h('span', { class: 'm' }), h('b'));
        list.append(h('div', { class: 'rowwrap' + (x.name === ui.focusCity ? ' focus' : '') }, h('div', { class: 'row ct-row' },
          h('button', { class: 'main', 'data-city': x.name, onclick: cityTap(c, x) },
            badge,
            h('span', { class: 'ct-txt' }, h('span', { class: 't' }, x.name, home ? h('small', null, homeIsNow(home) ? 'дом' : 'жил(а)') : null), sub ? h('span', { class: 's' }, sub) : (t || home || c.status === 'wish' || undated ? null : h('span', { class: 's need-date' }, '+ дата поездки')))),
          h('button', { class: 'ibtn', onclick: () => cityMenu(c, x), html: svg.dots }))));
      }
      wrap.append(list);
    } else {
      // v209: страна без городов — что будет и что сделать; ниже — популярные города страны (одно касание → когда были → точка на карте)
      const pop = h('div', { class: 'list pc-pop', hidden: true });
      // v213 (Роман, п.2): старый транзит без города — подсказка добавить город пересадки и дату
      if (tr) wrap.append(h('div', { class: 'pc-empty tr-hint' },
        h('span', { class: 'ei', html: actIco('plane') }),
        h('h4', null, 'Где была пересадка?'),
        h('p', null, 'Добавьте город пересадки (аэропорт или город) и\u00A0когда это было\u00A0— на\u00A0карте появится точка.'),
        h('button', { type: 'button', class: 'btn pc-addcity', onclick: () => { haptic(); addCityBtn(); } }, ico('plus', 16, 2.4), 'Город и\u00A0дата')));
      else wrap.append(h('div', { class: 'pc-empty' },
        h('span', { class: 'ei', html: lineSvg('pin', 24) }),
        h('h4', null, 'Пока ни одного города'),
        h('p', null, 'Добавьте город\u00A0— на\u00A0карте появится точка, а\u00A0здесь даты, фото и\u00A0заметки.'),
        h('button', { type: 'button', class: 'btn pc-addcity', onclick: () => { haptic(); addCityBtn(); } }, ico('plus', 16, 2.4), 'Добавить город')), pop);
      if (c.status !== 'wish' && !tr) loadPopCities().then(pc => {
        const ps = popFor(pc || {}, c.iso2).slice(0, 6); if (!ps.length || !pop.isConnected) return;
        pop.hidden = false;
        pop.before(h('div', { class: 'pc-poph' }, 'Популярные города'));
        pop.append(...ps.map(p => h('button', { type: 'button', class: 'row pc-poprow', onclick: () => { haptic(); addCityDated(c, p); } },
          h('span', { class: 'lead', html: lineSvg('pin', 20) }), h('div', { class: 'main' }, h('div', { class: 't' }, p.name), isCapital(c.iso2, p) ? h('div', { class: 's' }, 'столица') : null),
          h('span', { class: 'chev', html: lineSvg('plus', 18, 2.4) }))));
      });
    }
  }

  // места. v211 (Роман): места живут в городе — на странице страны блока нет; добавляются на странице города.
  // Остались только старые места без города (иначе их не увидеть) — списком «Места без города», без «+ Место»
  // «Хочу» — как было: места страны и «+ Место» (там места и есть план поездки)
  const wish = c.status === 'wish';
  const loose = wish ? c.places : c.places.filter(p => !p.city || !c.cities.some(x => x.name === p.city));
  if (wish) wrap.append(secN('Места', loose.length, { act: 'Место', onAct: () => openPlaceEditor(c) }));
  if (wish && !loose.length) wrap.append(h('div', { class: 'note' }, 'Кафе, виды, музеи\u00A0— всё, что хочется запомнить или посоветовать другу.'));
  if (loose.length) {
    if (!wish) wrap.append(secN(c.cities.length ? 'Места без города' : 'Места', loose.length));
    const list = h('div', { class: 'list' });
    for (const p of [...loose].sort(byName)) {
      list.append(h('button', { class: 'row', onclick: () => openPlaceEditor(c, p) }, h('span', { class: 'lead' }, placeDot()),
        h('div', { class: 'main' }, h('div', { class: 't' }, p.name), [p.city, p.note].some(Boolean) ? h('div', { class: 's' }, [p.city, p.note].filter(Boolean).join(', ')) : null),
        h('span', { class: 'chev', html: svg.chev })));
    }
    wrap.append(list);
  }
  wrap.append(countryActs(c));
  return wrap;
}
// дом в этом городе (история домов) — бейдж «дом» / «жил» у плитки и белая точка на карте
function isHomeCity(c, x) { return store.homesIn(c.id).find(hm => Number.isFinite(hm.lat) && hm.city.toLowerCase()===x.name.toLowerCase() && distanceKm(hm,x)<20) || (store.isHome(x) ? store.currentHome || { to: null } : null); }

// v74: страна из «Хочу» → «Был»: годы поездок (можно без года), страна загорается; из «Планов» — переходим в «Страны»
function markBeen(c) {
  // v200: «Был здесь» — то же окно «Новая поездка»: город и год с месяцем (страна «Хочу» становится «Был»)
  const cat = store.byId.get(c.id); if (cat) openConfirmCountry(cat, 'visited');
}

// Лента фото в карточке: сразу превью (420 px), большое фото — только для кадра на экране.
// 12 полных фото по ~10 МБ в памяти каждое на iPhone выталкивали приложение.
// v211: фото нажимаются и с клавиатуры; наблюдатель хранится у ленты (box._io) и отключается, когда ленту убирают
function heroCover(list) {
  const n = list.length;
  const imgs = list.slice(0, 12).map((p, i) => {
    const im = h('img', { src: photos.thumbURL(p.id), alt: '', tabindex: '0', onclick: () => openViewer(list, i) });
    im.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openViewer(list, i); } });
    return im;
  });
  const box = h('div', { class: 'cover hero' + (n === 1 ? ' single' : '') }, imgs);
  if (!('IntersectionObserver' in window)) { if (imgs[0]) photos.fullSrc(imgs[0], list[0].id); return box; }
  const io = box._io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); const i = imgs.indexOf(e.target); photos.fullSrc(e.target, list[i].id); } }, { root: box, threshold: 0.3 });
  imgs.forEach(im => io.observe(im));
  return box;
}

// ——— страница города (v209): «‹ Армения», название, даты чипами (касание — поправить, «+» — ещё поездка), лента фото «1 / 10»,
// «+ Фото», места, заметка (пишется прямо на странице), «Советы другу», «Удалить город».
// v211 (Роман): «⋯» вверху нет — переименовать касанием по названию; бейдж «Жил здесь · февр. — июнь 2023»; «N км от дома»;
// «Места» над «Заметкой»; «Добавить фото» — пилюля «+ Фото» в заголовке раздела
function openCity(c, x) {
  haptic();
  ui.focusCity = x.name; ui.cityView = x.name;
  flyToCity(x); renderSheet();
}
function cityView(c, x, ent) {
  const wrap = h('div', { class: 'pg-city-in' });
  const cp = photos.forCity(c.id, x.name);
  const ts = c.status === 'wish' ? [] : cityTrips(x);
  const head = h('div', { class: 'city-head py-head' },
    h('button', { type: 'button', class: 'city-country', onclick: navBack }, flagEl(c.iso2, 's'), h('span', null, c.name)),
    h('h1', null, h('button', { type: 'button', class: 'py-rename', onclick: () => { haptic(); renameCity(c, x); } }, x.name)));
  wrap.append(head);
  // v212 (Роман, п.5): порядок как у страны — сначала даты (чипы поездок), потом бейдж «Жил здесь …»
  const hm = isHomeCity(c, x);
  if (c.status !== 'wish') {
    if (ts.length) {
      head.append(h('div', { class: 'py-dates' },
        ts.map((t, i) => h('button', { type: 'button', class: 'dch', onclick: () => { haptic(); tripPicker(c, x, i); } }, tripShort(t))),
        h('button', { type: 'button', class: 'dch add', onclick: () => { haptic(); tripPicker(c, x); }, html: lineSvg('plus', 16, 2.4) })));
    } else if (!hm) head.append(askDateCard(c, x));   // v212 (7A): одна карточка-вопрос: подсказка «Июнь 2012? как Рим — Да» и «Другая дата ›»
  }
  // v221 (Роман): у города-дома дата не обязательна — вопроса «Когда вы здесь были?» нет, годы жизни в бейдже и есть его дата
  if (hm && hm.city) { const r = homeSpan(hm); head.append(h('button', { type: 'button', class: 'home-badge py-home', onclick: () => openHomeEditor(hm) },
    ico('home', 15, 2.2), h('span', { class: 'hb-t' }, `${livedWord(hm)} здесь`), r.range ? h('span', { class: 'hb-d' }, r.range) : null)); }
  // v212 (Роман, п.11): «N км от дома» — у всех городов, кроме самого дома (у него бейдж); дом не задан — не пишем
  const km = homeKm(c, x);
  // v213 (Роман, п.4): сначала «N км от дома», потом «N фото»
  const meta = [km ? `${km} от дома` : null, cp.length ? [h('b', null, cp.length), ' фото'] : null].filter(Boolean);
  if (meta.length) head.append(h('div', { class: 'city-meta' }, meta.map((m, i) => [i ? ' · ' : '', m])));

  const input = h('input', { type: 'file', accept: 'image/*', multiple: true, style: 'display:none', onchange: (e) => addPhotosTo(c, x, e.target.files) });
  wrap.append(input);
  if (cp.length) {
    // v208 (G3): лента — крупные кадры листаются вбок, счётчик «1 / 10»; касание — фото на весь экран.
    // v211: та же лента между перестройками страницы (список фото не поменялся) — большие кадры заново не декодируются
    const key = cp.map(p => p.id).join();
    let lane = ent && ent.lane && ent.lane.key === key ? ent.lane.el : null;
    if (!lane) {
      if (ent && ent.lane) ent.lane.el.querySelector('.cover')?._io?.disconnect();
      const box = heroCover(cp), cnt = h('span', { class: 'g-count' }, `1 / ${cp.length}`);
      box.addEventListener('scroll', () => { const f = box.firstElementChild; const w = f ? f.getBoundingClientRect().width + 8 : 1; cnt.textContent = `${Math.min(cp.length, Math.round(box.scrollLeft / w) + 1)} / ${cp.length}`; }, { passive: true });
      lane = h('div', { class: 'g-lane' }, box, cnt);
      if (ent) ent.lane = { key, el: lane };
    }
    wrap.append(secN('Фото', cp.length, { act: 'Фото', onAct: () => input.click() }), lane);
  } else {
    if (ent && ent.lane) { ent.lane.el.querySelector('.cover')?._io?.disconnect(); ent.lane = null; }
    wrap.append(h('button', { type: 'button', class: 'photo-slot py-phempty', onclick: () => input.click() }, h('span', { class: 'ei', html: lineSvg('camera', 24) }), h('b', null, 'Добавить фото'), h('span', null, 'Первое фото станет обложкой города, остальные — лентой.')));
  }

  // v212 (Роман, п.6–8): «Места» в городе убраны (старые места стали заметками). Заметки — плитками: текст и мелко дата;
  // «+ Заметка» — пилюля в заголовке «Заметки N» (как «+ Фото»); касание плитки — полноэкранный редактор; смахивание влево — «Удалить»
  const ns = store.notes(c.id, x.name);
  wrap.append(secN('Заметки', ns.length, { act: 'Заметка', onAct: () => openNoteEditor(c, x, null) }));
  if (ns.length) wrap.append(h('div', { class: 'nt-list' }, ns.map(n => noteTile(c, x, n))));
  else wrap.append(h('button', { type: 'button', class: 'nt-empty', onclick: () => openNoteEditor(c, x, null) }, 'С кем были, где остановились, что запомнилось'));
  wrap.append(cityActs(c, x));
  return wrap;
}
// pD: «карточка места» — на шаре «Паспорт» вблизи (k > 25) у вашего города, ближайшего к середине кадра (не дальше 110 pt):
// флаг, город, страна, годы поездок и расстояние от дома. Без новых данных — всё из ваших записей. Подписи атласа её обходят
// pK (ревью pJ: подсказка вспыхивала посреди щипка): решение «показать / спрятать» — только когда пальцев на шаре нет,
// с гистерезисом (появляется с k 25, уходит ниже k 23); пока пальцы на шаре — держится решение последнего покоя; проявление — 200 мс по времени
const PCH = { card: null, on: false, t: 0 };
// W-189: зазор от тела пина до середины белого кольца выбора — как был у «Круга со страной» Среднего (кольцо 16, флаг 10,1)
const RING_GAP = 5.9;
function pickPlaceCard() {
  globe._card = null; globe.hideLabel = null; globe._cardBox = null; globe._ring = null;
  if (!passMode() || globe.noPins || globe.pinIntro || pathState || PC.open) { PCH.on = false; PCH.card = null; return; }
  if (globe.interacting) { if (PCH.on && PCH.card) { globe._card = PCH.card; globe.hideLabel = PCH.card.x.name; } return; }
  if (globe.k < (PCH.on ? 23 : 25)) { PCH.on = false; PCH.card = null; return; }
  let best = null, bd = 110;
  for (const c of store.all) {
    if (c.status === 'wish' || !c.cities) continue;
    for (const x of c.cities) {
      if (!Number.isFinite(x.lat)) continue;
      const q = globe.project(x.lon, x.lat); if (!q.visible) continue;
      const d = Math.hypot(q.x - globe.cx, q.y - globe.cy) + (x.name === c.name && c.cities.length === 1 ? 24 : 0);   // город-государство уступает соседу (Рим, а не Ватикан)
      if (d < bd) { bd = d; best = { c, x }; }
    }
  }
  if (!best) { PCH.on = false; PCH.card = null; return; }
  if (!PCH.on || !PCH.card || PCH.card.x !== best.x) PCH.t = performance.now();
  PCH.on = true; PCH.card = best;
  globe._card = best; globe.hideLabel = best.x.name;
}
function drawPlaceCard(ctx) {
  const best = globe._card; if (!best || !passMode()) return;
  const a = Math.min(1, (performance.now() - PCH.t) / 200); if (a < 1) globe.dirty = true;   // pK: проявление по времени, не по k   // pG: подсказка места — только у предела k 18 (не полупрозрачной на k 16) if (a <= 0.02) return;
  const { c, x } = best, q = globe.project(x.lon, x.lat), ts = cityTrips(x), ys = [...new Set(ts.map(t => t.y).filter(Boolean))].sort();
  const km = homeKm(c, x);
  const sub = [c.name !== x.name ? c.name : null, ys.length ? (ys.length > 2 ? `${ys[0]}–${ys[ys.length - 1]}` : ys.join(', ')) : null, ts.length > 1 ? `${ts.length} ${plural(ts.length, 'поездка', 'поездки', 'поездок')}` : null, km ? km + ' от дома' : null].filter(Boolean).join(' · ');
  const F = 'Manrope, -apple-system, system-ui, sans-serif', ACC = TH.globe.scheme.ownA || '#9B6BFF';
  ctx.save(); ctx.globalAlpha = a;
  // точка карточки подсвечена кольцом акцента
  // W-189 (Роман 20.12: «Кажется при увеличении Пины не попадают в круг - пины нельзя уменьшать»): если в точке карточки стоит пин
  // страны (город — столица), кольцо охватывает видимое тело пина (markBody): центр — центр тела (у капли и булавки он выше острия),
  // радиус — тело + тот же зазор, что у «Круга со страной» Среднего (было: кольцо 16 вокруг острия — капля торчала вверх, булавке велико).
  // Пин не меняется. Обычная точка города — кольцо 16, как было
  const pin = (globe._drawnPins || []).find(d => d.tip && Math.abs(d.tip[0] - q.x) < 1.5 && Math.abs(d.tip[1] - q.y) < 1.5);
  const [rdy, rb] = pin ? markBody(markShape(), pin.tip[2]) : [0, 16 - RING_GAP], rx = q.x, ry = q.y - rdy, rr = rb + RING_GAP;
  ctx.beginPath(); ctx.arc(rx, ry, rr, 0, 7); ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(4,5,8,0.55)'; ctx.stroke(); ctx.lineWidth = 2.2; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
  globe._ring = [rx, ry, rr];   // W-189: для tests/ui_pin_ring.py (сверка с отрисовкой)
  ctx.font = `700 16px ${F}`; const w1 = ctx.measureText(x.name).width;
  ctx.font = `500 12px ${F}`; const w2 = ctx.measureText(sub).width;
  const W = Math.min(globe.w - 32, Math.max(w1, w2) + 70), H = 58, T = 10;
  let bx = Math.max(16, Math.min(globe.w - 16 - W, q.x - W / 2)), by = ry - rr - 8 - T - H, up = true;   // W-189: хвостик — в 8 px над кольцом (было q.y − 24 при кольце 16)
  const av = globe.avoid || [];
  if (by < 60 || av.some(b => !(bx + W < b[0] || bx > b[2] || by + H < b[1] || by > b[3]))) { by = ry + rr + 8 + T; up = false; }   // сверху тесно — под точкой
  // карточка с хвостиком-треугольником к точке (одна фигура)
  const tx = Math.max(bx + 22, Math.min(bx + W - 22, q.x)), r = 16, p = new Path2D();
  p.moveTo(bx + r, by); 
  if (!up) { p.lineTo(tx - T, by); p.lineTo(tx, by - T); p.lineTo(tx + T, by); }
  p.lineTo(bx + W - r, by); p.arcTo(bx + W, by, bx + W, by + r, r); p.lineTo(bx + W, by + H - r); p.arcTo(bx + W, by + H, bx + W - r, by + H, r);
  if (up) { p.lineTo(tx + T, by + H); p.lineTo(tx, by + H + T); p.lineTo(tx - T, by + H); }
  p.lineTo(bx + r, by + H); p.arcTo(bx, by + H, bx, by + H - r, r); p.lineTo(bx, by + r); p.arcTo(bx, by, bx + r, by, r); p.closePath();
  if (a >= 0.99) { ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 6; }   // iOS: тень с прозрачностью рисуется мимо globalAlpha
  ctx.fillStyle = 'rgba(20,20,28,0.94)'; ctx.fill(p); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1; ctx.stroke(p);
  if (!flagCircle(ctx, c.iso2, bx + 29, by + H / 2, 15)) { ctx.font = `22px ${F}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(flag(c.iso2), bx + 29, by + H / 2); }
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = `700 16px ${F}`; ctx.fillStyle = '#F4F6FA'; ctx.fillText(x.name, bx + 54, by + 25);
  ctx.font = `500 12px ${F}`; ctx.fillStyle = 'rgba(200,208,224,0.8)'; ctx.fillText(sub, bx + 54, by + 43, W - 66);
  ctx.restore();
  if (globe._boxes) globe._boxes.push([bx, by - (up ? 0 : T), bx + W, by + H + (up ? T : 0)].map(Math.round));
  globe._cardBox = [bx, by - (up ? 0 : T), bx + W, by + H + (up ? T : 0)];   // pL: под карточкой места реку гасим (geo10.drawRivers)
}
// v212: расстояние от нынешнего дома до города — «70 км»; сам дом (бейдж «Живу здесь») и дом не задан — null
function homeKm(c, x) {
  const home0 = store.data.home; if (!home0 || !Number.isFinite(x.lat) || !Number.isFinite(home0.lat)) return null;
  const hm = isHomeCity(c, x); if (hm && homeIsNow(hm)) return null;
  const km = distanceKm(x, home0); return km >= 5 ? kmText(km) : null;
}
// v212 (7A): город без даты — одна карточка: «Когда вы здесь были?», подсказка «Июнь 2012 · как Рим и Флоренция — Да», «Другая дата ›»
function askDateCard(c, x) {
  const sg = suggestTrip(c, x);
  return h('div', { class: 'ask-date' },
    h('div', { class: 'ad-h' }, ico('calendar', 18), h('span', null, 'Когда вы здесь были?')),
    sg ? h('button', { type: 'button', class: 'ad-sg', onclick: () => { haptic(); store.setCityTrips(c.id, x.name, [sg.t]); toast(`Поездка добавлена: ${fmtTrip(sg.t)}`); } },
      h('span', { class: 'tx' }, h('b', null, cap(fmtTrip(sg.t))), h('span', null, sg.n.length ? `как ${andList(sg.n.slice(0, 2))}` : 'год поездки в страну')), h('span', { class: 'ok' }, 'Да')) : null,
    h('button', { type: 'button', class: 'ad-other', onclick: () => { haptic(); tripPicker(c, x); } }, h('span', null, sg ? 'Другая дата' : 'Выбрать дату'), h('span', { class: 'chev', html: svg.chev })));
}
// ——— v212: заметка — плитка: текст (до 8 строк); v213 (п.1) — без даты (дата создания — только в шапке редактора). Касание — редактор; смахивание влево открывает красную
// «Удалить» справа (как в Telegram и iOS), полное смахивание — удаляет сразу; тост «Заметка удалена · Отменить».
// Жест плитки не запускает «назад» страницы (тот — только от левого края и вправо) и не мешает вертикальной прокрутке
const noteDate = (at) => { if (!at) return ''; const d = new Date(at); return `${d.getDate()} ${MON_G[d.getMonth()]} ${d.getFullYear()}`; };
const NT = { open: null };
function noteTile(c, x, n) {
  const del = h('button', { type: 'button', class: 'nt-del', tabindex: '-1' }, h('span', null, 'Удалить'));
  const tile = h('div', { class: 'nt-tile', tabindex: '0' },
    h('div', { class: 'nt-t' }, n.text));   // v213 (Роман, п.1): без даты в плитке
  const wrap = h('div', { class: 'nt-wrap', 'data-id': n.id }, del, tile);
  const OPEN = 88;
  let st = null, tx = 0;
  const setX = (v, anim) => {
    tx = v; tile.style.transition = anim && !rm() ? 'transform .26s cubic-bezier(.32,.72,0,1)' : 'none';
    tile.style.transform = v ? `translateX(${v.toFixed(1)}px)` : '';
    del.style.transition = tile.style.transition.replace('transform', 'width');
    del.style.width = (v < 0 ? -v + 16 : 0) + 'px'; del.classList.toggle('full', -v > wrap.offsetWidth * 0.55);
    wrap.classList.toggle('open', v < 0);
  };
  const close = (anim = true) => { setX(0, anim); if (NT.open === api) NT.open = null; };
  const api = { close, wrap };
  const remove = () => {
    if (NT.open === api) NT.open = null;
    const W = wrap.offsetWidth; setX(-W, true); del.classList.add('full');
    wrap.style.height = wrap.offsetHeight + 'px';
    setTimeout(() => { wrap.classList.add('gone'); wrap.style.height = '0px'; }, rm() ? 0 : 180);
    setTimeout(() => {
      const was = store.deleteNote(c.id, x.name, n.id); if (!was) return;
      haptic();
      toastAction('Заметка удалена', 'Отменить', () => { if (store.restoreNote(c.id, x.name, was)) { haptic(); toast('Возвращено'); } }, 6000);
    }, rm() ? 0 : 400);
  };
  del.addEventListener('click', (e) => { e.stopPropagation(); remove(); });
  tile.addEventListener('click', () => {
    if (st && st.moved) return;
    if (NT.open && NT.open !== api) { NT.open.close(); return; }   // открыта другая — сначала закрыть её
    if (tx < 0) { close(); return; }
    haptic(); openNoteEditor(c, x, n);
  });
  tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openNoteEditor(c, x, n); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); } });
  tile.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { st = null; return; }
    const t = e.touches[0];
    if (NT.open && NT.open !== api) NT.open.close();
    st = { x: t.clientX, y: t.clientY, x0: tx, lock: 0, moved: false, v: 0, lt: e.timeStamp, lx: t.clientX };
  }, { passive: true });
  tile.addEventListener('touchmove', (e) => {
    if (!st || e.touches.length !== 1) return;
    const t = e.touches[0], dx = t.clientX - st.x, dy = t.clientY - st.y;
    if (!st.lock) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      // по горизонтали и влево (или открытая плитка — в любую сторону); иначе — обычная прокрутка страницы
      st.lock = Math.abs(dx) > Math.abs(dy) * 1.2 && (dx < 0 || st.x0 < 0) ? 1 : -1;
      if (st.lock < 0) { st = null; return; }
      st.moved = true; NT.open = api;
    }
    e.preventDefault(); e.stopPropagation();
    const now = e.timeStamp, v = (t.clientX - st.lx) / Math.max(1, now - st.lt); st.v = v * 0.6 + st.v * 0.4; st.lt = now; st.lx = t.clientX;
    let v2 = Math.min(0, st.x0 + dx);
    setX(v2, false);
  }, { passive: false });
  const end = () => {
    if (!st) return;
    const s0 = st; setTimeout(() => { if (st === s0) st = null; }, 0);
    if (s0.lock !== 1) return;
    const W = wrap.offsetWidth;
    if (-tx > W * 0.55 || (s0.v < -1.2 && -tx > OPEN)) { remove(); return; }
    if (-tx > 40 && s0.v < 0.4) { setX(-OPEN, true); NT.open = api; } else close();
  };
  tile.addEventListener('touchend', end); tile.addEventListener('touchcancel', end);
  return wrap;
}
// ——— v212 (Роман, п.7–8): полноэкранный редактор заметки — въезжает справа; сверху «Отмена» и «Готово», ниже большое поле,
// курсор сразу (фокус — прямо в обработчике касания, иначе iOS не откроет клавиатуру). Экран — ровно видимая часть
// (visualViewport): клавиатура iPhone поле не закрывает, оно на всю высоту над ней. Черновик пишется по ходу (~400 мс)
// и при уходе в фон; приложение выгрузили с открытым редактором — при запуске черновик сохраняется заметкой.
// «Готово» с пустым текстом: новая заметка не создаётся, старая — удаляется (с «Отменить»)
const NOTE_DRAFT = 'world-note-draft';
let noteEdOpen = null;
function openNoteEditor(c, x, n) {
  if (noteEdOpen) return;
  const cid = c.id, city = x.name, nid = n ? n.id : null, v0 = n ? n.text : '';
  const ta = h('textarea', { class: 'ned-ta', maxlength: 4000, placeholder: 'С кем были, где остановились, что запомнилось…', enterkeyhint: 'enter', autocapitalize: 'sentences' });
  ta.value = v0;
  const done = h('button', { type: 'button', class: 'ned-done' }, 'Готово');
  const cancel = h('button', { type: 'button', class: 'ned-cancel' }, 'Отмена');
  const root = h('div', { id: 'note-ed', class: 'ned' },
    h('div', { class: 'ned-bar' }, cancel, h('div', { class: 'ned-ttl' }, h('b', null, n ? 'Заметка' : 'Новая заметка'), h('span', null, [city, n && n.at ? noteDate(n.at) : null].filter(Boolean).join(' · '))), done),
    h('div', { class: 'ned-body' }, ta));
  document.body.append(root);
  const prevFocus = document.activeElement;
  // iOS открывает клавиатуру, только если фокус поставлен прямо в обработчике касания
  try { ta.focus({ preventScroll: true }); } catch { ta.focus(); }
  try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch { }
  const vv = window.visualViewport;
  const fit = () => {
    const H = vv ? vv.height : innerHeight, T = vv ? vv.offsetTop : 0;
    root.style.height = Math.round(H) + 'px'; root.style.top = Math.round(T) + 'px';
    root.classList.toggle('kb', !!vv && innerHeight - H > 80);
  };
  fit();
  if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
  addEventListener('resize', fit);
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('show')));
  let tm = 0;
  const draft = () => { clearTimeout(tm); try { if (ta.value.trim() !== v0.trim()) localStorage.setItem(NOTE_DRAFT, JSON.stringify({ cid, city, nid, text: ta.value, t: Date.now() })); else localStorage.removeItem(NOTE_DRAFT); } catch { } };
  ta.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(draft, 400); });
  const onHide = () => { if (document.visibilityState === 'hidden') draft(); };
  document.addEventListener('visibilitychange', onHide); addEventListener('pagehide', draft);
  const shut = () => {
    if (!noteEdOpen) return; noteEdOpen = null;
    clearTimeout(tm); try { localStorage.removeItem(NOTE_DRAFT); } catch { }
    if (vv) { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); }
    removeEventListener('resize', fit); document.removeEventListener('visibilitychange', onHide); removeEventListener('pagehide', draft); removeEventListener('keydown', onKey, true);
    try { ta.blur(); } catch { }
    root.classList.remove('show'); setTimeout(() => root.remove(), rm() ? 0 : 320);
    try { prevFocus && prevFocus.isConnected && prevFocus.focus({ preventScroll: true }); } catch { }
  };
  const save = () => {
    if (noteEdOpen !== api) return;   // W-164: редактор уже закрыт — второй тап по «Готово» не добавляет вторую заметку
    const v = ta.value.trim();
    haptic();
    // v318 (Роман: «Нет места — откатывать изменение»): сначала запись, потом закрытие. Не записалось — редактор остаётся
    // открытым с текстом (и черновик не стирается), на экране — сообщение «не хватает места»; раньше редактор закрывался до записи
    if (!n) { if (v && !store.addNote(cid, city, v) && store.city(cid, city)) return; shut(); if (v) toast('Заметка добавлена'); return; }
    if (!v) {   // пустой текст — заметка удаляется
      shut();
      const was = store.deleteNote(cid, city, nid);
      if (was) toastAction('Заметка удалена', 'Отменить', () => { if (store.restoreNote(cid, city, was)) { haptic(); toast('Возвращено'); } }, 6000);
      return;
    }
    if (v !== v0.trim()) { if (!store.setNote(cid, city, nid, v) && store.notes(cid, city).some(o => o.id === nid)) return; shut(); toast('Заметка сохранена'); }
    else shut();
  };
  const soft = () => { if (ta.value.trim() !== v0.trim()) actionSheet('Не сохранять изменения?', [['Не сохранять', shut, 'danger discard']], { cancel: 'Продолжить' }); else shut(); };
  const onKey = (e) => { if (e.key === 'Escape' && !$('.modal.top')) { e.preventDefault(); e.stopImmediatePropagation(); soft(); } };
  addEventListener('keydown', onKey, true);
  done.addEventListener('click', save); cancel.addEventListener('click', soft);
  const api = noteEdOpen = { root, ta, save, soft, shut };
  return noteEdOpen;
}
// черновик от выгруженного редактора — сохранить заметкой (новая — добавить, старая — заменить текст)
function restoreNoteDraft() {
  let d = null; try { d = JSON.parse(localStorage.getItem(NOTE_DRAFT) || 'null'); } catch { }
  const drop = () => { try { localStorage.removeItem(NOTE_DRAFT); } catch { } };
  if (!d || typeof d.text !== 'string' || !d.text.trim() || !store.city(d.cid, d.city)) { drop(); return; }
  const ok = d.nid && store.notes(d.cid, d.city).some(o => o.id === d.nid) ? store.setNote(d.cid, d.city, d.nid, d.text) : !!store.addNote(d.cid, d.city, d.text);
  if (!ok) return;   // v318: не записалось (нет места) — черновик остаётся до следующего запуска, сообщение уже на экране
  drop();
  setTimeout(() => toast(`Заметка сохранена: ${d.city}`), 1500);
}

// ——— v209: окно даты «Когда вы здесь были?» — год (лента), потом месяц (сетка 12), «Не помню месяц»; подсказка по соседним городам
// страны («Июнь 2012 — как Рим и Флоренция — Да»). Данные — city.trips [{ y, m | null }] (v202), через store.setCityTrips
function suggestTrip(c, x) {
  const m = new Map();
  for (const o of c.cities) if (o !== x) for (const t of cityTrips(o)) { const k = tripKey(t); if (!m.has(k)) m.set(k, { t, n: [] }); m.get(k).n.push(o.name); }
  if (!m.size) { const ys = (c.years || []).filter(Number.isInteger); return ys.length ? { t: { y: Math.max(...ys), m: null }, n: [] } : null; }
  return [...m.values()].sort((a, b) => b.n.length - a.n.length || tripCmp(b.t, a.t))[0];
}
function journeyCount(rows) {return new Set(rows.map(t=>t.journey||t)).size}
function editJourney(city,current) {
  const candidates=store.counted.flatMap(c=>c.cities.flatMap(x=>cityTrips(x).map(t=>({c,x,t}))))
    .sort((a,b)=>tripCmp(b.t,a.t));
  const source=candidates.find(r=>r.x===city&&tripKey(r.t)===tripKey(current));
  if(!source)return;
  const selected=new Set([source]), box=h('div',{class:'rl-list'});
  const save=()=>{
    const groups=new Set([...selected].map(r=>r.t.journey).filter(Boolean));
    const batch=candidates.filter(r=>selected.has(r)||groups.has(r.t.journey));
    if(batch.length<2)return;
    if(store.linkVisits(batch)){m.close();toast('Посещения объединены в одну поездку')}
  };
  const m=modal({title:'Одна поездка',left:'Назад',right:'Сохранить',full:true,onRight:save,
    content:[h('p',{class:'note'},'Выберите посещения одной поездки. Даты сохранятся. Если выбрать часть другой поездки, она присоединится целиком.'),
      h('button',{class:'btn secondary',onclick:()=>{if(store.linkVisits([source],true)){m.close();toast('Посещение выделено в отдельную поездку')}}},'Выделить в отдельную поездку'),box]});
  const submit=m.root.querySelector('.mh .r');submit.disabled=true;
  for(const r of candidates){
    const locked=r===source||!!(current.journey&&r.t.journey===current.journey);
    const check=h('input',{type:'checkbox',checked:locked,disabled:locked,onchange:()=>{
      if(check.checked)selected.add(r);else selected.delete(r);submit.disabled=selected.size<2;
    }});
    box.append(h('label',{class:'rl-row'},check,flagEl(r.c.iso2),h('span',null,r.x.name),h('b',null,fmtTrip(r.t))));
  }
}
function tripPicker(c, x, idx = -1) {
  const ts = cityTrips(x), cur = idx >= 0 ? ts[idx] || null : null;
  const sg0 = cur ? null : suggestTrip(c, x), sg = sg0 && !ts.some(t => tripKey(t) === tripKey(sg0.t)) ? sg0 : null;
  datePick({ link:cur?()=>editJourney(x,cur):null,title: cur ? 'Изменить поездку' : undefined, sub: `${x.name}, ${c.name}`, cur, sg, only: !!cur && ts.length === 1,
    // v211: та же дата ещё раз — не сливаем молча, а говорим (окно остаётся открытым)
    dup: (t) => !cur && ts.some(o=>o.y===t.y&&o.m===t.m),
    onSave: (t) => { const a = ts.slice(); if (cur) a[idx] = cur.y===t.y&&cur.m===t.m?cur:{...cur,...t,visit:cur.visit||crypto.randomUUID()}; else a.push({...t,visit:crypto.randomUUID()}); store.setCityTrips(c.id, x.name, a); toast(`${cur ? 'Поездка изменена' : 'Поездка добавлена'}: ${fmtTrip(t)}`); },
    // дата у города обязательна (v204): последнюю поездку не удаляем — только поправить. v211: «Отменить» в тосте
    onDel: cur ? () => { store.setCityTrips(c.id, x.name, ts.filter((_, i) => i !== idx));
      toastAction('Поездка удалена', 'Отменить', () => { if (store.city(c.id, x.name)) { store.setCityTrips(c.id, x.name, ts); haptic(); toast('Возвращено'); } }); } : null });
}
// популярный город из пустой страны: когда были → город с датой, точка на карте
function addCityDated(c, p) {
  datePick({ sub: `${p.name}, ${c.name}`, sg: suggestTrip(c, null), onSave: (t) => {
    const nm = store.addCity(c.id, { name: p.name, lat: p.lat, lon: p.lon, trips: [t] }, 'visited') || p.name;
    ui.focusCity = nm; renderSheet();
    if (GA && !rm()) pendingDrop = { country: c.id, city: nm, at: performance.now() };
    toast(`${nm} на\u00A0карте · ${fmtTrip(t)}`);
  } });
}
// quick (v231, окно «+»): касание по месяцу сразу сохраняет — без «Сохранить»
function datePick({ link, undated, title = 'Когда вы здесь были?', sub, cur, pre, sg, only, dup, onSave, onDel, quick = false }) {
  // v211: месяц касанием выбирается, сохраняет — явная главная «Сохранить»; «Не помню месяц» — тихая вторичная; будущих месяцев нет;
  // выбранный год — светлой плашкой (не цветом главной кнопки)
  // v316 (Роман: «дата рождения не нужна»): нижний год шкалы — FIRST_YEAR (или год уже записанной поездки), без года рождения
  const hi = nowYear(), nowM = new Date().getMonth() + 1, lo = Math.min(FIRST_YEAR, cur ? cur.y : hi, sg ? sg.t.y : hi);
  // pre — уже выбранная дата новой поездки (окно «Новая поездка»): открыть на ней, но это не правка
  const p0 = cur || pre || null;
  let y = p0 ? p0.y : sg ? sg.t.y : hi, mo = p0 ? p0.m || null : null, m = null, done = false;
  const save = (t) => {
    if (done) return;
    if(dup&&dup(t)){
      confirmBox('Ещё одно посещение?', 'На этот период уже есть запись. Добавить отдельный визит?', 'Добавить',()=>{
        if(done)return;
        done=true;m.close();onSave({...t,visit:crypto.randomUUID()});
      });return;
    }
    done = true; haptic(); m.close(); setTimeout(() => onSave(t), 60);
  };
  const okBtn = h('button', { type: 'button', class: 'btn dp2-save', onclick: () => { if (mo || cur) save({ y, m: mo }); } }, 'Сохранить');
  const sync = () => {
    if (mo && y === hi && mo > nowM) mo = null;
    [...mons.children].forEach((b, i) => { const off = y === hi && i + 1 > nowM; b.disabled = off; b.classList.toggle('on', mo === i + 1); });
    okBtn.disabled = !(mo || cur);
  };
  const yrs = h('div', { class: 'dp2-yrs' }, range(lo, hi).reverse().map(v =>
    h('button', { type: 'button', class: v === y ? 'on' : null, 'data-y': v, onclick: (e) => {
      y = v; haptic(); for (const b of yrs.children) { const on = b === e.currentTarget; b.classList.toggle('on', on); }
      sync();
    } }, String(v))));
  // v212 (Роман, вопрос 15): месяцы полностью — «январь», «февраль»… (сетка 4×3)
  const mons = h('div', { class: 'dp2-mons' }, MON_FULL.map((t, i) =>
    h('button', { type: 'button', onclick: () => { if (quick) { mo = i + 1; sync(); save({ y, m: i + 1 }); return; } haptic(); mo = mo === i + 1 ? null : i + 1; sync(); } }, t)));
  sync();
  const content = [
    sub ? h('div', { class: 'dp2-sub' }, sub) : null,
    sg ? h('button', { type: 'button', class: 'sugg dp2-sugg', onclick: () => save({ y: sg.t.y, m: sg.t.m || null }) },
      h('span', { class: 'tx' }, h('b', null, cap(fmtTrip(sg.t))), sg.label || (sg.n.length ? `как ${andList(sg.n.slice(0, 2))}` : 'год поездки в страну')), h('span', { class: 'ok' }, 'Да')) : null,
    h('div', { class: 'dp2-lbl' }, 'Год'), yrs,
    h('div', { class: 'dp2-lbl' }, 'Месяц'), mons,
    h('div', { class: 'dp2-row' }, h('button', { type: 'button', class: 'btn secondary', onclick: () => m.close() }, 'Отмена'), quick ? null : okBtn),
    h('button', { type: 'button', class: 'dp2-nomonth', onclick: () => save({ y, m: null }) }, 'Не помню месяц'),
    link ? h('button',{type:'button',class:'dp2-nomonth',onclick:()=>{if(!done){done=true;m.close();link()}}},'Объединить или разделить поездки'):null,
    undated ? h('button',{type:'button',class:'dp2-nomonth',onclick:()=>{if(!done){done=true;m.close();undated()}}},'Добавить без даты'):null,
    onDel ? h('button', { type: 'button', class: 'dp2-del', onclick: () => { if (done) return; done = true; m.close(); setTimeout(onDel, 60); } }, 'Удалить поездку')
      : only ? h('div', { class: 'dp2-only' }, 'Дата у города обязательна: эту поездку можно только изменить.') : null,
  ].filter(Boolean);
  m = modal({ title, left: null, content });
  m.root.classList.add('dpick');
  requestAnimationFrame(() => { const on = yrs.querySelector('.on'); if (on) yrs.scrollLeft = Math.max(0, on.offsetLeft - yrs.clientWidth / 2 + on.offsetWidth / 2); });
  return m;
}

// ——— v209: карта страны наверху страницы — снимок Земли (тот же, что у глобуса: EARTH.tex, «Голубой мрамор»), приближенный к стране
// (равнопромежуточная проекция, кадр по контуру страны, через антимеридиан — копии со сдвигом 360°), поверх — чёткий светлый контур
// страны (borders-hi), соседи притушены. Рисуется один раз при открытии (и заново, только если поменялись города); точки — города
const PMAP = { img: null, ready: null };
function earthTex() {
  if (!PMAP.ready) {
    const im = new Image(); im.decoding = 'async'; im.src = EARTH.tex; PMAP.img = im;
    PMAP.ready = (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; })).then(() => im).catch(() => null);
  }
  return PMAP.ready;
}
const nearLon = (lon, c) => lon + 360 * Math.round((c - lon) / 360);
// v218 (Роман: «Австралия ужасно» — карта обрезана по городам): основной массив страны — крупнейший контур и контуры, что цепочкой
// лежат рядом с ним (зазор ≤ 3° с поправкой на широту, для кусков от четверти главного — ≤ 8°: острова Индонезии и Канады, Тасмания, Сахалин, Калининград); долготы —
// к главному контуру (через антимеридиан: Россия, Фиджи). Дальнее (Аляска, Гавайи, Пасха, Шпицберген, Канары) — не входит, стрелки у края
function pgGroup(c) {
  const rs = (globe.hi || globe.lo)?.get(c.id) || [];
  let main = null; for (const r of rs) if (!main || r.area > main.area) main = r;
  if (!main) return null;
  const polar = c.iso2 === 'AQ', mcx = polar ? 0 : (main.bbox[0] + main.bbox[2]) / 2;   // Антарктида: материка в контурах нет (только острова) — вся, до полюса
  const its = rs.map(r => { const mx = (r.bbox[0] + r.bbox[2]) / 2, d = nearLon(mx, mcx) - mx; return { r, d, b: [r.bbox[0] + d, r.bbox[1], r.bbox[2] + d, r.bbox[3]] }; });
  const m0 = its.find(x => x.r === main), box = m0.b.slice(), items = [m0], used = new Set([m0]);
  if (polar) return { main, items: its, box: [-180, -90, 180, Math.max(...its.map(x => x.b[3]))] };
  for (let grew = true; grew;) {
    grew = false;
    for (const it of its) {
      if (used.has(it)) continue;
      const k = Math.cos((it.b[1] + it.b[3]) / 2 * Math.PI / 180);
      const gx = Math.max(0, it.b[0] - box[2], box[0] - it.b[2]) * k, gy = Math.max(0, it.b[1] - box[3], box[1] - it.b[3]);
      const gap = Math.hypot(gx, gy); if (gap > 3 && !(gap <= 8 && it.r.area >= main.area * 0.25)) continue;   // крупный кусок рядом (Малайзия): до 8°
      used.add(it); items.push(it); grew = true;
      box[0] = Math.min(box[0], it.b[0]); box[1] = Math.min(box[1], it.b[1]); box[2] = Math.max(box[2], it.b[2]); box[3] = Math.max(box[3], it.b[3]);
    }
  }
  return { main, items, box };
}
// v218: центр масс основного массива на сфере (не середина bbox): построчно — пересечения строки широты с контурами дают отрезки
// суши, по каждому интеграл единичного вектора точной формулой. Россия ≈ 62° с. ш. 97° в. д., США без Аляски ≈ 39° с. ш. 99° з. д.
function pgCenter(c) {
  const G = pgGroup(c); if (!G) return null;
  if (c.iso2 === 'AQ') return { lon: globe.lon0, lat: -90, G };
  const R = Math.PI / 180, N = 240, [, la0, , la1] = G.box, dl = (la1 - la0) / N;
  let sx = 0, sy = 0, sz = 0;
  for (let j = 0; j < N; j++) {
    const lat = la0 + (j + 0.5) * dl, cp = Math.cos(lat * R), sp = Math.sin(lat * R), w = cp * dl * R;
    for (const { r, d } of G.items) {
      if (lat < r.bbox[1] || lat > r.bbox[3]) continue;
      const f = r.flat, n = f.length / 2, xs = [];
      for (let i = 0, q = n - 1; i < n; q = i++) {
        const y1 = f[2 * q + 1], y2 = f[2 * i + 1];
        if ((y1 > lat) !== (y2 > lat)) xs.push(f[2 * q] + (lat - y1) / (y2 - y1) * (f[2 * i] - f[2 * q]) + d);
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const a = xs[i] * R, b = xs[i + 1] * R;
        sx += w * cp * (Math.sin(b) - Math.sin(a)); sy += w * cp * (Math.cos(a) - Math.cos(b)); sz += w * sp * (b - a);
      }
    }
  }
  const L = Math.hypot(sx, sy, sz);
  if (!L) { const m = G.main.c; return { lon: Math.atan2(m[1], m[0]) / R, lat: Math.asin(m[2]) / R, G }; }
  return { lon: Math.atan2(sy, sx) / R, lat: Math.asin(sz / L) / R, G };
}
function mapFrame(c) {
  const G = pgGroup(c);
  const pts = c.cities.filter(x => Number.isFinite(x.lat) && Number.isFinite(x.lon));
  let box;
  if (G) box = G.box.slice();
  else {
    const cp = capitals[c.iso2], p = pts[0] || (cp ? { lat: cp[0], lon: cp[1] } : { lat: 20, lon: 0 });
    box = [p.lon - 1.5, p.lat - 1.5, p.lon + 1.5, p.lat + 1.5];
  }
  // v218: кадр — вся страна (основной массив); города только расширяют его (до 40° от середины), никогда не обрезают
  const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
  const ps = pts.map(x => ({ lon: nearLon(x.lon, cx), lat: x.lat })).filter(p => Math.abs(p.lon - cx) < 40 && Math.abs(p.lat - cy) < 40);
  for (const p of ps) box = [Math.min(box[0], p.lon), Math.min(box[1], p.lat), Math.max(box[2], p.lon), Math.max(box[3], p.lat)];
  return box;
}
function mapProj(box, w, hh, area) {
  const [x0, y0, x1, y1] = box, lat0 = (y0 + y1) / 2, kx = Math.cos(lat0 * Math.PI / 180), lon0 = (x0 + x1) / 2;
  const sx = Math.max(0.9, (x1 - x0) * kx * 1.3), sy = Math.max(0.9, (y1 - y0) * 1.3);
  const s = Math.min(area.w / sx, area.h / sy), ox = area.x + area.w / 2, oy = area.y + area.h / 2;
  return { s, kx, lon0, lat0, ox, oy, w, h: hh, p: (lon, lat) => [ox + (nearLon(lon, lon0) - lon0) * kx * s, oy - (lat - lat0) * s] };
}
function prepCanvas(cv, w, hh) {
  const dpr = Math.min(devicePixelRatio || 1, 2);   // v211: снимок и так размыт — dpr 3 давал ≈11 МБ канвасов на страницу
  cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); cv.style.width = w + 'px'; cv.style.height = hh + 'px';
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return g;
}
// v219: карта страницы — вид шара сверху на страну (ортографическая проекция того же глобуса, см. pgMapProj). Снимок Земли — кадр
// самого WebGL-шара в камере карты (earthShot): та же текстура, тот же свет, тот же ореол — в конце полёта карта и шар совпадают
// до пикселя. Нет WebGL (или «Схема») — тот же вид, посчитанный по снимку «Голубой мрамор» на процессоре
// вариант В: карта страницы страны в «Паспорте» — второй экземпляр векторного глобуса в камере карты (те же контуры, детали NE 10m,
// свои страны акцентом, реки и озёра); без пинов и подписей — точки городов страницы свои. Снимок Земли не нужен
let pgGlobe = null;
function passMapTex(g, P) {
  const d = Math.min(devicePixelRatio || 1, 2);
  if (!pgGlobe) pgGlobe = new Globe(document.createElement('canvas'), { maxDpr: d, decor: true });
  const q = pgGlobe;
  q.lo = globe.lo; q.hi = globe.hi; q.detail = globe.detail; q.styles = globe.styles; q.isoOf = globe.isoOf;   // pK: маска «своё» для шейдера полей и на карте страницы q.selected = null; q.noPins = true; q.showLabels = false; q.plans = 0;
  q.lon0 = P.lon0; q.lat0 = P.lat0; q.resize(P.w, P.h, P.ox, P.oy, globe.baseR); q.k = P.R / globe.baseR; q.textured = false;
  q.render();
  g.drawImage(q.canvas, 0, 0, P.w, P.h);
}
function drawMapTex(cv, P, img, restore = true) {
  const w = P.w, hh = P.h, g = prepCanvas(cv, w, hh);
  const sky = g.createLinearGradient(0, 0, 0, hh); sky.addColorStop(0, '#080A10'); sky.addColorStop(1, '#05060A');
  g.fillStyle = sky; g.fillRect(0, 0, w, hh);
  cv.style.filter = ''; cv.style.transform = '';
  if (!earth || earth.mode === 'scheme') { passMapTex(g, P); return true; }   // вариант В: карта страницы — тот же нарисованный шар
  if (earthShot(g, P, restore)) return true;
  if (img && img.naturalWidth) orthoCPU(g, P, img);
  return false;
}
// v222 (разработчик): снимок Земли для карты — кеш по кадру WebGL-шара в камере карты (earth.frameKey: поворот, радиус, центр,
// текстуры, режим) и размеру карты. Повторное открытие той же страны — без рисования Земли. Новый снимок при полёте «флаг →
// страница» не рисуется в кадре тапа: его делает очередь pgJobs на 2-м кадре полёта, видимый шар потом рисуется один раз (loop)
const SHOT = new Map(), pgJobs = [];
const pgShotCam = (P) => ({ lon0: P.lon0, lat0: P.lat0, R: P.R, cx: P.ox, cy: P.oy, plans: globe.plans || 0, flat: false });
const shotKey = (P) => earth && earth.active && earth.canvas && earth.ok !== false ? earth.frameKey(pgShotCam(P)) + '|' + P.w + 'x' + P.h : null;
function pgJob(n, run) { pgJobs.push({ n, run }); }
function pgJobsStep() {
  for (let i = 0; i < pgJobs.length; i++) {
    const j = pgJobs[i]; if (--j.n > 0) continue;
    pgJobs.splice(i, 1);
    try { j.run(); } catch (e) { console.warn(e); }
    return;   // не больше одной тяжёлой работы за кадр
  }
}
function earthShot(g, P, restore = true) {
  const key = shotKey(P); if (!key) return false;
  let c = SHOT.get(key);
  if (!c) {
    const d = Math.min(devicePixelRatio || 1, 2), ed = earth.dpr || 1;
    c = document.createElement('canvas'); c.width = Math.round(P.w * d); c.height = Math.round(P.h * d);
    const cg = c.getContext('2d'); cg.setTransform(d, 0, 0, d, 0, 0);
    try {
      earth.draw(pgShotCam(P));
      const sh = Math.min(P.h * ed, earth.canvas.height);
      cg.drawImage(earth.canvas, 0, 0, P.w * ed, sh, 0, 0, P.w, sh / ed);
    } catch { return false; } finally { earth.lastKey = null; if (restore) earth.draw(globe); else globe.dirty = true; }   // видимый шар — как был
    // ореол атмосферы 2D-слоя глобуса (за краем диска) — как на шаре: у огромных стран край Земли виден на карте
    const st = TH.night.atm;
    if (st && st.length > 1 && P.R < 3 * Math.max(P.w, P.h)) {
      const r1 = st[st.length - 1][0], gr = cg.createRadialGradient(P.ox, P.oy, P.R, P.ox, P.oy, P.R * r1);
      for (const [r, cl, a] of st) gr.addColorStop((r - 1) / (r1 - 1), rgba(cl, a));
      cg.save(); cg.beginPath(); cg.arc(P.ox, P.oy, P.R * r1, 0, 7); cg.moveTo(P.ox + P.R, P.oy); cg.arc(P.ox, P.oy, P.R, 2 * Math.PI, 0, true); cg.fillStyle = gr; cg.fill('evenodd'); cg.restore();
    }
    SHOT.set(key, c); while (SHOT.size > 2) SHOT.delete(SHOT.keys().next().value);
  }
  g.drawImage(c, 0, 0, P.w, P.h);
  return true;
}
function orthoCPU(g, P, img) {
  const w = Math.round(P.w), hh = Math.round(P.h), TW = 2048, TH2 = 1024;
  const s = document.createElement('canvas'); s.width = TW; s.height = TH2;
  const sg = s.getContext('2d', { willReadFrequently: true }); sg.drawImage(img, 0, 0, TW, TH2);
  const src = sg.getImageData(0, 0, TW, TH2).data, o = document.createElement('canvas'); o.width = w; o.height = hh;
  const og = o.getContext('2d'), out = og.createImageData(w, hh), od = out.data;
  const D = Math.PI / 180, c0 = Math.cos(P.lon0 * D), s0 = Math.sin(P.lon0 * D), cp = Math.cos(P.lat0 * D), sp = Math.sin(P.lat0 * D);
  for (let py = 0; py < hh; py++) for (let px = 0; px < w; px++) {
    const x = (px + 0.5 - P.ox) / P.R, y = (P.oy - py - 0.5) / P.R, r2 = x * x + y * y; if (r2 > 1) continue;
    const z = Math.sqrt(1 - r2), Z = cp * y + sp * z, Wv = -sp * y + cp * z, X = Wv * c0 - x * s0, Y = Wv * s0 + x * c0;
    const u = Math.min(TW - 1, Math.floor((Math.atan2(Y, X) / (2 * Math.PI) + 0.5) * TW)), v = Math.min(TH2 - 1, Math.floor((0.5 - Math.asin(Math.max(-1, Math.min(1, Z))) / Math.PI) * TH2));
    const i = (v * TW + u) * 4, j = (py * w + px) * 4, sh = 0.55 + 0.45 * z;
    od[j] = src[i] * sh; od[j + 1] = src[i + 1] * sh; od[j + 2] = src[i + 2] * sh; od[j + 3] = 255;
  }
  og.putImageData(out, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(o, 0, 0, w, hh);
}
function drawMapLines(cv, c, P, vl) {
  const w = P.w, hh = P.h, src = globe.hi || globe.lo;
  let g = prepCanvas(cv, w, hh);
  const D = Math.PI / 180, c0 = Math.cos(P.lon0 * D), s0 = Math.sin(P.lon0 * D), cp = Math.cos(P.lat0 * D), sp = Math.sin(P.lat0 * D);
  const vd = toVec(P.lon0, P.lat0), R = P.R, ox = P.ox, oy = P.oy;
  // точка за краем Земли — на край диска (соседи у горизонта не рвутся)
  const ring = (r) => {
    const cd = r.c[0] * vd[0] + r.c[1] * vd[1] + r.c[2] * vd[2]; if (cd < -Math.sin(Math.min(r.rad, Math.PI / 2))) return false;
    const qc = P.view(r.c[0], r.c[1], r.c[2]), rr = R * Math.sin(Math.min(r.rad, Math.PI / 2)) + 2;
    if (ox + R * qc[0] + rr < 0 || ox + R * qc[0] - rr > w || oy - R * qc[1] + rr < 0 || oy - R * qc[1] - rr > hh) return false;
    const x = r.xyz;
    for (let i = 0; i < r.n; i++) {
      const X = x[3 * i], Y = x[3 * i + 1], Z = x[3 * i + 2], Wv = X * c0 + Y * s0;
      let qx = Y * c0 - X * s0, qy = cp * Z - sp * Wv; const qz = sp * Z + cp * Wv;
      if (qz < 0) { const L = Math.hypot(qx, qy) || 1; qx /= L; qy /= L; }
      const px = ox + R * qx, py = oy - R * qy;
      if (i) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.closePath();
    return true;
  };
  g.fillStyle = 'rgba(6,8,16,.14)'; g.fillRect(0, 0, w, hh);   // v219: легче (было .30) — карта почти не темнее шара, из которого проявляется
  if (!src) return;
  g.beginPath(); for (const [id, rs] of src) if (id !== c.id) for (const r of rs) ring(r);
  g.fillStyle = 'rgba(4,6,12,.24)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 1; g.lineJoin = 'round'; g.stroke();   // v222: .42 → .24, остальное даёт затемнение округи (vl)
  const own = src.get(c.id) || [];
  if (own.length) {
    const acc = (getComputedStyle(document.documentElement).getPropertyValue('--accent-ink') || '#AB83FF').trim() || '#AB83FF';
    g.beginPath(); own.forEach(ring);
    g.globalAlpha = 0.1; g.fillStyle = acc; g.fill(); g.globalAlpha = 1;
    // r4/type: контур прерывается под подписями городов (как дороги под подписями в Apple Maps) — вырез по рамке подписи +3 px
    g.save();
    if (P.knock && P.knock.length) { g.beginPath(); g.rect(0, 0, w, hh); for (const r of P.knock) g.roundRect(r[0] - 3, r[1] - 1, r[2] - r[0] + 6, r[3] - r[1] + 2, 6); g.clip('evenodd'); g.beginPath(); own.forEach(ring); }
    g.shadowColor = acc; g.shadowBlur = 12; g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1.7; g.stroke(); g.restore();
    // pI (ревьюер: Калининград «вне контура»): анклав меньше точки города не виден под ней — вокруг мелких частей страны
    // светлое кольцо 11 px с заливкой акцентом, точка города оказывается внутри подсвеченной части
    g.save();
    for (const r of own) {
      const rr = R * Math.sin(Math.min(r.rad, Math.PI / 2)); if (rr > 9) continue;
      const cd = r.c[0] * vd[0] + r.c[1] * vd[1] + r.c[2] * vd[2]; if (cd < 0) continue;
      const qc = P.view(r.c[0], r.c[1], r.c[2]), x = ox + R * qc[0], y = oy - R * qc[1];
      if (x < -12 || y < -12 || x > w + 12 || y > hh + 12) continue;
      // pN (ревью pM: «пустые кольца» на странице России): кольцо — только у части, где стоит видимая точка города (P.dots — точки
      // после слияния близких в «стопку»); город, ушедший в стопку соседа (Севастополь → Сочи), пустого кольца не даёт. Данные не меняются
      if (!(P.dots ? P.dots.some(q => Math.hypot(q[0] - x, q[1] - y) < rr + 4) : (c.cities || []).some(ct => Number.isFinite(ct.lat) && (() => { const pp = P.p(ct.lon, ct.lat); return Math.hypot(pp[0] - x, pp[1] - y) < rr + 4; })()))) continue;   // только части страны с вашим городом
      g.beginPath(); g.arc(x, y, 11, 0, 7); g.globalAlpha = 0.18; g.fillStyle = acc; g.fill(); g.globalAlpha = 0.9; g.lineWidth = 1.4; g.strokeStyle = 'rgba(255,255,255,.9)'; g.stroke();
    }
    g.restore();
  }
  // v222 (консилиум 221: из В4 — только финал): мир вокруг страны мягко притушен в ночь (вода и соседи, ~0,5), сама страна —
  // героем; край выреза растушёван на 2–3 px (тень при destination-out), у карликов — вырезано кольцо ореола. Слой проявляется
  // после того, как карта совпала с шаром (CSS pg-mi), поэтому на шаре во время полёта ни следа, ни «листа»
  if (!vl) return;
  const hl = pgHaloXY(c, P);
  g = prepCanvas(vl, w, hh);
  if (!own.length && !hl) return;
  g.fillStyle = 'rgba(4,5,8,.5)'; g.fillRect(0, 0, w, hh);
  g.save(); g.globalCompositeOperation = 'destination-out'; g.shadowColor = '#000'; g.shadowBlur = 3; g.fillStyle = '#000';
  g.beginPath(); own.forEach(ring); if (hl) { g.moveTo(hl[0] + 26, hl[1]); g.arc(hl[0], hl[1], 26, 0, 7); }
  g.fill(); g.restore();
}
// v211: карликовая страна (Ватикан, Монако, Макао): контур почти не виден (меньше 16 px) или его нет — место кольца-ореола на карте
function pgHaloXY(c, P) {
  const cd = countryDot(c); if (!cd || c.iso2 === 'AQ') return null;   // v218: у Антарктиды материка в контурах нет — ореол не нужен
  const sz = cd.rs.reduce((m, r) => Math.max(m, (r.bbox[2] - r.bbox[0]) * P.kx * P.s, (r.bbox[3] - r.bbox[1]) * P.s), 0);
  return sz < 16 ? P.p(cd.lon, cd.lat) : null;
}
// ent.map — { el, sig }: один раз на страницу; заново — если поменялись города (рамка), размер окна или пришли подробные границы
let labelCtx = null;
const labelW = (t) => {
  if (!labelCtx) { labelCtx = document.createElement('canvas').getContext('2d'); }
  labelCtx.font = `700 13px ${getComputedStyle(document.body).fontFamily}`;
  return Math.ceil(labelCtx.measureText(t).width) + 6;
};
// v211: точка самой страны для ореола (Ватикан, Монако, Макао): главный контур, иначе столица, иначе первый город
function countryDot(c) {
  const rs = (globe.hi || globe.lo)?.get(c.id) || [];
  let main = null; for (const r of rs) if (!main || r.area > main.area) main = r;
  if (main) return { lon: (main.bbox[0] + main.bbox[2]) / 2, lat: (main.bbox[1] + main.bbox[3]) / 2, rs };
  const cp = capitals[c.iso2]; if (cp) return { lon: cp[1], lat: cp[0], rs };
  const x = c.cities.find(x => Number.isFinite(x.lat)); return x ? { lon: x.lon, lat: x.lat, rs } : null;
}
// v219 (Роман: «шар перекручивается и увеличивает страну посередине, потом страна едет вверх — и появляется экран страны»):
// кадр карты страницы — тот же шар, вид сверху на страну. Центр вида — центр масс основного массива (pgCenter), радиус шара R —
// чтобы страна (и её города до 40° от центра) легла в кадр. Полёт кончается ровно в этой камере, а центр шара — в точке (ox, oy)
// кадра карты: шар и есть карта, у огромных стран (Россия, США, Австралия) тоже — плоскую карту с шаром совмещать не нужно.
// Сильнее PG_TEX (4) px экрана на тексель снимка 4096 не приближаем (Сейшелы, Монако): дальше «мыло» и квадраты сжатия — мелкое в ореоле
const pgMapH = () => Math.round(Math.min(360, Math.max(250, innerHeight * 0.4))) + (sheet.sat || 0);
const PG_TEX = 4;
function pgMapProj(c, W = innerWidth, H = pgMapH()) {
  const sat = sheet.sat || 0, A = { x: 20, y: sat + 52, w: W - 40, h: H - sat - 52 - 64 };   // v211: запас сверху 52, под заголовок 64
  const ce = pgCenter(c), pts = c.cities.filter(x => Number.isFinite(x.lat) && Number.isFinite(x.lon));
  let lon0, lat0;
  if (ce) { lon0 = ce.lon; lat0 = ce.lat; }
  else { const cp = capitals[c.iso2], q = pts[0] || (cp ? { lat: cp[0], lon: cp[1] } : { lat: 20, lon: 0 }); lon0 = q.lon; lat0 = q.lat; }
  lon0 = norm180(lon0); lat0 = Math.max(-89, Math.min(89, lat0));
  const view = viewAt(lon0, lat0);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const add = (X, Y, Z) => { const q = view(X, Y, Z); if (q[2] < 0.02) return; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); };
  if (ce && ce.G) for (const { r } of ce.G.items) { const x = r.xyz, st = Math.max(1, Math.floor(r.n / 500)); for (let i = 0; i < r.n; i += st) add(x[3 * i], x[3 * i + 1], x[3 * i + 2]); }
  for (const q of pts) if (angularDistance(lon0, lat0, q.lon, q.lat) < 0.7) { const v = toVec(q.lon, q.lat); add(v[0], v[1], v[2]); }
  if (!(x1 > x0)) { x0 = y0 = -0.026; x1 = y1 = 0.026; }
  const dx = Math.max(x1 - x0, 0.0157), dy = Math.max(y1 - y0, 0.0157);
  const R = Math.min(A.w / (dx * 1.22), A.h / (dy * 1.22), PG_TEX * 4096 / (2 * Math.PI));
  const ox = A.x + A.w / 2 - R * (x0 + x1) / 2, oy = A.y + A.h / 2 + R * (y0 + y1) / 2;
  const p = (lon, lat) => {
    const v = toVec(lon, lat), q = view(v[0], v[1], v[2]);
    if (q[2] >= 0) return [ox + R * q[0], oy - R * q[1]];
    const L = Math.hypot(q[0], q[1]) || 1; return [ox + 3 * R * q[0] / L, oy - 3 * R * q[1] / L];   // за горизонтом — далеко за краем (стрелка)
  };
  return { R, lon0, lat0, ox, oy, w: W, h: H, s: R * Math.PI / 180, kx: Math.cos(lat0 * Math.PI / 180), view, p };
}
// камера глобуса, в которой шар совпадает с картой страницы: поворот, радиус и место центра шара на экране
function pgCam(c) { const P = pgMapProj(c); return { lon: P.lon0, lat: P.lat0, k: P.R / globe.baseR, R: P.R, cx: P.ox, cy: P.oy }; }
// v219: полёт «шар → карта» и обратно. Одно движение в три наложенных слоя (доли времени полёта):
// туда — поворот 0…0,62 (страна приходит в середину шара), приближение 0,04…0,86, подъём центра шара к кадру карты 0,38…1;
// назад — наоборот: шар сначала опускается на своё место (0…0,52), отдаляется 0…0,9, поворачивается к общему виду 0,22…1.
// Центр шара на время страницы держит gOff (applyGlobeLayout его не сбрасывает); любой полёт, начатый со сдвинутым шаром, сам
// возвращает его на место (смахивание назад, вкладки)
function pgFlyIn(c, dur) {
  const pc = pgCam(c);
  flyTo(pc.lon, pc.lat, pc.k, dur, eInOut);
  anim.lat[1] = pc.lat;   // без clampLat: Антарктида
  anim.bump = 0; anim.zin = false;
  anim.pg = { ph: PGF.in, c0: gOff ? [gOff.cx, gOff.cy] : [globe.cx, globe.cy], c1: () => [pc.cx, pc.cy], R1: pc.R, mk: 0 };
  pgPath(anim.pg, pc.lon, pc.lat, pc.k, true);
  MK.halo = pgHalo(c);
}
// v221: мелкая страна (на карте страницы меньше 16 px) — кольцо-ореол там же, где .pc-halo карты (countryDot), цвет — акцент
function pgHalo(c) {
  const cd = countryDot(c); if (!cd || c.iso2 === 'AQ') return null;
  const P = pgMapProj(c), sz = cd.rs.reduce((m, r) => Math.max(m, (r.bbox[2] - r.bbox[0]) * P.kx * P.s, (r.bbox[3] - r.bbox[1]) * P.s), 0);
  if (sz >= 16) return null;
  const ac = getComputedStyle(document.documentElement).getPropertyValue('--accent-ink').trim() || '#AB83FF';
  return { v: toVec(cd.lon, cd.lat), c: /^#[0-9a-f]{6}$/i.test(ac) ? ac : '#AB83FF' };
}
function pgMap(ent, c) {
  const W = innerWidth, sat = sheet.sat || 0, H = pgMapH();
  const sig = [W, H, !!globe.hi, c.cities.map(x => `${x.name}:${x.lat}:${x.lon}`).join('|')].join('#');
  let M = ent.map;
  if (!M) {
    const el = h('div', { class: 'pc-map' }, h('canvas', { class: 'tx' }), h('canvas', { class: 'vl' }), h('canvas', { class: 'vc' }), h('div', { class: 'fadet' }), h('div', { class: 'fade' }), h('div', { class: 'dots' }));
    M = ent.map = { el, sig: '' };
  }
  M.el.style.height = H + 'px';
  if (M.sig !== sig || !M.P) {
    M.sig = sig;
    const P = M.P = pgMapProj(c, W, H);
    const tx = M.el.querySelector('canvas.tx'), vc = M.el.querySelector('canvas.vc'), vl = M.el.querySelector('canvas.vl');
    const tex = (job) => {
      if (M.P !== P || !tx.width) return;   // страницу уже убрали (pgDispose)
      const img = PMAP.img && PMAP.img.complete ? PMAP.img : null, shot = drawMapTex(tx, P, img, !PG.defer && !job);
      if (!shot && !(img && img.naturalWidth)) earthTex().then(im => { if (im && M.P === P) drawMapTex(tx, P, im); });
    };
    const lines = () => { if (M.P === P && vc.width) drawMapLines(vc, c, P, vl); };
    // v222: при полёте «флаг → страница» (PG.defer) снимок Земли и линии рисуются на 2-м и 3-м кадрах полёта, не в кадре тапа
    // (карта до конца полёта прозрачна); снимок уже в кеше — сразу
    if (PG.defer) {
      prepCanvas(vc, W, H); prepCanvas(vl, W, H);
      if (SHOT.has(shotKey(P) || '')) tex(); else { prepCanvas(tx, W, H); pgJob(2, () => tex(true)); }   // в очереди: видимый шар нарисует loop
      pgJob(2, lines);
    } else { tex(); lines(); }
  }
  const P = M.P;
  // v211 (ui п.5): карликовая страна (Ватикан, Монако, Макао): контур почти не виден (меньше 16 px) или его нет — светлое кольцо-ореол
  let halo = null;
  const hxy = pgHaloXY(c, P);
  if (hxy) { halo = h('span', { class: 'pc-halo' }); halo.style.left = hxy[0].toFixed(1) + 'px'; halo.style.top = hxy[1].toFixed(1) + 'px'; }
  // точки-города: тап — страница города; дом — белая точка. v211: сначала все точки, потом подписи — подпись не ставится, если задевает
  // любую точку или подпись (раньше поздние точки ложились на готовые подписи: «…сква»); дом подписан всегда и первым
  const all = c.cities.filter(x => Number.isFinite(x.lat) && Number.isFinite(x.lon)).map(x => { const [px, py] = P.p(x.lon, x.lat); return { x, px, py, home: !!isHomeCity(c, x), w: cityTrips(x).length + photos.forCity(c.id, x.name).length }; });
  { const ins = pgInsideMask(c, P); if (ins) for (const d of all) { const q = pgNudge(ins, d.px, d.py); if (q) { d.px = q[0]; d.py = q[1]; } } }   // pK: Сочи — внутрь контура
  // точка у самого края (под «‹ Страны» или под заголовком страны) — тоже стрелкой, а не полуточкой за краем
  const sat0 = sheet.sat || 0, inside = (d) => d.px > 12 && d.px < P.w - 12 && d.py > sat0 + 54 && d.py < P.h - 66;
  const pts = all.filter(inside)
    .sort((a, b) => b.home - a.home || b.w - a.w);
  // v212 (14A): город далеко от основной части страны (Гонолулу, Анкоридж у США) — у края карты стрелка с названием; касание — город
  const far = farArrows(all.filter(d => !pts.includes(d)), P, c);
  // pF (ревью): города ближе 16 pt друг к другу на карте страницы — одна точка с подписью «[город] +4» (главный — дом или
  // самый посещаемый: pts уже так отсортированы); остальные — в списке ниже
  if (passMode()) for (let i = 0; i < pts.length; i++) {
    const d = pts[i]; if (d.grp) continue;
    for (let j = i + 1; j < pts.length; j++) { const e = pts[j]; if (!e.grp && Math.hypot(e.px - d.px, e.py - d.py) < 16) { e.grp = d; d.more = (d.more || 0) + 1; } }
  }
  for (let i = pts.length - 1; i >= 0; i--) if (pts[i].grp) pts.splice(i, 1);
  const lbName = (d) => d.more && !NOCNT ? `${d.x.name} +${d.more}` : d.x.name;   // pG: стопка без цифры (ждёт Романа)
  // r4/type: подпись не пересекает светящийся контур страны — маска контура (штрих 7 px, растр 2 px); подпись, которая задевает
  // контур, берётся только если другого места нет. Целиком внутри страны или целиком снаружи — как в Apple Maps
  const edge = pgEdgeMask(c, P);
  const onEdge = (r) => edge ? edge(r) : 0;
  const placed = pts.map(d => [d.px - 7, d.py - 7, d.px + 7, d.py + 7]).concat(far.map(f => f.box));
  const free = (r) => !placed.some(q => !(r[2] < q[0] || r[0] > q[2] || r[3] < q[1] || r[1] > q[3]));
  const hits = (r) => placed.reduce((n, q) => n + !(r[2] < q[0] || r[0] > q[2] || r[3] < q[1] || r[1] > q[3]), 0);
  for (const d of pts) {
    const tw = labelW(lbName(d)), opts = [
      ['r', [d.px + 14, d.py - 10, d.px + 14 + tw, d.py + 10]], ['l', [d.px - 14 - tw, d.py - 10, d.px - 14, d.py + 10]],
      ['t', [d.px - tw / 2, d.py - 32, d.px + tw / 2, d.py - 12]], ['b', [d.px - tw / 2, d.py + 12, d.px + tw / 2, d.py + 32]],
      ['rt', [d.px + 12, d.py - 26, d.px + 12 + tw, d.py - 6]], ['rb', [d.px + 12, d.py + 6, d.px + 12 + tw, d.py + 26]],   // pF: и по диагоналям
      ['lt', [d.px - 12 - tw, d.py - 26, d.px - 12, d.py - 6]], ['lbm', [d.px - 12 - tw, d.py + 6, d.px - 12, d.py + 26]],
    ].filter(([, r]) => r[0] > 8 && r[2] < P.w - 8 && r[1] > 4 && r[3] < P.h - 4);
    let pick = opts.find(([, r]) => free(r) && !onEdge(r)) || opts.find(([, r]) => free(r));
    // дом подписан всегда: если свободного места нет — там, где задевает меньше всего
    if (!pick && d.home && opts.length) pick = opts.slice().sort((a, b) => hits(a[1]) - hits(b[1]))[0];
    if (pick) { d.side = pick[0]; d.box = pick[1]; placed.push(pick[1]); }
  }
  // r4/type: точка без подписи — в «+N» ближайшего подписанного города до 40 px (немых точек на карте страницы нет)
  for (const d of pts) {
    if (d.side || d.home) continue;
    let best = null, bd = 70;   // pH: немых точек нет — к соседу до 70 px
    for (const e of pts) if (e.side && e !== d) { const q = Math.hypot(e.px - d.px, e.py - d.py); if (q < bd) { bd = q; best = e; } }
    if (best) { best.more = (best.more || 0) + 1 + (d.more || 0); d.fold = true; }
  }
  const dk = JSON.stringify(pts.filter(d => !d.fold).map(d => [Math.round(d.px), Math.round(d.py)]));
  if (P.dotsKey !== dk) { P.dots = JSON.parse(dk); P.dotsKey = dk; P.knockKey = null; }   // pN: видимые точки — для колец мелких частей страны
  { const kn = pts.filter(d => d.side && d.box).map(d => { const b = d.box.slice(), tw = labelW(lbName(d)); if (/^l/.test(d.side)) b[0] = b[2] - tw; else if (d.side === 't' || d.side === 'b') { b[0] = d.px - tw / 2; b[2] = d.px + tw / 2; } else b[2] = b[0] + tw; return b; }), kk = JSON.stringify(kn.map(b => b.map(Math.round)));
    if (P.knockKey !== kk) { P.knock = kn; P.knockKey = kk; const vc = M.el.querySelector('canvas.vc'); if (vc.width && !PG.defer) drawMapLines(vc, c, P, M.el.querySelector('canvas.vl')); } }
  const dots = pts.map((d0) => { const { x, px, py, home, side } = d0;
    const b = h('button', { type: 'button', class: 'pc-dot' + (home ? ' home' : '') + (side ? ' lbd' : '') + (d0.fold ? ' fold' : '') + (d0.more && NOCNT ? ' stk' : '') + (x.name === ui.focusCity ? ' sel' : ''), 'data-city': x.name, onclick: (e) => openCity(c, nearDot(e, x)) },
      side ? h('span', { class: 'lb' + (side === 'r' ? '' : ' ' + side) }, lbName(d0)) : null);
    b.style.left = px.toFixed(1) + 'px'; b.style.top = py.toFixed(1) + 'px';
    return b;
  });
  // зоны касания 44 px у близких городов перекрываются — открываем тот, чья точка ближе к пальцу
  const nearDot = (e, x) => {
    if (!e || !e.detail) return x;
    let best = x, bd = Infinity;
    for (const b of dots) { const r = b.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - e.clientX, r.top + r.height / 2 - e.clientY); if (d < bd) { bd = d; best = c.cities.find(q => q.name === b.dataset.city) || best; } }
    return best;
  };
  M.el.querySelector('.dots').replaceChildren(...(halo ? [halo] : []), ...dots, ...far.map(f => f.el));
  return M.el;
}
// стрелки к городам за краем карты: точка на краю видимой области (над заголовком страны, под кнопкой «назад») по направлению
// из середины карты; подпись — внутрь карты. Две стрелки рядом — вторая сдвигается
// pK (ревью: «Сочи вне подсвеченного контура»): город у самого берега (Сочи, Севастополь) — точка 10–12 pt наполовину в море,
// и на мелком масштабе кажется, что город вне страны. Точку сдвигаем внутрь контура страны не больше чем на 8 pt, если круг
// точки (r 6) задевает край; данные не меняются, касание открывает тот же город
function pgInsideMask(c, P) {
  const src = globe.hi || globe.lo, own = src && src.get(c.id); if (!own || !own.length) return null;
  const w = Math.ceil(P.w), hh = Math.ceil(P.h);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.beginPath();
  for (const r of own) { const f = r.flat, st = Math.max(1, Math.floor(r.n / 3000)); for (let i = 0; i < r.n; i += st) { const [x, y] = P.p(f[2 * i], f[2 * i + 1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); }
  g.fillStyle = '#000'; g.fill('evenodd');
  const a = g.getImageData(0, 0, w, hh).data;
  return (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < w && y < hh && a[4 * (y * w + x) + 3] > 127; };
}
function pgNudge(inside, px, py, rad = 6, max = 8) {
  const ok = (x, y) => { if (!inside(x, y)) return false; for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6; if (!inside(x + rad * Math.cos(t), y + rad * Math.sin(t))) return false; } return true; };
  if (ok(px, py) || !inside(px, py) && ![...Array(12).keys()].some(i => inside(px + rad * Math.cos(i * Math.PI / 6), py + rad * Math.sin(i * Math.PI / 6)))) return null;   // уже внутри — или город далеко вне контура (данные), не трогаем
  for (let r = 1; r <= max; r++) for (let i = 0; i < 24; i++) { const t = i * Math.PI / 12, x = px + r * Math.cos(t), y = py + r * Math.sin(t); if (ok(x, y)) return [x, y]; }
  for (let r = 1; r <= max; r++) for (let i = 0; i < 24; i++) { const t = i * Math.PI / 12, x = px + r * Math.cos(t), y = py + r * Math.sin(t); if (inside(x, y) && inside(x + (x - px) / r * rad * 0.5, y + (y - py) / r * rad * 0.5)) return [x, y]; }
  return null;
}
function pgEdgeMask(c, P) {
  const src = globe.hi || globe.lo, own = src && src.get(c.id); if (!own || !own.length) return null;
  const S = 2, w = Math.ceil(P.w / S), hh = Math.ceil(P.h / S);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.setTransform(1 / S, 0, 0, 1 / S, 0, 0); g.lineWidth = 7; g.lineJoin = 'round'; g.strokeStyle = '#000';
  g.beginPath();
  for (const r of own) { const f = r.flat, st = Math.max(1, Math.floor(r.n / 1500)); for (let i = 0; i < r.n; i += st) { const [x, y] = P.p(f[2 * i], f[2 * i + 1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); }
  g.stroke();
  const a = g.getImageData(0, 0, w, hh).data;
  return (r) => { let n = 0; for (let y = Math.max(0, r[1] / S | 0); y <= Math.min(hh - 1, r[3] / S | 0); y++) for (let x = Math.max(0, r[0] / S | 0); x <= Math.min(w - 1, r[2] / S | 0); x++) if (a[4 * (y * w + x) + 3] > 40) n++; return n; };
}
function farArrows(list, P, c) {
  if (!list.length) return [];
  const sat = sheet.sat || 0, L = 14, R = P.w - 14, T = sat + 64, B = P.h - 74, cx = P.w / 2, cy = (T + B) / 2, out = [];
  for (const d of list) {
    const dx = d.px - cx, dy = d.py - cy; if (!dx && !dy) continue;
    const k = Math.min(dx ? (dx > 0 ? R - cx : L - cx) / dx : Infinity, dy ? (dy > 0 ? B - cy : T - cy) / dy : Infinity);
    let ax = cx + dx * k, ay = cy + dy * k;
    for (const o of out) if (Math.abs(o.ax - ax) < 120 && Math.abs(o.ay - ay) < 30) ay = o.ay + 32 <= B ? o.ay + 32 : o.ay - 32;
    const side = Math.abs(ax - L) < 1 ? 'l' : Math.abs(ax - R) < 1 ? 'r' : ay <= T + 1 ? 't' : 'b';
    const tw = labelW(d.x.name) + 30;
    if (side === 't' || side === 'b') ax = Math.max(L + tw / 2, Math.min(R - tw / 2, ax));   // v218: подпись сверху/снизу не уходит за край (Анкоридж у США)
    const ang = Math.atan2(dy, dx) * 180 / Math.PI;
    const arr = h('span', { class: 'ar', html: lineSvg('chev', 14, 2.6) }); arr.style.transform = `rotate(${ang.toFixed(0)}deg)`;
    const el = h('button', { type: 'button', class: 'pc-far ' + side, 'data-city': d.x.name, onclick: () => openCity(c, d.x) },
      side === 'r' ? [h('span', { class: 'nm' }, d.x.name), arr] : [arr, h('span', { class: 'nm' }, d.x.name)]);
    el.style.left = ax.toFixed(1) + 'px'; el.style.top = ay.toFixed(1) + 'px';
    const box = side === 'r' ? [ax - tw, ay - 15, ax, ay + 15] : side === 'l' ? [ax, ay - 15, ax + tw, ay + 15] : [ax - tw / 2, ay - 15, ax + tw / 2, ay + 15];
    out.push({ el, ax, ay, box });
  }
  return out;
}

// ——— v209: страницы поверх глобуса. Стек PG.stack — [страна] или [страна, город]; ниже — «основа»: глобус, шапка и шторка
const PG = { stack: [], tab: null, seq: 0, anim: 0, drag: null };
const PG_PAR = -0.28, PG_DIM = 0.35, PG_DUR = 420, PG_EASE = 'cubic-bezier(.32, .72, 0, 1)';
// v211 (Роман, п.6): касание флага — сначала шторка уходит вниз и тает, виден поворот и приближение шара к стране (PG_FLY мс,
// страна подсвечена), затем въезжает страница. «Уменьшение движения» — сразу
// v213 (Роман, п.7): было слишком быстро — полёт 1050 мс с мягким торможением в конце (eCam), страница въезжает следом за 380 мс
const PG_FLY = 1050, PG_IN = 380;
// v219: полёт «шар → карта страницы» — 1300 мс (поворот, приближение, подъём), контент поднимается снизу к 1560 мс; назад — 1150 мс
// v221 (разбор d1): туда — 1200 мс, лист страницы проявляется со сдвигом 40 px вместе с подъёмом шара и встаёт с ним; карта и «‹» —
// сразу после совпадения кадра (≤ 200 мс): всё замирает к ~1,4 с. Назад — 1000 мс, шар трогается через PG_MO_HOLD
// v222 (консилиум 221, В5): туда — полёт 1050 мс, всё замирает к ~1,33 с; назад короче (выход короче входа): ~0,9 с вместе с задержкой
const PG_FLY_MAP = 1050, PG_BACK = 840, PRE_SPIN = 900;   // v251: PRE_SPIN — поворот шара к стране перед полётом в карту (тап по шару)
// v215: всё на месте к PG_FLY_MAP + PG_MO_END; назад — страница тает за PG_MO_OUT, шар начинает отдаляться через PG_MO_HOLD
const PG_MO_END = 280, PG_MO_OUT = 300, PG_MO_HOLD = 60;
// v221 (a11y 2.4.3): после «назад» фокус — на флаг, с которого открыли страну (или первый флаг этой страны), шторка снова доступна
// v222 (UX-исследователь): флаг, с которого открыли, коротко подсвечивается акцентом (~1 с) — место в длинном списке видно и новичку
function pgBackFocus(id, delay, n = 0) {
  const go = () => {
    pgSheetInert();
    if (PG.stack.length) return;
    const f = PG.from && PG.from.isConnected && PG.from.dataset.id === id ? PG.from : id && document.querySelector(`#sheet-body button[data-id="${CSS.escape(id)}"]`);
    // список ещё скрыт (смена содержимого шторки, ~0,1 с) — фокус туда не встанет: чуть позже
    if (f && n < 8 && getComputedStyle(f).visibility === 'hidden') { pgBackFocus(id, 50, n + 1); return; }
    PG.from = null;
    const b = f || $('#grab'); try { b && b.focus({ preventScroll: true }); } catch { }
    if (f) { f.classList.remove('pg-lit'); void f.offsetWidth; f.classList.add('pg-lit'); setTimeout(() => f.classList.remove('pg-lit'), 1100); }
  };
  setTimeout(go, delay || 0);   // сразу — после перерисовки шторки (select(null) → renderSheet идёт следом)
}
// v222 (QA): шторка со списком недоступна (inert), пока идёт полёт «флаг ↔ страница» туда или обратно, и пока открыт прицел.
// Единственное место, где меняется #sheet.inert: состояние выводится из классов body, поэтому при любом исходе (конец, «назад»
// посреди полёта, смена вкладки, reduce-motion) шторка снова доступна, как только классы сняты
function pgSheetInert() {
  const sh = $('#sheet'); if (!sh) return;
  const B = document.body.classList, v = !!aim || B.contains('pg-fly') || B.contains('pg-ret') || B.contains('pg-ret2');
  if (sh.inert !== v) sh.inert = v;
}
// длительность разворота посреди полёта туда: не дольше пройденного (см. flyTo)
const pgRevDur = (a, now) => Math.max(420, Math.min(PG_BACK, (now - a.t0) * 0.85));
const tabName = () => (TABS.find(t => t[0] === ui.tab) || TABS[0])[1];
// v212 (Роман, п.12–13): назад — ровно один уровень (город → страна, страна → список). Повторный вызов, пока страница уезжает
// (быстрый взмах + «назад» системы, двойное смахивание), — не уводит дальше: следующий уровень — только после конца движения
function navBack() {
  if (PG.backAt && performance.now() - PG.backAt < PG_DUR + 80) return false;
  haptic(); PG.backAt = performance.now();
  const c = ui.selected && store.country(ui.selected);
  if (c && ui.cityView) { ui.cityView = null; renderSheet(); flyToCountry(c.id); return true; }
  closeCountry();
  return true;
}
// v219: подложка листа страницы — верхний край у низа карты (с учётом прокрутки). v221: лист проявляется на месте (CSS pg-mi / pg-mx)
function pgRise(ent) {
  const H = ent.map ? ent.map.el.offsetHeight || pgMapH() : pgMapH(), top = Math.max(150, H - ent.sc.scrollTop);
  ent.el.style.setProperty('--mo-h', top + 'px');
}
function pgBase(x, dim, anim, dur = PG_DUR) {
  const a = anim && !rm();
  document.body.classList.toggle('pg-anim', a);
  document.documentElement.style.setProperty('--pg-bx', `${(x || 0).toFixed(1)}px`);
  document.documentElement.style.setProperty('--pg-dur', `${dur}ms`);
  const d = $('#pg-basedim'); if (!d) return;
  d.style.transition = a ? `opacity ${dur}ms ${PG_EASE}` : 'none'; d.style.opacity = String(dim || 0);
}
function pgSet(ent, x, dim, anim, dur = PG_DUR) {
  const a = anim && !rm(), el = ent.el;
  el.style.transition = a ? `transform ${dur}ms ${PG_EASE}` : 'none';
  el.style.transform = x ? `translateX(${x.toFixed(1)}px)` : '';
  const d = el.querySelector('.pg-dim'); d.style.transition = a ? `opacity ${dur}ms ${PG_EASE}` : 'none'; d.style.opacity = String(dim || 0);
}
const pgUnder = (i, x, dim, anim, dur) => i < 0 ? pgBase(x, dim, anim, dur) : pgSet(PG.stack[i], x, dim, anim, dur);
// страница закрыла всё — основу не рисуем (батарея) и прячем; во время движения она снова видна
function pgCover() {
  const on = PG.stack.length > 0 && !PG.anim && !PG.drag, open = PG.stack.length > 0, B = document.body.classList;
  if (B.contains('pg-on') !== on) { B.toggle('pg-on', on); if (!on && globe) globe.dirty = true; }
  if (B.contains('pg-open') !== open) { B.toggle('pg-open', open); refreshEdge(); }   // строка часов — цвет страницы, как у «Настроек»
  PG.stack.forEach((e, i) => { e.el.inert = i < PG.stack.length - 1; });
  pgSheetInert();
  if (!open && askAfterPages) { askAfterPages = false; setTimeout(() => { if (needsAsk() && !PG.stack.length && !$('.modal.first-run') && !$('#modals .modal') && !aim && !pathPlaying) openFirstRun(); else maybeFirstRun(); }, 700); }
}
function pgMake(w) {
  const sc = h('div', { class: 'pg-sc', id: w.kind === 'city' ? 'pg-city' : 'pg-country' });
  const nav = h('div', { class: 'pg-nav' });
  const el = h('section', { class: 'pg pg-' + w.kind }, sc, nav, h('div', { class: 'pg-dim' }));
  const ent = { ...w, el, sc, nav, map: null };
  sc.addEventListener('scroll', () => pgNavSolid(ent), { passive: true });
  $('#pages').append(el);
  pgFill(ent);
  return ent;
}
// длинное название не переносим посреди слова — уменьшаем шрифт, пока не влезет (как fitTitle у шторки)
function pgFitTitle(root) {
  requestAnimationFrame(() => root.querySelectorAll('.pc-head h1, .py-head h1').forEach(t => {
    t.style.fontSize = ''; let fs = parseFloat(getComputedStyle(t).fontSize);
    while (t.scrollWidth > t.clientWidth + 1 && fs > 20) { fs -= 1; t.style.fontSize = fs + 'px'; }
  }));
}
// v211: порог полосы считается один раз в pgFill (без чтения раскладки на каждой прокрутке). На узком экране (320) заголовок
// налезал на «‹ Армения» — если между ними меньше 12 px, у «‹» остаётся одна стрелка (.compact)
function pgNavSolid(ent) {
  const on = ent.sc.scrollTop > (ent.th || 60);
  if (on === ent.solid) return;
  ent.solid = on; ent.nav.classList.toggle('solid', on);
  if (on) pgNavFit(ent);
}
function pgNavFit(ent) {
  const nav = ent.nav, b = nav.querySelector('.pg-back'), t = nav.querySelector('.pg-ttl'), m = nav.querySelector('.pg-more');
  if (!b || !t) return;
  nav.classList.remove('compact');
  const rb = b.getBoundingClientRect(), rt = t.getBoundingClientRect(), rm_ = m ? m.getBoundingClientRect() : null;
  nav.classList.toggle('compact', rt.left - rb.right < 12 || (rm_ && rm_.left - rt.right < 12));
}
// v211: подпись данных страницы — если она не поменялась, страницу не перестраиваем (лента фото не декодируется заново,
// кнопка под пальцем не исчезает). У страны заметки городов не в счёт — их на странице страны нет
function pgSig(ent, c) {
  const cs = new Set(c.cities);
  const cj = JSON.stringify(c, ent.kind === 'country' ? function (k, v) { return (k === 'notes' || k === 'note') && cs.has(this) ? undefined : v; } : null);
  return [ent.kind, cj, JSON.stringify([store.homes, store.data.born || null, store.data.gender || null]), photos.forCountry(c.id).map(p => p.id + '/' + p.city).join(),
    ui.focusCity, tabName(), innerWidth, innerHeight, !!(globe && globe.hi)].join('#');
}
// v211: страница ушла — канвасы карты отпускаем сразу (WebKit держит их память до сборки мусора), ленту и большие фото — тоже;
// снимок Земли (≈32 МБ) — когда не осталось ни одной страницы страны
function pgDispose(ent) {
  ent.el.querySelectorAll('canvas').forEach(cv => { cv.width = 0; cv.height = 0; });
  if (ent.lane) { ent.lane.el.querySelector('.cover')?._io?.disconnect(); ent.lane = null; }
  if (ent.kind === 'city') photos.releaseFull();
  ent.el.remove();
  setTimeout(() => { if (!PG.stack.some(e => e.kind === 'country')) { PMAP.img = null; PMAP.ready = null; } }, 0);
}
function pgFill(ent) {
  const c = store.country(ent.id); if (!c) return;
  const x = ent.kind === 'city' ? store.city(c.id, ent.city) : null;
  if (ent.kind === 'city' && !x) return;
  const sig = pgSig(ent, c);
  if (sig === ent.sig) return;
  ent.sig = sig;
  const st = ent.sc.scrollTop;
  if (ent.kind === 'country') ent.sc.replaceChildren(pgMap(ent, c), c.ghost ? ghostView(c) : countryView(c));   // v260
  else ent.sc.replaceChildren(cityView(c, x, ent));
  ent.sc.scrollTop = st;
  pgFitTitle(ent.sc);
  const back = ent.kind === 'city' ? [flagEl(c.iso2, 's'), h('span', null, c.name)] : [h('span', null, tabName())];
  ent.nav.replaceChildren(
    h('button', { type: 'button', class: 'pg-back', onclick: navBack }, h('span', { class: 'ic', html: lineSvg('back', 22, 2.4) }), ...back),
    h('span', { class: 'pg-ttl' }, ent.kind === 'country' ? flagEl(c.iso2, 's') : null, h('span', null, ent.kind === 'city' ? x.name : c.name)));
  // v211 (Роман): «⋯» вверху справа убран — удаление строкой внизу, переименование города — касанием по названию
  ent.th = ent.kind === 'country' ? (ent.map ? ent.map.el.offsetHeight - 110 : 200) : 60;
  ent.solid = null; pgNavSolid(ent);
}
// v211: фокус (клавиатура) — на заголовок открытой страницы
function pgFocus() {
  const top = PG.stack[PG.stack.length - 1]; if (!top) return;
  const t = top.el.querySelector('h1'); if (!t) return;
  t.tabIndex = -1; try { t.focus({ preventScroll: true }); } catch { }
}
// v211: системное «назад» (Android, браузер): одна запись истории на каждую открытую страницу; «назад» закрывает верхнюю.
// Закрыли страницу сами («‹», смахивание, вкладка) — лишние записи убираем history.go(−k); своё возвращение popstate узнаёт по уровню
// v212 (Роман, п.12–13): на iPhone записей истории нет. Там своё смахивание «назад» есть и у самой системы (у приложения
// с экрана «Домой» и у Safari): с записями оно шло вместе с нашим — под городом были видны две страны (снимок системы и наша),
// а быстрый взмах уводил на два уровня, до списка. Без записей системе возвращаться некуда — работает только наш жест
const HIST = { depth: 0, busy: 0 };
function histSync() {
  if (!history.pushState || HIST.busy || IOS) return;
  const n = PG.stack.length;
  if (n > HIST.depth) while (HIST.depth < n) { HIST.depth++; try { history.pushState({ pg: HIST.depth }, ''); } catch { } }
  else if (n < HIST.depth) { const k = HIST.depth - n; HIST.depth = n; HIST.busy = setTimeout(() => { HIST.busy = 0; histSync(); }, 900); history.go(-k); }
}
function setupHistory() {
  try { history.replaceState({ pg: 0 }, ''); } catch { }
  addEventListener('popstate', (e) => {
    const lv = (e.state && e.state.pg) || 0;
    // своё history.go(−k): пока оно шло, могли открыть новую страницу — её не закрываем, а дописываем запись
    if (HIST.busy) { clearTimeout(HIST.busy); HIST.busy = 0; HIST.depth = lv; histSync(); return; }
    HIST.depth = lv;
    const n = PG.stack.length;
    if (lv >= n) { histSync(); return; }
    // открыто окно или просмотр фото — «назад» закрывает его, страница остаётся
    if ($('#modals .modal') || $('.viewer') || noteEdOpen) { dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); histSync(); return; }
    if (lv === n - 1) navBack(); else closeCountry();
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !PG.stack.length || e.defaultPrevented) return;
    if ($('#modals .modal') || $('.viewer') || aim || noteEdOpen) return;
    e.preventDefault(); navBack();
  });
}
function renderPages() {
  const root = $('#pages'); if (!root || !store) return;
  const want = [];
  const c = ui.tab !== 'profile' && ui.selected && store.country(ui.selected);
  if (c) {   // v262: страница только у города — страна в шторке (countrySheet)
    const x = ui.cityView && store.city(c.id, ui.cityView);
    if (x) want.push({ kind: 'city', id: c.id, city: x.name, key: `y|${c.id}|${x.name}` });
  }
  const tabChg = PG.tab !== ui.tab, instant = tabChg || (rm() && !PG.moT) || introRunning; PG.tab = ui.tab;   // v253: полёт к стране — страница ждёт его и при «уменьшении движения»
  const old = PG.stack; let i = 0;
  while (i < want.length && i < old.length && old[i].key === want[i].key) i++;
  for (let k = 0; k < i; k++) pgFill(old[k]);
  const gone = old.slice(i), add = want.slice(i);
  if (!gone.length && !add.length) { pgCover(); histSync(); return; }
  const seq = ++PG.seq; PG.t0 = performance.now();
  PG.stack = old.slice(0, i);
  const W = innerWidth, B = document.body.classList;
  if (instant || (gone.length && add.length)) {   // другая страна, переименование города, смена вкладки — без движения
    // v222 (Aladicf): «уменьшение движения» — не мгновенная смена, а кроссфейд ~180 мс (без полёта и сдвигов)
    const xf = rm() && !PG.moT && !tabChg && !introRunning && !(gone.length && add.length);   // v253
    gone.forEach(e => {
      if (!xf) { pgDispose(e); return; }
      e.el.style.pointerEvents = 'none'; e.el.inert = true; e.el.classList.add('pg-xout'); setTimeout(() => pgDispose(e), 260);
    });
    for (const w of add) { const e = pgMake(w); PG.stack.push(e); if (xf) { e.el.classList.add('pg-xin'); setTimeout(() => e.el.classList.remove('pg-xin'), 260); } }
    const n = PG.stack.length;
    PG.stack.forEach((e, k) => pgSet(e, k < n - 1 ? W * PG_PAR : 0, k < n - 1 ? PG_DIM : 0, false));
    pgBase(n ? W * PG_PAR : 0, n ? PG_DIM : 0, false);
    PG.anim = 0; B.remove('pg-fly', 'pg-ret', 'pg-ret2'); pgCover(); histSync(); if (add.length) pgFocus();
    else if (!PG.stack.length && gone.length) pgBackFocus(gone[0].id, 0);   // v221: «назад» сразу (reduce-motion, вкладка) — фокус на флаг
    return;
  }
  PG.anim = seq;
  const fin = () => { if (PG.seq !== seq) return; PG.anim = 0; B.remove('pg-anim', 'pg-fly'); pgCover(); };
  if (add.length) {   // вглубь: страница въезжает справа, нижний уровень сдвигается на 28 % и темнеет
    const under = PG.stack.length - 1;
    const fly = under < 0, dur = fly ? PG_IN : PG_DUR, flyMap = fly && add.length === 1 && add[0].kind === 'country';
    PG.defer = flyMap;   // v222: снимок Земли для карты — не в кадре тапа (pgMap)
    try { for (const w of add) PG.stack.push(pgMake(w)); } finally { PG.defer = false; }
    const n = PG.stack.length, top = PG.stack[n - 1];
    for (let k = under + 1; k < n - 1; k++) pgSet(PG.stack[k], W * PG_PAR, PG_DIM, false);
    pgSet(top, W, 0, false); pgCover(); histSync();
    if (!flyMap) pgFocus();   // v221: при полёте «шар → карта» — фокус на заголовок, когда он уже на месте (конец полёта)
    // v215 (Роман: «шар увеличивается, а потом страница наезжает справа — не нравится»): страница страны не въезжает сбоку, а
    // проявляется из самой страны. Глобус летит к кадру карты страницы (pageCam — контур на шаре там же и того же размера),
    // под конец полёта поверх него проявляется карта страницы (совпадает с шаром), за ней темнеет фон, снизу поднимается контент
    if (flyMap) {
      // v221 (a11y): пока идёт полёт, шторку со списком не достать ни касанием, ни Tab (pgSheetInert); флаг — для возврата фокуса
      const ae = document.activeElement; PG.from = ae && ae.matches && ae.matches('#sheet-body button[data-id]') ? ae : null;
      B.remove('pg-ret', 'pg-ret2'); B.add('pg-fly'); pgSheetInert();
      pgBase(0, 0, false); pgSet(top, 0, 0, false);
      const el = top.el; el.style.transition = ''; el.classList.add('pg-mo');   // переходы — из CSS (pgSet ставит transition: none)
      // v219: шар сам приходит в кадр карты (pgFlyIn) — карта страницы проявляется поверх совпадающего шара, снизу поднимается страница
      el.dataset.mo = 'globe'; pgRise(top);
      const moT = PG.moT || PG_FLY_MAP; PG.moT = 0;   // v251
      el.style.setProperty('--mo-t', moT + 'ms');
      // v222 (продуктовый UX, QA): касание посреди полёта (второй тап по флагу, «‹», что угодно на месте будущей страницы) — назад:
      // движение разворачивается с текущего места (flyTo), городские плитки под прозрачным листом не открываются
      // pM (ревью pL: «призрачный» click после касания флага закрывал страницу): click того же касания, что открыло страну
      // (≤ 450 мс, ≤ 30 px от точки тапа по шару), гасится и назад не ведёт
      const stop = (e) => { if (!el.classList.contains('pg-mo') || el.classList.contains('pg-mx')) return; e.preventDefault(); e.stopPropagation(); if (e.type === 'click' && !ghostClick(e)) navBack(); };
      el.addEventListener('click', stop, true); el.addEventListener('pointerdown', stop, true);
      void el.offsetWidth; el.classList.add('pg-mi');
      setTimeout(() => {
        if (PG.seq !== seq) return;
        el.removeEventListener('click', stop, true); el.removeEventListener('pointerdown', stop, true);
        el.classList.remove('pg-mo', 'pg-mi'); fin(); pgBase(W * PG_PAR, PG_DIM, false);   // основа уже скрыта (pg-on) — на место для смахивания
        pgFocus();
      }, moT + PG_MO_END);
      return;
    }
    const go = () => {
      if (PG.seq !== seq) return;
      void top.el.offsetWidth;
      pgSet(top, 0, 0, true, dur); pgUnder(under, W * PG_PAR, PG_DIM, true, dur);
      setTimeout(fin, rm() ? 0 : dur + 40);
    };
    // глобус «летит» к стране — видно целиком; страница въезжает, когда шар почти остановился (последние ~100 мс торможения)
    if (fly) { B.add('pg-fly'); pgSheetInert(); setTimeout(go, PG_FLY - 100); }
    else go();
    return;
  }
  // назад: верхняя страница уезжает вправо (с того места, где её отпустил палец), нижний уровень возвращается
  const top = gone[gone.length - 1], under = PG.stack.length - 1, swiped = PG.swiped; PG.swiped = false;
  // v222: «назад» посреди полёта туда — страница ещё проявляется (pg-mo): обратное движение с текущего места, и смахивание тоже
  const midFly = top.el.classList.contains('pg-mo') && !top.el.classList.contains('pg-mx');
  const sh = $('#sheet'), shOp = sh && B.contains('pg-fly') ? +getComputedStyle(sh).opacity : 0;
  B.remove('pg-fly');
  // v215: страница страны «назад» кнопкой, системой, вкладкой — обратное движение: контент опускается и тает, карта растворяется
  // в шар (камера сначала встаёт в кадр карты — под непрозрачной страницей этого не видно), затем шар отдаляется, шторка поднимается.
  // Смахивание от края — как было: страница уходит за пальцем вправо
  if (under < 0 && top.kind === 'country' && (!swiped || midFly) && gone.length === 1) {
    const now = performance.now(), inF = !!(anim && anim.pg && anim.pg.ph === PGF.in), outF = !!(anim && anim.pg && anim.pg.ph === PGF.out);
    const c0 = store.country(top.id);
    // v219: под страницей шар встаёт ровно в кадр её карты (центр шара — в кадре карты, gOff); карта тает над тем же изображением,
    // затем шар опускается на место и отдаляется (flyTo с gOff — PGF.out). Страницу прокрутили — карта ушла вверх: шар встаёт туда же.
    // v222: шар ещё летит (туда — разворот, или обратный полёт уже начат вкладкой) — не трогаем: flyTo продолжит с текущего места
    if (c0 && globe && !inF && !outF) { const pc = pgCam(c0), sy = Math.min(top.sc.scrollTop, innerHeight); anim = null; globe.lon0 = pc.lon; globe.lat0 = pc.lat; globe.k = pc.k; gOff = { cx: pc.cx, cy: pc.cy - sy }; applyGlobeLayout(); globe.dirty = true; }
    // полёт «к общему виду» (closeCountry) стартует, когда карта уже тает; посреди полёта — сразу
    const T1 = inF ? pgRevDur(anim, now) : outF ? Math.max(120, anim.t0 + anim.dur - now) : PG_MO_HOLD + PG_BACK;
    PG.holdCam = inF || outF ? 0 : now + PG_MO_HOLD;
    pgBase(0, 0, false);
    pgCover(); histSync(); pgFocus();
    const el = top.el; el.style.pointerEvents = 'none'; el.style.transition = ''; pgRise(top);
    el.classList.add('pg-mx'); el.classList.remove('pg-mi');
    // v222 (design-critique, Emil): шторка со списком поднимается снизу одной пружиной (ease-out) на всё время обратного полёта и
    // встаёт вместе с шаром. Она уже не видна (обычный случай) — сразу непрозрачная за нижним краем (pg-ret), без двойной экспозиции
    // с шаром; «назад» в первые ~0,2 с полёта, пока шторка ещё таяла, — возвращается с того места и той прозрачности, где была
    document.documentElement.style.setProperty('--ret-d', Math.max(300, T1 - 40) + 'ms');
    B.remove('pg-ret2');
    if (sh && shOp < 0.05) { B.add('pg-ret'); void sh.offsetWidth; B.remove('pg-ret'); }
    B.add('pg-ret2'); pgSheetInert();
    setTimeout(() => { pgDispose(top); if (PG.seq === seq) fin(); }, Math.min(PG_MO_OUT, T1));
    setTimeout(() => { B.remove('pg-ret', 'pg-ret2'); pgSheetInert(); if (PG.seq === seq) pgBackFocus(top.id, 0); }, T1);
    return;
  }
  gone.slice(0, -1).forEach(pgDispose);
  pgCover(); histSync(); pgFocus();
  pgSet(top, W, 0, true); pgUnder(under, 0, 0, true);
  if (rm()) { pgDispose(top); fin(); if (under < 0) pgBackFocus(top.id, 0); return; }
  setTimeout(() => { pgDispose(top); fin(); if (under < 0 && PG.seq === seq) pgBackFocus(top.id, 0); }, PG_DUR + 40);
}
// v211: поворот и изменение окна — страницы перерисовываются (карта по новой ширине), нижние уровни — на своё место
function pgResize() {
  if (!PG.stack.length) return;
  PG.stack.forEach(pgFill);
  if (PG.anim || PG.drag) return;
  const n = PG.stack.length, W = innerWidth;
  PG.stack.forEach((e, k) => pgSet(e, k < n - 1 ? W * PG_PAR : 0, k < n - 1 ? PG_DIM : 0, false));
  pgBase(W * PG_PAR, PG_DIM, false);
}
// смахивание от левого края: страница идёт за пальцем 1:1, нижний уровень выезжает из-под неё; дальше 35 % или быстрым взмахом — назад
function setupPages() {
  const root = $('#pages'); if (!root) return;
  setupHistory();
  let g = null;
  root.addEventListener('touchstart', (e) => {
    g = null;
    const top = PG.stack[PG.stack.length - 1];
    // v222: смахивание от края посреди полёта «флаг → страница» — сразу назад, движение разворачивается с текущего места
    const fly = !!(top && PG.anim && top.el.classList.contains('pg-mo') && !top.el.classList.contains('pg-mx'));
    if (e.touches.length !== 1 || !top || (PG.anim && !fly)) return;
    const t = e.touches[0]; if (t.clientX > 24) return;
    if (!top.el.contains(e.target)) return;
    g = { x: t.clientX, y: t.clientY, dx: 0, lock: 0, v: 0, t0: performance.now(), lt: e.timeStamp || performance.now(), lx: t.clientX, top, under: PG.stack.length - 2, fly };
  }, { passive: true });
  root.addEventListener('touchmove', (e) => {
    if (!g || e.touches.length !== 1) return;
    const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
    if (!g.lock) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      g.lock = dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.2 ? 1 : -1;
      if (g.lock < 0) { g = null; return; }
      if (g.fly) { g = null; e.preventDefault(); PG.swiped = true; navBack(); PG.swiped = false; return; }
      PG.drag = g; pgCover();
    }
    e.preventDefault();
    const now = e.timeStamp || performance.now(), v = (t.clientX - g.lx) / Math.max(1, now - g.lt); g.v = v * 0.6 + g.v * 0.4; g.lt = now; g.lx = t.clientX;
    g.dx = Math.max(0, dx);
    const W = innerWidth, p = Math.min(1, g.dx / W);
    pgSet(g.top, g.dx, 0, false); pgUnder(g.under, W * PG_PAR * (1 - p), PG_DIM * (1 - p), false);
  }, { passive: false });
  const end = () => {
    if (!g) return;
    const { dx, v, lock, top, under, t0 } = g; g = null;
    if (lock !== 1) return;
    PG.drag = null;
    const W = innerWidth;
    // v212: взмах — по скорости последних шагов или коротким жестом целиком (≥ 60 px быстрее 350 мс)
    if (dx > W * 0.35 || (v > 0.5 && dx > 24) || (dx > 60 && performance.now() - t0 < 350)) { PG.swiped = true; const ok = navBack(); PG.swiped = false; if (ok) return; }
    pgSet(top, 0, 0, true); pgUnder(under, W * PG_PAR, PG_DIM, true);
    setTimeout(pgCover, rm() ? 0 : PG_DUR + 40);
  };
  root.addEventListener('touchend', end); root.addEventListener('touchcancel', end);
}
// Склонение для «Мои места в …»: только надёжные случаи, иначе «Мои места — Город»
const PLURAL_I = new Set(['Химки', 'Мытищи', 'Ессентуки', 'Липки', 'Луки']);
function cityIn(name) {
  const n = name.trim();
  if (!/^[А-ЯЁ][а-яё-]+$/.test(n) || /-/.test(n)) return null;
  if (/ы$/.test(n)) return n.slice(0, -1) + 'ах';   // v72: Афины → Афинах, Канны → Каннах
  if (PLURAL_I.has(n)) return n.slice(0, -1) + 'ах';         // Химки → Химках (Хельсинки, Сочи — не склоняются)
  if (/[оуеиыэю]$/.test(n)) return n;                        // Порту, Сочи, Осло — не склоняются
  if (/ия$/.test(n)) return n.slice(0, -1) + 'и';            // Валенсия → Валенсии
  if (/[ая]$/.test(n)) return n.slice(0, -1) + 'е';          // Москва → Москве, Прага → Праге
  if (/й$/.test(n)) return n.slice(0, -1) + 'е';             // Шанхай → Шанхае
  if (/[бвгджзклмнпрстфхцчшщ]$/.test(n)) return n + 'е';     // Лиссабон → Лиссабоне, Рим → Риме
  return null;
}
function openCityShare(c, x) {
  const prev = h('div', { class: 'share-prev card' }, h('div', { class: 'loading' }, 'Подготовка карточки…'));   // v59: карточка 1000×1520, как паспорт
  let canvas;
  modal({ title: x.name, full: true, onClose: () => freeCanvas(canvas), content: [prev, h('button', { class: 'btn', onclick: () => shareCanvas(canvas, `${c.iso2}-${x.name}.png`, x.name) }, icon('share'), 'Поделиться')] });
  const ph = photos.forCity(c.id, x.name)[0];
  (async () => {
    const args = { country: c, city: x, store, rings: globe.hi || globe.lo, photosCount: photos.forCity(c.id, x.name).length };
    let cv;
    try { cv = await cityCard({ ...args, photoBlob: ph ? await photos.fullBlob(ph.id) : null, photo: ph ? null : await earthSnapshot() }); }
    catch { try { cv = await cityCard({ ...args, photoBlob: null, photo: await earthSnapshot() }); } catch { } }
    if (cv) { canvas = cv; prev.replaceChildren(cv); } else prev.replaceChildren(h('div', { class: 'loading' }, 'Не удалось подготовить карточку. Попробуйте ещё раз'));
  })();
}

// v72: удаление с «Отменить». Данные убираем сразу, фото — когда тост ушёл (6,5 с), при следующем удалении или при
// следующем запуске (отметка в localStorage: закрыли World раньше — фото всё равно удалятся, а не останутся сиротами)
const PEND_KEY = 'world-pending-delete';
let undoDel = null;
function finishPendingDelete() {
  if (undoDel) { clearTimeout(undoDel.tm); undoDel = null; }
  let p = null; try { p = JSON.parse(localStorage.getItem(PEND_KEY) || 'null'); localStorage.removeItem(PEND_KEY); } catch { }
  if (!p || !p.country) return Promise.resolve();
  const c = store.country(p.country);
  if (p.city == null ? c : c && c.cities.some(x => x.name === p.city)) return Promise.resolve();   // вернули — фото не трогаем
  return photos.removeWhere(x => x.country === p.country && (p.city == null || x.city === p.city)).catch(e => console.warn(e));
}
function deleteWithUndo(pend, apply, revert, msg) {
  finishPendingDelete();
  apply();
  try { localStorage.setItem(PEND_KEY, JSON.stringify(pend)); } catch { }
  undoDel = { tm: setTimeout(() => { finishPendingDelete().then(() => { syncGlobe(); renderSheet(); }); }, 6500) };
  toastAction(msg, 'Отменить', () => {
    if (undoDel) { clearTimeout(undoDel.tm); undoDel = null; }
    try { localStorage.removeItem(PEND_KEY); } catch { }
    revert(); haptic(); toast('Возвращено');
  }, 6500);
}
// v204 (Роман): действия карточки страны и экрана города — не в «…» вверху, а тихими строками внизу, как строки Настроек
function actRow(icon, title, onclick, { cls = '', value = null } = {}) {
  return h('button', { class: 'row prof-row act-row' + (cls ? ' ' + cls : ''), onclick: () => { haptic(); onclick(); } },
    h('span', { class: 'lead chip', html: icon }),
    h('div', { class: 'main' }, h('div', { class: 't' }, title)),
    value ? h('span', { class: 'val' }, value) : null);
}
const actIco = (k) => k === 'plane' ? `<svg viewBox="0 0 28 28" width="22" height="22" fill="none" stroke-linecap="round" stroke-linejoin="round">${NAV.plans.off}</svg>` : lineSvg(k, 22);
// v206 (Роман): внизу карточки страны — только «Удалить страну» (красным, с подтверждением); у транзитной — ещё «Убрать из транзита».
// «Поделиться», «Хочу снова» и «Годы без города» убраны из интерфейса; флаг again и годы страны без города в данных остаются
function countryActs(c) {
  return h('div', { class: 'list prof-rows card-acts' },
    isTransit(c) ? actRow(actIco('plane'), 'Убрать из транзита', () => { if (store.setTransit(c.id, false)) toast(`${c.name} снова в\u00A0счёте стран`); }, { cls: 'act-untransit' }) : null,
    actRow(actIco('trash'), 'Удалить страну', () => askDeleteCountry(c), { cls: 'danger act-del' }));
}
function askDeleteCountry(c) {
  if(store.homesIn(c.id).length||store.bornIn(c.id)){
    toast('Страна связана с профилем. Сначала измените место рождения или историю проживания.',5000);return;
  }
  confirmBox(`Удалить страну «${c.name}»?`, store.homesIn(c.id).length ? `Города, места, фото и\u00A0дом из\u00A0«${homesTitle()}» этой страны тоже удалятся.` : store.bornIn(c.id) ? 'Города, места, фото и\u00A0место рождения этой страны тоже удалятся.' : 'Города, места и\u00A0фото этой страны тоже удалятся.', 'Удалить страну', () => {
    // v72 (qa-a п.5): «Отменить» в тосте; фото удаляются, когда тост ушёл. v100: «Отменить» возвращает и дома страны
    // W-164: страна уже удалена (второе подтверждение) — ничего не делаем: иначе второе удаление стирало фото первого
    // (finishPendingDelete) и «Отменить» возвращало страну без фото и без дома
    if (!store.country(c.id)) return;
    const idx = store.all.indexOf(c);
    let gone = [];
    deleteWithUndo({ country: c.id }, () => { closeCountry(); gone = store.deleteCountry(c.id); },
      () => { if (store.country(c.id)) return; store.data.countries.splice(Math.max(0, Math.min(idx, store.all.length)), 0, c); for (const x of gone) if (!store.homes.some(o => o.id === x.id)) { if (homeIsNow(x) && store.currentHome) delete x.to; store.homes.push(x); } store.data.home = store.currentHome ? { name: store.currentHome.city, lat: store.currentHome.lat, lon: store.currentHome.lon } : null; if (gone.born && !store.born) store.data.born = gone.born; store.save(); select(c.id); }, 'Страна удалена');
  });
}
// v206 (Роман): «Поделиться» и «Переименовать» внизу экрана города убраны; переименовать можно в «…» у города в карточке страны
function cityActs(c, x) {
  return h('div', { class: 'list prof-rows card-acts' },
    actRow(actIco('trash'), 'Удалить город', () => askDeleteCity(c, x), { cls: 'danger act-del' }));
}
function renameCity(c, x) {
  promptBox('Название города', x.name, '', async v => {
    // v58: одна строка и не длиннее 80 символов, как у нового города (длинное имя при перезапуске обрезалось и фото «терялись»)
    v = v.replace(/\s+/g, ' ').trim().slice(0, 80); if (!v || v === x.name) return;
    if (c.cities.some(o => o !== x && o.name.toLowerCase() === v.toLowerCase())) { toast(`Город «${v}» уже есть в этой стране. Выберите другое название`, 4000); return; }
    // v318 (Роман: «Нет места — откатывать изменение»): сначала данные, фото — только если данные записались. Раньше фото
    // переносились первыми, и при нехватке места данные откатывались к старому имени, а фото оставались под новым — «пропадали»
    const old = x.name, f0 = ui.focusCity, v0 = ui.cityView;
    if (ui.focusCity === old) ui.focusCity = v;
    if (ui.cityView === old) ui.cityView = v;
    if (!store.renameCity(c.id, old, v)) { ui.focusCity = f0; ui.cityView = v0; syncGlobe(); renderSheet(); return; }   // откат: имя и фото прежние
    try { await photos.move(c.id, old, v); }
    catch (e) {   // фото не перенеслись — возвращаем городу прежнее имя, чтобы фото остались при нём
      console.warn(e);
      if (store.renameCity(c.id, v, old)) { if (ui.focusCity === v) ui.focusCity = f0; if (ui.cityView === v) ui.cityView = v0; }
      toast('Не удалось переименовать: фото не перенеслись. Попробуйте ещё раз', 5000, 'error');
    }
    syncGlobe(); renderSheet();
  }, { single: true, max: 80 });
}
function askDeleteCity(c, x) {
  // v211: подтверждение называет, что пропадёт: фото, поездки (даты) и заметку
  const ts = cityTrips(x), np = photos.forCity(c.id, x.name).length;
  const nn = store.notes(c.id, x.name).length;
  const what = [np ? `${np}\u00A0фото` : null, ts.length ? `${plural(ts.length, 'поездка', 'поездки', 'поездки')} (${ts.slice(0, 3).map(fmtTrip).join(', ')}${ts.length > 3 ? '…' : ''})` : null, nn ? (nn > 1 ? `${nn}\u00A0${plural(nn, 'заметка', 'заметки', 'заметок')}` : 'заметка') : null].filter(Boolean);
  const txt = what.length ? cap(andList(what)) + ' тоже удал' + (what.length > 1 || np || nn > 1 ? 'ятся' : 'ится') + '.' : '';
  confirmBox(`Удалить город «${x.name}»?`, txt, 'Удалить город', () => {
    // v72 (qa-a п.5): «Отменить» в тосте; фото удаляются, когда тост ушёл. v211: удаляли со страницы города — «Отменить» возвращает на неё
    if (!store.city(c.id, x.name)) return;   // W-164: город уже удалён — второе подтверждение ничего не делает
    const idx = c.cities.indexOf(x), links = new Set(c.places.filter(p => p.city === x.name).map(p => p.id)), onPage = ui.cityView === x.name && ui.selected === c.id;
    deleteWithUndo({ country: c.id, city: x.name }, () => {
      if (ui.focusCity === x.name) ui.focusCity = null;
      if (ui.cityView === x.name) ui.cityView = null;
      store.deleteCity(c.id, x.name);
    }, () => {
      const cc = store.country(c.id); if (!cc || cc.cities.some(o => o.name === x.name)) return;
      cc.cities.splice(Math.max(0, Math.min(idx, cc.cities.length)), 0, x);
      for (const p of cc.places) if (links.has(p.id)) p.city = x.name;
      if (onPage && ui.selected === c.id) { ui.focusCity = x.name; ui.cityView = x.name; }
      store.save();
    }, 'Город удалён');
  });
}
function cityMenu(c, x) {
  actionSheet(x.name, [
    ['Добавить фото', () => { const i = h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: e => addPhotosTo(c, x, e.target.files) }); i.click(); }],
    ...(c.status !== 'wish' ? [['Добавить поездку', () => tripPicker(c, x)]] : []),   // v200
    ['Добавить заметку', () => openNoteEditor(c, x, null)],   // v212: тот же полноэкранный редактор
    // v211 (Роман): дом задаётся у города — бейдж «Жил здесь» на городе и «Жил в …» на стране берутся отсюда
    ...(c.status !== 'wish' && !isHomeCity(c, x) && Number.isFinite(x.lat) ? [['Жил(а) здесь…', () => openHomeEditor({ city: x.name, lat: x.lat, lon: x.lon, iso2: c.iso2, from: null, ...(store.currentHome ? {} : { to: null }) }, true)]] : []),
    ['Переименовать', () => renameCity(c, x)],
    ['Удалить город', () => askDeleteCity(c, x), 'danger'],
  ]);
}

// ————————————————————————————————— модальные окна
// v206: компактная шторка над клавиатурой. Окно (.modal) — высотой с экран; клавиатура iPhone закрывает его низ, а видимая часть
// (visualViewport) становится ниже — тогда окно ужимаем до видимой части, и шторка, прижатая к низу окна, стоит над клавиатурой
function fitToKeyboard(root) {
  const vv = window.visualViewport; if (!vv) return () => {};
  const f = () => {
    const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop) > 80;
    root.classList.toggle('kb', kb);
    root.style.height = kb ? `${Math.round(vv.height)}px` : '';
    root.style.top = kb ? `${Math.round(vv.offsetTop)}px` : '';
  };
  vv.addEventListener('resize', f); vv.addEventListener('scroll', f); f();
  return () => { vv.removeEventListener('resize', f); vv.removeEventListener('scroll', f); };
}
// isDirty() — v58: в окне есть несохранённые изменения. Тогда свайп вниз, тап по фону и Esc не закрывают молча,
// а спрашивают «Не сохранять изменения?» (как в iOS). Кнопка «Отмена» в шапке — явный выбор, закрывает сразу.
// confirmClose(close) — v72: своё «точно закрыть?» для «Закрыть», свайпа, фона и Esc (импорт фото без места)
function modal({ title, left = 'Закрыть', right, onRight, full, content, onClose, isDirty, confirmClose, page = false }) {
  const root = h('div', { class: 'modal' + (full ? ' full' : '') });
  const prevFocus = document.activeElement;
  const soft = () => { if (confirmClose) { confirmClose(close); return; } if (isDirty && isDirty()) actionSheet('Не сохранять изменения?', [['Не сохранять', close, 'danger discard']], { cancel: 'Продолжить' }); else close(); };
  const onKey = (e) => { if (e.key === 'Escape' && !$('.modal.top')) soft(); };
  // W-164 (двойное нажатие): окно закрывается один раз; после закрытия правая кнопка («Добавить», «Готово») больше не срабатывает —
  // второй тап по «Добавить» не создаёт второй дом, место или город
  let shut = false;
  const close = () => { if (shut) return; shut = true; if(page)root.dataset.pageExit='true'; root.classList.remove('show'); setTimeout(() => root.remove(), 300); removeEventListener('keydown', onKey); try { prevFocus && prevFocus.focus && prevFocus.focus(); } catch { } onClose && onClose(); };
  addEventListener('keydown', onKey);
  // фокус — на саму шторку (без рамки на «Готово»); Tab ведёт дальше по порядку
  setTimeout(() => { if (!root.contains(document.activeElement)) root.focus({ preventScroll: true }); }, 420);
  const run = () => { if (!shut) onRight(close); };
  const rbtn = right ? h('button', { class: 'x r', onclick: run }, right) : h('span', { class: 'x' });
  // v179 (Роман: «„Паспорт“ одним цветом, „Закрыть“ другим — режет глаз»): left: null — в шапке только заголовок по центру,
  // сверху ручка; закрывают тап по затемнению, смахивание вниз и Esc
  const bare = left === null;
  const panel = h('div', { class: 'panel' },
    bare ? h('div', { class: 'grab' }) : null,
    bare ? h('div', { class: 'mh bare' }, h('h2', null, title))
      : h('div', { class: 'mh' }, h('button', { class: 'x', onclick: confirmClose ? () => confirmClose(close) : close }, left), h('h2', null, title), rbtn),
    h('div', { class: 'mb' }, content));
  const born = performance.now();
  if(page){root.classList.add('full-page');root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',title);root.setAttribute('tabindex','-1');root.append(panel)}
  else root.append(h('div', { class: 'scrim', onclick: () => { if (performance.now() - born > 450) soft(); } }), panel);
  $('#modals').append(root);
  if(page)swipeLeftToClose(panel,soft);else swipeToClose(panel, soft);
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('show')));
  return { close, run, closed: () => shut, root, body: $('.mb', root), setRight: (t) => { rbtn.textContent = t; } };
}
// Окно закрывается свайпом вниз: за шапку — всегда, за содержимое — только когда оно прокручено до самого верха.
// Горизонтальные ленты (фото, чипы), поля ввода и списки, прокрученные вниз, жест не перехватывает.
// Full-screen card viewers: a deliberate left swipe returns to profile.
// Horizontal year scrolling, control taps and vertical movement are not navigation.
function swipeLeftToClose(panel,close){
  let st=null;const ignore=t=>t.closest('.tl-history,button,input,textarea,select,a');
  const start=(x,y,target)=>{st=ignore(target)?null:{x,y,active:false,dx:0,time:performance.now()}};
  const move=(x,y,ev)=>{
    if(!st)return;const dx=x-st.x,dy=y-st.y;
    if(!st.active){if(Math.abs(dx)<9&&Math.abs(dy)<9)return;
      if(dx>=0||Math.abs(dx)<Math.abs(dy)*1.25){st=null;return}
      st.active=true;panel.style.transition='none';
    }
    if(ev.cancelable)ev.preventDefault();st.dx=Math.min(0,dx);
    panel.style.transform='translateX('+Math.max(-panel.clientWidth,st.dx)+'px)';
  };
  const end=(cancelled=false)=>{
    if(!st)return;const {active,dx,time}=st;st=null;
    const go=!cancelled&&active&&(-dx>=Math.min(105,panel.clientWidth*.28)||(-dx>44&&(-dx)/(performance.now()-time)>.55));
    panel.style.transition='';if(go)close();panel.style.transform='';
  };
  panel.addEventListener('touchstart',e=>{if(e.touches.length!==1){end(true);return}start(e.touches[0].clientX,e.touches[0].clientY,e.target)},{passive:true});
  panel.addEventListener('touchmove',e=>{if(e.touches.length!==1){end(true);return}move(e.touches[0].clientX,e.touches[0].clientY,e)},{passive:false});
  panel.addEventListener('touchend',()=>end(),{passive:true});panel.addEventListener('touchcancel',()=>end(true),{passive:true});
  // Mouse drag parity for desktop previews; native touch stays on the touch path.
  panel.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;start(e.clientX,e.clientY,e.target);if(st)panel.setPointerCapture(e.pointerId)});
  panel.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&e.buttons===1)move(e.clientX,e.clientY,e)});
  panel.addEventListener('pointerup',e=>{if(e.pointerType==='mouse')end()});panel.addEventListener('pointercancel',e=>{if(e.pointerType==='mouse')end(true)});
}
function swipeToClose(panel, close) {
  let st = null;
  const scrim = panel.previousElementSibling && panel.previousElementSibling.classList.contains('scrim') ? panel.previousElementSibling : null;
  const scrolled = (el) => { for (; el && el !== panel; el = el.parentElement) if (el.scrollTop > 0) return true; return false; };
  panel.addEventListener('touchstart', (e) => {
    st = null;
    if (e.touches.length !== 1) return;
    const t = e.target;
    if (t.closest('textarea, select, .cover, .strip, .qy-chips, .chips, input[type=range]') || scrolled(t)) return;
    st = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: performance.now(), on: false, dy: 0 };
  }, { passive: true });
  panel.addEventListener('touchmove', (e) => {
    if (!st) return;
    const dx = e.touches[0].clientX - st.x, dy = e.touches[0].clientY - st.y;
    if (!st.on) {
      // решаем по первому движению: вниз и больше по вертикали — тянем окно, иначе обычная прокрутка
      if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
      if (dy <= 0 || Math.abs(dx) > Math.abs(dy)) { st = null; return; }
      st.on = true; panel.style.transition = 'none';
      if (scrim) scrim.style.transition = 'none';
    }
    e.preventDefault();
    st.dy = Math.max(0, dy);
    // v179: скорость — по последним ~100 мс (быстрый короткий взмах тоже закрывает)
    const now = performance.now(); st.v = (st.dy - (st.ly ?? 0)) / Math.max(1, now - (st.lt ?? st.t)) * 0.6 + (st.v || 0) * 0.4; st.ly = st.dy; st.lt = now;
    panel.style.transform = `translateY(${st.dy}px)`;
    if (scrim) scrim.style.opacity = String(Math.max(0.15, 1 - st.dy / Math.max(1, panel.offsetHeight)));   // затемнение светлеет вслед за пальцем
  }, { passive: false });
  // отпустили дальше ~100 px или быстро вниз — окно уезжает; иначе пружиной на место (переход панели; «уменьшение движения» — сразу)
  const end = () => {
    if (!st || !st.on) { st = null; return; }
    const go = st.dy > 100 || (st.dy > 24 && (st.v || 0) > 0.5);
    panel.style.transition = ''; panel.style.transform = '';
    if (scrim) { scrim.style.transition = ''; scrim.style.opacity = ''; }
    st = null;
    if (go) close();
  };
  panel.addEventListener('touchend', end); panel.addEventListener('touchcancel', end);
}
function actionSheet(title, items, { cancel = 'Отмена', onCancel } = {}) {
  title = ty(title);
  // W-164 (двойное нажатие): такое же окно уже открыто (двойной тап по «Удалить страну» внизу карточки) — второе не открываем
  if ([...document.querySelectorAll('#modals .modal.top')].some(r => !r.dataset.closing && r.dataset.sheet === title)) return;
  const root = h('div', { class: 'modal top' });
  root.dataset.sheet = title;
  const prevFocus = document.activeElement;
  let picked = false;
  const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } };
  const close = () => { if (!root.isConnected || root.dataset.closing) return; root.dataset.closing = '1'; if (!picked && onCancel) setTimeout(onCancel, 120); root.classList.remove('show'); setTimeout(() => root.remove(), 380); removeEventListener('keydown', onKey, true); try { prevFocus && prevFocus.focus && prevFocus.focus({ preventScroll: true }); } catch { } };
  addEventListener('keydown', onKey, true);
  const born = performance.now();
  const panel = h('div', { class: 'panel', style: 'background:transparent' },
    h('div', { class: 'sheet-actions' },
      h('div', { class: 'grp' }, title ? h('div', { class: 'title', tabindex: '-1' }, title) : null, items.map(([t, f, cls]) => h('button', { class: cls || '', onclick: () => { if (picked || root.dataset.closing) return; picked = true; close(); setTimeout(f, 120); } }, dangerIco(cls, t), t))),   // W-164: пункт срабатывает один раз (второй тап по «Удалить страну» раньше удалял ещё раз и стирал фото)
      h('div', { class: 'grp' }, h('button', { class: 'cancel', onclick: close }, cancel))));
  root.append(h('div', { class: 'scrim', onclick: () => { if (performance.now() - born > 450) close(); } }), panel);
  $('#modals').append(root);
  swipeToClose(panel, close);
  // фокус — в окно (для клавиатуры), после закрытия — обратно
  setTimeout(() => { const b = panel.querySelector('.grp .title, .grp button'); if (b && !root.contains(document.activeElement)) b.focus({ preventScroll: true }); }, 60);
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('show')));
}
// v107: опасное читается не только цветом — у «Удалить / Убрать / Не сохранять» значок корзины (и для дальтоников)
function dangerIco(cls, t) { return /(^|\s)danger(\s|$)/.test(cls || '') && /^(Удалить|Убрать|Не сохранять)/.test(t) ? h('span', { class: 'dz', html: lineSvg('trash', 20, 2) }) : null; }
function confirmBox(title, text, ok, f) {
  actionSheet(title + (text ? '\n' + text : ''), [[ok, f, 'danger']]);
}
// single — однострочное поле (название): без переносов строк, не длиннее max
function promptBox(title, value, placeholder, f, { single = false, max } = {}) {
  const input = single ? h('input', { placeholder, maxlength: max || null, autocomplete: 'off', enterkeyhint: 'done' }) : h('textarea', { rows: 2, placeholder, maxlength: max || null });
  input.value = value;
  const save = (close) => { close(); f(input.value); };
  const m = modal({ title, left: 'Отмена', right: 'Сохранить', onRight: save, isDirty: () => input.value !== value, content: h('div', { class: 'field' }, input) });
  if (single) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); m.run(); } });   // W-164: как кнопка «Сохранить» — один раз
  setTimeout(() => input.focus(), 400);
  return m;
}

// v204 (Роман: «сетка годов ужасная»): сетки годов («Годы поездок», «Отметьте все годы…») больше нет нигде. Год выбирается
// компактным полем с колесом iPhone — тем же ymInput, что «Когда» в окне «Новая поездка» (у города — год и месяц, у страны — только год)
const FIRST_YEAR = 1950;
// строки «Год» (у страны месяца нет — в данных страны только годы): крестик у строки, «+ Ещё год»; get() — годы по порядку
function yearRows(years) {
  const rows = [], list = h('div', { class: 'ym-list' });
  const add = (y) => {
    const inp = ymInput({ value: y ? { y } : null, month: false });
    const r = { inp, el: null };
    r.el = h('div', { class: 'ym-row' }, inp.el, h('button', { type: 'button', class: 'ibtn ym-del', onclick: () => { haptic(); rows.splice(rows.indexOf(r), 1); r.el.remove(); if (!rows.length) add(null); } }, icon('close')));
    rows.push(r); list.append(r.el);
  };
  (years && years.length ? years : [null]).forEach(add);
  const more = h('button', { type: 'button', class: 'btn secondary ym-more', onclick: () => { haptic(); add(null); } }, ico('plus', 16, 2.3), 'Ещё год');
  return { el: h('div', { class: 'yr-rows' }, list, more), get: () => uniq(rows.map(r => r.inp.get()).filter(Boolean).map(t => t.y)) };
}

// ——— v100: дом словами: «Жил здесь [год]–[год]» / «Живу здесь с [год]» (по полу: «Жила»)
function homeLine(x) {
  const y = homeYears(x);
  return (homeIsNow(x) ? 'Живу здесь' : `${'Жил(а)'} здесь`) + (y ? ' ' + y : '');
}
const homesTitle = () => 'Где я жил(а)';
const range = (a, b) => { const r = []; for (let y = a; y <= b; y++) r.push(y); return r; };

// ——— «Быстрые годы»: все страны без года на одном экране
function openQuickYears() {
  const list = [...store.countries].sort((a, b) => (allYears(a).length > 0) - (allYears(b).length > 0) || byName(a, b));
  // v204: вместо ленты годов и сетки «Другой год…» — у каждой страны поле «Год» с колесом (и «+ Ещё год»)
  const eds = new Map();
  const rows = list.map(c => {
    const ed = yearRows(c.years || []); eds.set(c.id, ed);
    return h('div', { class: 'qy-row' }, h('div', { class: 'qy-h' }, h('span', { class: 'lead' }, flagEl(c.iso2)), h('span', null, c.name)), ed.el);
  });
  const qkey = (a) => [...a].map(Number).sort().join();
  modal({ title: 'Когда были', left: 'Отмена', right: 'Готово', full: true,
    isDirty: () => list.some(c => qkey(eds.get(c.id).get()) !== qkey(c.years || [])),
    onRight: (close) => {
      for (const c of list) {
        const ys = eds.get(c.id).get();
        if (qkey(ys) !== qkey(c.years || [])) c.years = ys;
      }
      store.save(); close(); haptic(); toast('Годы сохранены');
    },
    content: [h('div', { class: 'note', style: 'padding-top:0' }, 'Не помните точно\u00A0— выберите примерный год, потом поправите.'), ...rows] });
}

// ——— «+»: одна строка «Город, место или адрес»
// Сверху «У вас» — свои страны, города и места (без интернета, мгновенно), ниже — найденное в мире: Места → Города → Страны.
// opts: { country — страна-контекст, only: 'city' | 'place', mode: 'home' (выбор дома; onHome({ name, lat, lon, iso2 }) — v100: город
// для «Где я жил»; без него — сменить город нынешнего дома), title }
const T = {
  ph: 'Город, место или адрес',
  loading: 'Ищем…',
  empty: 'Ничего не нашлось. Проверьте название или попробуйте латиницей',
  offline: ['Нет интернета', 'Свои страны и города ищутся и без него'],
  down: ['Поиск сейчас не отвечает', 'Попробуйте через минуту'],
};
const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
// куда навести прицел «Точки на карте» в открытой стране: дом (если он в этой стране) → первый свой город → «самая середина» контура (не море у вытянутых стран)
function countryPoint(id) {
  const c = store.country(id), home = store.data.home;
  if (c && home && c.cities.length && store.homeCountryId() === id) { const x = c.cities.reduce((a, b) => (distanceKm(b, home) < distanceKm(a, home) ? b : a)); return { lat: x.lat, lon: x.lon, city: x.name }; }
  if (c && c.cities.length) { const x = c.cities[0]; return { lat: x.lat, lon: x.lon, city: x.name }; }
  const rs = (globe.hi || globe.lo)?.get(id);
  if (rs && rs.length) { const [lon, lat] = labelPoint(rs.reduce((a, b) => (b.area > a.area ? b : a))); return { lat, lon }; }
  return countryCenter(id);
}
function countryCenter(id) {
  const c = store.country(id);
  const f = globe.fitFor((globe.hi || globe.lo).get(id) || [], c ? c.cities : []);
  return f ? { lon: f.lon, lat: f.lat } : null;
}
// совпадение — полужирным
function hl(text, q) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  return i < 0 ? text : [text.slice(0, i), h('b', null, text.slice(i, i + q.length)), text.slice(i + q.length)];
}
// поиск по своим данным и по списку стран — без сети
const ALIAS = { 'беларусь': 'BY', 'белоруссия': 'BY', 'сша': 'US', 'америка': 'US', 'англия': 'GB', 'британия': 'GB', 'голландия': 'NL', 'чехия': 'CZ', 'корея': 'KR', 'эмираты': 'AE', 'дубай': 'AE' };
let enNames = null;
function localMatches(query, only) {
  const q = query.trim().toLowerCase();
  if (!q) return { mine: [], countries: [] };
  try { enNames ||= new Intl.DisplayNames(['en'], { type: 'region' }); } catch { }
  const en = (c) => { try { return enNames ? (enNames.of(c.iso2) || '').toLowerCase() : ''; } catch { return ''; } };
  const latin = /^[a-z][a-z .'-]*$/.test(q);
  const hit = (s) => !!s && s.toLowerCase().includes(q);
  const score = (s) => (s.toLowerCase().startsWith(q) ? 0 : 1);
  const aliasIso = Object.entries(ALIAS).filter(([k]) => k.startsWith(q)).map(([, v]) => v);
  const isCountry = (c) => hit(c.name) || aliasIso.includes(c.iso2) || (latin && en(c).includes(q));
  const mine = [];
  for (const c of store.all) {
    if (!only && isCountry(c)) mine.push({ type: 'country', c, name: c.name });
    if (only !== 'place') for (const x of c.cities) if (hit(x.name)) mine.push({ type: 'city', c, x, name: x.name });
    if (only !== 'city') for (const p of c.places) if (hit(p.name)) mine.push({ type: 'place', c, p, name: p.name });
  }
  mine.sort((a, b) => score(a.name) - score(b.name));
  const countries = only ? [] : store.catalog.filter(c => !store.country(c.id) && isCountry(c)).sort((a, b) => score(a.name) - score(b.name) || byName(a, b));
  return { mine: mine.slice(0, 8), countries: countries.slice(0, 4) };
}
// v176: последние добавленные города — по времени добавления (added), у старых данных без него — по году и порядку добавления
function recentCities(ctx, n = 5) {
  const cs = ctx ? [store.country(ctx.id)].filter(Boolean) : store.all, all = [];
  // r — место от конца списка страны (0 — добавлен последним), k — порядок страны: без дат идут последние города каждой страны по очереди
  cs.forEach((c, k) => c.cities.forEach((x, i) => all.push({ type: 'city', c, x, name: x.name, r: c.cities.length - 1 - i, k, y: Math.max(0, ...(x.years || [])), t: x.added || 0 })));
  return all.sort((a, b) => b.t - a.t || b.y - a.y || a.r - b.r || b.k - a.k).slice(0, n);
}
// v206: тот же город? — то же название не дальше 20 км, или почти та же точка (< 3 км), если одно из названий не русское
// («Lisboa» из поиска — свой «Лиссабон»). Два разных русских названия в одной точке — разные города: у Романа «Маэ» (остров)
// записан точкой Виктории, и «Виктория» считалась уже добавленной («✓ есть»), а касание открывало поездку в «Маэ»
function sameCityPt(x, r, km = 20) {
  const a = String(x.name || '').toLowerCase(), b = String(r.name || '').toLowerCase();
  if (a === b) return distanceKm(x, r) < km;
  return distanceKm(x, r) < 3 && !(hasCyrillic(a) && hasCyrillic(b));
}
// результат из мира уже есть у вас?
function mineFor(r) {
  const c = store.all.find(c => c.iso2 && c.iso2 === r.iso2);
  if (!c) return null;
  if (r.kind === 'country') return { type: 'country', c };
  const n = r.name.toLowerCase();
  // v72 (qa-a п.2): тёзка — тот же город, только если ближе 20 км (второй Портленд в другом штате — новый город)
  if (r.kind === 'city') { const x = c.cities.find(x => sameCityPt(x, r)); return x ? { type: 'city', c, x } : null; }
  const p = c.places.find(p => p.name.toLowerCase() === n || (p.lat != null && distanceKm(p, r) < 0.08));
  return p ? { type: 'place', c, p } : null;
}
// открыть своё, а не добавлять второй раз
function openMine(it) {
  if (it.type === 'country') select(it.c.id);
  else if (it.type === 'city') select(it.c.id, it.x.name);
  else { select(it.c.id); if (it.p.lat != null) flyToCity(it.p); }
}

// v206 (Роман: «почему нельзя добавить Викторию, столицу Сейшел?»): города из своего справочника data/popular-cities.json
// (у каждой страны — столица и популярные города, русские названия) ищутся сразу и без сети. Онлайн-поиск (Photon) русских
// названий чужих городов не знает, а Википедия отдаёт «Виктория (Сейшельские Острова)» с уточнением — такие строки не берутся
const normRu = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е');
function catalogCities(pc, query, iso, prefer) {
  const q = normRu(query.trim()); if (!pc || q.length < 2) return [];
  const out = [];
  for (const [k, list] of Object.entries(pc)) {
    if (!Array.isArray(list) || (iso && k !== iso)) continue;
    const cat = store.byIso.get(k); if (!cat) continue;
    list.forEach(([name, lat, lon], i) => {
      const n = normRu(name), at = n.indexOf(q);
      if (at < 0 || (at > 0 && !/[\s(-]/.test(n[at - 1]))) return;   // с начала названия или с начала слова: «Ла-Диг», «Виктория (Гозо)»
      const cap = isCapital(k, { lat, lon }) && i === 0;
      out.push({ kind: 'city', provider: 'catalog', id: `cat:${k}:${i}`, name, lat, lon, iso2: k, sub: cap ? `столица · ${cat.name}` : cat.name, s: (at ? 2 : 0) + (cap ? 0 : 1) });
    });
  }
  return out.sort((a, b) => (b.iso2 === prefer) - (a.iso2 === prefer) || a.s - b.s || byName(a, b)).slice(0, 6);
}

function openAdd(opts = {}) {
  if (busyNow()) return;
  const isHome = opts.mode === 'home';
  const tr = !isHome && !!opts.onTransit;   // v206: «+ Транзит» — страна или город пересадки
  const only = isHome ? 'city' : opts.only || null;
  const ctx = opts.country || null;
  const S = { q: '', local: { mine: [], countries: [] }, world: null, status: 'idle', source: 'suggest', seq: 0, ac: null, tm: 0, active: -1 };
  const wishAdd = !isHome && !!opts.wish;   // v132: город или страна — в «Хочу поехать»
  // v231: окно «+» (итог plus233) — у найденной страны и города кнопки «Был» и «Хочу»; «Хочу» сохраняет сразу, «Был» — окно даты
  const plus = !isHome && !tr && !!opts.plus;
  let pc = null;   // v206: справочник городов (столицы и популярные) — для поиска без сети и чипов «+ Город»
  loadPopCities().then(v => { pc = v || {}; if (m.root.isConnected) { if (S.q && only !== 'place') S.cat = catalogCities(pc, S.q, catIso(), ctx?.iso2); render(); } });
  const catIso = () => only === 'city' && ctx && !isHome ? ctx.iso2 : undefined;
  const title = opts.title || (plus ? 'Где вы\u00A0были или\u00A0куда хотите?' : isHome ? 'Дом' : wishAdd ? (only === 'city' ? 'Хочу в город' : 'Хочу поехать') : only === 'city' ? 'Новый город' : only === 'place' ? 'Новое место' : 'Добавить');
  const input = h('input', { type: 'search',
    placeholder: tr || plus ? 'Страна или город' : isHome ? 'Город' : only === 'city' ? (ctx ? `Город · ${ctx.name}` : 'Город') : only === 'place' ? 'Место или адрес' : REV && ctx ? `Город или место · ${ctx.name}` : T.ph,
    enterkeyhint: 'search', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false' });
  const clear = h('button', { class: 'clear', type: 'button', hidden: true, onclick: () => { input.value = ''; onInput(); input.focus(); } }, icon('close'));
  const findBtn = h('button', { class: 'find', type: 'button', hidden: true, onclick: () => find() }, 'Найти');
  const results = h('div', { id: 'add-results' });
  // v43: только строка поиска — без плиток «Страны / Фото / Точка». Страны пачкой — «+ Страны» во вкладках «Страны» и «Планы»,
  // фото по геометкам — в Профиле, точка — долгое нажатие на карту или строка «Поставить точку на карте» (startAim)
  // v206 (Роман): «+ Город» и «+ Место» в карточке страны (и «+ Транзит») — компактная шторка снизу по высоте содержимого,
  // как «Когда были»: прокрутка внутри, при открытой клавиатуре шторка стоит над ней (окно высотой с видимую часть экрана, --app-h)
  const compact = tr || plus || (!!ctx && (only === 'city' || only === 'place') && !opts.onCity && !isHome);
  let unKb = null;
  const cancel = plus ? h('button', { class: 'find add-cancel', type: 'button', onclick: () => m.close() }, 'Отмена') : null;
  const m = modal({ title, full: !compact, left: plus ? null : undefined, onClose: () => { S.seq++; S.ac?.abort(); clearTimeout(S.tm); removeEventListener('online', onOnline); unKb && unKb(); },
    content: [h('div', { class: 'add-top' }, h('div', { class: 'searchrow' }, h('div', { class: 'search' }, h('span', { class: 'ico', html: svg.search }), input, clear), plus ? cancel : findBtn)), results] });
  m.root.classList.add('add'); if (plus) m.root.classList.add('add-plus');
  if (compact) { m.root.classList.add('compact'); unKb = fitToKeyboard(m.root); }
  // iOS открывает клавиатуру, только если фокус поставлен прямо в обработчике нажатия
  input.focus({ preventScroll: true });

  const near = () => {
    if (ctx) { const x = (ui.focusCity && store.city(ctx.id, ui.focusCity)) || store.country(ctx.id)?.cities[0]; return x ? { lat: x.lat, lon: x.lon } : countryCenter(ctx.id); }
    if (ui.selected) { const x = ui.focusCity && store.city(ui.selected, ui.focusCity); return x ? { lat: x.lat, lon: x.lon } : countryCenter(ui.selected); }
    return globe.k > 1.6 ? { lat: globe.lat0, lon: globe.lon0 } : null;
  };
  // v212 (Роман, п.6): мест в городах больше нет — места и адреса ищутся только в «+ Место» страны «Хочу» (only: 'place')
  const onlyKinds = (list) => list.filter(r => tr ? r.kind === 'city' || r.kind === 'country' : only === 'city' ? r.kind === 'city' : only === 'place' ? r.kind === 'place' || r.kind === 'address' : r.kind === 'city' || r.kind === 'country');

  const runWorld = async (method, q) => {
    clearTimeout(S.tm); S.ac?.abort();
    const my = ++S.seq, ac = S.ac = new AbortController();
    S.status = 'loading'; S.source = method; render();
    try {
      // v42: открытая страна (из «+» при выбранной стране) — только для порядка выдачи, а не фильтр. Раньше «Найти» искал
      // Nominatim с countrycodes=<эта страна>: открыта Россия → «Рим» не находился. Фильтр — только в «Добавить город» страны.
      const res = await geo[method](q, { near: near(), country: only === 'city' && ctx ? ctx.iso2 : undefined, prefer: ctx?.iso2, signal: ac.signal });
      if (my !== S.seq) return;
      S.world = onlyKinds(res); S.status = 'done';
    } catch (e) {
      if (my !== S.seq || (e && e.name === 'AbortError')) return;
      console.warn(e);
      S.world = null; S.status = e && e.code === 'offline' ? 'offline' : 'error';
    }
    render();
  };
  function onInput() {
    S.q = input.value.trim(); S.active = -1;
    clearTimeout(S.tm); S.ac?.abort(); S.seq++;
    clear.hidden = !input.value; findBtn.hidden = S.q.length < 2;
    S.local = localMatches(S.q, only);
    if (tr || plus) S.local.mine = S.local.mine.filter(it => it.type !== 'place');
    // v231: в окне «+» свои города — только с начала названия или слова («Ар» — Армения, но не Штутгарт)
    if (plus) { const nq = normRu(S.q); S.local.mine = S.local.mine.filter(it => { if (it.type !== 'city') return true; const n = normRu(it.name), at = n.indexOf(nq); return at === 0 || (at > 0 && /[\s(-]/.test(n[at - 1])); }); }
    S.cat = only === 'place' ? [] : catalogCities(pc, S.q, catIso(), ctx?.iso2);
    S.world = null;
    if (S.q.length < 2) S.status = 'idle';
    else if (!navigator.onLine) S.status = 'offline';
    else { S.status = 'loading'; S.source = 'suggest'; const q = S.q; S.tm = setTimeout(() => runWorld('suggest', q), 300); }
    render();
  }
  function find(q = S.q) {
    if (q.length < 2) return;
    if (!navigator.onLine) { S.status = 'offline'; S.world = null; render(); return; }
    runWorld('search', q);
  }
  const retry = () => { if (!navigator.onLine) { S.status = 'offline'; render(); return; } runWorld(S.source, S.q); };
  const onOnline = () => { if (S.status === 'offline' && S.q.length >= 2) runWorld(S.source, S.q); };
  addEventListener('online', onOnline);
  const searchLatin = () => { input.value = toLatin(S.q); onInput(); clearTimeout(S.tm); runWorld('suggest', S.q); input.focus(); };

  function pickMine(it) {
    if (m.closed()) return;   // W-164: окно уже закрыто первым касанием — второе не открывает второе окно и не добавляет дважды
    if (tr) { const cat = store.byId.get(it.c.id); if (!cat || it.type === 'place') return; m.close(); opts.onTransit({ cat, city: it.type === 'city' ? { name: it.x.name, lat: it.x.lat, lon: it.x.lon } : null }); return; }
    // v134: шаг «Города»: свой город этой страны уже выбран — просто закрываем; город другой страны сюда не подходит
    // v200: и в окне «Новая поездка» — свой город этой страны выбирается (onCity)
    if (opts.onCity) { if (it.type === 'city' && it.c.id === ctx?.id) { m.close(); opts.onCity({ name: it.x.name, lat: it.x.lat, lon: it.x.lon }); } else toast(ctx ? `Это не\u00A0${ctx.name}` : 'Выберите город', 2600); return; }
    if (isHome) { if (it.type !== 'city') return; m.close(); setHomeCity({ name: it.x.name, lat: it.x.lat, lon: it.x.lon, iso2: it.c.iso2 }); return; }
    if (wishAdd && it.type === 'country' && it.c.status !== 'wish') { m.close(); wishAgain(it.c, true); return; }   // v192: «Хочу снова»
    // v212 (Роман, 4A): своя страна или свой город — открывают страницу; новая поездка — пилюля «+ поездка» справа в строке
    m.close(); openMine(it);
  }
  async function pickWorld(r, row) {
    if (S.picking || m.closed()) return;   // W-164
    let item = r;
    S.picking = true; row?.setAttribute('data-busy', '');   // v325: был aria-busy — плашка «ищем» (css #add-results .row[data-busy])
    try { item = await geo.resolve(r, { signal: S.ac?.signal }); }
    catch (e) { if (e && e.name === 'AbortError') return; console.warn(e); toast(T.down.join('. '), 4000); return; }
    finally { S.picking = false; row?.removeAttribute('data-busy'); }
    if (!m.closed()) picked(item);   // W-164: пока искали, окно закрыли
  }
  // v206: выбранная строка (из мира или из справочника городов) — дальше одинаково
  function picked(item) {
    if (m.closed()) return;   // W-164: второе касание по строке, чипу города или «Добавить» после закрытия окна
    if (tr) {
      const cat = store.byIso.get(item.iso2);
      if (!cat || (item.kind !== 'city' && item.kind !== 'country')) { toast(cat ? 'Выберите страну или город' : 'Не удалось понять страну. Выберите страну', 3000); return; }
      m.close(); opts.onTransit({ cat, city: item.kind === 'city' ? { name: String(item.name).slice(0, 80), lat: item.lat, lon: item.lon } : null }); return;
    }
    if (isHome) { m.close(); setHomeCity({ name: String(item.name).slice(0, 80), lat: item.lat, lon: item.lon, iso2: item.iso2 }); return; }
    // v134: шаг «Города» в «Планах»: найденный город сразу уходит в страну «Хочу», без окна «Хочу в город»
    if (opts.onCity) { if (item.kind !== 'city' || (ctx && item.iso2 && item.iso2 !== ctx.iso2)) { toast(ctx ? `Это не\u00A0${ctx.name}` : 'Выберите город', 2600); return; } m.close(); opts.onCity({ name: String(item.name).slice(0, 80), lat: item.lat, lon: item.lon }); return; }
    const have = wishAdd ? null : mineFor(item);
    if (have) { m.close(); openMine(have); return; }   // v212 (4A): своё — страница
    m.close();
    if (item.kind === 'country') { const cat = store.byIso.get(item.iso2), ex = cat && store.country(cat.id);
      if (wishAdd && ex && ex.status !== 'wish') { wishAgain(ex, true); return; }   // v192: страна, где были, — «Хочу снова», статус не трогаем
      if (cat) setTimeout(() => openConfirmCountry(cat, wishAdd ? 'wish' : undefined), 200); return; }
    if (item.kind === 'city') { setTimeout(() => openConfirmCity({ name: item.name.slice(0, 80), lat: item.lat, lon: item.lon, iso2: item.iso2, sub: item.sub }, ctx, { wish: wishAdd }), 200); return; }
    setTimeout(() => openConfirmPlace({ ...item, typed: S.q }), 200);
  }
  // «Точка на карте» (v43): окно уезжает, над картой — прицел; страна — по контуру под точкой (startAim)
  function manual() { if (m.closed()) return; const name = S.q; m.close(); startAim({ name, country: ctx }); }
  function setHomeCity(pt) { if (opts.onHome) opts.onHome(pt); else { store.setHome(pt); toast('Дом: ' + pt.name); } }

  // ——— отрисовка
  let opts_ = [];
  const option = (onPick, lead, t, s, right) => {
    const el = h('button', { type: 'button', class: 'row', onclick: onPick },
      h('span', { class: 'lead' }, lead), h('div', { class: 'main' }, h('div', { class: 't' }, t), s ? h('div', { class: 's' }, s) : null), right);
    opts_.push(el); return el;
  };
  // v325: data-g — название группы для порядка групп в окне «+» (раньше читалось из role/aria-label)
  const group = (t, rows, aside) => rows.length ? h('div', { 'data-g': t }, sec(t, { aside }), h('div', { class: 'list' }, rows)) : null;
  const plusMark = () => h('span', { class: 'ibtn add-plus' }, ico('plus', 18, 2.3));
  const haveMark = () => h('span', { class: 'have' }, ico('check', 15, 2.8), 'есть');
  const chev = () => h('span', { class: 'chev', html: svg.chev });
  const neutral = (k) => k === 'place' ? placeDot() : h('span', { class: 'kind plain' }, ico(k === 'address' ? 'home' : 'pin', 17));
  const STATUS_WORD = { visited: () => 'был(а)', wish: () => 'хочу' };   // v58: «Хочу» везде одним словом, как в списках
  const mineRow = (it) => {
    const { c } = it, q = S.q;
    // v192: в «Хочу поехать» страна, где были, — действие «Хочу снова» (уже в планах — «в планах»)
    if (it.type === 'country' && wishAdd && c.status !== 'wish') return option(() => pickMine(it), flagEl(c.iso2), hl(c.name, q), `Страна · ${STATUS_WORD[c.status]?.() || ''}`,
      c.again ? h('span', { class: 'have' }, ico('check', 15, 2.8), 'в\u00A0планах') : h('span', { class: 'again-act' }, ico('plus', 15, 2.3), 'Хочу снова'));
    // v212 (Роман, 4A): строка своей страны или города — касание открывает страницу, справа маленькая пилюля «+ поездка»
    const withTrip = !wishAdd && !isHome && !opts.onCity && !tr && c.status !== 'wish';
    const pair = (row) => !withTrip ? row : h('div', { class: 'row-pair' }, row,
      h('button', { type: 'button', class: 'trip-pill', onclick: () => { if (m.closed()) return; haptic(); m.close(); tripTo(c, it.type === 'city' ? it.x : null); } }, ico('plus', 13, 2.6), 'поездка'));
    if (it.type === 'country') return pair(option(() => pickMine(it), flagEl(c.iso2), hl(c.name, q), `Страна · ${STATUS_WORD[c.status]?.() || ''}`, withTrip ? null : chev()));
    if (it.type === 'city') return pair(option(() => pickMine(it), flagEl(c.iso2), hl(it.x.name, q), `Город · ${c.name}`, withTrip ? null : chev()));
    return option(() => pickMine(it), placeDot(), hl(it.p.name, q), ['Место', [it.p.city, c.name].filter(Boolean).join(', ')].join(' · '), chev());
  };
  const worldRow = (r) => {
    const have = !isHome && mineFor(r);
    const lead = r.kind === 'city' || r.kind === 'country' ? flagEl(r.iso2) : neutral(r.kind);
    const word = r.kind === 'place' ? placeWord(r.cat, r.word) : { city: 'Город', address: 'Адрес', country: 'Страна' }[r.kind];
    return option((e) => pickWorld(r, e.currentTarget), lead, hl(r.name, S.q), [word, r.sub].filter(Boolean).join(' · '), have ? haveMark() : plusMark());
  };
  // ——— v231: строка окна «+»: флаг, название, подпись и справа две кнопки — «Был» (нейтральная) и «Хочу» (тихий акцент), только
  // текст, касание 44 pt. Уже в «Планах» — «Хочу» залита акцентом; уже были — «Был» отмечена. Своё — касание по названию открывает страницу
  const WAS = () => 'Был(а)';
  const prRow = ({ lead, name, sub, was, wish, onWas, onWish, onOpen }) => {
    const st = [was && `уже ${'был(а)'}`, wish && 'в планах'].filter(Boolean);
    const main = [h('span', { class: 'lead' }, lead), h('div', { class: 'main' }, h('div', { class: 't' }, hl(name, S.q)),
      h('div', { class: 's' }, st.length ? h('span', { class: 'pr-st' + (wish ? ' wish' : '') }, st.join(' · ')) : sub))];
    return h('div', { class: 'row pr-row' },
      onOpen ? h('button', { type: 'button', class: 'pr-main', onclick: () => { if (m.closed()) return; haptic(); m.close(); onOpen(); } }, main) : h('div', { class: 'pr-main' }, main),
      h('button', { type: 'button', class: 'pr-b pr-was' + (was ? ' on' : ''), onclick: (e) => { haptic(); onWas(e.currentTarget); } }, WAS()),
      h('button', { type: 'button', class: 'pr-b pr-wish' + (wish ? ' on' : ''), onclick: (e) => { haptic(); onWish(e.currentTarget); } }, 'Хочу'));
  };
  const catOf = (c) => store.byId.get(c.id) || store.byIso.get(c.iso2);
  const plusMine = (it) => {
    const { c } = it, cat = catOf(c), wishC = c.status === 'wish';
    if (it.type === 'country') return prRow({ lead: flagEl(c.iso2), name: c.name, sub: `Страна · ${c.region || ''}`, was: !wishC, wish: wishC || !!c.again,
      onWas: () => plusWas(cat), onWish: () => plusWish(cat), onOpen: () => openMine(it) });
    const x = it.x, pt = { name: x.name, lat: x.lat, lon: x.lon };
    return prRow({ lead: flagEl(c.iso2), name: x.name, sub: `Город · ${c.name}`, was: !wishC, wish: wishC,
      onWas: () => plusWas(cat, pt), onWish: () => plusWish(cat, pt), onOpen: () => openMine(it) });
  };
  const plusCountry = (cat) => prRow({ lead: flagEl(cat.iso2), name: cat.name, sub: `Страна · ${cat.region}`, was: false, wish: false, onWas: () => plusWas(cat), onWish: () => plusWish(cat) });
  const plusWorld = (r) => {
    const have = mineFor(r);
    if (have && (have.type === 'city' || have.type === 'country')) return plusMine(have);
    const word = r.kind === 'country' ? 'Страна' : 'Город';
    const go = (f) => async (btn) => { const it = await resolvePick(r, btn); if (!it) return; const cat = store.byIso.get(it.iso2);
      if (!cat) { toast('Не удалось понять страну', 3000); return; }
      f(cat, it.kind === 'city' ? { name: String(it.name).slice(0, 80), lat: it.lat, lon: it.lon, hint: hintOf(it, cat) } : null); };
    return prRow({ lead: flagEl(r.iso2), name: r.name, sub: [word, r.sub].filter(Boolean).join(' · '), was: false, wish: false,
      onWas: go(plusWas), onWish: go(plusWish) });
  };
  const hintOf = (it, cat) => { const s = String(it.sub || '').split(',')[0].trim(); return s && s !== it.name && s !== cat?.name ? s.slice(0, 40) : ''; };
  async function resolvePick(r, btn) {
    if (S.picking) return null;
    S.picking = true; btn?.setAttribute('data-busy', '');   // v325: был aria-busy (css .add-plus .pr-b[data-busy])
    try { return await geo.resolve(r, { signal: S.ac?.signal }); }
    catch (e) { if (!(e && e.name === 'AbortError')) { console.warn(e); toast(T.down.join('. '), 4000); } return null; }
    finally { S.picking = false; btn?.removeAttribute('data-busy'); }
  }
  // «Был»: город — сразу окно даты «год → месяц» (месяц или «Не помню месяц» сохраняет); страна без города — окно с выбором города
  function plusWas(cat, city) {
    if (!cat || m.closed()) return;   // W-164: второй тап по «Был» — окно уже закрыто
    m.close();
    if (!city) { setTimeout(() => openConfirmCountry(cat, 'visited', { quick: true }), 200); return; }
    setTimeout(() => visitPick(cat, city), 200);
  }
  // «Хочу»: сохраняется сразу, без окна; тост «Аргентина — в „Планах“ · Отменить»
  function plusWish(cat, city) {
    if (!cat || m.closed()) return;   // W-164: второй тап по «Хочу» не добавляет второй раз
    m.close();
    plusWishSave(cat, city);
  }
  const msg = ([t, s], retryBtn) => h('div', { class: 'search-msg' }, h('span', { class: 'ico' }, ico('globe', 20)),
    h('div', null, h('div', { class: 't' }, t), h('div', { class: 's' }, s), retryBtn ? h('button', { type: 'button', class: 'btn secondary', onclick: retry }, 'Повторить') : null));
  const skeleton = () => h('div', { class: 'list skel' }, [0, 1, 2].map(() => h('div', { class: 'row' }, h('span', { class: 'lead' }, h('i')), h('div', { class: 'main' }, h('i', { class: 'a' }), h('i', { class: 'b' })))));
  const exit = (ic, t, s, f) => option(f, h('span', { class: 'kind plain' }, ico(ic, 17)), t, s, chev());

  function render() {
    opts_ = [];
    const q = S.q, out = [];
    if (!q) {
      if (plus) { /* v231: до ввода — только поле (подсказку под полем Роман убрал) */ }
      else if (tr) out.push(h('div', { class: 'note' }, 'Страна или город пересадки. Транзит не\u00A0входит в\u00A0счёт стран.'));
      else out.push(h('div', { class: 'note' }, isHome ? (opts.note || 'Город, где вы живёте.') : opts.onCity && ctx ? (wishAdd ? `Город в\u00A0стране «${ctx.name}»\u00A0— он сразу добавится в\u00A0планы.` : `Город в\u00A0стране «${ctx.name}».`) : only === 'city' ? (ctx ? `Город в\u00A0стране «${ctx.name}».` : 'Найдите город\u00A0— страна отметится сама.') : REV && ctx ? `Сначала\u00A0— города и\u00A0места в\u00A0стране «${ctx.name}». Можно найти и\u00A0любое другое место мира.` : 'Свои страны, города и\u00A0места найдутся сразу, даже без интернета.'));
      // v176 (выбор Романа): до ввода — до 5 последних добавленных городов строками (из карточки страны — города этой страны)
      if (!tr && !plus && !isHome && !only && !opts.onCity && (ctx || !wishAdd)) out.push(group('Недавние города', recentCities(ctx).map(mineRow)));
      // v206: «+ Город» в карточке страны — чипы: столица и популярные города этой страны (своих среди них нет), касание — как строка поиска
      if (only === 'city' && ctx && !isHome && !opts.onCity && pc) {
        const own = store.country(ctx.id)?.cities || [];
        const chips = popFor(pc, ctx.iso2).filter(p => !own.some(x => sameCityPt(x, p, 1e9))).slice(0, 10);
        if (chips.length) out.push(h('div', { class: 'chips pop-chips add-chips', 'data-g': 'Популярные города' }, chips.map(x => h('button', { type: 'button', onclick: () => { haptic(); picked({ kind: 'city', provider: 'catalog', name: x.name, lat: x.lat, lon: x.lon, iso2: ctx.iso2 }); } },
          h('span', { class: 'pl' }, ico('plus', 14, 2.6)), x.name, isCapital(ctx.iso2, x) ? h('span', { class: 'cap' }, 'столица') : null))));
      }
      if (only === 'place') out.push(h('div', { 'data-g': 'Другие способы' }, h('div', { class: 'list' }, exit('pin', 'Поставить точку на карте', 'подвиньте карту\u00A0— точка встанет в\u00A0центр', manual))));
    } else {
      const { mine, countries } = S.local;
      if (S.status === 'offline') out.push(msg(T.offline, true));
      if (S.status === 'error') out.push(msg(T.down, true));
      out.push(group('У вас', (isHome ? mine.filter(it => it.type === 'city') : mine).map(plus ? plusMine : mineRow), S.status === 'offline' ? 'без интернета' : null));
      const w = S.world || [];
      const fresh = w.filter(r => r.kind !== 'country');
      // справочные города, которые уже стоят в «У вас», второй раз не показываем
      const cr = (S.cat || []).filter(c => !mine.some(it => it.type === 'city' && it.c.iso2 === c.iso2 && sameCityPt(it.x, c, 1e9)));
      if (S.status === 'loading' && cr.length) out.push(group('Города', cr.map(plus ? plusWorld : worldRow)));
      if (S.status === 'loading') out.push(h('div', { 'data-g': T.loading }, sec(T.loading), skeleton()));
      else {
        // v63: в «Новом месте» строка про города не нужна — первой идёт само место («Bernabéu · Стадион»)
        // v42: подсказки (Photon) не знают русских названий чужих городов («Рим», «Париж») — если ничего не начинается с набранного,
        // первой строкой предлагаем полный поиск (Nominatim, по-русски), а не прячем его под нерелевантными местами
        const ql = q.toLowerCase();
        if (S.status === 'done' && S.source === 'suggest' && fresh.length && hasCyrillic(q) && only !== 'place' && !cr.some(r => normRu(r.name).startsWith(normRu(q))) && !fresh.some(r => r.kind === 'city' && r.name.toLowerCase().startsWith(ql)))
          out.push(h('div', { 'data-g': 'Искать подробнее' }, h('div', { class: 'list' }, exit('search', `Найти «${q}» по всему миру`, 'русские названия городов\u00A0— OpenStreetMap', () => find()))));
        // v42: города — первыми (раньше «Места» стояли выше, и «Казань · Место» перехватывала нажатие)
        // app-review №2: город, который уже стоит в «У вас», второй раз («✓ есть») не показываем; когда нашёлся
        // сам город, «Места» с тем же названием (сёла, станции) — не больше трёх, остальное — по «Найти»
        let wc = fresh.filter(r => r.kind === 'city'), wp = fresh.filter(r => r.kind === 'place' || r.kind === 'address'), pMax = 6;
        // v206: города из справочника — первыми; те же города из онлайн-поиска (≤ 15 км, та же страна) второй раз не показываем
        wc = wc.filter(r => !cr.some(c => c.iso2 === r.iso2 && distanceKm(c, r) < 15));
        // v206: «+ Город» в стране — города этой страны; одноимённые в других странах (Виктория в Канаде) — отдельной группой ниже
        let wOther = [];
        if (catIso()) { wOther = wc.filter(r => r.iso2 && r.iso2 !== ctx.iso2); wc = wc.filter(r => !wOther.includes(r)); }
        if (REV && !isHome) {
          const shown = new Set(mine.filter(it => it.type === 'city').map(it => it.x));
          wc = wc.filter(r => { const f = mineFor(r); return !(f && f.type === 'city' && shown.has(f.x)); });
          if ([...shown].some(x => x.name.toLowerCase() === ql) || wc.some(r => r.name.toLowerCase() === ql)) pMax = 3;
        }
        const wr = plus ? plusWorld : worldRow;
        out.push(group('Города', [...cr.map(wr), ...wc.slice(0, Math.max(2, 6 - cr.length)).map(wr)]));
        if (wOther.length) out.push(group('В других странах', wOther.slice(0, 3).map(wr)));
        if (only === 'place') out.push(group('Места', wp.slice(0, pMax).map(worldRow)));
      }
      // страны: свой список работает без сети, Photon добавляет страны по латинским названиям
      const cs = [...countries];
      for (const r of w) if (r.kind === 'country') { const cat = store.byIso.get(r.iso2); if (cat && !store.country(cat.id) && !cs.includes(cat)) cs.push(cat); }
      out.push(group('Страны', cs.slice(0, 4).map(cat => plus ? plusCountry(cat) : option(() => { m.close(); if (tr) { opts.onTransit({ cat, city: null }); return; } setTimeout(() => openConfirmCountry(cat, wishAdd ? 'wish' : undefined), 200); }, flagEl(cat.iso2), hl(cat.name, q), `Страна · ${cat.region}`, plusMark()))));
      if (S.status === 'done' || S.status === 'offline' || S.status === 'error') {
        const nothing = S.status === 'done' && !fresh.length;
        if (nothing && !mine.length && !cs.length && !cr.length) out.push(h('div', { class: 'note empty-note' }, T.empty));
        const exits = [];
        if (nothing && hasCyrillic(q) && !cr.length) exits.push(exit('search', 'Искать латиницей', `«${toLatin(q)}»`, searchLatin));
        if (nothing && S.source === 'suggest') exits.push(exit('search', 'Искать подробнее', 'по всему каталогу OpenStreetMap', () => find()));
        if (nothing && only === 'place') exits.push(exit('pin', 'Поставить точку на карте', 'подвиньте карту\u00A0— точка встанет в\u00A0центр', manual));
        if (exits.length) out.push(h('div', { 'data-g': 'Другие способы' }, h('div', { class: 'list' }, exits)));
      }
      if (S.status !== 'offline' && q.length >= 2) out.push(h('div', { class: 'attrib' }, geo.attribution));
    }
    // v231: в окне «+» страны — сразу под своими (выше городов мира)
    if (plus) { const lab = (e) => e && e.getAttribute && e.getAttribute('data-g'); const i = out.findIndex(e => lab(e) === 'Страны');
      if (i > 0) { const [g] = out.splice(i, 1); const j = out.findIndex(e => lab(e) === 'У вас'); out.splice(j >= 0 ? j + 1 : Math.max(0, out.findIndex(e => lab(e) != null)), 0, g); } }
    results.replaceChildren(...out.filter(Boolean));
  }
  // стрелки — по строкам (выбранная — плашка #314462), Enter — выбрать строку или искать подробнее
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!opts_.length) return;
      e.preventDefault();
      // v325: выбранная строка — data-active (был aria-selected; css #add-results .row[data-active])
      if (opts_[S.active]) opts_[S.active].removeAttribute('data-active');
      S.active = (S.active + (e.key === 'ArrowDown' ? 1 : -1) + opts_.length) % opts_.length;
      const el = opts_[S.active]; el.setAttribute('data-active', ''); el.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (opts_[S.active]) opts_[S.active].click(); else { find(); input.blur(); }
    }
  });
  input.addEventListener('input', onInput);
  if (opts.query) { input.value = opts.query; }
  onInput();
  return m;
}

// ——— подтверждение места из поиска: название, город, заметка. Тип не спрашиваем — потом можно поменять. Точка с карты — openPointPlace.
function openConfirmPlace(item) {
  let cat = (item.iso2 && store.byIso.get(item.iso2)) || null;
  const typed = (item.typed || '').trim();
  // v58: название — из OpenStreetMap (поиск уже отдаёт русское, если оно там есть). Набранный запрос («парк») больше не
  // подставляем вместо имени («Park Güell»): его можно взять одной ссылкой, если это и правда название
  const offerTyped = typed.length >= 3 && hasCyrillic(typed) && !hasCyrillic(item.name || '') && item.kind !== 'address' && cap(typed) !== item.name;
  const name = h('input', { value: item.name || '', autocomplete: 'off', placeholder: 'Например, Пляж у маяка', maxlength: 120 });
  const alt = offerTyped ? h('button', { type: 'button', class: 'link alt-name', onclick: () => { name.value = cap(typed); alt.remove(); } }, `Назвать «${cap(typed)}»`) : null;
  const card = h('div', { class: 'row single' }, h('span', { class: 'lead' }, item.kind === 'address' ? h('span', { class: 'kind plain' }, ico('home', 17)) : placeDot()),
    h('div', { class: 'main' }, h('div', { class: 't' }, item.name), h('div', { class: 's' }, item.sub || '')));
  let city = null, addCity = false;
  const near = () => { const c = cat && store.country(cat.id); return c ? c.cities.map(x => ({ x, d: distanceKm(x, item) })).sort((a, b) => a.d - b.d) : []; };
  const initCity = () => {
    const own = near();
    const same = item.city && own.find(o => o.x.name.toLowerCase() === item.city.toLowerCase());
    if (same) { city = same.x.name; addCity = false; }
    else if (own[0] && own[0].d < 50) { city = own[0].x.name; addCity = false; }
    else { city = null; addCity = !!item.city && !(own[0] && own[0].d < 15); }
  };
  const cityBox = h('div'), countryBox = h('div');
  const drawCity = () => {
    const own = near().slice(0, 8);
    // свой город рядом (< 15 км) — это он же, даже если названия разные (Лиссабон / Lisboa)
    const offerNew = item.city && !own.some(o => o.x.name.toLowerCase() === item.city.toLowerCase() || o.d < 15);
    cityBox.replaceChildren(...(own.length || offerNew ? [sec('Город'),
      own.length ? h('div', { class: 'chips' }, [...own.map(o => o.x.name), null].map(n => h('button', { type: 'button', class: !addCity && city === n ? 'on' : '', onclick: () => { city = n; addCity = false; drawCity(); } }, n || 'Без города'))) : null,
      offerNew ? h('label', { class: 'check-row' }, h('input', { type: 'checkbox', checked: addCity, onchange: (e) => { addCity = e.target.checked; if (addCity) city = null; drawCity(); } }), h('span', null, `И добавить город «${item.city}»`)) : null].filter(Boolean) : []));
  };
  const drawCountry = () => {
    const ex = cat && store.country(cat.id);
    countryBox.replaceChildren(
      !cat ? h('button', { type: 'button', class: 'row single', onclick: () => openCountryPicker(null, (c) => { cat = c; initCity(); drawCountry(); drawCity(); }) },
        h('span', { class: 'lead' }, cat ? flagEl(cat.iso2) : ico('flag', 20)), h('div', { class: 'main' }, h('div', { class: 't' }, cat ? cat.name : 'Выберите страну'), h('div', { class: 's' }, cat ? (ex ? 'уже есть' : 'новая страна') : 'страну не узнали')), h('span', { class: 'link' }, 'Изменить')) : '',
      cat && !ex ? h('div', { class: 'note' }, `Страны «${cat.name}» нет в\u00A0«Хочу поехать»\u00A0— сначала добавьте её с\u00A0городом.`) : '');
  };
  initCity(); drawCountry(); drawCity();
  const note = h('textarea', { rows: 2, placeholder: 'Что заказать, кому советовать…' });
  modal({
    title: 'Новое место', left: 'Отмена', right: 'Добавить', full: true, isDirty: () => !!note.value.trim(),
    content: [card, labeled('Название', name), alt, countryBox, cityBox, labeled('Заметка (необязательно)', note)],
    onRight: (close) => {
      const n = name.value.trim().slice(0, 120);
      if (!n) { toast('Введите название места'); name.focus(); return; }
      if (!cat) { toast('Выберите страну'); return; }
      // v212 (Роман, п.6): места — только в странах «Хочу»; где уже были — это заметка города
      const ex = store.country(cat.id);
      if (ex && ex.status !== 'wish') { toast(`В\u00A0стране «${cat.name}» вы уже ${'были'}\u00A0— запишите это в\u00A0заметку города`, 4500); return; }
      // v212: страна без города не появляется — место только в стране, которая уже есть в «Хочу поехать»
      if (!ex) { toast(`Сначала добавьте «${cat.name}» в\u00A0«Хочу поехать» с\u00A0городом`, 4000); return; }
      const newCity = addCity && item.city ? store.addCity(cat.id, { name: item.city.slice(0, 80), lat: item.lat, lon: item.lon, years: [] }) : null;
      store.savePlace(cat.id, { kind: 'sight', name: n, city: (addCity ? newCity || item.city : city) || undefined, lat: item.lat, lon: item.lon, note: note.value.trim() || undefined });
      close(); haptic();
      select(cat.id); flyToCity(item);
      toast(`Добавлено: ${n}`);
      maybeFirstRun();
    },
  });
  if (!name.value) name.focus({ preventScroll: true });
}

// ——— «Точка на карте» (v43): настоящая точка. Окно и шторка уезжают, в центре карты — янтарная капля-прицел;
// пользователь двигает и приближает карту как обычно, «Поставить здесь» берёт центр. Страна — по контуру под точкой (офлайн).
let aim = null;
const AIM_SVG = () => `<svg viewBox="0 0 40 52" width="40" height="52"><path d="M20 50.5S3 35.2 3 20.2a17 17 0 0 1 34 0C37 35.2 20 50.5 20 50.5z" fill="${TH.globe.pin}" stroke="${TH.globe.pinEdge}" stroke-width="1.6"/><circle cx="20" cy="20" r="6.5" fill="${TH.globe.pinEdge}"/><circle cx="20" cy="20" r="5" fill="${TH.globe.dropDot}"/></svg>`;
function aimTarget(cid) {
  if (!cid) return null;
  const x = ui.focusCity && ui.selected === cid && store.city(cid, ui.focusCity);
  if (x) return { lon: x.lon, lat: x.lat };
  // уже смотрим на эту страну крупно — остаёмся там же
  if (globe.k >= 8 && globe.hitTest(globe.cx, globe.cy) === cid) return null;
  return countryPoint(cid);
}
// ближайший свой город этой страны не дальше 50 км
function nearCity(cid, pt, km = 50) {
  const c = store.country(cid); if (!c) return null;
  let best = null, bd = km;
  for (const x of c.cities) { const d = distanceKm(x, pt); if (d <= bd) { bd = d; best = x; } }
  return best;
}
// страна под прицелом — по контуру; у берега контуры упрощены (Лиссабон «в реке»), поэтому если под точкой вода —
// свой город ≤ 15 км, затем ближайший контур в радиусе ~8 км (по кругу на экране). Всё офлайн.
function countryUnderAim() {
  const byHit = (x, y) => { const id = globe.hitTest(x, y); return id ? store.byId.get(id) || null : null; };
  const c0 = byHit(globe.cx, globe.cy); if (c0) return c0;
  const pt = { lon: globe.lon0, lat: globe.lat0 };
  for (const c of store.all) for (const x of c.cities) if (distanceKm(x, pt) <= 15) return store.byId.get(c.id) || null;
  const px = globe.R / 6371;
  for (const km of [3, 8]) for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, r = Math.max(3, km * px);
    const c = byHit(globe.cx + r * Math.cos(a), globe.cy + r * Math.sin(a)); if (c) return c;
  }
  return null;
}
const longPressKnown = () => { try { return localStorage.getItem('world-longpress') === '1'; } catch { return false; } };
function startAim(o = {}) {
  if (aim) return;
  if (pathState) stopPath();
  const reduce = rm();
  const tgt = o.at || aimTarget(o.country?.id || ui.selected) || { lon: globe.lon0, lat: globe.lat0 };
  const k = globe.k >= 40 ? Math.min(maxK(), globe.k) : 45;      // уровень города
  const at = h('div', { class: 'aim-at' }, h('span', { class: 'aim-shadow' }), h('span', { class: 'aim-drop', html: AIM_SVG() }));
  const where = h('div', { class: 'aim-where' });
  const placeBtn = h('button', { type: 'button', class: 'btn', onclick: () => place() }, 'Поставить здесь');
  const bar = h('div', { class: 'aim-bar' }, h('button', { type: 'button', class: 'btn sec', onclick: () => end(true) }, 'Отмена'), placeBtn);
  const root = h('div', { id: 'aim' },
    h('div', { class: 'aim-hint' }, 'Подвиньте карту — точка встанет в центр'), at, where, bar);
  aim = { o, at, where, root, prevSnap: sheet.snap, key: '', t: 0, cam: { lon: globe.lon0, lat: globe.lat0, k: globe.k } };
  document.body.append(root);
  document.body.classList.add('aiming');
  pgSheetInert();
  // шторка уезжает вниз совсем; при «уменьшении движения» — сразу
  sheet.snap = 'peek';
  if (reduce) { sheet.animating = false; setSheetY(0); } else sheet.animating = { from: sheet.y, to: 0, t0: performance.now(), dur: 320 };
  ui.touched = true; inertia = null;
  flyTo(tgt.lon, tgt.lat, k, reduce ? 1 : 900);
  requestAnimationFrame(() => { root.classList.add('show'); placeBtn.focus({ preventScroll: true }); });
  const onKey = (e) => {
    if (document.querySelector('#modals .modal')) return;
    if (e.key === 'Escape') { e.preventDefault(); end(true); return; }
    if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); place(); return; }
    const step = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
    if (step) { e.preventDefault(); anim = null; rotateBy(step[0], step[1]); globe.dirty = true; return; }
    if (e.key === '+' || e.key === '=' || e.key === '-') { e.preventDefault(); anim = null; globe.k = Math.max(minK(), Math.min(Math.max(maxK(), globe.k), globe.k * (e.key === '-' ? 0.8 : 1.25))); globe.dirty = true; }
  };
  addEventListener('keydown', onKey);
  // свайп вниз по панели с кнопками — отмена (как у окон)
  let sy = null;
  bar.addEventListener('touchstart', (e) => { sy = e.touches.length === 1 ? e.touches[0].clientY : null; }, { passive: true });
  bar.addEventListener('touchmove', (e) => { if (sy != null && e.touches[0].clientY - sy > 60) { sy = null; end(true); } }, { passive: true });
  function end(cancel) {
    if (!aim) return;
    removeEventListener('keydown', onKey);
    const prev = aim.prevSnap, cam = aim.cam;
    aim = null;
    document.body.classList.remove('aiming');
    pgSheetInert();
    root.classList.remove('show');
    setTimeout(() => root.remove(), reduce ? 0 : 220);
    // v58: «Отмена» — камера туда, где была до прицела (с общего вида — обратно к общему виду, шапка и «+» возвращаются)
    if (cancel) { snapTo(prev); flyTo(cam.lon, cam.lat, cam.k); try { (TB.bar && TB.bar.action || $('#btn-add')).focus({ preventScroll: true }); } catch { } }   // v198: «+» — в меню
    else { sheet.snap = prev; }
  }
  function place() {
    if (!aim) return;
    const lon = norm180(globe.lon0), lat = globe.lat0;
    const cat = countryUnderAim();
    if (!cat) { toast('Здесь нет страны — подвиньте точку на сушу', 3000, 'error'); return; }
    if (o.country && cat.id !== o.country.id) { toast(`Точка не\u00A0в\u00A0стране «${o.country.name}»\u00A0— подвиньте карту`, 3000, 'error'); return; }   // v212: место — только в своей стране «Хочу»
    end(false);
    openPointPlace({ lon, lat, cat, name: o.name || '' });
  }
}
// каждый кадр: капля — в центре карты (он сдвигается, пока уезжает шторка), «приподнята», пока карта движется;
// под ней — страна и свой город рядом (считаем, когда карта остановилась)
function aimFrame() {
  const a = aim;
  a.at.style.transform = a.where.style.transform = `translate3d(${globe.cx}px, ${globe.cy}px, 0)`;
  const moving = !!anim || !!inertia || globe.interacting;
  a.at.classList.toggle('lift', moving);
  const key = `${globe.lon0.toFixed(4)},${globe.lat0.toFixed(4)}`;
  if (moving) { if (a.where.textContent) a.where.classList.add('dim'); return; }
  if (key === a.key) return;
  a.key = key;
  const cat = countryUnderAim();
  const x = cat && nearCity(cat.id, { lon: globe.lon0, lat: globe.lat0 });
  a.where.classList.remove('dim');
  a.where.replaceChildren(...(cat ? [h('span', { class: 'lbl' }, flagEl(cat.iso2, 's'), h('span', null, [cat.name, x?.name].filter(Boolean).join(' · ')))] : []));
  a.where.hidden = !cat;
}
// компактное «Новое место» для точки с карты: название и заметка необязательны, страна и город — уже известны
function openPointPlace({ lon, lat, cat, name: typed }) {
  const ex = store.country(cat.id);
  const x = nearCity(cat.id, { lon, lat });
  const fallback = x ? `${x.name} · точка` : 'Точка на карте';
  const name = h('input', { value: typed || '', autocomplete: 'off', placeholder: fallback, maxlength: 120 });
  const note = h('textarea', { rows: 2, placeholder: 'Что здесь, кому советовать…' });
  const line = h('div', { class: 'row single point-where' }, h('span', { class: 'lead' }, flagEl(cat.iso2)),
    h('div', { class: 'main' }, h('div', { class: 't' }, [cat.name, x?.name].filter(Boolean).join(' · ')),
      !ex ? h('div', { class: 's' }, 'Страна добавится') : null));
  const add = (close) => {
    const n = name.value.trim().slice(0, 120) || fallback;
    if (!store.country(cat.id)) { toast(`Сначала добавьте «${cat.name}» в\u00A0«Хочу поехать» с\u00A0городом`, 4000); return; }   // v212: страна без города не появляется
    store.savePlace(cat.id, { kind: 'sight', name: n, city: x?.name || undefined, lat, lon, note: note.value.trim() || undefined });
    close(); haptic();
    const k = globe.k;
    select(cat.id);
    flyTo(lon, lat, k);              // остаёмся там, где поставили: точка видна на карте
    toast(`Добавлено: ${n}`);
    maybeFirstRun();
  };
  const m = modal({ title: 'Новое место', left: 'Отмена', right: 'Добавить', onRight: add, isDirty: () => name.value !== (typed || '') || !!note.value.trim(),
    onClose: () => { if (!document.body.classList.contains('aiming')) snapTo(sheet.snap); },
    content: [labeled('Название (необязательно)', name), labeled('Заметка (необязательно)', note), line] });
  m.root.classList.add('point');
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); m.run(); } });   // W-164: Enter — как «Добавить», один раз
}

// v43: «Новый город» — только из поиска. Без выбора статуса (v100: где жил — в Профиле, «Где я жил»);
// здесь — необязательные чипы «Когда были». Новая страна (или из «Хочу») становится «Были».
function openConfirmCity(item, presetCountry, { wish = false } = {}) {
  let cat = store.byIso.get(item.iso2) || (presetCountry ? store.byId.get(presetCountry.id) : null);
  // v200: «Был» — город из поиска сразу в окно «Новая поездка» (страна подставлена, остаются год и месяц); страну не узнали — сначала выбрать
  if (!wish) {
    const hint0 = (() => { const s = String(item.sub || '').split(',')[0].trim(); return s && s !== item.name && s !== cat?.name ? s.slice(0, 40) : ''; })();
    const go = (c) => openConfirmCountry(c, 'visited', { city: { name: String(item.name || '').slice(0, 80), lat: item.lat, lon: item.lon, hint: hint0 } });
    if (cat) go(cat); else openCountryPicker(null, (c) => setTimeout(() => go(c), 200));
    return;
  }
  let years = [];
  // v72: в стране уже есть тёзка далеко отсюда — сразу предлагаем имя с уточнением: «Портленд (Мэн)»
  const hint = (() => { const s = String(item.sub || '').split(',')[0].trim(); return s && s !== item.name && s !== cat?.name ? s.slice(0, 40) : ''; })();
  const ex0 = cat && store.country(cat.id);
  const name0 = ex0 && item.name && !store.sameCity(ex0, item.name, item) ? store.freeName(ex0, item.name, hint) : (item.name || '');
  const name = h('input', { value: name0, placeholder: 'Например, Казань', autocomplete: 'off' });
  const countryBox = h('div');
  const drawCountry = () => {
    const ex = cat && store.country(cat.id);
    countryBox.replaceChildren(h('button', { class: 'row single', style: 'margin-bottom:10px', onclick: () => openCountryPicker(null, (c) => { cat = c; drawCountry(); }) },
      h('span', { class: 'lead' }, cat ? flagEl(cat.iso2) : ico('flag', 20)),
      h('div', { class: 'main' }, h('div', { class: 't' }, cat ? cat.name : 'Выберите страну'), h('div', { class: 's' }, !cat ? 'выберите вручную' : wish ? (!ex ? 'добавится в «Хочу поехать»' : ex.status === 'wish' ? 'в планах' : `вы уже ${'были'} в этой стране`) : !ex ? `добавится как «${STATUS.visited.title}»` : ex.status === 'wish' ? `из планов\u00A0— в\u00A0«${STATUS.visited.title}»` : 'уже есть')),
      h('span', { class: 'link' }, 'Изменить')));
  };
  drawCountry();
  if (!item.name) setTimeout(() => name.focus({ preventScroll: true }), 60);
  modal({
    title: wish ? 'Хочу в город' : 'Новый город', left: 'Отмена', right: 'Добавить', full: true, isDirty: () => years.length > 0 || name.value !== name0,
    onRight: (close) => {
      if (!cat) { toast('Выберите страну'); return; }
      // пустое название раньше молча ничего не делало («Добавить» не работает) — v42: подсказка и фокус
      const n = name.value.trim().slice(0, 80); if (!n) { toast('Введите название города'); name.focus(); return; }
      const ex = store.country(cat.id);
      // v132: «Хочу» — город в планы: страна остаётся (или становится) «Хочу»; раньше «+ Город» в карточке «Хочу» переводил страну в «Был».
      // В стране, где уже были, город «хочу ещё раз» — позже (нужна отметка у города), пока — подсказка
      if (wish) {
        if (ex && ex.status !== 'wish') { toast(`Вы уже ${'были'} в\u00A0стране «${cat.name}». Города «хочу ещё раз» появятся позже`, 4500); return; }
        const nw = store.addCity(cat.id, { name: n, lat: item.lat, lon: item.lon, years: [], hint }, 'wish') || n;
        close(); haptic(); toastAction(`В планах: ${nw}`, 'Ещё город', () => openAdd({ only: 'city', wish: true }), 6000);
        if (ui.tab !== 'plans') openTab('plans');
        renderSheet(); syncGlobe();
        return;
      }
      if (ex && ex.status === 'wish') store.setStatus(cat.id, 'visited');
      const nm = store.addCity(cat.id, { name: n, lat: item.lat, lon: item.lon, years, hint }, 'visited') || n;
      // v72 (ux п.4): в тосте «Ещё город»; камера не летит к городу и экран города не открывается —
      // страна выбрана (к новой стране камера летит, чтобы она загорелась), город выделен в её списке
      close(); haptic(); toastAction(`Добавлено: ${nm}`, 'Ещё город', () => openAdd({ only: 'city' }), 6000);
      const fresh = !ex || ex.status === 'wish';
      if (ui.selected !== cat.id) select(cat.id);
      ui.focusCity = nm; ui.cityView = null; renderSheet();
      if (fresh) igniteAfterFlight(cat.id);
      else if (GA && !rm()) pendingDrop = { country: cat.id, city: nm, at: performance.now() };
      maybeFirstRun();
    },
    content: [
      h('div', { class: 'field' }, h('label', null, 'Название'), name),
      countryBox,
    ].filter(Boolean),
  });
}

function openCountryPicker(defaultStatus, onPick) {
  const input = h('input', { type: 'search', placeholder: 'Страна', autocomplete: 'off' });
  const list = h('div');
  const m = modal({ title: onPick ? 'Выберите страну' : 'Новая страна', full: true, content: [h('div', { class: 'search' }, h('span', { class: 'ico', html: svg.search }), input), list] });
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    const cs = store.catalog.filter(c => (onPick || !store.country(c.id) || store.country(c.id).status === 'wish' && defaultStatus !== 'wish') && c.name.toLowerCase().includes(q)).sort(byName);
    list.replaceChildren(h('div', { class: 'list' }, cs.slice(0, 120).map(c => h('button', { class: 'row', onclick: () => {
      m.close();
      if (onPick) onPick(c); else setTimeout(() => openConfirmCountry(c, defaultStatus), 200);
    } }, h('span', { class: 'lead' }, flagEl(c.iso2)), h('div', { class: 'main' }, h('div', { class: 't' }, c.name), h('div', { class: 's' }, c.region + (c.un ? '' : ', территория'))), store.country(c.id) ? h('span', { class: 'tag' }, h('i', { style: `background:var(--${{ visited: 'amber-ink', wish: 'wish' }[store.country(c.id).status] || 'wish'})` }), statusWord(store.country(c.id)).replace(' поехать', '')) : null))));
  };
  input.addEventListener('input', draw);
  draw();
}

// ——— v200 (Роман: «нельзя просто добавить страну — нужна связка страна и город и также указание года и месяца»).
// «Когда»: год и месяц — два системных колеса iPhone (<select>, как даты в «Где я жил»). Год — от текущего вниз до FIRST_YEAR
// (1950; v316: год рождения не учитывается); месяц — январь…декабрь и «Не помню» (null). req — месяц тоже надо выбрать (хотя бы «Не помню»).
// Возвращает { el, get() → { y, m | null } | null — пока не выбрано, ok() }
function ymInput({ value, req = true, onChange, month = true } = {}) {
  const v0 = value || {};
  const lo = Math.min(FIRST_YEAR, v0.y || 9999), hi = nowYear();   // v316 (Роман: «дата рождения не нужна»)
  const sy = h('select', { class: 'dp-y' }), sm = h('select', { class: 'dp-m' });
  sy.append(h('option', { value: '' }, 'Год'), ...range(lo, Math.max(hi, v0.y || hi)).reverse().map(y => h('option', { value: y }, y)));
  sm.append(...(req ? [h('option', { value: '' }, 'Месяц')] : []), h('option', { value: '0' }, 'Не помню'), ...MON_FULL.map((t, i) => h('option', { value: i + 1 }, t)));
  sy.value = v0.y ? String(v0.y) : '';
  sm.value = v0.y ? String(v0.m || 0) : req ? '' : '0';
  const col = (t, el) => h('label', { class: 'dp-col' }, h('span', null, t), el);
  const sync = () => { sy.classList.toggle('empty', !sy.value); sm.classList.toggle('empty', sm.value === ''); };
  sy.onchange = sm.onchange = () => { sync(); haptic(); onChange && onChange(); };
  sync();
  if (!month) { sm.value = '0'; sync(); }   // v204: только год (годы страны)
  const ok = () => !!sy.value && sm.value !== '';
  // state: 'empty' — ничего не выбрано, 'part' — год без месяца (или месяц без года), 'ok'
  const m0 = month && req ? '' : '0';
  const state = () => ok() ? 'ok' : !sy.value && sm.value === m0 ? 'empty' : 'part';
  return { el: h('div', { class: 'dp ym' + (month ? '' : ' y-only') }, h('div', { class: 'dp-grid', 'data-n': month ? '2' : '1' }, col('Год', sy), month ? col('Месяц', sm) : null)), ok, state, get: () => ok() ? { y: +sy.value, m: +sm.value || null } : null };
}
// «Когда были» у города (плитка «+ дата», «…» → «Год и месяц», «Когда вы здесь были?»): v209 — окно даты «год, потом месяц» (datePick):
// новая поездка; поправить или удалить поездку — касанием по её чипу на странице города

// ——— v200: окно «Новая поездка» (из «+»: страна, город из поиска, повторная поездка, «Был здесь» из планов).
// Сверху — страна и «Был | Хочу» (v198). «Был»: «Город» (поиск городов этой страны + свои и популярные города чипами)
// и «Когда» (год и месяц) — обязательны, без них «Добавить» неактивна. «Хочу»: город и даты не нужны — как раньше.
// preset.city — город уже выбран в поиске ({ name, lat, lon, hint }): страна подставлена, остаются год и месяц
function openConfirmCountry(cat, defaultStatus, preset = {}) {
  const ex = store.country(cat.id);
  if (defaultStatus === 'wish' && ex && ex.status !== 'wish') { wishAgain(ex, true); return; }   // v192: из «Планов» — «Хочу снова», статус «Был» не меняется
  const again = !!ex && ex.status !== 'wish';   // повторная поездка: страна уже «Был» — без переключателя
  const trn = !!preset.transit;   // v213 (Роман, п.2): транзит — город пересадки и дата обязательны, без «Был | Хочу»
  // v231: из окна «+» («Был» у страны) — «Был» уже выбран: без переключателя; город обязателен (решение Романа: страна без города нельзя);
  // выбрали город — сразу окно даты «год → месяц», месяц (или «Не помню месяц») сохраняет поездку, без «Добавить»
  const quick = !!preset.quick && !trn;
  let status = defaultStatus || 'visited';
  let city = preset.city || null;
  const showSeg = !again && !city && !trn && !quick;
  const keys = Object.keys(STATUS);
  const thumb = h('span', { class: 'thumb' });
  const place = () => { thumb.style.transform = `translateX(${Math.max(0, keys.indexOf(status)) * 100}%)`; };
  const segBtns = keys.map(k => h('button', { type: 'button', class: k, onclick: () => { if (status === k) return; haptic(); status = k; syncSeg(); draw(); } }, STATUS[k].title));
  const syncSeg = () => { place(); segBtns.forEach((b, i) => { const on = keys[i] === status; b.classList.toggle('on', on); }); };
  const segBox = showSeg ? h('div', { class: 'seg two' }, thumb, segBtns) : null;
  if (segBox) syncSeg();
  const when = whenField({ sub: () => [city && city.name, cat.name].filter(Boolean).join(', '), quick, onChange: () => { sync(); quickGo(); } });
  // quick: город и дата есть — сохранить; город есть, даты нет — открыть окно даты
  const quickGo = () => { if (!quick || status === 'wish' || !city) return; if (when.get()) commitV(m.close); else setTimeout(() => when.open(), 120); };
  const fs = facts[cat.iso2] || [];
  const box = h('div', { class: 'trip-box' });
  const hint = h('div', { class: 'note trip-hint' });
  let pc = null;
  loadPopCities().then(v => { pc = v; draw(); });
  const own = () => store.country(cat.id)?.cities || [];
  const same = (a, b) => sameCityPt(a, b, 1e9);   // v206: «Виктория» — не «Маэ» в той же точке
  const pick = (x) => { haptic(); city = city && same(city, x) ? null : { name: x.name, lat: x.lat, lon: x.lon, hint: x.hint }; draw(); quickGo(); };
  const search = () => openAdd({ country: cat, only: 'city', onCity: (it) => { city = { name: String(it.name).slice(0, 80), lat: it.lat, lon: it.lon, hint: it.hint }; draw(); setTimeout(quickGo, 200); } });
  function draw() {
    if (status === 'wish') { box.replaceChildren(...(fs[0] ? [h('div', { class: 'note' }, fs[0])] : [])); sync(); return; }
    const mine = own(), pop = pc ? popFor(pc, cat.iso2).filter(p => !mine.some(x => same(x, p))) : [];
    const chips = [...mine.map(x => ({ ...x, mine: true })), ...pop].slice(0, 10);
    const ex1 = city && mine.find(x => same(x, city));
    box.replaceChildren(...[
      sec(trn ? 'Город пересадки' : 'Город'),
      city ? h('div', { class: 'row single trip-city' }, h('span', { class: 'lead' }, h('span', { class: 'kind plain' }, ico('pin', 17))),
        h('div', { class: 'main' }, h('div', { class: 't' }, city.name), h('div', { class: 's' }, ex1 ? (cityTrips(ex1).length ? 'уже есть · ' + cityTrips(ex1).map(fmtTrip).join(', ') : 'уже есть') : 'новый город')),
        h('button', { type: 'button', class: 'link', onclick: () => { haptic(); city = null; draw(); } }, 'Изменить'))
        : h('button', { type: 'button', class: 'search wc-search', onclick: search }, h('span', { class: 'ico', html: svg.search }), h('span', { class: 'ph' }, trn ? `Аэропорт или город: ${cat.name}` : `Найти город: ${cat.name}`)),
      !city && chips.length ? h('div', { class: 'chips pop-chips' }, chips.map(x => h('button', { type: 'button', onclick: () => pick(x) },
        h('span', { class: 'pl' }, ico('plus', 14, 2.6)), x.name, x.mine ? h('span', { class: 'cap' }, 'был') : isCapital(cat.iso2, x) ? h('span', { class: 'cap' }, 'столица') : null))) : null,
      sec('Когда'), when.el, hint,
      !trn && !again ? h('button',{class:'btn secondary',onclick:()=>{
        m.close();if(city)return commitVisit(cat,city,null);
        if(!ex)store.addCountry(cat,'visited',[]);else store.setStatus(cat.id,'visited');
        select(cat.id);syncGlobe();renderSheet();
      }},city?'Добавить без даты':'Добавить только страну'):null,
    ].filter(Boolean));
    sync();
  }
  let rb = null;
  function sync() {
    const need = status !== 'wish' ? [!city && 'город', !when.get() && 'когда были'].filter(Boolean) : [];
    hint.textContent = need.length ? `Выберите ${need.join(' и ')}` : '';
    hint.hidden = !need.length;
    if (rb) { rb.disabled = need.length > 0; rb.textContent = status === 'wish' && ex ? 'Сохранить' : 'Добавить'; }
  }
  const m = modal({
    title: '', left: 'Отмена', right: 'Добавить',
    isDirty: () => !!(city && !preset.city) || !!when.get(),
    onRight: (close) => {
      if (trn) { const t = when.get(); if (!city || !t) return; close(); commitTransit(cat, city, t); return; }
      if (status === 'wish') {
        if (ex) store.setStatus(cat.id, 'wish'); else store.addCountry(cat, 'wish', []);
        close(); select(cat.id);
        if (!ex) { toast(`В планах: ${cat.name}`); maybeFirstRun(); }
        return;
      }
      commitV(close);
    },
    content: [
      h('div', { class: 'ch' }, flagEl(cat.iso2, 'l'), h('div', { class: 'main' }, h('h2', null, cat.name), h('div', { class: 's' }, trn ? 'Транзит · не\u00A0входит в\u00A0счёт стран' : again ? (allYears(ex).length ? `${'Был(а)'}: ${allYears(ex).join(', ')}` : 'Ещё одна поездка') : cat.region))),
      segBox, box,
    ].filter(Boolean),
  });
  function commitV(close) { const t = when.get(); if (!city || !t) return; close(); commitVisit(cat, city, t); }
  m.root.classList.add('trip'); if (trn) m.root.classList.add('trip-transit');
  rb = $('.mh .x.r', m.root);
  draw();
}
// v231: поездка «Был» сохраняется (из «Новой поездки» и из окна «+»): страна «Был» (из «Хочу» — переходит), город с датой
function commitVisit(cat, city, t) {
  const ex0 = store.country(cat.id), ex = ex0 && ex0.ghost ? null : ex0;   // v260: ghost-страна со страницы — как отсутствующая
  if(t&&!t.visit&&ex&&cityTrips(store.sameCity(ex,city.name,city)).some(o=>o.y===t.y&&o.m===t.m)){
    confirmBox('Повторный визит?', 'Этот город уже есть в выбранном периоде.', 'Добавить ещё',()=>commitVisit(cat,city,{...t,visit:crypto.randomUUID()}));return;
  }
  const lit = !ex || ex.status === 'wish';   // страна впервые «зажглась» на глобусе
  const cat0 = store.byId.get(cat.id) || cat;
  if (!ex) store.addCountry(cat0, 'visited', []);
  else if (ex.status === 'wish') store.setStatus(cat.id, 'visited');
  const nm = store.addCity(cat.id, { name: city.name, lat: city.lat, lon: city.lon, hint: city.hint, trips: t?[t]:[] }, 'visited');
  if(!nm)return;
  haptic();
  if (ui.tab === 'plans' || ui.tab === 'add') ui.tab = 'countries';   // в «Планах» глобус показывает только «Хочу» — загорание видно в «Странах»
  if (ui.selected !== cat.id) select(cat.id);
  ui.focusCity = nm; ui.cityView = null; syncGlobe(); renderSheet();
  if (lit) igniteAfterFlight(cat.id);
  else if (GA && !rm()) pendingDrop = { country: cat.id, city: nm, at: performance.now() };
  toast(t?`Добавлено: ${nm} · ${fmtTrip(t)}`:`Добавлено: ${nm}`);
  maybeFirstRun();
}
// v231: «Был» у города в окне «+» — сразу окно даты «год → месяц»; касание по месяцу (или «Не помню месяц») сохраняет
function visitPick(cat, city) {
  const ex = store.country(cat.id), own = ex && ex.status !== 'wish' ? store.sameCity(ex, city.name, city) : null;
  const now = { t: { y: nowYear(), m: new Date().getMonth() + 1 }, n: [], label: 'этот месяц' };
  return datePick({ sub: `${city.name}, ${cat.name}`, sg: now, quick: true,
    dup: own ? (t) => cityTrips(own).some(q => q.y === t.y && (q.m || null) === (t.m || null)) : null,
    undated:own?null:()=>commitVisit(cat,city,null),onSave: (t) => commitVisit(cat, city, t) });
}
// v231: «Хочу» в окне «+» — сразу, без окна подтверждения; тост «Аргентина — в „Планах“» с «Отменить».
// Город — страна в «Хочу» с этим городом (страны ещё нет — добавится «Хочу»). Страна, где уже были, — «Хочу снова» (статус «Был» не меняется)
function plusWishSave(cat, city) {
  const ex = store.country(cat.id);
  const done = (what, undo) => { haptic(); renderSheet(); syncGlobe(); renderTiles();
    toastAction(`${what}\u00A0— в\u00A0«Планах»`, 'Отменить', () => { const did = undo() !== false; renderSheet(); syncGlobe(); renderTiles(); toast(did ? 'Отменено' : 'Уже в «Был(а)» — не отменено'); }, 6000); maybeFirstRun(); };
  if (ex && ex.status !== 'wish') {
    if (ex.again) { toast(`${ex.name} уже в\u00A0«Планах»`); return; }
    store.setAgain(ex.id, true); done(ex.name, () => store.setAgain(ex.id, false)); return;
  }
  if (!city) {
    if (ex) { toast(`${ex.name} уже в\u00A0«Планах»`); return; }
    // v232 (S-011): «Отменить» удаляет страну, только если она всё ещё «Хочу» и пустая (как ideaAdd) — за 6 с её могли отметить «Был»
    store.addCountry(cat, 'wish', []); done(cat.name, () => { const c = store.country(cat.id); if (!(c && c.status === 'wish' && !c.cities.length && !c.places.length)) return false; store.deleteCountry(cat.id); }); return;
  }
  if (ex && store.sameCity(ex, city.name, city)) { toast(`${city.name} уже в\u00A0«Планах»`); return; }
  const nm = store.addCity(cat.id, { name: city.name, lat: city.lat, lon: city.lon, years: [], hint: city.hint }, 'wish') || city.name;
  // v232 (S-011): откат — только пока страна «Хочу»: свою пустую страну удаляем целиком, иначе — только этот город
  done(nm, () => { const c = store.country(cat.id); if (!c || c.status !== 'wish') return false;
    if (!ex && !c.places.length && c.cities.every(x => x.name === nm)) store.deleteCountry(cat.id); else if (c.cities.some(x => x.name === nm)) store.deleteCity(cat.id, nm); else return false; });
}
// ——— v212 (Роман, 3A): «Когда» в «Новой поездке» — то же окно «год → месяц» (datePick), что на странице города. Поле — строка
// «Выбрать год и месяц» (выбрано — «Июль 2019»); первым в окне — «Этот месяц — Да»
function whenField({ sub, onChange, quick = false }) {
  let v = null;
  const val = h('span', { class: 'wf-v' }), btn = h('button', { type: 'button', class: 'when-field' }, h('span', { class: 'wf-i', html: lineSvg('calendar', 18) }), val, h('span', { class: 'chev', html: svg.chev }));
  const draw = () => { val.textContent = v ? cap(fmtTrip(v)) : 'Выбрать год и месяц'; btn.classList.toggle('empty', !v); };
  const now = { t: { y: nowYear(), m: new Date().getMonth() + 1 }, n: [], label: 'этот месяц' };
  const open = () => datePick({ sub: sub(), pre: v, sg: v ? null : now, quick, onSave: (t) => { v = t; draw(); onChange && onChange(); } });
  btn.addEventListener('click', () => { haptic(); open(); });
  draw();
  return { el: btn, get: () => v, open };
}
// v200: поездка в свой город или свою страну (из поиска «+», «Недавних», «У вас»)
function tripTo(c, x) {
  const cat = store.byId.get(c.id); if (!cat) { openMine({ type: 'country', c }); return; }
  setTimeout(() => openConfirmCountry(cat, 'visited', x ? { city: { name: x.name, lat: x.lat, lon: x.lon } } : {}), 200);
}

// ——— 10А: «Отметить много стран» — все флаги по континентам, касание отмечает, внизу «Добавить N стран»
// status 'wish' — из «Планов»: отмеченные добавляются как «Хочу», уже добавленные (любой статус) показаны «есть»
function openManyCountries(status = 'visited') {
  const wish = status === 'wish';
  const picked = new Set();
  // в «Планах» по умолчанию прячем страны, где уже были
  let hideBeen = (() => { try { return localStorage.getItem('world-hide-been') !== '0'; } catch { return true; } })();
  const input = h('input', { type: 'search', placeholder: 'Найти страну', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false' });
  const grid = h('div');
  const count = h('div', { class: 'many-count' });
  const addBtn = h('button', { class: 'btn', disabled: true });
  const word = (n) => plural(n, 'страну', 'страны', 'стран');
  const drawFoot = () => {
    const n = picked.size;
    count.textContent = n ? `Выбрано: ${n}` : wish ? 'Коснитесь флагов, куда хотите поехать' : 'Коснитесь флагов, где вы были';
    // v72: на узком экране (iPhone SE, 320 px) — коротко «Добавить: 39», число и так рядом («Выбрано: 39»)
    addBtn.textContent = !n ? 'Добавить' : innerWidth < 360 ? `Добавить: ${n}` : `Добавить ${n} ${word(n)}${wish ? ' в планы' : ''}`;
    addBtn.disabled = !n;
  };
  const cell = (c) => {
    // «Хочу» можно отметить как «Были»; v192: в «Планах» страну, где уже были, — как «Хочу снова» (уже в планах — «есть»)
    const ex = store.country(c.id), been = wish && ex && ex.status !== 'wish' && !ex.again;
    const have = ex && !been && (wish || ex.status !== 'wish'), on = picked.has(c.id);
    const b = h('button', { type: 'button', class: (have ? 'have' : '') + (on ? ' on' : '') + (been ? ' been' : ''), disabled: !!have,
      onclick: () => { picked.has(c.id) ? picked.delete(c.id) : picked.add(c.id); haptic(); b.classList.toggle('on', picked.has(c.id)); drawFoot(); } },
      flagEl(c.iso2, 'l'), h('span', { class: 'nm' }, c.name),
      been ? h('span', { class: 'again-t' }, 'снова') : null,
      have ? h('span', { class: 'tick have-t' }, ico('check', 11, 3.5), 'есть') : h('span', { class: 'tick' }, ico('check', 13, 3.5)));
    return b;
  };
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    const out = [];
    for (const [k, t] of Object.entries(CONTINENTS)) {
      const cs = store.catalog.filter(c => c.continent === k && (!q || c.name.toLowerCase().includes(q))
        && !(wish && hideBeen && !q && store.country(c.id) && store.country(c.id).status !== 'wish')).sort(byName);   // v192: при поиске — и страны, где были («Хочу снова»)
      if (!cs.length) continue;
      out.push(sec(t), h('div', { class: 'many-grid' }, cs.map(cell)));
    }
    grid.replaceChildren(...(out.length ? out : [h('div', { class: 'note' }, 'Такой страны нет в списке')]));
  };
  input.addEventListener('input', draw);
  const m = modal({ title: wish ? 'Куда хотите поехать' : 'Где вы были', left: 'Отмена', full: true, isDirty: () => picked.size > 0,
    content: [h('div', { class: 'search many-search' }, h('span', { class: 'ico', html: svg.search }), input),
      h('div', { class: 'note', style: 'padding-top:0' }, wish ? 'Отметьте страны мечты. Следующим шагом можно выбрать в\u00A0них города\u00A0— к\u00A0ним протянутся маршруты от\u00A0дома.' : 'Отметьте все страны сразу\u00A0— годы, города и фото можно добавить потом.'),
      wish ? h('label', { class: 'check-row' },
        h('input', { type: 'checkbox', checked: hideBeen, onchange: (e) => { hideBeen = e.target.checked; try { localStorage.setItem('world-hide-been', hideBeen ? '1' : '0'); } catch { } draw(); } }),
        h('span', null, 'Скрыть посещённые страны')) : null,
      grid] });
  m.root.classList.add('many');
  addBtn.onclick = () => {
    if (m.closed()) return;   // W-164: окно уже закрыто первым нажатием
    const lit = wish ? [] : [...picked].filter(id => !store.country(id) || store.country(id).status === 'wish');
    const fresh = wish ? [...picked].filter(id => !store.country(id)) : [];   // v134: новые страны «Хочу» — для шага «Города»
    const n = store.addCountries([...picked].map(id => store.byId.get(id)).filter(Boolean), status); if (!n) return;
    m.close(); haptic(); select(null, null, {keepCamera:true}); flyOverview(); igniteAfterFlight(lit);
    // v134: в «Планах» после «Добавить» — шаг «Города» по каждой новой стране (тост — в конце шага не нужен: страны уже видны)
    if (fresh.length) setTimeout(() => openWishCities(fresh), 380);
    else toast(`${wish ? 'В планах' : 'Добавлено'}: ${n} ${plural(n, 'страна', 'страны', 'стран')}`);
    maybeFirstRun();
  };
  $('.panel', m.root).append(h('div', { class: 'many-foot' }, count, addBtn));
  draw(); drawFoot();
}

// ——— 11А: первый запуск — необязательный город дома, один раз.
let askAfterPages = false;
const needsAsk = () => store.needsIntro;
function maybeFirstRun() {
  // Необязательный город дома; выбор пола больше не нужен.
  // подсказка «На экран „Домой“» — после неё (или сразу, если вопросы уже были)
  // v72 (ux п.3): не поверх загорания первой страны — через 4 с; открыто окно или прицел — при следующем добавлении
  // v211: открыта страница только что добавленной страны — «Пара вопросов» ждёт, пока её закроют (не поверх первой радости)
  if (needsAsk()) { clearTimeout(maybeFirstRun.tm); maybeFirstRun.tm = setTimeout(() => { if (needsAsk() && PG.stack.length) { askAfterPages = true; return; } if (needsAsk() && !introRunning && !$('.modal.first-run') && !$('#modals .modal') && !aim && !pathPlaying) openFirstRun(); else maybeInstallHint(); }, 4000); return; }
  maybeInstallHint();
}
// v60 (pm.md К2, dev.md п.3): World открыт во вкладке Safari, а не с экрана «Домой» — после первого добавления один раз
// подсказываем, как установить, и зачем: Safari стирает данные сайта, который долго не открывали (до 7 дней), а у иконки
// на экране «Домой» этого правила нет. Подсказка одноразовая: отметка ставится при показе.
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// v322 (Роман: «3 А»): одно окно вместо двух — в браузере «Пара вопросов» сама показывает короткую строку «Домой» (installLine)
// и ставит ту же отметку 'world-install-hint', что и плашка; плашка после окна тогда не нужна. Текст — одно определение на оба места.
const INSTALL_KEY = 'world-install-hint';
const installDue = () => { if (isStandalone() || !store.all.length) return false; try { return !localStorage.getItem(INSTALL_KEY); } catch { return false; } };
const installSeen = () => { try { localStorage.setItem(INSTALL_KEY, String(Date.now())); } catch { } };
const installHow = () => IOS ? h('span', null, 'Нажмите ', h('span', { class: 'ic', html: lineSvg('share', 15) }), '\u00A0«Поделиться» → «На\u00A0экран „Домой“».')
  : h('span', null, 'Меню браузера → «Установить» или «На\u00A0главный экран».');
const installWhy = () => ty(`Иначе ${IOS ? 'Safari' : 'браузер'} может стереть ваши отметки, если долго не открывать сайт.`);
function maybeInstallHint() {
  if (!installDue()) return;
  clearTimeout(maybeInstallHint.tm);
  maybeInstallHint.tm = setTimeout(() => {
    if (!installDue()) return;   // v322: строку уже показала «Пара вопросов»
    if ($('#modals .modal') || aim) { maybeInstallHint(); return; }   // окно открыто — подождём, пока закроют
    installSeen();
    toast(h('div', null, h('b', null, 'Добавьте Travel Lights на\u00A0экран «Домой»'), h('div', { class: 's' }, installHow(), ' ',
      installWhy()), h('div', { class: 'x' }, 'Понятно')), 12000, 'install');
    $('#toast').onclick = () => { clearTimeout(toast.tm); $('#toast').classList.remove('show'); };
  }, 2600);
}
function openFirstRun() {
  // v158: дом уже есть (восстановили копию, указали раньше) — показываем его, а не пустое поле
  const home0 = store.data.home || null;
  let home = home0, seq = 0, tm = 0, ac = null;
  const input = h('input', { type: 'search', placeholder: 'Город', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search' });
  const box = h('div', { class: 'search' }, h('span', { class: 'ico', html: svg.search }), input);
  const results = h('div', { class: 'fr-results' });
  const chosen = h('div');
  const row = (lead, t, s, f, cls = '') => h('button', { type: 'button', class: 'row ' + cls, onclick: f }, h('span', { class: 'lead' }, lead), h('div', { class: 'main' }, h('div', { class: 't' }, t), s ? h('div', { class: 's' }, s) : null));
  const drawChosen = () => {
    box.hidden = !!home; results.hidden = !!home;
    chosen.replaceChildren(home ? h('div', { class: 'list' }, row(h('span', { style: 'color:var(--home);display:inline-flex' }, ico('home', 20)), home.name, 'Ваш дом · изменить', () => { home = null; drawChosen(); input.focus(); }, 'on')) : '');
  };
  const pick = async (r) => {
    let it = r;
    try { it = await geo.resolve(r, {}); } catch { }
    home = { name: String(it.name).slice(0, 80), lat: it.lat, lon: it.lon, iso2: it.iso2 }; haptic(); drawChosen();
  };
  const show = (list, msgText) => {
    results.replaceChildren(
      list.length ? h('div', { class: 'list' }, list.slice(0, 6).map(r => row(flagEl(r.iso2), r.name, r.sub || '', () => pick(r)))) : '',
      msgText ? h('div', { class: 'note' }, msgText) : '');
  };
  const run = () => {
    const q = input.value.trim(); clearTimeout(tm); ac?.abort(); const my = ++seq;
    // свои города находятся сразу, без сети
    const own = []; for (const c of store.all) for (const x of c.cities) if (q && x.name.toLowerCase().includes(q.toLowerCase())) own.push({ name: x.name, sub: c.name, iso2: c.iso2, lat: x.lat, lon: x.lon });
    if (q.length < 2) { show(own, ''); return; }
    show(own, 'Ищем…');
    tm = setTimeout(async () => {
      ac = new AbortController();
      try {
        const res = (await geo.suggest(q, { signal: ac.signal })).filter(r => r.kind === 'city');
        if (my !== seq) return;
        const all = [...own, ...res.filter(r => !own.some(o => distanceKm(o, r) < 15))];
        show(all, all.length ? '' : 'Ничего не нашлось. Попробуйте по-английски');
      } catch (e) {
        if (my !== seq || e?.name === 'AbortError') return;
        show(own, e?.code === 'offline' ? 'Нет интернета\u00A0— дом можно указать потом во\u00A0вкладке «Путь»' : 'Поиск сейчас не отвечает\u00A0— дом можно указать потом во\u00A0вкладке «Путь»');
      }
    }, 300);
  };
  input.addEventListener('input', run);
  drawChosen();
  let saved = false;
  // v58: окно показываем один раз — отметка ставится при показе, а не только при закрытии
  // (раньше оно возвращалось после следующего добавления, если не успело закрыться «правильно»)
  store.data.introAsked = true; store.save();
  // v322 (Роман: «3 А»): в браузере — тихая строка «Домой» внизу окна; показана — отметка та же, что у плашки (плашки после окна не будет)
  const installLine = installDue() ? h('div', { class: 'note fr-install' }, installHow(), ' ', installWhy()) : null;
  if (installLine) installSeen();
  const finish = () => {
    if (saved) return; saved = true; clearTimeout(tm); ac?.abort();
    if (home && home !== home0) store.setHome(home);   // v100: дом — запись «сейчас» в истории домов (data.home — её копия)
    store.setIntroAsked();      // сохраняет всё разом и перерисовывает глобус (розовая точка — только если дом выбран)
    if (home && home !== home0) toast('Дом: ' + home.name);
    maybeInstallHint();
  };
  const m = modal({ title: 'Где ваш дом?', left: 'Пропустить', right: 'Готово', onRight: (close) => close(), onClose: finish,
    content: [
      h('div', { class: 'note', style: 'padding-top:0' }, 'От дома считаем расстояния до ваших городов. Можно пропустить и указать потом во вкладке «Путь».'),
      box, results, chosen, installLine] });
  m.root.classList.add('first-run');
}

// ——— места
// поле с подписью: подпись связана с полем (нажатие на подпись ставит курсор)
let fieldSeq = 0;
function labeled(label, input) {
  if (!input.id) input.id = 'fld-' + (++fieldSeq);
  return h('div', { class: 'field' }, h('label', { for: input.id }, label), input);
}
// Новое место — через поиск «Добавить»; здесь — правка сохранённого (название, город, заметка, ссылка).
// Тип места не выбираем и не показываем: старое поле kind остаётся в данных как было.
function openPlaceEditor(c, place) {
  if (!place) { openAdd({ country: c, only: 'place' }); return; }
  const p = { ...place };
  const name = h('input', { value: p.name || '', placeholder: 'Например, Osteria Francescana', autocomplete: 'off' });
  const located = p.lat == null ? h('div', { class: 'note', style: 'padding-top:0' }, 'Это место без точки на\u00A0глобусе.') : null;
  const cities = h('div', { class: 'chips' });
  // город, которого уже нет в стране (старые данные), показываем как «Без города»
  if (p.city && !c.cities.some(x => x.name === p.city)) p.city = undefined;
  const drawCities = () => cities.replaceChildren(...[...c.cities.map(x => x.name), null].map(n => h('button', { type: 'button', class: (p.city || null) === n ? 'on' : '', onclick: () => { p.city = n; drawCities(); } }, n || 'Без города')));
  drawCities();
  const note = h('textarea', { rows: 3, placeholder: 'Что заказать, когда идти, кому советовать…' }); note.value = p.note || '';
  const url = h('input', { type: 'url', inputmode: 'url', autocomplete: 'off', placeholder: 'https://', value: p.url || '' });
  const content = [
    labeled('Название', name), located,
    c.cities.length ? [sec('Город'), cities] : null,
    labeled('Заметка', note),
    labeled('Ссылка', url),
  ];
  let m;
  if (place) {
    content.push(
      p.lat != null ? h('a', { class: 'btn secondary', style: 'text-decoration:none', href: appleMapsUrl(p), target: '_blank', rel: 'noopener noreferrer' }, 'Открыть в Картах') : null,
      safeUrl(p.url) ? h('a', { class: 'btn secondary', style: 'text-decoration:none', href: safeUrl(p.url), target: '_blank', rel: 'noopener noreferrer' }, 'Открыть ссылку') : null,
      h('button', { class: 'btn danger', onclick: () => confirmBox(`Удалить место «${place.name}»?`, '', 'Удалить место', () => {
        // v211: «Отменить» в тосте — место возвращается на своё место в списке
        const cc = store.country(c.id), i = cc ? cc.places.findIndex(o => o.id === place.id) : -1, was = i >= 0 ? cc.places[i] : null;
        store.deletePlace(c.id, place.id); m.close();
        toastAction('Место удалено', 'Отменить', () => { const k = store.country(c.id); if (!k || !was || k.places.some(o => o.id === was.id)) return; k.places.splice(Math.min(i, k.places.length), 0, was); store.save(); haptic(); toast('Возвращено'); });
      }) }, 'Удалить место'));
  }
  const snap = () => [name.value, note.value, url.value, p.city || ''].join('\u0001');
  const snap0 = snap();
  m = modal({
    title: place ? (place.name || 'Место') : 'Новое место', left: 'Отмена', right: 'Сохранить', full: true, content, isDirty: () => snap() !== snap0,
    onRight: (close) => {
      p.name = name.value.trim(); p.note = note.value.trim() || undefined; p.url = safeUrl(/^https?:/i.test(url.value.trim()) ? url.value : url.value.trim() ? 'https://' + url.value.trim() : '');
      if (!p.name) { toast('Введите название места'); return; }
      if (!p.city) p.city = undefined;
      const isNew = !place; store.savePlace(c.id, p); close(); haptic(); toast(isNew ? `Добавлено: ${p.name}` : 'Изменения сохранены');
    },
  });
}

// ——— фото
async function addPhotosTo(c, x, files) {
  if (!files || !files.length) return;
  toast('Сохраняем фото…', 10000);
  let n = 0, full = false;
  const ys = [];
  for (const f of files) {
    let r = null;
    try { r = await processImage(f); await photos.add(c.id, x.name, r.blob, r.thumb, { lat: r.lat, lon: r.lon, year: r.year }); n++; ys.push(r.year); } catch (e) { console.warn(e); if (r) full = true; }
  }
  addPhotoYears(c, x, ys);
  // v318 (Роман: «Нет места — откатывать изменение»): фото открылось, но не записалось (обычно — нет места). В памяти такого фото
  // и так нет (Photos.add кладёт его в список только после записи) — говорим честно, а не «не удалось открыть»
  if (full) toast(`${n ? `${x.name}: добавлено ${n}\u00A0фото. ` : ''}Не\u00A0сохранилось фото: ${files.length - n}\u00A0— на\u00A0телефоне не\u00A0хватает места. Освободите место и\u00A0добавьте их снова`, 7000, 'error');
  else if (n) toast(`${x.name}: добавлено ${n}\u00A0фото` + (n < files.length ? `. Не\u00A0удалось открыть: ${files.length - n}` : ''), n < files.length ? 4000 : 2200);
  else toast('Не удалось открыть фото. Попробуйте другие\u00A0— например, в\u00A0формате JPEG', 5000, 'error');
  syncGlobe(); renderSheet();
}
// v60: год съёмки (EXIF) — в годы города, куда легло фото (нет города — в годы страны); только новые годы, старые не трогаем
function addPhotoYears(c, x, years) {
  const ys = [...new Set(years.filter(y => Number.isInteger(y)))]; if (!ys.length) return;
  if (x) { const cur = store.city(c.id, x.name); if (!cur) return; const fresh = ys.filter(y => !(cur.years || []).includes(y)); if (fresh.length) store.setCityYears(c.id, x.name, [...(cur.years || []), ...fresh]); }
  else { const cur = store.country(c.id); if (!cur || cur.status === 'wish') return; const fresh = ys.filter(y => !(cur.years || []).includes(y)); if (fresh.length) store.setCountryYears(c.id, [...(cur.years || []), ...fresh]); }
}
// v59 (решение Романа, вопрос 6 Б; pm.md В1–В2): фото рядом (≤ 60 км) со своим городом — в город; дальнее фото — в страну,
// где оно снято (страна по контурам, без сети). Такой страны нет — добавляем её «Были», без городов. Фото дальше не кладём
// в чужой город. Год из EXIF добавляется в годы страны. Итог — одним окном.
// v68: места из Википедии приходят без страны — страна по контурам (как у фото), иначе по коду из статьи
geo.locate = (lat, lon, iso2) => {
  let c = null;
  try { const id = globe && countryOfPoint(lat, lon); c = id ? store.byId.get(id) : null; } catch { }
  c = c || (iso2 && store.byIso.get(iso2)) || null;
  return c ? { iso2: c.iso2, country: c.name } : null;
};
function countryOfPoint(lat, lon) {
  const at = (la, lo) => { const id = globe.countryAt(((lo + 540) % 360) - 180, Math.max(-89.9, Math.min(89.9, la))); return id && store.byId.has(id) ? id : null; };
  const id0 = at(lat, lon); if (id0) return id0;
  // у берега контуры упрощены (снято с набережной — «в море»): ищем по кругу 5 и 15 км
  for (const km of [5, 15]) for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, dLat = km / 111 * Math.sin(a), dLon = km / (111 * Math.max(0.2, Math.cos(lat * Math.PI / 180))) * Math.cos(a);
    const id = at(lat + dLat, lon + dLon); if (id) return id;
  }
  return null;
}
function importPhotos() {
  if (busyNow()) return;
  const input = h('input', { type: 'file', accept: 'image/*', multiple: true });
  input.onchange = async () => {
    const files = [...input.files]; if (!files.length) return;
    const cities = [];
    for (const c of store.countries) for (const x of c.cities) cities.push({ c, x });
    let placed = 0, inCountry = 0, bad = 0, full = null; const noGps = [], nowhere = [];
    const added = [], fromWish = [], yearsBy = new Map();   // id → Set(годы из EXIF)
    const cityYearsBy = new Map();   // v60: «id\u0001город» → Set(годы из EXIF): год попадает и в город, куда легло фото
    toast(`Обработка фото: ${files.length}…`, 60000);
    for (const f of files) {
      let r; try { r = await processImage(f); } catch { bad++; continue; }
      if (r.lat == null) { noGps.push(r); continue; }
      const meta = { lat: r.lat, lon: r.lon, year: r.year };
      let best = null, bd = Infinity;
      for (const it of cities) { const d = distanceKm(it.x, r); if (d < bd) { bd = d; best = it; } }
      let cid;
      if (best && bd <= 60) {
        cid = best.c.id; await photos.add(cid, best.x.name, r.blob, r.thumb, meta); placed++;
        if (r.year) { const k = cid + '\u0001' + best.x.name; if (!cityYearsBy.has(k)) cityYearsBy.set(k, new Set()); cityYearsBy.get(k).add(r.year); }
      }
      else {
        cid = countryOfPoint(r.lat, r.lon);
        if (!cid) { nowhere.push(r); continue; }
        const was = store.country(cid);
        // v318 (Роман: «Нет места — откатывать изменение»): страна не записалась (нет места) — раскладку прерываем: фото не кладём
        // под страну, которой нет в данных (после перезапуска оно бы «висело» ни при чём), годы тоже не пишем
        if (!was) { if (!store.addCountries([store.byId.get(cid)], 'visited')) { full = cid; break; } added.push(cid); }
        else if (was.status === 'wish') { if (!store.setStatus(cid, 'visited')) { full = cid; break; } fromWish.push(cid); }
        await photos.add(cid, null, r.blob, r.thumb, meta); inCountry++;
      }
      if (r.year) { if (!yearsBy.has(cid)) yearsBy.set(cid, new Set()); yearsBy.get(cid).add(r.year); }
    }
    if (full) {   // v318: сообщение «не хватает места» от записи уже было — уточняем, что с фото
      const done = placed + inCountry;
      syncGlobe(); renderSheet(); renderStats();
      toast(`Не\u00A0хватает места: страна «${store.byId.get(full)?.name || full}» не\u00A0сохранилась, раскладка фото остановлена.${done ? ` Уже разложено: ${done}\u00A0фото.` : ''} Освободите место на\u00A0телефоне и\u00A0добавьте остальные фото снова`, 9000, 'error');
      return;
    }
    // годы из EXIF — в годы страны (новые годы показываем в итоге)
    const newYears = [];
    for (const [id, ys] of yearsBy) {
      const c = store.country(id); if (!c) continue;
      const fresh = [...ys].filter(y => !(c.years || []).includes(y)).sort((a, b) => a - b);
      if (fresh.length) { store.setCountryYears(id, [...(c.years || []), ...fresh]); newYears.push([c, fresh]); }
    }
    const newCityYears = [];
    for (const [k, ys] of cityYearsBy) {
      const [id, name] = k.split('\u0001'), x = store.city(id, name); if (!x) continue;
      const fresh = [...ys].filter(y => !(x.years || []).includes(y)).sort((a, b) => a - b);
      if (fresh.length) { store.setCityYears(id, name, [...(x.years || []), ...fresh]); newCityYears.push([x, fresh]); }
    }
    clearTimeout(toast.tm); $('#toast').classList.remove('show');
    syncGlobe(); renderSheet(); renderStats();
    const total = placed + inCountry;
    if (!total && !noGps.length && !nowhere.length && bad) { toast('Не удалось открыть фото. Попробуйте другие — например, в формате JPEG', 5000, 'error'); return; }
    if (total) haptic();
    const nm = (id) => store.byId.get(id)?.name || id;
    const names = (ids) => ids.map(nm).join(', ');
    const nAdd = added.length;
    const line = (t) => h('div', { class: 'note', style: 'padding:4px 4px' }, t);
    const lines = [
      nAdd ? h('div', { style: 'font-weight:600;padding:4px 4px 2px' }, `${plural(nAdd, 'Добавлена', 'Добавлено', 'Добавлено')} ${nAdd} ${plural(nAdd, 'страна', 'страны', 'стран')}: ${names(added)}`) : null,
      fromWish.length ? line(`Отмечены «Был(а)» вместо «Хочу»: ${names(fromWish)}`) : null,
      placed ? line(`В ваши города: ${placed} фото`) : null,
      inCountry ? line(`В страны, без города: ${inCountry} фото`) : null,
      newYears.length ? line(`Годы по фото: ${newYears.map(([c, ys]) => `${c.name} — ${ys.join(', ')}`).join('; ')}`) : null,
      newCityYears.length ? line(`Годы городов по фото: ${newCityYears.slice(0, 8).map(([x, ys]) => `${x.name}\u00A0— ${ys.join(', ')}`).join('; ')}${newCityYears.length > 8 ? ` и ещё ${newCityYears.length - 8}` : ''}`) : null,
      bad ? line(`Не удалось открыть: ${bad}`) : null,
    ].filter(Boolean);
    const rest = [...noGps, ...nowhere];
    const urls = rest.slice(0, 10).map(r => URL.createObjectURL(r.thumb));
    const targets = [];   // куда положить фото без геометки: свой город или страна целиком
    for (const c of [...store.countries].sort(byName)) {
      for (const x of [...c.cities].sort((a, b) => a.name.localeCompare(b.name, 'ru'))) targets.push({ c, x });
      if (!c.cities.length) targets.push({ c, x: null });
    }
    let restDone = !rest.length;   // v72 (qa v70 п.1): фото без места не пропадают молча при «Закрыть»
    const restBlock = rest.length ? [
      h('div', { class: 'note' }, (!nowhere.length ? `У ${rest.length} фото нет геопозиции` : !noGps.length ? `Для ${rest.length} фото страна не определилась: сняты в море или у самой границы` :
        `Для ${rest.length} фото место не определилось: у ${noGps.length} нет геопозиции, ${nowhere.length} — в море или у самой границы`) + '. Выберите, куда их положить.' +
        (noGps.length ? ' В следующий раз: в окне выбора фото нажмите «Параметры» и включите «Геопозиция».' : '')),
      h('div', { class: 'cover', style: 'margin:0 0 10px' }, urls.map(u => h('img', { src: u, alt: '', style: 'height:90px' }))),
      h('div', { class: 'list' }, targets.map(({ c, x }) => h('button', { class: 'row', onclick: async (e) => {
        restDone = true; e.currentTarget.closest('.modal').querySelector('.mh .x').click();
        for (const r of rest) await photos.add(c.id, x ? x.name : null, r.blob, r.thumb, { lat: r.lat, lon: r.lon, year: r.year });
        addPhotoYears(c, x, rest.map(r => r.year));
        syncGlobe(); renderSheet(); toast(`Добавлено: ${rest.length} фото в «${x ? x.name : c.name}»`);
      } }, h('span', { class: 'lead' }, flagEl(c.iso2)), h('div', { class: 'main' }, h('div', { class: 't' }, x ? x.name : c.name), h('div', { class: 's' }, x ? c.name : 'вся страна'))))),
    ] : [];
    if (!lines.length && !rest.length) return;
    modal({ title: total ? 'Фото разложены' : 'Фото без места', onClose: () => urls.forEach(u => URL.revokeObjectURL(u)), content: [...lines, ...restBlock],
      confirmClose: (close) => restDone ? close() : actionSheet(`${rest.length}\u00A0фото без места не\u00A0сохранятся`, [['Не сохранять эти фото', close, 'danger']], { cancel: 'Выбрать, куда положить' }) });
  };
  input.click();
}
// v211: отложенное удаление фото — метаданные убираем из кэша сразу, из IndexedDB — через 6,5 с (если не нажали «Отменить»).
// Закрыли приложение раньше — фото останется (лучше, чем потерять)
const photoTrash = new Map();
function hidePhoto(p) {
  const rec = photos.cache.find(o => o.id === p.id); if (!rec) return;
  photos.cache = photos.cache.filter(o => o.id !== p.id);
  photoTrash.set(p.id, { rec, tm: setTimeout(() => { photoTrash.delete(p.id); photos.remove(p.id).catch(e => { console.warn(e); toast('Не удалось удалить фото. Попробуйте ещё раз'); photos.cache.push(rec); syncGlobe(); renderSheet(); }); }, 6600) });
}
function unhidePhoto(p) {
  const t = photoTrash.get(p.id); if (!t) return false;
  clearTimeout(t.tm); photoTrash.delete(p.id);
  if (!photos.cache.some(o => o.id === p.id)) photos.cache.push(t.rec);
  return true;
}
function openViewer(list, index) {
  // большое фото читаем только для кадра на экране и соседних; остальные — превью
  const strip = h('div', { class: 'strip' }, list.map(p => h('div', null, h('img', { src: photos.thumbURL(p.id), alt: p.city || '' }))));
  const loadNear = () => { const i = cur(); for (const j of [i, i - 1, i + 1]) { const im = strip.children[j]?.firstChild; if (im && !im.dataset.full) { im.dataset.full = '1'; photos.fullSrc(im, list[j].id); } } };
  const label = h('div', { style: 'font-weight:600;align-self:center' });
  const cur = () => Math.round(strip.scrollLeft / strip.clientWidth);
  const upd = () => { const p = list[cur()]; label.textContent = p ? (p.city || store.byId.get(p.country)?.name || '') : ''; };
  // v58: закрыли просмотрщик — большие фото освобождаем (в памяти их держит не больше 12, см. Photos.fullURL)
  const close = () => { root.remove(); removeEventListener('keydown', onKey); photos.releaseFull(); };
  const root = h('div', { class: 'viewer' }, strip, h('div', { class: 'bar2' },
    h('button', { class: 'pill', onclick: close }, 'Закрыть'), label,
    h('button', { class: 'pill', onclick: () => {
      const p = list[cur()]; if (!p) return;
      confirmBox('Удалить фото из Travel Lights?', 'В «Фото» на iPhone оно останется.', 'Удалить фото', () => {
        // v211: «Отменить», как у города — фото сразу пропадает с экрана, а из хранилища удаляется, когда тост ушёл
        const i = cur();
        hidePhoto(p);
        list.splice(i, 1); strip.children[i]?.remove();
        syncGlobe(); renderSheet(); haptic();
        toastAction('Фото удалено', 'Отменить', () => { if (unhidePhoto(p)) { syncGlobe(); renderSheet(); haptic(); toast('Возвращено'); } }, 6500);
        if (!list.length) close(); else { upd(); loadNear(); }
      });
    } }, 'Удалить')));
  strip.addEventListener('scroll', () => { upd(); clearTimeout(strip.tm); strip.tm = setTimeout(loadNear, 120); });
  const onKey = (e) => { if (e.key === 'Escape' && !$('.modal.top')) close(); };
  addEventListener('keydown', onKey);
  document.body.append(root);
  requestAnimationFrame(() => { strip.scrollLeft = index * strip.clientWidth; upd(); loadNear(); });
}

// ——— поделиться
const APP_URL = 'https://romanastval-collab.github.io/travelglobe/';
async function shareCanvas(canvas, filename, title) {
  if (!canvas) { toast('Карточка ещё готовится'); return; }
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  const file = new File([blob], filename, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    // v164 (Роман): к картинке — ссылка на приложение, чтобы получатель знал, где взять World
    const text = 'Моя карта путешествий в Travel Lights — ' + APP_URL;
    try { await navigator.share({ files: [file], title, text }); } catch { }
  } else {
    const u = URL.createObjectURL(blob); h('a', { href: u, download: filename }).click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
}
// снимок спутниковой Земли для карточек (отдельный WebGL-контекст, сразу освобождается)
// снимок спутниковой Земли для карточек: рисуем тем же WebGL, что и глобус (новые контексты iOS отбирает у глобуса)
async function earthSnapshot() {
  try {
    if (!earth || !earth.ok) return null;
    await earth.load('day', 'img/earth-day.jpg'); if (!earth.ready.day) return null;
    return (w, hh, R, lon, lat, cx = w / 2, cy = hh / 2) => {
      const prevMode = earth.mode, prevLight = earth.light, prevBaked = earth.baked;
      try {
        earth.mode = 'day'; earth.light = false; earth.baked = null;   // v125: карточки — в бренде, и в светлой теме тоже
        earth.resize(w, hh, 1);
        earth.draw({ lon0: lon, lat0: lat, cx, cy, R, flat: false });
        const out = document.createElement('canvas'); out.width = w; out.height = hh;
        out.getContext('2d').drawImage(earth.canvas, 0, 0);
        return out;
      } catch { return null; }
      finally { earth.mode = prevMode; earth.light = prevLight; earth.baked = prevBaked; earth.lastKey = null;
        if (prevMode === 'scheme' || prevBaked) earth.release('day');
        earth.resize(innerWidth, appH(), Math.min(2, globe.dpr)); globe.dirty = true; }
    };
  } catch { return null; }
}
// фото профиля картинкой для паспорта и «Итогов года»; нет фото или не загрузилось — null
const avatarImage = () => { const au = photos.avatarURL(); return au ? new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = au; }) : Promise.resolve(null); };
const PASS_HINT = 'Сохраните в\u00A0«Фото» или отправьте в\u00A0чат';
function openPassport() { openTravelCard(null); }
function openTravelCard(year) {
  const annual=year!==null, title=annual?'Итоги года':'Паспорт';
  const restored=true;
  const years=annual?[...new Set(allTrips().map(t=>t.y))].sort((a,b)=>b-a):[];
  let cv, seq=0, cur=year;
  const prev=h('div',{class:'share-prev card'}),rail=h('div',{class:'tl-years'+(annual?'':' spacer')});
  const send=h('button',{class:'btn pass-share',disabled:true,onclick:()=>cv&&shareCanvas(cv,
    annual?'travel-lights-'+cur+'.png':'travel-lights-passport.png',annual?'Итоги '+cur:'Travel Lights')},icon('share'),'Поделиться');
  const yearArrow=(direction,label)=>h('button',{class:'tl-year-arrow',type:'button','aria-label':label,disabled:true,onclick:()=>rail.scrollBy({left:direction*Math.max(60,(rail.firstElementChild?.getBoundingClientRect().width||60)*3),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})},h('span',{html:direction<0?'&#8249;':'&#8250;','aria-hidden':'true'}));
  const older=restored&&annual?yearArrow(1,'Более ранние годы'):null,newer=restored&&annual?yearArrow(-1,'Более новые годы'):null;
  const railShell=restored?h('div',{class:'tl-history'+(annual?'':' spacer')},newer,rail,older):rail;
  const arrowState=()=>{if(!older)return;newer.disabled=rail.scrollLeft<=1;older.disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-1;};
  const m=modal({title,left:'Назад',full:true,page:restored,onClose:()=>{seq++;freeCanvas(cv);removeEventListener('resize',arrowState)},content:[prev,railShell,send]});
  m.root.classList.add('pass','tl-view');
  if(restored){
    m.root.classList.add('b20-travel');const panel=m.root.querySelector('.panel');
    const back=panel.querySelector('.mh button.x');back.classList.add('tl-round-back');back.setAttribute('aria-label','Назад');back.replaceChildren(ico('back',24,2.4));
    railShell.setAttribute('aria-label','Выбор года');if(!annual)railShell.setAttribute('aria-hidden','true');
    rail.setAttribute('role','group');rail.setAttribute('aria-label','Годы поездок');
    if(older){rail.addEventListener('scroll',arrowState,{passive:true});addEventListener('resize',arrowState)}
  }
  const draw=async y=>{
    const token=++seq;
    cur=y;send.disabled=true;freeCanvas(cv);cv=null;
    for(const b of rail.children)b.setAttribute('aria-pressed',String(+b.textContent===cur));
    if(!store.countryCount||annual&&!years.length){
      prev.replaceChildren(h('div',{class:'note'},annual?'Добавьте год поездки, чтобы увидеть итоги.':'Добавьте первую страну, чтобы увидеть паспорт.'));
      return;
    }
    prev.replaceChildren(h('div',{class:'loading'},'Готовим карточку…'));
    try{
      const args={store,rings:globe.hi||globe.lo,route:TH.pathRoute.color,caps:capitals,acc:yrAcc(),format:'card',avatar:await avatarImage(),restored};
      if(token!==seq)return;
      const result=await (annual?yearCard({...args,stats:yearStats(y,true)}):passportCard(args));
      if(token!==seq){freeCanvas(result);return}
      cv=result;prev.replaceChildren(cv);revealCard(cv);send.disabled=false;
    }catch(e){console.warn(e);if(token===seq)prev.replaceChildren(h('div',{class:'note'},'Не удалось подготовить карточку'))}
  };
  for(const y of years)rail.append(h('button',{onclick:e=>{e.currentTarget.scrollIntoView({inline:'nearest',block:'nearest'});draw(y)}},y));
  const first=annual?(years.includes(year)?year:years[0]):null;
  draw(first);
  if(older)requestAnimationFrame(()=>{const selected=rail.querySelector('[aria-pressed=true]');if(selected)rail.scrollLeft=Math.max(0,selected.offsetLeft-rail.offsetLeft);arrowState()});
}
function openCountryShare(c) {
  const prev = h('div', { class: 'share-prev card' }, h('div', { class: 'loading' }, 'Подготовка карточки…'));   // v59: карточка 1000×1520, как паспорт
  let canvas;
  modal({ title: c.name, full: true, onClose: () => freeCanvas(canvas), content: [prev, h('button', { class: 'btn', onclick: () => shareCanvas(canvas, `${c.iso2}.png`, c.name) }, icon('share'), 'Поделиться')] });
  const ph = photos.forCountry(c.id).sort((a, b) => (a.city === ui.focusCity ? -1 : 0) - (b.city === ui.focusCity ? -1 : 0))[0];
  // без своего фото — спутниковый снимок тем же WebGL, что и глобус (новый контекст iOS отберёт у глобуса)
  earthSnapshot().then(async photo => countryCard({ country: c, store, rings: globe.hi || globe.lo, facts: facts[c.iso2] || [], photoBlob: ph ? await photos.fullBlob(ph.id) : null, photo })
    .catch(() => countryCard({ country: c, store, rings: globe.hi || globe.lo, facts: facts[c.iso2] || [], photoBlob: null, photo })))
    .then(cv => { canvas = cv; prev.replaceChildren(cv); revealCard(cv); }).catch(() => prev.replaceChildren(h('div', { class: 'loading' }, 'Не удалось подготовить карточку. Попробуйте ещё раз')));
}

// ——— v166: «Итоги года» (выбор Романа — вариант Б «Открытка сразу», дизайн des163). Вход — строка в Профиле с 1 декабря
// по 31 января (в январе — итоги прошлого года); экран — картинка «Итоги года» (v179: карта года), одна строка и «Поделиться», переключатель годов.
// Всё считается из данных; дат поездок нет (только годы), поэтому «дней в поездках» честно не показываем.
function yrYear(){return allTrips().at(-1)?.y||null;}
const yrAcc = () => { const a = SWATCH[look.accent] || SWATCH.violet; return { base: a.base, ink: a.ink }; };
const yrN = (n, a, b, c) => `${n} ${plural(n, a, b, c)}`;
// v232 (S-001; Роман, В2 Б): «Итоги года» — по поездкам v230 (countryTrips), как «Рекорды» и «Путь»: страна года — страна, где
// в году была поездка (и по стране дома; годы жизни и транзит — нет); «новая» — в году первая поездка в страну (nw), после жизни
// там — «снова». trips — строки стран года (новые сверху), tripN — число поездок года (страна × месяц). Суммарных км нет (отказ №14)
function yearStats(Y, shallow = false) {
  const home = homeAt(Y), trips = [], cities = [];
  let tripN = 0; const linked=new Set();
  for (const c of store.counted) {
    const all = countryTrips(c), ts = all.filter(t => t.y === Y); if (!ts.length) continue;
    for(const t of ts){if(!t.journey||!linked.has(t.journey))tripN++;if(t.journey)linked.add(t.journey)}
    const isNew = ts.some(t => t.nw), first = all[0].y === Y, inY = new Set(ts.flatMap(t => t.xs));
    // города года — из поездок года; города без дат остаются только в общей географии
    const xs = c.cities.filter(x => !isTransit(x) && x.lat != null && x.lon != null && inY.has(x));
    const pts = xs.map(x => { const ct = cityTrips(x); return { name: x.name, lat: x.lat, lon: x.lon, isNew: isNew || !ct.length || ct[0].y === Y, c }; });
    if (!pts.length) { const cp = capitalPoint(c); if (cp) pts.push({ name: c.name, lat: cp.lat, lon: cp.lon, isNew, c, cap: true }); }
    trips.push({ c, isNew });
    cities.push(...pts);
  }
  trips.sort((a, b) => b.isNew - a.isNew || byName(a.c, b.c));
  const newC = trips.filter(t => t.isNew).map(t => t.c);
  let far = null;   // «Дальше всего — …» (под открыткой): самая далёкая точка года от дома тех лет
  if (home) for (const p of cities) { const d = distanceKm(home, p); if (!far || d > far.km) far = { name: p.name, iso2: p.c.iso2, km: d }; }
  if (far && far.km < 150) far = null;
  const before = new Set(store.counted.filter(c => pathFirst(c) && pathFirst(c) < Y).map(c => c.continent));
  const newCont = [...new Set(newC.map(c => c.continent))].filter(k => k && !before.has(k));
  const realCities = cities.filter(p => !p.cap);
  const st = { year: Y, home, trips, newC, cities: realCities.length ? realCities : cities, allPts: cities, cityN: realCities.length, tripN, far, newCont };
  if (!shallow) st.prev = yearStats(Y - 1, true);
  return st;
}
// сравнение с прошлым годом — одной фразой, без «хуже»
function yrCompare(s) {
  const a = s.newC.length, b = s.prev.newC.length, Y = s.year;
  if (!a && !b) return null;
  const p = `В ${Y - 1} — ${b ? yrN(b, 'новая страна', 'новые страны', 'новых стран') : 'без новых стран'}`;
  if (a > b) return `${p}. В ${Y} — на ${yrN(a - b, 'страну', 'страны', 'стран')} больше`;
  if (a === b) return `${p}. В ${Y} — столько же`;
  return `${p}. В ${Y} — ${a ? 'меньше новых, зато ' + yrN(s.cityN, 'город', 'города', 'городов') : 'время возвращений'}`;
}
// строка в Профиле
function yearTile() {
  const y=yrYear();
  return profTile('year','Итоги года',y?String(y):null,()=>openTravelCard(y||0),{cls:'prof-year'});
}
// ——— настройки
// v58: размер копии словами: «0,0 МБ» пугало («копия пустая?»)
const fmtMB = (bytes) => bytes < 1048576 ? 'меньше 1\u00A0МБ' : `${(bytes / 1048576).toFixed(bytes < 100 * 1048576 ? 1 : 0).replace('.', ',')}\u00A0МБ`;
const BIG_BACKUP = 100 * 1048576;   // больше — iPhone может не восстановить (предел при восстановлении — 150 МБ)
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// настоящая причина ошибки восстановления — простыми словами
function restoreReason(e) {
  const n = e && e.name, msg = (e && e.message || '').replace(/[.\s]+$/, '');
  if (n === 'QuotaExceededError' || /quota/i.test(msg)) return 'На телефоне не хватает места для копии';
  if (n === 'InvalidStateError' || n === 'UnknownError' || n === 'AbortError') return 'Хранилище фото сейчас недоступно. Закройте Travel Lights и откройте снова';
  if (n === 'EncodingError' || n === 'InvalidCharacterError') return 'Одно из фото в копии повреждено';
  if (/[а-яё]/i.test(msg)) return msg.replace(/\.\s*Ваши данные не изменились$/, '');
  // v72: без английского текста ошибки браузера в скобках — только по-русски
  if (n === 'NotReadableError' || n === 'NotFoundError') return 'Файл копии не прочитался. Выберите его ещё раз';
  if (n === 'DataError' || n === 'SecurityError') return 'Файл копии повреждён';
  return 'Не удалось восстановить копию';
}
// E3.1 · same tactile round actions in the photo crop and name editor.
function profileRoundAction(kind, onclick, cls = '') {
  const confirm = kind === 'confirm';
  return h('button', { type: 'button', class: 'profile-round-action ' + (confirm ? 'confirm' : 'cancel') + ' ' + cls,
    'aria-label': confirm ? 'Готово' : 'Отмена', onclick }, ico(confirm ? 'check' : 'close', 22, 2.5));
}
function openNameEditor() {
  if ($('.modal.name-editor')) return;
  const input = h('input', { value: store.data.ownerName || '', placeholder: 'Имя', 'aria-label': 'Имя', autocomplete: 'name', enterkeyhint: 'done', maxlength: 60 });
  let unfit = () => {}, m;
  const save = () => {
    if (!m || m.closed()) return;
    haptic(); store.setOwnerName(input.value.trim());
    input.blur(); m.close(); renderSheet();
  };
  m = modal({ title: 'Имя', left: null, onClose: () => { unfit(); input.blur(); },
    content: h('div', { class: 'name-editor-row' }, input, profileRoundAction('confirm', save)) });
  m.root.classList.add('name-editor');
  const heading=h('h2',{class:'name-review-title',id:'name-editor-title'},'Введите ваше имя');
  m.root.querySelector('.name-editor-row').before(heading);
  m.root.setAttribute('aria-labelledby',heading.id);
  m.root.setAttribute('role','dialog'); m.root.setAttribute('aria-modal','true'); m.root.setAttribute('aria-label','Имя');
  unfit = fitToKeyboard(m.root);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save(); } });
  // Synchronous focus is required to open the software keyboard in mobile Safari.
  try { input.focus({ preventScroll: true }); } catch { }
}
// v48: перед восстановлением из файла — копия текущих данных. Молча писать в «Файлы» iPhone не даёт,
// поэтому копию отдаём так же, как кнопка «Сохранить копию» (окно «Поделиться» или загрузка), и только потом восстанавливаем.
async function copyBeforeRestore(next) {
  const noCopy = (why) => setTimeout(() => confirmBox('Восстановить без копии?', `${why ? why + ' ' : ''}Тогда то, что сейчас на телефоне, заменится данными из файла, и вернуть это будет нельзя.`, 'Восстановить без копии', next), 350);
  toast('Готовим копию того, что сейчас на телефоне…', 60000);
  let blob;
  try { blob = await makeBackupBlob(store, photos); }
  catch (e) { console.warn(e); toast('Не удалось сделать копию', 3000, 'error'); noCopy('Копию текущих данных сделать не получилось.'); return; }
  $('#toast').classList.remove('show');
  const d = new Date(), p2 = (n) => String(n).padStart(2, '0');
  const fn = `world-до-восстановления-${d.toLocaleDateString('sv-SE')}-${p2(d.getHours())}${p2(d.getMinutes())}.json`;
  const file = new File([blob], fn, { type: 'application/json' });
  const saved = () => { try { localStorage.setItem('moy-globus-last-backup', String(Date.now())); } catch { } toast('Копия сохранена. Восстанавливаем…', 3000); next(); };
  // v58: загрузка файла (нет «Поделиться» или оно ответило ошибкой) ничего не гарантирует — молча не продолжаем, а спрашиваем
  const askSaved = () => setTimeout(() => actionSheet(`Копия сохранилась в «Файлы»?\nПроверьте, что файл ${fn} появился в «Файлах» или «Загрузках». Без копии то, что сейчас на телефоне, вернуть будет нельзя.`,
    [['Да, восстановить', saved, 'danger confirm-saved']], { cancel: 'Нет, отмена', onCancel: () => toast('Восстановление отменено. Ваши данные не изменились', 4000) }), 600);
  const download = () => { const u = URL.createObjectURL(blob); h('a', { href: u, download: fn }).click(); setTimeout(() => URL.revokeObjectURL(u), 60000); askSaved(); };
  // отдельное нажатие: iPhone открывает окно «Поделиться» только сразу после касания
  actionSheet(`Копия готова · ${fmtMB(blob.size)}\nЭто то, что сейчас на телефоне. Нажмите «Сохранить в\u00A0Файлы» и выберите место\u00A0— потом начнём восстановление.`, [['Сохранить в «Файлы»', async () => {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); saved(); }
      catch (e) { if (e && e.name === 'AbortError') noCopy('Копия не сохранена.'); else download(); }
    } else download();
  }, 'save-copy']]);
}
// v58: восстановление из файла — общее для Профиля и пустого экрана нового телефона
// v264: ?paste=1 — восстановить копию из вставленного текста (симулятор: файл туда не положить, а вставка из буфера работает)
function pasteRestore() {
  const ta = h('textarea', { class: 'inp', rows: 8, placeholder: 'Вставьте сюда содержимое файла копии world-….json', style: 'width:100%;font:13px/1.3 ui-monospace,monospace' });
  const m = modal({ title: 'Копия из буфера', right: 'Восстановить', onRight: (close) => {
    const t = ta.value.trim(); if (!t) { toast('Пусто: вставьте текст копии', 3000); return; }
    close(); restoreFromFile(new File([t], 'paste.json', { type: 'application/json' }));
  }, content: h('div', null, ta, h('p', { class: 'note' }, 'Откройте файл копии в текстовом редакторе, выделите всё, скопируйте и вставьте сюда.')) });
  setTimeout(() => ta.focus(), 450);
  return m;
}
// v72: окно хода долгой операции — без «Закрыть», свайпа и Esc; закрывает только сама операция
let restoring = null, restoreReading = false;
const busyNow = () => { if (!restoring && !restoreReading) return false; toast('Идёт восстановление копии\u00A0— подождите', 3000); return true; };
function openBusy(title) {
  const line = h('div', { class: 'busy-line' }, 'Проверяем файл…'), fill = h('i', { style: 'width:0%' });
  const root = h('div', { class: 'modal top busy' },
    h('div', { class: 'scrim' }),
    h('div', { class: 'panel', style: 'background:transparent' }, h('div', { class: 'sheet-actions' }, h('div', { class: 'grp busy-grp' },
      h('div', { class: 'busy-t' }, title), line, h('div', { class: 'bar' }, fill), h('div', { class: 'busy-note' }, 'Не закрывайте Travel Lights до конца. Ваши данные не изменятся, пока копия не прочитана целиком.')))));
  const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); } };
  addEventListener('keydown', onKey, true);
  $('#modals').append(root);
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('show')));
  return {
    set(t, p) { line.textContent = t; if (p != null) fill.style.width = Math.round(Math.max(0, Math.min(1, p)) * 100) + '%'; },
    close() { removeEventListener('keydown', onKey, true); root.classList.remove('show'); setTimeout(() => root.remove(), 380); },
  };
}
async function restoreFromFile(f, after = () => {}, local=false,undoing=false) {
  if (!f || busyNow()) return;
  {
    // iPhone не удержит в памяти файл больше ~150 МБ целиком (Safari закрывает страницу) — честно говорим заранее
    const mb = Math.round(f.size / 1048576), limit = IOS ? 150 : 400;
    if (mb > limit) { toast(`Файл копии слишком большой: ${mb}\u00A0МБ. ${IOS ? 'На iPhone можно восстановить копию до 150\u00A0МБ' : 'Можно восстановить копию до 400\u00A0МБ'}. Ваши данные не изменились`, 8000, 'error'); return; }
    let json;
    toast('Читаем копию…', 60000);
    // W-164 / W-112: пока читается первый файл, второе «Восстановить из копии» не начинается (busyNow)
    restoreReading = true;
    try { json = JSON.parse(await f.text()); clearTimeout(toast.tm); $('#toast').classList.remove('show'); }
    catch (e) { console.warn(e); toast(e && e.name === 'SyntaxError' ? 'Файл повреждён или это не копия Travel Lights. Выберите файл вида travel-lights-2026-12-02.json' : 'Не удалось прочитать файл: на телефоне не хватило памяти. Закройте другие приложения и повторите', 6000, 'error'); return; }
    finally { restoreReading = false; }
    let pv;
    try { pv = previewBackup(json, store); }
    catch (e) { console.warn(e); toast(/[а-яё]/i.test(e && e.message || '') ? e.message : 'Файл повреждён или это не копия Travel Lights. Ваши данные не изменились', 7000, 'error'); return; }
    if (!pv || !(pv.countries + pv.transit + pv.wish)) { toast('Это не копия Travel Lights\u00A0— в файле нет стран. Ваши данные не изменились', 5000); return; }
    // Честное сравнение: что сейчас и что будет после восстановления
    const S = (n, a, b, c) => `${n}\u00A0${plural(n, a, b, c)}`;
    // v232 (S-019): страны и города — как шапка (без транзита и «Хочу»), иначе окно и тост расходились с шапкой на 1
    const cur = { countries: store.countryCount, cities: store.cityCount, places: store.all.reduce((a, c) => a + c.places.length, 0), photos: photos.count() };
    const line = (o) => [S(o.countries, 'страна', 'страны', 'стран'), S(o.cities, 'город', 'города', 'городов'), o.places ? S(o.places, 'место', 'места', 'мест') : null, o.photos ? S(o.photos, 'фото', 'фото', 'фото') : null].filter(Boolean).join(', ');
    const keptPhotos = (pv) => photos.cache.filter(p => pv.ids.has(p.country)).length;
    // v60: копия без фото — честно: какие фото останутся, какие уберутся, какие переедут из города в страну
    const photoNote = pv.photos || !cur.photos ? '' : (() => {
      const head = pv.noPhotos ? 'Это копия без фото' : 'В файле нет фото', k = keptPhotos(pv);
      const moved = photos.cache.filter(p => p.city && pv.ids.has(p.country) && !pv.cityNames.get(p.country)?.has(p.city)).length;
      const mv = moved ? ` ${S(moved, 'фото', 'фото', 'фото')} из городов, которых нет в копии, ${moved === 1 ? 'переедет' : 'переедут'} в саму страну.` : '';
      return k === cur.photos ? `\n${head}: фото на телефоне останутся.${mv}` : k ? `\n${head}: ${S(k, 'фото', 'фото', 'фото')} стран из копии останутся, остальные уберутся.${mv}` : `\n${head}: фото на телефоне уберутся.`;
    })();
    const fewer = pv.countries < cur.countries || pv.cities < cur.cities || pv.places < cur.places || (pv.photos > 0 && pv.photos < cur.photos);
    let guard;
    const run = async () => {
      if (restoring) { toast('Идёт восстановление копии\u00A0— подождите', 3000); return; }
      // v72 (qa-b п.1): окно с ходом, которое не закрыть; пока оно открыто, второе восстановление, «Удалить всё»,
      // импорт фото и «+» не работают — первое восстановление уже не перезапишет то, что выбрали позже
      const busy = restoring = openBusy('Восстанавливаем копию');
      try {
        if(hasData&&!undoing){
          guard=await makeBackupBlob(store,photos);
          if(guard.size>(IOS?150:400)*1048576)throw new Error('Недостаточно места для защитной копии');
        }
        await restoreBackup(json, store, photos, (i, t) => busy.set(`Фото ${i} из\u00A0${t}`, i / t));
        busy.set('Готово', 1);
        exportState=null;try { localStorage.removeItem('moy-globus-last-backup'); } catch {}
        busy.close(); restoring = null;
        after(); select(null, null, {keepCamera:true}); syncGlobe(); renderSheet(); flyOverview();
        if(ui.profPage==='data')dataView('restored','Данные восстановлены',line(pv),[dataBtn('Готово',dataHome),guard?dataBtn('Вернуть прежние данные',()=>restoreFromFile(guard,()=>{},true,true),'secondary'):null]);
        toast('Копия восстановлена: ' + line({ ...pv, photos: pv.photos }), 6000);
      } catch (e) { console.warn(e); busy.close(); restoring = null; toast(restoreReason(e) + '. Ваши данные не изменились', 7000, 'error'); }
    };
    // v48: перед восстановлением — копия того, что сейчас на телефоне (если там что-то есть)
    const hasData = store.all.length > 0 || photos.count() > 0;
    if(ui.profPage==='data'){
      const stamp=store.saved;
      const action=()=>{if(store.saved!==stamp){dataHome();toast('Данные изменились. Выберите копию заново.');return}run()};
      const info= (local?'На телефоне':'В файле')+' · '+line(pv)+'. '+(fewer?'В копии меньше данных. ':'')+photoNote+
        (hasData&&!undoing?' До выхода с экрана результата можно вернуть текущие данные вместе с фото.':'');
      const next=()=>fewer?dataView('less','В копии меньше данных','Сейчас '+line(cur)+'. После восстановления останется '+line(pv)+'.',[dataBtn('Оставить данные',dataHome),dataBtn('Заменить данные',action,'secondary danger')]):action();
      dataView('preview','Восстановить данные?',info,[dataBtn(local?'Восстановить версию':'Восстановить из файла',next),dataBtn('Отмена',dataHome,'secondary')],local&&!undoing?()=>autoScreen(true):dataHome);
      return;
    }
    if(local||ui.tab==='profile'&&ui.profPage!=='data')return;
    const go = () => hasData ? copyBeforeRestore(run) : run();
    confirmBox('Заменить данные копией?', `Сейчас: ${line(cur)}.\nВ файле: ${line(pv)}${pv.wish ? ` и ${S(pv.wish, 'страна', 'страны', 'стран')} в планах` : ''}.${photoNote}${pv.avatar && photos.avatarURL() ? '\nФото профиля заменится фото из\u00A0копии.' : ''}${hasData ? '\nСначала сохраним копию того, что сейчас на телефоне\u00A0— выберите «Сохранить в\u00A0Файлы».' : ''}`, 'Заменить', () => {
      if (!fewer) return go();
      // В файле меньше, чем сейчас, — спрашиваем второй раз
      setTimeout(() => confirmBox('В файле меньше данных', `После замены пропадут: ${[cur.countries > pv.countries ? S(cur.countries - pv.countries, 'страна', 'страны', 'стран') : null, cur.cities > pv.cities ? S(cur.cities - pv.cities, 'город', 'города', 'городов') : null, cur.places > pv.places ? S(cur.places - pv.places, 'место', 'места', 'мест') : null].filter(Boolean).join(', ') || 'часть фото'}. Точно заменить?`, 'Да, заменить', go), 350);
    });
  }
}
// v74: Профиль — отдельный экран (#profile) без глобуса, один путь — вкладка «Профиль». Сверху вниз (pm.md):
// карточка (фото, имя) с «Поделиться» паспортом → паспорт (имя, пол, дом) → «Данные» → редкое внизу.
// v91 (решение Романа): без заголовков разделов — группы разделены отступом, как в Настройках iPhone;
// копия, восстановление и удаление — на вложенном экране «Данные» (ui.profPage = 'data'), меню вкладок на месте
function renderProfile() {
  const el = $('#profile'), st = el.scrollTop, pg = ui.profPage, sub = pg === 'data' || pg === 'homes' || pg === 'records' || pg === 'trips' || pg?.startsWith('editor-b11');
  el.replaceChildren(h('div', { class: 'prof' + (sub ? ' prof-sub' : '') + (pg?.startsWith('editor-b11')?' prof-editor-b10 prof-editor-b11 '+pg:'') }, ...(pg === 'data' ? dataContent() : pg === 'homes' ? homesContent() : pg === 'records' ? recordsContent() : pg === 'trips' ? tripsContent() : pg==='editor-b11' ? profileEditorB11Content() : pg==='editor-b11-photo' ? profilePhotoB11Content() : profileContent()).flat().filter(Boolean)));
  el.scrollTop = st;
}
// вложенный экран Настроек (data, homes, records): прокрутка запоминается для каждого уровня
function openProfPage(page) {
  dataStep='';dataBody=null;
  haptic();
  const deeper = page && !ui.profPage;
  if(page==='records') recordStack=[];
  ui.profScrolls = ui.profScrolls || {};
  if (deeper) ui.profScrolls[ui.profPage || 'root'] = $('#profile').scrollTop;
  ui.profPage = page; renderProfile();
  $('#profile').scrollTop = deeper ? 0 : ui.profScrolls[page || 'root'] || 0;
  if (deeper) $('#profile .prof')?.classList.add('enter');   // въезд справа — при переходе вглубь
  else swapIn($('#profile .prof'), -1, { dist: 24, dur: 280 });   // v176: назад — слева, тем же путём, что вглубь
}
// v54: строка как в Настройках iPhone — значок в скруглённом квадратике, название, значение справа серым, шеврон
// v231 (Роман: вариант А прототипа ico230): значки строк Настроек — свои, сетка 24, линия 1,5 px экрана, в плашке как у строк окна «+»
// (36×36 r10 --accent-soft, знак 22 --accent-ink; css .prof-row .lead.chip). «Итоги года» — открытка (раньше — тот же кубок, что «Рекорды»),
// «На экран „Домой“» — телефон со стрелкой внутрь (раньше — плюс в квадрате, почти «Добавить»). Оформление, заставка, данные — прежние знаки
const PICO = {
  share: '<path d="M12 13.75V3.75M8.25 7.5L12 3.75l3.75 3.75"/><path d="M8.5 10.5H7a1.75 1.75 0 0 0-1.75 1.75v6.5A1.75 1.75 0 0 0 7 20.5h10a1.75 1.75 0 0 0 1.75-1.75v-6.5A1.75 1.75 0 0 0 17 10.5h-1.5"/>',
  year: '<path d="M4.75 5.5h14.5a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5H4.75a1.5 1.5 0 0 1-1.5-1.5V7a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M14.75 8.5h2.75v3.25h-2.75z"/><path d="M6.25 10h4.5M6.25 13.25h4.5M6.25 16h2.5"/>',
  records: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 5.75H6.25a2 2 0 0 0 0 4h2.1M16 5.75h1.75a2 2 0 0 1 0 4h-2.1"/><path d="M12 13v4.25"/><path d="M8.75 20.25h6.5v-1.25a1.75 1.75 0 0 0-1.75-1.75h-3A1.75 1.75 0 0 0 8.75 19z"/>',
  addhome: '<path d="M8.5 2.75h7a1.75 1.75 0 0 1 1.75 1.75v15a1.75 1.75 0 0 1-1.75 1.75h-7a1.75 1.75 0 0 1-1.75-1.75v-15A1.75 1.75 0 0 1 8.5 2.75z"/><path d="M12 6.75v6.5M9.5 10.75L12 13.25l2.5-2.5"/><path d="M10.75 17.75h2.5"/>',
};
const tlPaths={"save":"M14 4.5v12M9 11.5l5 5 5-5M5 17.5v3A2.5 2.5 0 0 0 7.5 23h13a2.5 2.5 0 0 0 2.5-2.5v-3","restore":"M5.5 14a8.5 8.5 0 1 0 2.5-6M5 4.5V9h4.5M14 9.5V14l3 2","trash":"M5 8h18M11 8V5.5h6V8M7.5 8l1 14a2 2 0 0 0 2 1.8h7a2 2 0 0 0 2-1.8l1-14M12 12.5v7M16 12.5v7"};
Object.assign(tlPaths,{back:'M17.5 5.83l-8.17 8.17 8.17 8.17',file:'M7 3.5h9l5.5 5.5v15H7z M16 4v5.5h5 M11 14h6m-6 4h4',ok:'M5 14l6 6L23 7',time:'M14 4a10 10 0 1 1-.01 0M14 8v6l4 2'})

const tlSvg=k=>'<svg aria-hidden="true" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+(k==='back'?2.2:1.9)+'"><path d="'+tlPaths[k]+'"/></svg>'

Object.assign(tlPaths,{flag:'M6.42 24.5V4.67M6.42 5.25c4.67-2.33 8.17 2.33 13.42 0v10.5c-5.25 2.33-8.75-2.33-13.42 0',arrow:'M10 5l9 9-9 9',layers:'M3 9l11-6 11 6-11 6zM3 14l11 6 11-6M3 19l11 6 11-6',bell:'M5 20h18l-2-4v-5a7 7 0 0 0-14 0v5zM11 23q3 4 6 0',folder:'M3 7q0-2 2-2h6l3 3h9q2 0 2 2v11q0 2-2 2H5q-2 0-2-2z'})
tlPaths.photo='M6 5h16q2 0 2 2v14q0 2-2 2H6q-2 0-2-2V7q0-2 2-2ZM5 20l7-7 5 5 3-3 4 4M19 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0'
tlPaths.guard='M14 3L24 7V13Q24 21 14 25Q4 21 4 13V7ZM9.5 13.5L13 17L19 10.5'
tlPaths.pin='M14 25Q5 16 5 11a9 9 0 1 1 18 0Q23 16 14 25ZM17 11a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
tlPaths.pass='M6 4h15a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6z M6 4v20M10 20h9M19 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0 M10 12h9M14.5 7.5q-4 4.5 0 9q4-4.5 0-9'
tlPaths.look='M4 8h5m5 0h10M4 20h11m5 0h4M14 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M20 20a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0'
const profIco = (k) => tlPaths[k==='share'?'pass':k]?tlSvg(k==='share'?'pass':k): PICO[k] ? `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${PICO[k]}</svg>`
  : uiSvg(k).replace('width="26" height="26"', 'width="22" height="22"');
// v344: строка «Группировать отметки» в «Профиле» (groupTile) — v354 убрана (Роман 20.12: «группировка должна быть полностью
// в оформлении»): переключатель — блок шторки «Оформление» под «Пинами» (styleContent)
function profTile(k, title, value, onclick, { cls = '', dot = false, chev = true, valNode = null } = {}) {
  return h('button', { class: 'row prof-row' + (cls ? ' ' + cls : ''), onclick },
    h('span', { class: 'lead chip', html: profIco(k) }),
    h('div', { class: 'main' }, h('div', { class: 't' }, title)),
    dot ? h('i', { class: 'dot' }) : null,
    value ? h('span', { class: 'val' }, valNode || value) : null,
    chev ? h('span', { class: 'chev', html: svg.chev }) : null);
}
// «копия 3 дня назад» — подстрочник строки «Данные»
function backupAgo() {
  const lastB = +localStorage.getItem('moy-globus-last-backup') || 0;
  if (!lastB) return 'копии нет';
  const day = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const n = Math.max(0, Math.round((day(Date.now()) - day(lastB)) / 864e5));
  if (n === 0) return 'копия сегодня';
  if (n === 1) return 'копия вчера';
  if (n < 31) return `копия ${n}\u00A0${plural(n, 'день', 'дня', 'дней')} назад`;
  const mo = Math.floor(n / 30.4);
  if (mo < 12) return `копия ${mo}\u00A0${plural(mo, 'месяц', 'месяца', 'месяцев')} назад`;
  const y = Math.floor(n / 365);
  return `копия ${y}\u00A0${plural(y, 'год', 'года', 'лет')} назад`;
}
// v232 (Роман, В1 А): travelSince удалена. «путешествую с …» — год первой поездки из roadYears (поездки countryTrips: и по стране
// дома, кроме лет жизни там; без транзита) — тот же год, что «с ГГГГ» в «Пути» и «Рекордах». Поездок нет — строки нет
// ——— v92: фото профиля (аватар). Хранится в IndexedDB (photos.setAvatar), 256×256
const AV_PH = (sz) => `<svg viewBox="0 0 28 28" width="${sz}" height="${sz}" fill="none" stroke-linecap="round"><path d="M14 8a3.1 3.1 0 1 0 0 6.2A3.1 3.1 0 0 0 14 8zM9 20.4c.9-2.6 2.8-4 5-4s4.1 1.4 5 4" stroke="currentColor" stroke-width="1.8"/></svg>`;
const AV_CAM = `<svg viewBox="0 0 28 28" width="12" height="12" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M4.67 9.92A1.75 1.75 0 0 1 6.42 8.17h2.57L10.85 5.83h6.3l1.87 2.33h2.57A1.75 1.75 0 0 1 23.33 9.92v10.5a1.75 1.75 0 0 1-1.75 1.75h-15.17A1.75 1.75 0 0 1 4.67 20.42zM14 19.13a3.97 3.97 0 1 0 0-7.93 3.97 3.97 0 0 0 0 7.93z" stroke="currentColor" stroke-width="2.4"/></svg>`;
// без фото — первая буква имени янтарём на #314462; без имени — силуэт

function profileInitials(name) {
  const clean=String(name||'').trim().normalize('NFC'), compact=clean.replace(/[.\s]/g,'');
  return /^[\p{L}]{1,3}$/u.test(compact)&&compact===compact.toUpperCase()?compact:
    Array.from((Array.from(clean)[0]||'').toUpperCase().replace(/[^\p{L}\p{N}]/gu,'')).slice(0,3).join('');
}
function profileInitialFace(size,initials){
  const px=Math.round(size*(initials.length<=1?.44:initials.length===2?.34:.25));
  return h('span',{class:'av',style:'width:'+size+'px;height:'+size+'px'},h('span',{class:'av-initial b11-letter',style:'font-size:'+px+'px!important;font-weight:650!important;font-family:var(--ui)!important'},initials));
}
function avatarEl(size) {
  const u = photos && photos.avatarURL(), ini = profileInitials(store?.data?.ownerName);
  if(!u&&ini)return profileInitialFace(size,ini);
  return h('span', { class: 'av', style: `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.44)}px` },
    u ? h('img', { src: u, alt: '' }) : h('span', { class: 'av-ph', html: AV_PH(Math.round(size * 0.66)) }));
}
// без фото — сразу системный выбор (iOS сам предложит «Медиатеку / Снять фото / Выбрать файл»); с фото — своё меню ради «Удалить»
let avatarRemoving = false, avatarDecoding = false;
function avatarTap() {
  if (avatarRemoving || avatarDecoding || $('.modal.photo-options') || $('.av-crop') || busyNow()) return;
  haptic();
  if (!photos.avatarURL()) return pickAvatar();
  let m;
  const choose = () => { if (m.closed() || avatarRemoving) return; haptic(); m.close(); pickAvatar(); };
  const remove = async () => {
    if (m.closed() || avatarRemoving || busyNow()) return;
    avatarRemoving = true;
    haptic(); m.close();
    try {
      await photos.removeAvatar();
      renderSheet(); toast('Фото профиля удалено');
    } catch (e) {
      console.warn(e); toast('Не удалось удалить фото. Попробуйте ещё раз', 5000, 'error');
    } finally { avatarRemoving = false; }
  };
  m = modal({ title: 'Фото профиля', left: null, content: [
    h('div', { class: 'photo-options-head' }, h('h2', null, 'Фото профиля')),
    h('div', { class: 'photo-options-rows' },
      h('button', { type: 'button', onclick: choose }, 'Выбрать другое фото'),
      h('button', { class: 'photo-danger', type: 'button', onclick: remove }, 'Удалить фото'))
  ] });
  m.root.classList.add('photo-options');
  m.root.setAttribute('role','dialog'); m.root.setAttribute('aria-modal','true'); m.root.setAttribute('aria-label','Фото профиля');
  m.root.tabIndex = -1;
  // B3.1: no visible close icon; backdrop, Escape and keyboard activation dismiss without deleting.
  const scrim = m.root.querySelector('.scrim');
  scrim.setAttribute('role','button'); scrim.setAttribute('aria-label','Закрыть окно'); scrim.tabIndex = 0;
  scrim.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); m.close(); }
  });
}
function pickAvatar() {
  if (busyNow() || avatarDecoding || avatarRemoving || $('.av-crop')) return;
  // An abandoned native picker must not leave hidden inputs behind.
  document.querySelectorAll('.av-input').forEach(el => el.remove());
  const i = h('input', { type: 'file', accept: 'image/*', class: 'av-input', style: 'display:none' });
  const fail = (e) => { console.warn(e); toast(/[а-яё]/i.test(e && e.message || '') ? e.message : 'Не удалось открыть фото. Попробуйте другое', 5000, 'error'); };
  i.addEventListener('cancel', () => i.remove(), { once: true });
  i.onchange = async () => {
    const f = i.files[0]; i.remove(); if (!f || avatarDecoding || avatarRemoving || busyNow()) return;
    avatarDecoding = true;
    let src;
    try { src = await avatarSource(f); } catch (e) { fail(e); return; }
    finally { avatarDecoding = false; }
    // v93: перед сохранением — кадрирование; прежнее фото сохраняется до успешного commit.
    avatarCrop(src, async (r) => {
      try { const b = await cropAvatar(src, r.x, r.y, r.s); if (!b) throw new Error(); await photos.setAvatar(b); }
      catch (e) { fail(e); return; }
      renderSheet();
    }, () => setTimeout(() => { src.width = src.height = 0; }, 300));
  };
  document.body.append(i); i.click();
}

let b10NameDraft='',b11PhotoDraft=null,b11PhotoSource=null,b11PhotoBase=null,b11PhotoCommitted=null,b11PhotoBusy=false,b11PhotoEpoch=0;
function b11Header(title,back,done){
  const b=backBtn(back);b.setAttribute('aria-label','Назад');
  return h('div',{class:'sub-head b10-head'},b,h('h2',{class:'tab-title'},title),profileRoundAction('confirm',done));
}
function openProfileEditorB11(){
  if(ui.profPage?.startsWith('editor-b11')||avatarRemoving||avatarDecoding||$('.av-crop')||busyNow())return;
  b10NameDraft=store.data.ownerName||'';openProfPage('editor-b11');
}
function b11Round(cls,label,fn,content){
  return h('button',{type:'button',class:'b11-round '+cls,'aria-label':label,title:label,onclick:fn},content);
}
function b16NativeAvatar(face,exists,fromRoot=false){
 const id=fromRoot?'b16-root-file':'b16-editor-file';
 const input=h('input',{id,type:'file',accept:'image/*',class:'b16-file','aria-label':exists?'Выбрать другое фото':'Добавить фото'});
 input.addEventListener('click',e=>{if(avatarRemoving||avatarDecoding||b11PhotoBusy||$('.av-crop')||busyNow())e.preventDefault();});
 if(fromRoot&&exists){
   input.setAttribute('aria-description','Для удаления фото: удержание или клавиша Delete');
   input.addEventListener('contextmenu',e=>{e.preventDefault();avatarTap();});
   input.addEventListener('keydown',e=>{if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();avatarTap();}});
 }
 input.addEventListener('change',()=>{
   const file=input.files[0];input.value='';if(!file||avatarRemoving||avatarDecoding||b11PhotoBusy||$('.av-crop')||busyNow()||ui.tab!=='profile')return;
   if(fromRoot){openProfileEditorB11();if(ui.profPage!=='editor-b11')return;}
   b11CropPhoto(file);
 });
 return h('span',{class:'av-btn b16-file-target'+(fromRoot?'':' b10-avatar-tap'),'data-avatar-refine':exists?'b3-photo':'b3'},face,input);
}

function profileEditorB11Content(){
  const draft=h('input',{id:'b11-name',value:b10NameDraft,placeholder:'Роман или РА',autocomplete:'name',enterkeyhint:'done',maxlength:60,'aria-label':'Введите ваше имя или инициалы'});
  const size=144,avatar=h('div',{class:'b10-avatar-wrap set-head b11-avatar-wrap',style:'--b16-avatar:144px'});
  const photoHint=h('label',{class:'b16-photo-hint',for:'b16-editor-file'});
  const draw=()=>{
    const exists=!!photos.avatarURL(),ini=profileInitials(b10NameDraft);
    let face=avatarEl(size);
    if(!exists)face=ini?profileInitialFace(size,ini):h('span',{class:'av',style:'width:'+size+'px;height:'+size+'px'},h('span',{class:'av-ph',html:'<svg width="72" height="72" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.65" stroke-linecap="round"><circle cx="24" cy="16" r="7.5"/><path d="M9.5 39c.9-7.3 7-11 14.5-11s13.6 3.7 14.5 11"/></svg>'}));
    const tap=b16NativeAvatar(face,exists);
    const minus=b11Round('b11-minus','Удалить фото',async()=>{
      if(avatarRemoving||b11PhotoBusy||!photos.avatarURL())return;
      avatarRemoving=true;minus.disabled=true;
      try{await photos.removeAvatar();b11PhotoCommitted=b11PhotoSource=b11PhotoBase=null;renderSheet();}
      catch(e){toast('Не удалось удалить фото',5000,'error');minus.disabled=false;}
      finally{avatarRemoving=false;}
    },'−');
    photoHint.textContent=exists?'Изменить фото':'Добавить фото';
    avatar.replaceChildren(tap,...(exists?[minus]:[]));
  };
  const done=()=>{if(avatarRemoving||avatarDecoding||b11PhotoBusy||$('.av-crop'))return;draft.blur();store.setOwnerName(b10NameDraft.trim());openProfPage(null);renderSheet();};
  draft.addEventListener('input',()=>{b10NameDraft=draft.value;if(!photos.avatarURL())draw();});
  draft.addEventListener('focus',()=>setTimeout(()=>{if(document.activeElement===draft)draft.scrollIntoView({block:'nearest',behavior:'instant'});},200));
  draft.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();done();}});
  draw();
  const header=b11Header('Ваш профиль',()=>{if(!avatarRemoving&&!avatarDecoding&&!b11PhotoBusy){draft.blur();openProfPage(null);}},done);
  return [header,h('section',{class:'b10-name-card b11-card b16-composition b17b'},
    h('div',{class:'b10-photo b11-hero b16-hero'},avatar,photoHint),
    h('div',{class:'b16-fields'},h('label',{for:'b11-name'},'Введите ваше имя или инициалы'),draft))];
}
const b11Filters=[['original','Оригинал',1,1,0],['clear','Ясный',1.1,1.13,0],['warm','Тёплый',1.03,1.04,14],['cool','Холодный',1.02,.99,-16],['soft','Мягкий',.97,.72,4],['mono','Ч/Б',1.04,0,0]];
function b11ReleaseDraft(){
 if(b11PhotoDraft){for(const v of b11PhotoDraft.variants||[])URL.revokeObjectURL(v.url);}
 b11PhotoDraft=null;
}
async function b11Variants(blob){
 const src=await avatarSource(new File([blob],'avatar.webp',{type:blob.type||'image/webp'}));
 const cv=document.createElement('canvas');cv.width=cv.height=256;const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(src,0,0,256,256);
 const original=ctx.getImageData(0,0,256,256);src.width=src.height=0;
 const out=[];
 for(const [id,label,brightness,saturation,temp] of b11Filters){
   let b=blob;
   if(id!=='original'){
     const im=ctx.createImageData(256,256);im.data.set(original.data);
     for(let j=0;j<im.data.length;j+=4){
       const r=original.data[j],g=original.data[j+1],bl=original.data[j+2],l=.2126*r+.7152*g+.0722*bl;
       im.data[j]=(l+(r-l)*saturation)*brightness+temp;
       im.data[j+1]=(l+(g-l)*saturation)*brightness+temp*.12;
       im.data[j+2]=(l+(bl-l)*saturation)*brightness-temp;
     }
     ctx.putImageData(im,0,0);b=await new Promise(r=>cv.toBlob(r,'image/jpeg',.95));if(!b)throw Error('photo');
   }
   out.push({id,label,blob:b,url:URL.createObjectURL(b)});
 }
 return out;
}
async function b11LoadPhoto(blob,source,selected='original'){
 const epoch=++b11PhotoEpoch;
 const variants=await b11Variants(blob);
 if(epoch!==b11PhotoEpoch){variants.forEach(v=>URL.revokeObjectURL(v.url));return;}
 b11ReleaseDraft();b11PhotoDraft={base:blob,source,variants,selected};
 if(ui.tab!=='profile'||!ui.profPage?.startsWith('editor-b11')){b11ReleaseDraft();return;}
 if(ui.profPage==='editor-b11-photo')renderProfile();else openProfPage('editor-b11-photo');
}
function b11PickPhoto(){
 if(b11PhotoBusy||avatarRemoving||avatarDecoding||$('.av-crop'))return;
 document.querySelectorAll('.b11-file').forEach(e=>e.remove());
 const input=h('input',{type:'file',accept:'image/*',class:'b11-file',style:'display:none'});
 input.addEventListener('cancel',()=>input.remove(),{once:true});
 input.addEventListener('change',()=>{const file=input.files[0];input.remove();if(file)b11CropPhoto(file);});
 document.body.append(input);input.click();
}
async function b11CropPhoto(file,selected='original'){
 if(b11PhotoBusy||avatarRemoving||avatarDecoding||$('.av-crop'))return;
 avatarDecoding=true;let src;
 try{src=await avatarSource(new File([file],'avatar-source',{type:file.type||'image/jpeg'}));}
 catch(e){toast('Не удалось открыть фото',5000,'error');return;}
 finally{avatarDecoding=false;}
 if(ui.tab!=='profile'||!ui.profPage?.startsWith('editor-b11')){src.width=src.height=0;return;}
 avatarCrop(src,async r=>{
   try{
     const b=await cropAvatar(src,r.x,r.y,r.s);if(!b)throw Error('crop');
     await b11LoadPhoto(b,file,selected);
   }catch(e){toast('Не удалось обработать фото',5000,'error');}
 },()=>setTimeout(()=>{src.width=src.height=0;},300));
}
function profilePhotoB11Content(){
 const d=b11PhotoDraft;if(!d)return [b11Header('Фото профиля',()=>openProfPage('editor-b11'),()=>openProfPage('editor-b11')),h('p',null,'Загрузка фото…')];
 const image=h('img',{src:d.variants.find(v=>v.id===d.selected)?.url||d.variants[0].url,alt:'Предпросмотр фото'});
 const previews=h('div',{class:'b11-filters'});
 const refresh=()=>{
   image.src=d.variants.find(v=>v.id===d.selected).url;
   previews.replaceChildren(...d.variants.map(v=>h('button',{type:'button','aria-pressed':String(v.id===d.selected),onclick:()=>{d.selected=v.id;refresh();}},h('img',{src:v.url,alt:''}),h('span',null,v.label))));
 };
 const done=async()=>{
   if(b11PhotoBusy||avatarRemoving||avatarDecoding||$('.av-crop'))return;b11PhotoBusy=true;
   try{
     await photos.setAvatar(d.variants.find(v=>v.id===d.selected).blob);
     b11PhotoBase=d.base;b11PhotoSource=d.source;b11PhotoCommitted=d.selected;
     b11ReleaseDraft();openProfPage('editor-b11');renderSheet();
   }catch(e){toast('Не удалось сохранить фото',5000,'error');}
   finally{b11PhotoBusy=false;}
 };
 const back=()=>{if(!b11PhotoBusy){b11ReleaseDraft();openProfPage('editor-b11');}};
 const crop=profTile('photo','Кадрировать',null,()=>b11CropPhoto(d.source,d.selected),{chev:false,cls:'b11-crop-action'});
 const replace=profTile('photo','Выбрать другое фото',null,b11PickPhoto,{chev:false,cls:'b11-replace-action'});
 refresh();
 return [b11Header('Фото профиля',back,done),
 h('div',{class:'b10-photo b11-hero'},h('div',{class:'b11-preview set-head'},h('span',{class:'av-btn','data-avatar-refine':'b3-photo'},h('span',{class:'av',style:'width:176px;height:176px'},image)))),
 h('div',{class:'list prof-rows b11-photo-tools'},crop,replace),h('section',{class:'b11-options'},h('h3',null,'Обработка фото'),previews)];
}

// v93 (решение Романа): кадрирование фото профиля, как в Telegram — фото на весь экран, круглое окно; фото двигается пальцем,
// масштаб — щипком (в браузере — колёсиком или двумя пальцами на трекпаде). «Готово» сохраняет ровно то, что видно в круге.
// Касания — touch-события (iPhone Safari), мышь и колесо — для компьютера. Фото всегда закрывает круг целиком
function avatarCrop(src, onDone, onClose) {
  const iw = src.width, ih = src.height;
  const root = h('div', { class: 'av-crop' });
  const stage = h('div', { class: 'avc-stage' });
  src.className = 'avc-img';
  const hole = h('div', { class: 'avc-hole' });
  const hint = h('div', { class: 'avc-hint' }, 'Двигайте и масштабируйте');
  const cancel = profileRoundAction('cancel', () => { if (!busy) close(); }, 'avc-cancel');
  const confirm = profileRoundAction('confirm', done, 'avc-done');
  const bar = h('div', { class: 'avc-bar' }, cancel, confirm);
  stage.append(src, hole, hint);
  root.append(bar, stage);
  root.setAttribute('role','dialog'); root.setAttribute('aria-modal','true'); root.setAttribute('aria-label','Кадрирование фото профиля');
  const prevFocus = document.activeElement;
  document.body.append(root);
  // геометрия: круг D по центру сцены; t — сдвиг фото, s — масштаб (экранных px на px фото)
  let D = 0, cx = 0, cy = 0, s = 1, tx = 0, ty = 0, sMin = 1, sMax = 1, busy = false, closed = false;
  const layout = (first) => {
    const r = stage.getBoundingClientRect();
    const oldD = D, ocx = cx, ocy = cy;
    D = Math.max(120, Math.min(r.width - 24, r.height - 80, 520)); cx = r.width / 2; cy = r.height / 2;
    sMin = D / Math.min(iw, ih); sMax = Math.max(sMin * 1.0001, D / 96);   // не крупнее, чем 96 px фото на круг
    if (first) { s = sMin; tx = cx - iw * s / 2; ty = cy - ih * s / 2; }
    else if (oldD) { const f = D / oldD, ns = s * f; tx = cx - (ocx - tx) * f; ty = cy - (ocy - ty) * f; s = ns; }
    hole.style.cssText = `width:${D}px;height:${D}px;left:${cx - D / 2}px;top:${cy - D / 2}px`;
    hint.style.top = `${cy + D / 2 + 14}px`;
    apply();
  };
  const clamp = () => {
    s = Math.max(sMin, Math.min(sMax, s));
    tx = Math.min(cx - D / 2, Math.max(cx + D / 2 - iw * s, tx));
    ty = Math.min(cy - D / 2, Math.max(cy + D / 2 - ih * s, ty));
  };
  const apply = () => { clamp(); src.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`; };
  // масштаб вокруг точки (px, py) сцены: точка фото под ней остаётся на месте
  const zoomAt = (ns, px, py) => { ns = Math.max(sMin, Math.min(sMax, ns)); tx = px - (px - tx) * ns / s; ty = py - (py - ty) * ns / s; s = ns; apply(); };
  const local = (x, y) => { const r = stage.getBoundingClientRect(); return [x - r.left, y - r.top]; };
  // касания: один палец — сдвиг, два — щипок (масштаб вокруг середины между пальцами) и сдвиг серединой
  let g = null;
  const startG = (ts) => {
    if (ts.length >= 2) {
      const [a, b] = [local(ts[0].clientX, ts[0].clientY), local(ts[1].clientX, ts[1].clientY)];
      g = { two: true, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, s, tx, ty };
    } else if (ts.length === 1) { const p = local(ts[0].clientX, ts[0].clientY); g = { two: false, x: p[0], y: p[1], tx, ty }; }
    else g = null;
  };
  const moveG = (ts) => {
    if (!g) return;
    if (g.two && ts.length >= 2) {
      const [a, b] = [local(ts[0].clientX, ts[0].clientY), local(ts[1].clientX, ts[1].clientY)];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const ns = Math.max(sMin, Math.min(sMax, g.s * d / g.d));
      s = ns; tx = mx - (g.mx - g.tx) * ns / g.s; ty = my - (g.my - g.ty) * ns / g.s; apply();
    } else if (!g.two && ts.length === 1) {
      const p = local(ts[0].clientX, ts[0].clientY);
      tx = g.tx + p[0] - g.x; ty = g.ty + p[1] - g.y; apply();
    }
  };
  const tl = (e) => { e.preventDefault(); startG(e.touches); };
  stage.addEventListener('touchstart', tl, { passive: false });
  stage.addEventListener('touchmove', (e) => { e.preventDefault(); moveG(e.touches); }, { passive: false });
  stage.addEventListener('touchend', tl, { passive: false });
  stage.addEventListener('touchcancel', tl, { passive: false });
  // Safari: щипок по экрану не должен масштабировать саму страницу
  const noGesture = (e) => e.preventDefault();
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) root.addEventListener(ev, noGesture);
  // мышь
  const mm = (e) => moveG([e]);
  const mu = () => { g = null; removeEventListener('mousemove', mm); removeEventListener('mouseup', mu); };
  stage.addEventListener('mousedown', (e) => { if (e.button) return; e.preventDefault(); startG([e]); addEventListener('mousemove', mm); addEventListener('mouseup', mu); });
  // колесо и щипок на трекпаде (ctrlKey); горизонтальная прокрутка трекпадом без ctrlKey — сдвиг
  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const [px, py] = local(e.clientX, e.clientY), dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    if (e.ctrlKey || !e.deltaX) zoomAt(s * Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.002)), px, py);
    else { tx -= e.deltaX; ty -= dy; apply(); }
  }, { passive: false });
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!busy) close(); }
    else if (e.key === 'Enter' && !e.target.closest?.('button')) { e.preventDefault(); done(); }
    else if (e.key === '+' || e.key === '=' || e.key === '-') zoomAt(s * (e.key === '-' ? 0.8 : 1.25), cx, cy);
  };
  addEventListener('keydown', onKey, true);
  const onResize = () => layout(false);
  addEventListener('resize', onResize);
  function close() {
    if (closed) return; closed = true;
    removeEventListener('keydown', onKey, true); removeEventListener('resize', onResize); mu();
    root.classList.remove('show'); setTimeout(() => root.remove(), 260);
    try { prevFocus && prevFocus.focus && prevFocus.focus({ preventScroll: true }); } catch { }
    if (onClose) onClose();
  }
  async function done() {
    if (busy || closed) return; busy = true; cancel.disabled = confirm.disabled = true;
    clamp();
    // видимый в круге квадрат — в пикселях фото
    const ss = Math.min(iw, ih, D / s), x = Math.max(0, Math.min(iw - ss, (cx - D / 2 - tx) / s)), y = Math.max(0, Math.min(ih - ss, (cy - D / 2 - ty) / s));
    haptic();
    await onDone({ x, y, s: ss });
    close();
  }
  layout(true);
  requestAnimationFrame(() => { root.classList.add('show'); bar.querySelector('.avc-done').focus({ preventScroll: true }); });
}
// v108: экран «Настройки»: аватар 96 по центру, имя, подстрока; ниже — группы строк с плитками.
// Содержимое прежнее (решение Романа «всё как есть»): Поделиться паспортом, Рекорды, Данные, На экран «Домой» (v181: «Где я жил» — в «Пути»)
function settingsHead() {
  const nm = (store.data.ownerName || '').trim(), hasAv = !!photos.avatarURL();
  const head=h('div', { class: 'set-head','data-head':'b' },
    b16NativeAvatar(avatarEl(96),hasAv,true),
    // E3.1c: плитка только до ввода имени; сохранённое имя — текст по центру и тап для редактирования.
    h('button', { class: 'nm' + (nm ? '' : ' ask'), onclick: openNameEditor },
      nm ? h('span', { class: 'nm-t' }, nm) : 'Указать имя'));
  const ph=head.querySelector('.av-ph');
  head.querySelector('.av-btn').setAttribute('aria-label',hasAv?'Изменить фото':'Добавить фото');
  if(ph)ph.innerHTML='<svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.65" stroke-linecap="round"><circle cx="24" cy="16" r="7.5"/><path d="M9.5 39c.9-7.3 7-11 14.5-11s13.6 3.7 14.5 11"/></svg>';
  // E3.1u-w: approved B3 states, scoped to the profile header only.
  const avatar = head.querySelector('.av-btn');
  avatar.dataset.avatarRefine = hasAv ? 'b3-photo' : 'b3';

        const points=[[5,35],[11,64],[19,28],[29,51],[9,19],[27,74],[35,14],[16,85],[8,52],[23,58],[71,18],[78,60],[92,24],[85,39],[69,43],[88,73],[96,50],[81,13],[74,79],[64,9],[31,34],[13,40],[82,86],[23,9]];
        head.prepend(h('div',{class:'prof-sky','aria-hidden':'true'},points.map(([x,y],i)=>{const dot=h('i');dot.style.cssText='left:'+x+'%;top:'+y+'%;--lag:-'+(i*.37)+'s';return dot})));
  return head;
}
function profileContent() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const n = store.countryCount;
  const share = profTile('share','Паспорт путешественника',null,openPassport,{cls:'prof-share'});
  const data=()=>profTile('data','Данные',backupOverdue()?'Обновить копию':null,()=>openProfPage('data'),{cls:'prof-data',dot:backupOverdue()});
  const records=()=>profTile('records','Рекорды',null,()=>openProfPage('records'),{cls:'prof-records'});
  return [
    settingsHead(),
    h('div',{class:'list prof-rows b16-travel-group'},share,yearTile(),n?records():null),
    // v179: «Личной информации» больше нет (фото — кружок в шапке, имя и «Был / Была» — карандаш у имени);
    // v181 (Роман, вариант 1): строки «Где я жил» здесь нет — экран открывается из «Пути» («Год за годом», строка переезда)
    // v213 (Роман, п.5): строки «Все поездки» в Настройках больше нет — они в «Пути» (переключатель «Первые / Все поездки»)
    // v354 (Роман 20.12: «удалить старую заставку и удалить блок заставки из оформления»): строки «Показать заставку» в этом блоке больше нет
    [
      h('div',{class:'list prof-rows b16-settings-card'},lookTile()),
      h('div',{class:'list prof-rows b16-settings-card'},data())
    ],
    !earth || !earth.ok ? h('div',{class:'note prof-foot',style:'text-align:center'},'Глобус показан схематично') : null,
    h('div',{class:'set-foot'},h('div',{class:'v'},'Travel Lights · Версия '+VERSION),
      h('div',null,[['Natural Earth','https://www.naturalearthdata.com/'],['NASA','https://earthobservatory.nasa.gov/'],['© OpenStreetMap','https://www.openstreetmap.org/copyright']].map(([name,href],i)=>[i?' · ':null,h('a',{href,target:'_blank',rel:'noopener noreferrer'},name)]))),
  ];
}
// ——— v101 (решение Романа): «Рекорды» — вложенный экран Профиля. Всё считается из данных: только страны «Был»
// (страны «Хочу» не считаются), транзитные страны (v102: «Только транзит») и их города — тоже нет. Километров нет (решение Романа).
// Разделы: Охват / Крайние точки / Страны / Время; пустое не показываем (мало данных — меньше строк)
const HEMI = ['Северное', 'Южное', 'Западное', 'Восточное'];
const fmtDec = (v, d = 1) => (+v.toFixed(d)).toLocaleString('ru-RU').replace(/\s/g, '\u00A0');
function fmtArea(a) {
  if (a >= 1e6) return `${fmtDec(a / 1e6)}\u00A0млн\u00A0км²`;
  if (a >= 10) return `${fmtNum(a)}\u00A0км²`;
  return `${fmtDec(a, 2)}\u00A0км²`;
}
function fmtPeople(n) {
  if (n >= 1e9) return `${fmtDec(n / 1e9, 2)}\u00A0млрд человек`;
  if (n >= 1e6) return `${fmtDec(n / 1e6)}\u00A0млн человек`;
  if (n >= 1e4) return `${fmtNum(n / 1e3)}\u00A0тыс. человек`;
  return `${fmtNum(n)}\u00A0${plural(Math.round(n), 'человек', 'человека', 'человек')}`;
}
const andList = (a) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} и\u00A0${a[a.length - 1]}`;
function myRecords() {
  const cs = store.counted;
  const cities = (c) => c.cities.filter(x => !isTransit(x) && x.lat != null && x.lon != null);
  const groups = [];
  // Охват
  const cover = [];
  const allPop = store.catalog.reduce((s, k) => s + (+popul[k.iso2] || 0), 0);
  const myPop = cs.reduce((s, c) => s + (+popul[c.iso2] || 0), 0);
  if (allPop && myPop) cover.push({ k: 'pop', n: Math.max(1, Math.round(myPop / allPop * 100)), t: 'Доля человечества', s: 'столько людей живёт в\u00A0ваших странах', v: `${Math.max(1, Math.round(myPop / allPop * 100))}%` });   // v319: % слитно
  // точки: города; у страны без городов — её столица (data/capitals.json)
  const pts = [];
  for (const c of cs) { const xs = cities(c); if (xs.length) pts.push(...xs); else { const cp = capitalPoint(c); if (cp) pts.push(cp); } }
  if (pts.length) {
    const hs = new Set(); for (const p of pts) { hs.add(p.lat >= 0 ? 0 : 1); hs.add(p.lon >= 0 ? 3 : 2); }
    const names = [...hs].sort().map(i => HEMI[i]);
    cover.push({ k: 'hemi', n: hs.size, t: 'Полушария', v: hs.size === 4 ? 'все\u00A04' : andList(names) });
  }
  // столицы: знаменатель — страны ООН + Ватикан, Палестина, Косово, Тайвань (признак un в каталоге); засчитан ваш город
  // с названием столицы (не дальше 100 км) или ближе 15 км к точке столицы — то же правило, что у капли на «Странах».
  // v323 (Роман: «Гренландия считаем страной»; столицы оставить из 197): своё определение — store.isUN, store.capitalsTotal;
  // с «% мира» (store.world(), из всего каталога; v347 — 251) не связано
  const unTotal = store.capitalsTotal;
  let caps = 0;
  for (const c of cs) { if (!store.isUN(c)) continue; const cp = capitalPoint(c); if (cp && capitalCity({ ...c, cities: cities(c) }, cp)) caps++; }
  if (caps) cover.push({ k: 'caps', n: caps, of: unTotal, t: 'Столицы', v: `${caps} из\u00A0${unTotal}` });
  if (pts.length) { const tz = new Set(pts.map(p => Math.round(p.lon / 15))); cover.push({ k: 'tz', n: tz.size, t: 'Часовые пояса', s: 'по\u00A0долготе, приблизительно', v: `≈\u00A0${tz.size}` }); }
  if (cover.length) groups.push(['Охват', cover]);
  // Крайние точки — от 3 разных городов вдали от дома (v60: с одним городом — четыре раза он же)
  const away = store.awayCities;
  if (new Set(away.map(x => Math.round(x.lat * 100) + ',' + Math.round(x.lon * 100))).size >= 3) {
    const W = { 'Север': 'Самая северная', 'Юг': 'Самая южная', 'Запад': 'Самая западная', 'Восток': 'Самая восточная' };
    groups.push(['Крайние точки', store.extremes.map(e => ({ k: 'ext', dir: e.title, place: e.city.country.name, coord: e.value.replace(/ /g, '\u00A0'), t: W[e.title] || e.title, fl: e.city.country.iso2, v: e.city.name, vs: `${e.city.country.name} · ${e.value.replace(/ /g, '\u00A0')}` }))]);
  }
  // Страны
  const ctry = [];
  const withArea = cs.filter(c => +areas[c.iso2] > 0);
  if (withArea.length >= 2) {
    const big = withArea.reduce((a, b) => +areas[b.iso2] > +areas[a.iso2] ? b : a), small = withArea.reduce((a, b) => +areas[b.iso2] < +areas[a.iso2] ? b : a);
    ctry.push({ k: 'big', t: 'Самая большая', fl: big.iso2, v: big.name, vs: fmtArea(+areas[big.iso2]) });
    ctry.push({ k: 'small', t: 'Самая маленькая', fl: small.iso2, v: small.name, vs: fmtArea(+areas[small.iso2]) });
  }
  const withPop = cs.filter(c => +popul[c.iso2] > 0);
  if (withPop.length >= 2) { const p = withPop.reduce((a, b) => +popul[b.iso2] > +popul[a.iso2] ? b : a); ctry.push({ k: 'popc', t: 'Самая населённая', fl: p.iso2, v: p.name, vs: fmtPeople(+popul[p.iso2]) });
    // v196: пара к «Самой населённой» — показывается в «Рекордах», только если плиток нечётное число (без растянутой плитки)
    const q = withPop.reduce((a, b) => +popul[b.iso2] < +popul[a.iso2] ? b : a); if (q !== p) ctry.push({ k: 'popl', t: 'Меньше всего людей', fl: q.iso2, v: q.name, vs: fmtPeople(+popul[q.iso2]), pair: true }); }
  const top = cs.map(c => ({ c, n: c.cities.filter(x => !isTransit(x)).length })).sort((a, b) => b.n - a.n || byName(a.c, b.c))[0];
  if (top && top.n >= 2) ctry.push({ k: 'cities', n: top.n, t: 'Больше городов', fl: top.c.iso2, v: top.c.name, vs: `${top.n}\u00A0${plural(top.n, 'город', 'города', 'городов')}` });
  if (ctry.length) groups.push(['Страны', ctry]);
  // Время — по поездкам v230 (countryTrips: годы жизни не поездки). v232 (Роман, В1 А): «Первая поездка» — первая поездка вообще
  // (и по стране дома, кроме лет жизни там) — тот же год, что «с ГГГГ» (roadYears). «Последняя новая страна», «Лучший год»,
  // серия — по поездкам «в новую страну» (nw), как ▲ графика
  const time = [];
  const first = new Map(); for (const c of cs) { const y = firstTripY(c); if (y != null) first.set(c, y); }
  const nwm = new Map(); for (const c of cs) { const y = newTripY(c); if (y != null) nwm.set(c, y); }
  const fy = [...first];
  const pickYear = (arr, y) => { const a = arr.filter(e => e[1] === y).map(e => e[0]).sort(byName); return { c: a[0], more: a.length - 1 }; };
  const moreTxt = (n) => n ? ` · ещё\u00A0${n}\u00A0${plural(n, 'страна', 'страны', 'стран')}` : '';
  // v316 (Роман: «дата рождения не нужна»): возраста нет — ни «в 19 лет» у первой поездки, ни строк «К 30 годам»
  if (fy.length) { const y = Math.min(...fy.map(e => e[1])), { c, more } = pickYear(fy, y); time.push({ k: 'first', y, more, t: 'Первая поездка', fl: c.iso2, v: c.name, vs: `${y}${moreTxt(more)}` }); }
  if (nwm.size >= 2) { const y = Math.max(...nwm.values()), { c, more } = pickYear([...nwm], y); time.push({ k: 'last', y, more, t: 'Последняя новая страна', fl: c.iso2, v: c.name, vs: `${y}${moreTxt(more)}` }); }
  const byY = new Map(); for (const y of nwm.values()) byY.set(y, (byY.get(y) || 0) + 1);
  const ys = [...byY.keys()].sort((a, b) => a - b);
  let ry = null, rn = 1; for (const y of ys) if (byY.get(y) > rn) { rn = byY.get(y); ry = y; }   // как «Рекорд» в «Пути»: при равенстве — более ранний год
  if (ry) time.push({ k: 'best', y: ry, n: rn, t: 'Лучший год', v: String(ry), vs: `${rn}\u00A0${plural(rn, 'новая страна', 'новые страны', 'новых стран')}` });
  let best = 0, bs = 0, run = 0, rs = 0, prev = null;
  for (const y of ys) { run = prev === y - 1 ? run + 1 : 1; if (run === 1) rs = y; if (run > best) { best = run; bs = rs; } prev = y; }
  if (best >= 2) time.push({ k: 'streak', n: best, y: bs, y2: bs + best - 1, t: 'Серия лет подряд', s: 'каждый год\u00A0— новая страна', v: `${best}\u00A0${plural(best, 'год', 'года', 'лет')}`, vs: `${bs}–${bs + best - 1}` });
  if (time.length) groups.push(['Время', time]);
  return groups;
}
// ——— v166: «Рекорды» — «Табло» (выбор Романа; дизайн des163)
// Сверху 2–3 крупные цифры-«героя», ниже — группы по смыслу: «География», «Страны и люди», «Время». Всё из myRecords()
const NB = ' ';
const recPick = (groups) => { const m = new Map(); for (const [, rows] of groups) for (const r of rows) { if (r.k === 'ext') { const a = m.get(r.k) || []; a.push(r); m.set(r.k, a); } else m.set(r.k, r); } return m; };
const EXT_ORDER = ['Север', 'Юг', 'Запад', 'Восток'];
const EXT_ARROW = { 'Север': '↑', 'Юг': '↓', 'Запад': '←', 'Восток': '→' };
const recHead = () => h('div', { class: 'sub-head' }, backBtn(() => openProfPage(null)), h('h2', { class: 'tab-title' }, 'Рекорды'));
const recEmpty = () => [recHead(), h('div', { class: 'note prof-note' }, 'Добавьте страны и города, где вы были, — рекорды посчитаются сами.')];
// ——— v188 (выбор Романа, d188 вариант A «компактный»): «Рекорды» как аналитика — охват (кольцо + метры), новые страны по годам (столбики),
// части света (метры), крайние точки (мини-карта). Заменил «Табло» v166. v190: мини-карты нет — 4 плитки; вернулись записи «Табло», темп
// Цвета: одна семья акцента (--accent — главное, --accent-ink — второе, --accent-soft — подложка) + нейтраль тонов MAPT (паспорт)
const SVGNS = 'http://www.w3.org/2000/svg';
function sv(tag, props, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  if (props) for (const k in props) { const v = props[k]; if (v == null || v === false) continue; el.setAttribute(k, v); }
  for (const kid of kids.flat(Infinity)) { if (kid == null || kid === false) continue; el.append(kid instanceof Node ? kid : document.createTextNode(String(kid))); }
  return el;
}
const dvCard = (cls, title, aside, ...kids) => h('section', { class: 'list rx-card dv-card ' + cls },
  h('div', { class: 'dv-hd' }, h('h3', { class: 'dv-t' }, title), aside ? h('div', { class: 'dv-as' }, aside) : null), ...kids);
const nStr = (n, a, b, c) => `${n}${NB}${plural(n, a, b, c)}`;
// общие данные для обоих вариантов (из myRecords + pathData — одни источники с «Табло» и «Путём»)
function dvData() {
  const m = recPick(myRecords());
  // «из 251 — это N% мира» и кольцо «Мир» — store.world(); v323 (Роман: «Гренландия считаем страной»): cat — весь каталог (v347 — 251), w = n
  const W = store.world(), n = W.n, cat = W.of;   // n — то же, что store.countryCount (world() считает counted целиком)
  // v232: год первой поездки страны — countryTrips (firstTripY); новые страны по годам — поездки «в новую страну» (newTripY)
  const first = new Map(); for (const c of store.counted) { const y = firstTripY(c); if (y != null) first.set(c, y); }
  const byY = new Map(); for (const c of store.counted) { const y = newTripY(c); if (y != null) byY.set(y, (byY.get(y) || 0) + 1); }
  const noTrip = store.counted.filter(c => !first.has(c));
  const hc = store.homeCountryId();
  const ext = store.extremes.length && m.get('ext') ? store.extremes : [];
  return { m, n, cat, pct: W.pct, first, byY, noTrip, homeOnly: noTrip.length === 1 && noTrip[0].id === hc, ext };
}
// кольцо-метр: одна доля против целого (трек — нейтраль, дуга — акцент)
function dvRing(p, size, big, small) {
  const r = size / 2 - 6, c = 2 * Math.PI * r, s = size / 2;
  return h('div', { class: 'dv-ring' },
    sv('svg', { viewBox: `0 0 ${size} ${size}`, width: size, height: size },
      sv('circle', { cx: s, cy: s, r, class: 'trk' }),
      sv('circle', { cx: s, cy: s, r, class: 'arc', 'stroke-dasharray': `${Math.max(2, c * p / 100).toFixed(1)} ${c.toFixed(1)}`, transform: `rotate(-90 ${s} ${s})` })),
    h('div', { class: 'in' }, h('div', { class: 'n' }, big), h('div', { class: 'u' }, small)));
}
// строка-метр: подпись, полоса (своё целое), число
function dvMeter(name, v, of, val, hot) {
  const fill = h('i', { class: 'f' + (hot ? ' hot' : '') }); fill.style.width = `${Math.max(3, Math.min(100, v / of * 100)).toFixed(1)}%`;
  return h('div', { class: 'dv-m' }, h('span', { class: 'k' }, Array.isArray(name) ? [h('span', { class: 'lg' }, name[0]), h('span', { class: 'sm' }, name[1])] : name), h('span', { class: 'v' }, val), h('span', { class: 'tr' }, fill));
}
// части света: метр-список, только где были; лидер — акцентом, остальные — вторым тоном. Где не были — одной строкой
function dvConts() {
  const tot = store.continentTotals || {};
  const rows = Object.keys(CONTINENTS).filter(k => k !== 'antarctica' || store.continentCount(k)).map(k => ({ k, n: store.continentCount(k), of: tot[k] || 0 })).filter(r => r.of);
  const vis = rows.filter(r => r.n).sort((a, b) => b.n / b.of - a.n / a.of);
  if (!vis.length) return null;
  const rest = rows.filter(r => !r.n).map(r => CONTINENTS[r.k]);
  return { vis, rest };
}
// v190 (Роман: «„Новые страны по годам“ плохо — ездит, мигает и ничего не происходит»): столбики — только годы поездок (как шкала
// плеера «Пути»), равной ширины; график не перестраивается: касание столбика подсвечивает его и меняет подпись ПОД графиком
// (строка постоянной высоты — ничего не прыгает); наведения больше нет (на телефоне оно срабатывало при прокрутке и мигало)
function dvYears(d, W = 330, H = 120) {
  const ys = [...d.byY.keys()].sort((a, b) => a - b);
  if (!ys.length) return null;
  const bins = ys.map(y => ({ y, k: d.byY.get(y) }));
  const mx = Math.max(...bins.map(b => b.k)), bi = bins.findIndex(b => b.k === mx);
  const top = 18, base = H - 20, ph = base - top, gap = bins.length > 24 ? 2 : 4, bw = (W - gap * (bins.length - 1)) / bins.length;
  const g = [sv('line', { x1: 0, x2: W, y1: base + 0.5, y2: base + 0.5, class: 'ax' })];
  const rd = h('div', { class: 'dv-read' });
  let sel = bi;
  const say = (i) => {
    sel = i; const b = bins[i];
    bars.forEach((e, j) => e.classList.toggle('on', j === i && j !== bi));
    rd.replaceChildren(h('b', null, String(b.y)), `${NB}· ${nStr(b.k, 'новая страна', 'новые страны', 'новых стран')}${i === bi ? `${NB}— больше всего` : ''}`);
  };
  const bars = bins.map((b, i) => {
    const x = i * (bw + gap), hh = Math.max(4, b.k / mx * ph), r = Math.min(3, bw / 2);
    return sv('path', { d: `M${x} ${base}V${base - hh + r}Q${x} ${base - hh} ${x + r} ${base - hh}H${x + bw - r}Q${x + bw} ${base - hh} ${x + bw} ${base - hh + r}V${base}Z`, class: 'bar' + (i === bi ? ' hot' : '') });
  });
  g.push(bars);
  g.push(sv('text', { x: bi * (bw + gap) + bw / 2, y: base - ph - 5, class: 'val', 'text-anchor': 'middle' }, String(mx)));
  // серия лет подряд — скобка под осью (годы серии идут подряд и в ряду лет поездок)
  const st = d.m.get('streak');
  if (st) { const i0 = ys.indexOf(st.y), i1 = ys.indexOf(st.y2);
    if (i0 >= 0 && i1 > i0) g.push(sv('path', { d: `M${i0 * (bw + gap)} ${base + 4}V${base + 7}H${i1 * (bw + gap) + bw}V${base + 4}`, class: 'brk' })); }
  g.push(sv('text', { x: 0, y: H - 2, class: 'tk', 'text-anchor': 'start' }, String(ys[0])));
  if (ys.length > 1) g.push(sv('text', { x: W, y: H - 2, class: 'tk', 'text-anchor': 'end' }, String(ys[ys.length - 1])));
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'dv-svg' }, g);
  // касание: ближайший столбик по x (без отдельных невидимых прямоугольников); прокрутка пальцем — не касание
  let t0 = null;
  svg.addEventListener('pointerdown', (e) => { t0 = [e.clientX, e.clientY]; });
  svg.addEventListener('click', (e) => {
    if (t0 && Math.hypot(e.clientX - t0[0], e.clientY - t0[1]) > 8) return;
    const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / Math.max(1, r.width) * W;
    const i = Math.max(0, Math.min(bins.length - 1, Math.floor((x + gap / 2) / (bw + gap))));
    if (i !== sel) { haptic(); say(i); }
  });
  say(bi);
  return { rd, svg, streak: st || null };
}
// v190 (Роман: «крайние точки — лучше один блок, внутри 4 квадратные плитки»): север/юг/запад/восток — флаг, город, страна
const EXT_CAP = { 'Север': 'Север', 'Юг': 'Юг', 'Запад': 'Запад', 'Восток': 'Восток' };
const dvExtTiles = (d) => h('div', { class: 'dv-sq' }, EXT_ORDER.map(dir => d.ext.find(e => e.title === dir)).filter(Boolean).map(e =>
  h('div', { class: 'dv-sqt' },
    h('div', { class: 'c' }, h('span', { class: 'ar' }, EXT_ARROW[e.title]), EXT_CAP[e.title]),
    h('div', { class: 'fn2' }, flagEl(e.city.country.iso2, 'm'), h('div', { class: 'nm' }, e.city.name)),   // v193: компактно — флаг и город одной строкой
    h('div', { class: 's' }, e.city.country.name))));
// v190: записи прежнего «Табло» (v166–v187) — плитки 2 колонки внутри блока: заголовок, флаг + название, подстрочник
const flagName = (iso, name) => h('div', { class: 'fn' }, iso ? flagEl(iso, 'm') : null, h('span', { class: 'nm' }, name));
const dvTile = (cap, main, sub) => h('div', { class: 'dv-tl' }, h('div', { class: 'c' }, cap), main, sub ? h('div', { class: 's' }, sub) : null);
const dvTiles = (tiles) => h('div', { class: 'dv-tls' }, tiles);
// v190: аналитика темпа — из годов первых поездок: в среднем за год (с первой поездки по сей год), за последние 5 лет, лет с новыми странами
function dvPace(d) {
  const ys = [...d.byY.keys()]; if (ys.length < 2) return null;
  const y0 = Math.min(...ys), now = Math.max(nowYear(), ...ys), span = now - y0 + 1, tot = [...d.byY.values()].reduce((s, v) => s + v, 0);
  let last5 = 0; for (const [y, k] of d.byY) if (y > now - 5) last5 += k;
  const avg = tot / span;
  const cell = (n, u) => h('div', { class: 'dv-st' }, h('div', { class: 'n' }, n), h('div', { class: 'u' }, u));
  const dec = new Map(); for (const [y, k] of d.byY) { const D = Math.floor(y / 10) * 10; dec.set(D, (dec.get(D) || 0) + k); }
  const ds = [...dec].sort((a, b) => a[0] - b[0]), dm = Math.max(...ds.map(x => x[1])), di = ds.findIndex(x => x[1] === dm);
  return [
    dvCard('dv-pace', 'Темп', null,
      h('div', { class: 'dv-sts' },
        cell(fmtDec(avg, avg < 10 ? 1 : 0), `${avg < 10 && Math.round(avg * 10) % 10 ? 'страны' : plural(Math.round(avg), 'страна', 'страны', 'стран')} в${NB}год в${NB}среднем`),   // дробное — «1,2 страны»
        cell(String(last5), `${plural(last5, 'страна', 'страны', 'стран')} за${NB}последние 5${NB}лет`),
        cell(`${ys.length}`, `${plural(ys.length, 'год', 'года', 'лет')} с${NB}новыми странами из${NB}${span}`))),
    ds.length >= 2 ? dvCard('dv-dec', 'По десятилетиям', h('span', { class: 'dv-dim' }, `больше всего${NB}— ${ds[di][0]}-е`),
      h('div', { class: 'dv-ms' }, ds.map(([D, k], i) => dvMeter(`${D}-е`, k, dm, nStr(k, 'страна', 'страны', 'стран'), i === di)))) : null,
  ];
}
// Блоки: охват (кольцо + метры) → новые страны по годам → темп и десятилетия → страны и люди → время → части света → крайние точки
// d195r B: экран по смыслу — «Мир» (где я был на карте) → «Мои годы» (поездки, и новые, и повторные) → «Страны» → «Края света».
// v230: поездка — отдельный выезд (countryTrips: страна × год × месяц), не «страна в году». Повторные — вторым тоном
function tripData() {
  const list = allTrips(), first = new Map(), byY = new Map(), cnt = new Map(), last = new Map();
  for (const t of list) {
    if (!first.has(t.c)) first.set(t.c, t.y);
    cnt.set(t.c, (cnt.get(t.c) || 0) + 1); last.set(t.c, tripKeyOf(t));
    const e = byY.get(t.y) || { y: t.y, nw: [], rp: [] }; (t.nw ? e.nw : e.rp).push(t); byY.set(t.y, e);
  }
  const years = [...byY.values()].sort((a, b) => a.y - b.y);
  return { list, first, byY, years, trips: list.length, newN: list.filter(t => t.nw).length, cnt, last };
}
// v229 (Роман: «нигде нет цифры, сколько поездок в новые страны и в города новые и старые»): визиты в города.
// Визит — поездка города (city.trips, как чипы на странице города); год, когда город был домом, — не визит (как годы жизни у стран).
// Каждый город — один «новый» (первый визит; у города-дома первым считается жизнь в нём, если раньше поездок не было), остальные визиты — повторные.
// Город без дат — один новый. Города — все города стран «Был» без транзитных стран (как «[N] городов» в шапке)
function cityHomes(c, x) {
  const a = store.homesIn(c.id).filter(hm => Number.isFinite(hm.lat) && Number.isFinite(hm.lon) && hm.city.toLowerCase()===x.name.toLowerCase() && distanceKm(hm,x)<20);
  if (!a.length && store.isHome(x) && store.currentHome && store.currentHome.iso2===c.iso2) a.push(store.currentHome);
  return a;
}
function cityVisitData() {
  const hc = store.homeCountryId(), cur = store.currentHome, list = [];
  let n = 0, rp = 0;
  for (const c of store.counted) for (const x of c.cities) {
    const hs = cityHomes(c, x), vs = cityTrips(x).filter(t => !hs.some(hm => homeCovers(hm, t.y)));
    const st = hs.length ? Math.min(...hs.map(hm => hm.from ?? 1e4)) : null;
    let r;
    if (hs.length) { const pre = vs.filter(t => t.y < st).length; r = Math.max(0, pre - 1) + vs.filter(t => t.y > st).length; }
    else r = Math.max(0, vs.length - 1);
    n++; rp += r;
    const isCur = !!cur && hs.includes(cur);
    list.push({ c, x, v: vs.length, last: vs.length ? vs[vs.length - 1] : null, home: isCur || (c.id === hc && store.isHome(x)) });
  }
  return { cities: n, rp, visits: n + rp, list };
}
// «Москва → в Москву» (переезд): женский род на -а/-я — винительный, остальное как есть
const cityTo = (name) => { const n = (name || '').trim(); return /^[А-ЯЁ][а-яё]+[ая]$/.test(n) && !/ия$/.test(n) ? n.slice(0, -1) + (n.endsWith('я') ? 'ю' : 'у') : /ия$/.test(n) ? n.slice(0, -1) + 'ю' : n; };
// v229 (Роман: «на живом графике не отображаются страны, в которых я жил»): дома по годам для графика. Не поездки — в счёт не входят.
// Полоса — бывшие дома (жил в другом городе); у нынешнего — только значок в год переезда. Годы начала домов — тоже столбики оси (пустые)
function homeTimeline() {
  const hs = store.homesSorted.filter(x => x.from != null && x.from <= nowYear());
  return hs.map((x, i) => ({ x, from: x.from, now: homeIsNow(x), first: i === 0 }));
}
function homeAtYear(H, y) {
  const mv = H.find(e => e.from === y);
  const was = H.find(e => !e.now && homeCovers(e.x, y));
  const e = mv || was; if (!e) return null;
  const inC = cityIn(e.x.city) || e.x.city;
  const txt = mv && !mv.first ? `переезд в${NB}${cityTo(mv.x.city)}` : mv && mv.now ? `живу в${NB}${inC}` : `${'жил(а)'} в${NB}${inC}`;
  return { e, txt, move: !!mv };
}
// v227 (Роман: «график по странам нельзя двигать пальцем и смотреть другие года — выделен только один год»): график живой.
// Касание или ведение пальцем вбок по графику выбирает год: столбик ярче (остальные приглушены), тонкая метка-линия акцентом,
// подпись под графиком — «2019 · 2 новые страны · 4 поездки» и флаги новых стран года (до 6, дальше «+N»; касание — страна).
// По умолчанию — последний год с поездками (не рекордный); рекорд новых стран — тихий ▲ над своим столбиком.
// Жест: touch-action pan-y — вертикаль отдаёт прокрутке экрана (pointercancel), вбок (|dx| > |dy|) — ведение по годам;
// старт левее 24 px до графика не доходит (поля карточки) — со смахиванием «назад» от края не спорит. Клавиатура: ←/→, Home/End.
// v230: поездка — отдельный выезд (countryTrips), без лет жизни дома и транзита — как в «Пути»
function dvTrips(T, W = 330, H0 = 128) {
  // v229: годы начала домов — пустые столбики оси (дом не поездка, но год виден); полоса «дом» под осью
  const HL = homeTimeline(), have = new Set(T.years.map(b => b.y));
  const bins = [...T.years, ...uniq(HL.map(e => e.from)).filter(y => !have.has(y)).map(y => ({ y, nw: [], rp: [], home: true }))].sort((a, b) => a.y - b.y);
  if (!T.years.length) return null;
  const tot = (b) => b.nw.length + b.rp.length;
  const mx = Math.max(...bins.map(tot));
  // рекорд — больше всего НОВЫХ стран (при равенстве — более ранний год, как «Лучший год»); один новый — не рекорд
  const rn = Math.max(...bins.map(b => b.nw.length)), ri = rn >= 2 ? bins.findIndex(b => b.nw.length === rn) : -1;
  const cy = nowYear(); let di = bins.length - 1; while (di > 0 && (bins[di].y > cy || !tot(bins[di]))) di--;   // по умолчанию — текущий / последний год поездок
  const hasHome = HL.length > 0, H = H0 + (hasHome ? 12 : 0);
  const top = 26, base = H - (hasHome ? 32 : 20), ph = base - top, gap = bins.length > 24 ? 2 : 4, bw = (W - gap * (bins.length - 1)) / bins.length;
  const cx = (i) => i * (bw + gap) + bw / 2;
  const g = [sv('line', { x1: 0, x2: W, y1: base + 0.5, y2: base + 0.5, class: 'ax' })];
  const cur = sv('line', { class: 'cur', x1: 0, x2: 0, y1: 2, y2: base });   // метка выбранного года
  g.push(cur);
  const cols = bins.map((b, i) => {
    const x = i * (bw + gap), hn = b.nw.length / mx * ph, hr = b.rp.length / mx * ph;
    return sv('g', { class: 'col' + (tot(b) ? '' : ' none') },
      b.nw.length ? sv('path', { d: `M${x} ${base}V${base - Math.max(3, hn)}H${x + bw}V${base}Z`, class: 'bar nw' }) : null,
      b.rp.length ? sv('path', { d: `M${x} ${base - hn - (b.nw.length ? 1.5 : 0)}V${base - hn - Math.max(3, hr)}H${x + bw}V${base - hn - (b.nw.length ? 1.5 : 0)}Z`, class: 'bar rp' }) : null);
  });
  g.push(cols);
  // полоса «дом»: бывшие дома — от столбика года начала до последнего года, что дом покрывает; домик — в начале периода.
  // Нынешний дом — только домик в год переезда (весь остальной график — и так «из дома»)
  const hy = base + 6, house = (x) => sv('path', { class: 'hm-i', d: `M${x} ${hy + 3.5}L${x + 4} ${hy - 0.5}L${x + 8} ${hy + 3.5}V${hy + 8}H${x}Z` });
  for (const e of HL) {
    const i0 = bins.findIndex(b => b.y === e.from); if (i0 < 0) continue;
    let i1 = i0; if (!e.now) while (i1 + 1 < bins.length && homeCovers(e.x, bins[i1 + 1].y)) i1++;
    const x0 = i0 * (bw + gap), x1 = i1 * (bw + gap) + bw, ix = Math.max(0, Math.min(W - 8, x0 + bw / 2 - 4));
    if (!e.now && x1 - (ix + 11) > 2) g.push(sv('path', { class: 'hm', 'data-y0': e.from, 'data-y1': bins[i1].y, d: `M${ix + 11} ${hy + 2.5}H${x1}V${hy + 5.5}H${ix + 11}Z` }));
    g.push(house(ix));
  }
  if (ri >= 0) { const x = cx(ri); g.push(sv('path', { class: 'rec', d: `M${x - 4} 9H${x + 4}L${x} 3Z` })); }
  const mk = sv('text', { class: 'mk', 'text-anchor': 'middle' });
  g.push(mk);
  g.push(sv('text', { x: 0, y: H - 2, class: 'tk', 'text-anchor': 'start' }, String(bins[0].y)));
  if (bins.length > 1) g.push(sv('text', { x: W, y: H - 2, class: 'tk', 'text-anchor': 'end' }, String(bins[bins.length - 1].y)));
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, class: 'dv-svg dv-tr' }, g);
  const plot = h('div', { class: 'dv-plot', tabindex: '0' }, svg);
  const head = h('div', { class: 'dv-read' }), flags = h('div', { class: 'dv-yfl' });
  const rd = h('div', { class: 'dv-yr' }, head, flags);
  let sel = -1;
  const flagBtn = (c) => h('button', { type: 'button', class: 'yf', onclick: () => { haptic(); select(c.id); } }, flagEl(c.iso2, 'm'));
  const say = (i) => {
    sel = i; const b = bins[i], n = tot(b), k = b.nw.length, r = b.rp.length;
    cols.forEach((e, j) => e.classList.toggle('on', j === i));
    const x = cx(i), y = base - (n ? Math.max(3, n / mx * ph) : 0) - 5;
    cur.setAttribute('x1', x.toFixed(1)); cur.setAttribute('x2', x.toFixed(1)); cur.setAttribute('y2', String(y - (n ? 11 : 0)));
    mk.setAttribute('x', String(Math.max(6, Math.min(W - 6, x)))); mk.setAttribute('y', String(y)); mk.textContent = n ? String(n) : '';
    // v229 (Роман): «2025 · 14 поездок: 7 в новые страны, 7 снова» — год · всего · разбивка
    const kTxt = (q) => q === 1 ? `1${NB}в${NB}новую страну` : `${q}${NB}в${NB}новые страны`;
    const trTxt = !n ? 'без поездок' : `${nStr(n, 'поездка', 'поездки', 'поездок')}: ` + (k && r ? `${kTxt(k)}, ${r}${NB}снова` : k ? (n === 1 ? `в${NB}новую страну` : `все в${NB}новые страны`) : n === 1 ? 'снова' : 'все снова');
    const hm = homeAtYear(HL, b.y), hc = hm && store.byIso.get(hm.e.x.iso2), hcC = hc && store.country(hc.id);
    head.replaceChildren(...[h('b', null, String(b.y)), `${NB}· ${trTxt}`, hm ? h('span', { class: 'hm-t' }, ` · ${hm.txt}`) : null].filter(Boolean));
    // флаги: новые страны года; год без новых — страны, куда ездили снова (подпись «снова»); страна дома этого года — с пометкой «дом»
    // v230: столбики — поездки; флаги — страны этих поездок, каждая один раз
    const list = [...new Set((k ? b.nw : b.rp).map(t => t.c))].sort(byName);   // v228 (Роман): все флаги, без «+N» — переносом строки
    flags.replaceChildren(...[k || !r ? null : h('span', { class: 'ag' }, 'снова'), ...list.map(flagBtn),
      hcC ? h('span', { class: 'ag hm-ag' }, 'дом') : null, hcC ? flagBtn(hcC) : null].filter(Boolean));
  };
  const go = (i) => { i = Math.max(0, Math.min(bins.length - 1, i)); if (i !== sel) { haptic(); say(i); } };
  const at = (clientX) => { const r = svg.getBoundingClientRect(), x = (clientX - r.left) / Math.max(1, r.width) * W; return Math.floor((x + gap / 2) / (bw + gap)); };
  // касание — год под пальцем; ведение вбок — год за пальцем; вертикаль — прокрутка экрана (браузер присылает pointercancel)
  let p = null;
  plot.addEventListener('pointerdown', (e) => { if (e.button > 0) return; p = { id: e.pointerId, x: e.clientX, y: e.clientY, drag: false }; });
  plot.addEventListener('pointermove', (e) => {
    if (!p || e.pointerId !== p.id) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.drag) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dx) <= Math.abs(dy)) { p = null; return; }   // пошёл вверх-вниз — это прокрутка
      p.drag = true; plot.classList.add('drag'); try { plot.setPointerCapture(e.pointerId); } catch { }
    }
    e.preventDefault(); go(at(e.clientX));
  });
  const end = (e) => {
    if (!p || e.pointerId !== p.id) return;
    const q = p; p = null; plot.classList.remove('drag');
    if (e.type === 'pointerup' && !q.drag && Math.hypot(e.clientX - q.x, e.clientY - q.y) < 8) go(at(e.clientX));
  };
  plot.addEventListener('pointerup', end); plot.addEventListener('pointercancel', end);
  plot.addEventListener('click', (e) => e.stopPropagation());
  plot.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (d) { e.preventDefault(); go(sel + d); } else if (e.key === 'Home') { e.preventDefault(); go(0); } else if (e.key === 'End') { e.preventDefault(); go(bins.length - 1); }
  });
  say(di);
  const anyRp = bins.some(b => b.rp.length);
  const key = h('div', { class: 'dv-foot dv-legend' }, h('span', { class: 'dv-key' }, h('span', { class: 'dv-sw nw' }), 'новая страна'),
    anyRp ? h('span', { class: 'dv-key' }, h('span', { class: 'dv-sw rp' }), 'снова') : null,
    ri >= 0 ? h('span', { class: 'dv-key' }, h('span', { class: 'dv-tri' }), `рекорд${NB}— ${bins[ri].y}`) : null,
    hasHome ? h('span', { class: 'dv-key dv-key-hm' }, sv('svg', { viewBox: '0 0 18 10', width: 18, height: 10, class: 'dv-hmk' },
      sv('path', { class: 'hm-i', d: 'M0 4L4 0L8 4V9H0Z' }), sv('path', { class: 'hm', d: 'M10 3H18V6H10Z' })), 'дом') : null);
  return { svg: plot, rd, key };
}
function recordsDv() {
  const d = dvData(), m = d.m, T = tripData(), out = [recHead()];
  const cap = (t, aside) => h('div', { class: 'dv-sub' }, h('span', null, t), aside ? h('span', { class: 'dv-dim' }, aside) : null);
  // 1. Мир: доля мира + охват + части света — одна карточка про карту
  const meters = [];
  const pop = m.get('pop'); if (pop) meters.push(dvMeter(['Население мира', 'Население'], pop.n, 100, `${pop.n}%`));   // v319 (Роман: «Проценты везде одинаково: «29%»»): число и % слитно, без пробела
  const cp = m.get('caps'); if (cp) meters.push(dvMeter('Столицы', cp.n, cp.of, `${cp.n} из${NB}${cp.of}`));
  const tz = m.get('tz'); if (tz) meters.push(dvMeter(['Часовые пояса', 'Пояса'], tz.n, 24, `≈${NB}${tz.n} из${NB}24`));
  const hm = m.get('hemi'); if (hm) meters.push(dvMeter('Полушария', hm.n, 4, `${hm.n} из${NB}4`));
  const C = dvConts();
  const V = cityVisitData();
  // v231 (Роман: вариант 2 «Ответ сразу» прототипа hdr230, без первой и последней поездки — они ниже, в «Моих годах»): вместо строки
  // из четырёх равных чисел v229 — ответ «сколько я видел?»: крупно «35 стран», ниже «из 251 — это 14% мира» (v323, число — длина каталога; в v320–v322 было «из 197») и полоса доли мира;
  // под ней три числа ровной строкой — города · поездки (v230: countryTrips, как «Мои годы» и график) · части света; ниже тихо «N лет в пути».
  // Движение: число считает до своего значения (0,65 с), полоса растёт (0,8 с); «Уменьшить движение» — сразу
  if (T.years.length || d.n) {
    const sc = (n, u) => h('div', { class: 'dv-hd-c' }, h('div', { class: 'n' }, n), h('div', { class: 'u' }, u));
    const pN = C ? C.vis.length : 0, pOf = C ? C.vis.length + C.rest.length : 0;
    let line = null;
    const R = roadYears(T.list);   // v232: «лет в пути» — одно определение с «Путём» и Настройками
    if (R) line = h('div', { class: 'dv-sum-line' }, roadText(R));
    const big = h('span', { class: 'n', 'data-n': d.n }, String(d.n));
    const fill = h('i'); fill.style.width = `${Math.max(1.5, Math.min(100, d.pct)).toFixed(1)}%`;
    // v232 (S-005): у шапки свой класс dv-top — .dv-hd занят заголовками карточек (display:flex сжимал полосу доли мира до 0)
    // v323 (Роман: «Гренландия считаем страной»): одна формулировка «из 251 — это N% мира» (число — длина каталога) — крупное число и числитель совпадают
    // всегда (вариант v320 «35 из 197» под «36 стран» убран)
    out.push(h('section', { class: 'dv-sum dv-top' },
      h('div', { class: 'dv-hd-big' }, big, h('span', { class: 'u' }, plural(d.n, 'страна', 'страны', 'стран'))),
      h('div', { class: 'dv-hd-sub' }, `из${NB}${d.cat} — это `, h('b', null, `${d.pct}% мира`)),
      h('div', { class: 'dv-hd-bar' }, fill),
      h('div', { class: 'dv-hd-row' },
        sc(String(store.cityCount), plural(store.cityCount, 'город', 'города', 'городов')),
        sc(String(T.trips), plural(T.trips, 'поездка', 'поездки', 'поездок')),
        sc(`${pN} из${NB}${pOf}`, `${plural(pN, 'часть', 'части', 'частей')} света`)), line));
    if (!aReduce() && d.n > 1) { const t0 = performance.now() + 60, ease = (k) => 1 - Math.pow(1 - k, 3);
      big.textContent = '0';
      const step = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / 650)); big.textContent = String(Math.round(ease(k) * d.n)); if (k < 1 && big.isConnected !== false) requestAnimationFrame(step); };
      requestAnimationFrame(step); }
  }
  out.push(dvCard('dv-cover dv-world', 'Мир', null,
    h('div', { class: 'dv-cov' }, h('div', { class: 'dv-rw' }, dvRing(d.pct, 112, `${d.pct}%`, 'мира'), h('div', { class: 'dv-cap' }, `${d.n} из${NB}${d.cat} стран`)),   // v323: «N из 251 стран» (из всего каталога)
      meters.length ? h('div', { class: 'dv-ms' }, meters) : null),
    C ? [cap('Части света', `${C.vis.length} из${NB}${C.vis.length + C.rest.length}`),
      h('div', { class: 'dv-ms' }, C.vis.map((r, i) => dvMeter(CONTINENTS[r.k], r.n, r.of, `${r.n} из${NB}${r.of}`, i === 0)))] : null));
  // 2. Мои годы: поездки (с повторными), график, первая и последняя поездка (v316: возраста нет)
  if (T.years.length) {
    const y0 = T.years[0].y, newN = T.newN;
    const Y = dvTrips(T);
    const f = m.get('first');
    // v230: последняя поездка — самая поздняя в последнем году (по месяцу, без месяца — раньше), «ещё N» — другие поездки года
    const lastY = T.years[T.years.length - 1], lastC = [...lastY.nw, ...lastY.rp].sort((a, b) => (b.m || 0) - (a.m || 0) || byName(a.c, b.c)), lc = lastC[0]?.c;
    const tl = [];
    if (f) tl.push(dvTile('Первая поездка', flagName(f.fl, f.v), String(f.y)));   // v316 (Роман: «дата рождения не нужна»): без возраста
    if (lc && T.years.length > 1) tl.push(dvTile('Последняя поездка', flagName(lc.iso2, lc.name), [String(lastY.y), lastC.length > 1 ? `ещё${NB}${lastC.length - 1}` : ''].filter(Boolean).join(', ')));
    // v229: «Поездки» и «Города» — всего и разбивка «новые / снова» (цвета — как у столбиков графика ниже). Ячейки «поездки» и
    // «лет в дороге» ушли в «Итоги» наверху (без дублей); поездка — отдельный выезд (v230), как столбики; визит — поездка города
    const bk = (k, v, a, b, s) => { const fa = h('i', { class: 'nw' }), fb = h('i', { class: 'rp' }), t = a + b || 1;
      fa.style.width = `${(a / t * 100).toFixed(1)}%`; fb.style.width = `${(b / t * 100).toFixed(1)}%`;
      return h('div', { class: 'dv-bkr' }, h('span', { class: 'k' }, k), h('span', { class: 'v' }, v), h('span', { class: 'tr' }, a ? fa : null, b ? fb : null), h('span', { class: 's' }, s)); };
    const rpT = T.trips - newN;
    out.push(dvCard('dv-years dv-my', 'Мои годы', h('span', { class: 'dv-dim' }, `с${NB}${y0}`),
      h('div', { class: 'dv-bk' },
        bk('Поездки', `всего${NB}${T.trips}`, newN, rpT, `${newN}${NB}${newN === 1 ? 'в новую страну' : 'в новые страны'} · ${rpT}${NB}снова`),
        bk('Города', `${V.visits}${NB}${plural(V.visits, 'визит', 'визита', 'визитов')}`, V.cities, V.rp, `${V.cities}${NB}${plural(V.cities, 'новый', 'новых', 'новых')} · ${V.rp}${NB}${plural(V.rp, 'повторный', 'повторных', 'повторных')}`)),
      Y ? [cap('Страны по годам'), Y.svg, Y.rd, Y.key] : null,
      tl.length ? h('div', { class: 'dv-gap' }, dvTiles(tl)) : null));
  }
  // 3. Страны: чаще всего (повторные поездки), больше городов (кроме страны дома), большая / маленькая / населённая
  const hc = store.homeCountryId();
  const ct = [];
  // v229: «Чаще всего» (страна — больше всего поездок), «Любимый город» (больше всего визитов, без города нынешнего дома),
  // «Самый активный год» (больше всего поездок). Меньше 2 — плитки нет. При равенстве — более свежее (последняя поездка позже),
  // дальше — по алфавиту. (▲ рекорд графика — про новые страны, там при равенстве — более ранний год, как раньше)
  const fav = [...T.cnt].filter(([c, k]) => k >= 2 && c.id !== hc).sort((a, b) => b[1] - a[1] || T.last.get(b[0]) - T.last.get(a[0]) || byName(a[0], b[0]))[0];
  if (fav) ct.push(dvTile('Чаще всего', flagName(fav[0].iso2, fav[0].name), `${fav[1]}${NB}${plural(fav[1], 'поездка', 'поездки', 'поездок')}`));
  const tk = (t) => t ? t.y * 13 + (t.m || 0) : 0;
  const fc = V.list.filter(e => !e.home && e.v >= 2).sort((a, b) => b.v - a.v || tk(b.last) - tk(a.last) || a.x.name.localeCompare(b.x.name, 'ru'))[0];
  if (fc) ct.push(dvTile('Любимый город', flagName(fc.c.iso2, fc.x.name), `${fc.v}${NB}${plural(fc.v, 'раз', 'раза', 'раз')}`));
  const ay = T.years.reduce((a, b) => (b.nw.length + b.rp.length >= a.nw.length + a.rp.length ? b : a), T.years[0]), an = ay ? ay.nw.length + ay.rp.length : 0;
  if (an >= 2) ct.push(dvTile('Самый активный год', h('div', { class: 'big' }, String(ay.y)), nStr(an, 'поездка', 'поездки', 'поездок')));
  const top = store.counted.filter(c => c.id !== hc).map(c => ({ c, n: c.cities.filter(x => !isTransit(x)).length })).sort((a, b) => b.n - a.n || byName(a.c, b.c))[0];
  if (top && top.n >= 2) ct.push(dvTile('Больше городов', flagName(top.c.iso2, top.c.name), nStr(top.n, 'город', 'города', 'городов')));
  for (const k of ['big', 'small', 'popc']) { const r = m.get(k); if (r) ct.push(dvTile(r.t, flagName(r.fl, r.v), r.vs)); }
  // v196 (Роман): плитки — сетка 2 в ряд одного размера, без растянутой последней; нечётно — пара «Меньше всего людей»
  if (ct.length % 2) { const r = m.get('popl'); if (r) ct.push(dvTile(r.t, flagName(r.fl, r.v), r.vs)); }
  if (ct.length) out.push(dvCard('dv-ctry', 'Страны', null, dvTiles(ct)));
  // 4. Края света
  if (d.ext.length) out.push(dvCard('dv-extc', 'Края света', h('span', { class: 'dv-dim' }, 'самые далёкие города'), dvExtTiles(d)));
  return out;
}
// Land only in km². CIA World Factbook via github.com/factbook/factbook.json, metropolitan FR only. Unresolved territories stay unknown.
const landKm={"AD":468,"AT":82445,"BE":30278,"AL":27398,"BG":108489,"BY":202900,"HR":55974,"BA":51187,"EE":42388,"DK":42434,"CY":9241,"CZ":77247,"FR":549970,"DE":348672,"FI":303815,"GR":130647,"IS":100250,"IE":68883,"HU":89608,"IT":294140,"LU":2586,"LI":160,"LV":62249,"LT":62680,"MT":316,"MC":2,"ME":13452,"MD":32891,"MK":25433,"NO":304282,"PL":304255,"NL":33893,"PT":91470,"SM":61,"RO":229891,"RS":77474,"ES":498980,"SE":410335,"SK":48105,"SI":20151,"GB":241930,"CH":39997,"VA":0.44,"UA":579330,"GI":6.5,"FO":1393,"XK":10887,"IM":572,"JE":116,"CN":9326410,"GG":78,"JP":364485,"TH":510890,"ID":1811569,"KR":96920,"VN":310070,"LA":230800,"SG":709.2,"KH":176515,"MY":328657,"TW":32260,"BN":5265,"HK":1073,"PH":298170,"KP":120408,"MN":1553556,"MO":28.2,"MM":653508,"IN":2973193,"LK":64630,"TL":14874,"BD":130170,"BT":38394,"NP":143351,"PK":770875,"MV":298,"AF":652230,"RU":16377742,"UZ":425400,"KZ":2699700,"TJ":141510,"KG":191801,"SA":2149690,"TM":469930,"AE":83600,"IL":21497,"TR":769632,"QA":11586,"BH":760,"IR":1531595,"IQ":437367,"JO":88802,"SY":185887,"LB":10230,"OM":309500,"YE":527968,"KW":17818,"CA":9093507,"MX":1943945,"GL":2166086,"US":9147593,"BM":54,"AR":2736690,"CL":743812,"BR":8358140,"UY":175015,"CO":1038700,"PY":397302,"PE":1279996,"GY":196849,"EC":276841,"VE":882050,"BO":1083301,"SR":156000,"NZ":264537,"FJ":18274,"AU":7682300,"GU":544,"WS":2821,"TO":717,"VU":12189,"TV":26,"NC":18275,"PF":3827,"NR":21,"PW":459,"KI":811,"FM":702,"SB":27986,"MH":181,"EG":995450,"MA":716300,"LY":1759540,"TN":155360,"SD":1731671,"DZ":2381740,"KE":569140,"ET":1096570,"ZA":1214470,"MU":2030,"TZ":885800,"SC":455,"BW":566730,"NA":823290,"GH":227533,"NG":910768,"SN":192530,"CI":318003,"UG":197100,"ZW":386847,"ZM":743398,"RW":24668,"MG":581540,"AO":1246700,"MZ":786380,"SO":627337,"LS":30355,"ER":101000,"SZ":17204,"DJ":23180,"GA":257667,"MW":94080,"GM":10120,"CG":341500,"CD":2267048,"CF":622984,"CM":472710,"TD":1259200,"MR":1030700,"NE":1266700,"ML":1220190,"GN":245717,"BF":273800,"TG":54385,"BJ":110622,"SL":71620,"BI":25680,"LR":96320,"GW":28120,"CV":4033,"KM":2235,"EH":266000,"GQ":28051,"ST":964,"BB":430,"DO":48320,"JM":10831,"HT":27560,"CU":109820,"CR":51060,"GT":107159,"PR":8959,"BS":10010,"HN":111890,"PA":74340,"SV":20721,"GD":344,"TT":5128,"BZ":22806,"AG":443,"DM":751,"LC":606,"AW":180,"AM":28203,"AZ":82629,"GE":69700,"AI":91,"BL":25,"CW":444,"KN":261,"KY":264,"MF":50,"MS":102,"NI":119990,"SX":34,"TC":948,"VC":389,"VG":151,"VI":346,"AS":224,"CK":236,"MP":464,"NF":36,"NU":260,"PN":47,"TK":12,"WF":142,"AQ":14200000,"BV":49,"HM":412,"FK":12173,"GS":3903,"PM":242};
// Profile navigation is independent of the globe and never changes trip data.
let recordStack=[];
function recordsContent(){
  const scroll=$('#profile'), page=recordStack.at(-1);
  function go(title,make){
    recordStack.push({title,make,y:scroll.scrollTop});renderProfile();scroll.scrollTop=0;
    $('#profile .prof')?.classList.add('enter');
  }
  function back(){
    if(!recordStack.length)return openProfPage(null);
    const y=recordStack.pop().y;renderProfile();scroll.scrollTop=y;
    swapIn($('#profile .prof'),-1,{dist:24,dur:260});
  }
  const head=h('div',{class:'sub-head'},backBtn(back),h('h2',{class:'tab-title'},page?.title||'Рекорды'));
  const el=(cls,...kids)=>h('div',{class:'rl-'+cls},kids);
  const list=(...kids)=>el('list',kids),grid=(...kids)=>el('grid',kids);
  const note=s=>el('note',s),group=t=>h('h3',{class:'rl-h'},t);
  const tile=(k,v,sub,onclick,more)=>h(onclick?'button':'div',{class:'rl-tile',onclick},
    h('span',null,k),h('strong',null,v),sub!=null?h('small',null,sub):null,more);
  const row=(t,v,onclick,iso,sub)=>h(onclick?'button':'div',{class:'rl-row',onclick},
    iso?flagEl(iso):null,h('span',null,t,sub?h('small',null,sub):null),h('b',null,v),onclick?'›':null);
  const cs=store.counted,trips=allTrips(),towns=cs.flatMap(c=>store.geographyCities(c).map(x=>({x,c})));
  const date=t=>t.m?MON_FULL[t.m-1]+' '+t.y:String(t.y);
  const tripRow=t=>row(t.c.name,date(t),null,t.c.iso2,t.xs.map(x=>x.name).join(', '));
  const tripList=ts=>ts.length?list(ts.map(tripRow)):note('Укажите год посещения в карточке города.');
  const caps=cs.filter(c=>store.isUN(c)&&capitalPoint(c)&&capitalCity({...c,cities:store.geographyCities(c)},capitalPoint(c)));
  const halves=new Set(towns.flatMap(({x})=>[x.lat>=0?0:1,x.lon>=0?3:2]));
  const counts=[cs.length,towns.length,caps.length,journeyCount(trips),store.continentsVisited,halves.size];
  const nouns=['страна страны стран','город города городов','столица столицы столиц','поездка поездки поездок','часть_света части_света частей_света','полушарие полушария полушарий'];
  const names=['Страны','Города','Столицы','Поездки','Части света','Полушария'];
  const qty=(i,n)=>n+' '+plural(n,...nouns[i].split(' ')).replaceAll('_',' ');
  const levels=counts.map((n,i)=>{
    const max=[store.catalog.length,Infinity,store.capitalsTotal,Infinity,7,4][i];
    if(i>3)return Array.from({length:max},(_,j)=>j+1);
    const a=[1,5,10,25,50],step=i===0||i===2?25:50;
    while(a.at(-1)<Math.min(max,n+step))a.push(a.at(-1)+step);
    return [...new Set(a.map(v=>Math.min(v,max)))];
  });
  const next=levels.map((a,i)=>a.find(v=>v>counts[i]));
  const goals=names.map((_,i)=>i).filter(i=>next[i]).sort((a,b)=>counts[b]/next[b]-counts[a]/next[a]);
  const progress=(n,total)=>h('progress',{max:total||1,value:n});
  const goal=i=>tile(names[i],next[i]?counts[i]+' из '+next[i]:counts[i],next[i]?'Ещё '+qty(i,next[i]-counts[i]):'Все рубежи пройдены',
    ()=>go(names[i],()=>milestones(i)),progress(counts[i],next[i]||counts[i]));
  function milestones(i){
    const dates=new Map(),seen=new Set();
    for(const t of trips){
      const add=[ [t.c.id],t.xs,caps.includes(t.c)&&t.xs.includes(capitalCity(t.c,capitalPoint(t.c)))?[t.c.id]:[],[t.journey||t],[t.c.continent],t.xs.flatMap(x=>[x.lat>=0?0:1,x.lon>=0?3:2]) ][i];
      for(const key of add){seen.add(key);if(!dates.has(seen.size))dates.set(seen.size,t)}
    }
    const confirmed=seen.size===counts[i];
    const last=levels[i].filter(n=>n<=counts[i]).at(-1),t=confirmed&&dates.get(last);
    return [tile(names[i],qty(i,counts[i]),next[i]?'Ещё '+qty(i,next[i]-counts[i]):'Все рубежи пройдены'),
      t?list(tripRow(t)):null,group('Рубежи'),list(levels[i].map(n=>{
        const visit=confirmed&&dates.get(n);
        return row((n<=counts[i]?'✓  ':'')+qty(i,n),visit?date(visit):n<=counts[i]?'Пройден':'Ещё '+(n-counts[i]),visit?()=>go('Рубеж',()=>[tile(names[i],qty(i,n)),list(tripRow(visit))]):null);
      }))];
  }
  const byY=new Map(),first=new Set(),freq=[new Map(),new Map()],gaps=[];
  function tally(m,key,name,c,t){
    if(!m.has(key))m.set(key,{name,c,ts:[]});m.get(key).ts.push(t);
  }
  for(const t of trips){
    if(!byY.has(t.y))byY.set(t.y,{y:t.y,ts:[],countries:new Set(),v:[0,0,0,0]});
    const b=byY.get(t.y);b.ts.push(t);b.v[0]=journeyCount(b.ts);if(t.nw)b.v[1]++;
    b.countries.add(t.c);b.v[2]=b.countries.size;
    const prev=freq[0].get(t.c)?.ts.at(-1);
    if(prev?.m&&t.m)gaps.push({t,prev,n:12*(t.y-prev.y)+t.m-prev.m});
    tally(freq[0],t.c,t.c.name,t.c,t);
    for(const x of t.xs){
      if(!first.has(x)){first.add(x);b.v[3]++}
      tally(freq[1],x,x.name,t.c,t);
    }
  }
  const years=[...byY.values()],peak=i=>years.reduce((a,b)=>!a||b.v[i]>a.v[i]?b:a,null);
  const rank=freq.map(m=>[...m.values()].sort((a,b)=>b.ts.length-a.ts.length));
  const metrics=['Поездки','Новые страны','Страны за год','Новые города'];
  function metric(i){
    const best=peak(i),title=metrics[i];
    const points=years.map(a=>h('i',{style:'height:'+Math.max(4,100*a.v[i]/Math.max(1,best.v[i]))+'%'}));
    return tile(title,best?best.v[i]:'—',best?.v[i]?best.y+' год':'Нет данных',best?()=>go(title,()=>[
      list([...years].reverse().map(a=>row(String(a.y),a.v[i],()=>go(String(a.y),()=>[tripList(a.ts.filter(t=>i!==1||t.nw))]))))]):null,el('chart',points));
  }
  function personal(){
    if(!years.length)return [note('Добавьте год к поездке, чтобы увидеть личные рекорды.')];
    const leaders=rank.map((arr,i)=>tile(i?'Любимый город':'Любимая страна',arr[0]?.name||'—',arr.length?qty(3,arr[0].ts.length):'Нет данных',arr.length?()=>go(i?'Города':'Страны',()=>[list(arr.map(r=>row(r.name,r.ts.length,()=>go(r.name,()=>[tripList(r.ts)]),r.c.iso2))) ]):null));
    const streaks=[0,1].map(i=>{
      const title=i?'Годы с новыми странами':'Годы с поездками',runs=[];
      for(const a of years.filter(b=>b.v[i])){if(runs.at(-1)?.at(-1)?.y!==a.y-1)runs.push([]);runs.at(-1).push(a)}
      runs.sort((a,b)=>b.length-a.length);
      return row(title,runs[0]?.length||0,runs.length?()=>go(title,()=>runs.map(r=>list(row(r.length===1?r[0].y:r[0].y+' – '+r.at(-1).y,r.length,()=>go(title,()=>[tripList(r.flatMap(z=>z.ts.filter(t=>!i||t.nw)))]))))):null);
    });
    gaps.sort((a,b)=>b.n-a.n);
    const gap='Самый долгий перерыв';
    return [group('Чаще всего'),grid(leaders),group('Максимум за год'),grid(metrics.map((_,i)=>metric(i))),group('Серии и история'),
      list(streaks,row(gap,gaps.length?gaps[0].n+' мес.':'—',gaps.length?()=>go(gap,()=>[note('Между визитами в одну страну с известными месяцами'),list(gaps.map(g=>row(g.t.c.name,g.n+' мес.',null,g.t.c.iso2,date(g.prev)+' — '+date(g.t))))]):null),
      row('Первая поездка',trips[0].y,()=>go('Первая поездка',()=>[tripList(trips.filter(t=>t.y===trips[0].y&&t.m===trips[0].m))])))];
  }
  const home=store.data.home;
  const geom=['Север','Юг','Запад','Восток','Ближе к экватору','Дальше от дома'];
  const score=(x,i)=>[x.lat,-x.lat,-x.lon,x.lon,-Math.abs(x.lat)*Math.PI*6371/180,home?distanceKm(x,home):0][i];
  const places=store.awayCities,sorted=i=>i===5&&!home?[]:[...places].sort((a,b)=>score(b,i)-score(a,i));
  const unit=(x,i)=>i>=4?fmtNum(Math.round(Math.abs(score(x,i))))+' км':Math.abs(score(x,i)).toFixed(2).replace('.',',')+'° '+(i<2?(x.lat>=0?'с.':'ю.'):(x.lon>=0?'в.':'з.'));
  const geoDetail=i=>go(geom[i],()=>[list(sorted(i).map(x=>row(x.name,unit(x,i),null,x.country.iso2,x.country.name)))]);
  const far=sorted(5)[0];
  function hero(){
    if(!far)return note(home?'Добавьте город вне дома, чтобы узнать расстояние.':'Укажите дом в профиле, чтобы увидеть самую далёкую точку.');
    const cv=h('canvas',{width:480,height:280,'aria-hidden':'true'});
    drawRecordGlobe(cv,store,globe.hi||globe.lo,far,yrAcc());
    return h('button',{class:'rl-hero',onclick:()=>geoDetail(5)},cv,h('span',null,'Дальше всего от дома'),h('strong',null,far.name),h('small',null,unit(far,5)+' от дома'));
  }
  function geography(){
    return [hero(),grid(geom.map((s,i)=>{const x=sorted(i)[0];return tile(s,x?.name||'—',x?unit(x,i):'Нет данных',x?()=>geoDetail(i):null)}))];
  }
  function world(){
    const p=v=>(100*v).toFixed(1).replace('.',',')+'%',total=store.catalog.length;
    const pop=a=>a.reduce((n,c)=>n+(+popul[c.iso2]||0),0);
    const have=cs.every(c=>landKm[c.iso2]!=null);
    const land=have?cs.reduce((n,c)=>n+landKm[c.iso2],0)/148940000:0;
    const countries=a=>list(a.map(c=>row(c.name,'',null,c.iso2)));
    return [grid(tile('Страны',cs.length+' из '+total,p(cs.length/total)+' · осталось '+(total-cs.length),()=>go('Страны',()=>[countries(cs)])),
      tile('Суша',have?p(land):'—',have?'Осталось '+p(1-land):'Неполные данные',()=>go('Суша',()=>[note('Площадь суши без внутренних вод. Прочерк означает отсутствие данных.'),list(cs.map(c=>row(c.name,landKm[c.iso2]!=null?fmtNum(landKm[c.iso2])+' км²':'—',null,c.iso2)))]))),
      group('Охват'),el('trio',tile('Столицы',caps.length,null,()=>go('Столицы',()=>[countries(caps)])),tile('Полушария',halves.size+' из 4',null,()=>go('Полушария',()=>[list(HEMI.map((s,i)=>row(s,halves.has(i)?'✓':'—')))])),tile('Население',pop(store.catalog)?p(pop(cs)/pop(store.catalog)):'—')),
      group('Части света · '+counts[4]+' из 7'),list(Object.entries(CONTINENTS).map(([k,s])=>{
        const a=cs.filter(c=>c.continent===k),max=store.catalog.filter(c=>c.continent===k).length;
        return row(s,[progress(a.length,max),a.length+' из '+max],a.length?()=>go(s,()=>[countries(a)]):null)
      }))];
  }
  function contrasts(){
    return ['Площадь','Население','Плотность населения'].flatMap((s,i)=>{
      const val=c=>[+areas[c.iso2],+popul[c.iso2],popul[c.iso2]/areas[c.iso2]][i];
      const fmt=c=>val(c).toLocaleString('ru-RU',{maximumFractionDigits:i===2?2:1})+[' км²',' чел.',' чел./км²'][i];
      const a=cs.filter(c=>Number.isFinite(val(c))&&val(c)>0).sort((x,y)=>val(y)-val(x));
      return [group(s),grid((a.length<2?a:[a[0],a.at(-1)]).map((c,j)=>tile(a.length<2?'Значение':j?'Минимум':'Максимум',c.name,fmt(c),()=>go(s,()=>[list((j?[...a].reverse():a).map(x=>row(x.name,fmt(x),null,x.iso2)))]))))];
    });
  }
  const sections=['Личные рекорды','Достижения','Мой мир','География','Контрасты стран'];
  const render=[personal,()=>[grid(names.map((_,i)=>goal(i)))],world,geography,contrasts];
  const overview=()=>[hero(),grid(metric(0),goals.length?goal(goals[0]):metric(1)),group('Все разделы'),list(sections.map((s,i)=>row(s,'',()=>go(s,render[i]))))];
  return [head,el('body',page?page.make():overview())];
}
// ——— v193 (Роман: «Путь — по новым странам; полный список поездок — отдельный экран в Настройках»): «Все поездки».
// Год (сверху последние) → страны, где был в этом году, новые и повторные (флаг, название) → мелко города этого года и переезд
// с месяцем, если указан. Год страны — годы поездок (страна и города) и год переезда; города без года — к первому году страны.
// Транзит — строка с подписью «транзит», но не поездка (v230: в счёт не входит). Страны без года — в конце, «Без года»
function tripsByYear() {
  // v230: строка — одна поездка (countryTrips): «Армения · Ереван (март)» и ниже «Армения · Гюмри (июнь)». Строки без поездки
  // (trip: false, в счёт не входят): транзит и переезд в год без поездки в эту страну. Год жизни в стране без поездки — строки нет
  const by = new Map(), at = (y) => { if (!by.has(y)) by.set(y, []); return by.get(y); };
  const lbl = (x, m) => m ? `${x.name} (${MON_FULL[m - 1]})` : x.name;
  for (const c of store.counted) {
    const ts = countryTrips(c), f = pathFirst(c);
    const rows = ts.map(t => ({ c, cities: t.xs.map(x => lbl(x, t.m)), moves: [], journey:t.journey, trip: true, nw: t.nw, y: t.y, m: t.m }));
    // города без даты — к первой поездке страны
    const und = c.cities.filter(x => !cityTrips(x).length).map(x => x.name);
    if (und.length && (f||rows.length)) at(null).push({c,cities:und,moves:[],trip:false,nw:false,y:null,m:null});
    for (const r of rows) at(r.y).push(r);
    for (const x of store.homesIn(c.id)) if (x.from) {
      const r = rows.find(r => r.y === x.from) || at(x.from).find(r => r.c === c && !r.trip);
      if (r) r.moves.push(x); else at(x.from).push({ c, cities: [], moves: [x], trip: false, nw: false, y: x.from, m: null });
    }
    if (!f && !rows.length) at(null).push({ c, cities: c.cities.map(x => x.name), moves: [], trip: false, nw: false, y: null, m: null });
  }
  // транзит — строка на год (как раньше), не поездка
  for (const c of store.transitCountries) {
    const xs = c.cities, ys = uniq([...(c.years || []), ...xs.flatMap(x => cityTrips(x).map(t => t.y))]);
    if (!ys.length) { at(null).push({ c, cities: xs.map(x => x.name), moves: [], trip: false, nw: false, y: null, m: null }); continue; }
    for (const y of ys) at(y).push({ c, cities: xs.filter(x => cityTrips(x).some(t => t.y === y) || !cityTrips(x).length && y === ys[0]).map(x => x.name), moves: [], trip: false, nw: false, y, m: null });
  }
  const ord = (p, q) => byName(p.c, q.c) || (p.m || 0) - (q.m || 0) || p.trip - q.trip;
  return [...by].sort((a, b) => (b[0] ?? -1) - (a[0] ?? -1)).map(([y, items]) => ({ y, items: items.sort(ord), n: journeyCount(items.filter(e=>e.trip)), nf: items.filter(e => e.nw).length }));
}
// v230: итог года в списках поездок — «3 поездки · 1 впервые»; год без поездок — «переезд» / «транзит»
function tripYearSum(g) {
  const n = g.n, nf = g.nf;
  if (!n) return g.items.some(e => e.moves.length) ? 'переезд' : g.items.some(e => isTransit(e.c)) ? 'транзит' : 'без поездок';
  return `${n}\u00A0${plural(n, 'поездка', 'поездки', 'поездок')}` + (!nf ? '' : nf === n ? (n === 1 ? ' · впервые' : n === 2 ? ' · обе впервые' : ' · все впервые') : ` · ${nf}\u00A0впервые`);
}
const tripsHead = () => h('div', { class: 'sub-head' }, backBtn(() => openProfPage(null)), h('h2', { class: 'tab-title' }, 'Все поездки'));
function tripsContent() {
  const ys = tripsByYear();
  if (!ys.length) return [tripsHead(), h('div', { class: 'note prof-note' }, 'Добавьте страны и годы поездок\u00A0— здесь появится список по годам.')];
  const dated = ys.filter(g => g.y != null && g.n), visits = journeyCount(allTrips());   // v230: поездки, без транзита и переездов
  return [tripsHead(),
    h('div', { class: 'trips-sum' }, `${visits}\u00A0${plural(visits, 'поездка', 'поездки', 'поездок')} в\u00A0страны · ${dated.length}\u00A0${plural(dated.length, 'год', 'года', 'лет')}`),
    ...tripsSections(ys)];
}
// v212 (Роман, 1A): годы со строками поездок — в «Пути» («Все поездки») и в Настройках; строка нажимается и открывает страну
function tripsSections(ys = tripsByYear()) {
  if (!ys.length) return [h('div', { class: 'note' }, 'Добавьте страны и годы поездок\u00A0— здесь появится список по годам.')];
  return ys.map(g => h('section', { class: 'trips-y' },
    h('div', { class: 'ty-h' }, h('h3', { class: 'ty-y' }, g.y != null ? String(g.y) : 'Без года'), h('span', { class: 'ty-n' }, tripYearSum(g))),
    h('div', { class: 'list prof-rows' }, g.items.map(({ c, cities, moves }) => {
      const mv = moves.map(x => `переезд: ${x.city}${x.fromM ? ', ' + MON_FULL[x.fromM - 1] : ''}`);
      const sub = [...(cities.length ? [cities.join(', ')] : []), ...(c.transit ? ['транзит'] : [])].join(' · ');
      return h('button', { type: 'button', class: 'row trip-row', onclick: () => { haptic(); select(c.id); } },
        h('span', { class: 'lead' }, flagEl(c.iso2, 'm')),
        h('div', { class: 'main' }, h('div', { class: 't' }, c.name),
          sub ? h('div', { class: 's' }, sub) : null, mv.length ? h('div', { class: 's mv' }, mv.join(' · ')) : null),
        h('span', { class: 'chev', html: svg.chev }));
    }))));
}
// ——— v100: «Где я жил» — история домов. Сверху нынешний дом, дальше прошлые от новых к старым; без года — в конце
function homesOrdered() {
  // v105: внутри года — по месяцу (если указан)
  const k = (x) => homeIsNow(x) ? 1e5 : x.to != null ? x.to + (x.toM || 0) / 13 : x.from != null ? x.from + (x.fromM || 0) / 13 : -1;
  return [...store.homes].sort((a, b) => k(b) - k(a) || (b.from ?? -1) - (a.from ?? -1));
}
// v105: «с сент. [год], сейчас», «сент. [год] — июнь [год]», «≈2005»
const homeRange = (x) => homeIsNow(x) ? (x.from ? `${homeYears(x)}, сейчас` : 'сейчас') : homeYears(x) || 'годы не\u00A0указаны';
function addHomeCity() {
  openAdd({ mode: 'home', title: 'Новый город', note: `Город, где вы ${'жили'} или живёте сейчас.`, onHome: pt =>
    setTimeout(() => openHomeEditor({ city: pt.name, lat: pt.lat, lon: pt.lon, iso2: pt.iso2 || '', from: null, ...(store.currentHome ? {} : { to: null }) }, true), 200) });
}
function homesContent(back = () => openProfPage(null)) {
  const hs = homesOrdered();
  const row = (x) => { const k = x.iso2 && store.byIso.get(x.iso2);
    return h('button', { class: 'row home-row', onclick: () => openHomeEditor(x) },
      h('span', { class: 'lead fl30' }, x.iso2 ? flagEl(x.iso2) : ico('home', 20)),
      h('div', { class: 'main' }, h('div', { class: 't' }, x.city), h('div', { class: 's' }, homeRange(x) + (k ? ` · ${k.name}` : ''))),
      h('span', { class: 'chev', html: svg.chev })); };
  return [
    h('div', { class: 'sub-head' },
      backBtn(back),
      h('h2', { class: 'tab-title' }, homesTitle())),
    hs.length ? h('div', { class: 'list prof-rows homes-list' }, hs.map(row)) : null,
    h('div', { class: 'list prof-rows' }, h('button', { class: 'row prof-row add-home', onclick: addHomeCity },
      h('span', { class: 'lead chip add' }, ico('plus', 18, 2.3)), h('div', { class: 'main' }, h('div', { class: 't' }, 'Добавить город')))),
    h('div', { class: 'note prof-note' }, 'Страна, где вы жили, считается посещённой. Из нынешнего дома «Путь» и «Планы» рисуют маршруты, прошлые дома видны на глобусе пунктиром.'),
  ];
}
// ——— v105: ввод даты с гибкой точностью. На iPhone <select> — системные колёса: год (обязателен), месяц (необязательно, «—»),
// день (появляется, когда выбран месяц), переключатель «Примерно» (≈). Один компонент — «Где я жил» (с / по) (v316: «Даты рождения» нет).
// opts: { label, value: { y, m, d, a } | null, approx — показывать «Примерно», yearNone — подпись пустого года
// («не помню»), minY, maxY, onChange }. Возвращает { el, get() → дата | null, setLabel(t) }
function dateInput({ label, value, approx = true, yearNone = 'не помню', minY = 1930, maxY = nowYear(), onChange } = {}) {
  const v0 = value || {};
  const lo = Math.min(minY, v0.y || minY), hi = Math.max(maxY, v0.y || maxY);
  const cap = h('div', { class: 'dp-cap' }, label);
  const sel = (cls) => h('select', { class: cls });
  const sy = sel('dp-y'), sm = sel('dp-m'), sd = sel('dp-d');
  sy.append(h('option', { value: '' }, yearNone), ...range(lo, hi).reverse().map(y => h('option', { value: y }, y)));
  sm.append(h('option', { value: '' }, '—'), ...MON_FULL.map((t, i) => h('option', { value: i + 1 }, t)));
  const col = (t, s) => h('label', { class: 'dp-col' }, h('span', null, t), s);
  const cy = col('Год', sy), cm = col('Месяц', sm), cd = col('День', sd);
  const sw = h('input', { type: 'checkbox', class: 'ios-switch', checked: !!v0.a });
  const ap = approx ? h('label', { class: 'switch-row dp-approx' }, h('span', { class: 'sw-tx' }, h('span', { class: 't' }, 'Примерно'), h('span', { class: 's' }, 'перед датой будет «≈»')), sw) : null;
  const grid = h('div', { class: 'dp-grid' }, cy, cm, cd);
  const days = () => { const y = +sy.value || 2000, m = +sm.value, cur = sd.value, n = m ? daysIn(y, m) : 31;
    sd.replaceChildren(h('option', { value: '' }, '—'), ...range(1, n).map(d => h('option', { value: d }, d)));
    sd.value = cur && +cur <= n ? cur : ''; };
  const draw = () => { const hasY = !!sy.value, hasM = hasY && !!sm.value;
    cm.hidden = !hasY; cd.hidden = !hasM; if (ap) ap.hidden = !hasY;
    grid.dataset.n = hasM ? 3 : hasY ? 2 : 1; };
  sy.value = v0.y ? String(v0.y) : ''; sm.value = v0.m ? String(v0.m) : ''; days(); sd.value = v0.m && v0.d ? String(v0.d) : '';
  draw();
  const changed = () => { if (!sy.value) { sm.value = ''; sd.value = ''; } if (!sm.value) sd.value = ''; days(); draw(); onChange && onChange(); };
  sy.onchange = changed; sm.onchange = changed; sd.onchange = changed;
  sw.onchange = () => { haptic(); onChange && onChange(); };
  return {
    el: h('div', { class: 'dp' }, cap, grid, ap),
    get: () => pdate(sy.value, sm.value, sd.value, approx && sw.checked && !!sy.value),
    setLabel: (t) => { cap.textContent = t; },
  };
}
// изменить дом: город (тот же поиск, что у «Дома»), даты «с — по» (v105: год, месяц и день по желанию, «примерно»),
// «живу сейчас», удалить. «Сейчас» — ровно у одного дома: отметили этот — прежний нынешний дом закрывается
// годом раньше начала этого (или текущим годом; v105: при известном месяце — тем же месяцем)
function openHomeEditor(x0, isNew = false) {
  const x = { id: x0.id, city: x0.city, iso2: x0.iso2 || '', lat: x0.lat, lon: x0.lon };
  let now = homeIsNow(x0);
  const other = () => store.homes.find(o => homeIsNow(o) && o.id !== x0.id);
  const lo = Math.min(1930, x0.from || 1930, x0.to || 1930);   // v316 (Роман: «дата рождения не нужна»): без года рождения
  const err = h('div', { class: 'note dp-err' }); err.hidden = true;
  const bad = () => { const f = dFrom.get(), t = now ? null : dTo.get(); return !!(f && t && pdateCmp(t, f) < 0); };
  const check = () => { err.hidden = !bad(); err.textContent = err.hidden ? '' : 'Дата «по» раньше даты «с» — проверьте'; };
  const lived = 'Жил(а)';
  const dFrom = dateInput({ label: now ? 'Живу с' : `${lived} с`, value: homeFrom(x0), minY: lo, onChange: check });
  const dTo = dateInput({ label: `${lived} по`, value: now ? null : homeTo(x0), minY: lo, onChange: check });
  const nowNote = h('div', { class: 'note home-now-note' });
  const drawNow = () => { dTo.el.hidden = now; dFrom.setLabel(now ? 'Живу с' : `${lived} с`); const o = other(); nowNote.textContent = now && o ? `${o.city} станет прошлым домом.` : ''; nowNote.hidden = !nowNote.textContent; check(); };
  const nowBox = h('input', { type: 'checkbox', checked: now, onchange: e => { now = e.target.checked; haptic(); drawNow(); } });
  const cityBox = h('div');
  const drawCity = () => { const k = x.iso2 && store.byIso.get(x.iso2);
    cityBox.replaceChildren(h('button', { class: 'row single home-city', onclick: () => openAdd({ mode: 'home', title: 'Город', note: 'Найдите город дома.', onHome: pt => { Object.assign(x, { city: pt.name, lat: pt.lat, lon: pt.lon, iso2: pt.iso2 || '' }); drawCity(); } }) },
      h('span', { class: 'lead' }, x.iso2 ? flagEl(x.iso2) : ico('home', 20)),
      h('div', { class: 'main' }, h('div', { class: 't' }, x.city), h('div', { class: 's' }, k ? k.name : 'город')),
      h('span', { class: 'link' }, 'Изменить'))); };
  drawCity(); drawNow();
  const key = () => JSON.stringify([x.city, x.lat, x.lon, dFrom.get(), now ? null : dTo.get(), now]);
  const key0 = key();
  const m = modal({ title: isNew ? 'Новый город' : x0.city, left: 'Отмена', right: isNew ? 'Добавить' : 'Готово',
    isDirty: () => isNew || key() !== key0,
    onRight: (close) => {
      if (bad()) { haptic(); toast('Дата «по» раньше даты «с» — проверьте', 3500, 'error'); return; }
      const f = dFrom.get(), t = now ? null : dTo.get();
      const to = now ? null : t ? t.y : undefined;
      const r = store.saveHome({ ...x, from: f ? f.y : null, ...precFields(f, 'from'), ...(to === undefined ? {} : { to }), ...(t ? precFields(t, 'to') : {}) });
      if (!r) { toast('Не удалось сохранить дом'); return; }
      close(); haptic();
      toast(r.ended ? `${x.city} — ${now ? 'нынешний дом' : 'сохранено'}. ${r.ended.city} — до ${fmtPDate(homeTo(r.ended))}` : isNew ? `Добавлено: ${x.city}` : 'Сохранено', r.ended ? 4500 : 2500);
    },
    content: [
      cityBox,
      h('label', { class: 'check-row home-now' }, nowBox, h('span', null, 'Живу здесь сейчас')),
      nowNote,
      h('div', { class: 'period dps' }, dFrom.el, dTo.el),
      err,
      h('div', { class: 'note' }, 'Даты можно не указывать, месяц и день — по желанию. Годы поездок это не меняет.'),
      isNew ? null : h('button', { class: 'btn secondary danger del-home', onclick: () => confirmBox(`Удалить «${x0.city}» из «${homesTitle()}»?`, 'Страна и её города останутся.', 'Удалить', () => { m.close(); store.deleteHome(x0.id); toast('Удалено: ' + x0.city); }) }, 'Удалить из истории'),
    ] });
}
// ——— место рождения (v105; v163 — убрано из Настроек, осталось строкой в карточке страны и в «Рекордах»)
const bornTitle = () => 'Место рождения';
const bornWord = () => 'Родился(лась)';
// где родился: город — тот же поиск, что у «Где я жил»; страна становится «Был». Есть — меню «Изменить город / Убрать»
function openBornEditor() {
  const pick = () => openAdd({ mode: 'home', title: bornTitle(), note: 'Найдите город, где вы родились.', onHome: pt => {
    const r = store.setBorn({ city: pt.name, lat: pt.lat, lon: pt.lon, iso2: pt.iso2 || '' });
    if (r) { haptic(); toast(`${bornWord()}: ${r.city}`); } else toast('Не удалось сохранить', 3000, 'error');
  } });
  const b = store.born;
  if (!b) { haptic(); pick(); return; }
  actionSheet(`${bornWord()}: ${b.city}`, [['Изменить город', pick], ['Убрать', () => { store.setBorn(null); toast('Место рождения убрано. Страна осталась в «' + STATUS.visited.title + '»'); }, 'danger']]);
}
// v316 (Роман: «дата рождения не нужна»): окна «Дата рождения» (openBirthEditor) больше нет — удалено вместе с возрастом в «Рекордах»
// v91: вложенный экран «Данные» — «Назад» слева, заголовок по центру; сохранить копию, восстановить, удалить
// Local snapshots are isolated from export files. A failed snapshot never replaces a user trip.
const tlAuto='world-tl-autocopy',tlHint='world-tl-remind';
let dataStep='',dataBody=null,autoTimer=0,autoQueue=Promise.resolve(),exportState=null;
const optOn=k=>{try{return localStorage.getItem(k)!=='0'}catch{return false}};
function toggleOpt(k){try{localStorage.setItem(k,optOn(k)?'0':'1')}catch{toast('Настройка не сохранилась')}}
function snapshotStore(fn){
  const op=()=>new Promise((resolve,reject)=>{
    const req=indexedDB.open('travel-lights-copies-v1',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('snapshots');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction('snapshots','readwrite'),os=tx.objectStore('snapshots');
      let result;
      tx.oncomplete=()=>{db.close();resolve(result)};
      tx.onabort=()=>{db.close();reject(tx.error)};
      const get=os.getAll();
      get.onsuccess=()=>{
        const now=Date.now(), values=get.result;
        const active=values.filter(v=>now-v.at<7*864e5).sort((a,b)=>b.at-a.at);
        try{result=fn(active,now).slice(0,3);os.clear();for(const v of result)os.put(v,v.at)}
        catch{tx.abort()}
      };
    };
  });
  autoQueue=autoQueue.then(op,op);return autoQueue;
}
function captureHistory(){
  clearTimeout(autoTimer);
  if(!optOn(tlAuto)||!store.all.length||store.readOnly)return;
  autoTimer=setTimeout(()=>{
    if(!optOn(tlAuto)||!store.all.length)return;
    const body=JSON.stringify(store.data);
    snapshotStore((rows,at)=>{
      if(rows[0]?.body===body)return rows;
      const today=new Date(at).toDateString();
      return [{at,body},...rows.filter(x=>new Date(x.at).toDateString()!==today)];
    }).catch(()=>toast('Автокопию создать не удалось. Сохраните файл вручную.'));
  },1200);
}
const dataList=(...children)=>h('div',{class:'list prof-rows'},children);
const dataBtn=(text,onclick,cls='')=>h('button',{class:'btn '+cls,onclick},text);
function dataSwitch(key,title,on,fn,disabled=false){
 const b=profTile(key,title,' ',fn,{chev:false});b.setAttribute('role','switch');b.setAttribute('aria-checked',String(on));b.disabled=disabled;return b;
}
function dataView(key,title,desc,nodes,back=dataHome,reverse=false){
 dataStep=key;
 const prev=backBtn(back);prev.append('Назад');prev.setAttribute('aria-label','Назад');
 dataBody=h('div',{class:'tl-data'+(reverse?' rev':'')},prev,h('h2',null,title),h('p',null,desc),nodes);
 if(ui.profPage==='data'){renderProfile();$('#profile').scrollTop=0}
}
function dataHome(){
 dataStep='';dataBody=null;renderProfile();$('#profile').scrollTop=0;
}
function dataContent(){
 if(dataBody)return [dataBody];
 const back=backBtn(()=>openProfPage(null));back.append('Назад');
 const input=h('input',{type:'file',accept:'.json,application/json',hidden:true});
 input.onchange=()=>{const f=input.files[0];input.value='';if(f)restoreFromFile(f)};
 const has=store.all.length>0,save=profTile('save','Сохранить копию',null,()=>saveScreen(),{cls:'save-backup'});
 const remove=profTile('trash','Удалить данные',null,()=>deleteScreen(),{cls:'danger wipe-data'});
 save.disabled=!has||store.readOnly;remove.disabled=(!has&&!photos.count()&&!store.data.ownerName&&!photos.avatar)||store.readOnly;
 const desc=!has?'Поездок пока нет. Можно восстановить их из файла.':!+localStorage.getItem('moy-globus-last-backup')?'Файла пока нет. Сохраните поездки в «Файлы» или iCloud Drive.':'Последняя '+backupAgo()+'. Сохраните новый файл после изменений.';
 return [h('div',{class:'tl-data rev'},back,h('h2',null,'Данные'),h('p',null,desc),input,
 dataList(save,profTile('restore','Восстановить из файла',null,()=>busyNow()||input.click(),{cls:'restore-backup'}),
 profTile('layers','Автокопии',null,()=>autoScreen()),remove))];
}
async function autoScreen(show=false){
 dataStep='auto';
 let rows=[],err=false;
 try{rows=await snapshotStore(a=>a)}catch{err=true}
 if(ui.profPage!=='data'||dataStep!=='auto')return;
 const on=optOn(tlAuto);
 const list=rows.map(r=>profTile('file',new Date(r.at).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'}),null,()=>{
   const blob=new Blob([JSON.stringify({app:'moy-globus',version:1,data:JSON.parse(r.body),photos:[],noPhotos:true})],{type:'application/json'});
   restoreFromFile(blob,()=>{},true);
 }));
 const hint=err?'Локальные копии недоступны. Сохраните файл вручную.':on?'На телефоне — до 3 копий за 7 дней. Фото в них не входят.':'Новые копии не создаются. Старые доступны до 7 дней.';
 dataView('auto','Автокопии',hint,[dataList(dataSwitch('layers','Создавать копии',on,()=>{toggleOpt(tlAuto);captureHistory();autoScreen(show)},err),
 profTile('time','История',rows.length?String(rows.length):'Нет копий',()=>autoScreen(!show)),show?list:null),
 dataList(dataSwitch('flag','Напоминать в профиле',optOn(tlHint),()=>{toggleOpt(tlHint);renderTiles();autoScreen(show)}))]);
}
function saveScreen(protect=false){
 if(busyNow())return;
 const count=photos.count(),stamp=store.saved,ids=photos.cache.map(p=>p.id).join(),avatar=photos.avatar;
 let include=!!count,gen=0;
 const unchanged=()=>stamp===store.saved&&ids===photos.cache.map(p=>p.id).join()&&photos.avatar===avatar;
 const title='Сохранить копию?';
 const desc=protect?'Перед удалением сохраните полную копию поездок и фотографий.':'В копию войдут поездки, места и настройки профиля.';
 const draw=async()=>{
  const n=++gen;
  const send=dataBtn('Готовим копию…',null,'send-backup');send.disabled=true;
  const toggle=dataSwitch('photo','Фото ('+count+')',include,()=>{include=!include;draw()},!count||protect);
  const notes=h('div',{class:'note'});
  dataView('save',title,desc,[dataList(toggle),send,notes]);
  let blob;
  try{blob=await makeBackupBlob(store,photos,{noPhotos:count>0&&!include})}
  catch{if(send.isConnected)send.textContent='Не удалось подготовить копию';return}
  if(gen!==n||!send.isConnected)return;
  if(!unchanged()){dataHome();toast('Данные изменились. Создайте копию заново.');return}
  send.textContent='Сохранить · '+fmtMB(blob.size);send.disabled=false;
  if(blob.size>BIG_BACKUP)notes.textContent='Большая копия. На iPhone можно восстановить файл до 150 МБ.';
  const fn='travel-lights-'+new Date().toLocaleDateString('sv-SE')+(count&&!include?'-без-фото':'')+'.json';
  const done=()=>{
   if(ui.profPage!=='data'||dataStep!=='check'||!unchanged())return;
   const full=include||!count;
   if(full){exportState=unchanged;try{localStorage.setItem('moy-globus-last-backup',String(Date.now()))}catch{}}
   renderTiles();
   if(protect&&full)return deleteScreen();
   dataView('saved','Копия обновлена',full?'В файл вошли поездки'+(count?' и фотографии.':'.'):'Фотографии не вошли в эту копию.',dataBtn('Готово',dataHome));
  };
  send.onclick=async()=>{
   if(!unchanged())return dataHome();
   const file=new File([blob],fn,{type:'application/json'});
   try{
    if(navigator.canShare?.({files:[file]})){
     await navigator.share({files:[file]});
    }else{
     const url=URL.createObjectURL(blob);h('a',{href:url,download:fn}).click();setTimeout(()=>URL.revokeObjectURL(url),60000);
    }
   }catch(e){if(e.name!=='AbortError')toast('Не удалось сохранить файл');return}
   if(!send.isConnected)return;
   dataView('check','Копия сохранилась?','Проверьте, что файл '+fn+' появился в «Файлах» или iCloud Drive.',[dataBtn('Да, файл на месте',done),dataBtn('Попробовать снова',()=>saveScreen(protect),'secondary')],()=>saveScreen(protect));
  };
 };
 draw();
}
function deleteScreen(){
 if(busyNow()||store.readOnly)return;
 if(store.all.length&&!exportState?.())return saveScreen(true);
 const armed=Date.now(),snapshot=store.saved;
 const erase=dataBtn('Удалить навсегда',async()=>{
   if(Date.now()-armed<1000||busyNow()||!erase.isConnected||snapshot!==store.saved||store.all.length&&!exportState?.())return;
   erase.disabled=true;clearTimeout(autoTimer);
   const m=restoring=openBusy('Удаляем данные');
   try{
    await snapshotStore(()=>[]);
    await photos.clear();await photos.clearTrash();store.wipe();exportState=null;applyGender(null);dataHome();openProfPage(null);toast('Данные удалены');
   }catch{toast('Не удалось завершить удаление. Проверьте данные и сохранённый файл.');erase.disabled=false}
   finally{m.close();restoring=null}
 },'secondary danger');
 erase.disabled=true;setTimeout(()=>{erase.disabled=false},1000);
 dataView('delete','Удалить навсегда?',store.cityCount+' '+plural(store.cityCount,'город','города','городов')+', фото, профиль и автокопии удалятся с телефона. Файл с копией останется.',[dataBtn('Оставить данные',dataHome),erase]);
}

// v232: при падении — только окно «сторожа» (js/boot.js: «World не запустился», сохранить данные, сбросить кэш); прежняя надпись
// с inline-стилем (CSP её не красил) убрана. Сторожа нет (boot.js из старого кэша) — та же надпись без стиля, классом .wd
Promise.resolve(window.dawnStyle).then(boot).catch(e => { console.error(e); if (window.worldFail) window.worldFail(); else document.body.append(h('div', { class: 'wd' }, h('div', { class: 'wd-t' }, 'Не удалось открыть Travel Lights'), h('div', { class: 'wd-s' }, 'Проверьте интернет и перезапустите приложение.'))); });
