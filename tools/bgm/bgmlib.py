"""16bit 시리즈 배경음 공통 부품.

운해(A01)의 make_bgm_loop.py·make_bgm_mix.py에서 장면과 상관없는 부분을 그대로 옮겨 왔고(같은 입력이면 같은 숫자가 나온다),
새 장면 소리를 합성하는 데 쓰는 부품을 더했다. 외부 라이브러리는 numpy와 ffmpeg만 쓴다(scipy 없이도 돈다).

모든 소리는 '한 바퀴 N샘플'을 기준으로 만든다. 끝이 처음과 이어져야 하므로
- 잡음은 FFT로 거른 뒤 꼬리를 머리에 겹쳐 잇고(join_loop, loop_noise),
- 이미 한 바퀴로 이어진 소리를 거를 때는 앞뒤를 둘러 붙여서 거른다(pfilter, preverb),
- 짧은 소리 조각은 끝을 넘으면 처음으로 돌려 더한다(add_wrap).
"""
import re
import subprocess
import sys

import numpy as np

SR = 44100
CH = 2


# ---------------------------------------------------------------- 파일 읽기·재기·쓰기 (운해 make_bgm_loop.py에서 옮김)

def decode(path):
    """파일을 44.1kHz 스테레오 float32 배열로 읽는다."""
    raw = subprocess.run(
        ['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(CH), '-ar', str(SR), '-'],
        check=True, stdout=subprocess.PIPE).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, CH).copy()


def measure(x):
    """ffmpeg ebur128로 (통합 음량 LUFS, true peak dBTP)를 잰다."""
    r = subprocess.run(
        ['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ac', str(CH), '-ar', str(SR), '-i', '-',
         '-af', 'ebur128=peak=true', '-f', 'null', '-'],
        input=x.astype(np.float32).tobytes(), stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True)
    log = r.stderr.decode('utf-8', 'replace')
    summary = log[log.rfind('Summary:'):]
    lufs = float(re.search(r'I:\s+(-?[\d.]+|-inf) LUFS', summary).group(1))
    tp = float(re.search(r'Peak:\s+(-?[\d.]+|-inf) dBFS', summary).group(1))
    return lufs, tp


def fade(n, rising):
    """반 코사인 모양의 짧은 페이드 곡선."""
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    w = 0.5 - 0.5 * np.cos(np.pi * t)
    return (w if rising else w[::-1])[:, None]


def build_loop(x, xfade=5.0, silence=-60.0, seek=8.0):
    """원곡을 끊김 없이 반복되는 한 바퀴로 다듬는다. 음량은 건드리지 않는다.
    1. 앞뒤 무음(silence dBFS 아래)을 자른다.
    2. 곡 끝 잔향(xfade초)을 곡 처음에 겹쳐 더한다 → 반복할 때 쉬는 구간이 없다.
    3. 반복 이음매를 도입부(겹친 구간 뒤 seek초 안)에서 가장 조용한 30ms의 0 교차점으로 옮긴다.
    돌려주는 값: (loop, info) — info는 잘라낸 위치·겹친 길이·이음매 위치 등."""
    mono = np.abs(x).max(axis=1)
    loud = np.flatnonzero(mono > 10 ** (silence / 20))
    if loud.size == 0:
        sys.exit('소리가 없는 파일입니다')
    s = max(0, loud[0] - int(0.02 * SR))               # 첫 소리 20ms 앞
    e = min(len(x), loud[-1] + int(0.05 * SR))         # 마지막 소리 50ms 뒤
    track = x[s:e].copy()
    n_fade = int(0.01 * SR)                            # 잘린 양 끝에서 '틱' 소리가 나지 않게 10ms 페이드
    track[:n_fade] *= fade(n_fade, True)
    track[-n_fade:] *= fade(n_fade, False)

    X = int(round(xfade * SR))
    if X * 2 >= len(track):
        sys.exit('xfade가 곡에 비해 너무 깁니다')
    loop = track[:-X].copy()
    loop[:X] += track[-X:]                             # 곡 끝 잔향을 처음에 겹쳐 더함

    # 반복 이음매를 가장 조용한 30ms 구간의 0 교차점으로 옮김
    mono_l = loop.mean(axis=1)
    w = int(0.03 * SR)
    lo, hi = X, min(len(loop) - w, X + int(seek * SR))
    energy = np.convolve(mono_l[lo:hi + w] ** 2, np.ones(w) / w, mode='valid')
    r = lo + int(np.argmin(energy)) + w // 2
    near = np.arange(max(1, r - int(0.005 * SR)), min(len(loop), r + int(0.005 * SR)))
    zc = near[np.sign(mono_l[near - 1]) != np.sign(mono_l[near])]
    if zc.size:
        r = int(zc[np.argmin(np.abs(zc - r))])
    quiet_db = 10 * np.log10(energy.min() + 1e-12)
    loop = np.concatenate([loop[r:], loop[:r]])
    return loop, dict(head=s, tail=len(x) - e, X=X, seam=s + r, quiet_db=quiet_db)


