#!/usr/bin/env python3
# Рельеф 2c (В8): сборка img/hl6.webp 4096×2048 (RGB lossless) из ETOPO 2022 30″ (усреднённая сетка 8192×4096, метры, int16).
#   R — код высоты V51:  n = R − 128,  h = n·|n|·(n < 0 ? 11500/16384 : 9000/16129)  (высоты усреднены в метрах 8192 → 4096);
#   G — крупная отмывка «Б: тени долин» (REPORT рельефа 2б, v261), посчитанная на сетке 8192 и уменьшенная до 4096
#       (мелкие хребты сохраняются); в воде (шаг 3, «дно океана») — отмывка дна тем же светом, σ 4 px, вдвое слабее суши
#       (хребты, желоба, край шельфа); полоса −100…−20 м — смешение суши и дна;
#   B — огни городов: копия из hl5.
# Запуск (≈15 с, 2 ядра, ~2 ГБ):  python3 -I tools/relief/gen_hl6.py <etopo_8192x4096_i16.npy> <hl5.webp> <out hl6.webp> [preview.png] [σ суши=3] [σ дна=7] [ice_mask_8192x4096.png out_ice6.webp]
import sys, time, cv2, numpy as np
t0 = time.time()
src, hl5p, outp = sys.argv[1], sys.argv[2], sys.argv[3]
prev = sys.argv[4] if len(sys.argv) > 4 else None
SIG = float(sys.argv[5]) if len(sys.argv) > 5 else 3.0      # σ размытия высот на сетке 8192 (px; 3 px ≈ 15 км на экваторе; в 2б было 2,5 px@4096 ≈ 24 км)
W, H = 4096, 2048

def enc(h):   # метры → код V51 (0…255, 128 = уровень моря)
    c = np.where(h < 0, 11500. / 16384., 9000. / 16129.)
    n = np.sign(h) * np.sqrt(np.abs(h) / c)
    return np.clip(np.round(n + 128), 0, 255).astype(np.uint8)

def dec(R):
    n = R.astype(np.float32) - 128
    return n * np.abs(n) * np.where(n < 0, 11500. / 16384., 9000. / 16129.).astype(np.float32)

def softclip(s, lim_pos=127., lim_neg=127., knee=.55):
    out = np.zeros_like(s)
    for sign, lim in ((1, lim_pos), (-1, lim_neg)):
        a = knee * lim; m = (s * sign) > 0; v = np.abs(s[m])
        v = np.where(v < a, v, a + (lim - a) * np.tanh((v - a) / (lim - a)))
        out[m] = sign * v
    return out

def hillshade_multi(gx, gy, zf, lights, alt=30.):
    # нормаль с вертикальным преувеличением zf; свет под alt°; hs = max(0, n·l) − sin(alt) (нейтраль плоскости 0)
    nz = 1. / np.sqrt(1 + (gx * zf) ** 2 + (gy * zf) ** 2); nx = -gx * zf * nz; ny = -gy * zf * nz
    ca, sa = np.cos(np.radians(alt)), np.sin(np.radians(alt))
    s = np.zeros_like(gx)
    for az, w in lights:
        lx, ly, lz = np.sin(np.radians(az)) * ca, -np.cos(np.radians(az)) * ca, sa
        s += w * (np.maximum(0, nx * lx + ny * ly + nz * lz) - sa)
    return s

hl5 = cv2.imread(hl5p, cv2.IMREAD_UNCHANGED)                  # BGR: B огни, G отмывка, R высоты
assert hl5.shape == (H, W, 3), hl5.shape
G5 = hl5[..., 1].astype(np.float32) - 128

e8 = np.load(src, mmap_mode='r'); assert e8.shape == (2 * H, 2 * W), e8.shape
h8 = np.asarray(e8, dtype=np.float32)
# --- R: высоты 4096 усреднением метров (как в hl4/hl5: усредняются метры, не коды)
h4 = cv2.resize(h8, (W, H), interpolation=cv2.INTER_AREA)
R = enc(h4)
print('R: h4 range', float(h4.min()), float(h4.max()), 'dec err std', float((dec(R) - h4).std()), 't', round(time.time() - t0, 1), flush=True)

# --- G: отмывка Б на сетке 8192, уменьшение результата до 4096. Суша — по max(h, 0) (без ореолов берег–дно), дно — по min(h, 0)
LIGHTS = [(300, .5), (0, .25), (60, .25)]
def shade8(h, sig):
    hb = cv2.GaussianBlur(h, (0, 0), sig)
    gx = cv2.Sobel(hb, cv2.CV_32F, 1, 0, ksize=3) / 8; gy = cv2.Sobel(hb, cv2.CV_32F, 0, 1, ksize=3) / 8; del hb
    s8 = hillshade_multi(gx, gy, 1 / 75., LIGHTS)             # zf 1/75 на сетке 8192 = 1/150 на 4096 (тот же тангенс)
    del gx, gy
    return cv2.resize(s8, (W, H), interpolation=cv2.INTER_AREA)
