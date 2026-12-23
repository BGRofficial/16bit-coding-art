#!/usr/bin/env python3
"""카드판(v-1.8) 인트로의 손글씨 'Merry / Christmas' 도트 마스크를 만든다.

글씨체: Norican (Vernon Adams, SIL Open Font License 1.1, https://github.com/googlefonts/NoricanFont).
글꼴 파일은 저장소에 넣지 않는다. 받아서 경로를 준다:
  curl -O https://raw.githubusercontent.com/google/fonts/main/ofl/norican/Norican-Regular.ttf
  python3 tools/card_script_text.py Norican-Regular.ttf          # card_intro.js의 SCRIPT 줄을 찍음
  python3 tools/card_script_text.py Norican-Regular.ttf --png a.png   # 미리보기

방법: 'Christmas'가 폭 W도트가 되게 8배 크기로 그리고, 'Merry'는 0.64배로 오른쪽 위에 조금 겹쳐 얹은 뒤
8×8 칸 평균이 0.42를 넘는 칸만 도트로 남긴다. 도트 하나에 글자 번호(m = Merry, c = Christmas)를 적어
card_intro.js가 줄마다 금박 그러데이션을 따로 줄 수 있게 한다. 겹친 칸은 Merry 쪽.
한 줄은 '<수><글자>' 반복(예: 12.3m4.)으로 줄인다. Pillow, numpy 필요.
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

SS = 8            # 그리는 배율
TH = 0.42         # 칸 평균이 이보다 크면 도트
RATIO = 0.64      # Merry 크기 / Christmas 크기
DX = 0.26         # Merry 왼쪽 끝 = Christmas 폭의 이만큼 오른쪽
OVER = 0.22       # Merry 높이의 이만큼 Christmas와 겹침
SIZES = {'S': 112, 'L': 192}   # S: 휴대폰 세로(인트로 폭 약 125~150도트), L: 가로(약 384도트)


def make(fp, wide):
    probe = ImageFont.truetype(fp, 400)
    bb = probe.getbbox('Christmas')
    s2 = 400 * wide * SS / (bb[2] - bb[0])
    f2 = ImageFont.truetype(fp, int(s2))
    f1 = ImageFont.truetype(fp, int(s2 * RATIO))
    b2, b1 = f2.getbbox('Christmas'), f1.getbbox('Merry')
    w2, h2 = b2[2] - b2[0], b2[3] - b2[1]
    w1, h1 = b1[2] - b1[0], b1[3] - b1[1]
    pad = 6 * SS
    oy, x1 = int(h1 * (1 - OVER)), int(w2 * DX)
    W = max(w2, x1 + w1) + 2 * pad
    H = oy + h2 + 2 * pad
    W += (-W) % SS
    H += (-H) % SS
    layers = []
    for word, font, pos in (('Merry', f1, (pad + x1 - b1[0], pad - b1[1])),
                            ('Christmas', f2, (pad - b2[0], pad + oy - b2[1]))):
        im = Image.new('L', (W, H), 0)
        ImageDraw.Draw(im).text(pos, word, font=font, fill=255)
        layers.append(np.array(im.resize((W // SS, H // SS), Image.BOX)).astype(np.float32) / 255)
    m, c = layers
    on = np.maximum(m, c) > TH
    ys, xs = np.where(on)
    sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
    on, m, c = on[sl], m[sl], c[sl]
    grid = np.where(on, np.where(m >= c, 'm', 'c'), '.')
    return grid


def rle(row):
    out, i = [], 0
    while i < len(row):
        j = i
        while j < len(row) and row[j] == row[i]:
            j += 1
        out.append(f'{j - i}{row[i]}')
        i = j
    return ''.join(out)


def main():
    fp = sys.argv[1]
    grids = {k: make(fp, w) for k, w in SIZES.items()}
    if '--png' in sys.argv:
        out = sys.argv[sys.argv.index('--png') + 1]
        tiles = []
        for g in grids.values():
            img = np.zeros(g.shape + (3,), np.uint8)
            img[:] = (14, 20, 44)
            img[g == 'm'] = (240, 200, 90)
            img[g == 'c'] = (220, 170, 70)
            tiles.append(Image.fromarray(img).resize((g.shape[1] * 4, g.shape[0] * 4), Image.NEAREST))
        G = Image.new('RGB', (max(t.width for t in tiles) + 20, sum(t.height + 10 for t in tiles) + 10), (40, 40, 40))
        y = 10
        for t in tiles:
            G.paste(t, (10, y))
            y += t.height + 10
        G.save(out)
        return
    print('/** 손글씨 두 줄 (tools/card_script_text.py가 만든 것, 글씨체 Norican · OFL). m = Merry, c = Christmas, \'.\' = 빈칸 */')
    print('const SCRIPT = {')
    for k, g in grids.items():
        rows = ','.join("'" + rle(''.join(r)) + "'" for r in g)
        print(f'  {k}: {{ w: {g.shape[1]}, h: {g.shape[0]}, rows: [{rows}] }},')
    print('};')


if __name__ == '__main__':
    main()
