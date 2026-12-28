"""Download and prepare the photo textures and skies used by Wheelie City (all CC0).

Sources: Poly Haven (polyhaven.com) and ambientCG (ambientcg.com), both CC0 / public domain.
Output: wheelie-city/assets/tex/<name>_{c,n,r,e}.jpg (colour, normal (OpenGL), roughness, night emission)
        wheelie-city/assets/tex/<name>_m.jpg (packed: red = ambient occlusion, green = roughness, blue = metalness,
        or, for the surfaces in RELIEF, blue = height, white the highest: their depth is drawn from it)
        wear_w.jpg, grime_w.jpg, folds_n.jpg: drawn by this script (cracks, patches, oil; drips, gum, scratches; cloth folds)
        wheelie-city/assets/sky/<name>.jpg (equirectangular, tone mapped from the HDR) + sky.json (sun direction)

  games-tools-venv/Scripts/python.exe tools/fetch_assets.py
"""
import io, json, os, sys, urllib.request, zipfile
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'wheelie-city', 'assets')
CACHE = os.path.join(os.path.expanduser('~'), 'games-osm', 'asset-cache')
UA = {'User-Agent': 'Mozilla/5.0 (texture download script)'}

# name: (source, id, size, maps). maps: c colour, n normal, r roughness, m packed occlusion + roughness + metalness
TEXTURES = {
    'asphalt':   ('acg', 'Asphalt031', 1024, 'cnrm'),
    'sidewalk':  ('ph', 'concrete_pavement_02', 1024, 'cnrm'),
    'grass':     ('acg', 'Grass004', 1024, 'cn'),
    'brickwall': ('ph', 'brick_wall_001', 1024, 'cnm'),
    'plaster':   ('ph', 'plastered_wall_02', 1024, 'cnm'),
    'stucco':    ('ph', 'white_stucco', 1024, 'cnm'),          # the outside of houses and blocks (facades.js)
    'siding':    ('ph', 'exterior_wall_cladding_03', 1024, 'cnm'),
    'concwall':  ('ph', 'concrete_wall_008', 1024, 'cnm'),
    'corrugated': ('ph', 'corrugated_iron', 1024, 'cnm'),
    'roofgravel': ('ph', 'gravel_floor_02', 1024, 'cnm'),
    'rooftiles': ('ph', 'grey_roof_tiles', 1024, 'cnm'),
    'bark':      ('ph', 'bark_brown_02', 512, 'cnm'),
    'palmbark':  ('ph', 'palm_bark', 512, 'cnm'),
    'leaves1':   ('acg', 'LeafSet009', 1024, 'c'),
    'leaves2':   ('acg', 'LeafSet010', 1024, 'c'),
    'glass1':    ('acg', 'Facade001', 1024, 'cnr'),
    'glass2':    ('acg', 'Facade005', 1024, 'cnr'),
    'office':    ('acg', 'Facade006', 1024, 'cnr'),
    'tower':     ('acg', 'Facade019A', 1024, 'cnr'),
    'brickt':    ('acg', 'Facade018A', 1024, 'cnr'),
    'brickt2':   ('acg', 'Facade020A', 1024, 'cn'),
    'denim':     ('ph', 'denim_fabric', 512, 'cnm'),
    'jersey':    ('ph', 'cotton_jersey', 512, 'cnm'),
    'leather':   ('ph', 'fabric_leather_02', 512, 'cnm'),
    'rubber':    ('ph', 'rubber_tiles', 512, 'n'),
    'concrete':  ('ph', 'concrete_floor_02', 1024, 'cnm'),
    'paintmetal': ('ph', 'green_metal_rust', 1024, 'cnm'),
    'wood':      ('ph', 'weathered_planks', 1024, 'cnm'),
    'dirt':      ('ph', 'dirt_floor', 1024, 'cnm'),
}
# Night windows for the brick/concrete towers: the lit ("B") photo minus the daytime ("A") photo
NIGHT = {'tower': 'Facade019B', 'brickt': 'Facade018B', 'brickt2': 'Facade020B'}

