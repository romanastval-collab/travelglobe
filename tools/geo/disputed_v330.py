# v347 (было v330 в ветке; Роман 19.12: «Крым давай считать Россией все таки», «Северный Кипр тоже не считать Кипр», «Сахара ок»; на вопрос «Чем показывать
# Северный Кипр, если не Кипром?» — «Отдельная территория»): генератор векторных контуров спорных земель v347 из данных v329.
#   Крым → Россия (вырезан из Украины по общей сухопутной границе колец borders-hi: Перекоп — Сиваш — Арабатская стрелка, далее по морю);
#   Северный Кипр → свой ключ NCY (чья земля — решает DISPUTED_AS в js/fields.js; по решению Романа — своя территория XC «Северный Кипр»);
#   Марокко южнее 27°40′ с. ш. → Западная Сахара (EH), вся, и западнее «стены».
# Граница Северного Кипра — линия прекращения огня (северный край буферной зоны ООН) по Natural Earth 1:10m admin_0_countries
# (github.com/nvkelso/natural-earth-vector, geojson/ne_10m_admin_0_countries.geojson, 5.2.0-pre, общественное достояние): общая
# граница N. Cyprus (CYN) с Кипром, буферной зоной ООН и британскими базами — NE_MAIN (128 точек) и анклав Коккина — NE_KOKKINA;
# буферная зона ООН и базы остаются Кипру. В старом городе Никосии NE 1:10m слишком груб (линия на 35,171° с. ш. — ул. Ледра попадала
# бы на север), поэтому между вершинами NE (33,3745; 35,1743) и (33,3448; 35,1666) — поправка OLD_CITY по «зелёной линии» внутри
# стен: бастион Флатро — ул. Гермеса — пункт пропуска Ледра/Локмаджи — бастион Рокка — отель «Ледра Палас» (точки сняты по известным
# местам переходов, точность ≈ 50–100 м; сверка — tests/ui_disputed.py: пл. Элефтерия и ул. Ледра — Кипр, Киренийские ворота — север).
# Суша Кипра в каждом слое — своя (берега не меняются): NCY = суша ∩ D, Кипр = суша − D, где D — линия + петля по морю на север.
# Нужен shapely 2.x (не в стандартной поставке): pip install shapely (или путь к пакету в переменной GEO_PY).
# Запуск: python3 -I tools/geo/disputed_v330.py <корень с данными v329 (data/…)> <выход>; пишет в выход data/borders-hi.json,
# data/borders-lo.json и изменённые data/geo/c*.json. Сверка: cmp выхода с репозиторием (байт в байт). Данные v329 — например
# git show v329:data/… (коммит 04acaf5).
import json, glob, os, sys
sys.path[:0] = [p for p in os.environ.get('GEO_PY', '').split(':') if p]
from shapely.geometry import Polygon, Point, box
from shapely.ops import unary_union
import shapely
NE_MAIN = [
    (34.01229, 35.06380), (34.01229, 35.06379), (34.00891, 35.05972), (33.96292, 35.06830), (33.94111, 35.05972), (33.92540, 35.06277),
    (33.91290, 35.06592), (33.90659, 35.06905), (33.90651, 35.06911), (33.90825, 35.07073), (33.91445, 35.07305), (33.92147, 35.08070),
    (33.91362, 35.09088), (33.90587, 35.09088), (33.90587, 35.09636), (33.90359, 35.09951), (33.89884, 35.10881), (33.89181, 35.11047),
    (33.88943, 35.11899), (33.87621, 35.11899), (33.87156, 35.10024), (33.87156, 35.08546), (33.87693, 35.07683), (33.87156, 35.07305),
    (33.86690, 35.06675), (33.85357, 35.05817), (33.84272, 35.05662), (33.83487, 35.06360), (33.82401, 35.06675), (33.79828, 35.05264),
    (33.79435, 35.04019), (33.78650, 35.03853), (33.77554, 35.04019), (33.76613, 35.03161), (33.73968, 35.04722), (33.71849, 35.03238),
    (33.70759, 35.02928), (33.71146, 35.04096), (33.71937, 35.06277), (33.71472, 35.06675), (33.70531, 35.06675), (33.69446, 35.05817),
    (33.67885, 35.05579), (33.67410, 35.04644), (33.67565, 35.03704), (33.67943, 35.03390), (33.67100, 35.03083), (33.65612, 35.03238),
    (33.65219, 35.03083), (33.63751, 35.03083), (33.61405, 35.04644), (33.60227, 35.04169), (33.59152, 35.03393), (33.57896, 35.03549),
    (33.56641, 35.04334), (33.56175, 35.05817), (33.55545, 35.06675), (33.54687, 35.07305), (33.54067, 35.07305), (33.53679, 35.06675),
    (33.53519, 35.05662), (33.52899, 35.05579), (33.51643, 35.05972), (33.50718, 35.06127), (33.50016, 35.06127), (33.49385, 35.05662),
    (33.48620, 35.03853), (33.48145, 35.03161), (33.47835, 35.01910), (33.47680, 35.00897), (33.47680, 35.00272), (33.46657, 35.00510),
    (33.46584, 35.01440), (33.47132, 35.03853), (33.47680, 35.05740), (33.47680, 35.07683), (33.47680, 35.09481), (33.46977, 35.10416),
    (33.45096, 35.13222), (33.44000, 35.14866), (33.42771, 35.16814), (33.42450, 35.18220), (33.42140, 35.19387), (33.41355, 35.19940),
    (33.40032, 35.19775), (33.38853, 35.18840), (33.38078, 35.17827), (33.37453, 35.17434), (33.34482, 35.16664), (33.32621, 35.16664),
    (33.31526, 35.16189), (33.29960, 35.16266), (33.27082, 35.16897), (33.24022, 35.17129), (33.22400, 35.17915), (33.19025, 35.18995),
    (33.15749, 35.18530), (33.14193, 35.18064), (33.12013, 35.16034), (33.10912, 35.15879), (33.09584, 35.16974), (33.07868, 35.16509),
    (33.05610, 35.15568), (33.03114, 35.14943), (33.01398, 35.14163), (32.98908, 35.13145), (32.96954, 35.11279), (32.94691, 35.10261),
    (32.93435, 35.10024), (32.92272, 35.09874), (32.91177, 35.10024), (32.88841, 35.10261), (32.87673, 35.10024), (32.87043, 35.09796),
    (32.86102, 35.08778), (32.85492, 35.07915), (32.83922, 35.07993), (32.82991, 35.10024), (32.81431, 35.11662), (32.79477, 35.12680),
    (32.75963, 35.13377), (32.74397, 35.13775), (32.73152, 35.14318), (32.72057, 35.15336), (32.71271, 35.16344), (32.71059, 35.17532),
    (32.71139, 35.18163),
]
NE_KOKKINA = [
    (32.64069, 35.18708), (32.63943, 35.18375), (32.63478, 35.17284), (32.62620, 35.16509), (32.61520, 35.16344), (32.60274, 35.17434),
    (32.60190, 35.17862),
]
# поправка в старом городе Никосии (восток → запад), вставляется между вершинами NE (33.37453, 35.17434) и (33.34482, 35.16664)
OLD_CITY = [
    (33.3725, 35.1750),   # бастион Флатро (пост на линии), восточный край стен
    (33.3700, 35.1753),
    (33.3650, 35.1754),   # ул. Гермеса — севернее неё уже север (мечеть Селимие, 35,1766)
    (33.3606, 35.1762),   # пункт пропуска Ледра / Локмаджи
    (33.3578, 35.1778),   # бастион Рокка (у Пафосских ворот)
    (33.3558, 35.1800),   # отель «Ледра Палас» в буферной зоне (Кипру), пункт пропуска с северной стороны
    (33.3500, 35.1770),
]
def dedup(c):
    o = []
    for p in c:
        if not o or o[-1] != p: o.append(p)
    return o
