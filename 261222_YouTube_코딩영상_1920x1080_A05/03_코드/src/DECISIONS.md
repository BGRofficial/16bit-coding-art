# Decisions — A05 크리스마스 트리 (pixelcore)

- **Deliverable:** loop — a close-up of a Christmas tree: four baubles, pine branches, five strings of small yellow bulbs
  that blink tier by tier, the neighbouring tiers in turn. Picture loop 57.871 s = one third of the sound loop (173.614 s),
  so the page with sound comes back to the start every 173.6 s. Files: `index.html` (work copy), `dist/index.html`
  (one file), `dist/index_앱용.html` (one script, for the app page), stills in `07_출력물/캡처`.
- **Budget:** 90 min (loop). Clock started 05:37 UTC.
- **Frame:** 640×360 at ×3 = 1920×1080. The user asked for "32bit": read as the look of the 32-bit console era — more dots
  (A01–A04 use 384×216 or 480×270), 256 colours, more tone steps per material — not as colour depth (every pixel
  is already 24/32-bit). The smallest thing that must read: a bulb (an ellipse of 2.4×3.4 dots + a 2-dot socket) and a
  single pine needle (1 dot wide). Camera locked. Presentation (v1.1): no letterbox — the stage is width × 9/16 and the frame COVERS it (main.js fitCover,
  an integer scale when it crops ≤ 10 % more); engine patch in passes/present.js keeps a forced scale under 1.
- **Input:** the user's photo (portrait, 1287×1930): kept OFF the public repo (rights unknown); on the Mac only in
  `02_레퍼런스`. It is the authority for the layout idea (gold ball upper left, copper upper right, champagne matte
  in the middle, orange at the bottom right, bottle-brush pine, warm bokeh on the right) and the colour mood. Portrait →
  landscape: recomposed, nothing traced. Dropped: the photo's exact branch shapes and its depth-of-field blur on the
  near branches.
- **Planes:** back (z .93: dark room gradient, the bright right-middle at .6 (v1.4), 150 far needle bursts in the dark
  parts (v1.2); the 70 bokeh discs of v1.0–v1.3 were removed in v1.4) · mid (z .565: 22 + 68 fill branches, dark = the
  tree's shaded inside) · play (z .44–.52: 10 + 16 fill branches, 2 snowflakes (z .44), 5 wires, 109 bulbs) · orn (v1.4,
  same depth class as play, drawn after it: the 4 baubles FRONTMOST (z .40–.43) with 13 glints, their 3 host branches and
  the snowflake on the gold ball's branch — the parts that move when a bauble is pulled). v1.5: 4 pinecones + 5 candy
  canes at the snowflakes' depth (z .436–.44), in play, or in orn when their branch carries a bauble (4 of the 9). Branch cover (needle/twig dots
  of all branch layers ÷ frame, baubles/wires/bulbs not counted) 87.1 % (v1.1 30 %, v1.2 51 %): `FILL` adds a branch
  through the emptiest 20-dot cell until the target is met. Ball shadow: ao up to 170 on needles in a disc offset
  (+5, +7) from each ball, applied live from the ball's current place (v1.4; base ao kept in `aoBase`). Darkest dark:
  the wire and the needles at the back of a branch; lightest light: the bulb cores.
- **Shapes:** branches = polylines walked every 1.2 dots, 4 needles a step around the axis (bottle brush, radius 24k,
  needles 15–28k), a tip burst of 58 needles, side shoots every 80 dots (mid: 120) ending in a round burst of 46 needles
  (v1.2 "fuller leaves": cover 45 % → 63 %); front needles that would sit on a bulb go behind it (KEEP mask); baubles = discs r 50–64 with a ridged cap, a wire loop and a hook up to a branch; wires =
  parabolas between anchors 96–136 dots apart, 5 tiers 74 dots apart. v1.5: pinecone = egg body widest 30 % down,
  scale rows 5k tall offset by half a scale, each scale a rounded lip (light) over a dark gap, half frosted; candy cane =
  a J centreline (crook radius 6.5–8, shaft 40–52) swept with half-width 3, stripes red 3 / white 4 every 7 dots along
  the path skewed by the cross coordinate.
- **Forms:** needles take the normal of the brush cylinder (top lit, bottom in shade), ao on the needles behind the twig;
  baubles = spheres (normals ×.98, z bulges .02); cap ridges ±.25.
- **Materials:** glossy (gold, copper): albedo in 4 bands light upper left → dark lower right, dark rim, a small window
  reflection (emissive 46), gloss .08 (a big engine highlight read as a sticker). Matte (champagne, orange): one colour,
  gloss 0. Bulbs unlit-like: emissive 230 core / 150 body, off colour #6A5A2C.
- **Light:** key from the upper left (azimuth 140°, elevation 40°), warm (1, .8, .55) × .9, no cast shadows; fill
  (.15, .15, .12). 15 point lights (3 per tier at x ≈ .17/.5/.83 of the frame, placed off the baubles), colour #FFCF6A,
  intensity .55 × that tier's level, radius 64: the balls and needles brighten with their tier. GI off (too slow in
  software GL, and the bulbs do the job). Bloom threshold .85, intensity 2.2, radius 11.
- **Interaction (v1.4):** press a bauble and drag down → it and its host branch follow (D = 34·tanh(raw/34) down, 8·tanh
  up); release → a spring per bauble, D″ = −ω²D − 2ζωD′, 1.8 Hz, ζ .16, real time (not the scene clock), 4 ms
  semi-implicit steps. Host branch column x moves D·bend(x): 0 at the off-screen base (pin), u^1.5 to the hook, then
  1 + .35(u − 1) ≤ 1.35. The moving parts are dot lists (painted once into buffers with a 64/48-dot margin above/below);
  a frame whose rounded places changed clears and restamps only the touched rectangle of 'orn' and rewrites the shadow
  ao in 'mid'/'play' there (updateLayerRect). Back at rest the layers are byte-identical to the bake. A point light a
  moving bauble covers is faded out (a light inside a solid draws a star). Copper's branch is off-screen: its hook is
  drawn up into the margin so the end never shows.
