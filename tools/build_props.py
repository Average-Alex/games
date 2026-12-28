"""Wheelie City: turn Poly Haven models (CC0) into small files the game reads one at a time (props.js).

  python -I tools/build_props.py <folder of <name>/m.gltf> <work folder>     pictures and a rough mesh for each
  node tools/build_props.mjs <work folder> <folder of meshoptimizer>         thins the meshes out and packs them

Writes wheelie-city/assets/props/<name>_c.webp (colour with its shade), _n.webp (red, green: bumps; blue: roughness) and, for
things with bare metal, _m.webp (metalness).
"""
import base64, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
SRC, WORK = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'wheelie-city', 'assets', sys.argv[3] if len(sys.argv) > 3 else 'props')
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}


def one(name):
    d = os.path.join(SRC, name); g = json.load(open(os.path.join(d, 'm.gltf'), encoding='utf8'))
    bufs = [open(os.path.join(d, b['uri']), 'rb').read() for b in g['buffers']]

    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = CT[a['componentType']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or np.dtype(t).itemsize * n; b = np.frombuffer(bufs[v['buffer']], np.uint8)
        r = np.lib.stride_tricks.as_strided(b[o:], (a['count'], st))[:, :np.dtype(t).itemsize * n].copy().view(t).reshape(a['count'], n)
        return r / (65535 if t == np.uint16 else 255) if a.get('normalized') else r

    def mat(n):
        if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
        x, y, z, w = n.get('rotation', [0, 0, 0, 1]); s = n.get('scale', [1, 1, 1]); m = np.eye(4)
        m[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * s
        m[:3, 3] = n.get('translation', [0, 0, 0]); return m
    P, N, U, I, used = [], [], [], [], []; base = 0; mats = g.get('materials', [{}]); parts = []
    def walk(i, M):
        nonlocal base
        n = g['nodes'][i]; M = M @ mat(n)
        if 'mesh' in n:
            for q in g['meshes'][n['mesh']]['primitives']:
                p = acc(q['attributes']['POSITION']); nn = acc(q['attributes']['NORMAL']); u = acc(q['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in q['attributes'] else np.zeros((len(p), 2)); ix = acc(q['indices']).reshape(-1).astype(np.int64)
                parts.append((p @ M[:3, :3].T + M[:3, 3], nn @ np.linalg.inv(M[:3, :3]), np.array(u, float), ix, q.get('material', 0), n.get('name', '')))
        for c in n.get('children', []): walk(c, M)
    for r in g['scenes'][g.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    used = sorted({q[4] for q in parts}); grid = 1 if len(used) == 1 else 2 if len(used) <= 4 else 3
    allp = np.concatenate([q[0] for q in parts]); size = float((allp.max(0) - allp.min(0)).max()); px = 512 if size > 0.35 or grid > 1 else 256
    if size > 1.2 and grid > 1: px = 768
    cell = px // grid; C = Image.new('RGBA', (px, px), (128, 128, 128, 255)); NN = Image.new('RGB', (px, px), (128, 128, 160)); MM = Image.new('L', (px, px), 0); cut = False
    for k, mi in enumerate(used):
        m = mats[mi]; pb = m.get('pbrMetallicRoughness', {}); at = ((k % grid) * cell, (k // grid) * cell)
        def img(t): return Image.open(os.path.join(d, g['images'][g['textures'][t['index']]['source']]['uri'])) if t else None
        c = img(pb.get('baseColorTexture')); f = pb.get('baseColorFactor', [1, 1, 1, 1])
        c = (c.convert('RGBA') if c else Image.new('RGBA', (8, 8), tuple(int(255 * v ** (1 / 2.2)) for v in f[:3]) + (255,))).resize((cell, cell), Image.LANCZOS)
        a = img(pb.get('metallicRoughnessTexture')); a = (a.convert('RGB') if a else Image.new('RGB', (8, 8), (255, int(255 * pb.get('roughnessFactor', 0.6)), int(255 * pb.get('metallicFactor', 0) * (0 if 'metallicFactor' not in pb else 1))))).resize((cell, cell), Image.LANCZOS)
        ao, ro, me = a.split(); occ = img(m.get('occlusionTexture'))
        if occ is not None: ao = occ.convert('RGB').split()[0].resize((cell, cell), Image.LANCZOS)
        ca = np.asarray(c).astype(np.float32); ca[..., :3] *= (0.55 + 0.45 * np.asarray(ao)[..., None] / 255.0)
        if m.get('alphaMode') == 'MASK' or (m.get('alphaMode') == 'BLEND' and np.asarray(c)[..., 3].min() < 40 and 'glass' not in m.get('name', '').lower()): cut = True
        else: ca[..., 3] = 255
        nm = img(m.get('normalTexture')); nm = (nm.convert('RGB') if nm else Image.new('RGB', (8, 8), (128, 128, 255))).resize((cell, cell), Image.LANCZOS).split()
        C.paste(Image.fromarray(ca.astype(np.uint8), 'RGBA'), at); NN.paste(Image.merge('RGB', (nm[0], nm[1], ro)), at); MM.paste(me, at)
    for p, nn, u, ix, mi, nm in parts:
        k = used.index(mi)
        if grid > 1:
            # each triangle's picture moved into its own cell of the sheet (so corners are split where it wraps)
            t = u[ix].reshape(-1, 3, 2); t = t - np.floor(t.min(1, keepdims=True) + 0.004); t = np.clip(t, 0.003, 0.997); u = (t.reshape(-1, 2) + [k % grid, k // grid]) / grid; p, nn, ix = p[ix], nn[ix], np.arange(len(ix))
        P.append(p); N.append(nn); U.append(u); I.append(ix + base); base += len(p)
    P, N, U, I = np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(I); N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    lo, hi = P.min(0), P.max(0); P = P - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]
    v = np.concatenate([P, N, U], 1).astype(np.float32); v, inv = np.unique(np.round(v, 5), axis=0, return_inverse=True); I = inv.reshape(-1)[I].astype(np.uint32)
    v.tofile(os.path.join(WORK, name + '.v')); I.tofile(os.path.join(WORK, name + '.i'))
    json.dump({'v': len(v), 'i': len(I), 'size': [round(float(x), 4) for x in hi - lo], 'cut': cut, 'metal': (mm := float(np.asarray(MM).mean()) / 255) > 0.04}, open(os.path.join(WORK, name + '.json'), 'w'))
    (C if cut else C.convert('RGB')).save(os.path.join(OUT, name + '_c.webp'), quality=80, method=6); NN.save(os.path.join(OUT, name + '_n.webp'), quality=84, method=6)
    if mm > 0.04: MM.resize((px // 2, px // 2), Image.LANCZOS).save(os.path.join(OUT, name + '_m.webp'), quality=70, method=6)
    return f'{name} {len(I) // 3} {px} {grid} {"cut" if cut else ""} {[round(float(x), 2) for x in hi - lo]}'


def safe(n):
    try: return one(n)
    except Exception as e: return f'FAILED {n} {e!r}'[:160]


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); os.makedirs(WORK, exist_ok=True)
    with ProcessPoolExecutor(8) as x:
        for r in x.map(safe, sorted(n for n in os.listdir(SRC) if os.path.exists(os.path.join(SRC, n, 'm.gltf')))): print(r, flush=True)
