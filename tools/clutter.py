"""Wheelie City: more things for the pavement (clutter.js): cones, drums, skips, meters, mailboxes, bicycles... Models by
the people named in wheelie-city/assets/street/CREDITS.md (CC-BY 4.0), fetched as .glb from the Objaverse collection.

  python -I tools/clutter.py <folder of .glb> <folder to make>      one small folder per piece, at its real size
  python -I tools/build_props.py <that folder> <work folder> street
  node tools/build_props.mjs <work folder> <folder of meshoptimizer> street <most triangles>
                                       (then put the old names back in street.json: it lists only these)
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
SRC, OUT = sys.argv[1], sys.argv[2]
# piece: id: the start of its Objaverse id; h: how high (m); (turn: quarter turns; only: x0, x1, z0, z1 of the part of a set to keep
PICK = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'clutter.json'), encoding='utf8'))


def mat(n):
    if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1]); s = n.get('scale', [1, 1, 1]); m = np.eye(4)
    m[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * s
    m[:3, 3] = n.get('translation', [0, 0, 0]); return m


for name, p in PICK.items():
    f = os.path.join(SRC, p['id'][:6] + '.glb')
    if not os.path.exists(f): print('missing', name); continue
    b = open(f, 'rb').read(); n = int.from_bytes(b[12:16], 'little'); g = json.loads(b[20:20 + n]); data = b[28 + n:]
    d = os.path.join(OUT, name); os.makedirs(d, exist_ok=True); open(os.path.join(d, 'm.bin'), 'wb').write(data)
    g['buffers'] = [{'uri': 'm.bin', 'byteLength': len(data)}]
    for i, im in enumerate(g.get('images', [])):
        v = g['bufferViews'][im.pop('bufferView')]; o = v.get('byteOffset', 0); im['uri'] = f'i{i}.' + ('png' if 'png' in im.get('mimeType', '') else 'jpg'); open(os.path.join(d, im['uri']), 'wb').write(data[o:o + v['byteLength']])
    for x0, y0, x1, y1, col in p.get('paint', []):          # (somebody's logo or photograph, painted over; parts of the picture's width and height)
        f = os.path.join(d, g['images'][g['textures'][g['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['uri']); im = Image.open(f); im.load(); W, H = im.size
        ImageDraw.Draw(im).rectangle([x0 * W, y0 * H, x1 * W, y1 * H], fill=tuple(int(col[k:k + 2], 16) for k in (1, 3, 5)) + ((255,) if im.mode == 'RGBA' else ())); im.save(f)
    for q in g.get('materials', []):                      # (an older way to describe a surface)
        o = q.get('extensions', {}).get('KHR_materials_pbrSpecularGlossiness')
        if o: q['pbrMetallicRoughness'] = {'roughnessFactor': 0.6, 'metallicFactor': 0, **({'baseColorTexture': o['diffuseTexture']} if 'diffuseTexture' in o else {}), 'baseColorFactor': o.get('diffuseFactor', [1, 1, 1, 1])}
    lo, hi = np.full(3, 1e9), np.full(3, -1e9); top = g['scenes'][g.get('scene', 0)]['nodes']

    def walk(i, M):
        nd = g['nodes'][i]; M = M @ mat(nd)
        if 'mesh' in nd:
            box = [M @ [*[(a['min'], a['max'])[k >> j & 1][j] for j in range(3)], 1] for q in g['meshes'][nd['mesh']]['primitives'] for a in [g['accessors'][q['attributes']['POSITION']]] for k in range(8)]; mid = (np.min(box, 0) + np.max(box, 0)) / 2
            if 'only' in p and not (p['only'][0] < mid[0] < p['only'][1] and p['only'][2] < mid[2] < p['only'][3]): del nd['mesh']
            else:
                for q in g['meshes'][nd['mesh']]['primitives']:
                    a = g['accessors'][q['attributes']['POSITION']]
                    for k in range(8):
                        c = M @ [*[(a['min'], a['max'])[k >> j & 1][j] for j in range(3)], 1]; lo[:] = np.minimum(lo, c[:3]); hi[:] = np.maximum(hi, c[:3])
        for c in nd.get('children', []): walk(c, M)
    for i in top: walk(i, np.eye(4))
    s = p['h'] / (hi[1] - lo[1]); a = p.get('turn', 0) * np.pi / 4
    g['nodes'].append({'name': 'root', 'scale': [s, s, s], 'rotation': [0, float(np.sin(a)), 0, float(np.cos(a))], 'children': top}); g['scenes'] = [{'nodes': [len(g['nodes']) - 1]}]; g['scene'] = 0
    json.dump(g, open(os.path.join(d, 'm.gltf'), 'w')); print(name, 'was', np.round(hi - lo, 2), 'now', np.round((hi - lo) * s, 2))