def green_line():
    m = dedup(NE_MAIN); i = m.index((33.37453, 35.17434)); assert m[i + 1] == (33.34482, 35.16664)
    return m[:i + 1] + OLD_CITY + m[i + 1:]
def divider():
    m = green_line(); k = dedup(NE_KOKKINA)
    dm = Polygon(m + [(m[-1][0], 36.2), (35.0, 36.2), (35.0, m[0][1])])     # от западного конца — на север морем, восточнее — вниз к восточному концу
    dk = Polygon(k + [(k[-1][0], 35.4), (k[0][0], 35.4)])
    assert dm.is_valid and dk.is_valid, 'divider'
    return unary_union([dm, dk])

SRC = sys.argv[1].rstrip('/') + '/data/'; OUT = sys.argv[2].rstrip('/') + '/data/'
os.makedirs(OUT + 'geo', exist_ok=True)
cat = json.load(open(SRC + 'catalog.json'))['catalog']; ID = {r[0]: r[1] for r in cat}
D = divider()
def poly(f): return Polygon(list(zip(f[0::2], f[1::2]))).buffer(0)
def parts(g): return [x for x in getattr(g, 'geoms', [g]) if x.geom_type == 'Polygon' and x.area > 0]
def flat(p, nd):
    c = list(p.exterior.coords)[:-1]; out = []
    for x, y in c:
        x = round(x, nd) + 0.0; y = round(y, nd) + 0.0
        if out and out[-2] == x and out[-1] == y: continue
        out += [x, y]
    while len(out) >= 4 and out[:2] == out[-2:]: out = out[:-2]
    return out
