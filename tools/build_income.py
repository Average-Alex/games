"""Wheelie City: how well off each part of the map is.
  python -I tools/build_income.py <folder>
<folder> holds the US Census Bureau's public files: cb_2022_<state>_tract_500k.zip saved as tr06, tr12, tr32, tr34, tr36.zip
(www2.census.gov/geo/tiger/GENZ2022/shp) and the 2018-2022 American Community Survey table B19013, median household income
by tract, saved as b19013.dat (www2.census.gov/programs-surveys/acs/summary_file/2022/table-based-SF/data/5YRData).
Vancouver's figures below are typed in by hand: rough household incomes in thousands of dollars, neighbourhood by neighbourhood.
Writes wheelie-city/income.js: one letter for each 250 m square, a (poorest) to z (richest), square by square along x, then z."""
import zipfile, sys, struct, math, os, bisect
import numpy as np
from PIL import Image, ImageDraw
SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'wheelie-city', 'income.js')
BOX = {'van': (-123.27, 49.115, -122.88, 49.33), 'la': (-118.498, 33.98, -118.22, 34.13), 'vegas': (-115.25, 36.07, -115.10, 36.20), 'miami': (-80.30, 25.70, -80.12, 25.855), 'nyc': (-74.05, 40.68, -73.90, 40.83)}
STATE = {'la': ['06'], 'vegas': ['32'], 'miami': ['12'], 'nyc': ['36', '34']}
CELL, SUB = 250.0, 5
# places where the figure misleads (student halls have next to no income; the hotel strip on South Beach is not poor to look at; hardly anybody lives round Times Square or by downtown LA's office towers), or where a few blocks are very unlike the rest: lat, lon, metres, thousands
FIX = {'la': [(34.0705, -118.4455, 900, 95), (34.0620, -118.4455, 450, 95), (34.0225, -118.2855, 500, 60), (34.0675, -118.4010, 450, 170), (34.0515, -118.2555, 380, 100)], 'nyc': [(40.7578, -73.9857, 430, 120), (40.8075, -73.9626, 420, 95), (40.7295, -73.9965, 350, 120)], 'vegas': [(36.108, -115.141, 700, 50)], 'miami': [(25.7185, -80.2785, 800, 95), (25.7830, -80.1330, 1100, 78)],
       'van': [(49.2815, -123.0990, 480, 21), (49.2800, -123.0880, 420, 34), (49.2885, -123.1250, 500, 110), (49.2735, -123.1210, 380, 115)]}
VAN = [(49.2468, -123.1617, 92), (49.2807, -123.1165, 84), (49.2375, -123.1855, 142), (49.2645, -123.1310, 88), (49.2764, -123.0667, 74), (49.2778, -123.0407, 92), (49.2469, -123.0727, 90), (49.2237, -123.1596, 122), (49.2170, -123.0376, 92),
  (49.2675, -123.1630, 98), (49.2100, -123.1283, 68), (49.2630, -123.0985, 88), (49.2264, -123.1230, 88), (49.2476, -123.0405, 80), (49.2442, -123.1030, 108), (49.2455, -123.1400, 168), (49.2456, -123.1218, 110), (49.2780, -123.0880, 44), (49.2192, -123.0924, 84), (49.2200, -123.0650, 86),
  (49.2850, -123.1350, 70), (49.2680, -123.2030, 128), (49.2600, -123.2450, 118), (49.3280, -123.1560, 120), (49.3300, -123.1900, 165), (49.3130, -123.0780, 80), (49.3220, -123.0950, 100), (49.3200, -123.0400, 104), (49.3250, -122.9600, 135), (49.2850, -123.0050, 92), (49.2670, -123.0020, 86), (49.2270, -123.0020, 60),
  (49.2100, -122.9550, 66), (49.2420, -122.9700, 98), (49.2640, -122.9600, 100), (49.2780, -122.9150, 82), (49.2060, -122.9110, 76), (49.2230, -122.8950, 96), (49.1860, -122.9450, 100), (49.1680, -123.1370, 58), (49.1700, -123.1900, 98), (49.1400, -123.1700, 96), (49.1250, -123.1850, 102), (49.1450, -123.1300, 80), (49.1500, -123.0600, 92), (49.1900, -123.0800, 88), (49.1450, -122.9100, 92), (49.1900, -122.8850, 58)]

