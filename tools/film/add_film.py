#!/usr/bin/env python3
"""필름 틀(film_frame.css + film_frame.js)을 작품 페이지에 넣는다. 이미 들어 있으면 지금 것으로 바꾼다.

  python3 add_film.py <index.html> --no A01 --title 운해 [--stage '#stage'] [--hint '마우스 힌트|터치 힌트'] [--cut one|strip] [--fit center]

- --cut one(기본, v2, 2026-12-26부터 모든 작품): 컷 하나에 작품 한 장(세로 9:16·가로 16:9), 앞뒤 컷에 같은 그림을 비춤.
  <head>의 한 줄이 작품 코드보다 먼저 그림 칸 WebGL의 preserveDrawingBuffer를 켠다(비추기용).
- --cut strip: 예전 v1(3:4·4:3 컷이 이어지고 그림이 띠 안쪽 전체). --fit center는 v1에서만 뜻이 있음

- <head> 끝: 화면 깜빡임 없이 html.film을 먼저 붙이는 한 줄 + 글꼴 + CSS
- 본문: 저작권 띠 스크립트(// 저작권 띠) 바로 앞, 없으면 </body> 앞에 JS (띠를 지우고 멈추려면 그보다 먼저 돌아야 함)
"""
import argparse, html, json, pathlib, re, sys

HERE = pathlib.Path(__file__).resolve().parent
H0, H1 = '<!-- film-frame:head -->', '<!-- /film-frame:head -->'
B0, B1 = '<!-- film-frame:body -->', '<!-- /film-frame:body -->'
FONT = ('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700'
        '&family=Noto+Sans+KR:wght@600;700&display=swap">')
EARLY = ("<script>if (!/[?&]ui=(0|console)(&|$)/.test(location.search)) "
         "document.documentElement.classList.add('film');</script>")
# v2: 앞뒤 컷에 그림을 비추려면 그림 칸 WebGL이 마지막 장면을 남겨 둬야 함 → 작품 코드보다 먼저 getContext를 감쌈 (?ui=0·console 제외)
EARLY_ONE = ("<script>if (!/[?&]ui=(0|console)(&|$)/.test(location.search)) {{ const gc = HTMLCanvasElement.prototype.getContext; "
             "HTMLCanvasElement.prototype.getContext = function (t, o) {{ if (/^(experimental-)?webgl/.test(String(t)) && this.closest && this.closest({sel})) "
             "o = Object.assign({{}}, o, {{ preserveDrawingBuffer: true }}); return gc.call(this, t, o); }}; }}</script>")


def strip(s, a, b):
    i = s.find(a)
    if i < 0:
        return s
    j = s.index(b, i) + len(b)
    if s[j:j + 1] == '\n':
        j += 1
    return s[:i] + s[j:]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('page')
    ap.add_argument('--no', required=True)
    ap.add_argument('--title', required=True)
    ap.add_argument('--stage', default='#stage')
    ap.add_argument('--hint', default='')
    ap.add_argument('--fit', default='', choices=['', 'center'], help='center: 주인공이 가운데인 작품, 늘 가운데 한 장')
    ap.add_argument('--cut', default='one', choices=['one', 'strip'], help='one(기본): 컷 하나에 작품 한 장 (세로 9:16·가로 16:9) · strip: 예전 v1')
    a = ap.parse_args()
    p = pathlib.Path(a.page)
    s = p.read_text(encoding='utf-8')
    css = (HERE / 'film_frame.css').read_text(encoding='utf-8').strip()
    js = (HERE / 'film_frame.js').read_text(encoding='utf-8').strip()
    for code in (css, js):
        if re.search(r'</(script|style)', code, re.I):
            sys.exit('블록 안에 </script> 또는 </style>이 있음')
    s = strip(strip(s, H0, H1), B0, B1)
    early = EARLY + ('\n' + EARLY_ONE.format(sel=json.dumps(a.stage)) if a.cut == 'one' else '')
    head = f'{H0}\n{early}\n{FONT}\n<style>\n{css}\n</style>\n{H1}\n'
    i = s.index('</head>')
    s = s[:i] + head + s[i:]
    attrs = ' '.join(f'data-{k}="{html.escape(v, quote=True)}"'
                     for k, v in (('no', a.no), ('title', a.title), ('stage', a.stage), ('hint', a.hint), ('fit', a.fit), ('cut', 'one' if a.cut == 'one' else '')) if v)
    body = f'{B0}\n<script {attrs}>\n{js}\n</script>\n{B1}\n'
    m = re.search(r'<script>\s*\n// 저작권 띠', s)
    i = m.start() if m else s.rindex('</body>')
    s = s[:i] + body + s[i:]
    p.write_text(s, encoding='utf-8')
    print(f'{p}: 필름 틀 넣음 ({"저작권 띠 앞" if m else "</body> 앞"})')


if __name__ == '__main__':
    main()