- **Placement (v1.5, "random"):** seeded (`DECO.seed` 99, `?deco=<n>` / `?deco=random` to re-roll). A hook point on one of
  the 13 hand-placed front branches; reject if the box leaves the frame, touches a bulb (+1), a bauble, a bauble's hook
  wire, a snowflake or another new ornament (< 72 dots); keep 12 valid candidates and take the one farthest from every
  placed ornament and from the frame edge (best-candidate sampling, so they spread instead of clustering — the user
  disliked the bokeh bunched on one side). Seed 99 = the most even of seeds 1–400 by column balance and crowding.
  An ornament on a bauble's branch moves rigidly with that branch at its hook (D·bend(hook x)).
- **Motion:** in the loop only light moves. τ = sec / T. A tiers (1, 3, 5) = chanA(τ): on for the first half of fract(29τ), off for the
  second, .15 s fades; B tiers (2, 4) = 1 − A. 29 blinks a loop (2.00 s each), an integer, so τ = 1 meets τ = 0. Glints on
  the glossy balls follow the tier of the bulb they mirror (stamped with the bauble, v1.4). Emissive
  bytes rewritten in 6 steps (createEmitterSwitch), only when the frame changes.
- **Palette:** 256 colours chosen from six lit frames without the snap (`tools/make-palette.mjs`, mean error 0.91 Oklab×100, v1.5;
  re-made so the candy-cane red exists — the v1.4 palette had no red and snapped it to orange).
- **Sound:** `06_사운드/크리스마스트리_BGM_겨울방믹스_December_Hearth.m4a` = the user's song looped (173.614 s, seam at the
  song's 6.86 s) at −20 LUFS + room tone, winter wind and far hearth crackles at −37 LUFS (`tools/bgm/scenes/xmas.py`).
  The page's picture clock follows the audio clock at 1×.
- **Anchor:** none (the photo is on the Mac only, see Input)
- **Regions to check:** the gold ball (4 bands, window, glints that change with the tiers) · a bulb (ellipse + socket, glows,
  goes dark-olive when off) · a branch (reads as a pine brush, not hair) · the right half (v1.4: branches like the rest, no bokeh) · a pulled bauble (the branch bends, nothing tears, the
  shadow follows) · a pinecone (reads as overlapping scales, not stripes) · a candy cane (red stays red after the snap).
- **Out of scope:** falling snow, a camera move, the photo's exact branches.
- **Card edition (v-1.5, `card.html` → `card.js` → `card_intro.js` + `main.js`):** a second entry, not a fork of the code.
  `<body class="card">` makes main.js pause the loop before createUI (so the audio does not try to autoplay) and skip
  app.start(); ui.js `mode: 'card'` drops the bar and console and shows the sound state as classes on a pixel note icon.
  The intro is a plain 2D canvas (no engine): one dot = k device pixels, k = round(min(H/216, W/131)), redrawn at ≤ 30 fps.
  Paper = value-noise height + short fibres, lit from the upper right (normal · L), a soft spot and a vignette, revealed
  by a delay field from the upper right; 17 warm tones dithered with a 4×4 Bayer matrix. Gold text = hand-drawn 12-row
  serif caps; the tree = the user's icon reduced to 90 rows (cells ≥ 50 % opaque; thin garland gaps kept when the
  neighbourhood is mostly tree). Text then icon fade in over 0.5 s each (alpha over the paper, not dither, as asked);
  a click on the tree box starts the audio inside the gesture (never blocked), unpauses and starts the app, fades text
  then icon out (0.5 s each), then the canvas opacity (0.5 s), then removes the canvas. Card version `CARD_VERSION`
  bumps only when these three files change.
- **Card v-1.6:** order icon → (tap) → text: alphas b = icon in (3.0 s) and out on tap (enter 0–0.5), a = text in at
  enter 0.5, out at 2.6, canvas opacity out at 3.1–3.6. Icon re-sampled to 64 rows (star rows 0–8 touch the tip, so the
  star is the first 9 rows by index, not by a blank row). A back arrow (and Esc) hides the dock, pauses the clock and
  the audio (ui.setPlaying(false)), shows the canvas over the running picture with opacity 0 → 1 (paper drawn fully lit,
  `full`), then stops the engine loop (app.stop) once covered; the next tap resumes from the paused second.
- **Card v-1.7 (portrait):** period.js decides the layout once at load: card page + stage taller than wide → PORT, W 360,
  H = 360·(stage h / w) clamped to 520–820 (`?layout=`, `?h=` override). tree.js keeps the landscape tables untouched
  (`*_LAND`, bake verified byte-identical: 17 hashes) and adds hand-placed `*_PORT` tables designed at 360×760; y scales
  by H/760 (sizes do not), ball hooks are re-measured so the hook still reaches its branch. Tiers 6–8 (~80 dots apart),
  2 point lights per tier (≤ 16). Deco seed 184 chosen over 400 seeds for heights 600–800 (all placed at full gap, best
  same-kind spacing); the dock corner is kept free; the gap shrinks with H and retries at 85 % if nothing fits.
  Re-baking at runtime would mean rebuilding the engine app, so card.js reloads when the stage orientation flips
  (sessionStorage flag skips the intro if the base screen was showing).