def frame(k):
    a, b, c, d = BOX[k]; clon, clat = (a + c) / 2, (b + d) / 2; kx = 111320.0 * math.cos(math.radians(clat)); kz = 110540.0
    return lambda lon, lat: (-(lon - clon) * kx, (lat - clat) * kz), (c - a) / 2 * kx, (d - b) / 2 * kz

def tracts(st):          # [geoid, rings]
    Z = zipfile.ZipFile(os.path.join(SRC, f'tr{st}.zip')); n = f'cb_2022_{st}_tract_500k'; d, s = Z.read(n + '.dbf'), Z.read(n + '.shp')
    cnt, hl, rl = struct.unpack('<IHH', d[4:12]); F = []; o = 32; at = 1
    while d[o] != 13: F.append((d[o:o + 11].split(b'\0')[0].decode(), at, d[o + 16])); at += d[o + 16]; o += 32
    _, ga, gl = next(f for f in F if f[0] == 'GEOID'); ids = [d[hl + i * rl + ga:hl + i * rl + ga + gl].decode().strip() for i in range(cnt)]
    o, i, out = 100, 0, []
    while o < len(s):
        L = struct.unpack('>i', s[o + 4:o + 8])[0] * 2; r = s[o + 8:o + 8 + L]; o += 8 + L
        if struct.unpack('<i', r[:4])[0] == 5:
            np_, nt = struct.unpack('<ii', r[36:44]); parts = list(struct.unpack(f'<{np_}i', r[44:44 + 4 * np_])) + [nt]; P = np.frombuffer(r, '<f8', nt * 2, 44 + 4 * np_).reshape(-1, 2)
            out.append((ids[i], [P[parts[j]:parts[j + 1]] for j in range(np_)]))
        i += 1
    return out

INC = {}
for l in open(os.path.join(SRC, 'b19013.dat')):
    if l.startswith('1400000US'):
        a = l.split('|'); v = float(a[1] or -1)
        if v > 0: INC[a[0][9:]] = v / 1000
lines = []
for k in BOX:
    P, hx, hz = frame(k); W, H = math.ceil(2 * hx / CELL), math.ceil(2 * hz / CELL); s = SUB / CELL
    px = lambda lon, lat: ((P(lon, lat)[0] + hx) * s, (P(lon, lat)[1] + hz) * s)
    A = np.zeros((H * SUB, W * SUB), np.float32)
    if k == 'van':
        Y, X = np.mgrid[0:H * SUB, 0:W * SUB]; best = np.full(A.shape, 1e9)
        for la, lo, v in VAN: x, y = px(lo, la); d = np.hypot(X - x, Y - y); m = d < best; best[m] = d[m]; A[m] = v
    else:
        im = Image.new('F', (W * SUB, H * SUB)); dr = ImageDraw.Draw(im)
        for st in STATE[k]:
            for gid, rings in tracts(st):
                v = INC.get(gid)
                if not v: continue
                for R in rings:
                    if R[:, 0].max() < BOX[k][0] or R[:, 0].min() > BOX[k][2] or R[:, 1].max() < BOX[k][1] or R[:, 1].min() > BOX[k][3]: continue
                    q = [px(lo, la) for lo, la in R]
                    if len(q) > 2: dr.polygon(q, fill=v)
        A = np.asarray(im).copy()
        for _ in range(4000):          # parks, water and airports take after whoever lives nearest
            z = A == 0
            if not z.any(): break
            B = A.copy()
            for ax, sh in ((0, 1), (0, -1), (1, 1), (1, -1)):
                r = np.roll(A, sh, ax); m = (B == 0) & (r > 0); B[m] = r[m]
            A = B
    Y, X = np.mgrid[0:H * SUB, 0:W * SUB]
    for la, lo, rad, v in FIX.get(k, []): x, y = px(lo, la); A[np.hypot(X - x, Y - y) < rad * s] = v
    lg = np.log(A).reshape(H, SUB, W, SUB).mean((1, 3)); a = np.clip((lg - math.log(26)) / (math.log(175) - math.log(26)), 0, 1); o = np.sort(lg.ravel()); pct = np.searchsorted(o, lg.ravel()).reshape(lg.shape) / lg.size
    v = 0.6 * a + 0.4 * pct; q = np.clip(np.rint(v * 25), 0, 25).astype(int)
    print(k, W, H, 'thousands: low %d middle %d high %d' % tuple(np.exp(np.percentile(lg, [5, 50, 95]))), 'share poor %.2f rich %.2f' % ((v < .32).mean(), (v > .68).mean()))
    lines.append(f"  {k}: [{W}, {H}, {hx:.1f}, {hz:.1f}, '" + ''.join(chr(97 + c) for c in q.ravel()) + "'],")
