# Decisions — A07 블랙홀 (pixelcore)

- **Deliverable:** loop — a Schwarzschild black hole with a thin accretion disk, fixed at the centre of the frame (v1.1,
  user: "블랙홀은 가운데 가만히 있고 배경이 움직이는 형태로"), while a procedural Milky Way flows right → left behind it and
  is lensed into an Einstein ring as it passes (v1.0: the hole crossed the frame left → right, 120 s; kept in
  `03_코드/98_history/index_v1.0_블랙홀_df3c54f.html`). Drag / touch orbits the camera around the hole (disk shape, light
  bending and sky are recomputed, not a rotated picture). Loop 240 s, no sound. Files: `index.html` (work copy), `dist/index.html` (one file, `tools/build-single.mjs`), `dist/index_앱용.html`
  (one script, `tools/make-app.mjs`), stills in `07_출력물/캡처`.
- **v1.7 (user: "가로프레임은 좋고 세로 프레임은 너무 과하게 확대 되어 있어. 적절하게 핸드폰으로 봐도 불편 하지 않게 줄여줘"):** when the
  picture box is portrait (film frame 9:16 cut on a phone), render a portrait frame 360 × H (H = 360·box ratio, 480–800; 640 for 9:16)
  at the same F (374 dots/rad) instead of cover-scaling the 640×360 frame. Landscape output is byte-identical to v1.6. v1.6 kept in
  `03_코드/98_history/index_v1.6_블랙홀_d38a87d.html`.
- **v1.6 (user: "소행성이 불규칙적이게 부딧쳐서 쪼개지는 모션도 줘" + "부서진 조각이 원반 위에서 한 바퀴 넘게 가느다란 실(조석 꼬리)로 늘어지며 빨려 들게 … 실제 조석 파괴에 더 가까운 모습도 추가해줘"):**
  read "부딧쳐서" as rock–rock collisions (a small impactor hits a falling rock at a seeded, irregular moment; 9 per 240 s) splitting it
  into 2–4 faceted chunks; rocks breaking at the disk edge become a thin tidal stream that shears along the orbit (> 1 turn in ≈ 25 s)
  and spirals in. v1.5 kept in `03_코드/98_history/index_v1.5_블랙홀_71c40bf.html`.
- **v1.5 (user: "화면 밖에서 강착원반으로 공전해서 소행성이 들어가면서 원근법을 살리는 형태의 소행성있는 모션을 제작해봐"):**
  rocks now start off-screen beside/behind the camera (95–125 M from the hole; the camera is at 80 M) and spiral in, so they
  sweep past the camera, enter at a screen edge large (≤ 48 dots radius) and shrink as they fall toward the disk. v1.4 kept in
  `03_코드/98_history/index_v1.4_블랙홀_bfaab67.html`.
- **v1.4 (user: "도트를 더 듬성하게 깔고 소행성이 원근감있게 합쳐지는 애니메이션을 적용해줘."):** dust probability
  p = 0.85·p_v1.3^2.5 (≈ 40 % fewer dots: default view 2239 → 1337, el 55° 8436 → 5197). Asteroids (`asteroids.js`): read
  "합쳐지는" as rocks falling in and merging into the disk (not rocks merging with each other), "원근감" as real 3-D orbits seen
  through the camera (size ∝ 1/distance, hidden behind the shadow/disk, still correct when the view is dragged). v1.3 kept in
  `03_코드/98_history/index_v1.3_블랙홀_2629cc2.html`.
- **v1.3 (user: "강착원반의 바깥쪽 경계선이 너무 딱 맞춰져 있는 느낌… 살짝 도트들이 모이면서 강착원반을 이루는 느낌"):** the
  disk no longer ends at a 18 M line. Solid disk to DUST.r0 = 15 M; 15–23 M (R_OUT 18 → 23) is scattered dots that thicken
  inward into the disk (see Disk). Read "모이면서" as the spatial look (sparse → dense), not an inward drift: rings spin at
  different rates, so moving dots radially would make them jump at ring borders. v1.2 kept in
  `03_코드/98_history/index_v1.2_블랙홀_79ebca2.html`.
