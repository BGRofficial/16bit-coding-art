"""말티재(A02): 한낮의 숲 비탈과 굽잇길 — 숲을 쓸고 가는 바람, 새소리, 멀리 지나가는 차.

모두 숫자로 합성한다(녹음·남의 음원 없음). 그림 신호(03_코드/lib/bgm_cues.json)에 맞추는 것:
- 숲 바람: 화면 가운데 지면의 돌풍 세기(gustC)를 따라 먼 숲이 '쏴아' 하고 커지고 밝아진다.
  돌풍이 셀수록 높은 소리(1.5~8kHz)가 살아난다. 잔잔할 때도 낮고 부드러운 숨소리는 남는다.
- 앞 숲 잎 소리: 화면 아래·오른쪽을 채운 앞 숲의 돌풍(gF)을 따라 잎이 바스락거린다.
  잎끼리 부딪히는 잔 소리(아주 짧은 딸깍임이 초당 30~350번)와 떨리는 '사락' 소리를 섞고, 앞 숲이 있는 오른쪽에 조금 더 둔다.
- 차 11대: 화면 속 위치를 따라 좌우로 움직이고, 가까울수록(깊이 270m→520m) 크고 밝다. 굽이에서 느려지면 조용해지고,
  오르막 차는 엔진이 조금 더 크다. 산등성이 뒤로 가려지면 작아진다. 거리가 멀어 아주 작게, 바람 밑에 깔린다.
그림과 상관없는 것:
- 새소리: 뻐꾸기(먼 골짜기에서 '뻐꾹' 여러 번), 박새('쯔삐 쯔삐'), 작은 새들의 지저귐·떨림 소리. 거리마다 크기·밝기·울림이 다르다.
  반복 이음매 앞뒤 1.5초에는 새를 두지 않는다.
음악과 어우러지게: 음악이 큰 곳에서 바람·잎·차는 최대 5 dB, 새는 2 dB 줄인다(덕킹). 이 곡은 250Hz 아래에 소리가 몰려 있고
2kHz 위가 비어 있어, 바람은 300Hz 아래를 줄이고 잎·새 소리가 그 위 빈 곳에 놓이게 했다.
반복 이음매 앞뒤 1.5초는 바람·잎·차가 -16 dB까지 잦아든다(브라우저가 반복할 때 생길 수 있는 짧은 틈 대비).
"""
import numpy as np

from bgmlib import (SR, CH, Stretch, db, pan_gains, log_gauss, lowpass, highpass, tilt, chain, loop_noise, pfilter,
                    preverb, add_wrap, grain_filter, circ_conv, periodic_phase, tone, ar_env, tile_cue, smooth_cue,
                    seam_lull, periodic_curve, measure)

NAME = '말티재'
FOLDER = '261214_YouTube_코딩영상_1920x1080_A02'
CUES = '03_코드/lib/bgm_cues.json'
LOOPS = 3                  # 곡 없이 만들 때: 그림 60초 × 3바퀴 = 180초 (새·바람 무늬가 1분마다 똑같이 되풀이되지 않게)
AUDIO_SECONDS = 180.0
SEED = 261215
REL_DB = -11.0             # 장면 소리 전체(덕킹 후)를 음악보다 몇 dB로 (운해 바람과 같은 기준)
K_DUCK = 4096
LEVELED = False


def add_args(ap):
    ap.add_argument('--duck-bed', type=float, default=5.0, help='음악이 클 때 바람·잎·차를 줄이는 양(dB)')
    ap.add_argument('--duck-birds', type=float, default=2.0, help='음악이 클 때 새소리를 줄이는 양(dB)')
    ap.add_argument('--birds-db', type=float, default=0.0, help='새소리 크기 조절(dB)')
    ap.add_argument('--cars-db', type=float, default=0.0, help='차 소리 크기 조절(dB)')
    ap.add_argument('--leaves-db', type=float, default=0.0, help='앞 숲 잎 소리 크기 조절(dB)')
    ap.add_argument('--bird-rate', type=float, default=1.0, help='새가 우는 빈도 배수')
    ap.add_argument('--lull', type=float, default=1.5, help='이음매 앞뒤로 잦아드는 길이(초)')


