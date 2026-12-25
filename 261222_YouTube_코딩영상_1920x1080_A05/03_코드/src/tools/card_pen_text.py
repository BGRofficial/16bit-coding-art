#!/usr/bin/env python3
"""카드판(v-1.23, 서명 v-1.24) 응원 카드의 검은 펜글씨 도트 글자와 메시지 200개·서명 한 줄을 만든다.

글씨체: 나눔손글씨 펜(Nanum Pen Script, 산돌·NAVER, SIL Open Font License 1.1).
글꼴 파일은 저장소에 넣지 않는다(글자 도트만 코드로). 받아서 경로를 준다:
  구글 폰트 'Nanum Pen Script' (https://fonts.google.com/specimen/Nanum+Pen+Script) 의 NanumPenScript-Regular.ttf
  python3 tools/card_pen_text.py NanumPenScript-Regular.ttf 메시지.md        # card_pen.js · card_msgs.js를 다시 씀
  python3 tools/card_pen_text.py NanumPenScript-Regular.ttf 메시지.md --png a.png   # 미리보기도

메시지 파일 = 사용자가 준 '크리스마스 랜덤 응원 카드 200' md: ```json 블록의 문자열 200개를 그대로 씀.
서명 = SIGN (v-1.24 사용자: "응원글 아래엔 From. 벌그래한 산타로부터 라는 문구를 적어줘" → v-1.25 "표준 맞춤법 '벌그레한'으로 바꾸고
  from으로 하지말고 언더바 (-)로 바꿔줘"). 카드에서 응원글 아래 오른쪽.
방법: 메시지에 나오는 글자만 SIZE 픽셀로 하나씩 그려(기준선 맞춤) 칸마다 밝기가 INK보다 크면 잉크, MID보다 크면
번진 테(중간 색), 아니면 종이. 글자마다 [나아가기×10, 왼쪽, 기준선 위 줄, 너비, 높이] + 2비트 칸(0 종이 · 1 테 · 2 잉크)을
바이트로 묶어 base64 하나로. Pillow 필요.
"""
import base64
import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SIZE = 24          # 글자 크기(도트): 22면 받침 많은 글자가 뭉개지고 24부터 또렷함(미리보기로 고름)
INK = 140          # 이보다 진하면 잉크
MID = 55           # 이보다 진하면 번진 테
LINE = 26          # 줄 간격(도트)
SIGN = '- 벌그레한 산타로부터'   # 응원글 아래 서명 (v-1.24, v-1.25에 맞춤법·줄표)


