"""Wheelie City: draw the packaging for everything on the shop shelves. All the brands are made up.
  python tools/build_goods.py      writes wheelie-city/assets/tex/goods.webp (8 x 8 labels)
Rows: 0-1 groceries, 2 drinks (they wrap round cans and bottles), 3 pharmacy, 4 electronics, 5 hardware, 6 book covers, 7 gifts."""
import os, random
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont
S = 512; F = 'C:/Windows/Fonts/'; R = random.Random(11)
def font(n, s):
    for f in (n, 'arialbd.ttf', 'DejaVuSans-Bold.ttf'):
        try: return ImageFont.truetype(F + f if os.path.exists(F + f) else f, s)
        except OSError: pass
    return ImageFont.load_default()
BOLD, SERIF, SLAB, THIN, COND = 'arialbd.ttf', 'georgiab.ttf', 'rockb.ttf', 'segoeuil.ttf', 'impact.ttf'
def fit(d, t, f, w, s):
    while s > 12 and d.textlength(t, font=font(f, s)) > w: s -= 3
    return font(f, s)
def text(d, x, y, t, f, w, s, c, a='mm'): d.text((x, y), t, font=fit(d, t, f, w, s), fill=c, anchor=a)
def shade(c, k): return tuple(max(0, min(255, int(v * k))) for v in c)
def hexc(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def grad(a, b):
    t = np.linspace(0, 1, S)[:, None, None]; return Image.fromarray((np.array(a) * (1 - t) + np.array(b) * t + np.zeros((S, S, 3))).astype(np.uint8))
def blobs(im, box, cols, n, r0, r1, flat=1.0):
    """a heap of food: overlapping lit rounds with soft shadows, so it reads as a photograph on the pack"""
    x0, y0, x1, y1 = box
    for i in range(n):
        x, y = R.uniform(x0, x1), y0 + (y1 - y0) * (i / n) ** 0.8; r = R.uniform(r0, r1); c = hexc(R.choice(cols)); k = int(r * 2.6)
        yy, xx = np.mgrid[-k:k, -k:k] / r; yy = yy / flat; d2 = xx ** 2 + yy ** 2; nz = np.sqrt(np.clip(1 - d2, 0, 1)); l = np.clip(-0.45 * xx - 0.55 * yy + 0.7 * nz, 0, 1); a = np.clip((1 - d2) * 14, 0, 1)
        tile = np.array(c)[None, None] * (0.42 + 0.72 * l[..., None]) + 90 * (l[..., None] ** 24); p = (int(x) - k, int(y) - k)
        sh = Image.fromarray((np.clip(1.15 - np.sqrt((xx - 0.18) ** 2 + (yy - 0.25) ** 2), 0, 1) * 120).astype(np.uint8)); im.paste((20, 10, 5), p, sh); im.paste(Image.fromarray(np.clip(tile, 0, 255).astype(np.uint8)), p, Image.fromarray((a * 255).astype(np.uint8)))
def pack(bg, brand, line, col, style, cols, bf=BOLD, bc='#ffffff'):
    a = hexc(bg); im = grad(shade(a, 1.12), shade(a, 0.78)); d = ImageDraw.Draw(im); w = hexc(bc)
    if style == 'food': d.pieslice((-120, 250, S + 120, 900), 180, 360, fill=shade(hexc(col), 1.0)); blobs(im, (70, 330, 440, 470), cols, 46, 26, 44); d = ImageDraw.Draw(im); text(d, 256, 120, brand, bf, 440, 104, w); text(d, 256, 205, line, BOLD, 380, 34, w)
    if style == 'band': d.rectangle((0, 180, S, 330), fill=hexc(col)); text(d, 256, 255, brand, bf, 450, 104, w); text(d, 256, 385, line, BOLD, 420, 36, w); blobs(im, (180, 90, 330, 130), cols, 9, 22, 30)
    if style == 'plain': text(d, 40, 90, brand, bf, 420, 74, w, 'lm'); d.rectangle((40, 140, 150, 148), fill=hexc(col)); text(d, 40, 190, line, THIN, 430, 38, w, 'lm'); d.ellipse((250, 260, 560, 570), fill=hexc(col)); d.ellipse((300, 310, 510, 520), outline=w, width=6)
    if style == 'stripe':
        for i in range(-S, S * 2, 84): d.polygon([(i, S), (i + 42, S), (i + 42 + 260, 0), (i + 260, 0)], fill=shade(a, 0.86))
        d.rounded_rectangle((36, 150, S - 36, 350), 14, fill=hexc(col)); text(d, 256, 235, brand, bf, 420, 90, w); text(d, 256, 312, line, BOLD, 400, 32, w)
    d.rectangle((400, 466, 486, 498), fill=(245, 245, 245))
    for x in range(406, 480, 1):
        if R.random() < 0.5: d.line((x, 469, x, 495), fill=(15, 15, 15))
    d.text((24, 484), R.choice(['NET WT 12 OZ (340 g)', 'NET WT 8 OZ (227 g)', '16 FL OZ (473 mL)', 'NET WT 1 LB (454 g)']) if style != 'plain' else 'Model ' + R.choice('ABCX') + str(R.randint(100, 999)), font=font(BOLD, 17), fill=w, anchor='lm'); return im
def can(bg, brand, line, col, mode):
    a, c = hexc(bg), hexc(col); im = grad(a, shade(a, 0.86)); d = ImageDraw.Draw(im)
    for ox in (0, 256):
        if mode == 0: d.ellipse((ox + 28, 130, ox + 228, 330), fill=c)
        if mode == 1: d.polygon([(ox, 330), (ox + 256, 190), (ox + 256, 290), (ox, 430)], fill=c)
        if mode == 2: d.rectangle((ox, 150, ox + 256, 170), fill=c); d.rectangle((ox, 340, ox + 256, 360), fill=c)
        if mode == 3:
            for k in range(26): x, y, r = ox + R.uniform(10, 246), R.uniform(60, 470), R.uniform(4, 16); d.ellipse((x - r, y - r, x + r, y + r), outline=c, width=4)
        text(d, ox + 128, 245, brand, COND if mode % 2 else SERIF, 216, 78, (255, 255, 255)); text(d, ox + 128, 305, line, BOLD, 180, 24, (255, 255, 255)); text(d, ox + 128, 470, '12 FL OZ (355 mL)', BOLD, 160, 16, (240, 240, 240))
    return im
def book(bg, t, who, col, m):
    a, c = hexc(bg), hexc(col); im = grad(shade(a, 1.1), shade(a, 0.8)); d = ImageDraw.Draw(im)
    if m == 0:
        for k in range(9): y = 250 + k * 30; d.polygon([(0, y + 60)] + [(x, y + 34 * np.sin(x / 70 + k * 1.7) + 18 * np.sin(x / 31 + k)) for x in range(0, S + 1, 16)] + [(S, S), (0, S)], fill=tuple(int(a[i] + (c[i] - a[i]) * (k + 1) / 9) for i in range(3)))
    if m == 1: d.ellipse((156, 210, 356, 410), fill=c); d.rectangle((0, 400, S, S), fill=shade(a, 0.6))
    if m == 2:
        for k in range(12): d.line((256, 330, 256 + 420 * np.cos(k * 0.5236), 330 + 420 * np.sin(k * 0.5236)), fill=c, width=14)
    if m == 3: d.rectangle((60, 220, 452, 430), outline=c, width=8); d.line((60, 430, 452, 220), fill=c, width=8)
    text(d, 256, 90, t, SERIF if m % 2 else BOLD, 440, 72, (250, 246, 236)); text(d, 256, 470, who, BOLD, 380, 28, (250, 246, 236)); return im
G = [
 [('#c8372c', 'Morning Mill', 'TOASTED CORN HOOPS', '#f3d58a', 'food', ['#d9a441', '#c98a2b', '#e8bd63'], SLAB), ('#1f5a8c', 'Kettle & Co', 'SEA SALT CRISPS', '#e9e2cf', 'food', ['#e2b64f', '#edc970', '#cf9c35'], SERIF), ('#2f6b3c', 'Verdano', 'BASIL PESTO PASTA', '#efe6cd', 'food', ['#e8c777', '#d9b45d', '#4c8a3e'], SERIF), ('#7a2f24', 'Hearthside', 'TOMATO SOUP', '#d9502f', 'band', ['#c93a22', '#a82a18'], SERIF), ('#3b2a20', 'Redwood', 'DARK ROAST COFFEE', '#a8683a', 'band', ['#4a2c18', '#5e3a20'], SLAB), ('#46705f', 'Oolong House', 'GREEN TEA  40 BAGS', '#cfd9a8', 'band', ['#7c9a4a', '#5f7f38'], SERIF), ('#d98c2b', 'Granny Bee', 'BUTTER COOKIES', '#f6e3b4', 'food', ['#c98e4b', '#b97a38', '#dba463'], SLAB), ('#b9a27a', 'Plain Field', 'LONG GRAIN RICE', '#7d6440', 'stripe', ['#fff'], BOLD)],
 [('#6b2f5c', 'Berry Row', 'MIXED BERRY BARS', '#e5c7d8', 'food', ['#7a2440', '#3f2a5e', '#a83250'], SERIF), ('#d3452f', 'Fuego', 'CHILI CORN CHIPS', '#f1b23c', 'food', ['#dd7a26', '#c85e1a', '#eb9640'], COND), ('#f0e9da', 'Little Oat', 'ROLLED OATS', '#b08a55', 'stripe', ['#fff'], SERIF, '#4a3622'), ('#244f3b', 'Garden Lane', 'SWEET PEAS', '#7fae45', 'band', ['#7fb03f', '#6a9a33'], SERIF), ('#e4b93a', 'Sunnyside', 'MAC & CHEESE', '#c8541f', 'stripe', ['#fff'], COND), ('#23467a', 'Blue Harbor', 'ALBACORE TUNA', '#d7e2ea', 'band', ['#d9b9a0'], BOLD), ('#8c3b1f', 'Pit Boss Bill', 'SMOKY BBQ SAUCE', '#2a1710', 'band', ['#5e2412'], SLAB), ('#ece7dd', 'Daily', 'ALL PURPOSE FLOUR', '#2f5f8a', 'stripe', ['#fff'], BOLD, '#23364a')],
 [('#b5202b', 'Rally', 'COLA', '#e8dcc8', 0), ('#1d6f43', 'Lime Kiln', 'LEMON LIME', '#d7e04a', 1), ('#d9711c', 'Orangerie', 'ORANGE SODA', '#f7c34a', 0), ('#17181c', 'VOLT 9', 'ENERGY', '#39c2b0', 1), ('#dfe9ee', 'Glacier Rd', 'SPARKLING WATER', '#5a9ac2', 3), ('#6a3a1e', 'Old Barrel', 'ROOT BEER', '#d8a65a', 2), ('#c94f7c', 'Peach State', 'ICED TEA', '#f5c9a0', 3), ('#233f73', 'North Pier', 'LAGER', '#d4b36a', 2)],
 [('#f2f4f5', 'Calmera', 'PAIN RELIEF 200 mg', '#c8372c', 'plain', [], BOLD, '#20303c'), ('#2d6f9c', 'Clearday', 'ALLERGY  24 HOUR', '#9fd0e6', 'plain', [], BOLD), ('#f4efe6', 'Dermis', 'DAILY MOISTURIZER', '#c9a58a', 'plain', [], SERIF, '#4a3a30'), ('#3f7d63', 'Leaf & Root', 'MULTIVITAMIN', '#cfe0a0', 'plain', [], SERIF), ('#7a4f8f', 'Nitemint', 'COLD & FLU', '#c9b2dd', 'plain', [], BOLD), ('#e9f1f4', 'Brightline', 'WHITENING TOOTHPASTE', '#2b8fb8', 'plain', [], BOLD, '#1b4f68'), ('#d7657e', 'Rosewater', 'SHAMPOO', '#f4d3da', 'plain', [], SERIF), ('#f3f3f1', 'First Care', 'BANDAGES  60 COUNT', '#d2483a', 'plain', [], BOLD, '#3a2a28')],
 [('#f4f4f2', 'Orbit', 'WIRELESS EARBUDS', '#2a2b2e', 'plain', [], THIN, '#1a1b1d'), ('#16171a', 'Nocturne', 'STUDIO HEADPHONES', '#c9793a', 'plain', [], BOLD), ('#23314f', 'Pylon 5', 'SMARTPHONE  256 GB', '#6e8fd0', 'plain', [], THIN), ('#0f1012', 'HEXBOX', 'GAME CONSOLE', '#4fa36a', 'plain', [], COND), ('#e8e9ea', 'Slate', '11 INCH TABLET', '#8b9096', 'plain', [], THIN, '#222426'), ('#5a2030', 'Night Circuit', 'RACING GAME', '#e0713a', 'stripe', [], COND), ('#1f3d3a', 'Farther Shore', 'ADVENTURE GAME', '#c9a95c', 'stripe', [], SERIF), ('#2a2c30', 'Voltline', 'USB-C CHARGER 65 W', '#d9b23a', 'plain', [], BOLD)],
 [('#d9691e', 'Ironhand', '20 V CORDLESS DRILL', '#22252a', 'stripe', [], COND), ('#e1b52a', 'Stakeout', 'WOOD SCREWS  #8', '#2a2a28', 'stripe', [], COND), ('#2a4a6b', 'Truecoat', 'INTERIOR PAINT  EGGSHELL', '#e9e4d8', 'band', ['#e9e4d8'], BOLD), ('#8a2a22', 'Forge & Son', 'SOCKET SET  42 PC', '#1f1f1f', 'stripe', [], SLAB), ('#3c3f43', 'Grabber', 'WORK GLOVES', '#d9691e', 'stripe', [], COND), ('#45693a', 'Good Dirt', 'POTTING SOIL', '#2d2018', 'band', ['#3a2a1c'], SLAB), ('#efeee9', 'Lumen', 'LED BULBS  4 PACK', '#e1b52a', 'plain', [], BOLD, '#33342f'), ('#1f5f6b', 'Drainaway', 'PLUMBING KIT', '#c9d9da', 'stripe', [], BOLD)],
 [('#23394a', 'The Long Coast', 'M. ARDEN', '#c9b48a', 0), ('#7c2a24', 'Red Hour', 'J. P. LOWE', '#e6b04a', 1), ('#d9cdb4', 'Small Rooms', 'ELSA WREN', '#8a4b34', 3), ('#1c2620', 'Pinewood', 'T. HALLORAN', '#6f8f5a', 0), ('#c98a2f', 'How to Bake Bread', 'ANA RUIZ', '#7a4a20', 2), ('#3a2f55', 'Night Trains', 'O. BECKETT', '#d6a5b8', 1), ('#2f5d62', 'Maps of Nowhere', 'I. SATO', '#e2d7b8', 2), ('#a34a5a', 'Letters, Mostly', 'R. QUILL', '#f0dcc8', 3)],
 [('#d8b8a0', 'Wick & Wax', 'CEDAR CANDLE', '#7a5238', 'plain', [], SERIF, '#4a3224'), ('#2f4a5c', 'Harbor Goods', 'ENAMEL MUG', '#e6ddcb', 'plain', [], SERIF), ('#b8473a', 'Wish You Were Here', 'POSTCARD SET', '#f0c88a', 'stripe', [], SERIF), ('#6a7f5a', 'Fern Street', 'SEED TINS', '#e6e2c8', 'plain', [], SERIF), ('#e2d6be', 'Paper Moon', 'NOTECARDS', '#a8562f', 'plain', [], SERIF, '#5a3a28'), ('#3a3438', 'Good Knight', 'CHESS TRAVEL SET', '#c9a35a', 'stripe', [], SLAB), ('#8a5a78', 'Lavender Hill', 'BATH SALTS', '#e8d4e4', 'plain', [], SERIF), ('#c9912f', 'Toy Bureau', 'WOODEN BLOCKS', '#2f5a7a', 'stripe', [], SLAB)],
]
sheet = Image.new('RGB', (S * 8, S * 8))
for j, row in enumerate(G):
    for i, g in enumerate(row):
        im = can(*g) if j == 2 else book(*g) if j == 6 else pack(*g)
        n = np.random.default_rng(j * 8 + i).normal(0, 3.2, (S, S, 1)); im = Image.fromarray(np.clip(np.asarray(im).astype(np.float32) + n, 0, 255).astype(np.uint8)); sheet.paste(im, (i * S, j * S))
sheet.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'wheelie-city', 'assets', 'tex', 'goods.webp'), quality=80, method=6)
