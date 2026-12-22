"""모닥불(A03): 절벽 위 화로대 불멍 — 장작 타닥 소리, 불길 소리, 불똥 '탁', 오른쪽 골짜기 개울, 밤바람.

모두 숫자로 합성한다(녹음·남의 음원 없음). 그림 신호(03_코드/lib/bgm_cues.json)에 맞추는 것:
- 불똥 '탁': 페이지에서 불똥 4개 묶음이 튀는 순간(events.bursts, 위상 τ — 그림과 0.001초 안으로 같음)에
  장작이 갈라지는 '탁'(짧고 단단한 딸깍 + 나무 울림 + 낮은 '툭')과, 뒤따라 0.03~0.4초 안에 흩어지는 잔 타닥 3~7개를 놓는다.
  튀는 장작 자리(왼쪽·오른쪽)에 따라 좌우가 조금 다르다.
- 불길 소리: 화로·장작에 비치는 불빛 세기(L)와 일렁임(flick)을 따라 낮고 따뜻한 '훌훌' 소리가 커지고 작아진다.
  불꽃이 펄럭이는 초당 3~11번의 출렁임을 얹는다.
- 타닥 소리 빈도: 일렁임이 클수록(flick) 조금 잦다.
그림과 상관없는 것:
- 잔 타닥 소리: 초당 평균 약 5번, 몇 초 단위로 몰렸다 뜸했다 한다. 한 번은 1~3개의 아주 짧은 딸깍(0.3~2ms)이 몇 ms 안에 겹친 것.
  크기는 고르게(가장 큰 것도 보통 것의 약 3배까지) 하고 7kHz 위를 깎아 귀에 거슬리지 않게 했다.
- 쉭: 장작 속 물기가 끓는 소리. 30초에 한 번꼴로 1~3초 동안 아주 작게.
- 개울: 화면 오른쪽 골짜기 아래 개울. 작은 물방울 소리(올라가는 짧은 사인, 초당 약 90개)와 물 흐름 잡음을 섞고,
  멀어서 4.5kHz 위를 깎고 골짜기 울림을 더해 오른쪽에 둔다. 흐름 세기는 몇십 초에 걸쳐 조금씩 바뀐다.
- 밤바람: 낮은 '우웅' 바람이 4~40초 간격으로 천천히 불었다 잦아든다. 좌우가 넓게 퍼진다.
음악과 어우러지게: 이 곡(Embers Under Open Skies)은 80~1000Hz에 소리가 몰려 있고 2kHz 위가 비어 있다.
  음악이 큰 곳에서 불길·개울·바람은 최대 4 dB, 타닥·탁은 1.5 dB 줄인다(덕킹). 타닥 소리는 1~6kHz에 있어 음악과 덜 겹친다.
반복 이음매 앞뒤 1.5초는 불길·개울·바람이 -16 dB까지 잦아들고 잔 타닥·쉭은 두지 않는다(불똥 '탁'은 그림에 맞춰 그대로 둔다,
  단 이음매에서 0.15초 안이면 뺀다).
"""
import numpy as np

from bgmlib import (SR, CH, Stretch, db, pan_gains, log_gauss, lowpass, highpass, tilt, chain, loop_noise, pfilter,
                    preverb, add_wrap, grain_filter, periodic_curve, tile_cue, smooth_cue, seam_lull, ar_env, damped,
                    poisson_times)

NAME = '모닥불'
FOLDER = '261216_YouTube_코딩영상_1920x1080_A03'
CUES = '03_코드/lib/bgm_cues.json'
LOOPS = 1                  # 소리 한 바퀴 = 그림 1바퀴
AUDIO_SECONDS = 180.0      # 곡에 맞추기 전 그림 루프(--length-only가 빠르기 변화를 잴 때 기준). 지금 그림 신호는 곡 길이(170.67초) 기준이라
                           # 곡 없이 만들려면 페이지 BGM_SAMPLES를 7938000(180초)으로 되돌리고 신호를 다시 뽑아야 한다
