"""모닥불(A03): 절벽 위 화로대 불멍 — 장작 타닥 소리, 불똥 '탁', 불길의 낮은 울림, 밤바람.

모두 숫자로 합성한다(녹음·남의 음원 없음).

2026-12-22 다시 짬: 첫 판(v1.4 처음)이 "물소리 같고 조잡하다"는 말을 듣고 층마다 재어 본 원인과 고친 점.
- 타닥·탁에 음높이가 있었다: 좁은 띠 필터 + 감쇠 사인 울림이라 스펙트럼 평탄도(400Hz~12kHz) 중앙값 0.10, 자기상관으로 잰
  음높이 세기 0.59(흰 잡음 딸깍은 평탄도 0.69). 음높이 있는 짧은 소리는 귀에 물방울로 들린다
  → 사인 울림·좁은 띠 필터를 모두 빼고 넓은 띠 미세 충격만 쓴다(지금 평탄도 0.41, 음높이 세기 약 0.16).
- 불길이 졸졸 흐르는 물처럼 출렁였다: 260·700Hz 잡음을 초당 3~11번 흔들어, 300~3000Hz 띠의 2~15Hz 출렁임이
  고른 잡음의 약 5배였다 → 불길은 150Hz 아래 낮은 울림으로만 낸다(그 위 띠의 이어지는 소리는 1.5kHz 위 아주 작은 '쉬'뿐).
- 개울(물방울 사인 초당 90개)과 쉭은 뺐다. 같은 타닥 48개를 돌려 쓰던 것도 하나하나 새로 만든다.

그림 신호(03_코드/lib/bgm_cues.json)에 맞추는 것:
- 불똥 '탁': 페이지에서 불똥 4개 묶음이 튀는 순간(events.bursts, 위상 τ — 그림과 0.001초 안으로 같음)에
  장작이 쩍 갈라지는 큰 '탁'과, 뒤따라 0.03~0.4초 안에 흩어지는 잔 타닥 3~7개. 튀는 장작 자리(왼쪽·오른쪽)에 따라 좌우가 조금 다르다.
- 불길의 낮은 울림: 불빛 세기(L, 0.5초로 고름)를 따라 커지고 작아진다. 따로 초당 0.5~2.5번 '훅' 숨 쉰다.
- 타닥 빈도: 일렁임(flick)이 클수록 조금 잦다.
그림과 상관없는 것:
- 잔 타닥: 나무 섬유가 연달아 끊어지는 미세 충격(0.15~1ms) 2~14개가 불규칙한 간격으로 이어진 마른 '딱'.
  큰 타닥 뒤에는 작은 타닥이 0.02~0.4초 안에 몇 개 따라온다(불 소리는 고르게 내리는 빗소리와 달리 몰려서 터진다).
  몇 초 단위로도 몰렸다 뜸했다 한다. 장작 안쪽에서 나는 것처럼 어두운 타닥도 섞는다.
- 뜨거운 공기 '쉬': 아주 작게, 1.5kHz 위. 0.5초보다 느리게만 바뀐다.
- 밤바람: 400Hz 아래 낮은 바람만, 4~40초 간격으로 천천히 불었다 잦아든다.
- 타닥·탁에는 바닥에 한 번 튕기는 짧은 울림(0.3초)을 아주 조금 더한다(절벽 위 바깥이라 잔향은 짧게).
음악과 어우러지게: 이 곡(Embers Under Open Skies)은 80~1000Hz에 소리가 몰려 있고 2kHz 위가 비어 있다.
  음악이 큰 곳에서 불길·바람은 최대 4 dB, 타닥·탁은 1.5 dB 줄인다(덕킹).
반복 이음매 앞뒤 1.5초는 불길·바람이 -16 dB까지 잦아들고 잔 타닥은 두지 않는다(불똥 '탁'은 그림에 맞춰 그대로 둔다,
  단 이음매에서 0.15초 안이면 뺀다).
"""
import numpy as np

from bgmlib import (SR, CH, Stretch, db, pan_gains, lowpass, highpass, tilt, chain, loop_noise, log_gauss,
                    preverb, add_wrap, grain_filter, periodic_curve, tile_cue, smooth_cue, seam_lull, poisson_times,
                    LoudnessTrack)

NAME = '모닥불'
FOLDER = '261216_YouTube_코딩영상_1920x1080_A03'
CUES = '03_코드/lib/bgm_cues.json'
LOOPS = 2                  # 소리 한 바퀴 = 그림 2바퀴 (2026-12-22 기본 빠르기 2배: 그림 한 바퀴 약 85.34초, 곡 한 바퀴 170.67초)
AUDIO_SECONDS = 180.0      # 곡에 맞추기 전 소리 한 바퀴(--length-only가 빠르기 변화를 잴 때 기준: 그림 루프 = 이 값 / LOOPS).
                           # 지금 그림 신호는 곡 길이(170.67초) 기준이라 곡 없이 만들려면 페이지 BGM_SAMPLES를 7938000(180초)으로
                           # 되돌리고 신호를 다시 뽑아야 한다