def rms(x):
    return float(np.sqrt(np.mean(np.asarray(x, np.float64) ** 2)))


def put(buf, s, a):
    """짧은 버퍼 buf의 a샘플부터 s를 더한다(넘치는 부분은 버림)."""
    a = max(0, int(a))
    m = max(0, min(len(s), len(buf) - a))
    buf[a:a + m] += s[:m]


# ---------------------------------------------------------------- 숲 바람·잎

def forest_wind(N, rng, gC):
    """먼 숲 '쏴아' (N, 2). gC: 돌풍 세기 곡선(0~1, N샘플)."""
    dark = loop_noise(rng, N, chain(log_gauss(650, 1.3), highpass(220, 2)), corr=0.3)
    bright = loop_noise(rng, N, chain(log_gauss(3200, 0.9), lowpass(9000, 2)), corr=0.2)
    low = loop_noise(rng, N, chain(log_gauss(180, 0.8), highpass(70, 2)), corr=0.5)
    a_dark = (0.30 + 0.70 * gC)[:, None]
    a_bright = (0.06 + 0.94 * gC ** 1.6)[:, None]
    a_low = (0.45 + 0.55 * gC)[:, None]
    return dark * a_dark * 0.55 + bright * a_bright * 0.42 + low * a_low * 0.16


def leaf_rustle(N, rng, gF, side):
    """앞 숲 잎 소리 (N, 2): 떨리는 '사락'과 잎끼리 부딪히는 잔 딸깍임. side: 좌우 바람 엇갈림 곡선."""
    T = N / SR
    # 떨림: 8~35Hz로 출렁이는 양의 곡선을 잡음에 곱한다 (돌풍이 셀수록 깊게)
    hiss = loop_noise(rng, N, chain(highpass(1300, 2), lowpass(7000, 2), tilt(-3.0, 3000)), corr=0.15)
    st = Stretch(N)
    K = 1 << 16                                     # 떨림 곡선 점 수 (한 바퀴)
    out = np.zeros((N, CH), np.float32)
    g_lr = (np.clip(gF - 0.08 * side, 0, 1), np.clip(gF + 0.08 * side, 0, 1))
    for c in range(CH):
        flut = periodic_curve(rng, K, int(8 * T), int(35 * T), 0.3)        # 한 바퀴에 8T~35T번 = 초당 8~35번
        depth = 0.35 + 0.65 * g_lr[c]
        env = np.exp(st(flut) * 0.9 * depth - 0.4 * depth)
        out[:, c] = hiss[:, c] * env * (0.04 + 0.96 * g_lr[c] ** 1.4)
    out *= 1.0 / max(rms(out), 1e-9)

    # 잔 딸깍임: 0.4~2ms 잡음 조각을 6가지 밝기로 만들어 두고, 빈도는 돌풍 세기를 따른다
    ticks = np.zeros((N, CH), np.float32)
    n_bank = 6
    rate = 30.0 + 320.0 * gF ** 1.5                 # 초당
    cum = np.cumsum(rate) / SR
    n_ev = int(cum[-1])
    pos = np.searchsorted(cum, rng.random(n_ev) * cum[-1])
    which = rng.integers(0, n_bank, n_ev)
    amp = np.minimum(np.exp(rng.normal(0, 0.45, n_ev)), 2.5) * (0.3 + 0.7 * gF[pos])   # 크기 고르게: 튀는 딸깍임 없게 2.5배에서 자름
    pan = rng.uniform(-0.35, 1.0, n_ev)             # 앞 숲은 아래·오른쪽: 오른쪽으로 치우침
    gl, gr = pan_gains(pan)
    for b in range(n_bank):
        L = int(SR * (0.0004 + 0.0016 * b / (n_bank - 1)))
        g = rng.standard_normal(L).astype(np.float32) * np.exp(-np.arange(L) / (L / 3)).astype(np.float32)
        g = grain_filter(g, chain(log_gauss(2400 * 2 ** (b * 0.3), 0.6), lowpass(8000)))
        g /= np.abs(g).max()
        sel = which == b
        for c, gain in enumerate((gl, gr)):
            imp = np.zeros(N, np.float32)
            np.add.at(imp, pos[sel], (amp[sel] * gain[sel]).astype(np.float32))
            ticks[:, c] += circ_conv(imp, g)
    # 딸깍임은 드문드문해서 RMS로 맞추면 봉우리가 지나치게 커진다 → 봉우리(상위 0.01%)를 '사락' RMS의 3배로
    ticks *= 3.0 / max(float(np.percentile(np.abs(ticks), 99.99)), 1e-9)
    return out + ticks


