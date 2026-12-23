# Decisions — A04 라이딩 (pixelcore판)

- **Deliverable:** loop — a seamless 180 s loop of a rider on a green step-through motorbike on a river road at sunset, recorded at
  1920×1080 (`07_출력물/렌더`), stills in `07_출력물/캡처/pixelcore`, a single-file page in `dist/index.html`.
- **Budget:** 90 min, recording included. First working version by min 31–41.
- **Frame:** 384×216 at ×5 = 1920×1080: the same grid as the current edition, so the two can be compared px for px. The smallest
  thing that must read: a basket wire and a wheel spoke (1 px). Camera locked on the bike; the world passes.
- **Input:** the user's painting (`02_레퍼런스/…원본.png`: layout, key, colour mood), the user's own pixel art of it
  (`…제미나이.png`: the bike's and the rider's silhouette and colours), the current edition (timing, speeds, the order of the
  world) and the user's complaints about it (the poncho: no px may come off, no part may stand still). Dropped: the
  generated-image mark in the corner, any badge or brand on the bike.
- **Planes:** sky + sun (unlit bands; the lightest light is the sun) · clouds (.015) · far range (.025) · mountains (.045) · far
  bank + bridge (.09, the bridge returns every 90 s) · river (a speed per row) · reeds behind the road (.66) · road (1, a speed
  per row) · bike + rider (play: the darkest dark is the poncho and the tyres) · near reeds (1.5). Haze is in the albedo
  (tones as seen), depth fog off.
- **Shapes:** ridges: the current edition's peak table · bank: 4 land masses per 1750 px, 1 bridge · bike and rider: the measured
  table (`art.js`, 104×86 dots, 4 parts), ×1.5 by Scale3x and a 2×2 vote · redrawn at this grid because the art had lost
  them in its background: mirrors, basket and flask, fork, silencer, wheels · poncho: the OUTLINE of its px as a polygon
  (moved and filled again each pose: one piece by construction) · reeds: recipes, no two alike (behind the road: 9,000 blades, 2,300 stalks per
  12,830 px, so the pattern comes back every 90 s; in front (v1.1): a bush of 27 stalks at each corner at t=0, clumps of 5–9
  stalks every 230–560 px, low tufts along the bottom edge; one 58,320 px tile = the whole loop, nothing repeats).
- **Forms:** every material group of the bike is inflated (normals from a blurred mask) · helmet: a ball, its visor flat · tyre: a
  torus · silencer: a cylinder · trees: domes · mountains: spurs (normals from the slope along a slanted line) · poncho: edge
  roundness + folds that run shoulder → hem + a billow that travels with the cloth's own wave · road flat, facing up a little.
- **Materials:** albedo only; the art's painted light is pressed toward each material's mean (green .62–.53, denim .6, tan .75) ·
  chrome and visor gloss .5 · sun and the strongest glints emissive 18–46.
- **Light:** key = the sun itself, low at the left: dir (.94, .34), linear (1, .66, .36) × 1.22, face .40, wrap .95. Fill cool (.50,
  .545, .66). A face turned to the camera gets ≈ 1, so albedo = the reference's colour; left faces go apricot, right faces
  slate. Rim: a lit plane 1 px wide on the left edge of masses ≥ 7 px (poncho, helmet, seat, fender). Bike shadow: the
  silhouette laid on the road, right and toward the viewer; its px get no key (occ as key shade), so the engine darkens
  and cools them. Contact shade under the hem (ao). Glints: wave facets under the sun, wider toward the viewer. GI off
  (open air, no lamp).
- **Motion:** loop 180 s = 10,800 ticks; every mover is a pure function of the tick. Layers move by whole px, rounded (never
  floored). Wheels 306 turns (no slip). Engine shake 288 cycles + 36 road joints, each wheel kicks and settles; rider .09 s
  late, helmet later still. Poncho: 3 travelling waves (378, 648, 1314 cycles) + gusts (15 a loop), 15 poses a second (2700),
  collar pinned, freedom ≥ .3 everywhere below it. Backpack (v1.1–v1.5, removed in v1.6; 201 px cut out of the poncho part): its own plane in
  front of the cloth, follows the torso half a beat late, blended .6 → 0 px 47 %, 1 px 51 %, 2 px 1 % of the time, pushed back 1 px
  in strong gusts (9 %); the cloth under it moves 35 % as much. Reeds: one wind wave across the frame (63) + flutter (306, 414), the
  same gust as the poncho.
