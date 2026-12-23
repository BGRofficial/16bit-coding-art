
## round 01 · min 12/90 · vs source/daylight-fog-layers · shots/rounds/r01/sheet.png
- r01.1 sky: checker seams read as noise -> finer undulating bands
- r01.2 water: short single dashes -> longer marks, 2 px thick near the viewer
- r01.3 bike: painted panel lines washed out -> keep the art's clusters, three facings only

## round 02 · min 15/90 · vs source/daylight-fog-layers · shots/rounds/r02/sheet.png
- r02.1 road: one flat light value -> a low-sun sheen toward the sun, cooler away from it; reed shade on the near edge
- r02.2 tree crowns: speckled tones -> one tone step
- r02.3 mountains: beam-like diagonals -> broad flanks with short gullies

## round 03 · min 16/90 · vs source/daylight-fog-layers · shots/rounds/r03/sheet.png
- r03.1 hem over the seat: 1-9 px of background showed in 3 frames of 10 -> small gaps take the cloth's inner shade (0 of 900 frames now)
- r03.2 front wheel: the brake disc was the road's grey -> a step lighter
- r03.3 road sheen: a straight edge -> broken into the asphalt's own marks

COMPLETE (min 16/90): a complete working version exists. From here every round spends the time on the biggest difference or the next lever (process.md §9.1).

## round 04 · min 18/90 · vs source/daylight-fog-layers · shots/rounds/r04/sheet.png
- r04.1 poncho: navy against the reference's black -> neutral cloth tones
- r04.2 water: the bank's mirror was broken into strips -> fewer breaks, softer
- r04.3 road joints: dotted near the frame's edge -> joined runs; near reeds repeat every 12 s -> 14 tiles a loop

## round 05 · min 35/90 · vs source/daylight-fog-layers · shots/rounds/r05/sheet.png
- r05.1 ?
- r05.2 ?
- r05.3 ?
TICK sky-built (min 35/90): 12 flat tones with a half step between, undulating seams; 9 clouds, each one connected mass of round heads on a level foot
TICK own-shadow (min 35/90): the bike's silhouette is laid on the road by the page (key shade bytes), as long as .62 of its height, right and toward the viewer
TICK ground-face n/a (min 35/90): no ground in section: a road seen from the side, its level lines are the painted lane lines of the brief
TICK cadence (min 35/90): recording: SEAM OK, 1.17 x the mean step; t=180 is byte-identical to t=0; poncho and reeds hold 4 ticks (15 a second)

HANDOVER EARLY (min 36/90, 40 %): the work asked for is complete and recorded; three measured items stay open by choice (near plane 4 %, single px 4 %, road light range) and are written in the notes

## v1.1 · 2026-12-20 · 사용자 요청 "흔한 방법으로 바꿔서" (앞 억새 무성하게 + 배낭 따로)
- v1.1.1 near reeds: 4 % of the frame -> corner bushes (27 stalks each) + clumps + bottom-edge tufts; t=0 10.0 %, mean 4.8 %, rider covered 0 px, bike covered in 169 of 360 sampled frames (mean 135 px)
- v1.1.2 backpack: one lump with the poncho -> its own plane, half a beat behind the torso, 0/1/2 px = 47/51/1 %; cloth under it damped to 35 %
- v1.1.3 back reeds: pattern every 9 s -> every 90 s (same speed, 10× longer tile)
- checks: poncho 2,700 poses 1 piece / 0 holes / 0 lone px; seat gaps 0 of 2,700; t=180 = t=0 byte for byte; dist and the app page 0 px different from the source at t=0 and t=60
- still open: single px ~4 %, road light range; the video in 07_출력물/렌더 is still v1.0

