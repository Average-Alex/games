"""Wheelie City: pack the textures of the downloaded car models into two shared sheets.

  python -I tools/build_car_textures.py <folder with the .glb files> <work folder>

Writes wheelie-city/assets/cars/{cars,trucks}_{c,m}.webp and <work folder>/atlas.json (which cell each picture went to;
tools/build_cars.mjs reads it). _c: colour with transparency; _m: red = shade in the corners, green = roughness, blue = metal.
The models and their licences are listed in the README.
"""
import glob, hashlib, io, json, os, struct, sys
from PIL import Image

SRC, WORK = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'wheelie-city', 'assets', 'cars')
os.makedirs(OUT, exist_ok=True); os.makedirs(WORK, exist_ok=True)
C = 1024
# material name -> (sheet, x, y, size); in cells of 1024
CARS = {
    'UCB_Lights_and_Glass': (0, 0, 1), 'UCB_Interiors_2': (1, 0, 1), 'UCB_Interiors_1': (2, 0, 1), 'UCB_BOTTOM_LT': (3, 0, 1),
    'UCB_BOTTOM': (0, 1, 1), 'RB1c_Tire_1k': (1, 1, 1), 'Carbadges_misc_U': (2, 1, 1), 'Illinois90_Bodymat:police': (3, 1, 1),
    'Illinois90_Bodymat:taxi': (0, 2, 1), 'Urban10_bodymat:cop': (1, 2, 1),
    'Numberplates_Misk_U': (2, 2, .5), 'RO1a_Tire': (2.5, 2, .5), 'UCB_GenMaskTrim': (2, 2.5, .25),
}
TRUCKS = {
    'citybus': (0, 0, 1), 'schoolbus_tex': (1, 0, 1), 'firetruck': (2, 0, 1), 'garbagetruck_tex': (3, 0, 1),
    'towtruck': (0, 1, 1), 'cervicetruck_tex': (1, 1, 1), 'ambulance': (2, 1, 1), 'postvan': (3, 1, 1),
    'optics_tex': (0, 2, 1), 'decals_tex': (1, 2, .5), 'CityBus_decals': (1.5, 2, .5), 'firetruck_decals': (1, 2.5, .5),
    'decals_tex_0': (1.5, 2.5, .5), 'decals_tex_1': (2, 2, .5), 'postvan_decal': (2.5, 2, .5),
}
sheets = {k: (Image.new('RGBA', (4 * C, 3 * C), (20, 20, 20, 255)), Image.new('RGB', (2 * C, 3 * C // 2), (255, 200, 0))) for k in ('cars', 'trucks')}
done, where = set(), {}

def place(sheet, key, cell, col, mr, const):
    x, y, s = cell; px = int(s * C); c, m = sheets[sheet]
    c.paste(col.convert('RGBA').resize((px, px), Image.LANCZOS), (int(x * C), int(y * C)))
    h = px // 2
    m.paste(mr.resize((h, h), Image.LANCZOS) if mr else Image.new('RGB', (h, h), const), (int(x * C / 2), int(y * C / 2)))
    where[key] = [sheet, x / 4, y / 3, s / 4, s / 3]; done.add(key)

for p in sorted(glob.glob(os.path.join(SRC, '*.glb'))):
    d = open(p, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); b = d[28 + n:]
    f = os.path.basename(p)
    def img(t):
        if not t: return None
        v = j['bufferViews'][j['images'][j['textures'][t['index']]['source']]['bufferView']]
        return Image.open(io.BytesIO(b[v.get('byteOffset', 0):][:v['byteLength']]))
    for m in j['materials']:
        key = m['name']
        if 'police_cruiser' in f and 'Bodymat' in key: key += ':police'
        if 'taxi' in f and 'Bodymat' in key: key += ':taxi'
        if 'cop_enforcer' in f and 'bodymat' in key: key += ':cop'
        sheet, cell = ('cars', CARS[key]) if key in CARS else ('trucks', TRUCKS[key]) if key in TRUCKS else (None, None)
        if not sheet or key in done: continue
        q = m['pbrMetallicRoughness']; col = img(q.get('baseColorTexture')); mr = img(q.get('metallicRoughnessTexture'))
        if ':' in key: mr = None                                   # (the paint's own shine is made in the shader)
        if mr:
            mr = mr.convert('RGB')
            if not m.get('occlusionTexture'): mr = Image.merge('RGB', (Image.new('L', mr.size, 255),) + mr.split()[1:])
        r, me = q.get('roughnessFactor', 1), q.get('metallicFactor', 1)
        place(sheet, key, cell, col, mr, (255, int(255 * max(r, .08)), int(255 * me)))
missing = (set(CARS) | set(TRUCKS)) - done
if missing: print('not found:', missing)
for k, (c, m) in sheets.items():
    c.save(os.path.join(OUT, f'{k}_c.webp'), quality=84, method=6, alpha_quality=90); m.save(os.path.join(OUT, f'{k}_m.webp'), quality=80, method=6)
    c.save(os.path.join(WORK, f'{k}_c.png'), compress_level=1)
json.dump(where, open(os.path.join(WORK, 'atlas.json'), 'w'), indent=1)
raw = {k: c.resize((1024, 768), Image.BOX).convert('RGBA').tobytes() for k, (c, m) in sheets.items()}
for k, v in raw.items(): open(os.path.join(WORK, f'{k}.rgba'), 'wb').write(v)     # (a small copy for telling lamps apart by colour)
print({f: os.path.getsize(os.path.join(OUT, f)) // 1024 for f in os.listdir(OUT)}, 'KB')
