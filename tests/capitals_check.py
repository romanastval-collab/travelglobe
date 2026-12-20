#!/usr/bin/env python3
"""v90: проверка data/capitals.json (капля страны на «Странах» стоит в столице).

- для каждой страны и территории каталога (data/catalog.json, поле catalog) есть запись;
- точка столицы лежит внутри контура своей страны в data/borders-hi.json (тот же «точка в полигоне»,
  что globe.countryAt: у пересекающихся контуров побеждает меньший) или ближе 15 км к нему — для прибрежных и островных;
- у территорий без контура (Ватикан, Гибралтар, Реюньон…) — только запись и разумные координаты.
Без сети, ~1 с. Запуск: python3 tests/capitals_check.py
"""
import json, math, os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
NEAR_KM = 15
NO_CAPITAL = {'AQ', 'UM'}   # null допустим: столицы нет — капля по старому правилу
# в контурах нет острова со столицей — допускаем расстояние до ближайшего острова страны (км)
STRICT = {'CY', 'XC'}   # v347: столица на суше у спорной границы (Никосия) — строго внутри своего контура, без допусков
GAPS = {'PN': 260, 'TC': 70}   # Питкэрн: в контуре только о-в Хендерсон; Тёркс и Кайкос: нет Гранд-Терка (Кокберн-Таун)


def rd(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return json.load(f)


def prep(raw):
    out = {}
    for id_, rings in raw.items():
        rs = []
        for flat in rings:
            n = len(flat) // 2
            xs, ys = flat[0::2], flat[1::2]
            wrap = any(abs(xs[i] - xs[i - 1]) > 180 for i in range(1, n))   # как prepareRings: контур через антимеридиан
            if wrap:
                xs = [x + 360 if x < 0 else x for x in xs]
            a = 0.0
            for i in range(n):
                j = i - 1
                a += (xs[j] - xs[i]) * (ys[j] + ys[i])
            area = abs(a / 2) * math.cos(math.radians((min(ys) + max(ys)) / 2))
            rs.append({'xs': xs, 'ys': ys, 'wrap': wrap, 'bbox': (min(xs), min(ys), max(xs), max(ys)), 'area': area})
        out[id_] = rs
    return out


def in_ring(lon, lat, xs, ys):
    inside, n, j = False, len(xs), len(xs) - 1
    for i in range(n):
        if (ys[i] > lat) != (ys[j] > lat) and lon < (xs[j] - xs[i]) * (lat - ys[i]) / (ys[j] - ys[i]) + xs[i]:
            inside = not inside
        j = i
    return inside


def country_at(B, lon, lat):
    best, ba = None, float('inf')
    for id_, rs in B.items():
        for r in rs:
            L = lon + 360 if r['wrap'] and lon < 0 else lon
            b = r['bbox']
            if L < b[0] or L > b[2] or lat < b[1] or lat > b[3]:
                continue
            if r['area'] < ba and in_ring(L, lat, r['xs'], r['ys']):
                best, ba = id_, r['area']
    return best


def seg_km(lat, lon, rs):
    """Наименьшее расстояние (км) от точки до контуров страны — в локальной равнопромежуточной проекции."""
    kx, ky = 111.32 * math.cos(math.radians(lat)), 110.57
    best = float('inf')
    for r in rs:
        L = lon + 360 if r['wrap'] and lon < 0 else lon
        b = r['bbox']
        if L < b[0] - 3 or L > b[2] + 3 or lat < b[1] - 3 or lat > b[3] + 3:
            continue
        xs, ys, n = r['xs'], r['ys'], len(r['xs'])
        for i in range(n):
            ax, ay = (xs[i - 1] - L) * kx, (ys[i - 1] - lat) * ky
            bx, by = (xs[i] - L) * kx, (ys[i] - lat) * ky
            dx, dy = bx - ax, by - ay
            t = 0 if dx == dy == 0 else max(0, min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy)))
            d = math.hypot(ax + t * dx, ay + t * dy)
            if d < best:
                best = d
    return best


def main():
    cat = rd('data/catalog.json')['catalog']
    caps = rd('data/capitals.json')
    raw = rd('data/borders-hi.json')
    # v347 (было v330 в ветке; Роман: Северный Кипр — «Отдельная территория»): контур спорной земли под своим ключом (NCY) — к стране из DISPUTED_AS
    # в js/fields.js (как prepareRings в приложении); null — земля без страны
    with open(os.path.join(ROOT, 'js/fields.js'), encoding='utf-8') as f:
        m = re.search(r"export const DISPUTED_AS = \{([^}]*)\}", f.read())
    for k, v in re.findall(r"(\w+): (null|'\d+')", m.group(1) if m else ''):
        rings = raw.pop(k, [])
        if v != 'null': raw[v.strip("'")] = raw.get(v.strip("'"), []) + rings
    B = prep(raw)
    bad, ok, skip = [], 0, []
    keys = {k for k in caps if not k.startswith('_')}
    iso = {c[0] for c in cat}
    for k in sorted(keys - iso):
        bad.append(f'{k}: нет в каталоге')
    for iso2, num, name, *_ in cat:
        if iso2 not in caps:
            bad.append(f'{iso2} {name}: нет записи')
            continue
        v = caps[iso2]
        if v is None:
            if iso2 not in NO_CAPITAL:
                bad.append(f'{iso2} {name}: null')
            continue
        if not (isinstance(v, list) and len(v) == 2 and -90 <= v[0] <= 90 and -180 <= v[1] <= 180):
            bad.append(f'{iso2} {name}: плохие координаты {v}')
            continue
        lat, lon = v
        if num not in B:
            skip.append(iso2)
            continue
        hit = country_at(B, lon, lat)
        if hit == num:
            ok += 1
            continue
        if iso2 in STRICT:   # v347 (было v330 в ветке; приёмка): столица Кипра лежала в Северном Кипре в 0,6 км от своего контура — допуск её пропускал
            bad.append(f'{iso2} {name}: {lat},{lon} — попадает в {hit}, а должна лежать строго в своём контуре')
            continue
        d = seg_km(lat, lon, B[num])
        if d <= max(NEAR_KM, GAPS.get(iso2, 0)) and (hit is None or d <= 3):   # у берега — в море рядом; на границе с соседом — не дальше 3 км
            ok += 1
            continue
        bad.append(f'{iso2} {name}: {lat},{lon} — попадает в {hit}, до своего контура {d:.1f} км')
    for b in bad:
        print('FAIL', b)
    print(f'ok {ok}, без контура {len(skip)} ({" ".join(skip)}), ошибок {len(bad)}')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