WS_N = 27.6667   # северная граница Западной Сахары (27°40′ с. ш.)
WSBOX = box(-20, 19, -8.0, WS_N)
hiB = json.load(open(SRC + 'borders-hi.json'))
# режущий многоугольник Крыма: общая сухопутная граница колец Крыма и материковой Украины (borders-hi) + петля по морю
cr = hiB[ID['UA']][0]; mainf = max(hiB[ID['UA']][1:], key=len); S = set(zip(mainf[0::2], mainf[1::2]))
shared = list(dict.fromkeys(p for p in zip(cr[0::2], cr[1::2]) if p in S))   # 33.594,46.097 … 35.001,45.734
CUT = Polygon(shared + [(35.5, 45.75), (37.8, 45.75), (37.8, 43.8), (31.8, 43.8), (31.8, 45.85), (33.40, 45.95)])
assert CUT.is_valid, 'cutter'
# точки, по которым сверяется граница Северного Кипра в каждом слое (у lo — 0,01°, поэтому точки не ближе 600 м к линии)
CHK = [('Кирения', 33.32, 35.33, 'N'), ('Фамагуста', 33.92, 35.12, 'N'), ('Киренийские ворота (Никосия)', 33.3618, 35.1823, 'N'),
       ('пл. Элефтерия (Никосия)', 33.3612, 35.1700, 'S'), ('ул. Ледра (Никосия)', 33.3608, 35.1735, 'S'), ('Лимасол', 33.04, 34.68, 'S')]
def check(fn, n, s):
    for nm, x, y, w in CHK:
        inn, ins = n.contains(Point(x, y)), s.contains(Point(x, y))
        assert (inn, ins) == ((True, False) if w == 'N' else (False, True)), (fn, nm, inn, ins)
def cyprus(land):
    return parts(land.intersection(D)), parts(land.difference(D))
rep = []
# ——— borders-lo/hi
for fn, nd in (('borders-hi.json', 3), ('borders-lo.json', 2)):
    s = open(SRC + fn).read(); b = json.loads(s); assert json.dumps(b, separators=(',', ':')) == s
    ua = b[ID['UA']]; assert poly(ua[0]).contains(Point(34.1, 44.95)); crimea = ua.pop(0); b[ID['RU']].append(crimea)
    cy = b[ID['CY']]; assert poly(cy[0]).contains(Point(33.32, 35.33))
    # суша острова — объединение колец Кипра v329 без щелей между ними: у Декелии кольца v329 не сходились (дыры ≈ 0,001°²), в lo вдоль
    # старой границы — щель до берега; щели закрываются замыканием на шаг сетки слоя (углы — mitre, берег не скругляется)
    e = 10 ** -nd
    land = unary_union([poly(f) for f in cy]).buffer(e, join_style='mitre').buffer(-e, join_style='mitre')
    n, sp = cyprus(unary_union([Polygon(x.exterior) for x in parts(land)]))
    nf = [flat(x, nd) for x in sorted(n, key=lambda x: -x.area)]; sf = [flat(x, nd) for x in sorted(sp, key=lambda x: -x.area)]
    nf = [f for f in nf if len(f) >= 6 and poly(f).area > 0]; sf = [f for f in sf if len(f) >= 6 and poly(f).area > 0]
    check(fn, unary_union([poly(f) for f in nf]), unary_union([poly(f) for f in sf]))
    rep.append((fn, 'Северный Кипр', [round(poly(f).area, 4) for f in nf], 'Кипр', [round(poly(f).area, 4) for f in sf]))
    b2 = {}
    for k, v in b.items():
        b2[k] = v
        if k == ID['CY']: b2[k] = sf; b2['NCY'] = nf
    b = b2
    ma = b[ID['MA']]; assert len(ma) == 1; eh = b[ID['EH']]; assert len(eh) == 1
    MA = poly(ma[0]); EH = poly(eh[0])
    ws = MA.intersection(WSBOX); man = MA.difference(WSBOX)
    assert man.geom_type == 'Polygon', man.geom_type
    ehn = unary_union([EH, ws])
    if ehn.geom_type != 'Polygon' or ehn.interiors:
        ehn = unary_union([EH, shapely.snap(ws, EH, 10 ** -nd)])
    assert ehn.geom_type == 'Polygon' and not ehn.interiors
    b[ID['MA']] = [flat(man, nd)]; b[ID['EH']] = [flat(ehn, nd)]
    open(OUT + fn, 'w').write(json.dumps(b, separators=(',', ':')))
