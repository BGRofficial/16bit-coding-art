"""크리스마스 트리(A05): 트리가 있는 따뜻한 방 — 방 공기, 창밖 겨울바람, 방 건너편 벽난로의 먼 타닥.

모두 숫자로 합성한다(녹음·남의 음원 없음). 그림과 맞추는 소리는 없다(전구 깜빡임은 실제로도 소리가 없다).

- 방 공기: 220Hz 아래 아주 낮은 '웅'. 거의 변하지 않는 바탕이라 곡 사이 조용한 곳에서 방이 비어 보이지 않게 한다.
- 창밖 겨울바람: 500Hz 아래 낮은 바람이 6~40초 간격으로 천천히 불었다 잦아든다(유리창 너머라 높은 소리는 없다).
  센 바람 때만 아주 작은 높은 '쉬'(눈발이 창에 스치는 소리, 2.5kHz 위)가 섞인다.
- 먼 벽난로 타닥: 모닥불(A03)과 같은 음높이 없는 미세 충격 타닥(scenes/bonfire.py snap)을, 드물게(큰 것 초당 약 0.7번)
  어둡게(높은 소리를 깎아) 방 잔향(0.9초)과 함께 놓는다. 곡 제목 'December Hearth'(12월의 벽난로)에 맞춘 것.
음악과 어우러지게: 음악이 큰 곳에서 방 공기·바람은 최대 4 dB, 타닥은 2 dB 줄인다(덕킹).
반복 이음매 앞뒤 1.5초는 바탕이 잦아들고 타닥을 두지 않는다.
"""
import numpy as np

from bgmlib import (SR, CH, Stretch, db, pan_gains, lowpass, highpass, chain, loop_noise, log_gauss, preverb, add_wrap,
                    periodic_curve, seam_lull, poisson_times, LoudnessTrack)
from bonfire import snap

NAME = '크리스마스트리'
FOLDER = '261222_YouTube_코딩영상_1920x1080_A05'
CUES = None                # 그림 신호 없음 (소리를 그림 사건에 맞추지 않는다)
LOOPS = 3                  # 소리 한 바퀴 = 그림 3바퀴 (페이지 period.js BGM_LOOPS)
AUDIO_SECONDS = None       # 곡이 있어야 만든다 (그림 루프 길이가 곡에서 나온다)
SEED = 261222
K_DUCK = 4096
LEVELED = False

# 부분끼리의 크기: 먼 타닥의 통합 음량을 0으로 둔 상대 LU (장면 소리 전체는 나중에 공통 기준 -37 LUFS로 맞춘다)
REL_ROOM = -3.0            # 방 공기
REL_WIND = 0.0             # 창밖 바람
REL_SNOW = -14.0           # 센 바람 때의 '쉬'
ROOM_DB = -7.0             # 타닥의 방 잔향


def add_args(ap):
    ap.add_argument('--duck-bed', type=float, default=4.0, help='음악이 클 때 방 공기·바람을 줄이는 양(dB)')
    ap.add_argument('--duck-crackle', type=float, default=2.0, help='음악이 클 때 타닥을 줄이는 양(dB)')
    ap.add_argument('--crackle-rate', type=float, default=0.7, help='먼 벽난로 큰 타닥 평균 빈도(초당)')
    ap.add_argument('--crackle-db', type=float, default=0.0, help='먼 타닥 크기 조절(dB)')
    ap.add_argument('--wind-db', type=float, default=0.0, help='창밖 바람 크기 조절(dB)')
    ap.add_argument('--room-db', type=float, default=0.0, help='방 공기 크기 조절(dB)')
    ap.add_argument('--lull', type=float, default=1.5, help='이음매 앞뒤로 잦아드는 길이(초)')


def lufs(x):
    return LoudnessTrack(x).measure()[0]


