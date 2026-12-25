# Decisions — A06 도화운(桃花雲) (pixelcore)

- **Deliverable:** loop — the sky just after sunset: pink cumulus glowing from inside drift left → right across a dark
  blue-grey sky, behind near-black street silhouettes (signal gantry, utility poles, wires, trees, one amber signal
  blinking). Picture loop 240 s (no sound yet). Files: `index.html` (work copy), `dist/index.html` (one file, build-single),
  `dist/index_앱용.html` (one script, for the app page), stills in `07_출력물/캡처`.
- **Budget:** 90 min (loop), clock in `.t0` (not in git). Went over: the look rounds (foreground light, cloud bottoms,
  a third cloud) were worth it for a brief that is all about colour and light.
- **Frame:** 480×270 at ×4 = 1920×1080 (even scale, no colour bleed in video). The smallest thing that must read: a wire
  (1 dot) and the lit amber lens (an 11-dot disc). Camera locked. Page: the A05 v1.1 layout (stage = width × 9/16, the
  frame COVERS it, `fitCover`), bottom bar + console, `?ui=0` = picture only, credit band `© server_7095`.
- **Input:** the user's photo (IMG_1407, dusk, portrait-ish phone shot) — kept OFF the public repo (no permission). It is
  the authority for the colour mood (sky #4a5973 → #57596c → #4c4954; cloud shadow #ae6666, edge #d78278, body #f09989,
  hottest #feb98f) and the cast of silhouettes. Recomposed for landscape, nothing traced. Dropped: the photo's exact
  pole positions, its lens flare and noise. The user's words: "색감과 조명을 신경써서 핑크색 구름이 하늘을 흘러가는 형태의 모션".
  Title by the user: 도화운(桃花雲).
- **Planes:** sky (z 1, unlit: gradient + all clouds, baked colours) · play (z .38–.47, lit by the engine: poles z .40,
  wires .405, near tree band .38, left tree .43, low buildings .47). Darkest dark: the tree band at the bottom. Lightest
  light: the lit lens core, then the hottest cloud peach.
- **Shapes:** 3 mid cumulus (tower 184×172, puff 138×104, mound 176×116), 4 low scraps, 5 high wisps; left signal pole +
  gantry across the top, centre concrete pole with 2 crossarms, right pole with the lit signal, left tree crown, bottom
  tree band. Composition (photo): big dark mass left, the pink cloud passing behind the centre pole.
- **Forms:** clouds = 2.5D union of spheres inside an envelope of ellipses (soft-max height field, k 2.0, blended
  normals so it reads as one billowing body, not a pile of balls); poles round (normals across), crossarms round bars,
  tree crowns = disc clusters (each a small dome).
- **Materials:** cloud ramp CLOUD (17, violet-pink shadow → rose → coral → salmon → peach → gold-peach), LOW (8) for the
  scraps inside the Earth's shadow, WISP (5), SKY (14). Foreground FORE (10 near-blacks) and TREE (5 warm darks).
- **Light:** the sun is below the horizon behind-left. Clouds: light computed at BAKE time (not by the engine, the sky
  layer is unlit): `e = amb + sun·glow(x,y)·(face·wrapLambert·(1−.65·shadow) + deep·core·(1−.3·shadow))·(1−.6·cavity)`,
  sun = norm(−.55, .02, .84), self-shadow by marching the height field toward the sun, cavity from a 5-dot box blur,
  thin edges pulled to rose, the bottom fades to dark rose before it dissolves. Honest note: the engine's lights do not
  touch the clouds. Foreground: engine light. Fill (ambient) = dusk sky [.075, .07, .1]; foreground albedo = `lift(c)`
  = the authored near-black ÷ fill × 0.5 (light.js), so faces that get only the fill read near-black and the engine adds
  the rest: a weak warm key from left-front (az 165, el 22, [1, .62, .52] × .42) on left edges, and the amber signal as a
  point light (r 34, ×.9) on its box, arm and pole. Bloom only on the lens (threshold .82, ×2.6, r 12; sky 0).
- **Motion:** sky → whole-dot shift → scene tick → held steps. v1.2 (user: "make 8× the default speed"): far 1 dot / 4 ticks
  (15 dots/s, wrap 600), mid 1 / 2 (30, wrap 900), near 1 / 1 (60, wrap 1440) — 8× of v1.0–v1.1 (2 · 3.75 · 6) rounded to
  integer holds so every band steps evenly at 60 and 30 fps; 14400 / hold is a whole multiple of each wrap → 0 s = 240 s
  exactly (checked at load in period.js). The signal keeps its 1 s blink. The sky layer is repainted only
  in the rows of a band that moved (`updateLayerRect`). Signal → emissive switch (4 steps) + point light → 1 s period
  (on 0.5 s, 0.08 s fades), 240 per loop; t = 0 shows it on. Foreground still (no sway in v1.0).
- **Palette:** 62 colours, all RGB555 (multiples of 8). Accent: the amber lens (one 11-dot disc, ~0.1 % of the frame).
- **Sound:** none yet (the user usually brings a song; add like A05 `tools/bgm`).
- **Anchor:** none
- **Wires (v1.1):** every wire is a pixel-perfect 1-dot line (`wire()` drops the middle dot of each L-shaped step);
  nothing hangs on a wire (the v1.0 spacer knobs read as dots sticking out below). Two wires from the left pole that ran
  1 dot apart (reading as one 2-dot wire) were moved apart.
- **Portrait (v1.3):** when the picture box is taller than wide (×1.05) the scene is a separate 270×(270 × box ratio,
  360–600) picture at the same dot size (9:16 film cut → 270×480), chosen once at load (`?layout=port|land`, `?h=`), reloaded
  on a turn with the clock carried (sessionStorage, 5 s). Foreground groups keep their size and move sideways (fore.js `SX`);
  ground things (tree band, big tree, buildings) drop by DY = H − 270; the middle pole, amber signal and wires drop by
  0.3·DY; the top crossbar and hanging signals stay. Sky: the 162 rows above the bottom keep landscape spacing, the extra
  sky stretches the top 108 rows. Clouds: same sprites spread vertically. Landscape output is bit-identical to v1.2.
- **Regions to check:** tower cloud (peach core left of centre, rose rim, dark-rose dissolving bottom, no hard dither
  line); signal box (amber lens, warm spill on box and arm, off lenses dark); poles (near-black, a faint warm left edge);
  top rows (sky colour to y 0 — v1.0 fixed a NaN that left the top row black); tree band (near-black, scalloped top).
- **Out of scope:** tracing the photo, sound, tree sway, a day/night cycle.