# ---------------------------------------------------------------- 새

def bird_cuckoo(rng):
    """뻐꾸기 한 차례: '뻐꾹'을 7~11번, 1.05~1.25초 간격. (모노, 크기 1 안팎)"""
    n_call = int(rng.integers(7, 12))
    gap = rng.uniform(1.05, 1.25)
    p = rng.uniform(0.96, 1.04)                     # 개체마다 음높이
    total = int((n_call * gap + 1.0) * SR)
    out = np.zeros(total, np.float32)
    for i in range(n_call):
        t0 = int((0.02 + i * gap + rng.normal(0, 0.015)) * SR)
        for (fa, fb, dur, st, amp) in ((690, 650, 0.17, 0.0, 1.0), (562, 536, 0.30, 0.29, 0.85)):
            n = int(dur * SR)
            f = np.linspace(fa, fb, n) * p * (1 - 0.004 * i)
            e = ar_env(n, 0.03, 0.09 if st == 0 else 0.14)
            s = tone(f, e, ((1, 1.0), (2, 0.10), (3, 0.03)))
            put(out, amp * s, t0 + st * SR)
    return out


def bird_tit(rng):
    """박새 한 차례: '쯔삐' 짝을 3~6번 (높은 음 → 낮은 음)."""
    n = int(rng.integers(3, 7))
    hi, lo = rng.uniform(4800, 5600), rng.uniform(3500, 4000)
    per = rng.uniform(0.27, 0.33)
    total = int((n * per + 0.3) * SR)
    out = np.zeros(total, np.float32)
    for i in range(n):
        for (fa, fb, dur, st, amp) in ((hi * 1.02, hi * 0.97, 0.075, 0.0, 0.8), (lo * 1.03, lo * 0.92, 0.095, 0.12, 1.0)):
            m = int(dur * SR)
            s = tone(np.linspace(fa, fb, m), ar_env(m, 0.006, 0.03, 1.5), ((1, 1.0), (2, 0.05)))
            put(out, amp * s, (i * per + st) * SR)
    return out


def bird_twitter(rng):
    """작은 새 지저귐 한 마디: 3~9개 음(내려가기·올라가기·꺾임·떨림)."""
    n_note = int(rng.integers(3, 10))
    base = rng.uniform(2800, 5200)
    pieces, t = [], 0.0
    for _ in range(n_note):
        kind = rng.choice(['down', 'up', 'chev', 'trill', 'down'])
        f0 = base * rng.uniform(0.85, 1.2)
        if kind == 'trill':
            reps = int(rng.integers(5, 14))
            rr = rng.uniform(17, 27)
            for r in range(reps):
                m = int(rng.uniform(0.018, 0.028) * SR)
                f = np.linspace(f0 * 1.15, f0 * 0.9, m)
                pieces.append((t + r / rr, tone(f, ar_env(m, 0.003, 0.01), ((1, 1.0), (2, 0.04))) * 0.7))
            t += reps / rr + rng.uniform(0.04, 0.09)
            continue
        dur = rng.uniform(0.03, 0.11)
        m = int(dur * SR)
        x = np.linspace(0, 1, m)
        if kind == 'down':
            f = f0 * (1.25 - 0.45 * x)
        elif kind == 'up':
            f = f0 * (0.8 + 0.4 * x)
        else:
            f = f0 * (0.85 + 0.5 * np.sin(np.pi * x))
        f = f * (1 + 0.012 * np.sin(2 * np.pi * rng.uniform(40, 70) * x * dur))
        pieces.append((t, tone(f, ar_env(m, 0.004, 0.025, 1.3), ((1, 1.0), (2, 0.06))) * rng.uniform(0.6, 1.0)))
        t += dur + rng.uniform(0.03, 0.09)
    total = int((t + 0.2) * SR)
    out = np.zeros(total, np.float32)
    for (t0, s) in pieces:
        put(out, s, t0 * SR)
    return out


