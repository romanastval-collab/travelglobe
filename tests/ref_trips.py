# v232: независимый расчёт поездок и «лет в пути» (перенос /tmp/v230/ref.py в репозиторий) — эталон для tests/ui_counts.py.
# Не импортирует код приложения: правила записаны заново по DESIGN.md (v230, v232).
# Поездка = страна × (год, месяц) (v230). Визит без месяца — к поездкам с месяцем того же года; все визиты года без месяца — 1 поездка.
# Год страны без городов (c.years) — 1 поездка, если в этот год нет визитов городов и в стране в этот год не было дома.
# Годы жизни — не поездки: визиты в город-дом (дом ближе 25 км; нынешний дом — и по data.home), пока там жил. Поездка в другой город
# той же страны в эти годы — поездка. Транзит и «Хочу» — не в счёте. «Новая» (nw) — первая поездка в страну, если до неё там не жил.
# «Лет в пути» (v232, Роман: В1 А) — годы, когда были поездки: «N лет в пути из M · с ГГГГ», M — с первой поездки по сей год.
# Запуск: python3 tests/ref_trips.py tests/fixtures/trips_main.json [год]
import json, math, os, sys, datetime

# 197 стран — 193 члена ООН (ISO 3166-1 alpha-2) + VA, PS, XK, TW, записаны заново, без каталога приложения.
# v323 (Роман 19.12: «Гренландия считаем страной», вариант «Все территории — как страны»): это знаменатель только «Столиц N из 197»;
# «% мира» — снова из всего каталога (CATALOG ниже), как до v320
UN193 = set('''AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV
 CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP
 KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO
 NP NR NZ OM PA PE PG PH PK PL PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR
 TT TV TZ UA UG US UY UZ VC VE VN VU WS YE ZA ZM ZW'''.split())
WORLD = UN193 | {'VA', 'PS', 'XK', 'TW'}
assert len(UN193) == 193 and len(WORLD) == 197
# v323: «% мира» = все засчитанные страны и территории (без транзита и «Хочу») / все записи каталога. Число записей — по data/catalog.json
# (данные, не код приложения), и оно должно быть ровно 251 (страны + 54 территории, с Антарктидой) — иначе эталон надо пересмотреть.
# v347 (было v330 в ветке; Роман: на вопрос «Чем показывать Северный Кипр, если не Кипром?» — «Отдельная территория»): +1 территория — Северный Кипр (XC),
# было 250 и 53. Сторож нарочно записан числом: сменилось число записей каталога — эталон смотрит человек; сценарии берут CATALOG.
# Округление — как Math.round в JS (половина вверх), первая страна — не меньше 1%.
CATALOG = len(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'catalog.json'), encoding='utf8'))['catalog'])
assert CATALOG == 251 == len(WORLD) + 54, CATALOG
def world_pct(n): return max(1, math.floor(n / CATALOG * 100 + 0.5)) if n else 0

def km(a, b):
    p1, p2 = math.radians(a['lat']), math.radians(b['lat']); dl = math.radians(b['lon'] - a['lon'])
    return 6371 * math.acos(max(-1, min(1, math.sin(p1) * math.sin(p2) + math.cos(p1) * math.cos(p2) * math.cos(dl))))

def load(path):
    j = json.load(open(path, encoding='utf8'))
    return j['data'] if j.get('app') == 'moy-globus' else j

def is_transit(x): return x.get('transit') is True or x.get('status') == 'transit'

def city_trips(x):
    tr = {(t['y'], t.get('m') or None) for t in (x.get('trips') or [])}; have = {t[0] for t in tr}
    tr |= {(y, None) for y in (x.get('years') or []) if y not in have}
    return sorted(tr, key=lambda t: (t[0], t[1] or 0))

