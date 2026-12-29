"""Wheelie City: things that stand in the street (street.js), put together from Poly Haven models (all CC0).

  python -I tools/street.py <folder of <model>/m.gltf> <folder to make>     one small folder per piece
  python -I tools/build_props.py <that folder> <work folder> street
  node tools/build_props.mjs <work folder> <folder of meshoptimizer> street 1300
"""
import json, os, re, sys
SRC, OUT = sys.argv[1], sys.argv[2]
SEAT = 'modular_street_seating'; POLE = 'modular_electricity_poles'
# piece: (model, pattern of the parts to keep or None for all, [parts to copy: (name, shift)])
PICK = {
    'hydrant': ('fire_hydrant', r'(?!.*aged)', []), 'hydrant_old': ('fire_hydrant', r'.*aged', []),
    'can': ('metal_trash_can', r'(?!.*rust)', []), 'can_rust': ('metal_trash_can', r'.*rust', []),
    # (a kit of parts laid out side by side: moved together here into one bench, legs and arms at both ends; 'x~2' is a second x, turned round)
    'bench': (SEAT, r'(crossbar|legs_single(~2)?|suspended_support_01|back_support_[rl]|arm_rest_01(~2)?|seat|seat_back)$',
              [('legs_single', [-2.172, 0, 0]), ('legs_single~2', [-0.148, 0, 0]), ('arm_rest_01', [-2.14, 0.45, 0]), ('arm_rest_01~2', [-0.18, 0.45, 0]), ('suspended_support_01', [-1.16, 0.45, 0])]),
    'pole_a': (POLE, r'preset_01_(?!fastener)', []), 'pole_b': (POLE, r'preset_02_', []), 'pole_c': (POLE, r'preset_03_', []),
    'fence': ('modular_chainlink_fence', r'modular_chainlink_fence_double|modular_chainlink_fence_post$', [('modular_chainlink_fence_post', [-1.98, 0, 0])]),
    'bag': ('trashbag', None, []), 'tyre': ('old_tyre', None, []), 'box': ('cardboard_box_01', None, []), 'crate': ('wooden_crate_02', None, []), 'milk': ('plastic_crate_02', None, []),
    'barrel': ('Barrel_01', None, []), 'barrel_blue': ('barrel_03', None, []), 'covered': ('covered_car', None, []), 'table': ('outdoor_table_chair_set_01', r'.*table$', []), 'chair': ('outdoor_table_chair_set_01', r'.*chair_01', []),
    'block': ('concrete_road_barrier_02', None, []), 'jersey': ('concrete_road_barrier', None, []), 'planter': ('planter_box_01', None, []), 'planter_low': ('planter_box_02', None, []),
    'shrub': ('shrub_03', None, []), 'cabinet': ('utility_box_01', None, []), 'picnic': ('wooden_picnic_table', None, []),
}
for name, (model, pat, move) in PICK.items():
    g = json.load(open(os.path.join(SRC, model, 'm.gltf'), encoding='utf8')); d = os.path.join(OUT, name); os.makedirs(d, exist_ok=True)
    for k in ('buffers', 'images'):
        for x in g.get(k, []):
            if 'uri' in x: x['uri'] = os.path.relpath(os.path.join(SRC, model, x['uri']), d).replace('\\', '/')
    top = g['scenes'][g.get('scene', 0)]['nodes']
    for part, _ in move:
        if part.endswith('~2'):
            n = dict(next(n for n in g['nodes'] if n['name'] == part[:-2])); n.update(name=part, rotation=[0, 1, 0, 0]); g['nodes'].append(n); top = top + [len(g['nodes']) - 1]
    if pat: top = [i for i in top if re.match(pat, g['nodes'][i]['name'])]
    for part, at in move: next(n for n in g['nodes'] if n['name'] == part)['translation'] = at
    if name == 'shrub': top = top[:3]
    if name == 'fence':                                # (posts and rails; the wire itself is drawn by street.js)
        for m in g['meshes']: m['primitives'] = [q for q in m['primitives'] if 'wire' not in g['materials'][q['material']]['name']] or m['primitives']
    g['scenes'] = [{'nodes': top}]; g['scene'] = 0; json.dump(g, open(os.path.join(d, 'm.gltf'), 'w')); print(name, len(top))
