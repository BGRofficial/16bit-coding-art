#!/usr/bin/env python3
"""16bit 시리즈 배경음 만들기: 사용자 곡 + 장면 소리(코드로 합성한 ASMR)를 끊김 없이 반복되는 한 파일로.

장면: unhae(운해 A01) · malti(말티재 A02) · bonfire(모닥불 A03) · riding(라이딩 A04) · xmas(크리스마스 트리 A05)

하는 일
1. 곡이 있으면(--music) 운해와 같은 방법으로 반복 음악을 만든다: 앞뒤 무음 제거, 끝 잔향 5초를 처음에 겹침,
   이음매를 도입부의 가장 조용한 곳으로. 음악만 재서 -20 LUFS로 맞춘다. 반복 한 바퀴 길이 N이 정해진다.
   장면 파일에 fit_music이 있으면 그것을 쓴다(라이딩: 곡 길이가 그림 루프와 같아 원곡 그대로 0~180초).
   곡이 없으면 장면 소리만, 길이는 장면 루프 그대로(말티재 60초×3, 모닥불·라이딩 180초).
2. 장면 소리를 숫자로 합성한다(녹음·남의 음원을 쓰지 않아 사용 조건을 따질 것이 없다). 장면 파일 scenes/*.py 참고.
   그림에서 뽑은 신호(03_코드/lib/bgm_cues.json — 불똥이 튀는 순간, 바퀴가 이음매를 넘는 순간, 돌풍 세기, 자동차 위치)에
   맞춰 소리를 놓는다. 그림 쪽은 재생 중 소리 시각을 따라가므로 둘이 맞는다.
   모든 소리는 한 바퀴 N샘플로 정확히 이어져 반복 이음매가 없다.
3. 음악과 어우러지게: 음악이 커지는 곳에서는 장면 소리의 이어지는 바탕을 줄인다(덕킹, 장면마다 깊이 다름).
4. 음량(모든 작품 공통 기준, 2026-12-20 "모든 ASMR은 조용하고 듣기 편안하게"):
   장면 소리 전체(덕킹 후)의 평균을 음악보다 --rel dB(-17, 곧 -37 LUFS)로 맞추고, 돌풍·새소리처럼 튀는 곳은
   3초 음량이 평균 +3 LU(-34 LUFS), 0.4초 음량이 평균 +6 LU(-31 LUFS)를 넘지 않게 천천히 줄인다(bgmlib.settle).
   곡이 없으면 장면 소리만 같은 -37 LUFS(--asmr-lufs). 음악은 손대지 않는다.
   합친 결과가 true peak -1 dBTP를 넘으면 전체를 그만큼 줄인다. 음악·합친 소리에는 압축·리미터를 쓰지 않는다.
5. 저장: 확장자 .m4a는 AAC, .mp3는 MP3. 여러 개를 한 번에 줄 수 있다(같은 소리를 한 번 만들어 각각 인코딩).

곡 길이와 그림 루프
  소리 한 바퀴(BGM_SAMPLES) = 곡 m번(--music-repeats) = 그림 루프 k바퀴(BGM_LOOPS). 곡을 넣으면 그림 루프도
  곡에 맞춰야 하므로 --length-only로 m·k 후보를 먼저 보고(빠르기 변화가 작은 것), 페이지의 BGM_SAMPLES·BGM_LOOPS를
  바꾼 뒤 export_cues.mjs로 신호를 다시 뽑는다. 신호 파일의 BGM_SAMPLES가 N과 다르면 이 스크립트가 멈추고 알려 준다.
  곡이 없을 때는 장면 루프 그대로(말티재 60초 × 3바퀴, 모닥불·라이딩 180초 × 1바퀴).

필요한 것: python3, numpy, ffmpeg(ebur128 필터 포함). 같은 --seed면 언제 돌려도 같은 소리가 나온다.

예)
  python3 tools/bgm/make_bgm.py bonfire 261216_YouTube_코딩영상_1920x1080_A03/06_사운드/모닥불_ASMR.m4a
  python3 tools/bgm/make_bgm.py bonfire --music 원곡.m4a --length-only
  python3 tools/bgm/make_bgm.py bonfire --music 원곡.m4a 믹스.m4a 믹스.mp3 --asmr-out 장면소리만.m4a
"""
import argparse
import importlib
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from bgmlib import SR, decode, measure, build_loop, gain_for, encode, music_duck_frac, settle  # noqa: E402

SCENES = ('unhae', 'malti', 'bonfire', 'riding', 'xmas')

# 모든 작품 공통 기준 (2026-12-20). 바꾸면 tools/bgm/README.md '규칙'도 같이 고칠 것
MUSIC_LUFS = -20.0      # 음악만의 평균
REL_DB = -17.0          # 장면 소리 평균 = 음악보다 17 dB 작게 (-37 LUFS). 이전 기준 -11
S_OVER = 3.0            # 장면 소리 3초 음량 상한 = 평균 + 3 LU
M_OVER = 6.0            # 장면 소리 0.4초 음량 상한 = 평균 + 6 LU