SEED = 261216
# 음량(장면 소리를 음악보다 몇 dB로)은 모든 작품 공통 기준 → make_bgm.py REL_DB
K_DUCK = 4096
LEVELED = False
CX = 16 / 9 / 2            # 1920x1080 화면 가로 반 (화면 높이 단위) — 불똥 자리 x → 좌우

# 부분끼리의 크기: 잔 타닥의 통합 음량을 0으로 둔 상대 LU (장면 소리 전체는 나중에 공통 기준 -37 LUFS로 맞춘다)
REL_RUMBLE = 2.5          # 불길 낮은 울림 (곡과 같은 낮은 소리라 섞으면 대부분 곡에 묻히고, 불 소리만 들을 때 따뜻함을 준다)
REL_AIR = -14.0            # 뜨거운 공기 '쉬'
REL_WIND = -11.0           # 밤바람
POP_OVER = 2.0             # 불똥 '탁' 첫 봉우리 = 큰 타닥 봉우리(0.02초 칸 최댓값의 상위 1%)보다 몇 dB 크게
ROOM_DB = -16.0            # 타닥·탁의 짧은 울림


def add_args(ap):
    ap.add_argument('--duck-bed', type=float, default=4.0, help='음악이 클 때 불길·바람을 줄이는 양(dB)')
    ap.add_argument('--duck-crackle', type=float, default=1.5, help='음악이 클 때 타닥·탁을 줄이는 양(dB)')
    ap.add_argument('--crackle-db', type=float, default=0.0, help='잔 타닥 소리 크기 조절(dB)')
    ap.add_argument('--burst-db', type=float, default=0.0, help="불똥 '탁' 크기 조절(dB)")
    ap.add_argument('--rumble-db', type=float, default=0.0, help='불길 낮은 울림 크기 조절(dB)')
    ap.add_argument('--wind-db', type=float, default=0.0, help='밤바람 크기 조절(dB)')
    ap.add_argument('--crackle-rate', type=float, default=3.0,
                    help='큰 타닥 평균 빈도(초당). 뒤따르는 작은 타닥까지 치면 약 2배')
    ap.add_argument('--lull', type=float, default=1.5, help='이음매 앞뒤로 잦아드는 길이(초)')


def rms(x):
    return float(np.sqrt(np.mean(np.asarray(x, np.float64) ** 2)))


def lufs(x):
    """한 바퀴 소리의 통합 음량(LUFS, 파이썬으로 바로 잼)."""
    return LoudnessTrack(x).measure()[0]


