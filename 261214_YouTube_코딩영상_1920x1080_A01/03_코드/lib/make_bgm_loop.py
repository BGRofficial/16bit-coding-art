#!/usr/bin/env python3
"""운해 배경음악을 끊김 없이 반복되는 파일로 다듬는다.

하는 일
1. 곡 앞뒤의 무음을 잘라낸다 (기준: -60 dBFS 아래).
2. 곡 끝의 잔향(XFADE초)을 곡 처음에 겹쳐 더한다.
   → 파일 끝이 곡 끝 잔향 바로 앞이고, 다시 처음으로 돌아오면 그 잔향이 이어서 흐르므로 반복할 때 쉬는 구간이 없다.
3. 파일의 시작·끝(반복 이음매)을 곡에서 가장 조용한 지점(겹친 구간 바로 뒤 도입부, 8초 안)으로 옮긴다.
   AAC는 파일 끝에 약 20ms 빈 소리를 덧붙이고 브라우저도 반복할 때 잠깐 멈출 수 있는데,
   그 틈이 -50 dB 안팎의 거의 안 들리는 곳에 오게 하려는 것이다. 처음 재생은 도입부 중간의 조용한 곳에서 시작한다.
4. 음량을 유튜브 기준(통합 음량 -14 LUFS)에 맞춘다. 키우기만 하는 게 아니라 줄이기도 하며,
   압축·리미터 없이 전체 크기만 바꿔 곡의 셈여림은 그대로 둔다.
   실제 최대치(true peak)가 -1 dBTP를 넘으면 그만큼 더 줄인다.
5. AAC(m4a)로 저장하고 원본의 제목·앨범 정보를 옮긴다.

필요한 것: python3, numpy, ffmpeg(ebur128 필터 포함)

예)
  python3 make_bgm_loop.py ../../00_자료/운해_BGM_원본_Where_the_Clouds_Rest.m4a \
          ../../06_사운드/운해_BGM_루프_Where_the_Clouds_Rest.m4a
"""
import argparse
import re
import subprocess
import sys

import numpy as np

SR = 44100
CH = 2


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
    lufs = float(re.search(r'I:\s+(-?[\d.]+) LUFS', summary).group(1))
    tp = float(re.search(r'Peak:\s+(-?[\d.]+|-inf) dBFS', summary).group(1))
    return lufs, tp


def fade(n, rising):
    """반 코사인 모양의 짧은 페이드 곡선."""
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    w = 0.5 - 0.5 * np.cos(np.pi * t)
    return (w if rising else w[::-1])[:, None]


def build_loop(x, xfade=5.0, silence=-60.0, seek=8.0):
    """1~3단계: 무음 제거, 끝 잔향 겹치기, 이음매를 조용한 곳으로. 음량은 건드리지 않는다.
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
    """통합 음량을 target LUFS로 맞추는 이득(dB). true peak가 ceiling을 넘으면 그만큼 덜 키운다."""
    lufs, tp = measure(x)
    g = target - lufs
    if tp + g > ceiling:
        g = ceiling - tp
    return g, lufs, tp


def encode(x, meta_src, dst, bitrate='256k'):
    """float 배열을 저장한다. 확장자 .mp3면 MP3(LAME), 그 밖에는 AAC(m4a). meta_src의 제목·앨범 정보를 옮긴다."""
    codec = ['-c:a', 'libmp3lame'] if dst.lower().endswith('.mp3') else ['-c:a', 'aac', '-movflags', '+faststart']
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y',
         '-f', 'f32le', '-ac', str(CH), '-ar', str(SR), '-i', '-',
         '-i', meta_src, '-map', '0:a', '-map_metadata', '1',
         *codec, '-b:a', bitrate, dst],
        input=x.astype(np.float32).tobytes(), check=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src')
    ap.add_argument('dst')
    ap.add_argument('--xfade', type=float, default=5.0, help='곡 끝 잔향을 처음에 겹칠 길이(초)')
    ap.add_argument('--silence', type=float, default=-60.0, help='무음으로 볼 크기(dBFS)')
    ap.add_argument('--target', type=float, default=-14.0, help='목표 통합 음량(LUFS)')
    ap.add_argument('--ceiling', type=float, default=-1.0, help='true peak 상한(dBTP)')
    ap.add_argument('--seek', type=float, default=8.0, help='이음매로 쓸 조용한 지점을 찾을 범위(겹친 구간 뒤 몇 초)')
    ap.add_argument('--bitrate', default='256k')
    a = ap.parse_args()

    x = decode(a.src)
    loop, info = build_loop(x, a.xfade, a.silence, a.seek)
    gain_db, lufs0, tp0 = gain_for(loop, a.target, a.ceiling)
    loop *= np.float32(10 ** (gain_db / 20))
    lufs1, tp1 = measure(loop)
    encode(loop, a.src, a.dst, a.bitrate)

    print(f'잘라낸 앞 무음 {info["head"] / SR:.3f}초, 뒤 무음 {info["tail"] / SR:.3f}초')
    print(f'겹친 길이 {info["X"] / SR:.3f}초 → 반복 한 바퀴 {len(loop)} 샘플 = {len(loop) / SR:.6f}초')
    print(f'이음매: 원곡 {info["seam"] / SR:.3f}초 지점 (조정 전 {info["quiet_db"]:.1f} dB), 처음 재생은 여기서 시작')
    print(f'음량 {lufs0:.1f} LUFS → {lufs1:.1f} LUFS (조정 {gain_db:+.2f} dB), true peak {tp0:.1f} → {tp1:.1f} dBTP')


if __name__ == '__main__':
    main()