def far_crackles(N, rng, rate, lull_s):
    """방 건너편 벽난로의 타닥 (N, 2): 큰 타닥 뒤에 작은 타닥이 0.02~0.4초 안에 몇 개. 왼쪽 뒤에서 들리게 살짝 왼쪽."""
    T = N / SR
    st = Stretch(N)
    cluster = np.exp(0.7 * st(periodic_curve(rng, 4096, int(T / 15), int(T / 2), 0.6)))     # 2~15초 단위로 몰림
    cluster /= cluster.mean()
    prim = poisson_times(rng, rate, N, cluster)
    amp = np.minimum(np.exp(rng.normal(0, 0.5, len(prim))), 2.5)
    pos, amps, sizes = [prim], [amp], [np.clip(0.7 + 0.25 * amp, 0.7, 1.5)]
    n_child = rng.poisson(0.6 * amp)
    par = np.repeat(np.arange(len(prim)), n_child)
    if len(par):
        delay = np.empty(len(par))
        j = 0
        for c in n_child:
            delay[j:j + c] = np.cumsum(rng.exponential(0.08, c)) + 0.02
            j += c
        keep = delay < 0.4
        par, delay = par[keep], delay[keep]
        pos.append((prim[par] + (delay * SR).astype(np.int64)) % N)
        amps.append(amp[par] * rng.uniform(0.1, 0.45, len(par)))
        sizes.append(rng.uniform(0.5, 0.9, len(par)))
    pos, amps, sizes = np.concatenate(pos), np.concatenate(amps), np.concatenate(sizes)
    keep = (pos > lull_s * SR) & (pos < N - lull_s * SR)
    pos, amps, sizes = pos[keep], amps[keep], sizes[keep]
    out = np.zeros((N, CH), np.float32)
    gl, gr = pan_gains(rng.uniform(-0.45, -0.15, len(pos)))
    for p, a, s, l_, r_ in zip(pos, amps, sizes, gl, gr):
        g = snap(rng, s, rng.uniform(0.45, 0.8)) * np.float32(a)          # 늘 어둡게 (멀리서 들리는 타닥)
        add_wrap(out, g, p, l_, r_)
    return out, len(prim), len(pos)


def winter_wind(N, rng):
    """창밖 겨울바람 (N, 2)과 센 바람의 '쉬' (N, 2), 세기 곡선."""
    T = N / SR
    st = Stretch(N)
    gust = st(periodic_curve(rng, 4096, max(1, int(T / 40)), int(T / 6), 0.9))
    g = np.clip(0.45 + 0.4 * gust, 0.05, 1.0)
    low = loop_noise(rng, N, chain(log_gauss(170, 1.1), highpass(45, 2), lowpass(500, 2)), corr=0.2)
    snow = loop_noise(rng, N, chain(highpass(2500, 2), lowpass(7000, 2)), corr=0.3)
    gs = np.clip((g - 0.6) / 0.4, 0, 1) ** 1.5
    return low * (0.25 + 0.75 * g)[:, None], snow * gs[:, None], g


def room_tone(N, rng):
    """방 공기 (N, 2): 220Hz 아래 아주 고른 '웅'."""
    st = Stretch(N)
    slow = st(periodic_curve(rng, 1024, 2, 8, 0.5))
    x = loop_noise(rng, N, chain(lowpass(220, 2), highpass(35, 2)), corr=0.7)
    return x * (1 + 0.08 * slow)[:, None]


def render(N, rng, ctx):
    a = ctx['args']
    st = Stretch(N)
    lull = seam_lull(N, a.lull, floor=0.16)[:, None]
    frac = ctx['frac']
    duck_bed = st((10 ** (-a.duck_bed * frac / 20)).astype(np.float32))[:, None] if frac is not None else 1.0
    duck_cr = st((10 ** (-a.duck_crackle * frac / 20)).astype(np.float32))[:, None] if frac is not None else 1.0

    cr, n_big, n_cr = far_crackles(N, rng, a.crackle_rate, a.lull)
    wind, snow, g_wind = winter_wind(N, rng)
    room = room_tone(N, rng)

    L_cr = lufs(cr)
    cr *= np.float32(db(a.crackle_db))
    room *= np.float32(db(L_cr + REL_ROOM + a.room_db - lufs(room)))
    wind *= np.float32(db(L_cr + REL_WIND + a.wind_db - lufs(wind)))
    snow *= np.float32(db(L_cr + REL_SNOW + a.wind_db - lufs(snow)))
    hits = cr + preverb(cr, rng, rt60=0.9, pre_ms=18.0, hf_damp=0.55, width=0.9) * np.float32(db(ROOM_DB))
    bed = room + wind + snow
    asmr = bed * lull * duck_bed + hits * duck_cr

    ctx['report'].append(f'먼 타닥 {n_cr}번(큰 것 {n_big}, 초당 {n_cr / (N / SR):.2f}), '
                         f'바람 센 구간(0.7 넘음) {np.mean(g_wind > 0.7) * 100:.0f}%')
    ctx['parts'] = dict(타닥=hits, 방=room * lull, 바람=wind * lull, 눈=snow * lull)
    return asmr.astype(np.float32)