def gain_for(x, target, ceiling):
    """통합 음량을 target LUFS로 맞추는 이득(dB). true peak가 ceiling을 넘으면 그만큼 덜 키운다.
    돌려주는 값: (이득 dB, 원래 LUFS, 원래 true peak)."""
    lufs, tp = measure(x)
    g = target - lufs
    if tp + g > ceiling:
        g = ceiling - tp
    return g, lufs, tp


def encode(x, meta_src, dst, bitrate='256k', title=None):
    """float 배열을 저장한다. 확장자 .mp3면 MP3(LAME), 그 밖에는 AAC(m4a).
    meta_src가 있으면 그 파일의 제목·앨범 정보를 옮기고, 없으면 title만 적는다."""
    codec = ['-c:a', 'libmp3lame'] if dst.lower().endswith('.mp3') else ['-c:a', 'aac', '-movflags', '+faststart']
    meta = ['-i', meta_src, '-map', '0:a', '-map_metadata', '1'] if meta_src else ['-map', '0:a']
    if title and not meta_src:
        meta += ['-metadata', f'title={title}']
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y',
         '-f', 'f32le', '-ac', str(CH), '-ar', str(SR), '-i', '-',
         *meta, *codec, '-b:a', bitrate, dst],
        input=x.astype(np.float32).tobytes(), check=True)


# ---------------------------------------------------------------- 한 바퀴로 이어지는 곡선·잡음 (운해 make_bgm_mix.py에서 옮김)

