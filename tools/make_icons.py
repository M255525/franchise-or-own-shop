# 產生 PWA 圖示：奶油底＋上方藍白橘遮陽棚條紋＋雙岔路標（左藍「加盟」、右橘「自己開」）
import os
from PIL import Image, ImageDraw

BG, INK, FR, OWN, CREAM = '#F4EEE1', '#2B2A33', '#1F5A8A', '#C0561F', '#FFF8EC'
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons')
os.makedirs(out, exist_ok=True)


def draw(size, pad):
    s = 4 * size
    im = Image.new('RGB', (s, s), BG)
    d = ImageDraw.Draw(im)
    x0, x1 = pad * s, (1 - pad) * s
    w = x1 - x0
    # 遮陽棚：四色條紋＋底部波浪
    top, h = x0, w * .26
    cols = [FR, CREAM, OWN, CREAM]
    n = 8
    for i in range(n):
        d.rectangle([x0 + w * i / n, top, x0 + w * (i + 1) / n, top + h], fill=cols[i % 4])
        cx = x0 + w * (i + .5) / n
        d.pieslice([cx - w / n / 2, top + h - w / n / 2, cx + w / n / 2, top + h + w / n / 2], 0, 180, fill=cols[i % 4])
    # 路標柱
    px = x0 + w * .5
    d.rectangle([px - w * .035, top + h + w * .06, px + w * .035, x1], fill=INK)
    # 右箭頭（自己開，橘）
    y1 = top + h + w * .14
    d.polygon([(px, y1), (px + w * .34, y1), (px + w * .44, y1 + w * .08), (px + w * .34, y1 + w * .16), (px, y1 + w * .16)], fill=OWN)
    # 左箭頭（加盟，藍）
    y2 = y1 + w * .24
    d.polygon([(px, y2), (px - w * .34, y2), (px - w * .44, y2 + w * .08), (px - w * .34, y2 + w * .16), (px, y2 + w * .16)], fill=FR)
    return im.resize((size, size), Image.LANCZOS)


draw(192, .06).save(os.path.join(out, 'icon-192.png'))
draw(512, .06).save(os.path.join(out, 'icon-512.png'))
draw(512, .18).save(os.path.join(out, 'icon-maskable-512.png'))
print('ok')