def trips(d):
    homes = d.get('homes') or []
    now = lambda x: x.get('to') is None
    cov = lambda x, y: (x.get('from') is None or y >= x['from']) if now(x) else (x.get('from') is not None and x['from'] <= y <= (x.get('to') if x.get('to') is not None else x['from']))
    cs = [c for c in d['countries'] if c['status'] != 'wish' and not is_transit(c)]
    cur = next((x for x in homes if now(x)), None)
    out = []
    for c in cs:
        hsC = [x for x in homes if x.get('iso2') == c['iso2']]
        by = {}
        for x in c['cities']:
            hs = [hm for hm in hsC if hm.get('lat') is not None and x.get('lat') is not None and km(hm, x) < 25]
            if not hs and cur and d.get('home') and x.get('lat') is not None and km(x, d['home']) < 25: hs = [cur]
            for (y, m) in city_trips(x):
                if any(cov(hm, y) for hm in hs): continue
                by.setdefault(y, {}).setdefault(m, []).append(x['name'])
        T = []
        for y, mm in by.items():
            ms = sorted(m for m in mm if m)
            if not ms: T.append((y, None, sorted(set(mm[None])))); continue
            none = [n for n in mm.get(None, []) if not any(n in mm[q] for q in ms)]
            for i, m in enumerate(ms): T.append((y, m, sorted(set(mm[m] + (none if i == 0 else [])))))
        for y in set(c.get('years') or []):
            if y not in by and not any(cov(x, y) for x in hsC): T.append((y, None, []))
        T.sort(key=lambda t: (t[0], t[1] or 0))
        lived = lambda y: any((x.get('from') is None and now(x)) or (x.get('from') is not None and x['from'] < y) for x in hsC)
        for i, (y, m, xs) in enumerate(T): out.append(dict(c=c['name'], iso=c['iso2'], y=y, m=m, xs=xs, nw=(i == 0 and not lived(y)), first=(i == 0)))
    return out, cs

def expect(path, year=None, now_year=None):
    d = load(path); L, cs = trips(d)
    NOW = now_year or datetime.date.today().year
    # v323 (Роман: «Гренландия считаем страной»): «% мира» и «из N» — из всего каталога (CATALOG, 250; с v347 — 251); числитель — те же страны,
    # что в числе «N стран», территории тоже (world == countries всегда); 'w197' — сколько из них в 197 (для «Столиц», не для %)
    n = len({c['iso2'] for c in cs}); w = n
    E = {'countries': len(cs), 'world': w, 'w197': len({c['iso2'] for c in cs if c['iso2'] in WORLD}),
         'cities': sum(len(c['cities']) for c in cs), 'pct': world_pct(w), 'cat': CATALOG,
         'trips': len(L), 'new': sum(t['nw'] for t in L)}
    ys = sorted({t['y'] for t in L})
    E['road'] = None if not ys else {'k': len(ys), 'y0': ys[0], 'y1': ys[-1], 'span': max(NOW, ys[-1]) - ys[0] + 1}
    # «Итоги года»: страны года, поездки года, новые страны, города года (города поездок года + города без дат у первой поездки страны)
    Y = year or NOW
    ty = [t for t in L if t['y'] == Y]
    yc = {}
    for t in ty: yc.setdefault(t['iso'], set()).update(t['xs'])
    for c in cs:
        if c['iso2'] in yc and any(t['iso'] == c['iso2'] and t['first'] and t['y'] == Y for t in L):
            yc[c['iso2']].update(x['name'] for x in c['cities'] if not city_trips(x) and not is_transit(x))
    E['year'] = {'y': Y, 'countries': len(yc), 'trips': len(ty), 'new': sum(t['nw'] for t in ty), 'cities': sum(len(v) for v in yc.values())}
    E['list'] = L
    return E

def plural(n, a, b, c):
    n = abs(n) % 100
    return c if 10 < n < 20 else b if 1 < n % 10 < 5 else a if n % 10 == 1 else c

def road_text(R):
    return f"{R['k']} {plural(R['k'], 'год', 'года', 'лет')} в пути из {R['span']} · с {R['y0']}" if R else None

if __name__ == '__main__':
    E = expect(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else None)
    print({k: v for k, v in E.items() if k != 'list'}); print('лет в пути:', road_text(E['road']))
