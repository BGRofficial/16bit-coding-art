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

필요한 것: python3, numpy, ffmpeg(ebur128 필터 포함), 저장소의 tools/bgm/bgmlib.py

예)
  python3 make_bgm_loop.py ../../00_자료/운해_BGM_원본_Where_the_Clouds_Rest.m4a \
          ../../06_사운드/운해_BGM_루프_Where_the_Clouds_Rest.m4a
"""
import argparse
import os
import sys

import numpy as np

# 공통 부품은 저장소의 tools/bgm/bgmlib.py로 옮겼다(내용 같음). 여기서는 불러다 쓴다.
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools', 'bgm'))
from bgmlib import SR, CH, decode, measure, fade, build_loop, gain_for, encode  # noqa: E402,F401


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
