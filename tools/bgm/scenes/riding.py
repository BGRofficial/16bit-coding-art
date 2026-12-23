"""라이딩(A04, pixelcore판): 노을 강변을 달리는 오토바이 — 달리는 바람, 낮은 노면 울림, 작은 엔진, 도로 이음매 '덜컹'.

모두 숫자로 합성한다(녹음·남의 음원 없음). 그림과 맞추는 소리는 두 가지이고, 둘 다 그림 코드의 식을 그대로 옮겨 쓴다
(페이지에서 신호를 뽑지 않는다. 그림 루프가 정확히 180초로 고정이라 식만으로 시각이 정해진다).
- 덜컹: 도로 이음매(world.js SEAMS, 한 바퀴에 36개)를 앞바퀴·뒷바퀴가 넘는 순간. bike.js의 kick(차체가 튀는 움직임)과 같은 시각.
  앞바퀴가 먼저, 뒷바퀴가 0.42초 뒤. 낮고 둔한 '덤'(150Hz 아래 잡음 덩어리)에 타이어 끝 '틱'(음높이 없는 미세 충격)을 아주 작게.
- 바람 세기: period.js gustAt(판초·억새가 받는 돌풍, 3분에 15번 바뀜). 바람은 250Hz 둘레의 낮은 띠라 12초 단위로 천천히만 변한다
  (300~3000Hz 잡음을 초당 몇 번씩 출렁이면 물소리로 들린다 — 모닥불 때 배운 것). 센 돌풍에만 아주 작은 높은 '쉬'가 섞인다.
- 노면 울림: 120Hz 둘레의 고른 '웅'(타이어가 아스팔트를 구르는 낮은 소리). 엔진: 초당 약 23번 터지는 낮은 '두두두'(300Hz 아래).
음악과 어우러지게: 음악이 큰 곳에서 바람·노면·엔진은 최대 4 dB, 덜컹은 2 dB 줄인다(덕킹).
반복 이음매 앞뒤 1.2초는 바탕이 35 %까지 잦아들고 덜컹을 두지 않는다.

곡: 늘이거나 겹치지 않고 원곡 그대로 0초부터 180초까지 쓴다(fit_music). 'Tall Grass Morning'은 181.5초이고 179.5초에
스스로 페이드아웃이 끝나며 180초 뒤는 무음이라, 곡 한 바퀴 = 그림 한 바퀴(180초)가 빠르기 변화 없이 맞는다.
곡이 끝나면 약 0.6초 쉬었다가 처음부터 다시 나온다(반복 이음매가 곡의 무음에 있어 브라우저 반복 틈도 들리지 않는다).
"""
import sys

import numpy as np

from bgmlib import (SR, CH, Stretch, db, fade, pan_gains, lowpass, highpass, chain, loop_noise, log_gauss, add_wrap,
                    grain_filter, pfilter, periodic_curve, periodic_phase, seam_lull, smoothstep, LoudnessTrack)

NAME = '라이딩'
FOLDER = '261218_YouTube_코딩영상_1920x1080_A04'
CUES = None                # 페이지 신호 파일 없음 (그림 식을 아래에 옮겨 씀)
LOOPS = 1                  # 소리 한 바퀴 = 그림 1바퀴 (페이지 period.js BGM_LOOPS)
AUDIO_SECONDS = 180.0      # 그림 루프 길이 그대로 (period.js T)
SEED = 261218
K_DUCK = 4096
LEVELED = False

# 그림 쪽 숫자 (period.js · world.js · bike.js와 같아야 한다)
T = 180.0
PTOT = 38880               # 도로 한 바퀴 길이(도트) = 초당 216도트 × 180초
W = 384
FW_X, RW_X = 239.6, 149.25  # 앞바퀴·뒷바퀴 가운데 x (bike.js FW·RW)
G = 15                     # 돌풍 칸 수 = PER(1/12)