def periodic_curve(rng, K, lo, hi, slope):
    """한 바퀴(K점) 끝이 처음과 이어지는 부드러운 무작위 곡선. 평균 0, 표준편차 1.
    lo~hi번째 배음(한 바퀴에 lo~hi번 오르내림)만 쓰고, 높은 배음일수록 k^-slope로 약하게."""
    spec = np.zeros(K // 2 + 1, complex)
    k = np.arange(lo, hi + 1)
    spec[k] = (rng.standard_normal(k.size) + 1j * rng.standard_normal(k.size)) * k ** (-float(slope))
    c = np.fft.irfft(spec, K)
    return ((c - c.mean()) / c.std()).astype(np.float32)


def periodic_wobble(rng, K, period_s, bw_hz):
    """한 바퀴로 이어지는 복소 잡음(폭 약 bw_hz). 휘파람 소리의 자연스러운 흔들림으로 쓴다. 평균 세기 1."""
    k = np.fft.fftfreq(K, d=1.0 / K)                 # 한 바퀴에 몇 번 도는지(정수, 음수 포함)
    spec = (rng.standard_normal(K) + 1j * rng.standard_normal(K)) * np.exp(-0.5 * (k / period_s / bw_hz) ** 2)
    spec[0] = 0
    c = np.fft.ifft(spec)
    return (c / np.sqrt(np.mean(np.abs(c) ** 2))).astype(np.complex64)


class Stretch:
    """K점 곡선을 N샘플로 늘린다(선형 보간, 끝↔처음 이어짐). 같은 K면 위치 계산을 다시 하지 않는다."""

    def __init__(self, N):
        self.N, self.cache = N, {}

    def __call__(self, c):
        K = len(c)
        if K not in self.cache:
            pos = np.arange(self.N, dtype=np.float64) * (K / self.N)
            i = pos.astype(np.int64)
            self.cache[K] = (i, (i + 1) % K, (pos - i).astype(np.float32))
        i, j, f = self.cache[K]
        return c[i] * (1 - f) + c[j] * f


def join_loop(b, N, X):
    """길이 N+X인 잡음을 한 바퀴 N으로 잇는다: 꼬리 X를 머리에 같은 세기(cos/sin)로 겹친다."""
    t = np.linspace(0.0, np.pi / 2, X, endpoint=False, dtype=np.float32)
    out = b[:N].copy()
    out[:X] = b[N:N + X] * np.cos(t) + b[:X] * np.sin(t)
    return out


def circular_smooth(v, sigma):
    """한 바퀴로 이어진 배열을 가우스(표준편차 sigma점)로 부드럽게."""
    K = len(v)
    k = np.fft.rfftfreq(K, d=1.0 / K)
    return np.fft.irfft(np.fft.rfft(v) * np.exp(-0.5 * (2 * np.pi * k * sigma / K) ** 2), K)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def music_duck_frac(music, K, smooth_s=0.6):
    """음악 크기 곡선 → 덕킹 정도 (0: 조용한 곳, 1: 큰 곳), 한 바퀴를 K등분한 점마다.
    음악 세기를 smooth_s초 가우스로 부드럽게 하고, 중앙값 기준 -8 dB→0, +4 dB→1."""
    N = len(music)
    edges = np.round(np.arange(K + 1) * (N / K)).astype(np.int64)
    p = np.concatenate([[0.0], np.cumsum(music.astype(np.float64).mean(axis=1) ** 2)])
    power = (p[edges[1:]] - p[edges[:-1]]) / np.diff(edges)
    power = np.maximum(circular_smooth(power, smooth_s / (N / SR / K)), 1e-12)
    rel = 10 * np.log10(power)
    rel -= np.median(rel)
    return smoothstep(-8.0, 4.0, rel)


# ---------------------------------------------------------------- 새 장면용 부품

def fast_len(n):
    """n 이상이면서 2·3·5의 곱으로만 된 가장 작은 수 (numpy FFT가 빠른 길이)."""
    best = 1 << int(np.ceil(np.log2(n)))
    p5 = 1
    while p5 < best:
        p35 = p5
        while p35 < best:
            p = p35
            while p < n:
                p *= 2
            best = min(best, p)
            p35 *= 3
        p5 *= 5
    return best


def db(x):
    return 10 ** (np.asarray(x, dtype=np.float64) / 20)


def pan_gains(p):
    """좌우 위치 p(-1 왼쪽 ~ +1 오른쪽) → 같은 세기 법칙의 (왼쪽, 오른쪽) 이득. 가운데면 둘 다 0.707."""
    a = (np.clip(p, -1, 1) + 1) * (np.pi / 4)
    return np.cos(a), np.sin(a)


def log_gauss(fc, width_oct):
    """주파수 응답: fc를 가운데로 log 주파수에서 가우스 모양(표준편차 width_oct 옥타브) 띠."""
    lc = np.log2(fc)
    return lambda f: np.exp(-0.5 * ((np.log2(np.maximum(f, 1.0)) - lc) / width_oct) ** 2)


def lowpass(fc, order=2):
    return lambda f: 1.0 / np.sqrt(1.0 + (f / fc) ** (2 * order))


def highpass(fc, order=2):
    return lambda f: 1.0 / np.sqrt(1.0 + (fc / np.maximum(f, 1e-3)) ** (2 * order))


def tilt(db_per_oct, ref=1000.0):
    """1kHz 기준 옥타브당 db_per_oct dB 기울기 (-3이면 분홍 잡음 쪽)."""
    return lambda f: (np.maximum(f, 20.0) / ref) ** (db_per_oct / 6.0206)


def chain(*fs):
    """주파수 응답 여러 개를 곱한다."""
    def g(f):
        out = np.ones_like(f, dtype=np.float64)
        for h in fs:
            out = out * h(f)
        return out
    return g


def loop_noise(rng, N, mag, ch=CH, corr=0.25, join_s=1.0):
    """한 바퀴(N샘플)로 이어지는 색 잡음 (N, ch) float32. 채널마다 RMS 1.
    mag(f Hz) = 원하는 크기 응답. corr = 왼쪽·오른쪽이 닮은 정도(0 다름 ~ 1 같음).
    길이가 FFT에 불리할 수 있어, 빠른 길이로 만든 뒤 꼬리를 머리에 겹쳐 잇는다(join_loop)."""
    X = int(join_s * SR)
    M = fast_len(N + X)
    f = np.fft.rfftfreq(M, 1.0 / SR)
    H = mag(f).astype(np.float32)
    common = rng.standard_normal(M, dtype=np.float32) if corr > 0 else None
    out = np.empty((N, ch), np.float32)
    for c in range(ch):
        w = rng.standard_normal(M, dtype=np.float32)
        if common is not None:
            w = np.float32(np.sqrt(corr)) * common + np.float32(np.sqrt(1 - corr)) * w
        b = np.fft.irfft(np.fft.rfft(w) * H, M)[:N + X].astype(np.float32)
        b = join_loop(b, N, X)
        out[:, c] = b / b.std()
    return out


def pfilter(x, mag, pad_s=0.5):
    """한 바퀴로 이어진 소리 x((N,) 또는 (N, ch))를 주파수 응답 mag로 거른다(위상 0).
    앞뒤에 pad_s초씩 반대쪽 끝을 둘러 붙여 거르므로 이음매가 생기지 않는다(응답이 부드러워야 함)."""
    one = x.ndim == 1
    if one:
        x = x[:, None]
    N = len(x)
    P = min(int(pad_s * SR), N)
    y = np.concatenate([x[-P:], x, x[:P]])
    M = fast_len(len(y))
    H = mag(np.fft.rfftfreq(M, 1.0 / SR)).astype(np.float32)
    out = np.empty_like(x)
    for c in range(x.shape[1]):
        out[:, c] = np.fft.irfft(np.fft.rfft(y[:, c], M) * H, M)[P:P + N]
    return out[:, 0] if one else out


def preverb(x, rng, rt60=1.2, pre_ms=12.0, hf_damp=0.35, width=0.9):
    """한 바퀴로 이어진 소리에 잔향을 만든다 (젖은 소리만 돌려줌, 입력과 같은 모양).
    잔향 = 지수로 줄어드는 스테레오 잡음과의 합성곱. 높은 소리는 더 빨리 사라진다(hf_damp).
    한 바퀴 끝의 잔향은 처음으로 돌아와 이어진다."""
    one = x.ndim == 1
    xs = np.repeat(x[:, None], CH, axis=1) if one else x
    L = int((rt60 * 1.1 + pre_ms / 1000) * SR)
    t = np.arange(L) / SR
    pre = int(pre_ms / 1000 * SR)
    env = np.exp(-6.9078 * t / rt60)
    env[:pre] = 0
    ir = np.empty((L, CH), np.float32)
    shared = rng.standard_normal(L)
    for c in range(CH):
        n = np.sqrt(1 - width) * shared + np.sqrt(width) * rng.standard_normal(L)
        # 시간에 따라 어두워지게: 앞쪽은 밝은 잡음, 뒤쪽은 1차 저역 통과를 여러 번 거친 잡음을 섞는다
        dark = n.copy()
        for _ in range(3):
            dark = np.convolve(dark, [0.5, 0.5], mode='same')
        mixw = np.clip(t / (rt60 * hf_damp + 1e-6), 0, 1)
        ir[:, c] = env * ((1 - mixw) * n + mixw * dark * 1.6)
    ir /= np.sqrt(np.sum(ir.astype(np.float64) ** 2) / CH)
    N = len(xs)
    P = min(L, N)
    y = np.concatenate([xs[-P:], xs])
    M = fast_len(len(y) + L)
    out = np.empty_like(xs)
    for c in range(CH):
        out[:, c] = np.fft.irfft(np.fft.rfft(y[:, c], M) * np.fft.rfft(ir[:, c], M), M)[P:P + N]
    return out


def add_wrap(out, grain, pos, gl=1.0, gr=None):
    """짧은 소리 grain((n,) 모노 또는 (n, 2))을 out(N, 2)의 pos샘플부터 더한다. 끝을 넘으면 처음으로 돌린다.
    모노면 왼쪽 gl, 오른쪽 gr(없으면 gl) 이득을 곱한다."""
    N = len(out)
    pos = int(pos) % N
    n = len(grain)
    if grain.ndim == 1:
        g = np.empty((n, 2), np.float32)
        g[:, 0] = grain * gl
        g[:, 1] = grain * (gl if gr is None else gr)
    else:
        g = grain
    end = pos + n
    if end <= N:
        out[pos:end] += g
    else:
        k = N - pos
        out[pos:] += g[:k]
        rest = g[k:]
        while len(rest):                                 # 조각이 한 바퀴보다 길 일은 없지만 안전하게
            m = min(len(rest), N)
            out[:m] += rest[:m]
            rest = rest[m:]


def grain_filter(g, mag):
    """짧은 조각을 주파수 응답으로 거른다(양 끝 0 덧대기, 위상 0)."""
    n = len(g)
    M = fast_len(2 * n)
    H = mag(np.fft.rfftfreq(M, 1.0 / SR))
    return np.fft.irfft(np.fft.rfft(g, M) * H, M)[:n].astype(np.float32)


def damped(freq, tau, n, phase=0.0):
    """감쇠 사인: sin(2π f t + φ)·e^(-t/τ), n샘플."""
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * freq * t + phase) * np.exp(-t / tau)).astype(np.float32)