SEED = 261216
# 음량(장면 소리를 음악보다 몇 dB로)은 모든 작품 공통 기준 → make_bgm.py REL_DB
K_DUCK = 4096
LEVELED = False
CX = 16 / 9 / 2            # 1920x1080 화면 가로 반 (화면 높이 단위) — 불똥 자리 x → 좌우


def add_args(ap):
    ap.add_argument('--duck-bed', type=float, default=4.0, help='음악이 클 때 불길·개울·바람을 줄이는 양(dB)')
    ap.add_argument('--duck-crackle', type=float, default=1.5, help='음악이 클 때 타닥·탁을 줄이는 양(dB)')
    ap.add_argument('--crackle-db', type=float, default=0.0, help='잔 타닥 소리 크기 조절(dB)')
    ap.add_argument('--burst-db', type=float, default=0.0, help="불똥 '탁' 크기 조절(dB)")
    ap.add_argument('--creek-db', type=float, default=0.0, help='개울 소리 크기 조절(dB)')
    ap.add_argument('--wind-db', type=float, default=0.0, help='밤바람 크기 조절(dB)')
    ap.add_argument('--crackle-rate', type=float, default=5.0, help='잔 타닥 소리 평균 빈도(초당)')
    ap.add_argument('--lull', type=float, default=1.5, help='이음매 앞뒤로 잦아드는 길이(초)')


def rms(x):
    return float(np.sqrt(np.mean(np.asarray(x, np.float64) ** 2)))


def norm_cue(v, lo_pct=2, hi_pct=98):
    """그림 신호를 0~1로 (위아래 2%는 끝에 붙임)."""
    v = np.asarray(v, np.float32)
    lo, hi = np.percentile(v, lo_pct), np.percentile(v, hi_pct)
    return np.clip((v - lo) / max(hi - lo, 1e-6), 0, 1).astype(np.float32)


# ---------------------------------------------------------------- 불길

def flame_bed(N, rng, Ln, fl):
    """불길 '훌훌' + 가는 '쉬' (N, 2). Ln: 불빛 세기 0~1, fl: 일렁임 0~1 (N샘플)."""
    T = N / SR
    st = Stretch(N)
    roar = loop_noise(rng, N, chain(log_gauss(260, 1.25), highpass(70, 2), lowpass(1400, 2)), corr=0.55)
    body = loop_noise(rng, N, chain(log_gauss(700, 0.9), lowpass(2200, 2)), corr=0.4)
    hiss = loop_noise(rng, N, chain(log_gauss(3200, 0.7), lowpass(6500, 2)), corr=0.3)
    # 불꽃이 펄럭이는 출렁임: 초당 3~11번 (채널마다 조금 다르게)
    out = np.zeros((N, CH), np.float32)
    K = 1 << 16
    for c in range(CH):
        flut = st(periodic_curve(rng, K, int(3 * T), int(11 * T), 0.5))
        env = np.exp(0.32 * flut - 0.05)
        out[:, c] = (roar[:, c] * (0.55 + 0.75 * Ln) + body[:, c] * (0.25 + 0.45 * Ln) * 0.6) * env \
            + hiss[:, c] * (0.10 + 0.25 * fl) * 0.35
    return out


