#!/usr/bin/env python3
"""운해 배경음: 반복 음악에 직접 합성한 바람 소리를 섞어 한 파일로 만든다.

v1.2(PR #8)의 이 스크립트 내용은 모든 장면이 같이 쓰도록 저장소의 tools/bgm/으로 옮겼다.
- 공통 부품(반복 음악 만들기, 음량 재기·맞추기, 덕킹 곡선, 저장): tools/bgm/bgmlib.py
- 운해 바람 합성: tools/bgm/scenes/unhae.py
- 실행: tools/bgm/make_bgm.py unhae ...
이 파일은 예전 명령을 그대로 쓸 수 있게 옮겨 부르기만 한다.
2026-12-20부터 음량은 모든 작품 공통 기준(바람 평균 -37 LUFS = 음악보다 17 dB 작게, 센 돌풍은 3초 음량 -34 LUFS까지)을 따른다.
v1.2 소리(바람 -11 dB, 고르기 없음)를 다시 만들려면 --wind-rel -11 --no-settle.

예)
  python3 make_bgm_mix.py ../../00_자료/운해_BGM_원본_Where_the_Clouds_Rest.m4a \\
          ../../06_사운드/운해_BGM_바람믹스_Where_the_Clouds_Rest.m4a
  바람만 따로:  --wind-out 바람.m4a   (믹스에 들어간 크기 그대로, 덕킹 포함)
조절: --music-lufs(-20) --wind-rel(-17) --s-over(3) --m-over(6) --whistle-rel(-10) --duck-low(6) --duck-high(3) --lull(2) --ceiling(-1) --seed(261214) --bitrate(256k)
"""
import os
import sys

TOOLS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'tools', 'bgm')
sys.path.insert(0, TOOLS)
import make_bgm  # noqa: E402

if __name__ == '__main__':
    args = sys.argv[1:]
    if not args or args[0] in ('-h', '--help'):
        print(__doc__)
        sys.exit(0)
    src, rest = args[0], args[1:]
    rest = ['--rel' if x == '--wind-rel' else '--asmr-out' if x == '--wind-out' else x for x in rest]
    sys.argv = ['make_bgm.py', 'unhae', '--music', src] + rest
    make_bgm.main()
