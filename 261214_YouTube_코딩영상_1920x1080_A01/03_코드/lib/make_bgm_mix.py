#!/usr/bin/env python3
"""운해 배경음: 반복 음악에 직접 합성한 바람 소리를 섞어 한 파일로 만든다.

하는 일
1. make_bgm_loop.py와 같은 방법으로 원곡에서 반복 음악을 만든다(한 바퀴 7,531,569샘플 = 약 170.78초).
2. 바람 소리를 숫자로 합성한다. 녹음이나 남의 음원을 쓰지 않으므로 사용 조건을 따질 것이 없다.
   - 바탕 바람: 잡음을 반 옥타브 폭의 띠 14개(120Hz~11kHz)로 나누고, 바람 세기 곡선에 따라 띠마다 크기를 바꾼다.
     세게 불수록 커지고 높은 띠가 살아나 '쉬이익' 하고 밝아지며, 잦아들면 낮고 부드러운 숨소리만 남는다.
   - 휘파람: 돌풍이 셀 때만 봉우리 사이를 스치는 듯한 가는 소리(약 520~1200Hz)가 바람 세기를 따라 오르내린다.
   - 좌우: 왼쪽·오른쪽 바람 세기가 조금씩 엇갈려 바람이 옆으로 지나가는 느낌을 준다.
   - 바람 세기 곡선, 잡음, 휘파람 위상을 모두 음악 한 바퀴 길이로 정확히 이어지게 만들어 반복 이음매가 없다.
3. 음악과 어우러지게
   - 음악이 커지는 곳에서는 바람을 줄이고(낮은 띠 최대 -6 dB, 높은 띠 -3 dB), 조용한 곳에서는 바람이 빈자리를 채운다(덕킹).
   - 이 곡은 250Hz~1kHz에 소리가 몰려 있고 2kHz 위가 비어 있다. 그래서 바람은 250Hz 아래를 거의 빼고
     500Hz 둘레를 살짝 비우며, 높은 '쉬이' 소리가 음악 위쪽 빈 곳에 놓이게 했다.
   - 반복 이음매(파일 끝↔처음) 앞뒤 2초는 바람이 잦아든다. AAC가 끝에 덧붙이는 빈 소리나 브라우저가
     반복할 때 생기는 짧은 틈(수십 ms)이 바람 소리 한가운데서 '뚝' 끊기는 것으로 들리지 않게 하려는 것이다.
4. 음량: 음악만 재서 -20 LUFS(v1.1의 -14 LUFS보다 6 dB 작게)로 맞추고, 바람은 전체 평균이 음악보다 11 dB 작게
   (덕킹 후 기준이라 조용한 구간에서는 이보다 크고 음악이 큰 구간에서는 작다) 놓는다.
   합친 결과가 true peak -1 dBTP를 넘으면 전체를 그만큼 줄인다. 압축·리미터는 쓰지 않는다.
5. 저장: 확장자 .m4a는 AAC, .mp3는 MP3. 여러 개를 한 번에 줄 수 있다(같은 소리를 한 번만 만들어 각각 인코딩).

필요한 것: python3, numpy, ffmpeg(ebur128 필터 포함). 같은 --seed면 언제 돌려도 같은 바람이 나온다.

예)
  python3 make_bgm_mix.py ../../00_자료/운해_BGM_원본_Where_the_Clouds_Rest.m4a \\
          ../../06_사운드/운해_BGM_바람믹스_Where_the_Clouds_Rest.m4a
  바람만 따로:  --wind-out 바람.m4a   (믹스에 들어간 크기 그대로, 덕킹 포함)
"""
import argparse
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_bgm_loop import SR, CH, decode, measure, build_loop, gain_for, encode  # noqa: E402