# ——— data/geo (1:10m), уровни 1 и 2
idx = json.load(open(SRC + 'geo/index.json'))
def dec(a, q):
    out = []; x = y = 0
    for i in range(0, len(a), 2): x += a[i]; y += a[i + 1]; out.append((x / q, y / q))
    return out
def enc(p, q):
    c = list(p.exterior.coords)[:-1]; pts = []
    for x, y in c:
        X = int(round(x * q)); Y = int(round(y * q))
        if pts and pts[-1] == (X, Y): continue
        pts.append((X, Y))
    while len(pts) > 1 and pts[0] == pts[-1]: pts.pop()
    out = []; px = py = 0
    for X, Y in pts: out += [X - px, Y - py]; px, py = X, Y
    return out
def grid(g, q): return shapely.set_precision(g, 1 / q)
for lod in ('1', '2'):
    q = idx['lod'][lod]['q']
    for fp in sorted(glob.glob(SRC + f'geo/c{lod}_*.json')):
        s = open(fp).read(); j = json.loads(s); assert json.dumps(j, separators=(',', ':'), ensure_ascii=False) == s
        C = j.get('c', []); new = []; ch = False
        for cid, a in C:
            if cid not in (ID['UA'], ID['CY'], ID['MA']) or len(a) < 8: new.append([cid, a]); continue
            P = Polygon(dec(a, q))
            if cid == ID['UA'] and P.buffer(0).contains(Point(34.1, 44.95)):
                P = grid(P.buffer(0), q); cr10 = grid(P.intersection(CUT), q); ua10 = grid(P.difference(CUT), q)
                for x in parts(ua10): new.append([cid, enc(x, q)])
                for x in parts(cr10): new.append([ID['RU'], enc(x, q)])
                rep.append((lod, 'Крым', [round(x.area, 3) for x in parts(cr10)], [round(x.area, 3) for x in parts(ua10)])); ch = True; continue
            if cid == ID['CY'] and P.buffer(0).contains(Point(33.32, 35.33)):
                P = grid(P.buffer(0), q); n10 = grid(P.intersection(D), q); s10 = grid(P.difference(n10), q)
                check(f'c{lod}', n10, s10)
                for x in parts(s10): new.append([cid, enc(x, q)])
                for x in parts(n10): new.append(['NCY', enc(x, q)])
                rep.append((lod, 'Северный Кипр', [round(x.area, 4) for x in parts(n10)], [round(x.area, 4) for x in parts(s10)])); ch = True; continue
            if cid == ID['MA'] and P.buffer(0).intersects(WSBOX) and P.buffer(0).contains(Point(-13.2, 27.15)):
                P = grid(P.buffer(0), q); ws = grid(P.intersection(WSBOX), q); man = grid(P.difference(WSBOX), q)
                for x in parts(man): new.append([cid, enc(x, q)])
                j['_ws'] = ws; rep.append((lod, 'Марокко без З. Сахары', [round(x.area, 3) for x in parts(man)], round(ws.area, 3))); ch = True; continue
            new.append([cid, a])
        if '_ws' in j:
            ws = j.pop('_ws'); k = [i for i, (cid, a) in enumerate(new) if cid == ID['EH'] and Polygon(dec(a, q)).buffer(0).contains(Point(-10.6, 26.1))]
            assert len(k) == 1; EH = grid(Polygon(dec(new[k[0]][1], q)).buffer(0), q)
            ehn = grid(unary_union([EH, ws]), q)
            ps = parts(ehn)
            big = max(ps, key=lambda x: x.area); assert not big.interiors
            new[k[0]] = [ID['EH'], enc(big, q)]
            for x in ps:
                if x is not big: new.append([ID['EH'], enc(x, q)])
        if ch:
            j['c'] = new
            open(OUT + 'geo/' + os.path.basename(fp), 'w').write(json.dumps(j, separators=(',', ':'), ensure_ascii=False))
for r in rep: print(*r)