- **v1.2 (user: "좀더 32bit 도트이미지스럽게" + "블랙홀은 색을 너무 많이 쓰지 말고 형태적인 입체감만"):** 640×360 at ×3
  (A05's "32-bit" reading); sky dither only at colour borders; stars drawn as screen sprites; disk + photon ring in 5 orange
  tones with form cues (radial falloff, Doppler, far-face images −0.9 tone, 1-dot occlusion line, 1-dot photon ring); glow removed.
  v1.1 kept in `03_코드/98_history/index_v1.1_블랙홀_27c59ad.html`.
- **Frame:** 640×360 at ×3 = 1920×1080 (v1.0–v1.1: 480×270 at ×4, F = 280.5). Page: the A05 v1.1 layout (stage = width × 9/16, `fitCover`), bottom bar +
  console, `?ui=0` = picture only, credit band `© server_7095`. Equidistant camera projection, F = 374.0 dots/rad
  (shadow radius 24 dots, half-FOV ≈ 49°, same field of view as v1.1), so the hole stays round near the edges.
- **Input:** two user references (a still: blue starfield, black hole with a white/peach ring; a GIF: near edge-on
  orange-red disk, back disk arching over the shadow, lower image, left side ~1.5× brighter). Kept OFF the public repo.
  Disk colour = the GIF's orange-red ramp, the hottest approaching inner part rises to the still's white-peach.
- **Physics (computed):** null geodesics u'' + u = 3Mu² (M = 1), RK4, observer at D = 80M; table over impact parameter b
  (NB 4096, asinh grid dense at b_c = 3√3); disk crossings at φ = φ0 + kπ (k 0 front/back, 1 lower image, ≥2 photon ring,
  up to 8, photon ring supersampled 4× radially); redshift g = √(1−3/r) / (1 − r^−1.5·Lz) for Keplerian orbits;
  emission x³(1−√x), x = 6/r (Newtonian thin disk, inner edge at ISCO 6M); shadow edge 18.00 dots.
- **Motion (v1.1, v1.2 steps):** the hole sits between the four centre dots (319.5, 179.5). The sky rotates about the disk axis
  (world +Z): the galactic axes are turned by ψ = 2π·step/2400, one step per 6 ticks (0.15°, ≈ 0.98 dot at the centre;
  v1.1: 1800 steps per 8 ticks at 480×270) → ψ(240 s) = 2π, frame 0 = frame T exactly. Band tilt 32° → 20° so the band never leaves the frame
  (max ≈ 24° from the hole vs ≈ 35° at 32°); it passes behind the hole twice per loop (0 s bulge, ≈ 150 s anticentre).
  Disk: inner 48 turns / 240 s (same 5 s per turn).
- **Artistic (not physics):** brightness ∝ g² (real g³–g⁴); the sky turning around the hole (a real moving hole leaves
  distant stars in place; the flow is a camera that turns to follow it); disk ring streak texture with integer turns
  per loop; colour ramp, not blackbody; procedural sky (galactic band with bulge, dust lane, nebula tints, 30 000
  stars). v1.0 tapered the deflection to 0 between 1.9 θE and 3 θE for its loop seam; v1.1 moved the taper to 6–8 θE
  (1.45 rad, beyond the frame corner at 0.98 rad) → the whole frame is lensed as computed (corner shift 0.049 rad ≈ 18 dots at
  640×360; the v1.1 note "≈ 17 dots" was wrong, it was ≈ 14 dots at 480×270).
- **Sky:** cube map 640²×6 + 4 mips (2×2 box, v1.1: 512), mip chosen from the lens footprint (radial |dβ/dθ| vs tangential
  |sinβ/sinθ|); bake ≈ 0.55–0.8 s in V8. v1.2: cloud mask sstep 0.45–0.63 (was 0.38–0.72), dust 0.43–0.57, star-cloud grain
  quantised to three values (×0.82 / 1 / ×1.22) → readable colour clusters instead of airbrush.
- **Stars (v1.2):** no longer baked into the cube map (a texel ≈ 1.2 dots flickered 1↔2 dots as the sky turned). 30 000
  stars (galactic directions, L, 4 colour families) are projected each sky step: γ = angle to the hole, inverse lens tables
  (`buildInverse`: β(b) = +γ primary, −γ secondary, round-trip error < 0.002 dot) give θ1/θ2 and magnification
  μ = (sinθ/sinγ)|dθ/dγ|; L·μ picks dim dot (adds to the sky, quantised) / dot / plus / big star (exact palette colours);
  drawn only where ≥ ½ of the dot sees sky. Secondary images only if L·μ2 ≥ 0.18, capped at plus. ≈ 2–3 ms per step.
- **Disk (v1.2):** 5 tones #401408 #903010 #D8601C #FFA848 #FFF0C8. tone = (log₂ I + 2.4)·1.25, I = emission·band·tex·g^1.5;
  far-face images (odd crossing k) −0.9; bands of 3 rings (0.9 M) share brightness and a 3-level arc texture (rings still
  spin at their own Keplerian rate → streaks shear); coverage is binary (v1.2: r 6–17.5 M, 17.5–18 M checkerboard; v1.3: see Disk edge); tone borders
  get a checkerboard only within ±7 % of .5. Occlusion line: a far-face/other-image dot next to a near-half k = 0 dot (or a
  k = 0 dot whose r differs by > 2 M) is drawn 2 tones darker. Photon ring: the dot row where |b − 3√3| < ½ dot, tone from
  g at r = 8, b = 3√3, +0.4. Glow removed.
- **Disk edge (v1.3):** `dustAt()`: per disk cell (ring 0.3 M × arc ≈ 0.3 M, in the ring's rotating frame) present if
  hash < sstep(0.12, 0.88, (1 − s) + (clump − 0.5)·0.55), s = (r − 15)/8; clump = periodic value noise along the ring
  (knots ≈ 2.2 M) seeded by the ring's integer turns, so rings that spin together share clumps. A present dot is lifted
  0.9·(1 − p) tones (lone dots stay visible on dark sky; dense edge = 0 → continuous with the solid disk). `full()` records
  dust crossings as "maybe" (HK_DUST) and keeps tracing behind them; only solid crossings stop the ray and zero the sky
  weight. `paintDisk()` picks, per sub-sample, the first crossing present at that moment. Dust dots never create occlusion
  lines. bDisk = R_OUT/√(1 − 2/R_OUT)·1.05 (periapsis bound, was 1.6·R_OUT) keeps the disk-reachable area ≈ 125-dot radius;
  checked: same pixels as with 1.6·R_OUT.
- **Asteroids (v1.4):** 6 slots {P 40/60/48/30/80/40 s, offset 0/17/31/9/52/26 s}; P divides 240 and each cycle k (= floor(t/P)
  mod 240/P) hashes its own orbit → frame 0 = frame 14400. Body flies for 0.78·P: r = lerp(42–68 M → 16.5–19.5 M, smoothstep(u)),
  z = z0·(1 − u)² (|z0| 4–15 M), φ = ∫Ω(r) (Keplerian, same sense as the disk; 16-step midpoint). Size 0.6–1.6 M → screen
  radius size·F/dist (≤ 14 dots), grows in over 1.5 s, shrinks from u = 0.8 while 22 fragments are released; each fragment keeps
  orbiting at Ω(r ± 1.1 M) (shear → arc), z decays exp(−age/0.7), tone +1.2·exp(−age/0.4) (hot) − 2.6·(age/6)^1.5, gone after
  6 s (< 0.22·30 s, so the shortest slot ends clean). Projection: BH at (0, 0, D); if behind (z_rel > 0) the centre is pushed
  out by the point-lens image θ = (β + √(β² + 4θE²))/2, θE² = 4·z_rel/(D·(D + z_rel)) (no stretching, no second image).
  Shading: lumpy disc ρ = 1 + 0.16 sin(2θ + a1) + 0.1 sin(3θ + a2) rotating; sphere normal · direction to BH, plus ambient
  0.22 (the disk is a broad source), × (20/r)², tone = log₂ + 3.2 through the disk ramp; below tone 0 → two sky greys
  (#383848 centre, #202028 rim). Occlusion per dot: front rock hidden by disk dots only if it is on the far side of the disk
  plane from the camera (|z| > 0.5); behind rock hidden by shadow (vis < 0.5), near-face (layer 0) disk dots, or any disk dot
  when on the far side. `paintDisk()` first restores last frame's rock dots from base/flatBase, paints the disk, then the rocks
  far → near (exact palette colours, flat = 1); the upload rows are the union of disk rows and old/new rock rows (checked:
  every changed dot inside them; 4 incremental paints = a fresh full(), diff 0). `full()` also clears pTone of old disk dots.
- **Asteroids (v1.5):** slots {P 60/80/48/120/60/40 s, offset 0/23/9/61/41/17 s}. Orbit per (slot, cycle), cached: r0 95–125 M,
  φ0 = φ_cam(VIEW0) + U(−1.5, −0.3) rad, z0 ±1–12 M, size 0.8–1.6 M; re-drawn (≤ 12 tries) unless the start sprite is off-screen in
  VIEW0 and the closest approach to the camera ≥ 8 M. r(u) = r1 + (r0 − r1)(1 − u)^1.7, z = z0(1 − u)², φ = φ0 + ∫ Ω_K(r)·(r/r1)^0.6 dt
  (24-step midpoint) — equals the disk's Keplerian rate at r1. Behind-camera points project past 90° (off-screen). Occlusion by
  the disk: only if the camera → rock segment crosses the disk plane within R_OUT (`diskBetween`; v1.4's "far side of the plane"
  rule could hide a near-camera rock behind on-screen disk dots). Shading: disk-light tone ≥ −0.3 → disk ramp, else 5 warm sky
  greys by starlight (0.5 + 0.5 n·L, L = (−0.45, 0.65, −0.6)), rim −1 at d² > 0.8; craters = noise3 on the spinning normal
  (k 4.2) < 0.38 → −1 grey / −0.9 tone, 0.38–0.43 on the lit side → +1; BH-facing limb (d² > 0.6) +1.3 tones. Outline uses
  double/triple-angle identities instead of atan2/sin (same shape). paintDisk avg ≈ 1.4 ms, worst ≈ 5 ms when a big rock is on screen.
- **Collisions (v1.6, `planHit`, cached per cycle):** p 0.55; impact u among 0.15–0.62 where the rock is on-screen in VIEW0 (not near edges
  or within 70 dots of the hole, not behind it) with radius 9–30 dots; impactor 0.3–0.5× size, straight line ⟂ to the line of sight
  (± 0.25 along it), 240 dots of screen travel in 2.2 s, start off-screen in VIEW0 if any of 8 tries allows, never within 10 M of the hole.
  Chunks: volumes U(0.25, 1.25) normalised, radius ∝ frac^(1/3), separation dir = normalise(rand + 0.7·d_imp), speed 1.2–2.6 M/s ×
  (1.3 − 0.6 frac), offset S = τ(1 − e^(−a/τ)), τ 3 s, in (radial, along-track, z) of the impact point; radial × (0.4 + 0.6w), z × w²
  (w = (1 − u)/(1 − uc)) so chunks land in the plane. Chunk sprite: harmonics 0.24/0.15, 1–2 body-frame cut planes (fresh band 0.2:
  +1 grey, +0.4 + 2.4·hot tones, hot = e^(−a/1 s)). Flash = disc, tone 4.6 − 5.5a − 3ρ², drawn ≥ 0.8, ragged rim. 28 sparks along
  normalise(rand + 1.2·d_imp) at 1.5–5 M/s, 1.2–2.6 s, white → ramp → grey.
- **Portrait (v1.7, `period.js` PORT):** decided once at load from `#stage` (h > 1.05·w), `?layout=port|land`, `?h=`; node tests stay
  landscape. Same dot count (230 400 at 9:16), same corner angle (0.98 rad) so the de-warp cut is unchanged. Rock starts must also be off
  the 640×360 screen (orbits match landscape where possible). Portrait hits: p 0.8, u ≤ 0.78 (before breakAt 0.8), radius ≥ 5 dots —
  with v1.6 values the narrow frame got no hit for the first 105 s; now 10 per 240 s (gaps 1–70 s). `main.js` reloads when the box
  orientation flips (500 ms debounce) and carries sec / view / speed through sessionStorage (5 s window, ignored in sandboxes).
- **Tidal tails (v1.6, `tailsAt` → `render.js tailTone`):** one per rock (largest chunk if hit), born at u = 0.8, life 40 s (previous
  cycles looked up, so the loop holds). Label q ∈ [−1, 1]: Ω = Ω_K(re + 6q) (re = rock's final radius), r = (rc + q·wr·g)·f with
  wr = 1 + 5·a/40 M, g = max(0.06, 1 − e^(−a/3)), f = 1 − 0.42·((a − a_end)/(40 − a_end))^1.4 after the rock is gone, φ = φc − 0.04qg +
  (Ω(re + 6q) − Ω(re))·G, G = ∫ f^−1.5 dt (rc, φc follow the rock until it is gone, then circular). Drawn through the disk's own hits:
  per hit, `footprints()` stores the screen → disk Jacobian (∂r/∂x … ∂φ/∂y from neighbour hits of the same crossing k); `tailTone`
  solves q from r, maps the φ gap to screen and paints if the distance to the stream (or its end point) < 0.6 dot. Tone = max(own,
  disk + 1.2·(own − 0.6)), own = 0.6 + (3.6 + 0.7e^(−a/2))(1 − (a/40)³). Span ≈ 1.15 turns at 25 s, 1.5 at 31 s. Only the largest chunk
  gets a tail: one per chunk filled the outer disk and hid the v1.3/v1.4 dust.
- **Perf note (v1.4):** adding two fields to the `DUST` object (9 properties) made `full()` ≈ 2.3× slower in V8 (13 → 30 ms)
  because the hot loops read `DUST.r0` etc.; they now read module constants (`D_R0`… in disk.js, `DUST_R0` in render.js):
  full ≈ 13 ms, paintDisk incl. rocks ≈ 1.3 ms.
- **Colour (v1.2):** ≈ 65 colours, RGB555: 35 sky (k-means 64 → 35 unique, 8 shots over sky time and views, star/disk dots
  excluded) + 13 accents + 5 disk + 13 star tones. CPU quantiser: checkerboard offset ±0.008 (v1.1: 4×4 Bayer ±0.028) on
  sky dots only, `flat` mask skips disk/star dots → LUT on the palette's own 8-step grid (palette colours map to
  themselves) → nearest palette colour in Oklab (same metric as the engine snap); engine palette snap changes nothing.
- **Glow:** engine bloom OFF (its emissive-only bloom snapped to grey slabs inside the shadow). v1.0–v1.1 had an own
  ¼-grid glow; v1.2 removed it (it produced many in-between colours, against the "few colours" request).
- **Layer / passes:** one PixelBuf `space` at z 1 (sky = unlit; composite c = albedo). v1.2: the hole is always at the
  centre and the lens is symmetric about its direction, so per-dot escape directions / mip / capture are view-independent →
  `buildGeometry()` once (≈ 0.1 s); `full()` (view change) only redoes disk crossings for dots with b ≤ bDisk (v1.2: 1.6·R_OUT ≈ 135-dot
  radius; v1.3: periapsis bound ≈ 125-dot radius) and zeroes the sky weights they cover, then sky + stars + disk: ≈ 12.5 ms V8 at 640×360 (v1.1 full ≈ 19 ms at
  480×270; before this split v1.2 took ≈ 41 ms). `resky()` = sky lookups through the rotated camera→galactic matrix + stars + disk, ≈ 8 ms at 640×360 (v1.1 ≈ 4–5 ms at 480×270), every sky step (the
  geometry does not depend on ψ; checked: resky image = full image, max diff 0). Disk band only every 2 ticks
  (≈ 0.7–1.6 ms). Each upload via `updateLayerRect`.
- **Orbit:** pointer events (mouse + touch), az −= dx·π/width, el += dy·π/width (clamped ±90°), inertia ×0.9/frame,
  double tap (< 320 ms) or ↺ / R → back to VIEW0 (az −90°, el 8°, roll −6°) in 0.6 s. The callback only marks the view
  dirty: the engine calls render every frame even when paused (calling `loop.step` there recursed: render → tick →
  changed → step).
- **Checks:** v1.7 landscape md5 = v1.6 (t 0, 20.2, 50, 150); portrait 360×640: frame 0 = frame 14400, resky = full, incremental
  paintDisk = fresh full (12 cases), sprite/tail seam bad 0; browser 390×844 / 430×932 portrait → 360×640, 844×390 → 640×360, old 3:4
  film strip (324×844) → 360×800; rotate portrait → landscape reloads with sec / view kept, address-bar-size change does not reload.
  v1.6 frame 0 = frame 14400 (diff 0); sprites and tail buffer at t and t + 240 equal (max 1.6e-11, 649 times); resky = full;
  incremental paintDisk = fresh full (12 cases, diff 0) and rows inside paintY0..Y1; source / dist / app identical at t 0 and 150;
  full ≈ 13.5–14.6 ms, paintDisk avg ≈ 2.0 ms, worst ≈ 4.3 ms; console row `tidal`; page errors none;
  v1.5 frame 0 = frame 14400 (diff 0), resky = full, incremental paintDisk = fresh full (12 cases) and changed rows
  inside paintY0..Y1; source / dist / app identical at t 0 and 150, browser = Node render; full ≈ 13–15 ms; console `rocks`
  shows on-screen count; page errors none;
  v1.4 frame 0 = frame 14400 (diff 0, rocks included), resky = full (incl. flat), incremental paintDisk = fresh full
  (12 cases, diff 0) and all changed rows inside paintY0..Y1; source / dist / app identical at t 0 and 150, browser = Node render;
  full ≈ 12.9 ms, resky ≈ 9.3 ms, paintDisk ≈ 1.3 ms (V8); console row `rocks`; page errors none;
  v1.3 frame 0 = frame 14400 (diff 0), resky = full (incl. flat mask), bDisk change pixel-identical;
  full ≈ 12 ms, resky ≈ 8.3 ms, paintDisk ≈ 1.2 ms (V8); dust dots ≈ 2250 (default view), ≈ 8400 (top view);
  v1.2 source / dist / app identical at t 0 and 150 (pixel diff 0), browser = Node render (diff 0), frame 0 =
  frame 14400, resky = full (incl. flat mask), drag numbers identical to v1.1;
  v1.1 source / dist / app identical at t 0 and 150 (pixel diff 0); frame 0 = frame 14400 (diff 0);
  v1.0: identical at t 0 and 60, lensed dots = 0 at ticks 0, 7199, 7200;
  drag, inertia, double tap, ↺ in Playwright (mouse + CDP touch); iPhone 13 portrait / landscape and 1440×900 layouts.
  Not measured: real-device fps.
