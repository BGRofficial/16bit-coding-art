"""1920x1080 캡처 → 앱 페이지 썸네일 1200x630.

가운데에서 1920x1008(1.905:1)을 잘라 면적 평균(BOX)으로 0.625배 줄인다.
도트가 정수 배가 아니라서 가장자리가 살짝 부드러워지지만, 목록·링크 미리보기는 어차피 작게 줄여 보여 준다.

사용: python3 tools/thumb/make_thumb.py <1920x1080.png> <1200x630.png> [위에서 자를 줄 수, 기본 36]
"""
import sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
y0 = int(sys.argv[3]) if len(sys.argv) > 3 else 36
im = Image.open(src).convert('RGB')
if im.size != (1920, 1080):
    sys.exit(f'1920x1080 캡처가 아님: {im.size}')
if not 0 <= y0 <= 72:
    sys.exit('위에서 자를 줄 수는 0~72')
im.crop((0, y0, 1920, y0 + 1008)).resize((1200, 630), Image.BOX).save(dst)
print('저장:', dst)