SKIES = {
    'clear_van': 'kloofendal_48d_partly_cloudy_puresky',
    'cloudy': 'kloofendal_overcast_puresky',
    'storm': 'overcast_soil_puresky',
    'mist': 'kloofendal_misty_morning_puresky',
    'sunset_la': 'qwantani_sunset_puresky',
    'night_vegas': 'qwantani_night_puresky',
    'clear_miami': 'sunflowers_puresky',         # deep blue with fair-weather clouds, the sun well up
    'dusk_nyc': 'qwantani_dusk_2_puresky',
    'day_la': 'qwantani_afternoon_puresky',      # LA in the daytime: clear blue, the sun well up
    'day_vegas': 'qwantani_noon_puresky',        # desert noon
    'day_nyc': 'kloofendal_43d_clear_puresky',   # a clear midday

}


# indoors (loaded the first time you walk into a building: rooms.js): colour, bumps, and shade + roughness + height packed
INDOOR = {
    'in_planks': 'laminate_floor_02', 'in_oak': 'wood_floor', 'in_tiles': 'large_floor_tiles_02', 'in_vinyl': 'old_linoleum_flooring_01', 'in_checker': 'checkered_pavement_tiles',
    'in_marble': 'marble_01', 'in_carpet': 'dirty_carpet', 'in_terrazzo': 'terrazzo_tiles', 'in_wall': 'painted_plaster_wall', 'in_panel': 'dark_paneled_wood', 'in_ceiling': 'ceiling_interior', 'in_wtile': 'square_tiled_wall',
}
# the ground outdoors is a blend of these, kept as light and dark only (the land's own colour comes from the map): one
# picture with rock in the red, sand in the green, gravel in the blue; and one more with forest floor, cracked earth and scree
GROUND = {'splat1': ('rock_face_03', 'coast_sand_01', 'gravel_floor_03'), 'splat2': ('forrest_ground_01', 'brown_mud_dry', 'rocks_ground_02')}


# surfaces with real depth (materials.js, DEPTHS): their height goes in the blue of the packed map
RELIEF = ('sidewalk', 'brickwall', 'siding', 'concwall', 'plaster', 'stucco', 'corrugated', 'roofgravel', 'wood', 'bark', 'palmbark')


