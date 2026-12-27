"""Wheelie City: the people's pictures. Run after tools/build_people.mjs:
  python -I tools/build_people_textures.py <folder of .fbx and .tga> <work folder>
Writes wheelie-city/assets/people/rb/<id>_c.webp (colour: body left, head right, hats and belts below), _n.webp (bumps),
_h.webp (see-through: hair, lashes, glasses) and _m.webp (what can be recoloured: red top, green trousers, blue shoes on
the body half; red hair, green eyes and mouth on the head half)."""
import sys, os, json, glob, concurrent.futures as cf
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC, WORK = sys.argv[1:3]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'wheelie-city', 'assets', 'people', 'rb')
S = 1024

def tga(id_, name, mode='RGB'):
    name = name.replace('equpiment', 'equipment').replace('glasses_color', 'glasses_opacity_color')     # (two odd names in the library)
    f = os.path.join(SRC, f'{id_}_{name}.tga')
    return Image.open(f).convert(mode) if os.path.exists(f) else None

def fill(c, cover):
    # bleed the colour out past the edges of the drawn parts, so small far-away copies don't pick up the black
    a = np.asarray(c, np.float32) * cover[..., None]; w = cover.astype(np.float32); out = np.asarray(c, np.float32).copy(); done = cover > 0
    im, wm = Image.fromarray(np.clip(a, 0, 255).astype('u1')), Image.fromarray((w * 255).astype('u1'))
    for r in (3, 12, 48):
        b, k = np.asarray(im.filter(ImageFilter.BoxBlur(r)), np.float32), np.asarray(wm.filter(ImageFilter.BoxBlur(r)), np.float32) / 255
        new = (~done) & (k > 0.02); out[new] = (b / np.maximum(k, 0.02)[..., None])[new]; done |= new
    return Image.fromarray(np.clip(out, 0, 255).astype('u1'))

