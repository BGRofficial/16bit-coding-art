"""라이딩(A04) v1.1: 제미나이 픽셀 아트에서 오토바이·라이더 도트를 떼어 index.html 의 ART 표를 만든다.

사용법: python3 extract_pixel_art.py <픽셀아트.png> <출력.json>
  1) 2688×1512 그림을 도트 1개 = 10.5픽셀 격자로 되돌려 256×144 도트로 만든다 (칸 안쪽 픽셀의 중앙값)
  2) 줄마다 오토바이 바깥 양옆(x 40~77, 180~219)의 배경 색과 비교해 전경을 가른다
  3) 위쪽 산·다리 띠, 헬멧 바이저, 거울, 바구니, 바퀴 원판 안은 따로 규칙을 둔다
  4) 부품 번호(1 차체, 2 팔·허벅지, 3 판초, 4 헬멧)를 붙이고 80색으로 줄인다
원본 그림은 공개 저장소에 넣지 않는다 (프로젝트 파일 riding/ 에만 있다).
필요: numpy, pillow, scipy, matplotlib
"""
import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from matplotlib.path import Path

src, dst = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGB')).astype(int)
CELL = im.shape[1] / 256
a = np.zeros((144, 256, 3), int)
for j in range(144):
    for i in range(256):
        c = im[int(CELL * j + 2.5):int(CELL * j + 8.5), int(CELL * i + 2.5):int(CELL * i + 8.5)].reshape(-1, 3)
        a[j, i] = np.median(c, axis=0)

X0, X1, Y0, Y1 = 76, 180, 46, 132
C = a[Y0:Y1, X0:X1]
h, w, _ = C.shape
yy, xx = np.mgrid[Y0:Y1, X0:X1]
r_, g_, b_ = C[..., 0], C[..., 1], C[..., 2]
lum = C.mean(axis=2); chroma = C.max(axis=2) - C.min(axis=2)
dist = np.zeros((h, w))
for j in range(Y0, Y1):
    rows = [r for r in (j - 1, j, j + 1) if 0 <= r < 144]
    bg = np.concatenate([a[r, 40:78] for r in rows] + [a[r, 180:220] for r in rows])
    for i in range(X0, X1):
        dist[j - Y0, i - X0] = np.abs(bg - a[j, i]).sum(axis=1).min()

def poly(pts): return Path(pts).contains_points(np.c_[xx.ravel() + 0.5, yy.ravel() + 0.5]).reshape(h, w)
def circ(cx, cy, r): return np.hypot(xx + 0.5 - cx, yy + 0.5 - cy) <= r
fg0 = dist > 18
warm = (r_ > b_ + 12) & (chroma > 30)          # 갈색·주황·빨강
green = (g_ > r_ + 4) & (g_ > b_) & (chroma > 12)
neutral = chroma <= 14
upper = yy <= 78
helmet = circ(122.4, 57.6, 7.6)
mirrors = poly([(134, 68), (145, 68), (146, 79), (133, 79)])
fg = fg0.copy()
fg[upper] = (fg0 & ((lum < 100) | green | (warm & (lum < 150)) | helmet | (mirrors & neutral & (lum < 235))))[upper]
# 헬멧 안(바이저 포함): 분홍 하늘만 뺀다
fg |= helmet & (yy <= 63) & ~(r_ > b_ + 15) & ((xx > 115) | (lum < 100))
fg[helmet & (xx <= 115) & (lum >= 100)] = False
# 거울: 무채색 도트 (다리 난간 줄 y72의 밝은 회색은 뺀다)
mbox = poly([(135, 68), (145, 68), (145, 78), (135, 78)])
fg[mbox] = ((chroma <= 17) & ~((yy == 72) & (lum > 160)) & ~((yy == 65)))[mbox] | (fg & (lum < 100))[mbox]
# 바구니: 철사는 무채색이거나 어둡다
basket = poly([(149, 83), (165, 83), (165, 99), (149, 99)])
fg[basket] = ((b_ - r_ <= 12) | (lum < 125))[basket]
fg[yy >= 129] = False                            # 길 그림자
body = poly([(84, 86), (172, 86), (172, 122), (84, 122)])
fg |= body & green & (dist > 8)
fg[(yy >= 122) & ~(circ(99.5, 115.5, 13.6) | circ(159.75, 115.75, 13.6))] = False
# 바퀴 원판 안: 앞에 있는 부품만 남기고 비운다 (바퀴는 코드가 그린다)
RW, FW = (99.5, 115.5), (159.75, 115.75)
WR = 13.6
rear_front = poly([(89, 113), (124, 113), (124, 120), (89, 120)]) | poly([(101, 95), (106, 95), (106, 111), (101, 111)]) | poly([(104, 109), (124, 109), (124, 113), (104, 113)])
front_front = poly([(151, 102), (157, 102), (162, 117), (158, 118)])
wheel_in = circ(*RW, WR) | circ(*FW, WR)
keep_in = green | rear_front | front_front
fg[wheel_in & ~keep_in] = False
# 연결 성분: 큰 덩어리 + 거울처럼 떨어진 작은 조각(거울 상자 안)
lab, n = ndi.label(fg)
sizes = ndi.sum(fg, lab, range(1, n + 1))
keep = np.zeros(n + 1, bool)
for k in range(1, n + 1):
    comp = lab == k
    if sizes[k - 1] >= 40 or (comp & mirrors).any() or (comp & basket).any() or (comp & wheel_in).any(): keep[k] = True