def sizzle(N, rng, lull_s):
    """'쉭': 장작 속 물기가 끓는 소리. 30초에 한 번꼴, 1~3초 (N, 2)."""
    T = N / SR
    out = np.zeros((N, CH), np.float32)
    n = max(1, rng.poisson(T / 30.0))
    for _ in range(n):
        dur = rng.uniform(1.0, 3.0)
        m = int(dur * SR)
        for _try in range(20):
            t0 = rng.uniform(0, T)
            if t0 > lull_s and t0 + dur < T - lull_s:
                break
        g = rng.standard_normal(m).astype(np.float32)
        g = grain_filter(g, chain(log_gauss(rng.uniform(3800, 5200), 0.45), lowpass(7500, 2)))
        # 끓는 소리는 매끈하지 않고 자글자글하다: 초당 20~40번 떨리는 크기
        k = np.arange(m) / SR
        trem = 0.65 + 0.35 * np.abs(np.sin(2 * np.pi * rng.uniform(20, 40) * k + rng.uniform(0, 6)))
        g *= (ar_env(m, 0.35 * dur, 0.5 * dur, 1.5) * trem).astype(np.float32)
        g /= max(rms(g), 1e-9)
        gl, gr = pan_gains(rng.uniform(-0.25, 0.25))
        add_wrap(out, g, int(t0 * SR), gl, gr)
    return out, n


# ---------------------------------------------------------------- 타닥

def crack_grain(rng, bright=1.0):
    """잔 타닥 한 번 (모노): 1~3개의 아주 짧은 딸깍이 몇 ms 안에 겹친 것. 봉우리 1."""
    n_sub = int(rng.choice([1, 1, 2, 2, 3]))
    total = int(0.03 * SR)
    g = np.zeros(total, np.float32)
    t = 0
    for i in range(n_sub):
        L = int(SR * rng.uniform(0.0003, 0.0020))
        click = rng.standard_normal(L).astype(np.float32) * np.exp(-np.arange(L) / (L / 3.5)).astype(np.float32)
        amp = 1.0 if i == 0 else rng.uniform(0.3, 0.8)
        a = min(t, total - L)
        g[a:a + L] += amp * click
        t += int(SR * rng.uniform(0.0015, 0.008))
    # 나무가 짧게 울리는 소리 (0.8~3kHz, 2~5ms)
    f_res = rng.uniform(800, 3000)
    g += 0.25 * damped(f_res, rng.uniform(0.002, 0.005), total, rng.uniform(0, 6)) * (np.abs(g).max() or 1.0)
    fc = rng.uniform(1500, 4500) * bright
    g = grain_filter(g, chain(log_gauss(fc, 0.9), highpass(350, 2), lowpass(7000, 2)))
    return g / max(float(np.abs(g).max()), 1e-9)


def crackles(N, rng, rate, fl, lull_s, n_bank=48):
    """잔 타닥 소리 (N, 2). 빈도는 몇 초 단위로 몰렸다 뜸했다 하고, 일렁임(fl)이 크면 조금 잦다."""
    T = N / SR
    st = Stretch(N)
    cluster = np.exp(0.75 * st(periodic_curve(rng, 4096, int(T / 12), int(T / 1.5), 0.6)))     # 1.5~12초 단위로 몰림
    k_curve = cluster * (0.7 + 0.6 * fl)
    k_curve /= k_curve.mean()
    pos = poisson_times(rng, rate, N, k_curve)
    keep = (pos > lull_s * SR) & (pos < N - lull_s * SR)
    pos = pos[keep]
    bank = [crack_grain(rng, bright=rng.uniform(0.8, 1.25)) for _ in range(n_bank)]
    out = np.zeros((N, CH), np.float32)
    # 크기: 로그 정규, 가장 큰 것도 보통 것의 약 3배까지 (귀에 거슬리게 튀는 타닥 없게)
    amp = np.minimum(np.exp(rng.normal(0, 0.55, len(pos))), 3.0)
    pan = rng.uniform(-0.35, 0.35, len(pos))
    gl, gr = pan_gains(pan)
    which = rng.integers(0, n_bank, len(pos))
    for p, a, l_, r_, w in zip(pos, amp, gl, gr, which):
        add_wrap(out, bank[w] * np.float32(a), p, l_, r_)
    return out, len(pos)