## v1.2 · 2026-12-20 · 사용자 "픽셀코어 쪽엔 라이딩 콘솔이 따로 안보이네" (콘솔 + 조작 막대)
- v1.2.1 page: canvas only -> the hand-coded editions' layout: canvas, bottom bar (▶/❚❚, clock, scrub, ¼–16×), console grid above it, event log (덜컹 per seam, 휘잉 when gust > 1.15). `ui.js`, keys Space ←/→ F, `?ui=0` hides both
- v1.2.2 clock: scene.update now advances its own tick by the chosen speed (fractional speeds accumulate), so 16× still lands on whole 1/60 s frames
- v1.2.3 state for the console: world.js exports layerOffsets/windAt/SWATCH, bike.js records body/rider bob, poncho pose and the seconds since each wheel crossed a road seam (drawing unchanged)
- checks: `?ui=0` 0 px different from v1.1 at t=0 and t=60 (source, dist, app bundle under the emulated CSP); poncho 2,700 poses 1 piece / 0 holes / 0 lone px; gaps 0 of 1,200; UI on 1280x800 and 390x700: play, pause, 16×, scrub to 02:42, 0 page errors
- app bundle at 16×: 79 ticks per paint in software GL (the engine's 5-step catch-up × 16), wraps past 03:00 cleanly, log lines appear, 0 page errors; log line reworded to "덜컹 — 앞바퀴 · 이음매 #n" (no particle after a number)
- still open: on a phone the console's notes column needs a sideways scroll; the console font (Galmuri, CDN) may fall back to monospace on the app page; iPhone fps not measured

## v1.3 · 2026-12-22 · 사용자 "라이딩 아티팩트도 반응형 페이지로 배경이 화면에 꽉 차게" (아이폰 앱, 검은 여백)
- v1.3.1 page: stage flex 9/16 of the width, console fills the rest, landscape phone hides the console (same as A05 v1.1)
- v1.3.2 frame: fixed 384x216 letterboxed -> per-stage frame, s = round(stage h / 216); the world is drawn over core ∪ frame (sky ramp above, road edge + grass bank below, bands run on sideways); narrow stages crop around the safe box
- v1.3.3 first verge looked like parquet, then like long diagonal straw-mat stripes -> staggered blade segments (~9 rows), reads as a dry grass bank
- v1.3.4 the zenith sky snapped to a muddy mauve through the 236 colours -> 12 sky tones added only when ≥ 7 rows of sky are drawn
- v1.3.5 resize: rebuild in place after 400 ms with a new canvas, tick and pause kept, old GL context released
- checks: 1920x1080 (?fit) 0 px different from v1.2 at t=0 and t=60 (source, dist, app bundle); extended frames 1179x663 / 1179x2556 / 1920x798 / 2556x984 / 2880x1034 render, 0 errors; t=180 = t=0 at 1179x2556 and 2880x1034; app bundle = source at 1179x2556; page 393x852 / 852x393 / 1440x900 no black in the art area, one rebuild on rotate, 0 page errors
- still open: iPhone fps not measured (a wider frame draws up to 1.22x the dots); the upper sky of the bare portrait view is plain; headless captures use CSS-px canvases (non-integer scale in the landscape capture)

## v1.4 · 2026-12-23 · 사용자 "어깨에서 내려오는 팔뚝쪽 픽셀이 좀 안맞아. 판초 우의랑 같은 픽셀로 맞춰줘"
- the user's iPhone crops were matched to the frame (helmet top ↔ indicator, 3 px per dot): the patch is the arm band x 181–201, y 97–126
- cause: the reference sprite paints the forearm as a khaki/olive sleeve. Through the poncho tone thresholds it became the lightest cloth step (2) speckled with step 0; the limb part kept a brown-olive sleeve; and the band sits on the poncho mask's right edge, so inflate turned it away from the sun -> blue-grey/navy dots next to the warm dark body
- v1.4.1 poncho tones: inside armW (smooth box x 178–184 → wrist, y 94–100 → 123–128) step 2 -> 1, step-0 islands under 6 dots -> 1
- v1.4.2 poncho normals: inflate part × 0.3 inside armW (folds untouched; they are near zero there anyway)
- v1.4.3 limb sleeve: the largest khaki component + group-1 dots within 2 px of it -> CLOTH[1] / CLOTH[0] (step-0 lone-dot rule), normals from its own inflate × 0.3; glove, bar, jeans unchanged. First try took every dark dot in the box and turned three khaki dots inside the glove grey -> largest component only
- checks: 1920x1080 t=0/47/120 differ from v1.3 only inside x 179–201 × y 98–126 (265–291 px); t=180 = t=0; poncho 2,700 poses 1 piece / 0 holes / 0 lone px; gaps 0 of 900; dist and app bundle 0 px different from the source at t=0/60/120
- still open: the arm now reads only by its dark seam line, so on a small screen it can merge into the poncho

## v1.5 · 2026-12-23 · 사용자 "이 bgm을 라이딩에 깔아줘." (곡 Tall Grass Morning, mp4로 받음)
- the song: 181.51 s, sound from 0.14 s, its own fade-out ends at 179.5 s, peak after 180 s −86 dBFS. The usual loop (5 s tail crossfade, build_loop) gives 174.456 s → would need a 3.2 % rubberband stretch (tried: 14 s to render, but the stretched copy is not periodic, so it would also need a crossfade). Chose the song as it is: 0–180 s = one picture loop, no stretch (`fit_music` in scenes/riding.py, a 3-line hook in make_bgm.py)
- v1.5.1 scene sound (scenes/riding.py): wind 250 Hz band following gustAt (port checked against node: SEAMS and gust values equal), rare high 'air' on strong gusts, road 120 Hz, engine ~23 firings/s under 300 Hz, seam bumps (low noise thud + tiny broadband click) at the bike.js kick times, front then rear 0.42 s later, 72 a loop; nothing pitched and short, no fast-modulated mid-band noise (bonfire lesson), so no poncho flutter
- v1.5.2 mix: music −20.0 LUFS, scene −37.0 LUFS (3 s max −34.0, 0.4 s max −33.0, settle cut ≤ 1.7 dB), total −19.9 LUFS, TP −6.8 dBTP; bumps found in the rendered bump part within ±5 ms of the formula
- v1.5.3 page: ♪ button / M / ?bgm=0 / autoplay → ♪대기 → first input; the integer tick follows bgm.currentTime at 1× (jump > 15 ticks, else 1 tick a frame when ≥ 2 off); bgmSeek on scrub, arrows, back to 1×; console row `sound`; build-single re-points <audio> for dist/, make-app takes the mp3 name and keeps the thumbnail link
- checks: dist `?ui=0&fit=1920x1080&bgm=0` t=0/60/120 0 px different from v1.4; mp3 decodes to exactly 7,938,000 samples (m4a +48 AAC padding); wrap step 0.003
- still open: not heard by a person; most of the scene sound is under 300 Hz (phone speakers); the song now ends and restarts every 3 min (0.6 s gap) instead of a seamless loop

## v1.6 · 2026-12-23 · 사용자 "가방을 삭제해줘. 가방만 고정되어 있어서 어색해"
- cause: the v1.1 pack is its own plane that only bobs 0–2 px with the torso, and `packSoft` damped the cloth around it by up to 65 %, so the back edge travelled 1–3 px a loop while the hem flaps several px
- v1.6.1 removed: pack plane, PACKC/packTone/pkN, Z_PACK, packSoft/packAt damping in `sway`, `stat.pack`, `swatch.pack`, console row `pack`
- v1.6.2 back line: the poncho part (raw[2]) is cleared left of `backX(y)` for y 99–117 (collar end 168.5 → waist 154.5, 2 px bow; the first try with a 1 px bow read as a straight tent line). Old pack area keeps tone 1 (no strap lines). 0–4 px cleared a row
- checks: 1920x1080 t=0/12/47/90/120 differ from v1.5 only in x 143–176 × y 95–131 (230–285 px) + road shadow 1–6 px; t=180 = t=0; poncho 2,700 poses 1 piece / 0 holes / 0 lone px, seam change 93 (median 100); gaps 0 over 1,200 frames; back edge travel rows 104–116: 3–5 px (was 1–3); dist and app = source (t=0/47); history v1.5 file = v1.5 (t=0)
- still open: the back is a plain 12x18-dot cloth plane (no folds — a fold line there would read as a strap); the back line is my guess, the reference has no back without the pack
