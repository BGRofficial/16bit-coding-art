// @ts-check
// 은하수 하늘: 아주 먼 별과 은하수 띠를 '하늘 구'(큐브맵, 면 6개)에 한 번 그려 둔다. 블랙홀이 휘게 한 빛이 어느 방향에서
// 왔는지만 알면 그 방향의 색을 읽는다 → 시점을 돌려도, 빛이 블랙홀을 한 바퀴 돌아 뒤쪽 하늘을 보여 줘도 같은 하늘이다.
// 좌표: 은하 좌표(은하 중심 +X, 은하 북극 +Z). 띠는 은하 적도(위도 0)를 따라가고 중심(경도 0) 쪽이 두껍고 따뜻한 색이다.
// 밉맵(면 512 → 256 → 128 → 64 → 32): 빛이 심하게 눌린 곳(그림자 둘레)은 한 도트가 하늘 넓은 곳을 덮으므로 흐린 판을 읽는다.
import { fbm3, sstep, clamp, lerp, rng } from './period.js';

export const N0 = 512;                     // 가장 고운 면 크기 (화면 가운데에서 하늘 1텍셀 ≈ 화면 1.1도트)
export const LEVELS = 5;

/** 면 f, 면 좌표 u,v(−1…1) → 방향 (GL 큐브맵 규칙) @param {number} f @param {number} u @param {number} v @param {Float64Array} o */
function faceDir(f, u, v, o) {
  let x, y, z;
  switch (f) {
    case 0: x = 1; y = -v; z = -u; break;
    case 1: x = -1; y = -v; z = u; break;
    case 2: x = u; y = 1; z = v; break;
    case 3: x = u; y = -1; z = -v; break;
    case 4: x = u; y = -v; z = 1; break;
    default: x = -u; y = -v; z = -1;
  }
  const n = 1 / Math.hypot(x, y, z);
  o[0] = x * n; o[1] = y * n; o[2] = z * n;
}

/** 은하 좌표 방향 → 띠 세기·색 재료 @param {number} x @param {number} y @param {number} z */
export function bandField(x, y, z) {
  const bl = Math.asin(clamp(z, -1, 1)), l = Math.atan2(y, x);
  const bulge = Math.exp(-(l / 0.5) * (l / 0.5));
  const sigma = 0.085 + 0.13 * bulge;
  const bc = 0.02 * Math.sin(2 * l) + 0.012 * Math.sin(5 * l + 1);
  const t = (bl - bc) / sigma, prof = Math.exp(-t * t);
  return { bl, l, bulge, sigma, bc, prof };
}

/**
 * 하늘을 굽는다. 결과: 밉 단계마다 Uint32Array(6·n·n), 값 = 0xRRGGBB (sRGB 0–255)
 * @param {number} seed
 */