def burst_pop(rng):
    """불똥 '탁' (모노): 단단한 딸깍 + 나무 울림 + 낮은 '툭', 뒤따라 흩어지는 잔 타닥 3~7개. 첫 봉우리 1."""
    total = int(0.5 * SR)
    g = np.zeros(total, np.float32)
    L = int(SR * rng.uniform(0.002, 0.004))
    click = rng.standard_normal(L).astype(np.float32) * np.exp(-np.arange(L) / (L / 3.0)).astype(np.float32)
    click = grain_filter(click, chain(log_gauss(rng.uniform(1800, 3200), 1.1), highpass(300, 2), lowpass(7000, 2)))
    click /= max(float(np.abs(click).max()), 1e-9)
    g[:L] += click
    g += 0.30 * damped(rng.uniform(550, 1100), rng.uniform(0.006, 0.012), total, rng.uniform(0, 6))
    g += 0.22 * damped(rng.uniform(110, 190), rng.uniform(0.012, 0.022), total, 0.0) \
        * (1 - np.exp(-np.arange(total) / (0.0006 * SR))).astype(np.float32)
    g /= max(float(np.abs(g[:int(0.01 * SR)]).max()), 1e-9)
    # 불똥이 흩어지며 잔 타닥
    for _ in range(int(rng.integers(3, 8))):
        t0 = int(SR * rng.uniform(0.03, 0.40))
        c = crack_grain(rng, bright=rng.uniform(0.9, 1.3)) * rng.uniform(0.15, 0.40)
        m = min(len(c), total - t0)
        g[t0:t0 + m] += c[:m]
    return g


# ---------------------------------------------------------------- 개울·바람

def creek(N, rng):
    """오른쪽 골짜기 개울 (N, 2): 작은 물방울 소리 + 물 흐름 잡음, 멀리서 들리게."""
    T = N / SR
    st = Stretch(N)
    flow = np.exp(0.25 * st(periodic_curve(rng, 2048, 2, 12, 0.8)))       # 흐름 세기: 15~85초 단위로 조금씩
    bed = loop_noise(rng, N, chain(log_gauss(900, 1.2), highpass(150, 2)), ch=1, corr=0)[:, 0] * 0.35
    drops = np.zeros(N, np.float32)
    pos = poisson_times(rng, 90.0, N, flow / flow.mean())
    f0 = np.exp(rng.uniform(np.log(420), np.log(2600), len(pos)))
    amp = np.exp(rng.normal(0, 0.5, len(pos))) * (f0 / 1000.0) ** -0.4
    for p, f, a in zip(pos, f0, amp):
        tau = np.clip(2.6 / f, 0.0015, 0.008)                                 # 작은 방울일수록 짧게
        m = int(tau * 6 * SR)
        k = np.arange(m) / SR
        freq = f * (1 + 2.5 * k / (tau * 6))                                   # 방울 소리는 올라간다
        ph = 2 * np.pi * np.cumsum(freq) / SR
        s = (np.sin(ph) * np.exp(-k / tau) * (1 - np.exp(-k / 0.0004))).astype(np.float32) * np.float32(a)
        end = p + m
        if end <= N:
            drops[p:end] += s
        else:
            drops[p:] += s[:N - p]
            drops[:end - N] += s[N - p:]
    drops /= max(rms(drops), 1e-9)
    mono = (drops * 0.8 + bed) * flow
    # 멀리서: 4.5kHz 위를 깎고, 오른쪽에 넓게 (왼쪽에도 조금)
    mono = pfilter(mono, chain(lowpass(4500, 2), highpass(180, 2)))
    st2 = np.zeros((N, CH), np.float32)
    gl, gr = pan_gains(0.55)
    st2[:, 0] = mono * gl
    st2[:, 1] = mono * gr
    wet = preverb(st2, rng, rt60=1.6, pre_ms=25, hf_damp=0.3, width=0.9)
    return st2 * 0.75 + wet * 0.45, len(pos)