fg = keep[lab] & fg
# 작은 구멍(6칸 이하)은 메운다. 바퀴 원판 안과 바구니는 그대로
holes = ndi.binary_fill_holes(fg) & ~fg
hl, hn = ndi.label(holes)
for k in range(1, hn + 1):
    comp = hl == k
    if comp.sum() <= 6 and not (comp & (wheel_in | basket)).any(): fg |= comp
# ---- 부품 나누기: 1 차체, 2 라이더(팔·허벅지), 3 판초, 4 머리 ----
L = np.where(fg, 1, 0)
dark = (lum < 82) & (chroma < 30)
head = fg & ((helmet & (yy <= 64)) | (poly([(116, 59), (130, 59), (130, 65), (116, 65)]) & ~dark) | (poly([(119, 60), (130, 60), (130, 65), (119, 65)])))
# 판초 영역: 아랫단은 시트 위로 흘러내려 엉덩이·허벅지 옆(y 94)까지 덮는다. 여기를 88줄에서 자르면 그 아래 판초 도트가
# 차체로 남아, 판초가 움직일 때 88줄에 가로로 잘린 선이 생긴다
pon_region = poly([(94, 58), (118, 56), (121, 64), (131, 66), (133, 84), (127, 88), (122, 95), (100, 95), (96, 89), (93, 80)])
poncho = fg & dark & pon_region & ~head & ~((yy >= 88) & (r_ > b_ + 4))   # 아랫단 쪽 어두운 갈색은 시트 그림자
jeans = (b_ > r_ + 14) & (chroma > 20) & (lum < 140)
arm_region = poly([(120, 70), (144, 72), (144, 84), (120, 84)])
rider = fg & ~poncho & ~head & ((jeans & (yy < 101) & (xx < 140)) | (arm_region & (warm | (~green & ~neutral) | (lum < 95)) & (xx < 141)))
L[rider] = 2; L[poncho] = 3; L[head] = 4
# 판초 위의 밝은 주름선(회색)과 청바지 색으로 잘못 잡힌 점도 판초다: 8이웃 중 판초가 많으면 판초로 (더 바뀌지 않을 때까지).
# 이게 차체·라이더로 남으면 판초가 펄럭일 때 그 도트만 제자리에 남아 천에서 떨어져 보인다
K8 = np.ones((3, 3), int)
for _ in range(6):
    nb = ndi.convolve((L == 3).astype(int), K8, mode='constant') - (L == 3)
    add = fg & pon_region & (((L == 1) & (nb >= 5)) | ((L == 2) & (nb >= 6)))
    if not add.any(): break
    L[add] = 3
# 판초 본체와 떨어진 1~3도트 판초 조각은 둘레에 가장 많은 부품으로 (판초만 움직일 때 떨어진 점으로 보이지 않게)
pl, pn = ndi.label(L == 3)
psz = ndi.sum(L == 3, pl, range(1, pn + 1))
for k in range(1, pn + 1):
    if psz[k - 1] > 3: continue
    comp = pl == k
    ring = ndi.binary_dilation(comp) & ~comp & (L > 0) & (L != 3)
    if ring.any(): L[comp] = np.bincount(L[ring]).argmax()

# ---- 80색 팔레트 (k-평균, 가장 먼 점부터 시작해 드문 색도 남긴다) ----
fg = L > 0
X = C[fg].astype(float)
uniq = np.unique(C[fg], axis=0).astype(float)
NP = 80
cent = [uniq[0]]
dmin = ((uniq - uniq[0]) ** 2).sum(1)
for k in range(1, NP):
    j = int(dmin.argmax()); cent.append(uniq[j]); dmin = np.minimum(dmin, ((uniq - uniq[j]) ** 2).sum(1))
cent = np.array(cent)
rng = np.random.default_rng(7)
for it in range(40):
    idx = ((X[:, None, :] - cent[None]) ** 2).sum(2).argmin(1)
    for k in range(NP):
        m = idx == k
        cent[k] = X[m].mean(0) if m.any() else uniq[rng.integers(len(uniq))]
pal = np.round(cent).astype(int); idx = ((X[:, None, :] - pal[None]) ** 2).sum(2).argmin(1)
used = sorted(set(idx.tolist())); remap = {u: k for k, u in enumerate(used)}; pal = pal[used]
AL = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+/!#$%&()*,-:;<=>?@[]^_{|}~'
px = np.full((h, w), '.', dtype='<U1'); px[fg] = [AL[remap[i]] for i in idx]
lb = np.where(fg, L, 0).astype(str)
json.dump({'x0': X0, 'y0': Y0, 'w': w, 'h': h, 'pal': ['%02X%02X%02X' % tuple(c) for c in pal],
           'px': [''.join(r) for r in px], 'lb': [''.join(r) for r in lb]}, open(dst, 'w'), ensure_ascii=False)
print('colors', len(pal), 'dots', int(fg.sum()))