def get(url):
    os.makedirs(CACHE, exist_ok=True)
    fn = os.path.join(CACHE, url.replace('://', '_').replace('/', '_').replace('?', '_').replace('=', '_')[-150:])
    if os.path.exists(fn):
        return open(fn, 'rb').read()
    print('  get', url, flush=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
        d = r.read()
    open(fn, 'wb').write(d)
    return d


def height(img, size):
    a = np.asarray(img.convert('L') if img.mode == 'RGB' else img).astype(np.float32)
    lo, hi = np.percentile(a, 1), np.percentile(a, 99)
    return Image.fromarray(np.clip((a - lo) / max(hi - lo, 1) * 255, 0, 255).astype(np.uint8)).resize((size, size), Image.LANCZOS)


def save(img, name, size, q=84, sub=-1):
    img = img.convert('RGB')
    if img.size != (size, size):
        img = img.resize((size, size), Image.LANCZOS)
    img.save(os.path.join(ROOT, 'tex', name + '.jpg'), quality=q, optimize=True, progressive=True, subsampling=sub)


def acg_maps(aid, res='1K'):
    z = zipfile.ZipFile(io.BytesIO(get(f'https://ambientcg.com/get?file={aid}_{res}-JPG.zip')))
    out = {}
    for n in z.namelist():
        u = n.upper()
        for key, tag in (('c', '_COLOR'), ('n', '_NORMALGL'), ('r', '_ROUGHNESS'), ('o', '_OPACITY'), ('a', '_AMBIENTOCCLUSION'), ('t', '_METALNESS')):
            if tag in u and (u.endswith('.JPG') or u.endswith('.PNG')):
                out[key] = Image.open(io.BytesIO(z.read(n)))
    return out


def ph_maps(pid):
    files = json.loads(get(f'https://api.polyhaven.com/files/{pid}'))
    out = {}
    for key, names in (('c', ('Diffuse', 'diff')), ('n', ('nor_gl',)), ('r', ('Rough', 'rough')), ('m', ('arm', 'ARM')), ('h', ('Displacement',))):
        for nm in names:
            if nm in files:
                res = '1k' if '1k' in files[nm] else sorted(files[nm])[0]
                out[key] = Image.open(io.BytesIO(get(files[nm][res]['jpg']['url'])))
                break
    return out


def textures(only=None):
    os.makedirs(os.path.join(ROOT, 'tex'), exist_ok=True)
    for name, (src, aid, size, maps) in TEXTURES.items():
        if only and name not in only:
            continue
        print(name, aid, flush=True)
        m = acg_maps(aid) if src == 'acg' else ph_maps(aid)
        if 'm' in maps and 'm' not in m and 'r' in m:            # (no packed map to download: pack the separate ones)
            g = lambda k, v: m[k].convert('L').resize((size, size), Image.LANCZOS) if k in m else Image.new('L', (size, size), v)
            m['m'] = Image.merge('RGB', (g('a', 255), g('r', 200), g('t', 0)))
        if name in RELIEF and 'm' in m and 'h' in m:
            r, g_, _ = m['m'].convert('RGB').resize((size, size), Image.LANCZOS).split()
            save(Image.merge('RGB', (r, g_, height(m['h'], size))), f'{name}_m', size, 82, 0)      # (blue at full sharpness)
            maps = maps.replace('m', '')
        for k in maps:
            if k not in m:
                print('   missing map', k); continue
            img = m[k]
            if name.startswith('leaves') and k == 'c':
                # leaf atlas: keep the opacity in a PNG so leaves can be cut out
                op = m.get('o')
                rgba = img.convert('RGB').resize((size, size), Image.LANCZOS)
                a = (op.convert('L') if op else img.convert('L').point(lambda v: 255 if v > 12 else 0)).resize((size, size), Image.LANCZOS)
                rgba.putalpha(a)
                rgba.save(os.path.join(ROOT, 'tex', f'{name}_c.png'), optimize=True)
                continue
            save(img, f'{name}_{k}', size, 80 if k != 'c' else 84)
        if name in NIGHT:
            a = np.asarray(m['c'].convert('RGB').resize((size, size), Image.LANCZOS)).astype(np.float32)
            b = np.asarray(acg_maps(NIGHT[name])['c'].convert('RGB').resize((size, size), Image.LANCZOS)).astype(np.float32)
            lum = lambda x: x[..., 0] * 0.3 + x[..., 1] * 0.59 + x[..., 2] * 0.11
            k_ = np.clip((lum(b) - lum(a) - 18) / 60, 0, 1)[..., None]
            e = np.clip(b * k_ * 1.25, 0, 255).astype(np.uint8)
            save(Image.fromarray(e), f'{name}_e', size, 80)


def indoor():
    for name, pid in INDOOR.items():
        print(name, pid, flush=True); m = ph_maps(pid)
        save(m['c'], name + '_c', 1024, 80); save(m['n'], name + '_n', 1024, 76)
        r, g, _ = m['m'].convert('RGB').resize((512, 512), Image.LANCZOS).split(); save(Image.merge('RGB', (r, g, height(m['h'], 512) if 'h' in m else r)), name + '_m', 512, 80, 0)


def ground():
    for name, ids in GROUND.items():
        ch = []
        for pid in ids:
            a = np.asarray(ph_maps(pid)['c'].convert('L').resize((1024, 1024), Image.LANCZOS)).astype(np.float32); lo, hi = np.percentile(a, 0.5), np.percentile(a, 99.5)
            a = (a - a.mean()) / max(hi - lo, 1) * 235 + 128; ch.append(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)))
        save(Image.merge('RGB', ch), name + '_w', 1024, 80, 0)