export function bakeSky(seed = 7) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const d = new Float64Array(3);
  // ---- 1) 흐린 바탕(띠·먼지·성운): 면 96으로 계산 → 384로 부드럽게 늘림 ----
  const NL = 96;
  const low = new Float32Array(6 * NL * NL * 3);
  const dustLow = new Float32Array(6 * NL * NL);
  for (let f = 0; f < 6; f++) for (let j = 0; j < NL; j++) for (let i = 0; i < NL; i++) {
    faceDir(f, (i + 0.5) / NL * 2 - 1, (j + 0.5) / NL * 2 - 1, d);
    const [x, y, z] = d;
    const B = bandField(x, y, z);
    const clouds = fbm3(x * 4 + 3, y * 4, z * 4, seed + 11, 5);
    const c = sstep(0.38, 0.72, clouds);
    // 먼지 띠: 중심선 조금 위를 따라가는 어두운 줄 + 띠 안의 얼룩
    const d1 = fbm3(x * 7, y * 7 + 5, z * 7, seed + 31, 5);
    const lane = (B.bl - B.bc - 0.012) / (0.028 + 0.03 * B.bulge);
    let dust = Math.exp(-lane * lane) * sstep(0.36, 0.62, d1);
    dust += 0.75 * B.prof * sstep(0.55, 0.78, fbm3(x * 11 + 2, y * 11, z * 11 - 4, seed + 41, 4));
    dust = clamp(dust);
    let bright = B.prof * (0.3 + 0.7 * c) + 0.35 * B.bulge * Math.exp(-((B.bl / (B.sigma * 1.7)) ** 2));
    bright *= 1 - 0.9 * dust;
    const warm = clamp(0.2 + 0.85 * B.bulge);
    const r0 = lerp(0.6, 0.98, warm), g0 = lerp(0.68, 0.84, warm), b0 = lerp(0.95, 0.64, warm);
    const neb = sstep(0.6, 0.8, fbm3(x * 9 - 7, y * 9, z * 9 + 3, seed + 51, 4)) * B.prof * (1 - 0.5 * dust);
    const teal = sstep(0.68, 0.84, fbm3(x * 12, y * 12 - 3, z * 12, seed + 61, 3)) * B.prof * (1 - dust);
    const halo = Math.exp(-((B.bl / (B.sigma * 3.2)) ** 2));
    const k = (f * NL * NL + j * NL + i);
    const gain = 0.62;
    low[k * 3]     = 0.012 + 0.03 * halo + r0 * bright * gain + 0.62 * neb * 0.55 + 0.05 * teal + 0.10 * dust * B.prof;
    low[k * 3 + 1] = 0.016 + 0.035 * halo + g0 * bright * gain + 0.2 * neb * 0.55 + 0.22 * teal + 0.06 * dust * B.prof;
    low[k * 3 + 2] = 0.035 + 0.06 * halo + b0 * bright * gain + 0.34 * neb * 0.55 + 0.24 * teal + 0.04 * dust * B.prof;
    dustLow[k] = dust;
  }
  // ---- 2) 가장 고운 면(512)으로 늘리고, 고운 결(별 구름의 알갱이)을 더한다 ----
  const n0 = N0, lv0 = new Float32Array(6 * n0 * n0 * 3);
  const S = NL / n0;
  for (let f = 0; f < 6; f++) for (let j = 0; j < n0; j++) for (let i = 0; i < n0; i++) {
    const fx = clamp((i + 0.5) * S - 0.5, 0, NL - 1.001), fy = clamp((j + 0.5) * S - 0.5, 0, NL - 1.001);
    const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy;
    const base = f * NL * NL, k00 = (base + iy * NL + ix) * 3, k10 = k00 + 3, k01 = k00 + NL * 3, k11 = k01 + 3;
    const o = (f * n0 * n0 + j * n0 + i) * 3;
    for (let ch = 0; ch < 3; ch++) {
      lv0[o + ch] = lerp(lerp(low[k00 + ch], low[k10 + ch], ax), lerp(low[k01 + ch], low[k11 + ch], ax), ay);
    }
  }
  // 고운 결: 면 256에서 2겹 잡음 → 밝은 띠 안에서만 알갱이처럼 (별이 모인 구름)
  const NF = N0 / 2;
  for (let f = 0; f < 6; f++) for (let j = 0; j < NF; j++) for (let i = 0; i < NF; i++) {
    faceDir(f, (i + 0.5) / NF * 2 - 1, (j + 0.5) / NF * 2 - 1, d);
    const gr = fbm3(d[0] * 40, d[1] * 40, d[2] * 40, seed + 71, 2);
    const m = 0.7 + 0.6 * gr;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const o = (f * n0 * n0 + (j * 2 + dy) * n0 + (i * 2 + dx)) * 3;
      const lum = lv0[o] + lv0[o + 1] + lv0[o + 2];
      const w = sstep(0.08, 0.5, lum);
      for (let ch = 0; ch < 3; ch++) lv0[o + ch] *= lerp(1, m, w);
    }
  }
  // ---- 3) 별 ----
  const R = rng(seed + 99);
  const STARS = 30000;
  const dir2tex = makeDir2Tex(n0);
  const COLS = [[0.74, 0.84, 1.0], [0.92, 0.95, 1.0], [1.0, 0.94, 0.78], [1.0, 0.78, 0.56]];
  const CW = [0.3, 0.42, 0.2, 0.08];
  let placed = 0, bright = 0;
  const add = (/** @type {number} */ idx, /** @type {number[]} */ c, /** @type {number} */ k) => {
    const o = idx * 3; lv0[o] += c[0] * k; lv0[o + 1] += c[1] * k; lv0[o + 2] += c[2] * k;
  };
  for (let tries = 0; placed < STARS && tries < STARS * 6; tries++) {
    const zz = R() * 2 - 1, ph = R() * Math.PI * 2, rr = Math.sqrt(1 - zz * zz);
    const x = rr * Math.cos(ph), y = rr * Math.sin(ph), z = zz;
    const B = bandField(x, y, z);
    if (R() > 0.22 + 0.78 * Math.max(B.prof, 0.6 * B.bulge * Math.exp(-((B.bl / (B.sigma * 2)) ** 2)))) continue;
    placed++;
    const u = R();
    let L = 0.14 + 0.9 * Math.pow(u, 14);
    // 먼지 띠 뒤의 별은 흐리게 (흐린 바탕의 먼지 값)
    const t = dir2tex(x, y, z);
    const lf = t.face, li = Math.min(NL - 1, Math.floor(t.i * S)), lj = Math.min(NL - 1, Math.floor(t.j * S));
    L *= 1 - 0.7 * dustLow[lf * NL * NL + lj * NL + li];
    let pick = R(), ci = 0;
    while (ci < 3 && pick > CW[ci]) { pick -= CW[ci]; ci++; }
    const col = COLS[ci];
    const idx = lf * n0 * n0 + t.j * n0 + t.i;
    add(idx, col, L);
    if (L > 0.66) {                                    // 밝은 별(약 2 %): 십자 모양
      bright++;
      const arm = L > 0.92 ? 2 : 1;
      for (let a = 1; a <= arm; a++) {
        const k = (a === 1 ? 0.42 : 0.16) * L;
        if (t.i - a >= 0) add(idx - a, col, k);
        if (t.i + a < n0) add(idx + a, col, k);
        if (t.j - a >= 0) add(idx - a * n0, col, k);
        if (t.j + a < n0) add(idx + a * n0, col, k);
      }
    }
  }
  // ---- 4) 0xRRGGBB로 묶고 밉맵 ----
  /** @type {Uint32Array[]} */ const mips = [];
  const pack = (/** @type {number} */ r, /** @type {number} */ g, /** @type {number} */ b) =>
    ((Math.min(255, Math.max(0, Math.round(r * 255))) << 16) | (Math.min(255, Math.max(0, Math.round(g * 255))) << 8) | Math.min(255, Math.max(0, Math.round(b * 255)))) >>> 0;
  let cur = lv0, n = n0;
  for (let lv = 0; lv < LEVELS; lv++) {
    const out = new Uint32Array(6 * n * n);
    for (let k = 0; k < out.length; k++) out[k] = pack(cur[k * 3], cur[k * 3 + 1], cur[k * 3 + 2]);
    mips.push(out);
    if (lv === LEVELS - 1) break;
    const m = n >> 1, nxt = new Float32Array(6 * m * m * 3);
    for (let f = 0; f < 6; f++) for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const o = (f * m * m + j * m + i) * 3, a = (f * n * n + j * 2 * n + i * 2) * 3;
      for (let ch = 0; ch < 3; ch++) nxt[o + ch] = 0.25 * (cur[a + ch] + cur[a + 3 + ch] + cur[a + n * 3 + ch] + cur[a + n * 3 + 3 + ch]);
    }
    cur = nxt; n = m;
  }
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return { mips, n0, levels: LEVELS, stars: placed, brightStars: bright, ms: Math.round(t1 - t0) };
}

