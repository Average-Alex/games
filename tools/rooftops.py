"""Wheelie City: what stands on roofs, and the iron fire escapes (rooftops.js), put together from the pieces of Poly
Haven's modular sets (all CC0): modular_fire_escape, modular_airduct_rectangular_01, modular_airduct_circular_01,
modular_industrial_pipes_01, security_light, modular_factory_facade.

  python -I tools/rooftops.py <folder of <model>/m.gltf> <folder to make>     one small folder per piece
  python -I tools/build_props.py <that folder> <work folder> fittings
  node tools/build_props.mjs <work folder> <folder of meshoptimizer> fittings 2600     (then put the old names back in
                                                                                         fittings.json: it lists only these)
"""
import json, math, os, sys
SRC, OUT = sys.argv[1], sys.argv[2]
UP = [-math.sqrt(.5), 0, 0, math.sqrt(.5)]          # (a duct lying along z, stood on its end)
E, R, C = 'modular_fire_escape', 'modular_airduct_rectangular_01', 'modular_airduct_circular_01'
# piece: model(s), then [node, where, how big, turned]. A landing's floor is at 0, so its railing and stairs stand on it
PICK = {
    'esc_mid': [(E, 'modular_fire_escape_platform_middle', (-.08, -.07, .08)), (E, 'modular_fire_escape_railing_middle', (-.01, .64, .33)), (E, 'modular_fire_escape_stairs', (.05, 2.4, .38))],
    'esc_top': [(E, 'modular_fire_escape_platform_middle', (-.08, -.07, .08)), (E, 'modular_fire_escape_railing_middle', (-.01, .64, .33))],
    'esc_bot': [(E, 'modular_fire_escape_platform_bottom', (-.12, -.08, .13)), (E, 'modular_fire_escape_railing_bottom', (.02, .69, .34)), (E, 'modular_fire_escape_stairs', (.05, 2.4, .38))],
    'esc_ladder': [(E, 'modular_fire_escape_ladder_bottom', (0, 0, 0))],
    'rtu': [(R, 'modular_airduct_rectangular_01_double_01', (0, .85, -1.3), (3.1, 3.4, 2.17)), (R, 'modular_airduct_rectangular_01_vent_01', (0, .85, 1.18), (3.3, 3.4, 2)), (R, 'modular_airduct_rectangular_01_vent_02', (0, .85, -1.18), (3.3, 3.4, 2), [0, 1, 0, 0]),
            (C, 'modular_airduct_circular_fan', (0, 1.62, .6), (1.9, 1.9, 1.9), UP), (C, 'modular_airduct_circular_fan', (0, 1.62, -.6), (1.9, 1.9, 1.9), UP)],
    'exhaust': [(C, 'modular_airduct_circular_double', (0, 0, 0), (1, 1, 1), UP), (C, 'modular_airduct_circular_fan', (0, .9, 0), (1.05, 1.05, 1.2), UP)],
    'boxvent': [(R, 'modular_airduct_rectangular_01_single_01', (0, 0, 0), (1, 1, 1), UP), (R, 'modular_airduct_rectangular_01_vent_02', (0, .56, 0), (1.15, 1.2, 1.2), UP)],
    'stack': [('modular_industrial_pipes_01', 'modular_industrial_pipes_01_pipe02', (0, 0, 0))],
    'lamp': [('security_light', 'security_light', (0, 0, 0)), ('security_light', 'security_light_glass', (0, 0, 0))],
    'coping': [('modular_factory_facade', 'crown_standard_standard_01', (0, 0, 0))],
}
for name, parts in PICK.items():
    d = os.path.join(OUT, name); os.makedirs(d, exist_ok=True); G = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': []}], **{k: [] for k in ('buffers', 'bufferViews', 'accessors', 'images', 'textures', 'materials', 'meshes', 'nodes')}}; base = {}
    for model, node, at, *rest in parts:
        if model not in base:
            g = json.load(open(os.path.join(SRC, model, 'm.gltf'), encoding='utf8')); o = {k: len(G[k]) for k in ('buffers', 'bufferViews', 'accessors', 'images', 'textures', 'materials', 'meshes')}; base[model] = (g, o)
            for k in ('buffers', 'images'): G[k] += [{**x, 'uri': os.path.relpath(os.path.join(SRC, model, x['uri']), d).replace('\\', '/')} for x in g.get(k, [])]
            G['bufferViews'] += [{**x, 'buffer': x['buffer'] + o['buffers']} for x in g['bufferViews']]; G['accessors'] += [{**x, 'bufferView': x['bufferView'] + o['bufferViews']} for x in g['accessors']]
            G['textures'] += [{**{k: v for k, v in x.items() if k != 'sampler'}, 'source': x['source'] + o['images']} for x in g.get('textures', [])]
            def tex(m):
                if isinstance(m, dict): return {k: ({**v, 'index': v['index'] + o['textures']} if k.endswith('Texture') else tex(v)) for k, v in m.items()}
                return m
            G['materials'] += [tex(m) for m in g['materials']]
            G['meshes'] += [{'primitives': [{**q, 'attributes': {k: v + o['accessors'] for k, v in q['attributes'].items()}, 'indices': q['indices'] + o['accessors'], 'material': q.get('material', 0) + o['materials']} for q in m['primitives']]} for m in g['meshes']]
        g, o = base[model]; n = next(n for n in g['nodes'] if n.get('name') == node); s = rest[0] if rest else (1, 1, 1); r = rest[1] if len(rest) > 1 else [0, 0, 0, 1]
        G['scenes'][0]['nodes'].append(len(G['nodes'])); G['nodes'].append({'name': node, 'mesh': n['mesh'] + o['meshes'], 'translation': list(at), 'scale': list(s), 'rotation': r})
    json.dump(G, open(os.path.join(d, 'm.gltf'), 'w'))
print(len(PICK))
