"""운해(A01): 카르스트 봉우리 사이를 지나는 바람.

v1.2(PR #8)에서 make_bgm_mix.py가 만들던 바람을 그대로 옮겼다. 같은 곡·같은 씨앗에 `--no-settle --rel -11`이면 v1.2와 숫자 하나까지 같은 소리가 나온다.
2026-12-20부터는 모든 작품 공통 음량 기준(make_bgm.py: 평균 -37 LUFS, 튀는 곳 상한)을 따른다.
- 바탕 바람: 잡음을 반 옥타브 폭의 띠 14개(120Hz~11kHz)로 나누고, 바람 세기 곡선에 따라 띠마다 크기를 바꾼다.
  세게 불수록 커지고 높은 띠가 살아나 '쉬이익' 하고 밝아지며, 잦아들면 낮고 부드러운 숨소리만 남는다.
- 휘파람: 돌풍이 셀 때만 봉우리 사이를 스치는 듯한 가는 소리(약 520~1200Hz)가 바람 세기를 따라 오르내린다.
- 좌우: 왼쪽·오른쪽 바람 세기가 조금씩 엇갈려 바람이 옆으로 지나가는 느낌을 준다.
- 음악이 커지는 곳에서는 바람을 줄이고(낮은 띠 최대 -6 dB, 높은 띠 -3 dB), 조용한 곳에서는 바람이 빈자리를 채운다.
- 이 곡은 250Hz~1kHz에 소리가 몰려 있고 2kHz 위가 비어 있다. 그래서 바람은 250Hz 아래를 거의 빼고
  500Hz 둘레를 살짝 비우며, 높은 '쉬이' 소리가 음악 위쪽 빈 곳에 놓이게 했다.
- 반복 이음매(파일 끝↔처음) 앞뒤 2초는 바람이 잦아든다.
운해는 그림과 맞출 사건이 없으므로(구름은 비주기) 그림 신호(cues)를 쓰지 않는다.
"""
import sys

import numpy as np

from bgmlib import SR, CH, Stretch, periodic_curve, periodic_wobble, join_loop, smoothstep, measure

NAME = '운해'
FOLDER = '261214_YouTube_코딩영상_1920x1080_A01'
CUES = None
LOOPS = 4                  # 음악 한 바퀴 = 하루 4번 (그림 쪽 DAY_SECONDS = BGM_SECONDS / 4)
AUDIO_SECONDS = None       # 곡이 있어야만 만든다 (바람만 따로 만들 일은 없음)
SEED = 261214
# 음량은 모든 작품 공통 기준(make_bgm.py REL_DB): render()가 바탕 바람을 음악보다 --rel dB로 맞추고 make_bgm이 전체를 고른다
K_DUCK = 4096              # 덕킹 곡선 점 수 (= 바람 세기 곡선 점 수)
LEVELED = True             # render()가 음량까지 맞춰서 돌려준다

K_GUST = 4096          # 바람 세기 곡선을 한 바퀴에 몇 점으로 둘지 (약 24점/초)
K_WOBBLE = 65536       # 휘파람의 떨림(복소 잡음)을 한 바퀴에 몇 점으로 둘지 (약 384점/초)
FFT_LEN = 1 << 23      # 잡음 띠를 만들 FFT 길이 (한 바퀴 + 이어 붙일 3초보다 길어야 함)
JOIN = 3.0             # 띠 잡음을 한 바퀴로 이을 때 겹치는 길이(초)
BANDS = 120.0 * 2 ** (np.arange(14) / 2)   # 바탕 바람 띠 중심(Hz): 120, 170, 240, ... 10.9k
SPLIT_HZ = 1500.0      # 이보다 낮은 띠 = 낮은 묶음(덕킹 깊게), 높은 띠 = 높은 묶음(덕킹 얕게)


def add_args(ap):
    ap.add_argument('--whistle-rel', type=float, default=-10.0, help='휘파람이 가장 셀 때 그 구간 바탕 바람보다 몇 dB로')
    ap.add_argument('--duck-low', type=float, default=6.0, help='음악이 클 때 낮은 바람을 줄이는 양(dB)')
    ap.add_argument('--duck-high', type=float, default=3.0, help='음악이 클 때 높은 바람을 줄이는 양(dB)')
    ap.add_argument('--lull', type=float, default=2.0, help='이음매 앞뒤로 바람이 잦아드는 길이(초)')