# 부분끼리의 크기: 바람의 통합 음량을 0으로 둔 상대 LU (장면 소리 전체는 나중에 공통 기준 -37 LUFS로 맞춘다)
REL_ROAD = -4.0            # 노면 울림
REL_ENGINE = -7.0          # 엔진
REL_AIR = -15.0            # 센 돌풍의 '쉬'
REL_BUMP = -3.0            # 덜컹 (드문 소리라 들리는 순간끼리의 크기, 게이트 통합 음량 기준)


def add_args(ap):
    ap.add_argument('--duck-bed', type=float, default=4.0, help='음악이 클 때 바람·노면·엔진을 줄이는 양(dB)')
    ap.add_argument('--duck-bump', type=float, default=2.0, help='음악이 클 때 덜컹을 줄이는 양(dB)')
    ap.add_argument('--wind-db', type=float, default=0.0, help='바람 크기 조절(dB)')
    ap.add_argument('--road-db', type=float, default=0.0, help='노면 울림 크기 조절(dB)')
    ap.add_argument('--engine-db', type=float, default=0.0, help='엔진 크기 조절(dB). 끄려면 -99')
    ap.add_argument('--bump-db', type=float, default=0.0, help='덜컹 크기 조절(dB). 끄려면 -99')
    ap.add_argument('--engine-hz', type=float, default=23.0, help='엔진이 초당 터지는 횟수(기본 23 = 단기통 약 2,760rpm)')
    ap.add_argument('--lull', type=float, default=1.2, help='이음매 앞뒤로 잦아드는 길이(초)')


def lufs(x):
    return LoudnessTrack(x).measure()[0]


# ---------------------------------------------------------------- 그림 식 옮기기 (period.js · world.js)

def hash01(i, seed):
    """period.js hash와 같은 값 (32비트 정수 곱 Math.imul)."""
    M = 0xFFFFFFFF
    h = (((i & M) ^ ((seed * 0x9E3779B1) & M)) * 0x85EBCA6B) & M
    h ^= h >> 13
    h = (h * 0xC2B2AE35) & M
    h ^= h >> 16
    return h / 4294967296.0


def nP(x, per, seed):
    """period.js nP: 칸마다 hash 값을 Catmull-Rom으로 잇는 되풀이 노이즈(0~1로 자름)."""
    i = int(np.floor(x))
    f = x - i
    p0, p1, p2, p3 = (hash01((i + k) % per, seed) for k in (-1, 0, 1, 2))
    v = p1 + 0.5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)))
    return min(1.0, max(0.0, v))


def gust_at(tau):
    """period.js gustAt: 돌풍 세기 0.70~1.35."""
    return 0.70 + 0.65 * nP((tau % 1.0) * G, G, 31)


def seams():
    """world.js SEAMS: 도로 이음매 36개의 도로 위치(도트)."""
    return [int(np.floor((k + 0.15 + 0.7 * hash01(k, 77)) * PTOT / 36)) for k in range(36)]


def bump_times():
    """앞바퀴·뒷바퀴가 이음매를 넘는 시각(초, 0~180). bike.js since(D, xw): D = 초 × 216이 (이음매 − xw)를 지날 때."""
    out = []
    for k, s in enumerate(seams()):
        for wheel, x in (('f', FW_X), ('r', RW_X)):
            xw = x - W / 2
            out.append((((s - xw) % PTOT) / (PTOT / T), wheel, k))
    return sorted(out)


# ---------------------------------------------------------------- 곡