def tile_noise(S, n, rng):
    """Smooth value noise that tiles: an n x n grid of random numbers, S x S pixels."""
    g = rng.random((n, n)); p = np.arange(S) * n / S; i = p.astype(int); f = p - i; f = f * f * (3 - 2 * f); j = (i + 1) % n
    a = g[np.ix_(i, i)] * (1 - f) + g[np.ix_(i, j)] * f; b = g[np.ix_(j, i)] * (1 - f) + g[np.ix_(j, j)] * f
    return a * (1 - f[:, None]) + b * f[:, None]


def fbm(S, n, rng, octs=5, gain=0.5):
    out = np.zeros((S, S)); amp = 1.0; tot = 0.0
    for _ in range(octs):
        if n > S // 2: break
        out += tile_noise(S, n, rng) * amp; tot += amp; amp *= gain; n *= 2
    return out / tot


def drawn():
    """Our own wear textures, all seamless. wear: red cracks, green repair patches, blue oil and stains (20 m across).
    grime: red rain streaks, green gum and spatter, blue scratches. folds: a normal map of creased cloth."""
    from PIL import ImageDraw, ImageFilter
    rng = np.random.default_rng(7); S = 2048

    def layer(draw_fn, blur=0):
        im = Image.new('L', (S, S), 0); d = ImageDraw.Draw(im); draw_fn(d)
        return im
    def wrapd(d, pts, w, v):
        for ox in (-S, 0, S):
            for oy in (-S, 0, S): d.line([(x + ox, y + oy) for x, y in pts], fill=v, width=w)
    def crack(d, x, y, a, n, w, depth=0):
        pts = [(x, y)]; a0 = a
        for k in range(n):
            a += rng.normal(0, 0.32) + (a0 - a) * 0.22;      # (wanders, but keeps going the way it set out)
            st = rng.uniform(5, 15); x += np.cos(a) * st; y += np.sin(a) * st; pts.append((x, y))
            if depth < 2 and rng.random() < 0.07: crack(d, x, y, a + rng.choice([-1, 1]) * rng.uniform(0.6, 1.4), int(n * rng.uniform(0.2, 0.5)), max(1, w - 1), depth + 1)
        wrapd(d, pts, w, int(rng.uniform(170, 255)))
    def cracks(d):
        for _ in range(16): crack(d, *rng.uniform(0, S, 2), rng.uniform(0, 6.28), int(rng.integers(30, 120)), int(rng.integers(2, 4)))
        # crazed ("alligator") areas: a net of small cracks
        for _ in range(4):
            cx, cy = rng.uniform(0, S, 2); P = rng.normal(0, 95, (90, 2)) + (cx, cy)
            for i, p in enumerate(P):
                o = np.argsort(((P - p) ** 2).sum(1))[1:4]
                for q in o: wrapd(d, [tuple(p), tuple((p + P[q]) / 2 + rng.normal(0, 4, 2)), tuple(P[q])], 2, int(rng.uniform(110, 220)))
    c = np.asarray(layer(cracks).filter(ImageFilter.GaussianBlur(0.7))).astype(float) / 255
    c = np.clip(c * 1.5 * (0.55 + 0.9 * fbm(S, 16, rng)), 0, 1)
    pat = np.zeros((S, S)); yy, xx = np.mgrid[0:S, 0:S]; wob = (fbm(S, 32, rng) - 0.5) * 16
    for _ in range(7):
        cx, cy = rng.uniform(0, S, 2); hw, hh = rng.uniform(45, 200), rng.uniform(40, 130)
        dx = np.abs((xx - cx + S / 2) % S - S / 2) - hw + wob; dy = np.abs((yy - cy + S / 2) % S - S / 2) - hh + wob
        q = np.maximum(dx, dy); inside = np.clip(-q / 3, 0, 1); seam = np.exp(-(q / 4) ** 2)
        v = rng.uniform(0.35, 0.65); pat = np.maximum(pat, inside * v); c = np.maximum(c, seam * 0.55)
    oil = np.zeros((S, S)); bl = fbm(S, 24, rng)
    for _ in range(46):
        cx, cy = rng.uniform(0, S, 2); r0 = rng.uniform(5, 16) if rng.random() < 0.7 else rng.uniform(25, 62)
        d = np.hypot((xx - cx + S / 2) % S - S / 2, (yy - cy + S / 2) % S - S / 2) + (bl - 0.5) * r0 * 1.8
        oil = np.maximum(oil, np.clip((r0 - d) / (r0 * 0.6), 0, 1) * rng.uniform(0.35, 0.95))
    oil = np.maximum(oil, np.clip((fbm(S, 5, rng) - 0.56) * 2.2, 0, 0.35))
    im = Image.fromarray((np.dstack([c, pat, oil]).clip(0, 1) * 255).astype(np.uint8))
    im.save(os.path.join(ROOT, 'tex', 'wear_w.jpg'), quality=82, optimize=True, progressive=True)

    S = 1024; rng = np.random.default_rng(11); yy, xx = np.mgrid[0:S, 0:S]
    drip = np.zeros((S, S))
    for _ in range(170):          # rain streaks: start somewhere, run down, fade
        x0, y0, L, w = rng.uniform(0, S), rng.uniform(0, S), rng.uniform(80, 620), rng.uniform(1.5, 9)
        dy = (yy - y0) % S; wx = x0 + (tile_noise(S, 8, rng) - 0.5)[:, :1] * 10
        drip = np.maximum(drip, np.exp(-(((xx - wx + S / 2) % S - S / 2) / w) ** 2) * np.clip(1 - dy / L, 0, 1) * rng.uniform(0.2, 0.8))
    drip = np.clip(drip * (0.5 + fbm(S, 32, rng)), 0, 1)
    gum = np.zeros((S, S)); wob = (fbm(S, 64, rng) - 0.5) * 7
    for _ in range(90):
        cx, cy, r0 = rng.uniform(0, S), rng.uniform(0, S), rng.uniform(2.2, 6.5)
        d = np.hypot((xx - cx + S / 2) % S - S / 2, (yy - cy + S / 2) % S - S / 2) + wob * r0 / 7
        gum = np.maximum(gum, np.clip((r0 - d) / 1.5, 0, 1) * rng.uniform(0.4, 1))
    sc = Image.new('L', (S, S), 0); d = ImageDraw.Draw(sc)
    for _ in range(260):
        x, y, a, L = rng.uniform(0, S), rng.uniform(0, S), rng.normal(0.4, 0.7), rng.exponential(70) + 8
        for ox in (-S, 0, S):
            for oy in (-S, 0, S): d.line([(x + ox, y + oy), (x + ox + np.cos(a) * L, y + oy + np.sin(a) * L)], fill=int(rng.uniform(50, 230)), width=1)
    im = Image.fromarray((np.dstack([drip, gum, np.asarray(sc) / 255.0]).clip(0, 1) * 255).astype(np.uint8))
    im.save(os.path.join(ROOT, 'tex', 'grime_w.jpg'), quality=84, optimize=True, progressive=True)