def make_wind(N, rng, music_env_frac, duck_low_db, duck_high_db, lull_s):
    """바람 (낮은 묶음, 높은 묶음, 휘파람)을 (N, 2) float32로, 그리고 바람 세기 곡선 g(K_GUST점, 0~1)를 돌려준다.
    music_env_frac: 덕킹 정도 0~1 (K_GUST점)."""
    T = N / SR
    st = Stretch(N)

    # 바람 세기 곡선 g (0~1): 느린 너울(14초 이상) + 돌풍(2.4~21초)
    slow = periodic_curve(rng, K_GUST, 1, 12, 0.5)
    fast = periodic_curve(rng, K_GUST, 8, 70, 0.9)
    g = 1.0 / (1.0 + np.exp(-(1.3 * (0.7 * slow + 0.5 * fast) - 0.3)))
    side = periodic_curve(rng, K_GUST, 3, 40, 0.7)
    g_ch = [np.clip(g + 0.07 * side, 0, 1), np.clip(g - 0.07 * side, 0, 1)]   # 왼쪽, 오른쪽

    # 이음매 앞뒤로 잦아듦 (한 바퀴 위치 0 = 파일 처음)
    tt = np.arange(K_GUST) * (T / K_GUST)
    d = np.minimum(tt, T - tt)
    lull = smoothstep(0.05, lull_s, d).astype(np.float32)

    duck_low = (10 ** (-duck_low_db * music_env_frac / 20)).astype(np.float32)
    duck_high = (10 ** (-duck_high_db * music_env_frac / 20)).astype(np.float32)

    # 왼쪽·오른쪽 잡음 (서로 25%만 닮게 → 넓게 퍼진 바람)
    X = int(JOIN * SR)
    if N + X > FFT_LEN:
        sys.exit('음악이 너무 깁니다: FFT_LEN을 늘리세요')
    common = rng.standard_normal(FFT_LEN, dtype=np.float32)
    spectra = [np.fft.rfft(0.5 * common + np.float32(np.sqrt(0.75)) * rng.standard_normal(FFT_LEN, dtype=np.float32))
               for _ in range(CH)]
    del common
    lf = np.log2(np.maximum(np.fft.rfftfreq(FFT_LEN, 1.0 / SR), 1.0))

    low = np.zeros((N, CH), np.float32)
    high = np.zeros((N, CH), np.float32)
    for fc in BANDS:
        mask = np.exp(-0.5 * ((lf - np.log2(fc)) / 0.3) ** 2)
        # 띠의 기본 크기: 1kHz 기준 옥타브당 -3 dB, 250Hz 아래는 옥타브당 -12 dB 더, 6kHz 위는 -9 dB 더,
        # 음악 선율이 몰린 500Hz 둘레는 최대 -3 dB 비워 둔다
        lc = np.log2(fc)
        base_db = (-3 * np.log2(fc / 1000) - 12 * max(0.0, np.log2(250 / fc)) - 9 * max(0.0, np.log2(fc / 6000))
                   - 3 * np.exp(-0.5 * ((lc - np.log2(500)) / 0.8) ** 2))
        base = 10 ** (base_db / 20)
        bus = low if fc < SPLIT_HZ else high
        for ch in range(CH):
            b = np.fft.irfft(spectra[ch] * mask, FFT_LEN)[:N + X].astype(np.float32)
            b = join_loop(b, N, X)
            b /= b.std()
            gc = g_ch[ch]
            bright = 350.0 * 2 ** (3.2 * gc)                       # 밝기 중심: 잔잔 350Hz → 돌풍 3.2kHz
            dyn = np.exp(-0.5 * ((lc - np.log2(bright)) / 1.3) ** 2)
            amp = base * dyn * (0.12 + 0.88 * gc ** 1.6)
            amp = (amp * lull * (duck_low if bus is low else duck_high)).astype(np.float32)
            bus[:, ch] += b * st(amp)
        del b

    # 휘파람: 복소 잡음(폭 약 4Hz)을 바람 세기에 따라 오르내리는 음높이로 옮긴다
    gw = np.roll(g, int(1.2 / (T / K_GUST)))                         # 바람보다 1.2초 늦게 따라감
    f0 = st((520.0 * 2 ** (1.2 * gw)).astype(np.float32)).astype(np.float64)
    whistle = np.zeros((N, CH), np.float32)
    w_amp = (smoothstep(0.55, 0.9, gw) * lull * duck_low).astype(np.float32)
    for mult, level in ((1.0, 1.0), (1.5, 0.4)):                    # 기본음 + 1.5배 위 약한 소리
        freq = f0 * mult
        cycles = freq.sum() / SR
        freq *= round(cycles) / cycles                             # 한 바퀴에 정수 번 돌게 → 위상도 이어짐
        ph = np.cumsum(freq) / SR
        ph = np.concatenate([[0.0], ph[:-1]]) % 1.0
        carrier = np.exp(2j * np.pi * ph).astype(np.complex64)
        for ch in range(CH):
            wob = periodic_wobble(rng, K_WOBBLE, T, 4.0)
            wob_a = st(wob.real.copy()) + 1j * st(wob.imag.copy())
            whistle[:, ch] += level * np.real(wob_a * carrier).astype(np.float32) * st(w_amp)
    return low, high, whistle, g


def render(N, rng, ctx):
    """바람을 만들어 음량까지 맞춘 (N, 2)를 돌려준다. ctx: music_lufs, rel, frac(덕킹 K_DUCK점), args."""
    a = ctx['args']
    frac = ctx['frac'] if ctx['frac'] is not None else np.zeros(K_GUST)
    low, high, whistle, g = make_wind(N, rng, frac, a.duck_low, a.duck_high, a.lull)

    # 바탕 바람: 덕킹까지 들어간 전체 평균이 음악보다 rel dB 작게
    body = low + high
    del low, high
    lufs_body, _ = measure(body)
    body *= np.float32(10 ** ((ctx['music_lufs'] + ctx['rel'] - lufs_body) / 20))
    # 휘파람: 세기 1(가장 셀 때)이면 돌풍 구간(g > 0.75) 바탕 바람보다 whistle-rel dB 작게.
    # 세기 1일 때 휘파람 RMS는 sqrt(0.5 * (1 + 0.4^2)) ≈ 0.762 (흔들림 잡음 평균 세기 1, 두 소리 1 : 0.4)
    gust = Stretch(N)(g.astype(np.float32)) > 0.75
    body_gust = np.sqrt(np.mean(body[gust] ** 2)) if gust.any() else np.sqrt(np.mean(body ** 2))
    whistle *= np.float32(body_gust / 0.762 * 10 ** (a.whistle_rel / 20))
    wind = body + whistle
    del body, whistle
    ctx['report'].append(f'돌풍 구간 {np.mean(g > 0.75) * 100:.0f}%')
    return wind