def birds(N, rng, rate_mul, lull_s):
    """새소리 (마른 소리 (N, 2), 울림에 보낼 소리 (N, 2))."""
    T = N / SR
    dry = np.zeros((N, CH), np.float32)
    wet = np.zeros((N, CH), np.float32)
    events = []
    # (종류, 한 바퀴에 몇 번 꼴, 가까움 범위)
    plan = [(bird_twitter, T / 7.0, (0.25, 1.0)), (bird_tit, T / 45.0, (0.35, 0.9)), (bird_cuckoo, max(1.0, T / 150.0), (0.15, 0.3))]
    for fn, mean_n, (dmin, dmax) in plan:
        n = rng.poisson(mean_n * rate_mul) if fn is not bird_cuckoo else int(round(mean_n * rate_mul))
        for _ in range(n):
            s = fn(rng)
            for _try in range(20):                  # 이음매 앞뒤 lull_s초에는 걸치지 않게
                t0 = rng.uniform(0, T)
                if t0 > lull_s and t0 + len(s) / SR < T - lull_s:
                    break
            near = rng.uniform(dmin, dmax)
            s = grain_filter(s, lowpass(3000 + 9000 * near, 2))     # 멀수록 어둡게
            gl, gr = pan_gains(rng.uniform(-0.9, 0.9))
            pos = int(t0 * SR)
            add_wrap(dry, s * near, pos, gl, gr)
            add_wrap(wet, s * (0.55 - 0.35 * near), pos, gl, gr)   # 멀수록 울림 많이
            events.append((t0, fn.__name__.replace('bird_', ''), near))
    return dry, wet, events


# ---------------------------------------------------------------- 차