def load_cues(scene, path, N):
    """그림 신호 파일을 읽고, 페이지의 BGM_SAMPLES(소리 한 바퀴)가 지금 만드는 N과 같은지 확인한다.
    신호 파일에는 페이지에서 읽은 BGM_SAMPLES·BGM_LOOPS·LOOP_SECONDS가 함께 적혀 있다(export_cues.mjs)."""
    if path is None:
        path = os.path.join(ROOT, scene.FOLDER, scene.CUES)
    with open(path, encoding='utf-8') as f:
        cues = json.load(f)
    if int(cues['bgm_samples']) != N:
        sys.exit(f'그림 신호는 소리 한 바퀴 {cues["bgm_samples"]}샘플(그림 {cues["loop_seconds"]:.6f}초 × {cues["bgm_loops"]}바퀴) 기준인데, '
                 f'지금 만드는 소리는 {N}샘플({N / SR:.6f}초)입니다.\n'
                 f'페이지의 BGM_SAMPLES를 {N}으로(필요하면 BGM_LOOPS도) 바꾸고 tools/bgm/export_cues.mjs로 신호를 다시 뽑으세요.')
    return cues


def main():
    pre = argparse.ArgumentParser(add_help=False)
    pre.add_argument('scene', choices=SCENES)
    known, _ = pre.parse_known_args()
    sys.path.insert(0, os.path.join(HERE, 'scenes'))
    scene = importlib.import_module(known.scene)

    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('scene', choices=SCENES)
    ap.add_argument('dst', nargs='*', help='저장할 파일(.m4a 또는 .mp3, 여러 개 가능)')
    ap.add_argument('--music', help='사용자 곡(원곡). 없으면 장면 소리만 만든다')
    ap.add_argument('--music-repeats', type=int, default=1,
                    help='소리 한 바퀴에 곡을 몇 번 넣을지. 곡 길이를 그림 루프의 정수 배에 가깝게 맞출 때 쓴다(--length-only로 확인)')
    ap.add_argument('--music-lufs', type=float, default=MUSIC_LUFS, help=f'음악만의 통합 음량(LUFS, 기본 {MUSIC_LUFS:g})')
    ap.add_argument('--rel', type=float, default=REL_DB, help=f'장면 소리 평균을 음악보다 몇 dB로 (기본 {REL_DB:g}, 모든 작품 공통)')
    ap.add_argument('--asmr-lufs', type=float, default=MUSIC_LUFS + REL_DB,
                    help=f'곡이 없을 때 장면 소리만의 평균(LUFS, 기본 {MUSIC_LUFS + REL_DB:g} = 곡이 있을 때와 같은 크기)')
    ap.add_argument('--s-over', type=float, default=S_OVER, help=f'장면 소리 3초 음량이 평균보다 몇 LU까지 (기본 {S_OVER:g})')
    ap.add_argument('--m-over', type=float, default=M_OVER, help=f'장면 소리 0.4초 음량이 평균보다 몇 LU까지 (기본 {M_OVER:g})')
    ap.add_argument('--ratio', type=float, default=2.0, help='3초 음량이 평균보다 커지는 곳을 몇 대 1로 줄일지 (기본 2)')
    ap.add_argument('--no-settle', action='store_true', help='고르기를 끄고 평균만 맞춘다(이전 방식, 비교용)')
    ap.add_argument('--ceiling', type=float, default=-1.0, help='true peak 상한(dBTP)')
    ap.add_argument('--seed', type=int, default=scene.SEED, help='장면 소리 모양을 정하는 난수 씨앗')
    ap.add_argument('--cues', help='그림 신호 파일(기본: 장면 폴더의 03_코드/lib/bgm_cues.json)')
    ap.add_argument('--asmr-out', help='장면 소리만 따로 저장할 파일(믹스에 들어간 크기 그대로)')
    ap.add_argument('--parts-dir', help='장면 소리를 부분별(바람·새 …)로 나눠 mp3로 저장할 폴더(덕킹 없이, 믹스와 같은 크기 비율)')
    ap.add_argument('--length-only', action='store_true', help='곡의 반복 한 바퀴 길이만 알려 주고 끝낸다')
    ap.add_argument('--bitrate', default='256k')
    scene.add_args(ap)
    a = ap.parse_args()
    if not a.dst and not a.length_only and not a.asmr_out:
        ap.error('저장할 파일을 하나 이상 주세요')

    report = []
    if a.music:
        fit = getattr(scene, 'fit_music', None)          # 장면이 곡을 따로 다룰 때(라이딩: 늘이거나 겹치지 않고 원곡 그대로 180초)
        music, info = fit(decode(a.music)) if fit else build_loop(decode(a.music))
        if a.length_only:
            n1 = len(music)
            print(f'곡 반복 한 바퀴 {n1} 샘플 = {n1 / SR:.6f}초 (이음매 원곡 {info["seam"] / SR:.3f}초 지점)')
            if scene.CUES:
                base = scene.AUDIO_SECONDS / scene.LOOPS
                print(f'그림 루프 지금 {base:g}초. 곡 m번 = 그림 k바퀴로 맞추면 (빠르기 변화가 작은 순):')
                opts = []
                for m in (1, 2, 3):
                    for k in range(1, 4 * m * scene.LOOPS + 1):
                        L = m * n1 / SR / k
                        opts.append((abs(L / base - 1), m, k, L))
                for _, m, k, L in sorted(opts)[:5]:
                    print(f'  --music-repeats {m}, BGM_LOOPS = {k}: 그림 루프 {L:.3f}초 (빠르기 {(base / L - 1) * 100:+.1f}%), '
                          f'BGM_SAMPLES = {m * n1}')
            return
        g_music, lufs_m0, _ = gain_for(music, a.music_lufs, a.ceiling)
        music *= np.float32(10 ** (g_music / 20))
        if a.music_repeats > 1:
            music = np.tile(music, (a.music_repeats, 1))
        N = len(music)
        frac = music_duck_frac(music, scene.K_DUCK)
        report.append(f'음악 {lufs_m0:.1f} → {a.music_lufs:.1f} LUFS, 음악이 큰 구간 {np.mean(frac > 0.5) * 100:.0f}%, '
                      f'이음매 원곡 {info["seam"] / SR:.3f}초 지점' +
                      (f', 곡 {a.music_repeats}번 이어 붙임' if a.music_repeats > 1 else ''))
    else:
        if scene.AUDIO_SECONDS is None:
            sys.exit(f'{scene.NAME}은 곡이 있어야 만들 수 있습니다 (--music)')
        if a.length_only:
            sys.exit('--length-only는 --music과 함께 씁니다')
        music, frac = None, None
        N = int(round(scene.AUDIO_SECONDS * SR))
    cues = load_cues(scene, a.cues, N) if scene.CUES else None

    k = int(cues['bgm_loops']) if cues else scene.LOOPS
    ctx = dict(music_lufs=a.music_lufs, rel=a.rel, frac=frac, args=a, cues=cues, k=k, report=report)
    rng = np.random.default_rng(a.seed)
    asmr = scene.render(N, rng, ctx)

    g_asmr = 1.0
    target = a.music_lufs + a.rel if music is not None else a.asmr_lufs
    if not scene.LEVELED:
        lufs0, _ = measure(asmr)
        g_asmr = 10 ** ((target - lufs0) / 20)
        asmr *= np.float32(g_asmr)
    g_curve = None
    if not a.no_settle:
        g_curve, st = settle(asmr, target, a.s_over, a.m_over, a.ratio)
        report.append(f'장면 소리 고르기: 평균 {st["I0"]:.1f} → {st["I"]:.1f} LUFS, 3초 최대 평균+{st["s_max0"]:.1f} → '
                      f'{st["s_max"]:.1f} LUFS(평균+{st["s_max"] - st["I"]:.1f}), 0.4초 최대 {st["m_max"]:.1f} LUFS, '
                      f'가장 크게 줄인 곳 {st["cut_max"]:.1f} dB')
    if music is not None:
        mix = music + asmr
    else:
        mix = asmr

    g_all, _, _ = gain_for(mix, 0.0, a.ceiling)                      # 목표 0 LUFS = 상한만 확인하는 용도
    g_all = min(0.0, g_all)
    if g_all < 0:
        mix *= np.float32(10 ** (g_all / 20))
        if music is not None:
            asmr *= np.float32(10 ** (g_all / 20))
            music *= np.float32(10 ** (g_all / 20))
    lufs_mix, tp_mix = measure(mix)
    lufs_asmr = measure(asmr)[0] if music is not None else lufs_mix

    title = f'{scene.NAME} 장면 소리 (코드 합성)'
    if a.parts_dir and ctx.get('parts'):
        os.makedirs(a.parts_dir, exist_ok=True)
        g_parts = np.float32(g_asmr * 10 ** (g_all / 20))
        for pname, part in ctx['parts'].items():
            part = part * g_parts
            if g_curve is not None:
                part = part * (g_curve[:, None] if part.ndim == 2 else g_curve)
            dst = os.path.join(a.parts_dir, f'{scene.NAME}_부분_{pname}.mp3')
            encode(part, None, dst, '192k', title=f'{scene.NAME} {pname} (코드 합성)')
            report.append(f'부분 {pname}: {measure(part)[0]:.1f} LUFS → {dst}')
    for dst in a.dst:
        encode(mix, a.music, dst, a.bitrate, title=title)
    if a.asmr_out:
        encode(asmr, a.music, a.asmr_out, a.bitrate, title=title)

    print(f'[{scene.NAME}] 반복 한 바퀴 {N} 샘플 = {N / SR:.6f}초' +
          (f' = 그림 루프 {N / SR / k:.6f}초 × {k}바퀴' if scene.CUES else ''))
    for line in report:
        print('  ' + line)
    if music is not None:
        print(f'  음악 {measure(music)[0]:.1f} LUFS, 장면 소리(덕킹 포함) {lufs_asmr:.1f} LUFS')
    print(f'  합친 소리 {lufs_mix:.1f} LUFS, true peak {tp_mix:.1f} dBTP' + (f' (전체 {g_all:+.2f} dB)' if g_all < 0 else ''))


if __name__ == '__main__':
    main()
