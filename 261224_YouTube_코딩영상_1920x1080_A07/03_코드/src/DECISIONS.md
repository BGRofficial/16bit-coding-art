# Decisions — A07 블랙홀 (pixelcore)

- **Deliverable:** loop — a Schwarzschild black hole with a thin accretion disk, fixed at the centre of the frame (v1.1,
  user: "블랙홀은 가운데 가만히 있고 배경이 움직이는 형태로"), while a procedural Milky Way flows right → left behind it and
  is lensed into an Einstein ring as it passes (v1.0: the hole crossed the frame left → right, 120 s; kept in
  `03_코드/98_history/index_v1.0_블랙홀_df3c54f.html`). Drag / touch orbits the camera around the hole (disk shape, light
  bending and sky are recomputed, not a rotated picture). Loop 240 s, no sound. Files: `index.html` (work copy), `dist/index.html` (one file, `tools/build-single.mjs`), `dist/index_앱용.html`
  (one script, `tools/make-app.mjs`), stills in `07_출력물/캡처`.
- **Frame:** 480×270 at ×4 = 1920×1080. Page: the A05 v1.1 layout (stage = width × 9/16, `fitCover`), bottom bar +
  console, `?ui=0` = picture only, credit band `© server_7095`. Equidistant camera projection, F = 280.5 dots/rad
  (half-FOV ≈ 49°), so the hole stays round near the edges.
- **Input:** two user references (a still: blue starfield, black hole with a white/peach ring; a GIF: near edge-on
  orange-red disk, back disk arching over the shadow, lower image, left side ~1.5× brighter). Kept OFF the public repo.
  Disk colour = the GIF's orange-red ramp, the hottest approaching inner part rises to the still's white-peach.
- **Physics (computed):** null geodesics u'' + u = 3Mu² (M = 1), RK4, observer at D = 80M; table over impact parameter b
  (NB 4096, asinh grid dense at b_c = 3√3); disk crossings at φ = φ0 + kπ (k 0 front/back, 1 lower image, ≥2 photon ring,
  up to 8, photon ring supersampled 4× radially); redshift g = √(1−3/r) / (1 − r^−1.5·Lz) for Keplerian orbits;
  emission x³(1−√x), x = 6/r (Newtonian thin disk, inner edge at ISCO 6M); shadow edge 18.00 dots.
- **Motion (v1.1):** the hole sits between the four centre dots (239.5, 134.5). The sky rotates about the disk axis
  (world +Z): the galactic axes are turned by ψ = 2π·step/1800, one step per 8 ticks (0.2°, ≈ 0.98 dot at the centre,
  ≈ v1.0's 7.5 dots/s) → ψ(240 s) = 2π, frame 0 = frame T exactly. Band tilt 32° → 20° so the band never leaves the frame
  (max ≈ 24° from the hole vs ≈ 35° at 32°); it passes behind the hole twice per loop (0 s bulge, ≈ 150 s anticentre).
  Disk: inner 48 turns / 240 s (same 5 s per turn).
- **Artistic (not physics):** brightness ∝ g² (real g³–g⁴); the sky turning around the hole (a real moving hole leaves
  distant stars in place; the flow is a camera that turns to follow it); disk ring streak texture with integer turns
  per loop; colour ramp, not blackbody; procedural sky (galactic band with bulge, dust lane, nebula tints, 30 000
  stars). v1.0 tapered the deflection to 0 between 1.9 θE and 3 θE for its loop seam; v1.1 moved the taper to 6–8 θE
  (1.45 rad, beyond the frame corner at 0.98 rad) → the whole frame is lensed as computed (≈ 17 dots at the corners).
- **Sky:** cube map 512²×6 + 4 mips (2×2 box), mip chosen from the lens footprint (radial |dβ/dθ| vs tangential
  |sinβ/sinθ|); bake ≈ 0.55 s in V8.
- **Colour:** 78 colours, RGB555: 46 sky (k-means in Oklab over 7 test shots, `tools/make-palette.mjs`) + 18 accents +
  15 disk ramp. CPU quantiser: 4×4 Bayer offset (±0.055) → RGB555 LUT → nearest palette colour in Oklab (same metric as
  the engine snap) → written to the layer albedo; engine palette snap stays on and changes nothing.
- **Glow:** engine bloom OFF — with emissive-only bloom its quantised flat levels snapped to grey slabs inside the
  shadow. Own glow in render.js: hot disk light (q > 8) gathered on a ¼ grid, separable [1 2 3 4 3 2 1]/16 blur,
  screen-added (×5) within 16 dots of the disk, then quantised with everything else.
- **Layer / passes:** one PixelBuf `space` at z 1 (sky = unlit; composite c = albedo). `full()` = geometry (per dot:
  escape directions in camera space with weight and mip level, disk hits) + sky + disk, ≈ 19 ms V8, only when the view
  changes. `resky()` = sky lookups through the rotated camera→galactic matrix + disk, ≈ 4–5 ms, every sky step (the
  geometry does not depend on ψ; checked: resky image = full image, max diff 0). Disk band only every 2 ticks
  (≈ 0.7–1.6 ms). Each upload via `updateLayerRect`.
- **Orbit:** pointer events (mouse + touch), az −= dx·π/width, el += dy·π/width (clamped ±90°), inertia ×0.9/frame,
  double tap (< 320 ms) or ↺ / R → back to VIEW0 (az −90°, el 8°, roll −6°) in 0.6 s. The callback only marks the view
  dirty: the engine calls render every frame even when paused (calling `loop.step` there recursed: render → tick →
  changed → step).
- **Checks:** v1.1 source / dist / app identical at t 0 and 150 (pixel diff 0); frame 0 = frame 14400 (diff 0);
  v1.0: identical at t 0 and 60, lensed dots = 0 at ticks 0, 7199, 7200;
  drag, inertia, double tap, ↺ in Playwright (mouse + CDP touch); iPhone 13 portrait / landscape and 1440×900 layouts.
  Not measured: real-device fps.