- **Card v-1.8 (night sky):** the paper is gone. The intro background is one pre-rendered buffer (sky: 12 navy tones,
  top dark → horizon lighter, Bayer-dithered, with a faint value-noise drift; a low snow bank along the bottom), copied
  each frame once revealed and dimmed per pixel with a little Bayer jitter while it fades up from black (0.5–2.6 s; the
  snow bank lags as rev²). Stars (N/300, sparser near the ground) pop in one by one (0.8–2.8 s) and twinkle; the
  brightest flash a 1-dot cross. Snow is stateless: three layers of flakes whose position is a function of t only
  (fall speed, sway, a little wind for the near layer), so `?introt=` still freezes an exact frame. Far and mid flakes
  are drawn behind the text and tree and vanish into the snow bank; near flakes (2×2) are drawn last, in front.
  The text is the OFL script font Norican rasterised offline by `tools/card_script_text.py` ("Christmas" 8× size,
  "Merry" at 0.64× set up-right and overlapping by 22 %, cells with > 42 % coverage kept), two sizes: L (190 wide,
  used when the intro is ≥ 200×120 dots) and S (111 wide, phones). Each cell stores which word it belongs to so the
  gold gradient runs per line; glitter = edge light, a per-cell grain, ~7 % cells that blink to the brightest gold,
  a 2-dot warm halo. A flourish under the word was tried and dropped (at this size it read as an underline).
  The tree icon is re-sampled to 48 rows from the user's mask: ornament holes filled, the garland kept as a 1-dot ridge
  where its coverage peaks vertically, the star (7 rows) drawn by hand; it is stored as readable rows ('#', '=', '*').
  The garland is now painted (it used to be paper showing through), top-edge cells of each tier get snow, unlit bulbs are
  pale ivory like the icon's holes, and a warm radial glow sits behind the tree so the dark green reads on the navy sky.
  `TL.paper`/`TL.paperOut` became `TL.sky`/`TL.skyOut`; timing and the tap/back logic are unchanged.
- **Card v-1.9 (text first, dive into the tree):** order is sky → script text (now on t, before the tap) → tree icon,
  which waits for the tap. On tap the camera dives into the icon: the icon is redrawn every frame as a cell grid
  (34×52 incl. 4 rows for the star rays) sampled nearest-neighbour at zoom z around a focus cell, so z = 1 is exactly
  the old icon (verified: only passing flakes differ). The focus (16.5, 26.5) is the green point with the widest
  green-only disc (r = 2.4 cells, garland and bulbs excluded); z grows exponentially to ZMAX = half-diagonal / r × 1.12
  (≈103 on 384×216, ≈72 on 131×280) so the final frame is all green on any aspect, and the focus slides to the screen
  centre. Bulbs, glow and near flakes are transformed with the same camera (flakes pushed outward by z^0.55 and faded).
  Close-up texture: green cells get ±1 level from three octaves of diagonal 3×1 "needle" cells (D = 3, 12, 48 per icon
  cell, fading in from z = 2, 8, 32), lean flipped per coarser block; the last 45 % darkens one level by Bayer.
  The fully-inside frame is static, so it is rendered once and then rescaled (nearest, continuing the zoom with a
  decaying rate) while an iris opens from the centre: per-pixel alpha 0 inside radius R1 minus a wrapped angular
  value noise (two octaves, damped while the hole is small to avoid a star shape), a 0.035 dark rim. The intro canvas
  is therefore no longer faded with CSS opacity on the way out; the base screen shows through transparent pixels
  (it was started on the tap, so it is already moving). Reduced motion: no zoom, Bayer dissolve. Timing after the tap
  3.6 s → 2.0 s. Cost (node, 384×216): avg 3.5 ms, worst 7 ms per frame.
- **Card v-1.10 (tree colour):** the icon's 6 greens now match the base screen's needles. Taken from what is on
  screen, not from `tree.js` NEEDLE (the base is lit and quantised to the 256-colour palette, which shifts it to olive):
  green-hue pixels of the landscape and portrait base captures sorted by luma, medians at the 5/35/68/85/95 % points,
  each snapped to the nearest `palette.js` colour, plus the palette's next lighter green for highlights. Level 2 (the
  body) is the 68 % point, i.e. ordinary front-branch needles. The dive's inside frame uses the same table, so the
  needles around the opening hole now continue into the base screen's colour.
- **Card v-1.11 (same leaves grow):** the intro no longer invents needle detail. `card.js` reads the base frame the engine
  renders once at load (`renderer.capture()`, the loop stays paused) and hands it to `createPainter().setBase` with the
  exact cover scale/offset of `main.js` fitCover + `present.js` (checked in the browser: end frame vs base, best shift 0).
  The dive target is the largest screen-aspect rectangle inside the icon's foliage body (`findWindow`, above the trunk
  rows), zoom ×zE = screen width / window width (≈19 landscape, ≈11 phone portrait); at zE the intro equals the base and
  then fades out by alpha over 0.5 s. Icon cells and 2^ℓ sub-blocks are pre-averaged from the base (leaf-only weighting
  for the icon and outside the window, where the base is mirrored, so no half ornaments); the dive picks the level whose
  blocks are 2–3 dots (Bayer-dithered between levels), last level samples the base per dot = SNES-style mosaic resolve.
  All averages are snapped to the 256-colour palette. Fallback when no frame: a GREEN-noise stand-in, same flow.