hs = shade8(np.maximum(h8, 0), SIG)
SIG_SEA = float(sys.argv[6]) if len(sys.argv) > 6 else 7.0    # дно: σ 7 px ≈ 35 км — зоны разломов хребтов не полосят на k 3 (при 4 px полосили), ETOPO в океане и так грубее
hsea = shade8(np.minimum(h8, 0), SIG_SEA); del h8
land = h4 >= 0
STD0 = 20.7                                                   # σ(G) по суше у hl4 (2б, REPORT п. 2) — калибровка усиления как в 2б
k = 1.5 * STD0 / hs[land].std(); hs *= k
hsea *= k * .5                                                # дно: тот же свет и усиление на м/тексель, вдвое мягче суши
print('G: gain', round(float(k), 1), 'std hs(land)', round(float(hs[land].std()), 2), 'std sea(<-100)', round(float(hsea[h4 < -100].std()), 2), 't', round(time.time() - t0, 1), flush=True)
# затемнение долин (как в 2б, −24): на сетке 4096 по усреднённым высотам
hpos4 = np.maximum(h4, 0)
hb4 = cv2.GaussianBlur(hpos4, (0, 0), 8.); d = hpos4 - hb4
loc = np.sqrt(np.maximum(cv2.GaussianBlur(d * d, (0, 0), 16.), 0)) + 120.
ao = np.clip(-d / np.minimum(500., loc * 1.5), 0, 1)
cw = cv2.GaussianBlur((h4 < 0).astype(np.float32), (0, 0), 8.)
ao *= np.clip(1 - 2.5 * cw, 0, 1)
sB = softclip(hs - 24 * ao, 127, 110)
sS = softclip(hsea, 110, 96)
w = np.clip((h4 + 100) / 80., 0, 1)                           # 1 — суша и мелководье ≥ −20 м; 0 — глубже −100 м (там отмывка дна)
G = np.clip(np.round(128 + w * sB + (1 - w) * sS), 1, 255).astype(np.uint8)
Gf = G.astype(np.float32) - 128
print('G: std land', round(float(Gf[land].std()), 2), 'hl5 std land', round(float(G5[land].std()), 2), 'std sea', round(float(Gf[h4 < -100].std()), 2), 'hl5 std sea', round(float(G5[h4 < -100].std()), 2), flush=True)

out = np.dstack([hl5[..., 0], G, R])                          # BGR для cv2: B огни (копия), G отмывка, R высоты
ok = cv2.imwrite(outp, out, [cv2.IMWRITE_WEBP_QUALITY, 101])   # 101 = lossless
rb = cv2.imread(outp, cv2.IMREAD_UNCHANGED)
print('written', ok, 'lossless roundtrip equal:', np.array_equal(rb, out), 'B unchanged:', np.array_equal(rb[..., 0], hl5[..., 0]),
      'time', round(time.time() - t0, 1), flush=True)
if prev:   # превью G: Европа–Кавказ (10° з. д.…60° в. д., 30…62° с. ш.), было (hl5) / стало
    x0, x1 = int(170 / 360 * W), int(240 / 360 * W); y0, y1 = int(28 / 180 * H), int(60 / 180 * H)
    rows = []
    for name, g in (('hl5', hl5[..., 1]), ('hl6', G)):
        crop = g[y0:y1, x0:x1].copy()
        crop = cv2.resize(crop, None, fx=1.5, fy=1.5, interpolation=cv2.INTER_CUBIC)
        cv2.putText(crop, name, (10, 40), cv2.FONT_HERSHEY_SIMPLEX, 1.2, 255, 2); rows.append(crop)
    cv2.imwrite(prev, np.vstack(rows))

# --- шаг 4 (В8-4): маска льда — отдельный серый WebP img/ice6.webp 2048×1024 (255 = лёд), усреднение 8192 → 2048 = мягкий край.
# Отдельный файл, а не A-канал hl6: при раскодировании WebP с альфой браузер может предумножить RGB на A (Safari — не проверено),
# а при A = 0 почти на всей карте это уничтожило бы высоты в R. В GPU маска подмешивается в A текстуры высот одним проходом (FS_H).
if len(sys.argv) > 7:
    icep, iceout = sys.argv[7], sys.argv[8]
    m = cv2.imread(icep, cv2.IMREAD_UNCHANGED); assert m is not None and m.shape == (2 * H, 2 * W), (icep, None if m is None else m.shape)
    mi = cv2.resize(m.astype(np.float32), (W // 2, H // 2), interpolation=cv2.INTER_AREA)
    mi = np.clip(np.round(mi), 0, 255).astype(np.uint8)
    ok = cv2.imwrite(iceout, mi, [cv2.IMWRITE_WEBP_QUALITY, 101])
    rb = cv2.imread(iceout, cv2.IMREAD_UNCHANGED)
    if rb.ndim == 3: rb = rb[..., 0]
    print('ice written', ok, rb.shape, 'lossless roundtrip equal:', np.array_equal(rb, mi), 'ice share', round(float((mi > 127).mean()), 4), flush=True)