PATCHY = {'m014', 'm013'}
def one(j):
    J = json.load(open(j)); i = J['id']; H = int(S * J['rows'])
    body, head = tga(i, 'body_color'), tga(i, 'head_color')
    if body is None or head is None: return f'{i}: no picture'
    C = Image.new('RGB', (2 * S, H)); N = Image.new('RGB', (S, H // 2), (128, 128, 255)); C.paste(body.resize((S, S), Image.LANCZOS), (0, 0)); C.paste(head.resize((S, S), Image.LANCZOS), (S, 0))
    for k, name in enumerate(('body_normal', 'head_normal')):
        n = tga(i, name)
        if n: N.paste(n.resize((S // 2, S // 2), Image.LANCZOS), (k * S // 2, 0))
    miss = []
    for k, e in enumerate(J['extras']):
        c, n = tga(i, e + '_color'), tga(i, e + '_normal')
        if c is None: miss.append(e); continue
        C.paste(c.resize((S // 2, S // 2), Image.LANCZOS), (k * S // 2, S))
        if n: N.paste(n.resize((S // 4, S // 4), Image.LANCZOS), (k * S // 4, S // 2))
    t = np.fromfile(os.path.join(WORK, i + '.tri'), '<f4').reshape(-1, 10)
    z = Image.new('L', (2 * S, H)); sc = Image.new('L', (2 * S, H), 128); dz, ds = ImageDraw.Draw(z), ImageDraw.Draw(sc)
    for q in t:
        p = [(q[a] * 2 * S, q[a + 1] * H) for a in (0, 2, 4)]
        dz.polygon(p, fill=int(q[6]), outline=int(q[6])); ds.polygon(p, fill=int(64 if q[7] < 0 else 128 + q[7] * 127), outline=int(64 if q[7] < 0 else 128 + q[7] * 127))
    bk = Image.new('L', (2 * S, H)); db = ImageDraw.Draw(bk)
    for q in t: db.polygon([(q[a] * 2 * S, q[a + 1] * H) for a in (0, 2, 4)], fill=int(q[9] * 255), outline=int(q[9] * 255))
    BK = np.asarray(bk.filter(ImageFilter.BoxBlur(5)), np.float32) / 255
    Z = np.asarray(z); SC = (np.asarray(sc.filter(ImageFilter.BoxBlur(6)), np.float32) - 128) / 127; brow = np.asarray(sc) == 64
    a = np.asarray(C, np.float32); lum = a @ np.array([.3, .59, .11], np.float32); sm = a.sum(2) + 1; ch = np.stack([a[..., 0] / sm, a[..., 1] / sm], -1)
    # their skin: the middle colour of the hands (gloves aside) and of the face
    face = (Z == 5) & (SC < .02) & ~brow; fs = np.median(a[face], 0); hand = Z == 4; hs = np.median(a[hand], 0) if hand.any() else fs
    fc, hc = fs[:2] / (fs.sum() + 1), hs[:2] / (hs.sum() + 1)
    sk = hs if np.abs(fc - hc).sum() < .09 else fs; kc = sk[:2] / (sk.sum() + 1); kl = sk @ np.array([.3, .59, .11])
    d = np.hypot(ch[..., 0] - kc[0], ch[..., 1] - kc[1]); tight = .028 if i == 'm011' else .05     # (a red shirt is close to skin)
    skin = np.clip((tight - d) / .02, 0, 1) * np.clip((lum / kl - .3) / .15, 0, 1) * np.clip((1.9 - lum / kl) / .2, 0, 1)
    si = Image.fromarray((skin * 255).astype('u1')).filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(1.5)); skin = np.asarray(si, np.float32) / 255
    M = np.zeros((H, 2 * S, 3), np.float32)
    for k in (1, 2, 3): M[..., k - 1] = np.where(Z == k, 1 - skin, 0)
    fl = fs @ np.array([.3, .59, .11]); notskin = np.clip((.82 - lum / fl) / .25, 0, 1); fair = np.clip((np.hypot(ch[..., 0] - fc[0], ch[..., 1] - fc[1]) - .02) / .03, 0, 1)
    hair = (0 if i == 'm018' else np.clip(SC, 0, 1)) * np.maximum(notskin, fair) + brow * np.clip((.7 - lum / fl) / .2, 0, 1)
    # (m018 is bald: no hair to colour there)
    # pale patches in the painted hair (the hair on top doesn't quite cover them): painted over with the hair round them
    if i in PATCHY:
        own = (Z == 5) & (BK > .5) & (hair > .6); hl = np.median(lum[own]); on = np.clip((BK - .3) / .4, 0, 1) * np.clip((lum - hl * 1.6) / (hl * .7), 0, 1) * (Z == 5)
        on = np.asarray(Image.fromarray((on * 255).astype('u1')).filter(ImageFilter.GaussianBlur(1)), np.float32) / 255 * (Z == 5)
        a = a * (1 - on[..., None]) + np.median(a[own], 0) * (np.maximum(lum, 1) / hl)[..., None] ** .45 * on[..., None]; C = Image.fromarray(np.clip(a, 0, 255).astype('u1')); lum = a @ np.array([.3, .59, .11], np.float32); hair = np.maximum(hair, on)
    M[..., 0] = np.where(Z == 5, np.clip(hair, 0, 1), M[..., 0]); u = np.arange(2 * S)[None, :]; v = np.arange(H)[:, None]
    mouth = (Z == 7) | ((Z == 5) & (u < S * 1.36) & (v > S * .58) & (v < S)); M[..., 1] = np.where(mouth, 1, M[..., 1]); M[..., 0] = np.where(mouth, 0, M[..., 0]); M[..., 1] = np.where(Z == 8, 1, M[..., 1])
    area = [float((Z == k).mean()) for k in (1, 2, 3)]
    # how bright each piece is on average: a new colour keeps the folds and seams as shade
    av = [float((lum / 255 * M[..., k])[Z == k + 1].sum() / max(1, M[..., k][Z == k + 1].sum())) for k in range(3)]; hb = hair * (Z == 5) * ~mouth; av.append(float((lum / 255 * hb).sum() / max(1, hb.sum())))
    C = fill(C, Z > 0)
    C.save(os.path.join(OUT, i + '_c.webp'), quality=84, method=6); N.save(os.path.join(OUT, i + '_n.webp'), quality=82, method=6)
    M = np.asarray(fill(Image.fromarray((M * 255).astype('u1')), Z > 0), np.float32) / 255
    Image.fromarray((M * 255).astype('u1')).resize((S // 2, H // 4), Image.BOX).save(os.path.join(OUT, i + '_m.webp'), quality=70, method=6)
    if J['clear']:
        L = [tga(i, k + '_color', 'RGBA') for k in J['clear']]; W = Image.new('RGBA', (512 * len(L), 512))
        for k, h in enumerate(L):
            if h is None: miss.append(J['clear'][k]); continue
            h = h.resize((512, 512), Image.LANCZOS); r = np.array(h); al = r[..., 3]; ok = al > 8; r[..., :3] = np.asarray(fill(Image.fromarray(r[..., :3]), ok)); W.paste(Image.fromarray(r), (512 * k, 0))
        W.save(os.path.join(OUT, i + '_h.webp'), quality=84, method=6, exact=True)
    json.dump({'skin': [round(float(x)) for x in fs], 'avg': [round(x, 3) for x in av]}, open(os.path.join(WORK, i + '.avg'), 'w'))
    return f"{i} {J['file']} skin {[int(x) for x in fs]} avg {[round(x, 2) for x in av]} area {[round(x, 2) for x in area]}" + (' MISSING ' + ','.join(miss) if miss else '')

if __name__ == '__main__':
    with cf.ProcessPoolExecutor(8) as ex:
        for r in ex.map(one, sorted(glob.glob(os.path.join(WORK, '*.json')))): print(r)
    A = {os.path.basename(f)[:-4]: json.load(open(f)) for f in sorted(glob.glob(os.path.join(WORK, '*.avg')))}
    json.dump(A, open(os.path.join(OUT, 'look.json'), 'w'), separators=(',', ':'))