K_GUST = 4096          # 바람 세기 곡선을 한 바퀴에 몇 점으로 둘지 (약 24점/초)
K_WOBBLE = 65536       # 휘파람의 떨림(복소 잡음)을 한 바퀴에 몇 점으로 둘지 (약 384점/초)
FFT_LEN = 1 << 23      # 잡음 띠를 만들 FFT 길이 (한 바퀴 + 이어 붙일 3초보다 길어야 함)
JOIN = 3.0             # 띠 잡음을 한 바퀴로 이을 때 겹치는 길이(초)
BANDS = 120.0 * 2 ** (np.arange(14) / 2)   # 바탕 바람 띠 중심(Hz): 120, 170, 240, ... 10.9k
SPLIT_HZ = 1500.0      # 이보다 낮은 띠 = 낮은 묶음(덕킹 깊게), 높은 띠 = 높은 묶음(덕킹 얕게)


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


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src', help='원곡')
    ap.add_argument('dst', nargs='+', help='저장할 파일(.m4a 또는 .mp3, 여러 개 가능)')
    ap.add_argument('--music-lufs', type=float, default=-20.0, help='음악만의 통합 음량(LUFS)')
    ap.add_argument('--wind-rel', type=float, default=-11.0, help='바람 전체 평균(덕킹 후)을 음악보다 몇 dB로 둘지')
    ap.add_argument('--whistle-rel', type=float, default=-10.0, help='휘파람이 가장 셀 때 그 구간 바탕 바람보다 몇 dB로')
    ap.add_argument('--duck-low', type=float, default=6.0, help='음악이 클 때 낮은 바람을 줄이는 양(dB)')
    ap.add_argument('--duck-high', type=float, default=3.0, help='음악이 클 때 높은 바람을 줄이는 양(dB)')
    ap.add_argument('--lull', type=float, default=2.0, help='이음매 앞뒤로 바람이 잦아드는 길이(초)')
    ap.add_argument('--ceiling', type=float, default=-1.0, help='true peak 상한(dBTP)')
    ap.add_argument('--seed', type=int, default=261214, help='바람 모양을 정하는 난수 씨앗')
    ap.add_argument('--wind-out', help='바람만 따로 저장할 파일(믹스에 들어간 크기 그대로)')
    ap.add_argument('--bitrate', default='256k')
    a = ap.parse_args()

    music, info = build_loop(decode(a.src))
    N = len(music)
    g_music, lufs_m0, _ = gain_for(music, a.music_lufs, a.ceiling)
    music *= np.float32(10 ** (g_music / 20))

    # 음악 크기 곡선 → 덕킹 정도 (0: 조용한 곳, 1: 큰 곳). 프레임 경계는 한 바퀴를 K_GUST등분.
    edges = np.round(np.arange(K_GUST + 1) * (N / K_GUST)).astype(np.int64)
    p = np.concatenate([[0.0], np.cumsum(music.astype(np.float64).mean(axis=1) ** 2)])
    power = (p[edges[1:]] - p[edges[:-1]]) / np.diff(edges)
    power = np.maximum(circular_smooth(power, 0.6 / (N / SR / K_GUST)), 1e-12)   # 0.6초 가우스
    rel = 10 * np.log10(power)
    rel -= np.median(rel)
    frac = smoothstep(-8.0, 4.0, rel)

    rng = np.random.default_rng(a.seed)
    low, high, whistle, g = make_wind(N, rng, frac, a.duck_low, a.duck_high, a.lull)

    # 바탕 바람: 덕킹까지 들어간 전체 평균이 음악보다 wind-rel dB 작게
    body = low + high
    del low, high
    lufs_body, _ = measure(body)
    body *= np.float32(10 ** ((a.music_lufs + a.wind_rel - lufs_body) / 20))
    # 휘파람: 세기 1(가장 셀 때)이면 돌풍 구간(g > 0.75) 바탕 바람보다 whistle-rel dB 작게.
    # 세기 1일 때 휘파람 RMS는 sqrt(0.5 * (1 + 0.4^2)) ≈ 0.762 (흔들림 잡음 평균 세기 1, 두 소리 1 : 0.4)
    gust = Stretch(N)(g.astype(np.float32)) > 0.75
    body_gust = np.sqrt(np.mean(body[gust] ** 2)) if gust.any() else np.sqrt(np.mean(body ** 2))
    whistle *= np.float32(body_gust / 0.762 * 10 ** (a.whistle_rel / 20))
    wind = body + whistle
    del body, whistle
    mix = music + wind

    g_all, _, _ = gain_for(mix, 0.0, a.ceiling)                      # 목표 0 LUFS = 상한만 확인하는 용도
    g_all = min(0.0, g_all)
    if g_all < 0:
        mix *= np.float32(10 ** (g_all / 20))
        wind *= np.float32(10 ** (g_all / 20))
        music *= np.float32(10 ** (g_all / 20))
    lufs_mix, tp_mix = measure(mix)
    lufs_music, _ = measure(music)
    lufs_wind, _ = measure(wind)

    for dst in a.dst:
        encode(mix, a.src, dst, a.bitrate)
    if a.wind_out:
        encode(wind, a.src, a.wind_out, a.bitrate)

    print(f'반복 한 바퀴 {N} 샘플 = {N / SR:.6f}초, 이음매 원곡 {info["seam"] / SR:.3f}초 지점')
    print(f'음악 {lufs_m0:.1f} → {lufs_music:.1f} LUFS, 바람(덕킹·휘파람 포함) {lufs_wind:.1f} LUFS, '
          f'음악이 큰 구간 {np.mean(frac > 0.5) * 100:.0f}%, 돌풍 구간 {np.mean(g > 0.75) * 100:.0f}%')
    print(f'합친 소리 {lufs_mix:.1f} LUFS, true peak {tp_mix:.1f} dBTP' + (f' (전체 {g_all:+.2f} dB)' if g_all < 0 else ''))


if __name__ == '__main__':
    main()
