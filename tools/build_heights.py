"""The ground under the streets: a real height grid for each Wheelie City map, so the city has its hills.

The terrain file (build_terrain.py) keeps the city itself flat and only raises the land past the map's edge. This
adds the heights under the map: the same AWS Terrain Tiles (terrarium, zoom 12, so about 25-38 m a pixel), sampled
every 40 m over the map and a little past it (the 'near' imagery box), lightly smoothed so roads don't wobble.
The game eases the land down to the water near shores (so bridges stay level) and lifts everything onto it.

Output: wheelie-city/terrain/<city>_h.js  (WC_HEIGHT(key, meta, base64 gzip Int16 heights in decimetres))

  games-tools-venv/Scripts/python.exe tools/build_heights.py [city ...]
"""
import base64, gzip, json, math, os, sys
import numpy as np
from scipy.ndimage import gaussian_filter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_terrain import CITIES, OUT, mosaic, sampler, dec_terrarium

STEP = 40.0
MARGIN = 0.02          # degrees past the map, as the near imagery


def build(key):
    (lon0, lat0, lon1, lat1), _, relief = CITIES[key]
    clon, clat = (lon0 + lon1) / 2, (lat0 + lat1) / 2
    klon = 111320.0 * math.cos(math.radians(clat)); klat = 110540.0
    gx = lambda lon: -(lon - clon) * klon
    gz = lambda lat: (lat - clat) * klat
    L0, A0, L1, A1 = lon0 - MARGIN, lat0 - MARGIN, lon1 + MARGIN, lat1 + MARGIN
    x0, x1, z0, z1 = gx(L1), gx(L0), gz(A0), gz(A1)
    nx = int(math.ceil((x1 - x0) / STEP)) + 1; nz = int(math.ceil((z1 - z0) / STEP)) + 1
    X = x0 + np.arange(nx) * STEP; Z = z0 + np.arange(nz) * STEP
    XX, ZZ = np.meshgrid(X, Z)
    if relief:
        try:
            img, tx0, ty0, ts = mosaic('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', 12, L0, A0, L1, A1, dec_terrarium); zoom = 12
        except Exception as e:
            print(f'[{key}] zoom 12 failed ({e}); using the cached zoom 11', flush=True)
            img, tx0, ty0, ts = mosaic('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', 11, L0, A0, L1, A1, dec_terrarium); zoom = 11
        H = sampler(img, tx0, ty0, ts, zoom)(clon - XX / klon, clat + ZZ / klat, order=3)
        H = gaussian_filter(np.maximum(H, 0), 2.0)       # (80 m: the raw tiles carry building and tree noise)
    else:
        H = np.zeros_like(XX)
    print(f'[{key}] heights {nx}x{nz} at {STEP:.0f} m, {H.min():.0f}..{H.max():.0f} m', flush=True)
    meta = {'x0': float(X[0]), 'z0': float(Z[0]), 'step': STEP, 'nx': nx, 'nz': nz}
    q = np.clip(np.round(H * 10), 0, 32767).astype('<i2')
    b64 = base64.b64encode(gzip.compress(q.tobytes(), 9)).decode()
    with open(os.path.join(OUT, f'{key}_h.js'), 'w') as f:
        f.write(f'WC_HEIGHT({json.dumps(key)},{json.dumps(meta)},"{b64}");\n')
    print(f'[{key}] {key}_h.js {len(b64) // 1024} KB', flush=True)


if __name__ == '__main__':
    for k in sys.argv[1:] or list(CITIES):
        build(k)