def poisson_times(rng, rate, N, k_curve=None):
    """한 바퀴(N샘플) 안에서 평균 rate(초당) 번 일어나는 사건의 샘플 위치(정렬됨).
    k_curve가 있으면(N에 맞춘 0 이상의 곡선, 평균 1 근처) 그 곡선만큼 빈도를 바꾼다(엷게 하기 방식)."""
    T = N / SR
    if k_curve is None:
        n = rng.poisson(rate * T)
        return np.sort(rng.integers(0, N, n))
    kmax = float(np.max(k_curve))
    n = rng.poisson(rate * kmax * T)
    cand = np.sort(rng.integers(0, N, n))
    keep = rng.random(n) < (k_curve[cand] / kmax)
    return cand[keep]


def level_to(x, target, ceiling=-1.0):
    """통합 음량을 target LUFS로 (true peak가 ceiling을 넘으면 그만큼 덜). 제자리에서 바꾸고 (이득 dB, 원래 LUFS)를 돌려준다."""
    g, lufs, _ = gain_for(x, target, ceiling)
    x *= np.float32(db(g))
    return g, lufs


def tile_cue(values, k, N):
    """그림 한 바퀴를 고르게 잰 값(K점)을 k바퀴 이어 붙여 N샘플 곡선으로 (선형 보간, 끝↔처음 이어짐)."""
    v = np.tile(np.asarray(values, np.float32), k)
    return Stretch(N)(v)