- **Card v-1.12 (Santa guide + ornament fireworks):** card-only additions hang on two small hooks so the base page
  (index.html, v1.5) draws exactly as before: `main.js` exports `extras` (render(r, now) inside scene.render, drawUi(ui)
  after the snap; empty in the base page) and `orn.js` gains `swing.onFlick(cb)` (called on every release with the pull D).
  Santa (`card_santa.js`) is hand-placed pixel art (27 px: side walk 4 frames stepping every 5 px, front wave 2 frames),
  drawn with `r.batch` rect runs at Z.ACTOR, flat shade, emis 36 so the fur stays white over the dark needles; a
  createBiped attempt at 28 px did not read as Santa (beard and hat merged), so it was dropped. He is placed from the
  VISIBLE frame rect (renderer.layout), not the frame, so a cropped phone-landscape view still shows his feet. The speech
  bubble is drawn in `drawUi` (exact colours, after the palette snap) with 11 Galmuri11 glyphs (OFL 1.1) stored as 12×11
  bitmaps; one line when ≥ 400 px are visible, two lines otherwise. Fireworks (`card_burst.js`): on release with D ≥ 6,
  emit when the ball springs back through rest (or after 200 ms) up to 36 mini ornaments + 28 emissive sparks at z .434
  (behind balls .43, in front of hung decorations .44 and needles), radial with an upward bias, closed-form drag + gravity
  motion (pure function of time since the burst, so captures freeze any instant), blink-out in the last 0.4 s, at most 4
  live bursts. A point-light flash was tried and removed: the 2D light has no depth, so it lit the ball's face.
  `dist/index.html` is not rebuilt: a rebuild from these sources renders pixel-identical to the v1.5 file (checked at
  ?ui=0&t=40), so the base page file stays as it was.
- **Card v-1.13 (intro Santa + hop before the bubble):** the same Santa now also appears on the intro once the tree icon
  is in (TL.guide 5.7 s) and says "트리를 눌러 들어가세요." (6 more Galmuri11 glyphs + '.', advance 4 from the BDF). The
  engine is paused during the intro and `renderer.layout` is then stale (measured: scale 3 on a 1280×703 CSS canvas), so
  card.js computes the frame rect itself in device px (same cover + integer-snap rule as main.js fitCover) and draws on a
  W×H 2D canvas `#guide` CSS-placed on that rect (`createSanta({ frame, ground, shadow })` + `paintAt(s, B, ui)` with a
  2D brush that has the same rect/bitmap signature as r.batch/ui). Result: identical size and place to the base-screen
  Santa, finer than the intro's own dots (k 5 vs 3 px at 1080p) — drawing him in intro dots would make him and the text
  1.7× (2.7× on iPhone portrait), and the one-line bubble would not fit 131 dots. Feet follow the intro snow surface
  (`painter.ground(x)`), with a 2-row 30 % navy shadow that stays down when he hops. Tapping fades #guide over 0.3 s;
  pointer-events none so taps reach the intro canvas. Both Santas now hop twice in 1 s (8 px parabola, raised hand in the
  air) with the bubble riding along, then wave for 2 s; reduce-motion shows the bubble 3 s with no walk or hop.
- **Card v-1.14 (centre ball → Santa "hi" → camera follows him down to a below scene):** flicking the champagne ball
  (same 6-dot pull as the fireworks) starts `card_hi.js`. The below scene is a second H-tall strip glued under the base
  frame in world space (`card_below.js` → three PixelBuf layers at (0, H) with the same z bands as the tree, so the
  engine lights and palettes it like the rest); the scene `camera.y` is now a getter over `extras[].camY()` and eases
  0 → H while he jumps, H → 0 over 1 s when the viewer taps (or ↑/Enter/Space). To make the seam continuous, tree.js
  records the fill branches it adds (`FILLED`) and `paintTreeBelow` repaints every branch/ball whose shape reaches past
  row H with OY = −H, plus `paintBack(pb, H)` for the backdrop; top-frame pixels with/without the new layers differ by 0.
  "Looking down" is drawn, not a camera tilt: radial hem branches spreading towards the viewer, a skirt ellipse and
  floor planks converging to a vanishing point above the frame. Rising "between the needles" first used depth (z .49 /
  .468) and front needles hid half the sprite, so he is now an ACTOR-depth sprite clipped at a jagged line with a hand
  drawn needle fringe over it. Bottom-scene bulb lights are added only while that band is on screen and the base
  LIGHTS are culled by camera y, keeping the pan under the 16-light budget (max 15 measured). The base bake hash is
  unchanged, and `dist/index.html` is not rebuilt again (a rebuild renders within run-to-run variance of the v1.5 file).