def folds():
    """Cloth folds: long soft creases, bent by noise, as a normal map."""
    S = 512; rng = np.random.default_rng(23); w1 = fbm(S, 3, rng, 3); w2 = fbm(S, 4, rng, 3); yy, xx = np.mgrid[0:S, 0:S] / S * 2 * np.pi
    h = sum(a * (1 - np.abs(np.sin((xx * kx + yy * ky) / 2 * 2 / 2 + 5.5 * w1 + ph))) ** 2 for a, kx, ky, ph in ((1.0, 2, 1, 0), (0.8, -1, 3, 1.3), (0.5, 4, 2, 2.1))) * (0.35 + 1.1 * w2)
    h = sum(np.roll(np.roll(h, i, 0), j, 1) for i in range(-2, 3) for j in range(-2, 3)) / 25 / h.max()
    gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * 14; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 14; n = np.dstack([gx, gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8)).save(os.path.join(ROOT, 'tex', 'folds_n.jpg'), quality=88, optimize=True)


def read_hdr(data):
    """Radiance .hdr (RGBE, new-style RLE) to float32 HxWx3."""
    f = io.BytesIO(data)
    while True:
        line = f.readline().strip()
        if line.startswith(b'-Y'):
            _, h, _, w = line.split(); h, w = int(h), int(w); break
    img = np.zeros((h, w, 4), np.uint8)
    buf = f.read(); p = 0
    for y in range(h):
        if buf[p] == 2 and buf[p + 1] == 2:
            p += 4
            for c in range(4):
                x = 0
                while x < w:
                    n = buf[p]; p += 1
                    if n > 128:
                        n -= 128; img[y, x:x + n, c] = buf[p]; p += 1
                    else:
                        img[y, x:x + n, c] = np.frombuffer(buf[p:p + n], np.uint8); p += n
                    x += n
        else:
            img[y] = np.frombuffer(buf[p:p + w * 4], np.uint8).reshape(w, 4); p += w * 4
    e = img[..., 3].astype(np.int32)
    scale = np.where(e == 0, 0, np.ldexp(1.0, e - 136)).astype(np.float32)
    return img[..., :3].astype(np.float32) * scale[..., None]