def cue_times(taus, k, N):
    """그림 한 바퀴 안의 위상(0~1) 목록 → 소리 한 바퀴(k바퀴) 안의 샘플 위치 목록."""
    taus = np.asarray(taus, np.float64)
    return np.concatenate([np.round((j + taus) * (N / k)).astype(np.int64) % N for j in range(k)])


def seam_lull(N, lull_s, floor=0.0):
    """반복 이음매(파일 끝↔처음) 앞뒤 lull_s초 동안 floor까지 잦아드는 곡선 (N샘플, 0~1).
    브라우저가 반복할 때 생길 수 있는 짧은 틈이 소리 한가운데서 '뚝' 끊기게 들리지 않게 한다."""
    t = np.arange(N, dtype=np.float64) / SR
    d = np.minimum(t, N / SR - t)
    return (floor + (1 - floor) * smoothstep(0.02, lull_s, d)).astype(np.float32)


def circ_conv(x, kernel):
    """한 바퀴로 이어진 x((N,))와 짧은 kernel의 원형 합성곱(끝을 넘친 꼬리는 처음에 더함). 길이 N 그대로."""
    N, L = len(x), len(kernel)
    M = fast_len(N + L)
    y = np.fft.irfft(np.fft.rfft(x, M) * np.fft.rfft(kernel, M), M)
    out = y[:N].copy()
    out[:L - 1] += y[N:N + L - 1]
    return out.astype(np.float32)


def periodic_phase(freq):
    """샘플마다의 주파수(Hz) 배열 → 위상(0~1). 한 바퀴에 정수 번 돌도록 주파수를 아주 조금 고쳐 끝이 처음과 이어지게 한다."""
    freq = np.asarray(freq, np.float64)
    cycles = freq.sum() / SR
    freq = freq * (max(1, round(cycles)) / cycles)
    ph = np.cumsum(freq) / SR
    return np.concatenate([[0.0], ph[:-1]]) % 1.0