- **Card v-1.15 (Santa rises above the centre ball; below scene redrawn from the user's photo):** the rise point `OUT`
  is now computed from `BALLS[2]` (the cap top minus the hook length, i.e. the needles where the hook wire meets the
  branch), and `createHi` takes the swing state so `rise/pop/hop/crouch` add `round(D[2])` while the ball is still
  bobbing; the clip line and needle fringe follow that same y. `card_below.js` was rewritten to the photo's top-down
  layout on a 512-unit grid scaled by `K = (portrait ? W : H) / 512`: a domed hem (`edgeAt(θ)` boundary) with two bulb
  rings, small red/gold/silver balls and pinecones scattered with a minimum spacing (seeded), two satin bows, and two
  gold bead garlands sagging between anchors on the rings; a herringbone floor (two plank sets on a sheared lattice,
  every cell covered exactly once, checked for n = 3 and 4) darkened by tree shadow and vignette; a cream gift box as
  a top rhombus plus two side faces with a ribbon cross that continues down the faces, a 13-dot gold snowflake grid
  and a big bow. Bows needed a near-zero gloss and inward-facing "hole" normals; specular on flat normals had turned
  the loops grey. One oak tone came out pink after palette quantization, so the plank colours carry less red. The
  skirt from v-1.14 is gone (not in the photo); only a dark base peeks out. Light budget during the pan peaks at 15 (landscape) and 16 (portrait, at the limit, no warning).
- **Card v-1.16 (layered fronds; base-screen ornaments only):** the hem branches of v-1.15 read flat on the phone, so
  `card_below.js` now draws top-down fir fronds (`fronds()`/`frond()`: a stem, alternating branchlets with needles on
  both sides, a tip tuft) in four tiers by reach (z .506/.518/.530/.542, at least one z byte apart, ridge .004 nearer)
  plus a sparse deep tier and a dark `paintCarpet` fill in `bmid` so no black holes show between needles. All dots are
  collected first with the topmost tier per pixel; a lower-tier dot gets extra AO for each higher tier found up-light
  of it (offsets up to 11 px), which gives each tier a soft shadow on the next. Needle tone runs ridge-bright,
  edge/base-dark per frond. Rows near the seam get extra AO (fading over 48 K) so the top-down tree starts in the upper
  canopy's shade instead of a hard bright edge. The seam branches from `paintTreeBelow` are clipped/faded at
  `trunkY + 30 K` (tree.js `SEAM`, `dot()` dithers them out) — their long hanging needles otherwise run down the fronds.
  Ornaments are only the base screen's kinds, painted with tree.js's own `paintCone`/`paintCane`/`paintFlake` and
  `BALL_C` colours (gold/copper glossy, champagne/orange matte); red/silver balls, bows and bead garlands are gone;
  the gift box stays (a v-1.14 request, not a tree ornament). Base bake unchanged (`SEAM.clip` defaults to Infinity).
  ENGINE FIX (`engine/gfx/passes/sun.js`, `belowMap`): the sun's world-space caster map is the base `play` layer
  (W × H); with the camera at y = H every map tap was clamped to that layer's last row, so its needle depths shaded
  the below scene in vertical streaks (they vanished with the sun pass off; the layered tiers being deeper than the
  hem made them obvious). Taps below the map's last row now count as no caster (depth, cast and the frame-dilate
  mask). Other edges keep the clamp. The base `index.html` and the card's top frame are pixel-identical to v-1.15
  (diffed in the browser); `dist/index.html` is still not rebuilt. Bake ≈ 0.4–0.5 s in node (v-1.15 0.33 s).
