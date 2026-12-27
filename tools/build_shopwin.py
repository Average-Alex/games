"""Wheelie City: put the photographed shop rooms (colour _c and depth _d, taken in the game) on one sheet for the shop windows.
  python tools/build_shopwin.py <folder of pictures>   writes assets/tex/shopin_c.webp and shopin_d.webp (4 x 3 rooms)"""
import os, sys
from PIL import Image
src = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'wheelie-city', 'assets', 'tex')
ORDER = ['convenience_4', 'clothes_5', 'books_4', 'cafe_3', 'pharmacy_2', 'gift_8', 'electronics_3', 'restaurant_6', 'clothes_7', 'convenience_9', 'cafe_4', 'hardware_4']
for k, (w, h), q in (('c', (1024, 544), 80), ('d', (512, 272), 92)):
    s = Image.new('RGB' if k == 'c' else 'L', (w * 4, h * 3))
    for i, n in enumerate(ORDER): s.paste(Image.open(os.path.join(src, f'{n}_{k}.png')).convert(s.mode).resize((w, h), Image.LANCZOS if k == 'c' else Image.NEAREST), (i % 4 * w, i // 4 * h))
    s.save(os.path.join(out, f'shopin_{k}.webp'), quality=q, method=6)
    if k == 'c': s.resize((1600, 638)).save(os.path.join(src, 'sheet.jpg'))