def night_wind(N, rng):
    """밤바람 (N, 2): 낮은 '우웅'이 4~40초 간격으로 불었다 잦아든다."""
    T = N / SR
    st = Stretch(N)
    gust = st(periodic_curve(rng, 4096, max(1, int(T / 40)), int(T / 4), 0.9))
    g = np.clip(0.5 + 0.38 * gust, 0.05, 1.0)
    low = loop_noise(rng, N, chain(log_gauss(220, 1.0), highpass(60, 2)), corr=0.15)
    whisper = loop_noise(rng, N, chain(log_gauss(1100, 0.8), lowpass(3000, 2)), corr=0.1)
    return low * (0.35 + 0.65 * g)[:, None] + whisper * (0.04 + 0.30 * g ** 2)[:, None], g


# ---------------------------------------------------------------- 합치기

def render(N, rng, ctx):
    a, cues, k = ctx['args'], ctx['cues'], ctx['k']
    st = Stretch(N)
    fld = cues['fields']
    Ln = np.clip(tile_cue(smooth_cue(norm_cue(fld['L']), 2), k, N), 0, 1)       # 불빛 세기 (0.07초 가우스)
    fl = np.clip(tile_cue(smooth_cue(norm_cue(fld['flick']), 2), k, N), 0, 1)
    lull = seam_lull(N, a.lull, floor=0.16)[:, None]
    frac = ctx['frac']
    duck_bed = st((10 ** (-a.duck_bed * frac / 20)).astype(np.float32))[:, None] if frac is not None else 1.0
    duck_cr = st((10 ** (-a.duck_crackle * frac / 20)).astype(np.float32))[:, None] if frac is not None else 1.0

    flame = flame_bed(N, rng, Ln, fl)
    f_rms = rms(flame)
    flame /= f_rms
    sz, n_sz = sizzle(N, rng, a.lull)
    cr, n_cr = crackles(N, rng, a.crackle_rate, fl, a.lull)
    wind, g_wind = night_wind(N, rng)
    wind /= max(rms(wind), 1e-9)
    ck, n_drop = creek(N, rng)
    ck /= max(rms(ck), 1e-9)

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

    # 부분끼리의 크기 (불길 RMS 기준): 바람 -11 dB, 개울 -10 dB, 쉭 -22 dB.
    # 잔 타닥: 봉우리(상위 0.1%)를 불길 RMS의 약 9배(+19 dB)로. 불똥 '탁': 첫 봉우리를 그 1.6배(+4 dB)로.
    #   (불길은 곡과 같은 낮은 소리라 대부분 곡에 묻히고, 타닥은 곡이 비어 있는 1.5~6kHz에서 곡과 비슷한 세기로 들린다.
    #    타닥이 센 칸 상위 3%가 곡의 같은 띠보다 중앙값 약 +3 dB — 이보다 크면 '튀는' 소리가 되고 작으면 곡에 묻힌다)
    cr_pk = float(np.percentile(np.abs(cr[np.abs(cr) > 0]), 99.9)) if np.any(cr) else 1.0
    cr *= np.float32(db(19 + a.crackle_db) / cr_pk)
    pops *= np.float32(db(19 + 4 + a.burst_db))
    bed = flame + wind * np.float32(db(-11 + a.wind_db)) + ck * np.float32(db(-10 + a.creek_db)) + sz * np.float32(db(-22))
    hits = cr + pops
    asmr = bed * lull * duck_bed + hits * duck_cr

    ctx['report'].append(f"불똥 '탁' {n_pop}번(그림 신호 {len(bursts)}개 × {k}바퀴), 잔 타닥 {n_cr}번(초당 {n_cr / (N / SR):.1f}), "
                         f'쉭 {n_sz}번, 개울 물방울 {n_drop}개, 바람 센 구간(0.7 넘음) {np.mean(g_wind > 0.7) * 100:.0f}%')
    ctx['parts'] = dict(불길=flame * lull, 타닥=cr, 탁=pops, 쉭=sz * np.float32(db(-22)) * lull,
                        개울=ck * np.float32(db(-10 + a.creek_db)) * lull, 바람=wind * np.float32(db(-11 + a.wind_db)) * lull)
    return asmr.astype(np.float32)