/** 방향 → (면, 텍셀) 함수 (면 크기 n) @param {number} n */
export function makeDir2Tex(n) {
  const o = { face: 0, i: 0, j: 0 };
  return (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z) => {
    const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
    let u, v;
    if (ax >= ay && ax >= az) { if (x > 0) { o.face = 0; u = -z / ax; v = -y / ax; } else { o.face = 1; u = z / ax; v = -y / ax; } }
    else if (ay >= az) { if (y > 0) { o.face = 2; u = x / ay; v = z / ay; } else { o.face = 3; u = x / ay; v = -z / ay; } }
    else { if (z > 0) { o.face = 4; u = x / az; v = -y / az; } else { o.face = 5; u = -x / az; v = -y / az; } }
    let i = Math.floor((u + 1) * 0.5 * n), j = Math.floor((v + 1) * 0.5 * n);
    o.i = i < 0 ? 0 : i >= n ? n - 1 : i; o.j = j < 0 ? 0 : j >= n ? n - 1 : j;
    return o;
  };
}

/**
 * 하늘 색 읽기 (가장 가까운 텍셀): 방향 x,y,z(은하 좌표, 길이 1일 필요 없음), 밉 단계 lv → 0xRRGGBB
 * @param {{ mips: Uint32Array[], n0: number }} sky @param {number} x @param {number} y @param {number} z @param {number} lv
 */
export function sampleSky(sky, x, y, z, lv) {
  const n = sky.n0 >> lv, tex = sky.mips[lv];
  const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y, az = z < 0 ? -z : z;
  let f, u, v;
  if (ax >= ay && ax >= az) { if (x > 0) { f = 0; u = -z / ax; v = -y / ax; } else { f = 1; u = z / ax; v = -y / ax; } }
  else if (ay >= az) { if (y > 0) { f = 2; u = x / ay; v = z / ay; } else { f = 3; u = x / ay; v = -z / ay; } }
  else { if (z > 0) { f = 4; u = x / az; v = -y / az; } else { f = 5; u = -x / az; v = -y / az; } }
  let i = ((u + 1) * 0.5 * n) | 0, j = ((v + 1) * 0.5 * n) | 0;
  if (i >= n) i = n - 1; if (j >= n) j = n - 1; if (i < 0) i = 0; if (j < 0) j = 0;
  return tex[f * n * n + j * n + i];
}