- **Palette:** 236 colours chosen from the lit frames themselves (`tools/make-palette.mjs`: 6 frames without the snap → k-means),
  so every colour the light makes is in it. Accent: the tail light and the indicator.
- **Sound:** none (not asked for; the current edition's is separate).
- **Anchor:** ../../02_레퍼런스/레퍼런스_라이딩_픽셀아트_제미나이.png
- **Regions to check:** poncho (cloth: folds lit from the left) · body (green enamel, lit left, slate right) · water (calm, the bank
  mirrored, a glitter path) · road (asphalt, a cool shadow) · reeds (dry gold, lit left edges) · sky (bands, clouds).
- **v1.1 checks:** near plane 10.0 % at t=0 (4.8 % on average, kept low so it never covers the wheels or the rider: 0 px on the
  rider), poncho 2,700 poses: 1 piece, 0 holes, 0 lone px, 0 gaps over the seat; t=180 = t=0 byte for byte.
- **v1.2 (2026-12-20):** the bottom play bar and the console overlay of the hand-coded editions (A01–A04 v1.4), in `ui.js`
  (play/pause, clock, scrub, speeds ¼–16×, keys Space ←/→ F; console rows show the scene state:
  τ, tick, road, wheel, body/rider bob, pack lag, seam bumps, poncho pose, gust, sway, layer offsets, swatches).
  `?ui=0` hides both; the frame itself is unchanged (0 px different from v1.1 at t=0 and t=60).
- **v1.3 (2026-12-22, "fill the screen, no black margins"):** the page layout of A05 v1.1 (stage height = 9/16 of the width,
  min 96 px; the console takes the rest, min 132/200 px; landscape phones hide it). The frame is no longer fixed: scale
  s = round(stage device height / 216), frame = stage / s (ceil), and the world is drawn over the union of the 384x216 core
  and that frame (`fitFrame` in period.js, `createWorld(frame)`). Sideways: every band already repeats, so it simply runs on.
  Above: the sky goes on into a zenith ramp (7 tones, half steps between; 3/4 of the extra height goes up). Below: a crumbly
  road edge, then a dry grass bank moving at the near-reed speed. Narrow stages crop around the safe box (x 110–272, y 70–200)
  so the rider always stays. A 'riding_sky' palette (236 + 12 sky tones) only when ≥ 7 rows of sky are added. Shown with the
  A05 cover rule (integer when it crops ≤ 10 % more); a resize rebuilds the app in place after 400 ms (tick and pause kept).
  Engine: one line in present.js (a forced scale under 1 is kept). 1920x1080 = 384x216 x5, 0 px different from v1.2.
- **v1.4 (2026-12-23, "the forearm pixels don't match — make them the poncho's"):** inside the arm zone (`armW`: x 181 →
  wrist, y 97 → 126, smooth edges) the poncho uses only its base step and dark lines (step 2 -> 1, step-0 islands < 6 dots
  -> 1) and keeps 0.3 of its edge inflate, so the band faces front like the body instead of turning blue-grey; the limb
  part's khaki sleeve (largest component + dark dots within 2 px) becomes the same cloth (`sleeveAsCloth`). Glove, bar,
  jeans unchanged. Only x 179–201 × y 98–126 differs from v1.3 (~280 px a frame).
- **v1.5 (2026-12-23, "lay this BGM under the riding"):** the user's song 'Tall Grass Morning' is used as it is for 0–180 s
  (its own fade-out ends at 179.5 s, so one song = one picture loop with no stretch; it ends and restarts every 3 min), plus
  a synthesized ride bed (tools/bgm/scenes/riding.py): wind on gustAt, road rumble, a small engine, and a thud at every
  seam crossing at the bike.js kick times. BGM_SAMPLES 7,938,000, BGM_LOOPS 1. At 1× the integer tick follows the audio.
- **v1.6 (2026-12-23, "delete the bag — only the bag stays still, it looks off"):** the backpack is gone. Its pack plane
  (0–2 px half a beat behind the torso) and the 65 % damping of the cloth around it made the back stand still while the
  hem flaps. The part of the poncho left of a new back line is cleared (`backX`: collar end (168.5, 99) → waist (154.5, 117),
  bowed out 2 px in the middle); the rest of the old pack area is plain cloth (base step, no strap pattern) and sways like
  the rest (back edge travel 1–3 → 3–5 px over the loop). Console row `pack` removed. Only x 143–176 × y 95–131 and 1–6 px
  of road shadow differ from v1.5.
- **Out of scope:** the 8-bit mode (a 236-colour palette has no honest 16/8-bit switch).