open(OUT, 'w', newline='\n', encoding='utf8').write("""'use strict';
// Wheelie City — how well off each part of the map is: made by tools/build_income.py, don't edit by hand.
// US cities: median household income by census tract (US Census Bureau, American Community Survey 2018-2022, table B19013;
// public domain). Vancouver: rough figures by neighbourhood. One letter for each 250 m square, a (poorest) to z (richest).
const INCOME = {
""" + '\n'.join(lines) + """
};
// 0 (the poorest streets in town) to 1 (the richest), smoothed from one square to the next
function incomeAt(x, z) {
  const g = INCOME[typeof MAP !== 'undefined' && MAP && MAP.key || cityKey]; if (!g) return 0.5; const [W, H, hx, hz, s] = g;
  const a = Math.min(W - 1.001, Math.max(0, (x + hx) / 250 - 0.5)), b = Math.min(H - 1.001, Math.max(0, (z + hz) / 250 - 0.5)), c = Math.floor(a), r = Math.floor(b), f = a - c, h = b - r, v = (i, j) => s.charCodeAt(j * W + i) - 97;
  return ((v(c, r) * (1 - f) + v(c + 1, r) * f) * (1 - h) + (v(c, r + 1) * (1 - f) + v(c + 1, r + 1) * f) * h) / 25;
}
""")
print(os.path.getsize(OUT), 'bytes')
# a check: known places
import re
src = open(OUT).read()
for k, n, la, lo in [('la', 'Skid Row', 34.0437, -118.2437), ('la', 'Beverly Hills', 34.079, -118.413), ('la', 'Watts side', 33.99, -118.25), ('la', 'Hollywood', 34.1016, -118.3387), ('nyc', 'Upper East Side', 40.776, -73.962), ('nyc', 'Mott Haven', 40.809, -73.922), ('nyc', 'Tribeca', 40.718, -74.009), ('nyc', 'Brownsville way', 40.69, -73.91), ('miami', 'Overtown', 25.787, -80.201), ('miami', 'Coral Gables', 25.70, -80.27), ('miami', 'South Beach', 25.781, -80.131), ('miami', 'Liberty City', 25.83, -80.225), ('vegas', 'Strip', 36.1147, -115.1728), ('vegas', 'Naked City', 36.150, -115.155), ('vegas', 'Scotch 80s', 36.158, -115.173), ('van', 'East Hastings', 49.2815, -123.099), ('van', 'Shaughnessy', 49.2455, -123.14), ('van', 'Granville', 49.2833, -123.1207)]:
    m = re.search(rf"{k}: \[(\d+), (\d+), ([\d.]+), ([\d.]+), '(\w+)'", src); W = int(m[1]); P, hx, hz = frame(k); x, z = P(lo, la); c, r = int((x + hx) / CELL), int((z + hz) / CELL); print(f'  {n}: {(ord(m[5][r * W + c]) - 97) / 25:.2f}', end='')
print()