def glyphs(fp, chars):
    f = ImageFont.truetype(fp, SIZE)
    asc, desc = f.getmetrics()
    out = []
    for c in chars:
        adv = f.getlength(c)
        if c == ' ':
            out.append((c, round(adv * 10), 0, 0, 0, 0, b''))
            continue
        pad = SIZE
        im = Image.new('L', (SIZE * 3, SIZE * 3), 0)
        ImageDraw.Draw(im).text((pad, pad + asc), c, font=f, fill=255, anchor='ls')
        px = im.load()
        cells = [[0] * im.size[0] for _ in range(im.size[1])]
        xs, ys = [], []
        for y in range(im.size[1]):
            for x in range(im.size[0]):
                v = px[x, y]
                t = 2 if v > INK else 1 if v > MID else 0
                cells[y][x] = t
                if t:
                    xs.append(x)
                    ys.append(y)
        x0, x1, y0, y1 = min(xs), max(xs) + 1, min(ys), max(ys) + 1
        w, h = x1 - x0, y1 - y0
        bits = bytearray((w * h + 3) // 4)
        for j in range(h):
            for i in range(w):
                k = j * w + i
                bits[k >> 2] |= cells[y0 + j][x0 + i] << ((k & 3) * 2)
        out.append((c, round(adv * 10), x0 - pad, y0 - (pad + asc), w, h, bytes(bits)))
    return out, asc


def main():
    fp, md = sys.argv[1], sys.argv[2]
    text = Path(md).read_text(encoding='utf-8')
    msgs = json.loads(re.search(r'```\s*json\s*(\[.*?\])\s*```', text, re.S).group(1))
    assert len(msgs) == 200 and len(set(msgs)) == 200, len(msgs)
    chars = sorted(set(''.join(msgs)) | set(SIGN) | {' '})
    gl, asc = glyphs(fp, chars)
    data = b''.join(g[6] for g in gl)
    met = [v for g in gl for v in g[1:6]]
    src = Path(__file__).resolve().parent.parent
    js = (
        '// @ts-check\n'
        '// 카드판 v-1.23 응원 카드 펜글씨(v-1.24 서명 글자 더함): 나눔손글씨 펜(Nanum Pen Script, 산돌·NAVER, SIL OFL 1.1)의 글자 도트.\n'
        '// tools/card_pen_text.py가 만든 파일(손으로 고치지 않음). 글꼴 파일은 넣지 않고 메시지 200개·서명에 나오는 글자만 SIZE 도트로 그려 둠.\n'
        '// 칸 = 0 종이 · 1 번진 테(중간 색) · 2 잉크. 글자마다 [나아가기×10, 왼쪽, 기준선 위 줄(음수), 너비, 높이]\n'
        f'export const PEN = {{ size: {SIZE}, asc: {asc}, line: {LINE} }};\n'
        f'const CHARS = {json.dumps("".join(chars), ensure_ascii=False)};\n'
        f'const MET = {json.dumps(met, separators=(",", ":"))};\n'
        f"const DATA = '{base64.b64encode(data).decode()}';\n"
        '/** @typedef {{ adv: number, x: number, y: number, w: number, h: number, mid: Uint8Array, ink: Uint8Array }} PenGlyph */\n'
        '/** @type {Map<string, PenGlyph> | null} */ let MAP = null;\n'
        '/** 글자 표를 한 번 풂 (처음 부를 때) */\n'
        'function table() {\n'
        '  if (MAP) return MAP;\n'
        '  const raw = Uint8Array.from(atob(DATA), (c) => c.charCodeAt(0));\n'
        '  MAP = new Map();\n'
        '  let o = 0, i = 0;\n'
        '  for (const c of CHARS) {\n'
        '    const [adv, x, y, w, h] = MET.slice(i * 5, i * 5 + 5), mid = new Uint8Array(w * h), ink = new Uint8Array(w * h);\n'
        '    for (let k = 0; k < w * h; k++) { const t = (raw[o + (k >> 2)] >> ((k & 3) * 2)) & 3; if (t === 1) mid[k] = 1; else if (t === 2) ink[k] = 1; }\n'
        '    MAP.set(c, { adv: adv / 10, x, y, w, h, mid, ink });\n'
        '    o += (w * h + 3) >> 2; i++;\n'
        '  }\n'
        '  return MAP;\n'
        '}\n'
        '/** 글자 하나 (표에 없으면 null) @param {string} c */\n'
        'export const penGlyph = (c) => table().get(c) || null;\n'
        '/** 한 줄 너비(도트) @param {string} s */\n'
        'export function penWidth(s) { let w = 0; for (const c of s) w += penGlyph(c)?.adv ?? PEN.size * 0.5; return Math.ceil(w); }\n'
        '/** 띄어쓰기 자리에서 줄을 나눔 (한 낱말이 maxW보다 길면 그 낱말만 한 줄) @param {string} s @param {number} maxW */\n'
        'export function penWrap(s, maxW) {\n'
        '  /** @type {string[]} */ const out = [];\n'
        '  let cur = \'\';\n'
        '  for (const w of s.split(\' \')) {\n'
        '    const t = cur ? cur + \' \' + w : w;\n'
        '    if (cur && penWidth(t) > maxW) { out.push(cur); cur = w; } else cur = t;\n'
        '  }\n'
        '  if (cur) out.push(cur);\n'
        '  return out;\n'
        '}\n'
    )
    (src / 'card_pen.js').write_text(js, encoding='utf-8')
    mj = (
        '// @ts-check\n'
        '// 카드판 v-1.23 응원 카드 메시지 200개: 사용자가 준 md "크리스마스 랜덤 응원 카드 200"의 json 블록 그대로(순서 같음).\n'
        '// tools/card_pen_text.py가 씀. 고칠 땐 md(서명은 SIGN)를 고치고 다시 돌림(펜글씨 글자도 같이 바뀜)\n'
        'export const MSGS = [\n' + ''.join(f'  {json.dumps(m, ensure_ascii=False)},\n' for m in msgs) + '];\n'
        '/** 응원글 아래 서명 (v-1.24, v-1.25 사용자: 표준 맞춤법 "벌그레한", From 대신 줄표) */\n'
        f'export const SIGN = {json.dumps(SIGN, ensure_ascii=False)};\n'
    )
    (src / 'card_msgs.js').write_text(mj, encoding='utf-8')
    print(f'글자 {len(chars)}개, 데이터 {len(data)} 바이트(base64 {len(base64.b64encode(data))}), 메시지 {len(msgs)}개 + 서명')
    if '--png' in sys.argv:
        prev(gl, asc, msgs[:12] + [SIGN], sys.argv[sys.argv.index('--png') + 1])


def prev(gl, asc, msgs, path):
    G = {g[0]: g for g in gl}
    im = Image.new('RGB', (420, len(msgs) * (LINE + 6) + 10), (251, 245, 230))
    for n, m in enumerate(msgs):
        x, base = 6.0, 8 + n * (LINE + 6) + asc
        for c in m:
            g = G[c]
            _, adv, gx, gy, w, h, bits = g
            for k in range(w * h):
                t = (bits[k >> 2] >> ((k & 3) * 2)) & 3
                if t:
                    px, py = round(x) + gx + k % w, base + gy + k // w
                    if 0 <= px < im.size[0] and 0 <= py < im.size[1]:
                        im.putpixel((px, py), (26, 20, 16) if t == 2 else (120, 108, 94))
            x += adv / 10
    im.resize((im.size[0] * 2, im.size[1] * 2), Image.NEAREST).save(path)


if __name__ == '__main__':
    main()
