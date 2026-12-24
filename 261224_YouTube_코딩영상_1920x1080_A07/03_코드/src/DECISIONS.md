# Decisions — A07 블랙홀 (pixelcore)

- **Deliverable:** loop — a Schwarzschild black hole with a thin accretion disk drifts left → right across a procedural
  Milky Way; the sky behind it is lensed into an Einstein ring and returns to place after it passes. Drag / touch orbits
  the camera around the hole (disk shape, light bending and sky are recomputed, not a rotated picture). Loop 120 s, no
  sound. Files: `index.html` (work copy), `dist/index.html` (one file, `tools/build-single.mjs`), `dist/index_앱용.html`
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
- **Artistic (not physics):** brightness ∝ g² (real g³–g⁴); deflection tapered to 0 between 1.9 θE and 3.0 θE so the
  sky is exactly unlensed when the hole is off screen (loop seam); the hole crosses the frame at constant D; disk ring
  streak texture with integer turns per loop (inner 24 turns / 120 s); colour ramp, not blackbody; procedural sky
  (galactic band with bulge, dust lane, nebula tints, 30 000 stars).
- **Sky:** cube map 512²×6 + 4 mips (2×2 box), mip chosen from the lens footprint (radial |dβ/dθ| vs tangential
  |sinβ/sinθ|); bake ≈ 0.55 s in V8.
- **Colour:** 78 colours, RGB555: 46 sky (k-means in Oklab over 7 test shots, `tools/make-palette.mjs`) + 18 accents +
  15 disk ramp. CPU quantiser: 4×4 Bayer offset (±0.055) → RGB555 LUT → nearest palette colour in Oklab (same metric as
  the engine snap) → written to the layer albedo; engine palette snap stays on and changes nothing.
- **Glow:** engine bloom OFF — with emissive-only bloom its quantised flat levels snapped to grey slabs inside the
  shadow. Own glow in render.js: hot disk light (q > 8) gathered on a ¼ grid, separable [1 2 3 4 3 2 1]/16 blur,
  screen-added (×5) within 16 dots of the disk, then quantised with everything else.
- **Layer:** one PixelBuf `space` at z 1 (sky = unlit; composite c = albedo). Full repaint (≈ 20 ms V8) when the hole
  moves one dot (every 8 ticks) or the view changes; otherwise only the disk band is repainted every 2 ticks
  (≈ 0.7–1.6 ms) with `updateLayerRect`.
- **Orbit:** pointer events (mouse + touch), az −= dx·π/width, el += dy·π/width (clamped ±90°), inertia ×0.9/frame,
  double tap (< 320 ms) or ↺ / R → back to VIEW0 (az −90°, el 8°, roll −6°) in 0.6 s. The callback only marks the view
  dirty: the engine calls render every frame even when paused (calling `loop.step` there recursed: render → tick →
  changed → step).
- **Checks:** source / dist / app identical at t 0 and 60 (pixel diff 0); lensed dots = 0 at ticks 0, 7199, 7200;
  drag, inertia, double tap, ↺ in Playwright (mouse + CDP touch); iPhone 13 portrait / landscape and 1440×900 layouts.
  Not measured: real-device fps.