def fit_music(x):
    """곡을 늘이거나 겹치지 않고 원곡 0초부터 정확히 180초(그림 한 바퀴)로 쓴다. 음량은 건드리지 않는다.
    180초 뒤에 소리(-60 dBFS 넘음)가 남아 있으면 멈춘다(그때는 곡을 줄이거나 늘이는 다른 방법이 필요)."""
    N = int(round(AUDIO_SECONDS * SR))
    tail = x[N:]
    tail_db = 20 * np.log10(float(np.abs(tail).max()) + 1e-12) if len(tail) else -np.inf
    if tail_db > -60:
        sys.exit(f'곡이 {AUDIO_SECONDS:g}초 뒤에도 소리가 있습니다(최대 {tail_db:.0f} dBFS). 곡을 그대로 쓸 수 없습니다')
    y = np.zeros((N, CH), np.float32)
    n = min(len(x), N)
    y[:n] = x[:n]
    k = int(0.005 * SR)
    y[:k] *= fade(k, True)                             # 첫 샘플 '틱' 막기 (fade는 (n, 1) 모양)
    k = int(0.3 * SR)
    y[-k:] *= fade(k, False)                           # 이 구간은 이미 -100 dBFS 아래지만 끝을 0으로
    mono = np.abs(y).max(axis=1)
    loud = np.flatnonzero(mono > 10 ** (-60 / 20))
    first, last = (loud[0] / SR, loud[-1] / SR) if loud.size else (0.0, 0.0)
    print(f'곡을 그대로 {AUDIO_SECONDS:g}초로: 원곡 {len(x) / SR:.3f}초 중 앞 {AUDIO_SECONDS:g}초 '
          f'(소리 {first:.2f}~{last:.2f}초, 잘라 낸 뒤쪽 최대 {tail_db:.0f} dBFS, 이음매 앞뒤 무음 {AUDIO_SECONDS - last + first:.2f}초)')
    return y, dict(head=0, tail=len(x) - n, X=0, seam=N, quiet_db=-np.inf)


# ---------------------------------------------------------------- 장면 소리

def thump(rng, size):
    """덜컹 한 번 (모노, 봉우리 1): 낮고 둔한 '덤'(잡음 덩어리, 150Hz 아래) + 타이어 끝 '틱'(음높이 없는 미세 충격 1~3개, 작게)."""
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    body = rng.standard_normal(n).astype(np.float32)
    env = (1 - np.exp(-t / 0.002)) * np.exp(-t / (0.022 + 0.012 * size))
    body = grain_filter(body * env.astype(np.float32), chain(lowpass(rng.uniform(120, 170), 2), highpass(32, 2)))
    body /= max(float(np.abs(body).max()), 1e-9)
    click = np.zeros(n, np.float32)
    p = 0.0
    for _ in range(int(rng.integers(1, 4))):
        L = max(6, int(SR * rng.uniform(0.0002, 0.0008)))
        q = int(p)
        k = np.arange(L, dtype=np.float32)
        click[q:q + L] += rng.standard_normal(L).astype(np.float32) * np.exp(-k / max(L / 4.0, 1.0)) * np.float32(rng.uniform(0.5, 1.0))
        p += SR * rng.uniform(0.004, 0.012)
    click = grain_filter(click, chain(highpass(rng.uniform(500, 900), 2), lowpass(rng.uniform(2500, 4000), 2)))
    click /= max(float(np.abs(click).max()), 1e-9)
    g = body + click * np.float32(db(-16))
    return g / max(float(np.abs(g).max()), 1e-9)


def bumps(N, rng, lull_s):
    """도로 이음매 덜컹 (N, 2). 이음매마다 세기를 조금씩 다르게(0.65~1), 뒷바퀴는 0.85배. 앞바퀴는 살짝 오른쪽, 뒷바퀴는 살짝 왼쪽."""
    out = np.zeros((N, CH), np.float32)
    amp_k = 0.65 + 0.35 * rng.random(36)
    n = 0
    for t, wheel, k in bump_times():
        if t < lull_s or t > N / SR - lull_s:
            continue
        a = amp_k[k] * (1.0 if wheel == 'f' else 0.85)
        g = thump(rng, a) * np.float32(a)
        gl, gr = pan_gains(0.15 if wheel == 'f' else -0.15)
        add_wrap(out, g, int(round(t * SR)), gl, gr)
        n += 1
    return out, n


def gust_curve(N):
    """그림의 돌풍 세기(0.70~1.35)를 N샘플로."""
    K = 4096
    st = Stretch(N)
    return st(np.array([gust_at(i / K) for i in range(K)], np.float32))


def wind(N, rng, g):
    """달리는 바람 (N, 2)과 센 돌풍의 '쉬' (N, 2). 세기는 그림 돌풍을 따라 12초 단위로 천천히."""
    gn = np.clip((g - 0.70) / 0.65, 0, 1)
    low = loop_noise(rng, N, chain(log_gauss(250, 1.2), highpass(45, 2), lowpass(900, 2)), corr=0.25)
    air = loop_noise(rng, N, chain(highpass(2500, 2), lowpass(6500, 2)), corr=0.3)
    gs = smoothstep(0.55, 1.0, gn) ** 1.5
    return low * (0.35 + 0.65 * gn)[:, None], air * gs[:, None].astype(np.float32)


