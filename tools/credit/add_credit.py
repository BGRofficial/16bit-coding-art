"""작품 페이지(index.html)에 저작권 띠(server_7095)를 넣는다.

띠는 그림(#stage) 바로 아래, 조작 막대(#bar) 위에 놓이는 검은 띠이고, 그리는 코드는 같은 폴더의 credit_band.js다.
?ui=0(그림만)에서는 숨겨지므로 영상·캡처 화면은 바뀌지 않는다.

사용:  python3 tools/credit/add_credit.py <index.html> [더 많은 파일 ...]
       (파일을 그 자리에서 고친다. 이미 띠가 있는 파일은 건너뛴다)
"""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
JS = (HERE / 'credit_band.js').read_text(encoding='utf-8')

CSS = """  /* 저작권 띠: 그림과 조작 막대 사이 검은 띠 (credit_band.js가 도트로 그림, ?ui=0에선 숨김) */
  #credit { flex: none; display: block; position: static; transform: none; width: 100%; height: var(--crh, 26px);
            background: #000; image-rendering: pixelated; image-rendering: crisp-edges; touch-action: auto; }
  body.bare #credit { display: none; }
"""
TAG = '<canvas id="credit" role="img" aria-label="© server_7095"></canvas>'


def add_credit(s: str) -> str:
    if 'id="credit"' in s:
        raise ValueError('이미 띠가 있음')
    if s.count('</style>\n</head>') != 1 or s.count('</body>') != 1:
        raise ValueError('</style></head> 또는 </body>를 하나로 찾지 못함')
    if '<div id="stage">' in s:                        # 막대·콘솔이 있는 페이지: #stage 바로 아래
        i = s.index('<div id="stage">')
        j = s.index('</div>', i) + len('</div>')
        css = CSS
    elif '<canvas id="view"' in s:                     # 막대·콘솔이 없는 pixelcore 페이지: 그림 바로 아래(맨 밑)
        i = s.index('<canvas id="view"')
        j = s.index('</canvas>', i) + len('</canvas>')
        css = CSS + "  #view { height: calc(100vh - var(--crh, 26px)); height: calc(100dvh - var(--crh, 26px)); }\n"
    else:
        raise ValueError('그림 자리(#stage 또는 #view)를 찾지 못함')
    s = s[:j] + '\n' + TAG + s[j:]
    s = s.replace('</style>\n</head>', css + '</style>\n</head>')
    return s.replace('</body>', '<script>\n' + JS + '</script>\n</body>')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    for name in sys.argv[1:]:
        p = Path(name)
        try:
            p.write_text(add_credit(p.read_text(encoding='utf-8')), encoding='utf-8')
            print('띠 넣음:', p)
        except ValueError as e:
            print('건너뜀:', p, '-', e)