def cars(N, rng, cues, k):
    """차 11대 (N, 2). 깊이·좌우·빠르기·보임은 그림 신호를 따른다."""
    f = cues['fields']
    arr = np.asarray(f['cars'], np.float32)           # [차][x, y, 깊이, 빠르기, 보임][프레임]
    n_car = arr.shape[0]
    zmin = float(arr[:, 2].min())
    # 타이어 잡음은 밝은 것·어두운 것 하나씩만 만들고, 차마다 몇 초씩 밀어서 쓴다 (서로 다른 소리처럼 들림)
    tb_all = loop_noise(rng, N, log_gauss(1000, 1.1), ch=1)[:, 0]
    td_all = loop_noise(rng, N, log_gauss(480, 1.0), ch=1)[:, 0]
    shifts = rng.permutation(n_car) * (N // n_car) + rng.integers(0, N // (4 * n_car), n_car)
    tire_bus = np.zeros((N, CH), np.float32)
    eng_bus = np.zeros((N, CH), np.float32)
    for j in range(n_car):
        x, _, z, v, vis = arr[j]
        uphill = j < 6                                    # 0~5 오르는 차, 6~10 내려가는 차 (페이지 CARS 순서)
        Z = tile_cue(z, k, N)
        V = np.clip(tile_cue(smooth_cue(v, 6), k, N), 0, 1)
        VIS = np.clip(tile_cue(smooth_cue(vis, 12), k, N), 0, 1)        # 가려짐은 0.4초에 걸쳐
        P = tile_cue(np.clip((x - 0.5) * 1.9, -0.95, 0.95), k, N)
        near = np.clip((Z - zmin) / 250.0, 0, 1)          # 0 가까움 ~ 1 멂
        gain = (zmin / Z) ** 1.3 * (0.45 + 0.55 * VIS)
        gl, gr = pan_gains(P)
        gl, gr = gl.astype(np.float32), gr.astype(np.float32)
        # 타이어·바람 '쉬익': 가까우면 밝게, 멀면 어둡게 (두 소리를 섞음), 빠를수록 큼
        tire = (np.roll(tb_all, shifts[j]) * (1 - near) * 0.8 + np.roll(td_all, shifts[j]) * (0.4 + 0.6 * near)) \
            * (0.25 + V ** 1.3) * gain
        tire_bus[:, 0] += tire * gl
        tire_bus[:, 1] += tire * gr
        # 엔진 '웅': 빠르기에 따라 34~58Hz 기본음, 배음은 위로 갈수록 약하게 (거리로 깎이는 건 아래에서 한꺼번에)
        fe = (34.0 + 24.0 * V) * (1.08 if uphill else 1.0) * (1 + 0.01 * j)
        ph = (2 * np.pi * periodic_phase(fe)).astype(np.float32)
        eng = np.zeros(N, np.float32)
        for h in range(1, 9):
            eng += np.sin(h * ph) / np.float32(h ** 1.1)
        eng *= (0.8 if uphill else 0.45) * (0.6 + 0.4 * V) * gain
        eng_bus[:, 0] += eng * gl
        eng_bus[:, 1] += eng * gr
    eng_bus = pfilter(eng_bus, lowpass(260, 2))
    return tire_bus * 0.7 + eng_bus * 0.5


# ---------------------------------------------------------------- 합치기

def render(N, rng, ctx):
    a, cues, k = ctx['args'], ctx['cues'], ctx['k']
    st = Stretch(N)
    fld = cues['fields']
    gC = np.clip(tile_cue(smooth_cue(fld['gustC'], 3), k, N), 0, 1)       # 0.1초 가우스로 다듬음 (FFT 잔물결로 0 밑이 되지 않게 자름)
    gF = np.clip(tile_cue(smooth_cue(fld['gF'], 3), k, N), 0, 1)
    side = st(periodic_curve(rng, 2048, 3, 40, 0.7))
    lull = seam_lull(N, a.lull, floor=0.16)[:, None]
    frac = ctx['frac']
    duck_bed = st((10 ** (-a.duck_bed * frac / 20)).astype(np.float32))[:, None] if frac is not None else 1.0
    duck_bird = st((10 ** (-a.duck_birds * frac / 20)).astype(np.float32))[:, None] if frac is not None else 1.0

    wind = forest_wind(N, rng, gC)
    w_rms = rms(wind)
    wind /= w_rms
    leaves = leaf_rustle(N, rng, gF, side)
    car = cars(N, rng, cues, k)
    car /= max(rms(car), 1e-9)
    dry, wet, events = birds(N, rng, a.bird_rate, a.lull)
    birds_all = dry + preverb(wet, rng, rt60=1.3, pre_ms=18, hf_damp=0.3)

    # 바탕끼리의 크기 (RMS 기준): 바람 0 dB, 잎 -6 dB, 차 -8 dB.
    # 새: 가장 가까운 새의 봉우리를 바람 RMS의 3.5배로 (그 새가 우는 동안 바람 평균보다 약 8 dB 큼, 대부분은 더 멀어 작다)
    bed = wind + leaves * np.float32(db(-6 + a.leaves_db)) + car * np.float32(db(-8 + a.cars_db))
    bpk = float(np.abs(dry).max()) or 1.0
    birds_all *= np.float32(db(4 + a.birds_db) * 2.2 / bpk)
    asmr = bed * lull * duck_bed + birds_all * duck_bird

    kinds = {}
    for _, kind, _ in events:
        kinds[kind] = kinds.get(kind, 0) + 1
    ctx['report'].append(f'새 {len(events)}차례 ({", ".join(f"{k_} {v}" for k_, v in sorted(kinds.items()))}), '
                         f'돌풍 센 구간(가운데 0.5 넘음) {np.mean(gC > 0.5) * 100:.0f}%, 앞 숲 {np.mean(gF > 0.5) * 100:.0f}%')
    parts = dict(바람=wind * lull, 잎=leaves * np.float32(db(-6 + a.leaves_db)) * lull,
                 차=car * np.float32(db(-8 + a.cars_db)) * lull, 새=birds_all)
    ctx['parts'] = parts
    return asmr.astype(np.float32)