def event_peak(x, pct=99.0, win_s=0.02):
    """짧은 소리들의 봉우리: win_s초 칸마다 최댓값을 잡고, 소리가 있는 칸 가운데 상위 (100-pct)% 값."""
    a = np.abs(x).max(axis=1) if x.ndim == 2 else np.abs(x)
    w = int(win_s * SR)
    m = a[:len(a) // w * w].reshape(-1, w).max(axis=1)
    m = m[m > 1e-6 * max(float(m.max()), 1e-12)]
    return float(np.percentile(m, pct)) if len(m) else 1.0


def norm_cue(v, lo_pct=2, hi_pct=98):
    """그림 신호를 0~1로 (위아래 2%는 끝에 붙임)."""
    v = np.asarray(v, np.float32)
    lo, hi = np.percentile(v, lo_pct), np.percentile(v, hi_pct)
    return np.clip((v - lo) / max(hi - lo, 1e-6), 0, 1).astype(np.float32)


# ---------------------------------------------------------------- 타닥

def snap(rng, size=1.0, dark=0.0):
    """타닥 한 번 (모노, 봉우리 1). 나무 섬유가 연달아 끊어지는 미세 충격을 불규칙 간격(지수 분포)으로 잇는다.
    충격마다 넓은 띠 잡음(0.15~1ms)이라 음높이가 없다. size가 크면 충격이 많고 길게, dark가 크면 높은 소리를 더 깎는다."""
    n = int(min(1 + rng.geometric(min(0.9, 0.45 / size)), 14))
    total = int(SR * (0.012 + 0.03 * size))
    g = np.zeros(total, np.float32)
    t, a = 0.0, 1.0
    for i in range(n):
        L = max(6, int(SR * rng.uniform(0.00015, 0.0010)))
        p = int(t)
        if p + L > total:
            break
        k = np.arange(L, dtype=np.float32)
        g[p:p + L] += np.float32(a) * rng.standard_normal(L).astype(np.float32) * np.exp(-k / max(L / 4.0, 1.0))
        t += SR * rng.exponential(0.0011 * size)
        a *= rng.uniform(0.55, 1.0)
    hp = rng.uniform(450, 1500)
    lp = rng.uniform(3500, 9000) * (1 - 0.6 * dark)
    g = grain_filter(g, chain(highpass(hp, 2), lowpass(lp, 2), tilt(-2.0, 3000)))
    nz = np.flatnonzero(np.abs(g) > 1e-4 * np.abs(g).max())
    g = g[:nz[-1] + 1] if len(nz) else g
    return g / max(float(np.abs(g).max()), 1e-9)


def crackles(N, rng, rate, fl, lull_s):
    """잔 타닥 소리 (N, 2). 큰 타닥(평균 초당 rate번, 몇 초 단위로 몰림, 일렁임 fl이 크면 조금 잦음)마다
    작은 타닥이 뒤따른다. 크기는 로그 정규(가장 큰 것도 보통 것의 약 2.5배까지)."""
    T = N / SR
    st = Stretch(N)
    cluster = np.exp(0.8 * st(periodic_curve(rng, 4096, int(T / 12), int(T / 1.5), 0.6)))     # 1.5~12초 단위로 몰림
    k_curve = cluster * (0.7 + 0.6 * fl)
    k_curve /= k_curve.mean()
    prim = poisson_times(rng, rate, N, k_curve)
    amp = np.minimum(np.exp(rng.normal(0, 0.5, len(prim))), 2.5)
    pos, amps, sizes = [prim], [amp], [np.clip(0.7 + 0.25 * amp, 0.7, 1.6)]
    # 뒤따르는 작은 타닥: 큰 것일수록 많이, 0.02~0.4초 안에
    n_child = rng.poisson(0.7 * amp)
    par = np.repeat(np.arange(len(prim)), n_child)
    if len(par):
        delay = np.empty(len(par))
        j = 0
        for c in n_child:
            delay[j:j + c] = np.cumsum(rng.exponential(0.07, c)) + 0.02
            j += c
        keep = delay < 0.4
        par, delay = par[keep], delay[keep]
        pos.append((prim[par] + (delay * SR).astype(np.int64)) % N)
        amps.append(amp[par] * rng.uniform(0.08, 0.45, len(par)))
        sizes.append(rng.uniform(0.5, 0.9, len(par)))
    pos, amps, sizes = np.concatenate(pos), np.concatenate(amps), np.concatenate(sizes)
    keep = (pos > lull_s * SR) & (pos < N - lull_s * SR)
    pos, amps, sizes = pos[keep], amps[keep], sizes[keep]
    out = np.zeros((N, CH), np.float32)
    pan = rng.uniform(-0.4, 0.4, len(pos))
    gl, gr = pan_gains(pan)
    dark = np.where(rng.random(len(pos)) < 0.3, rng.uniform(0.3, 0.8, len(pos)), 0.0)     # 장작 안쪽의 어두운 타닥
    for p, a, s, d, l_, r_ in zip(pos, amps, sizes, dark, gl, gr):
        g = snap(rng, s, d) * np.float32(a * (1 - 0.4 * d))
        add_wrap(out, g, p, l_, r_)
    return out, len(prim), len(pos)


def burst_pop(rng):
    """불똥 '탁' (모노): 장작이 쩍 갈라지는 큰 타닥 + 음높이 없는 짧은 몸통 + 흩어지는 잔 타닥 3~7개. 첫 봉우리 1."""
    total = int(0.5 * SR)
    g = np.zeros(total, np.float32)
    main = snap(rng, size=rng.uniform(1.8, 2.6))
    g[:len(main)] += main
    L = int(SR * rng.uniform(0.006, 0.015))
    k = np.arange(L, dtype=np.float32)
    body = rng.standard_normal(L).astype(np.float32) * np.exp(-k / (0.0025 * SR))
    body = grain_filter(body, chain(highpass(140, 2), lowpass(rng.uniform(1800, 3200), 2)))
    g[:L] += 0.45 * body / max(float(np.abs(body).max()), 1e-9)
    g /= max(float(np.abs(g[:int(0.01 * SR)]).max()), 1e-9)
    for _ in range(int(rng.integers(3, 8))):
        t0 = int(SR * rng.uniform(0.03, 0.40))
        c = snap(rng, rng.uniform(0.5, 1.0), rng.uniform(0, 0.4)) * np.float32(rng.uniform(0.12, 0.40))
        m = min(len(c), total - t0)
        g[t0:t0 + m] += c[:m]
    return g


# ---------------------------------------------------------------- 불길·바람

def flame_bed(N, rng, Ls, fs):
    """불길 (낮은 울림, 뜨거운 공기) 각각 (N, 2). Ls: 불빛 세기 0~1, fs: 일렁임 0~1 (둘 다 0.5초로 고른 것)."""
    T = N / SR
    st = Stretch(N)
    low = loop_noise(rng, N, chain(lowpass(150, 2), highpass(32, 2)), corr=0.6)
    puff = st(periodic_curve(rng, 1 << 14, int(0.5 * T), int(2.5 * T), 0.5))      # 불꽃이 '훅' 숨 쉬는 0.5~2.5Hz (낮은 소리에만)
    low *= ((0.45 + 0.8 * Ls) * np.exp(0.15 * puff))[:, None]
    air = loop_noise(rng, N, chain(highpass(1500, 2), lowpass(9000, 2), tilt(-2.0, 3000)), corr=0.2)
    air *= (0.6 + 0.4 * fs)[:, None]
    return low, air


def night_wind(N, rng):
    """밤바람 (N, 2): 400Hz 아래 낮은 '우웅'이 4~40초 간격으로 불었다 잦아든다."""
    T = N / SR
    st = Stretch(N)
    gust = st(periodic_curve(rng, 4096, max(1, int(T / 40)), int(T / 4), 0.9))
    g = np.clip(0.5 + 0.38 * gust, 0.05, 1.0)
    low = loop_noise(rng, N, chain(log_gauss(200, 1.0), highpass(50, 2), lowpass(400, 2)), corr=0.15)
    return low * (0.3 + 0.7 * g)[:, None], g


# ---------------------------------------------------------------- 합치기

def render(N, rng, ctx):
    a, cues, k = ctx['args'], ctx['cues'], ctx['k']
    st = Stretch(N)
    fld = cues['fields']
    Ln = np.clip(tile_cue(smooth_cue(norm_cue(fld['L']), 15), k, N), 0, 1)       # 불빛 세기 (0.5초 가우스, 30fps 기준)
    fl = np.clip(tile_cue(smooth_cue(norm_cue(fld['flick']), 15), k, N), 0, 1)
    lull = seam_lull(N, a.lull, floor=0.16)[:, None]
    frac = ctx['frac']
    duck_bed = st((10 ** (-a.duck_bed * frac / 20)).astype(np.float32))[:, None] if frac is not None else 1.0
    duck_cr = st((10 ** (-a.duck_crackle * frac / 20)).astype(np.float32))[:, None] if frac is not None else 1.0

    cr, n_big, n_cr = crackles(N, rng, a.crackle_rate, fl, a.lull)
    low, air = flame_bed(N, rng, Ln, fl)
    wind, g_wind = night_wind(N, rng)

    # 불똥 '탁' — 그림 신호의 정확한 위상에
    bursts = cues.get('events', {}).get('bursts', [])
    pops = np.zeros((N, CH), np.float32)
    n_pop = 0
    for j in range(k):
        for e in bursts:
            p = int(round((j + e['tau']) * N / k)) % N
            if min(p, N - p) < 0.15 * SR:
                continue
            g = burst_pop(rng)
            gl, gr = pan_gains(np.clip(e['x'] / CX * 1.6, -0.6, 0.6))   # 화로 안 왼쪽·오른쪽 장작 (좌우를 조금 넓혀 들리게)
            add_wrap(pops, g * np.float32(rng.uniform(0.85, 1.15)), p, gl, gr)
            n_pop += 1

    # 크기: 잔 타닥 통합 음량을 기준(0)으로 나머지를 상대 LU로 맞춘다
    L_cr = lufs(cr)
    cr *= np.float32(db(a.crackle_db))
    low *= np.float32(db(L_cr + REL_RUMBLE + a.rumble_db - lufs(low)))
    air *= np.float32(db(L_cr + REL_AIR - lufs(air)))
    wind *= np.float32(db(L_cr + REL_WIND + a.wind_db - lufs(wind)))
    pops *= np.float32(event_peak(cr) * db(POP_OVER + a.burst_db - a.crackle_db))
    hits = cr + pops
    hits = hits + preverb(hits, rng, rt60=0.3, pre_ms=3.0, hf_damp=0.4, width=0.8) * np.float32(db(ROOM_DB))
    bed = low + air + wind
    asmr = bed * lull * duck_bed + hits * duck_cr

    ctx['report'].append(f"불똥 '탁' {n_pop}번(그림 신호 {len(bursts)}개 × {k}바퀴), 타닥 {n_cr}번(큰 것 {n_big}, "
                         f'초당 {n_cr / (N / SR):.1f}), 바람 센 구간(0.7 넘음) {np.mean(g_wind > 0.7) * 100:.0f}%')
    ctx['parts'] = dict(타닥=cr, 탁=pops, 불길=low * lull, 공기=air * lull, 바람=wind * lull)
    return asmr.astype(np.float32)
