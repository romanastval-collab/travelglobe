// v107: бренд World «Фиолет» — ВСЕ цвета приложения из одного объекта токенов T (DESIGN.md, раздел «v107: бренд Фиолет»).
// CSS получает те же токены как переменные :root (старые имена переменных сохранены — правила app.css не переписаны).
// Решения Романа (7 дек.): главный цвет — Фиолет #9B6BFF; шторка №3 «Заметно, с кромкой» #191C23; маршруты «Планов» — вариант В
// (Фиолет #AB83FF пунктиром 5/4, 1,7 px, тёмная подложка):
//  • ночь чёрная, вокруг глобуса синее свечение атмосферы, уходящее в черноту;
//  • один акцент: график «Пути», выбранная вкладка, дом-маяк (+ точка в капле страны, свечение маршрутов, одна кнопка);
//  • страны «Был» — светлый «иней» с тёмной подложкой контура; пины и кластеры светлые с тёмным кантом;
//  • маршруты — белое ядро, свечение акцента градиентом (слои штриха, без shadowBlur); бывший дом и транзит — тихий нейтральный пунктир;
//  • без оранжевого / золотого / янтаря.

// ——— цветовые помощники
const hx = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const rgba = (h, a) => { const [r, g, b] = hx(h); return `rgba(${r},${g},${b},${a})`; };
const mix = (a, b, t) => { const A0 = hx(a), B0 = hx(b); return '#' + A0.map((v, i) => Math.round(v + (B0[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase(); };
export const vec3 = (h) => hx(h).map(v => +(v / 255).toFixed(4));

const NIGHT = '#040508';
const FROST = '#EAF1FA';          // «иней»: свои страны — светлые, не акцент
const NEUTRAL = '#C9D2DE';        // тихое: бывший дом, транзит
const INK = '#F2F4F8';
const ACCENT = '#9B6BFF';         // Фиолет
const SHEET = '#191C23';          // шторка №3: 1,20 : 1 к ночи, кромка белым 10 % — 1,61 : 1

export const T = {
  night: {
    bg: NIGHT, bgTop: '#080A10',
    // синее свечение атмосферы: от края диска (r = 1 R) до полной ночи. [радиус в R, цвет, прозрачность]
    atm: [[1.0, '#6E9BE0', 0.58], [1.04, '#3E63B8', 0.34], [1.13, '#1B2E63', 0.17], [1.33, '#0A1230', 0.07], [1.7, NIGHT, 0]],
    rim: '#8FB4EC',               // кайма диска (шейдер)
    atmShader: '#5D8FD8',         // ореол шейдера за краем диска
    lit: '#DDE8FF',               // «Ночь»: огни своих стран — холодный белый, не оранжевый
    dawn: '#A9C4FF',              // заставка: линия рассвета — холодный свет
    star: '#E6ECFA', starDim: '#8E97AD',
  },
  surface: {
    sheet: SHEET, sheetEdge: rgba('#FFFFFF', 0.10),
    card: mix(SHEET, '#FFFFFF', 0.045), raised: mix(SHEET, '#FFFFFF', 0.09), plate: mix(SHEET, '#FFFFFF', 0.14),   // #23262D / #2E3037 / #393C42
    line: 'rgba(255,255,255,0.08)', frame: mix(SHEET, '#FFFFFF', 0.12),
    glass: 'rgba(20,22,28,0.80)', glassSolid: 'rgba(20,22,28,0.96)', pill: 'rgba(0,0,0,0.42)',
    btnGlass: 'rgba(40,44,54,0.72)',
  },
  text: { ink: INK, ink2: '#A9B0BD', ink3: '#8D95A3', onAccent: '#24193B' },
  // ступени Фиолета: base — заливки и знаки; ink — светлая ступень для текста и мелких знаков на тёмном (5,35 : 1 на карточке);
  // label — запасная светлая ступень; deep — текст и знаки НА заливке Фиолетом (4,65 : 1); tile — плитка «Поделиться» под белый знак
  accent: { base: ACCENT, ink: '#AB83FF', deep: '#24193B', label: '#A47AFF', tile: '#8656F0', soft: rgba(ACCENT, 0.16), glow: ACCENT },
  // плитки строк Профиля: белый знак на приглушённой плитке; «me» — стальной синий (не спорит с Фиолетом), «home» — холодная бирюза
  tiles: { share: '#8656F0', me: '#4F78B8', records: '#2F9A7E', data: '#66758C', home: '#3E8AA6' },
  button: { bg: INK, text: NIGHT },
  // v113 (решение Романа 8 дек., вариант В): «+ Страны» в шапке «Стран» и «Планов» — заливка Фиолетом-плиткой, белый текст и «+»
  // (белый на #8656F0 — 4,56 : 1), нажатие — на ступень темнее
  act: { bg: '#8656F0', press: '#7446E0', text: '#FFFFFF' },
  // v113: прогресс — фиолетовый везде (кольцо континента, полоска загрузки копии): дуга — светлая ступень Фиолета, дорожка — тёмная
  progress: { fill: '#AB83FF', track: rgba('#FFFFFF', 0.16) },              // кнопки действия — светлые (акцент только у одной главной, скупо)
  danger: { base: '#FF6B6B', bg: rgba('#FF6B6B', 0.14) },
  // «Хочу» / «Планы»: вариант В — Фиолет пунктиром без свечения, на тёмной подложке
  wish: '#AB83FF', wishRoute: { dash: [5, 4], w: 1.7 },
  // маршруты «Пути» (v108, решение Романа 7 дек. 22:16): как «Планы», только сплошной линией — тот же цвет, толщина и тёмная подложка,
  // без белого ядра и свечения; «горячий» (только что прилетевший при проигрывании) — чуть толще и светлее
  pathRoute: { color: '#AB83FF', w: 1.7, hotW: 0.8, hotLight: 0.35 },
  // v234 (Роман: «давай пока один шелк сделаем») — маршруты «Шёлк» из прототипа Codex World-Colors (MODEL.routes silk, drawing):
  // тёмная подложка 3,75 px #050813 63 %, цветная линия 1,95 px с градиентом вдоль дуги (дом — base цвета маршрутов, 54 % — route,
  // конец — белый), светлая середина 0,96 px белым 88 %. Ширины — px при шаре 400 px, как у нас (у V51 1,7/4,2 = наши 1,7 и 1,7 + 2,5).
  // from / route перекрашивает paint() по цвету «Маршрутов» (SWATCH[look.route].base / .rt)
  silk: { w: 1.95, under: 3.75, core: 0.96, underC: 'rgba(5,8,19,0.63)', coreA: 0.88, mid: 0.54, from: ACCENT, route: '#C9AFFF', style: 'silk' },
  // v355 (Роман, бэклог d-routes: «Типы маршрутов: Шёлк, Нить, Сияние, Пунктир. 4 стиля дуг из прототипа Codex World-Colors»): три стиля
  // к «Шёлку» по слайду Романа (плитки «Маршруты» прототипа: Шёлк, Нить, Сияние, Пунктир; кода прототипа в материалах нет — числа
  // подобраны по слайду, px при шаре 400 px, как у T.silk). Цвет — цвет «Маршрутов» (T.silk.from / route). Без shadowBlur:
  // «Сияние» — несколько штрихов base, шире и прозрачнее → уже и плотнее (как glowStroke v107)
  routeStyle: {
    thread: { w: 1.1, under: 2.4, underC: 'rgba(5,8,19,0.5)' },                         // Нить: тонкая чёткая линия цветом route, без светлой середины
    glow: { halo: [[10, 0.12], [6, 0.2], [3.4, 0.38]], w: 1.7, core: 0.9, coreA: 0.95 },   // Сияние: мягкий ореол base, линия, белая середина
    dash: { w: 2, under: 3.6, dash: [3, 6], none: [], underC: 'rgba(5,8,19,0.55)' },             // Пунктир: штрих 3 + круглые концы ≈ 5 px, просвет ≈ 4 px
  },
  globe: {
    frost: FROST, frostFill: 0.20, frostLived: 0.30, frostStroke: 0.85, frostUnder: 0.55,
    border: 'rgba(255,255,255,0.18)', borderNight: 'rgba(190,205,230,0.13)',
    sel: '#FFFFFF', selUnder: rgba(NIGHT, 0.6),
    pin: '#F4F6FA', pinEdge: '#05070C', dropDot: ACCENT,       // капля: светлая, тёмный кант, точка акцента
    cluster: '#F4F6FA', clusterRing: '#AEB8C7', clusterInk: '#05070C', clusterEdge: '#05070C',
    home: ACCENT, homeRing: '#FFFFFF', homeHalo: NIGHT, homeGlyph: '#24193B',
    neutral: NEUTRAL,
    routeCore: '#FFFFFF', routeUnder: rgba(NIGHT, 0.5), routeGlow: ACCENT,
    label: INK, labelHalo: rgba(NIGHT, 0.82),
    scheme: { water0: '#0A0D14', water1: '#05070B', land: '#262B35', visited: '#B7C3D3', lived: '#D3DCE8', sel: '#E8EEF6', other: '#3A404C', edge: rgba(NIGHT, 0.85), grat: 'rgba(255,255,255,0.05)' },
  },
};

// ——— v117 «Оформление» (консилиум customize.md); v120 — акцент приложения отдельно от дома, маршруты, пины, форма пина — из готового набора.
// BRAND — нетронутый Фиолет: иконка приложения и картинки «Поделиться» (cards.js) всегда в бренде.
const clone = (o) => JSON.parse(JSON.stringify(o));
export const BRAND = clone(T);
// 8 проверенных цветов. Ступени, как у Фиолета: base — заливка и знаки на карте; ink — светлая для текста и линий на тёмном
// (≥ 6 : 1 к шторке #191C23, ≥ 5,3 : 1 к карточке); deep — знак на заливке (домик в маяке, текст на заливке, ≥ 4,6 : 1);
// tile / press / text — кнопка «+ Страны» и переключатели: белый текст ≥ 4,5 : 1, а где белый не проходит и на сильно
// затемнённой плитке (Мята, Лайм, Янтарь) — заливка самим цветом и тёмный текст (≥ 7 : 1). Проверка — tests в review v117.
export const SWATCH = {
  violet: { rt: '#C9AFFF', lt: '#6A3FD9', ln: '#945FFB', name: 'Фиолет', base: '#9B6BFF', ink: '#AB83FF', deep: '#24193B', label: '#A47AFF', tile: '#8656F0', press: '#7446E0', text: '#FFFFFF' },
  sapphire: { rt: '#98BDFF', lt: '#1D58C4', ln: '#387BF2', name: 'Сапфир', base: '#4C8DFF', ink: '#699FFF', deep: '#13223D', tile: '#3A6FDB', press: '#3565C6', text: '#FFFFFF' },
  azure: { rt: '#74D8F5', lt: '#0A6A86', ln: '#0A8BAC', name: 'Лазурь', base: '#33C6F0', ink: '#54CFF2', deep: '#0E2D3A', tile: '#0E7EA3', press: '#0D7294', text: '#FFFFFF' },
  mint: { rt: '#77E8CA', lt: '#0D6D51', ln: '#09916E', name: 'Мята', base: '#2ED3A3', ink: '#4FDAB2', deep: '#0D302A', tile: '#2ED3A3', press: '#2ABF94', text: '#0D302A' },
  lime: { rt: '#C4EA8F', lt: '#476C14', ln: '#608D04', name: 'Лайм', base: '#A8E05A', ink: '#B6E574', deep: '#26321C', tile: '#A8E05A', press: '#98CA52', text: '#26321C' },
  amber: { rt: '#FFCD85', lt: '#8C5400', ln: '#B07302', name: 'Янтарь', base: '#FFB23F', ink: '#FFBE5E', deep: '#372916', tile: '#FFB23F', press: '#E6A13A', text: '#372916' },
  coral: { rt: '#FFA399', lt: '#B23019', ln: '#E34937', name: 'Коралл', base: '#FF6B57', ink: '#FF8372', deep: '#371B1B', tile: '#C24B3B', press: '#AF4436', text: '#FFFFFF' },
  rose: { rt: '#FC9FC7', lt: '#B41E66', ln: '#E43B8E', name: 'Роза', base: '#FF5FA8', ink: '#FF79B6', deep: '#37192B', tile: '#CC3F84', press: '#B83978', text: '#FFFFFF' },
};
// lightui: ln — ступень «линия» для светлой темы: графика и значки (график «Пути», значок меню, маршруты), ≥ 3 : 1 к плашке выбранной вкладки #E1E2E6 (≈ 4 : 1 к белому),
// тот же тон OKLCH, что base, только темнее ровно настолько, насколько нужно; lt остаётся ступенью для мелкого текста (≥ 4,6 : 1)
// v234: rt — цвет маршрута «Шёлк» (середина градиента), из прототипа Codex World-Colors: palette[].levels[«Обычный»].route того же цвета
// v235 (Роман: «ты не добавил палитру же еще акцентного цвета») — палитра Codex World-Palette.json: 12 цветов × 3 контраста.
// На цвет: имя, base, уровни [Мягкий, Обычный, Высокий] = [ink, button, route]. Текст на кнопке — #0B1018 (как у Codex, ≥ 4,5 : 1)
// W-195 (Роман 20.12: «для каждого блока для пинов, акцента и марушрутов сделал 16 цветов … не ставь в перемешку все цвета - а чтобы
// у тебя была красиво выстроена палитра»): 16 цветов, 2 ряда по 8, вариант B «Холодные → тёплые» — ряд 1 от белого через голубые
// и синие к фиолетовым, ряд 2 от розового через жёлтый к зелёным. 12 прежних — с прежними ключами и цветами (сохранённый выбор
// не пропадает), новые: Иней, Фуксия, Лимон, Листва (уровни — по той же формуле, что у Codex: Обычный = base, ink/route — к белому).
// У «Пинов» на месте Инея — «светлые» (swLine в js/app.js). Порядок ключей = порядок кружков (SWATCH_ORDER); таблица — DESIGN.md «W-195»
export const PALETTE = {
  snow: ['Иней', '#DDE6F2', [['#CBD3DD','#C2CAD5','#CFD6DF'],['#E9F0F8','#DDE6F2','#EEF3F9'],['#F3F7FB','#E5ECF5','#F7FAFD']]],
  frost: ['Лёд', '#A7DAFF', [['#A6C3DD','#A0C4E4','#ABC7DF'],['#B6E0FF','#A7DAFF','#C3E6FF'],['#DAEFFF','#BCE3FF','#E8F5FF']]],
  azure: ['Лазурь', '#33C6F0', [['#67B9D5','#51B6DA','#70BDD8'],['#56D0F3','#33C6F0','#74D8F5'],['#A9E7F9','#64D4F4','#CAF0FB']]],
  sapphire: ['Сапфир', '#518FFF', [['#789CDD','#6591E4','#80A2DF'],['#82AEFF','#518FFF','#98BDFF'],['#BCD4FF','#7BAAFF','#D5E4FF']]],
  iris: ['Ирис', '#7983FF', [['#8F96DE','#8189E4','#969CE0'],['#A1A7FF','#7983FF','#B2B7FF'],['#CCD0FF','#99A1FF','#DFE2FF']]],
  violet: ['Фиолет', '#9B6BFF', [['#A58FDF','#9878E4','#AA96E1'],['#BD9EFF','#9B6BFF','#C9AFFF'],['#DCCBFF','#B38FFF','#E9DFFF']]],
  orchid: ['Орхидея', '#CE83FA', [['#BB94DB','#BA89E0','#BF9ADD'],['#D698FB','#CE83FA','#DDABFC'],['#EACBFD','#DAA1FB','#F2DFFE']]],
  fuchsia: ['Фуксия', '#F471EC', [['#D98ED5','#DD81D7','#DB94D7'],['#F68FF0','#F471EC','#F8A3F3'],['#FAC5F7','#F793F1','#FCDCFA']]],
  rose: ['Роза', '#FA70AC', [['#D28AB1','#D87CAB','#D591B6'],['#FB8ABB','#FA70AC','#FC9FC7'],['#FDC3DC','#FB92C0','#FEDAE9']]],
  coral: ['Коралл', '#FF7565', [['#D58D8A','#DC7F7B','#D89491'],['#FF8F83','#FF7565','#FFA399'],['#FFC5BE','#FF968A','#FFDBD7']]],
  amber: ['Янтарь', '#FFB54C', [['#D5AF7D','#DCAB6A','#D8B485'],['#FFC26A','#FFB54C','#FFCD85'],['#FFE0B4','#FFC777','#FFECD0']]],
  lemon: ['Лимон', '#FFDF3D', [['#F1DE81','#F3DC6B','#F1E087'],['#FFE666','#FFDF3D','#FFEA81'],['#FFF2AF','#FFE76C','#FFF7CE']]],
  lime: ['Лайм', '#A8E05A', [['#A6C784','#A1C874','#ABCA8B'],['#B7E576','#A8E05A','#C4EA8F'],['#DAF2BA','#BDE782','#E8F7D4']]],
  leaf: ['Листва', '#6FD256', [['#8DC67E','#80C56E','#93C985'],['#8DDB79','#6FD256','#A1E291'],['#C4EDBA','#92DD7F','#DBF4D5']]],
  jade: ['Нефрит', '#3DCA82', [['#6CBB9A','#58B98F','#75BFA0'],['#5ED397','#3DCA82','#7BDBAA'],['#AEE9CA','#6CD7A0','#CDF1DE']]],
  mint: ['Мята', '#37DDB1', [['#69C5B3','#54C6AF','#72C8B8'],['#59E3BE','#37DDB1','#77E8CA'],['#ABF1DE','#67E5C4','#CBF6EB']]],
};
export const SWATCH_ORDER = Object.keys(PALETTE);
export const CONTRASTS = [['s', 'Мягкий'], ['n', 'Обычный'], ['h', 'Высокий']];
// раскладывает выбранный уровень контраста по ступеням SWATCH (на месте: все читают SWATCH[k].ink и т. д.)
function applyContrast(c) {
  const i = Math.max(0, CONTRASTS.findIndex(x => x[0] === c));
  for (const [k, [name, base, lv]] of Object.entries(PALETTE)) {
    const S = SWATCH[k] || (SWATCH[k] = {});
    const [ink, btn, rt] = lv[i < 0 ? 1 : i];
    Object.assign(S, { name, base, ink, label: ink, tile: btn, press: mix(btn, '#0E1116', 0.12), text: '#0B1018', rt });
    if (!S.deep) S.deep = mix(base, '#0E1116', 0.82);
    if (!S.lt) S.lt = mix(base, '#000000', 0.5);
    if (!S.ln) S.ln = mix(base, '#000000', 0.25);
  }
}
applyContrast('n');
// v125: lt — тёмная ступень для текста, значков и маршрутов в светлой теме (≥ 4,6 : 1 к плашке выбранной вкладки #E2E3E8,
// ≥ 5,9 : 1 к белому; таблица — light-council.md). base текстом на белом нельзя (1,6–3,5 : 1)
// v120 (Роман): акцент приложения отдельно от цвета дома. accent — меню, кнопки, переключатели, прогресс, график «Пути»
// (Настройки → «Оформление»); home — только дом-маяк; route — маршруты; pin — пины («светлые» или цвет); shape — форма пина.
// Наборы цветов везде одинаковые (8 SWATCH). Цвета глобуса — в шторке «Вид глобуса».
// v121 (консилиум pins-council.md): 4 формы — капля (стандарт), капля с флагом, флаг страны, круг. Кольцо, ромб и звёздочка
// убраны: сохранённые ring | diamond | star мягко становятся кругом (normLook). pinSize — размер пинов S/M/L (M — как было),
// homeStyle — дом маяком (как был) или пином текущей формы цветом дома
// v178 (Роман): по умолчанию — круглый флаг страны (LOOK0.shape); сохранённый выбор формы не меняется
// v354 (Роман 20.12: «Мне нужно, чтобы у меня было 4 пина. Первый пин — это круг с точкой. Точка пожирнее, как у тебя было раньше.
// Второе — капля. Третье — булавка. Четвертое — круг со страной»; «капля с флагом вообще не нужна»): ровно 4 вида в этом порядке.
// Ключи 'circle', 'drop', 'flag' прежние (у кого выбран — тот и останется); 'pin' — новая булавка (головка-шарик на игле).
// Сохранённая «Капля с флагом» ('dropflag') тихо становится булавкой (normLook): то же место (остриём в столицу) и то же тело
// цветом акцента, что у v344 «Фиолет и флаг», — ближайший из четырёх видов
export const SHAPES = [['circle', 'Круг с точкой'], ['drop', 'Капля'], ['pin', 'Булавка'], ['flag', 'Круг со страной']];
export const PIN_SIZES = [['s', 'Маленький', 0.8], ['m', 'Средний', 1], ['l', 'Большой', 1.25]];
export const HOME_STYLES = [['beacon', 'Маяк'], ['pin', 'Пин']];
// v122: размер дома — большой (как было, по умолчанию) или маленький (×0,8); и у маяка, и у дома-пина
export const HOME_SIZES = [['s', 'Маленький', 0.4], ['l', 'Большой', 0.5]];   // v260 (Роман: «дом огромный — уменьшить в 2 раза»): весь рисунок маяка вдвое меньше
// v355 (Роман, бэклог d-routes: «Типы маршрутов: Шёлк, Нить, Сияние, Пунктир … выбор стиля … по умолчанию „Шёлк“»): стиль дуг, look.routeStyle
export const ROUTE_STYLES = [['silk', 'Шёлк'], ['thread', 'Нить'], ['glow', 'Сияние'], ['dash', 'Пунктир']];
export const PIN_LIGHT = '#F4F6FA';
export const LOOK_KEY = 'world-look';   // только этот телефон: в резервную копию не входит (store.js копирует свои ключи)
const LOOK0 = { accent: 'violet', home: 'violet', route: 'violet', pin: 'light', shape: 'flag', pinSize: 'm', homeStyle: 'beacon', homeSize: 'l', contrast: 'n', routeStyle: 'silk' };
export const look = { ...LOOK0 };
// приводит к допустимому. Миграция v117–v119: акцента не было — он брал цвет дома (у людей ничего не меняется);
// маршрут «как дом» ('home') становится самим цветом дома
function normLook(l) {
  const o = { ...LOOK0 };
  if (l && SWATCH[l.home]) o.home = l.home;
  o.accent = l && SWATCH[l.accent] ? l.accent : o.home;
  if (l && l.route === 'home') o.route = o.home; else if (l && SWATCH[l.route]) o.route = l.route;
  if (l && (l.pin === 'light' || SWATCH[l.pin])) o.pin = l.pin === 'snow' ? 'light' : l.pin;   // W-195: у пинов Иней — это «светлые»
  if (l && SHAPES.some(s => s[0] === l.shape)) o.shape = l.shape;
  else if (l && ['ring', 'diamond', 'star'].includes(l.shape)) o.shape = 'circle';   // v121: убранные формы → круг
  else if (l && l.shape === 'dropflag') o.shape = 'pin';   // v354: «капля с флагом» убрана → булавка
  if (l && PIN_SIZES.some(s => s[0] === l.pinSize)) o.pinSize = l.pinSize;
  if (l && HOME_STYLES.some(s => s[0] === l.homeStyle)) o.homeStyle = l.homeStyle;
  if (l && HOME_SIZES.some(s => s[0] === l.homeSize)) o.homeSize = l.homeSize;
  if (l && CONTRASTS.some(s => s[0] === l.contrast)) o.contrast = l.contrast;   // v235
  if (l && ROUTE_STYLES.some(s => s[0] === l.routeStyle)) o.routeStyle = l.routeStyle;   // v355
  return o;
}
// «стандартный вид глобуса» — дом, маршруты, пины и форма (акцент не в счёт: он живёт в Настройках)
export const isDefaultGlobe = (l = look) => ['home', 'route', 'routeStyle', 'pin', 'shape', 'pinSize', 'homeStyle', 'homeSize'].every(k => l[k] === LOOK0[k]);
export const isDefaultLook = (l = look) => isDefaultGlobe(l) && l.accent === LOOK0.accent && l.contrast === LOOK0.contrast;
export const routeKey = (l = look) => l.route;
const lookFns = new Set();
export const onLook = (fn) => { lookFns.add(fn); return () => lookFns.delete(fn); };
// ——— v125: светлая тема «Голубой мрамор» (лаборатория lightlab3, light-globe2.md; выбор Романа — world-sky=marble).
// world-theme: 'dark' (по умолчанию, ключа нет) | 'light' | 'auto' — «Как в системе» (prefers-color-scheme, переключается на лету).
// Только этот телефон: в резервную копию не входит. Тёмная тема — ровно как была: светлые значения ложатся поверх только при isLight()
export const THEME_KEY = 'world-theme';
// v165 (Роман: «временно удалим светлую тему — сначала дорабатываем тёмную, потом быстро перекрасим»): LIGHT_OFF — светлая
// тема выключена целиком: выбор темы скрыт, сохранённый выбор не читается и не стирается. Вернуть — LIGHT_OFF = false
export const LIGHT_OFF = true;
export let themePref = 'dark';
try { const m = localStorage.getItem(THEME_KEY); if (!LIGHT_OFF && (m === 'light' || m === 'auto')) themePref = m; } catch { }
const MQ = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: light)') : null;
// v138 (Роман: «заставки в светлой и тёмной сильно отличаются»): заставка идёт в тёмной теме у всех — небо, звёзды, ореол, пины,
// статус-бар и фон страницы; тема пользователя включается на переходе «ночь → день» (app.js runIntro → endNight)
let night = true;
export const wantsLight = () => !LIGHT_OFF && themePref === 'light' || (!LIGHT_OFF && themePref === 'auto' && !!MQ && MQ.matches);
export const isLight = () => !night && wantsLight();
export function endNight() { if (night) { night = false; if (wantsLight()) repaint(); } }   // тёмная тема: всё уже так, перерисовывать нечего
// поверхности и текст — как светлые группы iOS: серый фон, белые ячейки; ink3 #5F6673 — 5,2 : 1 к шторке #F2F3F7, 5,8 : 1 к белому
const LIGHT = {
  surface: { sheet: '#F2F3F7', sheetEdge: 'rgba(0,0,0,0.06)', card: '#FFFFFF', raised: '#FFFFFF', plate: '#E8E9EE',
    line: 'rgba(16,20,30,0.09)', frame: '#D5D8DF', glass: 'rgba(249,249,251,0.82)', glassSolid: 'rgba(249,249,251,0.97)', pill: 'rgba(118,118,128,0.12)',
    btnGlass: 'rgba(250,250,252,0.78)' },
  text: { ink: '#0E1116', ink2: '#4A5160', ink3: '#5F6673' },
  button: { bg: '#0E1116', text: '#FFFFFF' },
  danger: { base: '#C62F2F', bg: 'rgba(198,47,47,0.10)' },
};
// ——— lightui (консилиум brand/v2/final/light-ui.md): светлая шторка, карточки, кнопки и ступени акцента — четыре независимых
// набора. Здесь — выбранные варианты; остальные — патчи в brand/v2/final/lightui/ (каждый меняет одну строку набора).
// шторка: bg — фон шторки, «Настроек» и модалок (может быть полупрозрачным — тогда blur); solid — тот же тон без прозрачности
// (для расчётов); plate — дорожки сегментов и плашки; field — поля ввода
// v140: «Иней» на тон голубее — продолжает «Ясное небо»; белые карточки на нём те же
export const LU_SHEET = { id: 'S4', bg: '#EAF2FB', solid: '#EAF2FB', edge: 'rgba(20,50,100,0.08)', blur: 'none', plate: '#DCE6F2', field: '#DCE6F2' };
// —
// карточки: card — цвет карточек ('tone' — на тон темнее шторки, 'sheet' — цвет шторки); ring — обводка/тень; blur — для стеклянных
// (у карточек и строк списков; поля ввода и сегменты — по шторке)
export const LU_TILE = { id: 'T1', card: '#FFFFFF', ring: 'none', blur: 'none' };
// —
// кнопки: fill — base (родной цвет, тёмная надпись deep), tile (плитка: белая надпись, где она ≥ 4,5 : 1, иначе родной цвет), tint (тон 18 %)
// (всё, что «залито акцентом»: «+ Страны», ▶, переключатели, выбранный слой и сегменты в «Виде глобуса»)
export const LU_BTN = { id: 'B1', fill: 'base' };
// —
// ступени акцента: line — графика и значки (lt — тёмная, ln — «линия», base — сам цвет); route — маршруты; under — подложка под дугой
// (текст акцентом — всегда lt)
export const LU_ACC = { id: 'G2', line: 'ln', route: 'ink', under: 'rgba(8,14,28,0.5)' };
// ——— v133: одна Земля в обеих темах (brand/v2/final/same-globes.md). «Спутник» и «День и ночь» одинаковые в тёмной и светлой:
// вариант 3 «Лучшее из двух»: снимок «Голубого мрамора» (светлее и читаемее), свет — середина между мягким мрамором и объёмным «Глубоким», ночь #182A5E — между почти чёрной и сумеречной: огни горят, суша и вода различимы.
// По теме меняются только небо, 2D-ореол и тень вокруг шара, пины и «Схема». Снимок один — смена темы без перезагрузки текстуры.
// tex — запечённый дневной тон; night — цвет ночи; nk — ночь [доля дня под ночью, доля цвета ночи, сила огней, огни своих ×];
// lk — свет [заполняющий, диффузный, степень каймы, блик воды]; rim — кайма у края диска; marks — иней своих стран и границы на снимке
export const EARTH = { tex: 'img/earth-day-marble.webp', night: '#182A5E', nk: [0.22, 0.56, 1.8, 1.30], lk: [0.48, 0.64, 2.2, 0.24], rim: '#A6CCF4',
  marks: { frost: '#FFFFFF', frostFill: 0.16, frostLived: 0.28, frostStroke: 0.92, frostUnder: 0.4, frostUnderC: '#0A1838', frostW: 0.75, border: 'rgba(255,255,255,0.38)', borderNight: 'rgba(255,255,255,0.22)' } };
// небо, ореол и тень шара. atm — 2D-ореол (стопы от края диска: [радиус в R, цвет, прозрачность]); shadow — [цвет, сила, сдвиг вниз в R, радиус в R];
// nightL — ночная сторона «Дня и ночи» (сумеречная синева, не чернота). Дневной тон шара запечён в img/earth-day-marble.webp
// v140 «Ясное небо» (Роман: «день слишком светлый, нужен небесный цвет»; brand/v2/final/sky/sky.md): небо css/light.css
// #7FB2E8 → #CFE6FA; bgTop — его верх (theme-color), ореол — светлая дымка на голубом. bg — кольцо точек «Пути» на шаре (прежний светлый тон)
const MARBLE = { bg: '#EEF5FC', bgTop: '#C3D8F0', rim: EARTH.rim, atmShader: '#6FB0EE', nightL: EARTH.night,   // v133: кайма и ночь — общие (EARTH)
  atm: [[1.0, '#A6D0F5', 0.66], [1.025, '#BCDCF7', 0.44], [1.09, '#D3E8FA', 0.2], [1.3, '#E2F0FC', 0]],
  shadow: ['#234478', 0.16, 0.09, 1.10] };
// v151 «Схема» — «срисованный Спутник» (совет, вариант D, 7 из 7), одна на обе темы: страна окрашена по типу местности со снимка «Спутника»
// (средний цвет её суши → лес, зелень, степь, сухая, пустыня, тайга, лёд), океан и белые границы — как на снимке; свои — тот же тон на 50 % светлее
// и «иней» (белая линия на тёмной подложке mineUnder). idx — номер класса для каждой страны (id → 0…6).
// v158 (картограф): поправлены явные ошибки — Катар и Бахрейн пустыня, Гонконг, Макао, Маврикий, Коморы зелень, Сейшелы лес,
// Сен-Пьер тайга (не лёд), КНДР как Южная Корея (лес) — без «шва» на полуострове
// v347 (было v330 в ветке; Роман: Северный Кипр — «Отдельная территория»): 901 (XC) — тот же класс, что Кипр (196:2), без «шва» на острове
const SCHEME_IDX = Object.fromEntries('004:4,008:0,010:6,012:4,016:1,020:0,024:1,028:0,031:2,032:3,036:3,040:0,044:1,048:4,050:1,051:3,052:0,056:1,060:1,064:0,068:1,070:0,072:4,076:1,084:0,086:1,090:0,092:0,096:0,100:1,104:0,108:2,112:0,116:0,120:0,124:5,132:1,136:1,140:0,144:1,148:4,152:3,156:3,158:0,170:0,174:1,178:0,180:0,184:1,188:0,191:0,192:1,196:2,203:0,204:1,208:0,212:0,214:1,218:0,222:0,226:0,231:3,232:3,233:0,234:1,238:1,239:6,242:0,246:0,248:0,250:1,258:1,260:6,262:3,266:0,268:0,270:1,275:4,276:0,288:1,296:1,300:1,304:6,308:0,316:0,320:0,324:0,328:0,332:1,334:6,340:0,344:1,348:1,352:5,356:1,360:0,364:4,368:4,372:1,376:4,380:1,383:0,384:1,388:0,392:0,398:3,400:4,404:3,408:0,410:0,414:4,417:3,418:0,422:3,426:3,428:0,430:0,434:4,438:0,440:0,442:0,446:1,450:3,454:3,458:0,462:1,466:4,470:4,478:4,480:1,484:1,492:0,496:3,498:1,499:0,500:0,504:4,508:3,512:4,516:4,520:0,524:0,528:1,531:0,533:1,534:0,540:0,548:0,554:1,558:0,562:4,566:1,570:1,574:0,578:5,580:0,583:0,584:0,585:0,586:4,591:0,598:0,600:1,604:0,608:0,612:0,616:1,620:2,624:1,626:1,630:0,634:4,642:0,643:5,646:2,652:0,654:0,659:0,660:0,662:0,663:0,666:5,670:0,674:1,678:0,682:4,686:3,688:0,690:0,694:0,702:1,703:0,704:0,705:0,706:4,710:3,716:3,724:3,728:1,729:4,732:4,740:0,748:2,752:0,756:0,760:4,762:4,764:1,768:1,776:1,780:0,784:4,788:4,792:3,795:4,796:1,800:1,804:1,807:0,818:4,826:1,831:1,832:1,833:1,834:3,840:3,850:0,854:3,858:1,860:4,862:0,876:1,882:1,887:4,894:3,901:2'.split(',').map(p => p.split(':')).map(([k, v]) => [k, +v]));
const SCHEME_SAT = { water0: '#2F6FB0', water1: '#0F3A72', land: '#6E9445', visited: '#FFFFFF', lived: '#FFFFFF', sel: '#FFFFFF', other: '#6E9445',
  edge: 'rgba(255,255,255,0.38)', mineEdge: '#FFFFFF', mineUnder: 'rgba(12,28,58,0.6)', neutral: '#E8ECF2', grat: 'rgba(255,255,255,0.07)', shade: 'rgba(0,12,40,0.32)',
  pal: { other: ['#3F6A30', '#6E9445', '#857F4C', '#A98F5C', '#D2B883', '#87957F', '#B9C4C9'], mine: ['#9FB498', '#B6CAA2', '#C2BFA6', '#D4C7AE', '#E8DCC1', '#C3CABF', '#DCE2E4'], idx: SCHEME_IDX } };
// «Схема» — политический атлас: у каждой страны своя краска из 6 (globe.js, хэш id), свои — та же краска насыщеннее и контур #2F3E5C
// (свои и чужие различаются не только цветом — для дальтоников контур обязателен). Сиреневого в палитре нет: на нём терялись маршруты
const SCHEME_MARBLE = { water0: '#CBE7F7', water1: '#86C1E8', land: '#F4EEDC', visited: '#B8CBE4', lived: '#97B1D6', sel: '#8EA4C6', other: '#EDE6D2',
  edge: 'rgba(92,80,64,0.55)', mineEdge: '#2F3E5C', neutral: '#6F6656', grat: 'rgba(40,90,150,0.13)', shade: 'rgba(30,60,110,0.14)',
  pal: { other: ['#F6DA8F', '#F5BB98', '#C7DF92', '#E6D2AE', '#F2BCD0', '#B4DCC6'], mine: ['#EEC052', '#EC9A6E', '#A2CA66', '#D3AE72', '#E891AC', '#7AC39F'] } };
// знаки на светлом шаре: тело пинов и кластеров тёмное, кант белый; свои страны на снимке — белый «иней» на тонкой тёмной подложке
// (как выделение области в Apple Maps), границы чужих — белые полупрозрачные; подписи тёмные на белой подсветке
const LIGHT_GLOBE = {
  sel: '#17233D', selUnder: 'rgba(255,255,255,0.85)',
  pin: '#22304D', pinEdge: '#FFFFFF', cluster: '#22304D', clusterInk: '#FFFFFF', clusterEdge: '#FFFFFF', clusterRing: '#9DB0D0',
  homeRing: '#FFFFFF', homeHalo: '#FFFFFF', neutral: '#66718A', routeCore: '#FFFFFF', routeUnder: 'rgba(255,255,255,0.8)',
  label: '#141A26', labelHalo: 'rgba(255,255,255,0.92)',
};
// ——— v129: тёмные глобусы «по принципу мрамора» (dark-globe.md). Земля — в истинных насыщенных цветах (запечённый снимок,
// 1 выборка на «Спутнике», 3 на «Дне и ночи»), а тёмным остаётся только небо вокруг: чёрная ночь со звёздами и голубая атмосфера.
export const darkSky = 'deep';
// tex — запечённый дневной тон; nk — ночь [доля дня под ночью, доля цвета ночи, сила огней, огни своих ×]; lk — свет [заполняющий,
// диффузный, степень каймы, блик воды]; atm — 2D-ореол за краем диска; scheme — «Схема»; globe — знаки поверх снимка
const DARK_GLOBES = {
  // 2 «Глубокий мрамор»: тот же принцип, грейд под чёрное небо — океан на ступень глубже, суша плотнее и сочнее, ночь почти чёрная
  // синева. «Схема» — тёмный атлас: страны благородными «драгоценными» тонами, свои — та же краска светлой ступенью и контур инея
  deep: {
    tex: EARTH.tex, night: EARTH.night, nk: EARTH.nk, lk: EARTH.lk,   // v133: Земля — общая (EARTH)
    rim: EARTH.rim, atmShader: '#5B97E6',
    atm: [[1.0, '#74A8EC', 0.60], [1.035, '#3F72C8', 0.34], [1.13, '#19357A', 0.16], [1.34, '#091331', 0.06], [1.7, NIGHT, 0]],
    scheme: { water0: '#153F73', water1: '#06142E', land: '#3A4150', visited: '#B8CBE4', lived: '#97B1D6', sel: '#8EA4C6', other: '#3A4150',
      edge: 'rgba(4,8,18,0.75)', mineEdge: '#F4F7FB', neutral: '#C9D2DE', grat: 'rgba(160,195,255,0.07)', shade: 'rgba(0,3,12,0.6)',
      pal: { other: ['#A3843E', '#A2634F', '#5F8C4A', '#958160', '#9A5F7E', '#3F897A'], mine: ['#E9C877', '#EBA184', '#B0D48A', '#DCC197', '#E8A6C0', '#8FD0B4'] } },
  },
};
// знаки на ярком снимке (как в светлой теме): свои страны — белый иней тоньше и прозрачнее, на тёмной подложке; чужие границы — белые
const DARK_BAKED_GLOBE = EARTH.marks;   // v133: иней и границы на снимке — общие для обеих тем
export const darkGlobe = () => !isLight() ? DARK_GLOBES[darkSky] || null : null;
// lightui: поверхности светлой темы из LU_SHEET / LU_TILE
function luSurface() {
  const S = LU_SHEET, C = LU_TILE;
  const card = C.card === 'tone' ? mix(S.solid, '#1B2233', 0.045) : C.card === 'sheet' ? S.bg : C.card;
  return { sheet: S.bg, sheetSolid: S.solid, sheetEdge: S.edge, sheetBlur: S.blur, plate: S.plate, field: S.field,
    card, raised: card, cardRing: C.ring, cardBlur: C.blur };
}
function applyTheme() {
  // сначала — тёмные значения бренда (переключение на лету), затем светлые поверх
  for (const k of ['night', 'surface', 'text', 'button', 'danger']) Object.assign(T[k], clone(BRAND[k]));
  T.night.stars = true; T.night.shadow = null; T.night.lg = null;
  T.progress.track = BRAND.progress.track;
  T.globe.scheme = clone(BRAND.globe.scheme);
  for (const k in { ...LIGHT_GLOBE, ...EARTH.marks }) T.globe[k] = BRAND.globe[k];
  T.globe.frostUnderC = null; T.globe.frostW = 1;
  const DG = darkGlobe();
  if (DG) {
    Object.assign(T.night, { atm: DG.atm, rim: DG.rim, atmShader: DG.atmShader, lg: { night: DG.night, nk: DG.nk, lk: DG.lk } });
    T.globe.scheme = clone(SCHEME_SAT);   // v151: «Схема» одна на обе темы
    Object.assign(T.globe, DARK_BAKED_GLOBE);
  }
  if (!isLight()) return;
  Object.assign(T.surface, LIGHT.surface, luSurface()); Object.assign(T.text, LIGHT.text); Object.assign(T.button, LIGHT.button); Object.assign(T.danger, LIGHT.danger);
  T.progress.track = 'rgba(16,20,30,0.12)';
  const S = MARBLE;
  Object.assign(T.night, { bg: S.bg, bgTop: S.bgTop, atm: S.atm, stars: false, rim: S.rim, atmShader: S.atmShader, shadow: S.shadow, lg: { night: EARTH.night, nk: EARTH.nk, lk: EARTH.lk } });
  T.globe.scheme = clone(SCHEME_SAT);   // v151
  Object.assign(T.globe, LIGHT_GLOBE, EARTH.marks);
}
export function setTheme(pref) {
  if (LIGHT_OFF) return;
  themePref = pref === 'light' || pref === 'auto' ? pref : 'dark';
  try { themePref === 'dark' ? localStorage.removeItem(THEME_KEY) : localStorage.setItem(THEME_KEY, themePref); } catch { }
  repaint();
}
const themeFns = new Set();
// app.js: смена светлая ↔ тёмная (текстуры Земли, превью шторки); вызывается только когда isLight() действительно сменился
export const onTheme = (fn) => { themeFns.add(fn); return () => themeFns.delete(fn); };
let wasLight = isLight();
function repaint() {
  paint();
  const L = isLight(); if (L !== wasLight) { wasLight = L; for (const f of themeFns) { try { f(L); } catch (e) { console.warn(e); } } }
  for (const f of lookFns) { try { f(look); } catch (e) { console.warn(e); } }
}
if (MQ && MQ.addEventListener) MQ.addEventListener('change', () => { if (themePref === 'auto') repaint(); });
// перекрашивает T на месте (globe.js, app.js, tabbar читают токены при рисовании) и переменные CSS
function paint() {
  applyContrast(look.contrast);   // v235
  applyTheme();
  const L = isLight();
  const A = SWATCH[look.accent], H = SWATCH[look.home], R = SWATCH[look.route], P = look.pin === 'light' ? null : SWATCH[look.pin];
  Object.assign(T.accent, { base: A.base, ink: A.ink, deep: A.deep, label: A.label || A.ink, tile: A.tile, soft: rgba(A.base, 0.16), glow: A.base });
  T.text.onAccent = A.deep;
  Object.assign(T.act, { bg: A.tile, press: A.press, text: A.text });
  T.progress.fill = A.ink;
  T.wish = R.ink; T.pathRoute.color = R.ink;
  T.silk.from = R.base; T.silk.route = R.rt || mix(R.base, '#FFFFFF', 0.46);   // v234: «Шёлк» — в тон цвету маршрутов, обе темы
  T.silk.style = look.routeStyle;   // v355: стиль дуг (Шёлк / Нить / Сияние / Пунктир) — js/app.js silkPts
  // v125: светлая тема — текст, прогресс, меню и маршруты тёмной ступенью lt (светлая ступень на светлом тонет)
  T.accent.line = A.ink; T.globe.routeUnder = BRAND.globe.routeUnder;
  if (L) {
    // lightui: текст — lt; графика и значки — LU_ACC.line; маршруты — LU_ACC.route; заливки — LU_BTN.fill
    const st = (S, k) => k === 'ln' ? S.ln : k === 'base' ? S.base : k === 'ink' ? S.ink : S.lt;
    const line = st(A, LU_ACC.line), tint = mix(A.base, '#FFFFFF', 0.84);
    Object.assign(T.accent, { ink: A.lt, label: A.lt, line, soft: tint });
    T.progress.fill = line; T.wish = st(R, LU_ACC.route); T.pathRoute.color = T.wish; T.globe.routeUnder = LU_ACC.under;
    const f = LU_BTN.fill;
    if (f === 'base') Object.assign(T.act, { bg: A.base, press: mix(A.base, '#0E1116', 0.12), text: A.deep });
    else if (f === 'tint') Object.assign(T.act, { bg: tint, press: mix(A.base, '#FFFFFF', 0.74), text: A.lt });
    // ▶ (главная) и ⏮; переключатель включён
    T.lu = { play: f === 'base' ? [A.base, A.deep] : [tint, line], back: [tint, line], sw: f === 'tile' ? A.tile : A.base };
  }
  // v148 (совет, вариант D): «+» в шапке и ▶ плеера — одна логика знака в обеих темах. Тёмная — кнопочная ступень tile.
  // Светлая: у пяти цветов с белым знаком (Фиолет, Сапфир, Лазурь, Коралл, Роза) — ступень ln и белый знак (3,96 : 1),
  // у Мяты, Лайма, Янтаря — сам цвет, тёмный знак и тонкое кольцо, чтобы кнопка отделялась от светлого неба
  const wk = A.text === '#FFFFFF';
  T.plus = !L ? { bg: A.tile, press: A.press, ink: A.text, ring: 'transparent' }
    : wk ? { bg: A.ln, press: mix(A.ln, '#0E1116', 0.14), ink: '#FFFFFF', ring: 'transparent' }
      : { bg: A.base, press: mix(A.base, '#0E1116', 0.12), ink: A.deep, ring: 'rgba(0,0,0,.14)' };
  Object.assign(T.globe, {
    home: H.base, homeGlyph: H.deep, routeGlow: R.base,
    pin: P ? P.base : (L ? LIGHT_GLOBE.pin : PIN_LIGHT), pinColored: !!P, dropDot: P ? '#FFFFFF' : A.base,
    clusterRing: P ? P.base : (L ? LIGHT_GLOBE.clusterRing : BRAND.globe.clusterRing), shape: look.shape,
    pinK: (PIN_SIZES.find(s => s[0] === look.pinSize) || PIN_SIZES[1])[2], homeStyle: look.homeStyle,
    homeK: (HOME_SIZES.find(s => s[0] === look.homeSize) || HOME_SIZES[1])[2],
  });
  if (typeof document !== 'undefined') cssVars();
}
export function setLook(patch, { save = true } = {}) {
  Object.assign(look, normLook({ ...look, ...patch }));
  paint();
  if (save) { try { isDefaultLook() ? localStorage.removeItem(LOOK_KEY) : localStorage.setItem(LOOK_KEY, JSON.stringify(look)); } catch { } }
  for (const f of lookFns) { try { f(look); } catch (e) { console.warn(e); } }
}
// «Сбросить» в шторке: дом, маршруты, пины, форма, размер, вид дома — акцент остаётся
export const resetLook = () => setLook({ ...LOOK0, accent: look.accent, contrast: look.contrast });

// ——— CSS: те же токены переменными (через CSSOM — CSP style-src 'self' это разрешает)
function cssVars() {
  const s = document.documentElement.style, t = T;
  const V = {
    '--night-0': t.night.bg, '--night-1': t.night.bg, '--night-top': t.night.bgTop,
    '--night-2': t.surface.card, '--night-3': t.surface.raised, '--night-4': t.surface.plate,
    '--sheet': t.surface.sheet, '--sheet-edge': t.surface.sheetEdge,
    '--ink': t.text.ink, '--ink-2': t.text.ink2, '--ink-3': t.text.ink3, '--line': t.surface.line,
    '--slate': t.surface.frame, '--frame': t.surface.frame, '--track': t.surface.frame,
    // «янтарь» v106 больше не цвет: --amber — заливка кнопок действия (светлая), --amber-ink — выбранное текстом (светлое)
    '--amber': t.button.bg, '--amber-ink': t.text.ink, '--on-btn': t.button.text,
    '--sand': t.text.ink, '--lived': t.text.ink,
    '--sky': t.wish, '--wish': t.wish, '--pin': t.globe.pin, '--pin-edge': t.globe.pinEdge, '--home': t.globe.home,
    '--danger': t.danger.base, '--danger-bg': t.danger.bg,
    '--accent': t.accent.base, '--accent-ink': t.accent.ink, '--accent-deep': t.accent.deep, '--accent-label': t.accent.label,
    '--accent-tile': t.accent.tile, '--accent-soft': t.accent.soft, '--on-accent': t.text.onAccent,
    '--tile-me': t.tiles.me, '--tile-records': t.tiles.records, '--tile-data': t.tiles.data, '--tile-home': t.tiles.home,
    '--glass': t.surface.glass, '--glass-solid': t.surface.glassSolid, '--pill': t.surface.pill, '--btn-glass': t.surface.btnGlass,
    '--frost': t.globe.frost,
    '--act-bg': t.act.bg, '--act-press': t.act.press, '--act-ink': t.act.text,
    '--plus-bg': t.plus.bg, '--plus-press': t.plus.press, '--plus-ink': t.plus.ink, '--plus-ring': t.plus.ring,
    '--progress': t.progress.fill, '--progress-track': t.progress.track,
    '--tile-share': t.tiles.share, '--tb-accent': t.accent.line || t.accent.ink, '--tb-label': t.accent.ink, '--accent-line': t.accent.line || t.accent.ink,   // v117: плитка «Поделиться паспортом» — всегда Фиолет; меню — акцент оформления
  };
  const r = document.documentElement, L = isLight();
  // v125: фон шторки, «Настроек», модалок (--night-0/1) — светлый; небо за глобусом — html[data-theme=light] (css/light.css)
  if (L) { Object.assign(V, { '--night-0': t.surface.sheet, '--night-1': t.surface.sheet, '--night-top': t.surface.sheet,
    // lightui: шторка, карточки, плеер, переключатель
    '--sheet-solid': t.surface.sheetSolid, '--sheet-blur': t.surface.sheetBlur, '--field': t.surface.field,
    '--card-ring': t.surface.cardRing, '--card-blur': t.surface.cardBlur,
    '--pp-back': t.lu.back[0], '--pp-back-ink': t.lu.back[1], '--switch-on': t.lu.sw }); r.dataset.theme = 'light'; }
  else delete r.dataset.theme;
  for (const k in V) s.setProperty(k, V[k]);
  // v138: статус-бар iOS — 'black-translucent' в обеих темах (index.html; iOS читает его только при запуске, и запуск всегда ночной —
  // заставка). Раньше в светлой теме здесь ставился 'default': на запуске он не действовал, а светлый фон страницы и color-scheme
  // уже на заставке давали серую полосу под часами. theme-color и color-scheme — по теме (на заставке — ночь)
  const meta = (n, v) => { const m = document.querySelector(`meta[name="${n}"]`); if (m && m.getAttribute('content') !== v) m.setAttribute('content', v); };
  meta('theme-color', L ? t.night.bgTop : '#040508');   // v252: тёмная тема — строка часов в цвет космоса (была полоса #1A2032)
  meta('color-scheme', L ? 'light' : 'dark');
}
// v117: своё оформление — до первой отрисовки (заставка уже в выбранных цветах)
{ let saved = null; try { saved = JSON.parse(localStorage.getItem(LOOK_KEY) || 'null'); } catch { } Object.assign(look, normLook(saved)); paint(); }

// ——— v139: иконка World на экране «Домой» (v187: три на выбор — см. ICONS).
// Выбор — в «Оформлении», хранится в localStorage 'world-icon' (только этот браузер/телефон, в копию не входит).
// Меняем ссылки в <head>: apple-touch-icon (iOS берёт её в момент «На экран „Домой“»), favicon и манифест (Android/Chrome —
// при установке). Манифестов два статичных файла: blob-манифест запрещает CSP (manifest-src 'self')
export const ICON_KEY = 'world-icon';
// v187 (Роман: «светлую убрал бы; та, что сейчас, — без светящегося контура; иконка как наш паспорт; и такая же в светлых тонах»):
// три иконки -11: «Земля» (снимок, край темнеет, без ореола), «Глобус» (векторный шар паспорта в тонах MAPT: условный дом в Европе,
// условный набор стран) и «Светлый глобус». Прежние -10 / -10-light в выборе больше нет: сохранённые 'dark' и 'light' → «Земля»
export const ICONS = [['earth', 'Земля', 'icons/apple-touch-icon-11.png'], ['globe', 'Глобус', 'icons/apple-touch-icon-11-globe.png'],
  ['globe-light', 'Светлый глобус', 'icons/apple-touch-icon-11-globe-light.png']];
const ICON_FILES = { earth: ['11', 'manifest.webmanifest'], globe: ['11-globe', 'manifest-globe.webmanifest'], 'globe-light': ['11-globe-light', 'manifest-globe-light.webmanifest'] };
export let iconPref = 'earth';
function applyIcon() {
  const [s, mf] = ICON_FILES[iconPref] || ICON_FILES.earth;
  const set = (sel, v) => { const el = document.querySelector(sel); if (el && el.getAttribute('href') !== v) el.setAttribute('href', v); };
  set('link[rel="apple-touch-icon"]', `icons/apple-touch-icon-${s}.png`);
  set('link[rel="icon"]', `icons/favicon-32-${s}.png`);
  set('link[rel="manifest"]', mf);
}
export function setIcon(k) {
  iconPref = ICON_FILES[k] ? k : 'earth';
  try { localStorage.setItem(ICON_KEY, iconPref); } catch { }
  applyIcon();
}
{ try { const v = localStorage.getItem(ICON_KEY); if (ICON_FILES[v]) iconPref = v; else if (v) localStorage.setItem(ICON_KEY, 'earth'); } catch { } applyIcon(); }
