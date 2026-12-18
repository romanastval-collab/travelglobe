# v313 (план глобуса п. 11, Роман 18.12: «да»): перепечка отмывки суши в блоках полей L1/L2 из ETOPO 2022 30″ — без «камуфляжа».
# Раньше в Альпах ≈ 60 % суши выходило за предел шейдера (rlf: −32…+54 от 128) → плоские пятна. Теперь: многонаправленный свет
# (СЗ .55, З .2, С .15, ЮЗ .1), масштаб — по старой отмывке на пологих местах (контраст равнин тот же), крутые склоны мягко
# сжимаются tanh в пределы шейдера (тень −30, свет +50): градиент внутри склона остаётся. Вода и озёра — байт в байт прежние.
# Запуск: python3 bake_fv.py <папка полей (старые img/fv)> <папка высот L?_x_y.npy> <выход> [качество WebP]
# Высоты L1_x_y / L2_x_y (int16, 2064², поля 8 px) — вырезка из ETOPO_2022_v1_30s_N90W180_surface.tif (сетка 30″), блоки по blocks.json
import sys, os, io, json, numpy as np
from PIL import Image
FV, EL, OUT = sys.argv[1], sys.argv[2], sys.argv[3]; Q = int(sys.argv[4]) if len(sys.argv) > 4 else 82
os.makedirs(OUT, exist_ok=True)
B = json.load(open(os.path.join(FV, 'blocks.json')))
M, N = 8, 2048
AZ = [(315, .55), (270, .20), (0, .15), (225, .10)]
def blur(a, s=.6):
    r = int(np.ceil(3 * s)); x = np.arange(-r, r + 1); k = np.exp(-x * x / (2 * s * s)); k /= k.sum()
    a = sum(k[i] * np.roll(a, i - r, 0) for i in range(len(k))); return sum(k[i] * np.roll(a, i - r, 1) for i in range(len(k)))
def shade(z, deg, lat0):
    z = blur(z.astype(np.float32))
    dy = deg / N * 111320.0
    lat = lat0 - (np.arange(N + 2 * M) - M + .5) * deg / N
    dx = (dy * np.cos(np.radians(np.clip(lat, -89.9, 89.9))))[:, None]
    gx = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / (2 * dx)          # к востоку
    gy = (np.roll(z, 1, 0) - np.roll(z, -1, 0)) / (2 * dy)          # к северу (строка 0 — север)
    r = np.zeros_like(z)
    for az, w in AZ:
        a = np.radians(az); r += w * (gx * np.sin(a) + gy * np.cos(a))   # склон к свету — плюс
    return r[M:M + N, M:M + N]
def tone(v, P=50., Q_=30.):
    return np.where(v >= 0, P * np.tanh(v / P), -Q_ * np.tanh(-v / Q_))
rep = {}
for fn, keys in B['pk'].items():
    if fn == 'base': continue
    kind, deg = ('L2', 20) if fn.startswith('l2_') else ('L1', 60)
    buf = open(os.path.join(FV, fn + '.webp'), 'rb').read(); out = bytearray(); pk = {}
    for key, e in sorted(keys.items(), key=lambda kv: kv[1][0]):
        x, y = map(int, key.split('_'))
        p0 = buf[e[0]:e[0] + e[1]]; p1 = buf[e[2]:e[2] + e[3]]
        A = np.array(Image.open(io.BytesIO(p0)).convert('RGB')); G = np.array(Image.open(io.BytesIO(p1)).convert('L')).astype(np.float32)
        land = (A[..., 0] > 0) & (A[..., 1] < 128)
        z = np.load(os.path.join(EL, f'{kind}_{x}_{y}.npy'))
        r = shade(z, deg, 90 - deg * y)
        old = G - 128; m = land & (np.abs(old) < 22) & (np.abs(r) > 1e-4)
        # масштаб: контраст пологих мест — как у старой отмывки (отношение разбросов; старая шла с другим светом, корреляция слабая)
        a = float(old[m].std() / max(1e-9, r[m].std())) if m.sum() > 5000 else None
        if a is None: a = rep.get(kind, {}).get('a', 400.)   # мало суши — масштаб соседей
        c = float(np.corrcoef(old[m], r[m])[0, 1]) if m.sum() > 5000 else float('nan')
        v = tone(1.35 * a * r)   # +35 % контраста: холмы читаются, горы — мягко в пределах шейдера
        Gn = G.copy(); Gn[land] = np.clip(np.round(128 + v[land]), 1, 254)
        im = Image.fromarray(Gn.astype(np.uint8)).convert('RGB'); bb = io.BytesIO(); im.save(bb, 'WEBP', quality=Q, method=6); p1n = bb.getvalue()
        o0 = len(out); out += p0; o1 = len(out); out += p1n; pk[key] = [o0, len(p0), o1, len(p1n)]
        ol = old[land]; nl = v[land]
        sat = lambda q: float(((q < -32) | (q > 54)).mean()) if q.size else 0.
        rep.setdefault(kind, {})['a'] = a
        print(fn, key, f'a={a:.0f} corr={c:.2f} land={land.mean():.2f} old_sat={sat(ol):.2f} new_sat={sat(nl):.2f} size {len(p1)}→{len(p1n)}', flush=True)
    open(os.path.join(OUT, fn + '.webp'), 'wb').write(out); B['pk'][fn] = pk
json.dump(B, open(os.path.join(OUT, 'blocks.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('done')