- **Card v-1.17 (five needle tiers at 90/70/40/20/0°; no ornaments; finer ribbon):** the user circled the top of the
  below scene (sideways fronds under the seam) and asked to cut it, stack five tiers of needles from the top with
  alternating brightness, "crossed", reading as 90°, 70°, 40°, 20°, 0° from the top tier down, refine the ribbon, and
  delete every ornament so only needles and floor remain. Interpretation (mine): the angle is the literal on-screen
  angle of each tier's branches (90° = hanging straight down, 0° = spread sideways), left-going and right-going
  families cross at the centre; tiers are stacked seam → hem (`TIERS_B`, `tierLayout()`: per-tier length from its
  share `v` of the dome height and the angle; the top tier's roots start above the frame with a jagged line).
  Branches near the centre are steepened toward 90° and shortened so the two families do not leave a dark wedge.
  Brightness alternates per tier (`lum` +.12/−.10/+.09/−.10/+.06 of the ramp, minus .02 per tier; the fractional
  step is dithered per needle), positions are offset half a step per tier, and the existing up-light AO pass gives
  each tier a soft shadow on the next (reach raised to 16 px). The needle SHAPE was first a top-down feather (as
  v-1.16); a follow-up ("the needle shape of version 1.5 was better") switched `frond()` to a port of tree.js
  `paintBranch` — the base screen's v1.5 bottlebrush: 4 needles per 1.2-dot step around the stem, star tip tuft,
  round side tufts, same ramps/lengths/bend/normals/AO — with only depth (tier z, front/back needles ±.004, one byte)
  and tier brightness added; frost tips dropped (read as specks); deep tier uses the base `mid` variant. "1.5" read as
  the base screen; card v-1.15's below scene used the same `paintBranch`, so either reading gives this shape.
  Removed: balls, cones, canes, flakes, the bulb wire and bulbs (`bulbs: []`, `card_hi.js` skips the emitter switch
  when empty) and the felt stand; the gift box stays (the ribbon was to be refined). The landscape base-scene orange
  ball that crosses the seam is now drawn behind the 90° tier: `paintTreeBelow(..., balls)` accepts a number that
  `dot()` adds to z (`ZSH`), 0 for the base bake (base frame pixel-identical, diffed). Floor lights: two dim pools at
  the hem ends plus one by the landing spot (`i`/`r` per light); the centre light made a halo on the box top.
  Ribbon: twisted tails with the underside showing and a V cut, loops pinched at the knot with a shine stripe,
  creases and a small hole, a rounded-square knot, band edges with a dark satin side, a rim fold where a band turns
  over a box edge, a thickness shadow beside each band and an AO drop shadow of the bow on the paper.
  Bake ≈ 0.45–0.6 s in node (≈ 0.9 M dots), up from 0.4–0.5 s.
- **Card v-1.18 (needles continue the base screen, then grow irregularly; detailed gift box):** the user asked that the
  very top of the below scene continue the base screen's needles naturally, that the needles below be placed
  irregularly ("most important is naturalness"), and that the gift box look more realistic and detailed "in 32-bit".
  Interpretation (mine, doubt medium): the five tier bands are dissolved rather than kept-but-jittered, because any
  band reads as a stripe. (1) Top: `paintTreeBelow(back, mid, play)` again draws the base branches and balls that
  cross the seam to their ends with the same seeds, unclipped (the v-1.17 `balls`/`ZSH` depth push was reverted,
  `tree.js` is back at 46eaa8c), so during the camera pan the seam is not visible; the landscape orange ball's lower
  half now shows at the top right as a natural continuation. (2) Below: `paintNeedles()` fills the dome the way the
  base `fillBranches` does — 16 px cells, repeatedly add one branch at the emptiest cell until 90 % cover or 420
  branches (`FILLB`), each drawn with the base `paintBranch` via `paintBranchesBelow` (back = MIDN on `mid`, about
  one in five on `play`). Direction mixes base-like random diagonals with radial (from just above the trunk outward)
  by a per-branch coin whose odds rise with depth (`sstep(.08,.7,f)·.85`), so branches gradually splay outward
  toward the hem with no visible band. Length shrinks 22 % toward the hem. (3) `castShade()` adds AO under `play`
  branches toward the lower right (the below scene has no sun shadow map), and `paintCarpet()` fills only the
  remaining gaps in the lower dome with a dark MIDN carpet dithered in by depth. Bake ≈ 0.3–0.4 s in node (59
  branches landscape, 83 portrait). Gift box: more tone steps mixed with a 4×4 Bayer matrix (`tone()`): paper 9
  steps, gold 6, satin 11 (all snapped to the scene palette). Per-face gradients from the upper-left light, paper
  grain that also perturbs normals, bright rims where the paper folds over the top edges, a light line on the left
  face / dark line on the right face of the front vertical edge, an overlap seam on the right face, darker contact
  line at the floor. Gold snowflakes: six arms with side ticks, rotated per flake, brighter upper arms, glossy
  material (.5) and scattered gold specks. Satin: a rolled profile across the band with a sheen stripe on the light
  side, folded dark edges with a thin bright line inside, small wrinkles along the band, a bright fold where the
  band turns over an edge, a thickness shadow on the paper. Bow loops shaded as tubes (light side, sheen along the
  loop, dark hole with gloss 0, creases from the knot); satin gloss lowered to .1 because higher gloss smeared a grey
  reflection over the round loops.
- **Card v-1.19 (bright needles to 30 %, dark needles to 40 % of the screen height):** the user asked that
  on the phone the bright needles "keep their shape" and fill only up to 30 % "of the full screen", the dark ones up to
  40 %. Interpretation (mine, doubt medium): the percentages are how far down the screen the needle tips reach, not
  area — by area v-1.18 portrait was already below both (bright 15 %, dark 22 %), so a cap there would change nothing,
  while the tips reached ~48 % for both. A follow-up asked for the desktop too, so `FILLP` applies to both layouts. The dome
  hem moves up to 0.39 H (box, landing spot and floor lights follow `SPOT.hemY`). In `paintNeedles` each new branch's
  lowest point plus a needle reach (25 K) is tested against `capAt(cap, x)`: the cap at the centre, rising 3.5 % toward
  the sides (3.5 % portrait; 11 % landscape so the wide hem stays a rounded skirt) and up to 3 % with a two-sine wave so the hem is not a ruled line. A front (bright) branch slightly over
  the bright line (< 40 K) is moved up unchanged; further over, it becomes a back (dark) branch; any branch over the
  dark line is moved up by the excess. Front odds are a flat 0.4 (was .18 + .12 × depth) so the bright layer stays about as full as
  before (area ≈ 11–16 %). Measured in node: landscape lowest bright tip 28.1 %, dark 38.3 %; portrait H 600–820
  bright 25.7–29.8 %, dark 37.9–38.6 %.
- **Card v-1.20 (more bright needles toward the two top corners):** the user asked that the bright needles "increase
  toward the upper ends on both sides". Interpretation (mine, doubt low–medium): the top-left and top-right corners of the
  below scene get the densest bright (front) branches, thinning toward the bottom centre. Measured first: v-1.19 bright
  cover in the top 10 % band, left → right in fifths, was portrait 11/39/78/63/17 %, landscape 26/75/75/80/77 % — the
  corners were mostly the dark continuation of the base tree, and the flat 0.4 front odds put bright branches wherever the
  fill went (mostly the centre). Two changes: (1) `frontAt(x, y)` = 0.1 + 0.12 v + 0.7 e^1.2 (½ + ½ v) with e = distance
  from the centre (0…1) and v = height above the bright cap (0…1) — centre-bottom .1, centre-top .22, corner-top .92;
  (2) the corners are already covered by the dark continuation, so the fill seldom goes there and odds alone did not
  brighten them; `paintCorners` adds front branches (9 per side portrait, 14 landscape) sampled with weight
  e'^1.6 · v (e' rescaled from e ≥ .25), pointing outward from the trunk with ±0.55 rad jitter, tips kept under the bright cap
  (moved up by the excess, resampled if > 40 K over). They are painted into a scratch buffer and copied into `bplay` with a z
  test (the continued orange ball stays in front); in the top 30 K rows a per-column hash (0.7 column + 0.3 pixel) thins them
  toward y = 0, so during the camera pan the corner branches do not end in a ruled line against the base screen (a 4×4 Bayer
  fade read as a checker band; no fade read as a straight cut). Separate RNG seeds (7070/7171) so the fill sequence is unchanged.
  Result: top 10 % band portrait 90/81/28/67/95 %, landscape 78/86/69/72/99 %; bright area 12.6–13.2 % → 15.7–16.3 %; caps hold
  (landscape bright 28.1 %, dark 37.8 %; portrait H 600–820 bright 25.7–29.3 %, dark 38.2–39.0 %).