SKY_EXPOSE = {'clear_miami': 0.23}         # (less than the usual 0.42: white clouds keep their shape, blue stays deep)

SKY_COLOUR = {'clear_miami': 1.6}        # (a tropical blue)
SKY_DEEP = {'clear_miami': 0.85}


def deepen(x, k):
    """Open sky goes towards blue where the photo has only pale haze; clouds (no blue in them) and the sun stay white."""
    from PIL import ImageFilter
    H = x.shape[0]; d = np.clip(x[..., 2] - x[..., 0], 0, 1)
    d = np.asarray(Image.fromarray((d * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(H / 700)), np.float32) / 255
    t = np.clip((d - 0.015) / 0.13, 0, 1); t = t * t * (3 - 2 * t)
    el = np.clip((0.5 - (np.arange(H) + 0.5) / H) * 180, 0, 90)[:, None]          # (paler towards the horizon, as it is)
    t = t * (0.35 + 0.65 * np.clip(el / 22, 0, 1)) * (1 - 0.9 * np.clip((x.min(axis=2) - 0.93) / 0.05, 0, 1)) * k
    lum = (x @ np.array([0.2126, 0.7152, 0.0722], np.float32))[..., None]
    blue = np.array([0.36, 0.66, 1.0], np.float32) * (0.45 + 0.55 * lum)
    return x * (1 - t[..., None]) + np.minimum(x, blue) * t[..., None]


def skies():
    os.makedirs(os.path.join(ROOT, 'sky'), exist_ok=True)
    sp = os.path.join(ROOT, 'sky', 'sky.json')
    meta = json.load(open(sp)) if os.path.exists(sp) else {}
    for name, pid in SKIES.items():
        # (only the ones not fetched yet; delete a sky's .jpg to fetch it again)
        if name in meta and os.path.exists(os.path.join(ROOT, 'sky', f'{name}.jpg')): continue
        print(name, pid, flush=True)
        files = json.loads(get(f'https://api.polyhaven.com/files/{pid}'))
        hdr = read_hdr(get(files['hdri']['4k']['hdr']['url']))
        H, W, _ = hdr.shape
        # the sun: the brightest spot, found on a blurred luminance to skip single hot pixels
        lum = hdr[..., 0] * 0.2126 + hdr[..., 1] * 0.7152 + hdr[..., 2] * 0.0722
        small = lum[: H // 2].reshape(H // 16, 8, W // 8, 8).mean(axis=(1, 3))
        sy, sx = np.unravel_index(np.argmax(small), small.shape)
        u = (sx + 0.5) / small.shape[1]; v = (sy + 0.5) / (H // 8)
        # same convention as three.js equirectUv: u = atan(z, x) / 2pi + 0.5, v (from the top) = 0.5 - elevation / pi
        az = (u - 0.5) * 2 * np.pi; el = (0.5 - v) * np.pi
        sun = [float(np.cos(az) * np.cos(el)), float(np.sin(el)), float(np.sin(az) * np.cos(el))]
        peak = float(np.percentile(lum[: H // 2], 99.9))
        # tone map for display: exposure so the sky (not the sun) sits mid-high, then filmic curve, then sRGB
        med = float(np.median(lum[: H // 2])) or 1e-3
        x = hdr * (SKY_EXPOSE.get(name, 0.42) / med)
        a, b, c, d, e_ = 2.51, 0.03, 2.43, 0.59, 0.14
        x = np.clip((x * (a * x + b)) / (x * (c * x + d) + e_), 0, 1)
        x = np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)
        x = np.clip(x, 0, 1); g = x @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        x = g[..., None] + (x - g[..., None]) * SKY_COLOUR.get(name, 1.0)
        if name in SKY_DEEP: x = deepen(np.clip(x, 0, 1).astype(np.float32), SKY_DEEP[name])
        img = Image.fromarray((np.clip(x, 0, 1) * 255).astype(np.uint8))
        img = img.resize((4096, 2048), Image.LANCZOS)
        img.save(os.path.join(ROOT, 'sky', f'{name}.jpg'), quality=86, optimize=True, progressive=True)
        meta[name] = {'sun': [round(s, 4) for s in sun], 'peak': round(peak / med, 1), 'src': pid}
        print('   sun', meta[name]['sun'], 'contrast', meta[name]['peak'], flush=True)
    json.dump(meta, open(os.path.join(ROOT, 'sky', 'sky.json'), 'w'), indent=1)


def averages():
    """Average colour (sRGB 0-1) of each colour texture and the horizon colour of each sky, so the game doesn't
    have to read pixels back from the GPU at load (slow on low-end machines)."""
    out = {}
    tdir = os.path.join(ROOT, 'tex')
    for fn in sorted(os.listdir(tdir)):
        if fn.endswith('_c.jpg') or fn.endswith('_c.png'):
            a = np.asarray(Image.open(os.path.join(tdir, fn)).convert('RGB').resize((16, 16), Image.BOX)) / 255.0
            out[fn.rsplit('.', 1)[0]] = [round(float(v), 4) for v in a.reshape(-1, 3).mean(0)]
    json.dump(out, open(os.path.join(tdir, 'avg.json'), 'w'), indent=0)
    sp = os.path.join(ROOT, 'sky', 'sky.json')
    if os.path.exists(sp):
        meta = json.load(open(sp))
        for name in meta:
            a = np.asarray(Image.open(os.path.join(ROOT, 'sky', name + '.jpg')).convert('RGB').resize((64, 32), Image.BOX)) / 255.0
            meta[name]['horizon'] = [round(float(v), 4) for v in a[13:16].reshape(-1, 3).mean(0)]
        json.dump(meta, open(sp, 'w'), indent=1)


if __name__ == '__main__':
    what = sys.argv[1:] or ['textures', 'skies']
    if 'textures' in what: textures(); drawn(); folds()
    if 'relief' in what: textures(RELIEF)
    if 'stucco' in what: textures(('stucco',))
    if 'indoor' in what: indoor()
    if 'ground' in what: ground()
    if 'drawn' in what: drawn(); folds()
    if 'folds' in what: folds()
    if 'skies' in what: skies()
    averages()