def tone(freq, env, partials=((1, 1.0),)):
    """음높이 곡선 freq(Hz, 샘플마다)와 크기 곡선 env로 짧은 소리를 만든다. partials = (배수, 크기) 목록."""
    ph = 2 * np.pi * np.cumsum(np.asarray(freq, np.float64)) / SR
    s = np.zeros(len(env), np.float64)
    for h, a in partials:
        s += a * np.sin(h * ph)
    return (s * env).astype(np.float32)


def ar_env(n, attack_s, release_s, curve=1.0):
    """n샘플 길이의 올라감-유지-내려감 곡선 (반 코사인)."""
    e = np.ones(n, np.float64)
    a = max(1, min(n // 2, int(attack_s * SR)))
    r = max(1, min(n - a, int(release_s * SR)))
    e[:a] = 0.5 - 0.5 * np.cos(np.pi * np.arange(a) / a)
    e[n - r:] = 0.5 + 0.5 * np.cos(np.pi * np.arange(r) / r)
    return e ** curve


def smooth_cue(values, sigma_frames):
    """그림 신호(한 바퀴로 이어진 배열)를 가우스로 부드럽게."""
    return circular_smooth(np.asarray(values, np.float64), sigma_frames).astype(np.float32)


# ---------------------------------------------------------------- 장면 소리 음량 고르기 (2026-12-20, 모든 작품 공통 기준)

HOP_S = 0.1           # 음량을 재는 칸 길이(초). 순간 음량 = 4칸(0.4초), 단기 음량 = 30칸(3초) — EBU R128과 같은 창


def k_weight(f):
    """ITU-R BS.1770의 K-가중(귀에 맞춘 무게: 2 kHz 위 약 +4 dB, 100 Hz 아래 깎음) 크기 응답.
    표준의 48 kHz 계수를 그 주파수에서 계산한다(44.1 kHz에서도 22 kHz까지 거의 같다)."""
    z = np.exp(-1j * 2 * np.pi * np.asarray(f, np.float64) / 48000.0)

    def bq(b, a):
        return (b[0] + b[1] * z + b[2] * z * z) / (a[0] + a[1] * z + a[2] * z * z)
    return np.abs(bq((1.53512485958697, -2.69169618940638, 1.19839281085285), (1.0, -1.69065929318241, 0.73248077421585))
                  * bq((1.0, -2.0, 1.0), (1.0, -1.99004745483398, 0.99007225036621)))


def _circ_mean(v, n, start):
    """한 바퀴로 이어진 v에서 칸 i부터 시작(start칸 앞)하는 n칸 평균."""
    return sum(np.roll(v, -(start + j)) for j in range(n)) / n


def _lufs(p):
    return -0.691 + 10 * np.log10(np.maximum(p, 1e-20))


class LoudnessTrack:
    """한 바퀴 소리의 0.1초 칸별 K-가중 세기. 천천히 바뀌는 이득 g(칸 곡선)를 곱했을 때의 음량을 다시 걸러 보지 않고 계산한다."""

    def __init__(self, x):
        N = len(x)
        self.N = N
        self.K = max(8, int(round(N / (HOP_S * SR))))
        y = pfilter(x, k_weight)
        p = np.einsum('ij,ij->i', y, y, dtype=np.float64) if y.ndim == 2 else y.astype(np.float64) ** 2
        del y
        self.p = p
        self.edges = np.round(np.arange(self.K) * N / self.K).astype(np.int64)
        self.cnt = np.diff(np.append(self.edges, N))

    def gain_samples(self, g_db):
        """칸 가운데에 놓인 이득 곡선(dB, K점)을 N샘플 배율로 (선형 보간, 끝↔처음 이어짐)."""
        K = self.K
        pos = (np.arange(self.N, dtype=np.float64) + 0.5) * (K / self.N) - 0.5
        i = np.floor(pos).astype(np.int64)
        f = pos - i
        v = 10 ** (np.asarray(g_db, np.float64) / 20)
        return (v[i % K] * (1 - f) + v[(i + 1) % K] * f).astype(np.float32)

    def measure(self, g=None):
        """이득 배율 g(N샘플, 없으면 1)를 곱했을 때 (통합 LUFS, 순간 음량 칸 곡선, 단기 음량 칸 곡선)."""
        p = self.p if g is None else self.p * (g.astype(np.float64) ** 2)
        blk = np.add.reduceat(p, self.edges) / self.cnt
        m = _circ_mean(blk, 4, -2)                  # 0.4초 (칸 가운데 기준 앞 2칸·뒤 1칸 + 자기)
        s = _circ_mean(blk, 30, -15)                # 3초
        # 통합 음량: 0.4초 창을 0.1초마다(75% 겹침), -70 LUFS 절대 문턱 + 평균보다 10 LU 아래 상대 문턱
        ok = _lufs(m) > -70
        if not ok.any():
            return -np.inf, _lufs(m), _lufs(s)
        rel = _lufs(np.mean(m[ok])) - 10
        ok &= _lufs(m) > rel
        return float(_lufs(np.mean(m[ok]))), _lufs(m), _lufs(s)


def _soft_comp_db(over, ratio, knee):
    """문턱을 over dB 넘은 만큼 줄일 양(dB, 0 이하). 무릎 폭 knee dB 안에서는 부드럽게 시작한다."""
    c = 1 - 1 / ratio
    return np.where(over <= -knee / 2, 0.0,
                    np.where(over >= knee / 2, -c * over, -c * (over + knee / 2) ** 2 / (2 * knee)))


def _min_filter(v, r):
    """한 바퀴로 이어진 v의 앞뒤 r칸 최솟값."""
    out = v.copy()
    for j in range(1, r + 1):
        out = np.minimum(out, np.minimum(np.roll(v, j), np.roll(v, -j)))
    return out


def settle(x, target, s_over=3.0, m_over=6.0, ratio=2.0, knee=4.0, iters=6):
    """장면 소리를 조용하고 고른 크기로: 평균(통합) target LUFS, 3초 음량은 평균보다 s_over LU,
    0.4초 음량은 m_over LU를 넘지 않게. 돌풍·새소리처럼 튀는 곳만 천천히 줄이고 나머지는 그대로 둔다.
      1) 3초 음량이 평균보다 1 LU 넘게 커지는 곳을 ratio:1로 부드럽게 줄인다(무릎 knee dB, 0.5초로 다듬음)
      2) 평균을 target에 맞춘다
      3) 아직 상한을 넘는 곳은 그 둘레(3초 창은 ±1.5초, 0.4초 창은 ±0.3초)를 넘은 만큼 더 줄인다
      2~3을 iters번 되풀이(마지막은 3). 이득 곡선은 한 바퀴로 이어지므로 반복 이음매에 영향이 없다.
    x를 제자리에서 바꾸고, (N샘플 이득 배율, 보고 dict)를 돌려준다."""
    tr = LoudnessTrack(x)
    I0, m0, s0 = tr.measure()
    if not np.isfinite(I0):
        return np.ones(len(x), np.float32), dict(I0=I0, s_max0=0.0, I=I0, s_max=-np.inf, m_max=-np.inf, cut_max=0.0, lift=0.0)
    g_db = circular_smooth(_soft_comp_db(s0 - (I0 + 1.0), ratio, knee), 5)
    capS, capM = target + s_over, target + m_over
    for it in range(iters):
        I, m, s = tr.measure(tr.gain_samples(g_db))
        g_db = g_db + (target - I)                                       # 2) 평균 맞추기
        I, m, s = tr.measure(tr.gain_samples(g_db))
        need = np.minimum(np.minimum(capS - s, capM - m), 0.0)           # 3) 넘은 만큼 (dB, 0 이하)
        if need.min() > -0.02 and it > 0:
            break
        needS = _min_filter(np.minimum(capS - s, 0.0), 15)
        needM = _min_filter(np.minimum(capM - m, 0.0), 3)
        g_db = g_db + circular_smooth(np.minimum(needS, needM) * 1.15, 2)
    g = tr.gain_samples(g_db)
    I, m, s = tr.measure(g)
    x *= g[:, None] if x.ndim == 2 else g
    return g, dict(I0=I0, s_max0=float(s0.max() - I0), I=I, s_max=float(s.max()), m_max=float(m.max()),
                   cut_max=float(g_db.min() - np.median(g_db)), lift=float(np.median(g_db)))