def road(N, rng):
    """노면 울림 (N, 2): 120Hz 둘레의 고른 '웅', 아주 천천히 5 %만 변한다."""
    st = Stretch(N)
    slow = st(periodic_curve(rng, 1024, 2, 10, 0.5))
    x = loop_noise(rng, N, chain(log_gauss(120, 0.9), highpass(40, 2), lowpass(450, 2)), corr=0.6)
    return x * (1 + 0.05 * slow)[:, None]


def engine(N, rng, hz):
    """엔진 (N, 2): 초당 약 hz번 터지는 짧은 잡음 덩어리를 300Hz 아래로 거른 낮은 '두두두'. 가운데(오토바이 자리).
    터지는 간격·세기를 조금씩 흔들고(±0.6ms, 약 ±18 %), 회전수는 한 바퀴에 2~8번 ±1 %로 천천히 오르내린다."""
    st = Stretch(N)
    f = hz * (1 + 0.01 * st(periodic_curve(rng, 1024, 2, 8, 0.5)))
    ph = periodic_phase(f)
    fire = np.flatnonzero(np.diff(ph) < 0) + 1
    e = np.zeros(N, np.float32)
    for p in fire:
        L = int(SR * rng.uniform(0.004, 0.009))
        q = (int(p) + int(rng.normal(0, 0.0006 * SR))) % N
        k = np.arange(L, dtype=np.float32)
        burst = rng.standard_normal(L).astype(np.float32) * np.exp(-k / (L / 3.0)) * np.float32(np.exp(rng.normal(0, 0.18)))
        end = q + L
        if end <= N:
            e[q:end] += burst
        else:
            e[q:] += burst[:N - q]
            e[:end - N] += burst[N - q:]
    x = pfilter(e, chain(lowpass(300, 2), highpass(30, 2)))
    x /= max(float(x.std()), 1e-9)
    return np.repeat(x[:, None], CH, axis=1).astype(np.float32), len(fire)


def render(N, rng, ctx):
    a = ctx['args']
    st = Stretch(N)
    lull = seam_lull(N, a.lull, floor=0.35)[:, None]
    frac = ctx['frac']
    duck_bed = st((10 ** (-a.duck_bed * frac / 20)).astype(np.float32))[:, None] if frac is not None else 1.0
    duck_bump = st((10 ** (-a.duck_bump * frac / 20)).astype(np.float32))[:, None] if frac is not None else 1.0

    g = gust_curve(N)
    wd, air = wind(N, rng, g)
    rd = road(N, rng)
    eng, n_fire = engine(N, rng, a.engine_hz)
    bp, n_bump = bumps(N, rng, a.lull)

    L_w = lufs(wd)
    wd *= np.float32(db(a.wind_db))
    air *= np.float32(db(L_w + REL_AIR + a.wind_db - lufs(air)))
    rd *= np.float32(db(L_w + REL_ROAD + a.road_db - lufs(rd)))
    eng *= np.float32(db(L_w + REL_ENGINE + a.engine_db - lufs(eng)))
    bp *= np.float32(db(L_w + REL_BUMP + a.bump_db - lufs(bp)))
    bed = wd + air + rd + eng
    asmr = bed * lull * duck_bed + bp * duck_bump

    ctx['report'].append(f'덜컹 {n_bump}번(이음매 36개 × 앞·뒤 바퀴, 이음매 둘레 {a.lull:g}초 제외), 엔진 {n_fire}번 '
                         f'(초당 {n_fire / (N / SR):.2f}), 돌풍 센 구간(1.1 넘음) {np.mean(g > 1.1) * 100:.0f}%')
    ctx['parts'] = dict(바람=wd * lull, 쉬=air * lull, 노면=rd * lull, 엔진=eng * lull, 덜컹=bp)
    return asmr.astype(np.float32)