- **Card v-1.21 (bright needles by the user's drawn regions):** the user drew a red and a blue triangle on an iPhone
  screenshot of the below scene and asked, marked as a priority edit: red (top right) "+70 % bright needles, sparsely",
  left "−30 %, slightly, sparse", blue (top centre, apex at the top middle) "+40 %". Interpretation (mine, doubt medium):
  % = relative change of the share of the region covered by bright (front, `bplay`) needles; regions are stored as
  fractions of W and H (measured on the screenshot: the art was 360 × 634 dots), so landscape uses the same relative
  places (the user asked in v-1.19 that desktop follow the phone). Red/blue (`paintAccents`): short front branches
  (50–90 K) are added one by one, each placed at the sparsest of 24 random candidate spots (bright share within 18 K) and
  grown outward from the trunk so a red branch does not reach into blue; a branch is rejected if it pushes the other
  triangle more than 1.5 points past its goal or its own past goal + 1.5. Goal = v-1.20 share × 1.7 / × 1.4, capped at
  90 % (on the user's height the red triangle was 58.8 %, so +70 % would need 100 % — a solid fill, not "sparse").
  Left (`thinLeft`): every front play pixel now records the branch that drew it (`OWN`: fill branches by diffing the
  play rectangle around each branch, corner branches by repainting each alone and matching the final pixel); front
  branches with ≥ 60 % of their visible pixels inside the left box are demoted whole, in hash order, until the box
  holds 70 % of its v-1.20 bright pixels — their visible pixels move to `bmid` with the same-rank MIDN colour. The first
  try moved single pixels in value-noise order and broke the needle strokes into static, so whole branches it is. The
  continued base-tree branches are never demoted (the seam with the base screen stays the same).
  Result on the user's height (634): red 58.8 → 90.6 % (×1.54, capped), blue 21.4 → 31.0 % (×1.45), left 68.7 → 47.6 %
  (×0.69); by rendered luminance ≥ 50: ×1.55 / ×1.46 / ×0.80. Landscape: red 80.6 → 90.5, blue 53.4 → 75.4, left ×0.68.
  Other heights 600–820: blue ×1.41–1.45, left ×0.68–0.70, red reaches the 90 % cap. Bake 0.4 → 0.45–0.55 s.
- **Card v-1.22 (blue triangle to 50 %):** the user, again marked as a priority edit: "raise the blue triangle area's bright-needle
  ratio up to 50 % too". Read the same way as v-1.21 (share of the region covered by bright front needles, the "too" pointing
  at the red one's 90 %); `ACCENT.blue.min = 0.5` → goal = max(0.5, v-1.20 share × 1.4), capped at 0.9, never lowered. Two
  guards so only the blue region changes: the red pass may spill into blue only up to the v-1.21 blue goal (`room`), so its
  branches and RNG sequence are exactly v-1.21's; and `thinLeft` no longer picks a front branch with more than 2 % of its pixels
  inside blue (demoting one took blue pixels with it). Result: portrait 634 (the user's height) 21.4 → 50.9 %, 600 → 50.6 %,
  769 already 54.4 %, landscape already 75.4 % (unchanged); red 90.6 % and left ×0.70 as before. Bake 0.6–0.8 s in node (more
  branches tried in blue). Flows 4/4, budgets clean, base pixel diff 0, card top screen differs only in the version line.
- **Card v-1.23 (Santa behind the branch, holly gift, paper card with a random pen message):** the user asked for Santa to
  rise from *behind* the branch that holds the centre ball (he used to appear below it), a 2 s "상자를 눌러줘" bubble after he
  lands, the gift's ribbon replaced by a holly ornament, and a click on the box that bursts the top open so ornaments and a
  paper card fly out; the card floats in front for a forced 10 s with a random black pen message from a 200-line md file.
  - Santa (`card_hi.js` `hostRim`): the feet line moved from the ball's hook (landscape row 136, the middle of the branch) to
    the host branch's top — per column the first row where ≥ 4 of the next 5 rows belong to that `bend` element, median of
    5 columns (landscape 103, portrait h 767 → 323). While rising/standing/crouching and on the jump until its apex, a Santa
    pixel is skipped when it lies below that line or on one of the branch's own needle pixels up to 8 rows above it, both
    offset by the branch's current bend (`round(D · bend(SWING[2], x))`), so he emerges from behind the branch and his feet
    sink 2 rows into it. The v-1.15 fringe (extra needle tips drawn over him) is gone — the branch itself occludes now. The
    jump path is `OUT.y + ΔY·u² − arc·4u(1−u)` so he first rises ~16 dots; behind until the apex u = 2arc/(ΔY + 4arc).
  - Holly (`card_below.js` `paintHolly`, `hollySprite`): three spiky leaves (lobed outline from |cos(πNu)|, lit/unlit half
    by the leaf's side vs the top-left light, gloss band beside the midrib, curled rim) and three berries (specular dot,
    dark calyx), each layer ≥ 1/255 apart in z so the PixelBuf depth test keeps the order; ao shadow on the paper.
  - Lid (`bakeLid`): at bake time the lid rectangle of `bplay` is stored twice — closed (paper + holly) and open (torn rim
    teeth along the four top edges with a white fibre line, then the box inside: right inner wall lit, left in shade, fold
    line, back corner, corrugation, and the floor = the top rhombus shifted down by 0.92·side). Opening swaps albedo/aux/mat
    of that rectangle in the shared CPU arrays and calls `renderer.updateLayerRect('bplay', …)` — no re-bake.
  - Burst (`card_gift.js`): pieces live on the floor plane (ground x, y) with a height h; screen y = ground y − h. Each
    ornament starts on the lid plane (h = side) and lands at t_f on an ellipse ring around the box, `g` and `vz` solved so
    the apex is `Hp` above the lid and the landing is exactly at t_f; one 0.26 s hop, then rest. Ring targets avoid the box
    hexagon (+7), Santa's feet, the needle hem and the visible frame edges (24 retries, then a side fallback). Paper scraps
    flutter (x sine) and flip (width 1–3); sparks are emissive with drag. Everything is a closed-form function of the time
    since the click, so `?box=<s>` freezes any moment. Light: a warm point light grows inside the box, flashes at the pop,
    then glows softly while open. Screen shake via `renderer.setScreenShake` each frame (the app resets it to the camera's 0
    every frame, so it stops by itself).
  - Card: UI layer (exact colours, not lit), cream paper, red + gold border, gold corners, holly sprig, drop shadow; it
    rises from the box (0.25–0.95 s), flies to the centre and grows (0.95–1.55 s, background dims to 42 %), floats ±3/±2
    dots for 10 s while the message is written one glyph per 1/22 s (the glyph being written is revealed left to right with
    `ui.clip`), then returns into the box; the lid closes with a sparkle at 12.25 s, done at 12.85 s. While busy every
    pointer/key on the below scene is swallowed (forced 10 s). Enter/Space open the box, ↑ goes up.
  - Pen glyphs: Nanum Pen Script (Sandoll/NAVER, SIL Open Font License 1.1) rendered at 24 px, only the 374 characters
    the 200 messages use, 2 bits per cell (paper / soft edge / ink) packed into one base64 string (`card_pen.js`, 20.8 KB
    raw). The font file is not committed (OFL allows embedding derived bitmaps; the licence notice is kept in the generated
    header and here). `tools/card_pen_text.py <ttf> <md>` regenerates `card_pen.js` and `card_msgs.js` (the md's json block
    verbatim, same order). Random pick = a shuffled bag of the 200 (no repeats until all are shown).
- **Card v-1.24 (card padding + signature):** the user asked for more top/bottom room on the card and the line
  "From. 벌그래한 산타로부터" under the message. `CARD_PAD` in `card_gift.js`: top 26 → 40 (gap under the holly), bottom
  12 → 26, 12 extra rows between message and signature, 22 each side. The signature (`SIGN` in `card_msgs.js`, written by
  `tools/card_pen_text.py`, kept exactly as typed — standard spelling would be 벌그레한, left as the user wrote it) is
  right-aligned on its own line and written after the message in the same reveal count; the five glyphs the messages
  lacked (F, r, o, m, 벌) were added to `card_pen.js` (374 → 379 chars). Card height for a two-line message 90 → 156 dots, still
  well inside 360; in landscape the card now covers the landed Santa for the 10 s.
- **Card v-1.25 — final ("크리스마스 카드"):** the user asked that after one minute "on the card" a photo they attached
  shows for 1 s and the page returns to the first screen, that this edit be the final version titled 크리스마스 카드, and
  that it go to GitHub; then that the signature use the standard spelling and a dash: "- 벌그레한 산타로부터".
  - Read "1 minute" as 60 s after the base screen opens (`finish()`), because the intro waits for a tap and a photo popping
    up over the intro and returning to the intro would make no sense. If the gift card is up (forced 10 s), the timer
    re-checks every 250 ms and fires right after it closes. The arrow/Esc cancels it; re-entering starts a fresh 60 s.
  - The photo is a DOM `<img>` over the stage (`#endPhoto`, z 4, above the dock; the credit band stays visible below),
    `object-fit: cover` at 70 % / 35 % so the Santa stays in frame in portrait. Fade in 0.25 s, hold 1 s, then
    `back(true)` restarts the intro already fully covering the base (no 0.5 s cover fade) and the photo fades out 0.45 s.
    Keys are swallowed while it shows; the overlay takes taps. Reduced motion: no fades. If the image did not load the
    page goes straight to the intro. `?endt=<s>` overrides the 60 s for tests.
  - The photo is a real person's face. I asked before putting it in the public repo; the user chose to publish the
    original (`05_에셋/카드_마지막사진_산타.jpg`, JPEG q86 of the 2496×1664 PNG). `tools/make-app.mjs` points the app
    page at `end_photo_v1.jpg` (uploaded next to it) and `dist/card.html` at `../../../05_에셋/`.
  - Signature glyphs regenerated (`-`, 레 added; F r o m dropped): 377 characters.
- **Card v-1.26 (bigger herringbone planks):** the user said the herringbone floor looked too dense and asked to make it
  bigger and adjust the proportion. Read "proportion" as plank size relative to the box/screen, not the plank's
  length:width shape (kept at 4:1): `HB.w` 12 → 21 dots landscape, 11 → 19 portrait (×1.75), so the 154-dot box spans
  about 7 planks instead of 13 — closer to a real parquet under a 30–40 cm box (7–9 cm planks, 4–5 across). Compared
  ×1.5 / ×1.75 / ×2 in both layouts and took the middle (my call: ×1.5 still read as dense; ×2 is nearer the real ratio but the
  floor pattern starts to pull the eye away from the box). Scaling the
  plank alone made the wide planks look flat, so the grain hash and wobble frequency are multiplied by
  `GRAIN = HB.w / old w` to keep the grain line spacing in dots unchanged. Nothing else in the scene changed.
- **v1.6 (base page ornament fireworks):** the user asked, before uploading, for the card's "flick a ball and the
  ornaments burst out like fireworks" motion on the Christmas tree itself. Reused `card_burst.js` unchanged: `main.js`
  creates it only when `body.card` is absent (the card keeps creating its own in `card.js`, so card behaviour and its
  v- number stay as they are), hooks `swing.onFlick`, and pushes it into `extras` (the base page now has one extra).
  Before any flick the frame is pixel-identical to v1.5. Reduced motion: no burst (same as the card). The console gets a
  `burst` row (live bursts · pieces) and `?burstt=<s>&ball=<0-3>` freezes a burst for captures. Santa, speech bubbles and
  the below scene were not requested and were not carried over.
