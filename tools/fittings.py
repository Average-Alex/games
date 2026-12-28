"""Wheelie City: pieces that go on buildings (facades.js, fittings.js), picked out of Poly Haven's modular sets (all CC0).

  python -I tools/fittings.py <folder of <model>/m.gltf> <folder to make>     one small folder per piece
  python -I tools/build_props.py <that folder> <work folder> fittings
  node tools/build_props.mjs <work folder> <folder of meshoptimizer> fittings 700
"""
import json, os, sys
SRC, OUT = sys.argv[1], sys.argv[2]
PICK = {'ac': ('exterior_aircon_unit', 'exterior_aircon_unit'), 'ac_rust': ('exterior_aircon_unit', 'exterior_aircon_unit_rusted'),
        'duct': ('modular_airduct_rectangular_01', 'modular_airduct_rectangular_01_tripple_01'), 'duct_corner': ('modular_airduct_rectangular_01', 'modular_airduct_rectangular_01_corner_01'),
        'duct_turn': ('modular_airduct_rectangular_01', 'modular_airduct_rectangular_01_corner_02'), 'pipe': ('modular_airduct_circular_01', 'modular_airduct_circular_triple'),
        'fan': ('modular_airduct_circular_01', 'modular_airduct_circular_fan'), 'crown': ('modular_urban_apartments_facade', 'crown_standard_standard_01'),
        'door': ('modular_urban_apartments_facade', 'door_centered_large_01'), 'shutter': ('rollershutter_door', 'rollershutter_door'), 'shutter_tag': ('rollershutter_door', 'rollershutter_door_graffiti'),
        'win_shutter': ('rollershutter_window_01', 'rollershutter_window_01'), 'win_shutter_tag': ('rollershutter_window_01', 'rollershutter_window_01_graffiti'),
        'power': ('power_box_01', None), 'utility': ('utility_box_02', None), 'downpipe': ('modular_metal_gutter', 'modular_metal_gutter_section')}
for name, (model, node) in PICK.items():
    g = json.load(open(os.path.join(SRC, model, 'm.gltf'), encoding='utf8')); d = os.path.join(OUT, name); os.makedirs(d, exist_ok=True)
    for k in ('buffers', 'images'):
        for x in g.get(k, []):
            if 'uri' in x: x['uri'] = os.path.relpath(os.path.join(SRC, model, x['uri']), d).replace('\\', '/')
    if node:
        i = next(i for i, n in enumerate(g['nodes']) if n.get('name') == node); n = g['nodes'][i]; n.pop('translation', None); n.pop('rotation', None); g['scenes'] = [{'nodes': [i]}]; g['scene'] = 0
    json.dump(g, open(os.path.join(d, 'm.gltf'), 'w'))
print(len(PICK))

# the graffiti by itself, clear where the shutter behind it is bare: one sheet of two
import numpy as np
from PIL import Image
sheet = Image.new('RGBA', (1024, 512)); at = 0
for model, box in (('rollershutter_door', (0.02, 0.25, 0.94, 0.625)), ('rollershutter_window_01', (0.05, 0.66, 0.78, 1.0))):
    g = json.load(open(os.path.join(SRC, model, 'm.gltf'), encoding='utf8')); uri = [i['uri'] for i in g['images'] if 'graffiti' in i['uri'] and 'diff' in i['uri']][0]
    im = Image.open(os.path.join(SRC, model, uri)).convert('RGB'); w, h = im.size; a = np.asarray(im.crop((int(box[0] * w), int(box[1] * h), int(box[2] * w), int(box[3] * h))).resize((512, 512), Image.LANCZOS)).astype(np.float32) / 255
    if at == 0: a = np.rot90(a)                        # (that shutter lies on its side in its picture)
    a = sum(np.roll(a, k, 0) for k in range(-4, 5)) / 9   # (the slats' grooves, blurred away)
    hi, lo = a.max(2), a.min(2); al = np.clip(np.maximum((hi - lo - 0.1) * 4, (0.42 - hi) * 4), 0, 1); sheet.paste(Image.fromarray((np.dstack([a, al]) * 255).astype(np.uint8), 'RGBA'), (at, 0)); at += 512
sheet.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'wheelie-city', 'assets', 'fittings', 'graffiti.webp'), quality=84, method=6)
