# 큐브 포스터(우주선 이동 방향) 영어판: 원본(original.png, A4 300dpi)의 한글 글자 자리를 배경 그라데이션으로 지우고 영어를 쓴다.
# 사용: python -I -X utf8 english-docs/05-cube-poster/make_en.py  → poster-en.png
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

D = Path(__file__).parent
im = Image.open(D / 'original.png').convert('RGB')
W, H = im.size
K = W / 1414  # 아래 좌표는 1414px 폭 미리보기 기준
px = im.load()

def strip(y, xs):  # 그 줄에서 xs 칸들의 배경(흰 글자·화살표는 뺀다) 평균과 결 세기
    s = [px[x, y] for x in xs if 0 <= x < W and sum(px[x, y]) < 360]
    if not s:
        return None
    m = tuple(sum(c[i] for c in s) / len(s) for i in range(3))
    sd = (sum((c[0] - m[0]) ** 2 for c in s) / len(s)) ** 0.5
    return m, sd

def erase(x0, y0, x1, y1):
    # 지울 칸 바로 왼쪽·오른쪽 띠(40px)의 같은 줄 색을 x로 이어 칠하고, 원본과 같은 세기의 결(노이즈)을 얹는다.
    rnd = random.Random(1)
    X0, X1 = int(x0 * K), int(x1 * K)
    for y in range(int(y0 * K), int(y1 * K)):
        l = strip(y, range(X0 - 40, X0)); r = strip(y, range(X1, X1 + 40))
        l = l or r; r = r or l
        sd = (l[1] + r[1]) / 2
        for x in range(X0, X1):
            t = (x - X0) / max(1, X1 - X0)
            n = rnd.gauss(0, sd)
            px[x, y] = tuple(int(l[0][i] + (r[0][i] - l[0][i]) * t + n) for i in range(3))

def font(size, weight):
    f = ImageFont.truetype('C:/Windows/Fonts/NotoSansKR-VF.ttf', int(size * K))
    f.set_variation_by_axes([weight])
    return f

d = ImageDraw.Draw(im)

# 제목 — 밑줄(312)은 남긴다
erase(290, 195, 1125, 300)
title, tf = 'SPACESHIP  MOVEMENT', font(56, 700)
track = 0.14 * 56 * K
widths = [d.textlength(ch, font=tf) for ch in title]
total = sum(widths) + track * (len(title) - 1)
x = (282 + 1132) / 2 * K - total / 2
for ch, w in zip(title, widths):
    d.text((x, 248 * K), ch, font=tf, fill='white', anchor='lm')
    x += w + track

# 방향 이름: (지울 칸, 글자 시작 x, 가운데 y, 영어)
lf = font(40, 500)
for box, lx, cy, text in [
    ((750, 525, 870, 595), 757, 560, 'UP'),
    ((1150, 595, 1270, 660), 1157, 628, 'BACK'),
    ((112, 1080, 230, 1148), 120, 1113, 'LEFT'),
    ((1165, 1080, 1325, 1148), 1174, 1113, 'RIGHT'),
    ((315, 1570, 435, 1640), 322, 1604, 'FRONT'),
    ((750, 1585, 910, 1655), 757, 1619, 'DOWN'),
]:
    erase(*box)
    d.text((lx * K, cy * K), text, font=lf, fill='white', anchor='lm')

im.save(D / 'poster-en.png')
print('poster-en.png', im.size)
