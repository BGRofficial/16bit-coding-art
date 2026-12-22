// @ts-check
// 크리스마스 트리 가까이: 어두운 트리 속 · 뒤 가지 · 앞 가지(솔잎) · 장식 볼 4개(끌어서 튕기는 것은 orn.js) · 눈송이 3개 · 전선 5줄과 노란 전구.
// 색은 빛을 받기 전의 재질 색(albedo)이고, 도트마다 면 방향(normal)과 깊이(z)를 적어 둔다. 밝고 어두움은 엔진이 계산한다.
// 사진은 붙이지 않는다(배치·색 분위기만 잰 값): 모든 도트는 아래 식으로 그린다.
import { PixelBuf, OCC_CAST } from './engine/pixelcore.js';
import { zToByte } from './engine/gfx/depth.js';
import { W, H, TAU, clamp, hash, rng, mix } from './period.js';

// ---- 깊이 (작을수록 앞) ----
// v1.3: 볼이 맨 앞(볼·뚜껑·걸이 > 눈송이 > 앞 솔잎 > 전구 > 전선 > 솔잎 > 뒤 가지)
export const ZB = { back: 0.93, mid: 0.565, needleBack: 0.52, twig: 0.51, needle: 0.50, wire: 0.47, bulb: 0.465, needleFront: 0.46, flake: 0.44, ball: 0.43, cap: 0.405 };

// ---- 색 ----
const NEEDLE = [0x142414, 0x1b2f1a, 0x223b20, 0x2c4828, 0x385632, 0x48663c, 0x5c7a4c];   // 솔잎 (어두움 → 밝음)
const FROST = [0x8f9c7c, 0xb3bc9e, 0xd0d4bc];                                              // 끝이 하얀 솔잎
const TWIG = [0x3a2c1a, 0x55401f, 0x7a5326];                                               // 가지 (속 주황 갈색)
const MIDN = [0x111a11, 0x162216, 0x1c2a1b, 0x22321f, 0x293a24];                           // 뒤 가지 (흐림, 대비 작게. v1.3: 화면 대부분을 덮으므로 어둡게 = 트리 속 그늘, 앞 가지가 떠 보이게)
const BACK = [0x0c0f0a, 0x11150d, 0x171c10, 0x1e2313, 0x272a17, 0x33321b, 0x423d21, 0x554a28, 0x6c5a31];   // 뒤 어둠 → 따뜻한 빛
export const SWATCH = { needle: NEEDLE[4], back: BACK[3] };

/** 전구 자리(굽기 전에 미리 잰다): 여기서는 앞 솔잎(needleFront)을 전구 뒤로 보내 깜빡임이 가려지지 않게 한다 @type {Uint8Array|null} */
let KEEP = null;
/** 버퍼 위 여백(도트). 움직이는 장식(v1.4)은 화면 위·아래로 여백이 있는 긴 버퍼에 그린다: 끌어 내리거나 튀어 오르면 화면 밖에 잘렸던 곳이 보인다 */
let OY = 0;
export const PAD = { top: 64, bottom: 48 };
/** 도트 하나 (면 방향·깊이 함께). x·y는 화면 도트, 버퍼에는 y + OY 줄에 쓴다 @param {PixelBuf} pb */
function dot(pb, x, y, c, nx = 0, ny = 0, z = /** @type {number|undefined} */ (undefined)) {
  x = Math.round(x); y = Math.round(y);
  const by = y + OY;
  if (x < 0 || by < 0 || x >= W || by >= pb.h) return;
  const b = /** @type {any} */ ({ nx: clamp(nx, -1, 1), ny: clamp(ny, -1, 1) });
  if (z !== undefined) b.z = z === ZB.needleFront && KEEP && y >= 0 && y < H && KEEP[y * W + x] ? ZB.needle : z;
  pb.brush(b); pb.put(x, by, c);
}

// =====================================================================================================
// 장식 볼: [가운데 x, y, 반지름, 재질, 고리 길이]
export const BALLS = [
  { id: 'gold', x: 128, y: 120, r: 54, kind: 'glossy', base: 0xae8c48, hi: 0xc4a462, lo: 0x6e5226, hook: 30 },
  { id: 'copper', x: 550, y: 72, r: 50, kind: 'glossy', base: 0x8c4a22, hi: 0xa86430, lo: 0x4a2412, hook: 40 },
  { id: 'champagne', x: 336, y: 228, r: 64, kind: 'matte', base: 0xb4a088, hi: 0xb9a58d, lo: 0xae9a82, hook: 26 },
  { id: 'orange', x: 590, y: 336, r: 56, kind: 'matte', base: 0x9c5424, hi: 0xa25827, lo: 0x965021, hook: 18 },
];
const MAT_GLOSSY = { receive: 0.8, gloss: 0.08 }, MAT_MATTE = { receive: 1, gloss: 0 }, MAT_CAP = { receive: 0.9, gloss: 0.6 };

/** @param {PixelBuf} pb @param {typeof BALLS[number]} b */
function paintBall(pb, b) {
  pb.brush({ occ: OCC_CAST, mat: b.kind === 'glossy' ? MAT_GLOSSY : MAT_MATTE, emis: 0 });
  for (let y = Math.floor(b.y - b.r); y <= b.y + b.r; y++) for (let x = Math.floor(b.x - b.r); x <= b.x + b.r; x++) {
    const nx = (x + 0.5 - b.x) / b.r, ny = (y + 0.5 - b.y) / b.r, d2 = nx * nx + ny * ny;
    if (d2 > 1) continue;
    const nz = Math.sqrt(1 - d2);
    let c = b.base, e = 0;
    if (b.kind === 'glossy') {
      // 유광 볼: 둘레 방이 비친다. 왼쪽 위 밝음 → 오른쪽 아래 어두움 4단, 가장자리 어두운 테, 왼쪽 위에 작은 창 반사(옅게 빛남)
      const d = nx * 0.55 + ny * 0.83;
      c = d < -0.55 ? b.hi : d < 0.12 ? b.base : d < 0.6 ? mix(b.base, b.lo, 0.5) : b.lo;
      if (d2 > 0.88 && d > -0.3) c = mix(c, b.lo, 0.55);
      const wx = (nx + 0.4) / 0.16, wy = (ny + 0.46) / 0.1;
      if (wx * wx + wy * wy <= 1) { c = mix(b.hi, 0xfff2d8, 0.6); e = 46; }
    }
    pb.brush({ emis: e });
    dot(pb, x, y, c, nx * 0.98, ny * 0.98, ZB.ball - 0.02 * nz);
  }
  pb.brush({ emis: 0 });
  // 금속 뚜껑 (세로 골) + 고리
  const cw = Math.round(b.r * 0.3), ch = Math.max(5, Math.round(b.r * 0.13)), top = Math.round(b.y - b.r * Math.sqrt(1 - Math.pow(cw / b.r, 2))) - ch + 2;
  pb.brush({ occ: OCC_CAST, mat: MAT_CAP });
  for (let y = top; y < top + ch + 1; y++) for (let x = Math.round(b.x - cw); x <= b.x + cw; x++) {
    const u = (x + 0.5 - b.x) / (cw + 0.5), v = (y - top) / ch;
    if (y === top && Math.abs(u) > 0.8) continue;
    const ridge = ((x - Math.round(b.x - cw)) % 3) - 1;                   // 골마다 -1 0 +1 → 빛이 골을 따라 갈린다
    const c = y === top + ch ? 0x6a5226 : v < 0.25 ? 0xb89848 : (x + y) % 5 === 0 ? 0x8c6e30 : 0xa8883c;
    dot(pb, x, y, c, u * 0.7 + ridge * 0.25, v < 0.3 ? -0.5 : 0.1, ZB.cap);
  }
  pb.brush({ occ: 0, mat: MAT_CAP });
  const lx = Math.round(b.x), ly = top - 1;
  for (let k = 0; k < 4; k++) { dot(pb, lx - 2 + (k > 1 ? 4 : 0), ly - (k % 2) - 1, 0x9a8a60, k > 1 ? 0.6 : -0.6, -0.2, ZB.cap); }   // 고리 고리
  dot(pb, lx - 1, ly - 3, 0x9a8a60, -0.3, -0.6, ZB.cap); dot(pb, lx + 1, ly - 3, 0x9a8a60, 0.3, -0.6, ZB.cap); dot(pb, lx, ly - 4, 0xa89868, 0, -0.8, ZB.cap);
  for (let k = 5; k < b.hook; k++) dot(pb, lx + Math.round(Math.sin(k * 0.12) * 1.2), ly - k, 0x8a7c58, 0.5, 0, ZB.cap + 0.01);   // 걸이 철사 (가지까지)
  pb.brush({ mat: null });
}

// =====================================================================================================
// 솔잎 가지. 줄기를 따라 한 걸음(1.2도트)마다 솔잎 4개가 줄기 둘레로 비스듬히 나고, 끝과 곁가지 끝은 둥근 다발(별처럼 퍼짐)
/** @typedef {{ pts: number[][], seed: number, len?: number, frost?: number, layer?: 'play'|'mid', front?: number }} Branch */
/** @type {Branch[]} */
export const BRANCHES = [
  { pts: [[-12, 196], [90, 172], [200, 150], [300, 128], [400, 112], [478, 104]], seed: 1, len: 1.15, front: 0.35 },   // 가운데를 가로지르는 큰 가지 (샴페인 볼이 매달림)
  { pts: [[-12, 52], [70, 44], [160, 34], [250, 28]], seed: 2, len: 1.0 },                                      // 왼쪽 위 (금 볼)
  { pts: [[652, 150], [590, 128], [520, 96], [452, 60], [410, 40]], seed: 3, len: 1.05, front: 0.25 },          // 오른쪽 위
  { pts: [[-12, 330], [70, 316], [160, 300], [246, 288]], seed: 4, len: 1.1, front: 0.3 },                       // 왼쪽 아래
  { pts: [[652, 262], [590, 270], [520, 284], [450, 300]], seed: 5, len: 0.95 },                                // 오른쪽 아래
  { pts: [[190, 372], [260, 350], [330, 338], [400, 330]], seed: 6, len: 0.9, frost: 1 },                       // 아래 가운데 (끝이 하얀 다발)
  { pts: [[262, -10], [280, 20], [310, 48], [350, 64]], seed: 7, len: 0.8 },                                    // 위 가운데 (아래로 늘어짐)
  { pts: [[652, 210], [604, 206], [560, 196]], seed: 8, len: 0.85, frost: 0.6 },                                // 오른쪽 가운데 짧은 끝
  { pts: [[-12, 250], [30, 246], [70, 236]], seed: 9, len: 0.8 },                                               // 왼쪽 가운데 짧은 끝
  // v1.2 ("나뭇잎을 더 풍성하게"): 빈 곳을 메우는 앞 가지
  { pts: [[-12, 268], [60, 258], [140, 244], [214, 236]], seed: 10, len: 0.95, front: 0.2 },                   // 왼쪽 가운데 (금 볼 아래)
  { pts: [[446, -10], [430, 18], [396, 42], [352, 54]], seed: 11, len: 0.85 },                                // 위 가운데 오른쪽 (아래로 늘어짐)
  { pts: [[652, 182], [614, 170], [572, 166]], seed: 12, len: 0.85 },                                           // 오른쪽 가운데 짧은 끝
  { pts: [[548, 372], [506, 352], [458, 344], [414, 348]], seed: 13, len: 0.9 },                               // 아래 오른쪽 (주황 볼 옆)
  // 뒤 가지 (흐린 층)
  { pts: [[-12, 120], [100, 96], [220, 80], [330, 90], [420, 84]], seed: 21, len: 1.2, layer: 'mid' },
  { pts: [[652, 20], [560, 30], [470, 14]], seed: 22, len: 1.1, layer: 'mid' },
  { pts: [[-12, 268], [120, 240], [230, 222], [270, 200]], seed: 23, len: 1.2, layer: 'mid' },
  { pts: [[652, 330], [560, 306], [480, 252], [440, 214]], seed: 24, len: 1.2, layer: 'mid' },
  { pts: [[430, 372], [460, 330], [470, 280]], seed: 25, len: 1.0, layer: 'mid' },
  { pts: [[120, 372], [150, 340], [200, 320]], seed: 26, len: 1.0, layer: 'mid' },
  { pts: [[652, 110], [600, 150], [530, 170]], seed: 27, len: 1.0, layer: 'mid' },
  { pts: [[200, -10], [180, 30], [150, 56]], seed: 28, len: 0.9, layer: 'mid' },
  { pts: [[-12, 190], [80, 176], [170, 168]], seed: 29, len: 1.1, layer: 'mid' },
  { pts: [[300, 372], [330, 320], [380, 290], [420, 270]], seed: 30, len: 1.1, layer: 'mid' },
  { pts: [[652, 240], [590, 236], [520, 226]], seed: 31, len: 1.0, layer: 'mid' },
  { pts: [[-12, 340], [60, 330], [110, 312]], seed: 32, len: 1.0, layer: 'mid' },
  { pts: [[360, -10], [380, 30], [420, 56], [470, 70]], seed: 33, len: 1.0, layer: 'mid' },
  { pts: [[250, 160], [210, 190], [180, 230]], seed: 34, len: 0.9, layer: 'mid' },
  { pts: [[-12, 20], [60, 14], [130, 2]], seed: 35, len: 1.0, layer: 'mid' },
  { pts: [[90, 372], [130, 330], [190, 290], [250, 270]], seed: 36, len: 1.1, layer: 'mid' },
  { pts: [[240, 372], [250, 330], [280, 300]], seed: 37, len: 1.0, layer: 'mid' },
  { pts: [[240, 120], [300, 140], [350, 150], [400, 160]], seed: 40, len: 0.9, layer: 'mid' },
  { pts: [[-12, 70], [40, 90], [90, 110]], seed: 41, len: 0.9, layer: 'mid' },
  { pts: [[652, 290], [610, 300], [560, 320]], seed: 42, len: 1.0, layer: 'mid' },
  { pts: [[400, 372], [390, 330], [400, 300]], seed: 43, len: 0.9, layer: 'mid' },
];

/** 꺾은선 위를 고르게 걷는다 @param {number[][]} pts @param {number} step */
function walk(pts, step) {
  /** @type {{x:number,y:number,tx:number,ty:number,s:number}[]} */ const out = [];
  let total = 0; const segs = [];
  for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(L); total += L; }
  for (let s = 0; s <= total; s += step) {
    let a = s, i = 0; while (i < segs.length - 1 && a > segs[i]) { a -= segs[i]; i++; }
    const p = pts[i], q = pts[i + 1], f = a / segs[i];
    // 꺾인 곳을 부드럽게: 앞뒤 구간 방향을 섞는다
    const tx0 = (q[0] - p[0]) / segs[i], ty0 = (q[1] - p[1]) / segs[i];
    out.push({ x: p[0] + (q[0] - p[0]) * f, y: p[1] + (q[1] - p[1]) * f, tx: tx0, ty: ty0, s: s / total });
  }
  return out;
}

/**
 * 솔잎 가지 하나 = 병솔처럼 줄기 둘레로 솔잎이 빽빽이 난 원통. 솔잎마다 줄기 둘레의 각(φ)이 있어 앞을 보는 것은 길게,
 * 옆·뒤를 보는 것은 짧게 보인다. 면 방향은 솔잎 하나하나가 아니라 원통의 둥근 면(줄기에서 떨어진 쪽)을 따른다 →
 * 위쪽(빛 쪽) 솔잎은 밝고 아래쪽은 그늘, 한 가지가 덩어리로 읽힌다. 뒤쪽 솔잎은 ao(가림)를 받아 속이 어둡다.
 * @param {PixelBuf} pb @param {Branch} br
 */
function paintBranch(pb, br) {
  const R = rng(br.seed * 977), mid = br.layer === 'mid', k = br.len ?? 1;
  const G = mid ? MIDN : NEEDLE, RB = 24 * k;                               // RB: 병솔 반지름(도트)
  const pts = walk(br.pts, mid ? 1.6 : 1.2), front = br.front ?? 0.15;
  const nd = (/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ ax, /** @type {number} */ ay, /** @type {number} */ dx, /** @type {number} */ dy, /** @type {number} */ len, /** @type {number} */ bend, /** @type {number[]} */ ramp, /** @type {number} */ tip, /** @type {number} */ z, /** @type {number} */ ao) => {
    const px = -ay, py = ax;                                               // 줄기에 수직
    for (let s = 0; s < len; s++) {
      const f = s / len, x = x0 + dx * s + px * bend * f * f * 3, y = y0 + dy * s + py * bend * f * f * 3;
      const a = clamp(((x - x0) * px + (y - y0) * py) / RB, -1, 1);       // 줄기에서 옆으로 떨어진 정도 (-1 … 1)
      const c = f < 0.18 ? ramp[0] : f < 0.8 || !tip ? ramp[1] : tip;
      pb.brush({ ao: Math.round(ao * (1 - 0.6 * Math.abs(a))) });
      dot(pb, x, y, c, px * a * 0.8 + ax * 0.15 * f, py * a * 0.8 + ay * 0.15 * f - 0.1, z);
    }
  };
  const ramps = mid ? [[G[0], G[1]], [G[1], G[2]], [G[1], G[3]], [G[0], G[2]], [G[2], G[4]]] : [[G[1], G[3]], [G[2], G[4]], [G[3], G[5]], [G[2], G[5]], [G[3], G[6]], [G[1], G[4]]];
  pts.forEach((p) => {
    const tipEnd = sstepLocal(0.85, 1, p.s);
    for (let j = 0; j < (mid ? 3 : 4); j++) {                                   // v1.2: 한 걸음에 솔잎 4개(뒤 가지 3개), 전엔 3·2
      const side = R() < 0.5 ? -1 : 1, th = (0.35 + 1.05 * R()) * side;       // 줄기 방향에서 벌어진 각 (앞쪽으로 비스듬히)
      const phi = R() * TAU, fwd = Math.sin(phi);                              // 줄기 둘레의 각: + 앞(보는 사람 쪽), − 뒤
      const ca = Math.cos(th), sa = Math.sin(th), dx = p.tx * ca - p.ty * sa, dy = p.tx * sa + p.ty * ca;
      const len = Math.round((15 + 13 * R()) * k * (0.45 + 0.55 * Math.abs(Math.cos(phi))) * (1 - 0.35 * tipEnd) * (mid ? 1.05 : 1));
      if (len < 3) continue;
      const ramp = ramps[Math.floor(R() * ramps.length)];
      const frost = !mid && br.frost && R() < br.frost * (0.3 + 0.7 * p.s) ? FROST[Math.floor(R() * 3)] : 0;
      const z = mid ? ZB.mid : fwd > 0.55 && R() < front * 2 ? ZB.needleFront : fwd > -0.2 ? ZB.needle : ZB.needleBack;
      nd(p.x, p.y, p.tx, p.ty, dx, dy, len, (R() - 0.4) * 0.8, ramp, frost, z, mid ? 0 : fwd < 0 ? 150 : 40);
    }
  });
  pb.brush({ ao: 0 });
  // 줄기 (2도트, 속 주황 갈색이 군데군데 보인다) — 앞 솔잎보다 뒤
  for (const p of walk(br.pts, 1)) {
    if (p.s > 0.94) continue;
    const px = -p.ty, py = p.tx;
    for (const w of [0, 1]) {
      const c = mid ? G[0] : hash(Math.round(p.s * 400), br.seed) > 0.7 ? TWIG[2] : w ? TWIG[0] : TWIG[1];
      dot(pb, p.x + px * w, p.y + py * w, c, px * (w ? 0.5 : -0.5), py * (w ? 0.5 : -0.5), mid ? ZB.mid : ZB.twig);
    }
  }
  // 끝 다발: 별처럼 퍼진 솔잎 (사진의 둥근 끝)
  const e = br.pts[br.pts.length - 1], q = br.pts[br.pts.length - 2], L = Math.hypot(e[0] - q[0], e[1] - q[1]), tx = (e[0] - q[0]) / L, ty = (e[1] - q[1]) / L;
  const nTip = mid ? 34 : 58;
  for (let j = 0; j < nTip; j++) {
    const ang = (j / (nTip - 1) - 0.5) * 3.0 + (R() - 0.5) * 0.12, ca = Math.cos(ang), sa = Math.sin(ang);
    const dx = tx * ca - ty * sa, dy = tx * sa + ty * ca, len = Math.round((14 + 11 * R()) * k * (1 - 0.3 * Math.abs(ang) / 1.5));
    const ramp = ramps[Math.floor(R() * ramps.length)];
    const frost = !mid && br.frost && R() < br.frost ? FROST[1 + Math.floor(R() * 2)] : 0;
    nd(e[0] - tx * 5, e[1] - ty * 5, tx, ty, dx, dy, len, 0, ramp, frost, mid ? ZB.mid : R() < 0.4 ? ZB.needleFront : ZB.needle, 0);
  }
  // 곁가지 다발 (v1.2): 줄기 양옆으로 짧은 곁가지가 나고, 그 끝에 둥글게 퍼진 솔잎 덩어리(사진의 솜방울 같은 다발).
  // 앞 가지는 가지 길이 80도트마다 하나, 뒤 가지는 120도트마다. 다발 가운데는 보는 쪽을, 가장자리는 바깥을 향한다(둥근 면)
  const all = walk(br.pts, 1), total = all.length, every = mid ? 120 : 80;
  for (let at = every * (0.55 + 0.3 * R()); at < total - 30; at += every * (0.8 + 0.4 * R())) {
    const p = all[Math.floor(at)], side = R() < 0.5 ? -1 : 1, off = RB * (0.55 + 0.25 * R());
    const ang = side * (0.9 + 0.35 * R()), ca = Math.cos(ang), sa = Math.sin(ang);
    const ux = p.tx * ca - p.ty * sa, uy = p.tx * sa + p.ty * ca;              // 곁가지 방향 (줄기에서 비스듬히 앞으로)
    const cx = p.x + ux * off, cy = p.y + uy * off;
    for (let s = 0; s < off; s++) dot(pb, p.x + ux * s, p.y + uy * s, mid ? G[0] : TWIG[s % 3 ? 0 : 1], -uy * 0.4, ux * 0.4, mid ? ZB.mid : ZB.twig);
    const n = mid ? 30 : 46, rr = (10 + 6 * R()) * k;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU + (R() - 0.5) * 0.25, dx = Math.cos(a), dy = Math.sin(a);
      const len = Math.round(rr * (0.65 + 0.45 * R())), ramp = ramps[Math.floor(R() * ramps.length)];
      const frost = !mid && br.frost && R() < br.frost * 0.7 ? FROST[1 + Math.floor(R() * 2)] : 0;
      const z = mid ? ZB.mid : dy < 0.2 && R() < 0.45 ? ZB.needleFront : ZB.needle;   // 위쪽 솔잎은 앞으로, 아래쪽은 뒤로 (다발이 둥글게 읽힌다)
      for (let s = 1; s < len; s++) {
        const f = s / len, c = f < 0.2 ? ramp[0] : f < 0.82 || !frost ? ramp[1] : frost;
        pb.brush({ ao: mid ? 0 : dy > 0.3 ? 90 : 0 });
        dot(pb, cx + dx * s, cy + dy * s, c, dx * (0.25 + 0.6 * f), dy * (0.25 + 0.6 * f) - 0.1, z);
      }
    }
    pb.brush({ ao: 0 });
  }
}
const sstepLocal = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// =====================================================================================================
// 전선 5줄 (층층이) + 노란 전구. 줄 0·2·4 와 1·3 이 번갈아 켜진다 (period.js tierLevel)
export const TIERS = 5;
/** 줄 i 의 받침점: 가지에 걸쳐 처지는 곳 */
function tierAnchors(i) {
  const R = rng(500 + i), y0 = 30 + i * 74, pts = [];
  for (let x = -24, j = 0; x < W + 120; j++) { pts.push([x, y0 + (j % 2 ? 10 : -8) + (R() - 0.5) * 12 - x * 0.05]); x += 96 + 40 * R(); }
  return pts;
}
/** 줄 i 위의 점들 (처짐 포함) → [{x,y,tx,ty}] */
export function tierPath(i) {
  const A = tierAnchors(i), out = [];
  for (let j = 1; j < A.length; j++) {
    const [ax, ay] = A[j - 1], [bx, by] = A[j], L = Math.hypot(bx - ax, by - ay), sag = 0.11 * L;
    for (let s = 0; s < L; s += 0.5) {
      const f = s / L, x = ax + (bx - ax) * f, y = ay + (by - ay) * f + 4 * sag * f * (1 - f);
      out.push({ x, y });
    }
  }
  for (let k = 0; k < out.length; k++) { const a = out[Math.max(0, k - 2)], b = out[Math.min(out.length - 1, k + 2)], L = Math.hypot(b.x - a.x, b.y - a.y) || 1; /** @type {any} */ (out[k]).tx = (b.x - a.x) / L; /** @type {any} */ (out[k]).ty = (b.y - a.y) / L; }
  return /** @type {{x:number,y:number,tx:number,ty:number}[]} */ (out);
}
/** 줄 i 의 x 에서 전선 높이 @param {number} i @param {number} x */
export function wireY(i, x) { const P = tierPath(i); let best = P[0]; for (const p of P) if (Math.abs(p.x - x) < Math.abs(best.x - x)) best = p; return best.y; }

export const BULB = { core: 0xfff6c8, body: 0xffd040, off: 0x6a5a2c, emisCore: 230, emisBody: 150 };

/** @param {PixelBuf} pb @returns {{ x:number, y:number, w:number, h:number, tier:number, cx:number, cy:number }[]} */
function paintWires(pb) {
  const bulbs = [];
  pb.brush({ occ: 0, mat: null, emis: 0 });
  for (let i = 0; i < TIERS; i++) {
    const P = tierPath(i), R = rng(900 + i);
    let last = -99, n = 0;
    for (const p of P) dot(pb, p.x, p.y, 0x161a12, -p.ty * 0.5, p.tx * 0.5 - 0.3, ZB.wire);      // 검은 전선 1도트
    // 전구: 줄을 따라 26~34도트마다, 위아래로 번갈아 (조금씩 비스듬히)
    let acc = 0;
    for (let k = 1; k < P.length; k++) {
      acc += Math.hypot(P[k].x - P[k - 1].x, P[k].y - P[k - 1].y);
      if (acc < 26 + (n % 3) * 4) continue;
      acc = 0; n++;
      const p = P[k], side = n % 2 ? -1 : 1, tilt = (R() - 0.5) * 0.9;
      const dx0 = -p.ty * side, dy0 = p.tx * side, dx = dx0 * Math.cos(tilt) - dy0 * Math.sin(tilt), dy = dx0 * Math.sin(tilt) + dy0 * Math.cos(tilt);
      const sx = Math.round(p.x + dx * 1.5), sy = Math.round(p.y + dy * 1.5);
      if (sx < 1 || sy < 1 || sx > W - 2 || sy > H - 2) continue;
      // 소켓 (짙은 초록 2도트)
      pb.brush({ emis: 0 });
      dot(pb, p.x + dx * 0.6, p.y + dy * 0.6, 0x1e2a18, dx * 0.5, dy * 0.5, ZB.bulb + 0.002);
      dot(pb, sx, sy, 0x26341e, dx * 0.5, dy * 0.5, ZB.bulb + 0.002);
      // 전구 알: 길이 3.4 · 너비 2.4 타원, 가운데 1~2도트가 더 밝다
      const cx = p.x + dx * 4.2, cy = p.y + dy * 4.2;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, coreDone = 0;
      const cand = [];
      for (let y = Math.floor(cy - 4); y <= cy + 4; y++) for (let x = Math.floor(cx - 4); x <= cx + 4; x++) {
        const ux = x + 0.5 - cx, uy = y + 0.5 - cy, a = ux * dx + uy * dy, b = -ux * dy + uy * dx;
        const e = (a / 2.9) ** 2 + (b / 1.9) ** 2;
        if (e <= 1) cand.push([x, y, e]);
      }
      cand.sort((u, v) => u[2] - v[2]);
      for (const [x, y, e] of cand) {
        const core = coreDone < 3; coreDone++;
        pb.brush({ emis: core ? BULB.emisCore : BULB.emisBody });
        dot(pb, x, y, core ? BULB.core : BULB.body, 0, 0, ZB.bulb);
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      }
      if (cand.length) bulbs.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, tier: i, cx, cy });
    }
  }
  pb.brush({ emis: 0 });
  return bulbs;
}

// =====================================================================================================
// 빈 곳 메우기 (v1.3, 사용자 "가지가 덮는 면적을 87 %까지"). 가지가 덮는 몫 = 앞·뒤 가지의 솔잎·줄기가 있는 도트 / 전체
// (볼·전선·전구는 세지 않는다). 화면을 20도트 칸으로 나눠, 가지가 가장 덜 덮은 칸에 뒤 가지를 하나씩 더 놓는다(다섯에 하나는 앞 가지).
// 목표에 닿으면 멈춘다. 씨앗이 정해져 있어 늘 같은 그림. (v1.3의 보케 창은 v1.4에서 보케와 함께 뺐다: 사용자 "보케가 오른쪽에 몰려 있는데 차라리 삭제")
export const FILL = { target: 0.87, cell: 20 };
/** @param {PixelBuf} mid @param {PixelBuf} play @param {Uint8Array} more 따로 그린 앞 가지(볼이 걸린 가지)가 덮는 도트 @returns {{ cover: number, added: number }} */
function fillBranches(mid, play, more) {
  const C = FILL.cell, cw = Math.ceil(W / C), ch = Math.ceil(H / C), R = rng(8700);
  const empty = (/** @type {number} */ i) => !mid.aux[i * 4] && !play.aux[i * 4] && !more[i];
  const cover = () => { let n = 0; for (let i = 0; i < W * H; i++) if (!empty(i)) n++; return n / (W * H); };
  let cov = cover(), added = 0;
  while (cov < FILL.target && added < 300) {
    let best = 0, bv = -1;
    for (let cy = 0; cy < ch; cy++) for (let cx = 0; cx < cw; cx++) {
      let e = 0;
      for (let y = cy * C; y < Math.min(H, cy * C + C); y++) for (let x = cx * C; x < Math.min(W, cx * C + C); x++) if (empty(y * W + x)) e++;
      if (e > bv) { bv = e; best = cy * cw + cx; }
    }
    // 그 칸을 지나는 가지: 비스듬한 방향(가까이 본 트리의 가지처럼), 살짝 휜 4점 꺾은선
    const mx = (best % cw) * C + C / 2 + (R() - 0.5) * C, my = Math.floor(best / cw) * C + C / 2 + (R() - 0.5) * C;
    const a = (R() < 0.5 ? -1 : 1) * (0.12 + 0.5 * R()) + (R() < 0.5 ? 0 : Math.PI), L = 80 + 70 * R(), bend = (R() - 0.5) * 24;
    const dx = Math.cos(a), dy = Math.sin(a), pts = [];
    for (let k = 0; k < 4; k++) { const f = k / 3 - 0.5, b = bend * (1 - 4 * f * f); pts.push([mx + dx * L * f - dy * b, my + dy * L * f + dx * b]); }
    const front = added % 5 === 4;
    paintBranch(front ? play : mid, { pts, seed: 100 + added, len: 0.8 + 0.35 * R(), layer: front ? 'play' : 'mid' });
    added++;
    cov = cover();
  }
  return { cover: cov, added };
}

// =====================================================================================================
// 눈송이 장식 3개 (v1.3, 사용자 "스노플레이크 장식이 3개 정도 불규칙하게"): 크기·기울기·자리가 제각각.
// 6갈래 팔, 팔마다 곁가지 두 쌍, 가운데 육각 고리, 팔 끝 작은 마름모. 은빛 유광, 팔의 양쪽 면이 서로 다른 쪽을 봐서(깎은 결정처럼)
// 빛을 받는 쪽과 그늘진 쪽이 갈린다. 볼보다는 뒤, 솔잎보다는 앞. 위 팔 끝에서 가는 은실로 가지에 걸린다.
// 팔 끝·고리의 몇 점은 가까운 전구 줄과 같이 반짝인다(glints에 kind 'flake'로 들어간다)
export const FLAKES = [
  { x: 236, y: 52, r: 16, rot: 0.17, hook: 14 },
  { x: 474, y: 214, r: 21, rot: 0.45, hook: 20 },
  { x: 90, y: 288, r: 15, rot: -0.28, hook: 12 },
];
const FLAKE_C = { body: 0xd6dce2, edge: 0xaab4be, tip: 0xf0f3f5, thread: 0xa2aab2 };
const MAT_FLAKE = { receive: 0.95, gloss: 0.3 };
/** @param {PixelBuf} pb @param {typeof FLAKES[number]} f @param {{cx:number,cy:number,tier:number}[]} bulbs @param {any[]} out */
function paintFlake(pb, f, bulbs, out) {
  const done = new Set();
  const put = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ c, /** @type {number} */ nx, /** @type {number} */ ny) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H || (KEEP && KEEP[y * W + x])) return;    // 전구 자리는 비운다(전구가 보이게)
    done.add(y * W + x);
    dot(pb, x, y, c, nx, ny, ZB.flake);
  };
  /** 선: 가운데 줄 + (굵으면) 양옆 한 줄. 양옆은 면 방향이 반대 → 한쪽은 밝고 한쪽은 그늘 */
  const line = (/** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ wide) => {
    const L = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / L, uy = (y1 - y0) / L, px = -uy, py = ux;
    for (let s = 0; s <= L; s += 0.5) {
      const x = x0 + ux * s, y = y0 + uy * s;
      put(x, y, FLAKE_C.body, ux * 0.15, uy * 0.15);
      if (wide) { put(x + px * 0.9, y + py * 0.9, FLAKE_C.body, px * 0.55, py * 0.55); put(x - px * 0.9, y - py * 0.9, FLAKE_C.edge, -px * 0.55, -py * 0.55); }
    }
  };
  pb.brush({ occ: OCC_CAST, mat: MAT_FLAKE, emis: 0, ao: 0 });
  const r = f.r, wide = r >= 15 ? 1 : 0, spark = [];
  for (let k = 0; k < 6; k++) {
    const a = f.rot + k * Math.PI / 3, ux = Math.cos(a), uy = Math.sin(a);
    line(f.x, f.y, f.x + ux * r, f.y + uy * r, wide);
    for (const [t, l] of [[0.42, 0.34], [0.7, 0.24]]) {
      const bx = f.x + ux * r * t, by = f.y + uy * r * t;
      for (const sd of [-1, 1]) { const b = a + sd * Math.PI / 3; line(bx, by, bx + Math.cos(b) * r * l, by + Math.sin(b) * r * l, 0); }
    }
    // 팔 끝 마름모 (밝은 점)
    const tx = f.x + ux * (r + 1), ty = f.y + uy * (r + 1);
    put(tx, ty, FLAKE_C.tip, ux * 0.6, uy * 0.6);
    put(tx - uy, ty + ux, FLAKE_C.edge, -uy * 0.5, ux * 0.5); put(tx + uy, ty - ux, FLAKE_C.body, uy * 0.5, -ux * 0.5);
    spark.push([Math.round(tx), Math.round(ty)]);
    // 육각 고리
    const a2 = a + Math.PI / 3, rr = r * 0.24;
    line(f.x + ux * rr, f.y + uy * rr, f.x + Math.cos(a2) * rr, f.y + Math.sin(a2) * rr, 0);
  }
  put(f.x, f.y, FLAKE_C.tip, 0, 0);
  // 걸이 은실: 가장 위를 보는 팔 끝에서 위로
  let top = 0, ty = 1e9; for (let k = 0; k < 6; k++) { const y = Math.sin(f.rot + k * Math.PI / 3); if (y < ty) { ty = y; top = k; } }
  const ta = f.rot + top * Math.PI / 3, hx = f.x + Math.cos(ta) * (r + 2), hy = f.y + Math.sin(ta) * (r + 2);
  pb.brush({ occ: 0, mat: null });
  for (let k = 0; k < f.hook; k++) dot(pb, hx + Math.round(Math.sin(k * 0.15) * 0.8), hy - k, FLAKE_C.thread, 0.4, 0, ZB.flake + 0.005);
  // 반짝이는 점: 팔 끝 6개 중 3개 (번갈아), 가장 가까운 전구 줄을 따른다
  let near = bulbs[0], nd = 1e9; for (const u of bulbs) { const d = Math.hypot(u.cx - f.x, u.cy - f.y); if (d < nd) { nd = d; near = u; } }
  spark.forEach(([x, y], k) => {
    if (k % 2 || !done.has(y * W + x)) return;
    pb.brush({ emis: GLINT.emisFar, occ: OCC_CAST, mat: MAT_FLAKE });
    dot(pb, x, y, FLAKE_C.tip, 0, 0, ZB.flake - 0.002);
    out.push({ x, y, w: 1, h: 1, tier: near.tier, kind: 'flake' });
  });
  pb.brush({ emis: 0, occ: 0, mat: null, ao: 0 });
}

// =====================================================================================================
// 뒤: 어두운 방과 흐린 트리 안쪽 (v1.4: 흐린 불빛 원(보케)은 뺐다)
/** 뒤 밝기 바탕 (0~1): 오른쪽 가운데가 밝은 방, 왼쪽은 짙은 트리 속 */
function backField(x, y) {
  const a = 0.6 * Math.exp(-(((x - 640) / 260) ** 2 + ((y - 170) / 200) ** 2));   // v1.4: 오른쪽 밝은 방을 낮춤(가지 틈이 밝은 점으로 튀지 않게)
  const b = 0.55 * Math.exp(-(((x - 300) / 200) ** 2 + ((y - 20) / 120) ** 2));
  const c = 0.35 * Math.exp(-(((x - 120) / 140) ** 2 + ((y - 330) / 90) ** 2));
  return clamp(0.06 + 0.8 * a + b * 0.6 + c * 0.5 + 0.05 * Math.sin(x * 0.02 + y * 0.013));
}
function paintBack() {
  const pb = new PixelBuf(W, H);
  pb.brush({ z: ZB.back, occ: 0, ztest: false, emis: 0 });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // 밝기 띠 (경계는 물결): 색과 색 사이에 반 단계 하나, 바둑 무늬 없음
    const v = backField(x, y) * (BACK.length - 1) + 0.18 * Math.sin(x * 0.035 + y * 0.025) + 0.12 * Math.sin(y * 0.05 - x * 0.02);
    const q = clamp(Math.floor(v * 2) / 2, 0, BACK.length - 1), i = Math.floor(q);
    let c = q > i ? mix(BACK[i], BACK[i + 1], 0.5) : BACK[i];
    // 흐린 트리 안쪽 덩어리: 짙은 초록 얼룩
    const g = Math.sin(x * 0.031 + 1.3 * Math.sin(y * 0.02)) + Math.sin(y * 0.027 + 0.9 * Math.sin(x * 0.017));
    if (g > 1.1) c = mix(c, 0x16211a, 0.5);
    pb.put(x, y, c);
  }
  // 먼 솔잎 다발 (v1.2): 어두운 트리 속에 흐린 솔잎 덩어리. 바탕보다 한 단계 초록, 선 끝은 바탕과 반씩 섞는다(흐림)
  {
    const R = rng(777);
    for (let n = 0; n < 150; n++) {
      const cx = R() * W, cy = R() * H;
      const rr = 9 + 9 * R(), m = 22 + Math.floor(14 * R());
      for (let j = 0; j < m; j++) {
        const a = (j / m) * TAU + (R() - 0.5) * 0.3, dx = Math.cos(a), dy = Math.sin(a), len = rr * (0.6 + 0.4 * R());
        for (let s = 2; s < len; s++) {
          const x = Math.round(cx + dx * s), y = Math.round(cy + dy * s);
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          pb.put(x, y, mix(pb.colorAt(x, y), 0x1f3220, s / len < 0.7 ? 0.5 : 0.25));
        }
      }
    }
  }
  pb.brush({ emis: 0 });
  return pb;
}

// 유광 볼에 비친 전구: 볼 가까이(150도트 안) 전구마다 볼 겉에 작은 빛 점 하나. 그 전구와 같은 줄이라 같이 깜빡인다.
// 반사 점 자리 = 볼 가운데에서 전구 쪽으로 반지름의 0.62배(둥근 거울에 비친 상은 가장자리 쪽으로 눌린다)
export const GLINT = { emisNear: 150, emisFar: 90 };
/** @param {PixelBuf} pb @param {{x:number,y:number,w:number,h:number,tier:number,cx:number,cy:number}[]} bulbs @param {typeof BALLS} [balls] */
function paintGlints(pb, bulbs, balls = BALLS) {
  /** @type {{x:number,y:number,w:number,h:number,tier:number}[]} */ const out = [];
  const taken = new Set();
  for (const b of bulbs) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) taken.add(y * W + x);
  for (const ball of balls) {
    if (ball.kind !== 'glossy') continue;
    const near = bulbs.map((u) => ({ u, d: Math.hypot(u.cx - ball.x, u.cy - ball.y) })).filter((o) => o.d > ball.r * 0.9 && o.d < 150).sort((a, c) => a.d - c.d).slice(0, 7);
    for (const { u, d } of near) {
      const ux = (u.cx - ball.x) / d, uy = (u.cy - ball.y) / d, k = 0.62 - 0.12 * clamp((d - 60) / 90);
      const x = Math.round(ball.x + ux * ball.r * k), y = Math.round(ball.y + uy * ball.r * k);
      if (taken.has(y * W + x)) continue;
      const big = d < 95, px = big ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]];
      if (px.some(([a, c]) => taken.has((y + c) * W + x + a))) continue;
      pb.brush({ emis: big ? GLINT.emisNear : GLINT.emisFar, occ: OCC_CAST, mat: MAT_GLOSSY });
      for (const [a, c] of px) { dot(pb, x + a, y + c, mix(ball.hi, 0xfff4d0, 0.7), ux * 0.9, uy * 0.9, ZB.ball - 0.03); taken.add((y + c) * W + x + a); }
      out.push({ x, y, w: big ? 2 : 1, h: big ? 2 : 1, tier: u.tier });
    }
  }
  pb.brush({ emis: 0, occ: 0, mat: null });
  return out;
}

// =====================================================================================================
// 끌어서 튕기는 장식 (v1.4, 사용자 "볼 오너먼트를 터치한 채 아래로 끌었다 놓으면 볼과 그걸 건 나무줄기가 탄성으로 튀어 오르게").
// 볼마다 걸린 가지를 정했다(볼 걸이 끝이 닿는 줄기). 볼·뚜껑·걸이·볼 반사, 그 볼이 걸린 가지, 그 가지에 걸린 눈송이는 play에 굽지 않고
// 따로 그려 두었다가(위아래 여백 있는 긴 버퍼 → 도트 목록) orn 층에 지금 자리로 찍는다(stampOrn, 움직임은 orn.js).
// 볼이 D도트 내려가면 그 가지는 밑동(pin, 화면 밖)에서 0, 볼 걸린 곳에서 D, 그 너머 끝 쪽은 곧게 조금 더(최대 1.35배) 내려간다.
// 세로 줄마다 통째로 옮긴다(도트가 찢어지지 않는다: 이웃 줄 차이는 D 34에서도 가장 가파른 곳 0.42도트)
// SWING 순서 = BALLS 순서 (D[i]는 BALLS[i]의 것)
/** @typedef {{ ball: string, branch: number, pin: number, flakes?: number[] }} Swing */
/** @type {Swing[]} */
export const SWING = [
  { ball: 'gold', branch: 2, pin: -40, flakes: [0] },        // 왼쪽 위 가지(밑동은 화면 왼쪽 밖) + 같은 가지에 걸린 눈송이
  { ball: 'copper', branch: 0, pin: 0 },                     // 걸린 가지가 화면 위 밖: 볼과 걸이만 내려간다(걸이 위끝은 여백까지 그려 둠)
  { ball: 'champagne', branch: 1, pin: -60 },                // 가운데를 가로지르는 큰 가지
  { ball: 'orange', branch: 5, pin: 712 },                   // 오른쪽 아래 가지(밑동은 화면 오른쪽 밖)
];
SWING.forEach((w, i) => { if (BALLS[i].id !== w.ball) throw new Error('SWING 순서가 BALLS와 다름'); });
/** 가지가 내려가는 몫 (볼 걸린 곳 = 1): 밑동 → 걸린 곳은 u^1.5 (밑동 쪽이 덜 휜다), 그 너머는 곧게 조금 더 @param {Swing} w @param {number} x */
export function bend(w, x) {
  const hx = BALLS[SWING.indexOf(w)].x, u = (x - w.pin) / (hx - w.pin);
  return u <= 0 ? 0 : u <= 1 ? u ** 1.5 : Math.min(1.35, 1 + 0.35 * (u - 1));
}

// 볼 그늘: 왼쪽 위 방 불빛 → 볼 오른쪽 아래 솔잎·가지에 둥근 그늘(ao, 가장자리 6도트 동안 옅어짐). 볼이 가지에서 떨어져 앞에 떠 보인다.
// v1.3은 굽기에 박았지만 v1.4는 볼이 움직이므로 지금 자리로 계산한다(그늘도 볼을 따라감). 볼·뚜껑·눈송이·전구 알에는 얹지 않는다
export const SHADE = { dx: 5, dy: 7, pad: 1, fade: 6, v: 170 };
const ZB_FLAKE = zToByte(ZB.flake), ZB_BULB = zToByte(ZB.bulb);
/** (x, y) 도트의 볼 그늘 (0~170) @param {number} x @param {number} y @param {ArrayLike<number>} Dr 볼마다 내려간 도트(정수) */
export function shadeAt(x, y, Dr) {
  let v = 0;
  for (let j = 0; j < BALLS.length; j++) {
    const b = BALLS[j], R0 = b.r + SHADE.pad, R1 = R0 + SHADE.fade;
    const ex = x + 0.5 - (b.x + SHADE.dx), ey = y + 0.5 - (b.y + SHADE.dy + Dr[j]);
    if (ex > R1 || ex < -R1 || ey > R1 || ey < -R1) continue;
    const d = Math.hypot(ex, ey), s = d <= R0 ? SHADE.v : d < R1 ? Math.round(SHADE.v * (1 - (d - R0) / (R1 - R0))) : 0;
    if (s > v) v = s;
  }
  return v;
}
/** 볼 j가 D1 → D2로 움직일 때 그늘이 바뀌는 사각형 @param {number} j @param {number} d1 @param {number} d2 */
export function shadeRect(j, d1, d2) {
  const b = BALLS[j], R1 = b.r + SHADE.pad + SHADE.fade + 1;
  return { x0: b.x + SHADE.dx - R1, x1: b.x + SHADE.dx + R1 + 1, y0: b.y + SHADE.dy + Math.min(d1, d2) - R1, y1: b.y + SHADE.dy + Math.max(d1, d2) + R1 + 1 };
}
/** 굽힌 층(mid·play)의 ao를 바탕 ao + 지금 볼 그늘로 다시 쓴다 @param {PixelBuf} pb @param {Uint8Array} base @param {{x0:number,y0:number,x1:number,y1:number}} r @param {ArrayLike<number>} Dr */
export function applyShade(pb, base, r, Dr) {
  const m = pb.needMat(), x0 = Math.max(0, r.x0), x1 = Math.min(W, r.x1), y0 = Math.max(0, r.y0), y1 = Math.min(H, r.y1);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * W + x, z = pb.aux[i * 4];
    let v = base[i];
    if (z > ZB_FLAKE && z !== ZB_BULB) { const s = shadeAt(x, y, Dr); if (s > v) v = s; }
    m[i * 2 + 1] = v;
  }
}

/**
 * 움직이는 장식 하나 = 도트 목록. kind 'bend': 세로 줄마다 D × bend(x) · 'rigid': 통째로 D × s
 * @typedef {{ sw: number, kind: 'bend'|'rigid', s: number, fmax: number, n: number, x: Int16Array, y: Int16Array, alb: Uint8Array, aux: Uint8Array, mat: Uint8Array,
 *   tier: Int8Array, tiers: number[], x0: number, y0: number, x1: number, y1: number }} Elem
 */
const tallBuf = () => new PixelBuf(W, H + PAD.top + PAD.bottom);
/** @param {PixelBuf} pb @param {number} sw @param {'bend'|'rigid'} kind @param {number} s @param {{x:number,y:number,w:number,h:number,tier:number}[]} gl 반사 점(줄마다 깜빡임) @returns {Elem} */
function toElem(pb, sw, kind, s, gl) {
  const N = pb.w * pb.h; let n = 0;
  for (let i = 0; i < N; i++) if (pb.aux[i * 4]) n++;
  /** @type {Elem} */
  const e = { sw, kind, s, fmax: s, n, x: new Int16Array(n), y: new Int16Array(n), alb: new Uint8Array(n * 4), aux: new Uint8Array(n * 4), mat: new Uint8Array(n * 2),
    tier: new Int8Array(n).fill(-1), tiers: [], x0: W, y0: 1e4, x1: -1, y1: -1e4 };
  const m = pb.mat;
  for (let by = 0, k = 0; by < pb.h; by++) for (let x = 0; x < W; x++) {
    const i = by * W + x;
    if (!pb.aux[i * 4]) continue;
    const y = by - PAD.top;
    e.x[k] = x; e.y[k] = y;
    for (let c = 0; c < 4; c++) { e.alb[k * 4 + c] = pb.albedo[i * 4 + c]; e.aux[k * 4 + c] = pb.aux[i * 4 + c]; }
    if (m) { e.mat[k * 2] = m[i * 2]; e.mat[k * 2 + 1] = m[i * 2 + 1]; }
    if (pb.aux[i * 4 + 1]) for (const g of gl) if (x >= g.x && x < g.x + g.w && y >= g.y && y < g.y + g.h) { e.tier[k] = g.tier; if (!e.tiers.includes(g.tier)) e.tiers.push(g.tier); }
    if (x < e.x0) e.x0 = x; if (x > e.x1) e.x1 = x; if (y < e.y0) e.y0 = y; if (y > e.y1) e.y1 = y;
    k++;
  }
  if (kind === 'bend') { e.fmax = 0; for (let x = e.x0; x <= e.x1; x++) e.fmax = Math.max(e.fmax, bend(SWING[sw], x)); }
  return e;
}
/** 장식 e가 D만큼 내려갔을 때 차지하는 사각형 @param {Elem} e @param {number} d */
export function elemRect(e, d) {
  if (e.kind === 'rigid') { const o = Math.round(d * e.s); return { x0: e.x0, x1: e.x1 + 1, y0: e.y0 + o, y1: e.y1 + 1 + o }; }
  const o = Math.round(d * e.fmax);                                        // 줄마다 0(밑동) … d × fmax
  return { x0: e.x0, x1: e.x1 + 1, y0: e.y0 + Math.min(0, o), y1: e.y1 + 1 + Math.max(0, o) };
}
const OFF = new Int16Array(W);
/**
 * 움직이는 장식을 지금 자리로 찍는다 (사각형 r 안만 지우고 다시, 깊이 시험: 가까운 것이 남는다)
 * @param {PixelBuf} dst orn 층 (W×H) @param {Elem[]} elems @param {ArrayLike<number>} D 볼마다 내려간 도트(실수)
 * @param {ArrayLike<number>} st 줄마다 볼 반사 세기 단계 (0~6) @param {{x0:number,y0:number,x1:number,y1:number}} r
 */
export function stampOrn(dst, elems, D, st, r) {
  const x0 = Math.max(0, r.x0), x1 = Math.min(W, r.x1), y0 = Math.max(0, r.y0), y1 = Math.min(H, r.y1);
  if (x1 <= x0 || y1 <= y0) return;
  const A = dst.albedo, U = dst.aux, M = dst.needMat(), Dr = Array.from(D, (d) => Math.round(d));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = y * W + x;
    A[i * 4] = A[i * 4 + 1] = A[i * 4 + 2] = A[i * 4 + 3] = 0; U[i * 4] = U[i * 4 + 1] = 0; U[i * 4 + 2] = U[i * 4 + 3] = 128; M[i * 2] = M[i * 2 + 1] = 0;
  }
  for (const e of elems) {
    const d = D[e.sw], q = elemRect(e, d);
    if (q.x1 <= x0 || q.x0 >= x1 || q.y1 <= y0 || q.y0 >= y1) continue;
    if (e.kind === 'bend') { const w = SWING[e.sw]; for (let x = e.x0; x <= e.x1; x++) OFF[x] = Math.round(d * bend(w, x)); }
    else { const o = Math.round(d * e.s); for (let x = e.x0; x <= e.x1; x++) OFF[x] = o; }
    for (let k = 0; k < e.n; k++) {
      const x = e.x[k]; if (x < x0 || x >= x1) continue;
      const y = e.y[k] + OFF[x]; if (y < y0 || y >= y1) continue;
      const i = y * W + x, p = i * 4, z = e.aux[k * 4], dz = U[p];
      if (dz !== 0 && dz < z) continue;
      A[p] = e.alb[k * 4]; A[p + 1] = e.alb[k * 4 + 1]; A[p + 2] = e.alb[k * 4 + 2]; A[p + 3] = e.alb[k * 4 + 3];
      const t = e.tier[k];
      U[p] = z; U[p + 1] = t >= 0 ? Math.round(e.aux[k * 4 + 1] * st[t] / 6) : e.aux[k * 4 + 1]; U[p + 2] = e.aux[k * 4 + 2]; U[p + 3] = e.aux[k * 4 + 3];
      let ao = e.mat[k * 2 + 1];
      if (z > ZB_FLAKE && z !== ZB_BULB) { const s = shadeAt(x, y, Dr); if (s > ao) ao = s; }
      M[i * 2] = e.mat[k * 2]; M[i * 2 + 1] = ao;
    }
  }
}

/** 모든 층을 굽는다 */
export function bakeTree() {
  // 전구 자리를 먼저 잰다(빈 버퍼에 전선만 그려 본다): 전구 알 둘레 1도트까지
  KEEP = new Uint8Array(W * H);
  for (const u of paintWires(new PixelBuf(W, H))) for (let y = u.y - 1; y <= u.y + u.h; y++) for (let x = u.x - 1; x <= u.x + u.w; x++) if (x >= 0 && y >= 0 && x < W && y < H) KEEP[y * W + x] = 1;
  const back = paintBack();
  const mid = new PixelBuf(W, H);
  mid.brush({ z: ZB.mid, occ: 0 });
  for (const br of BRANCHES) if (br.layer === 'mid') paintBranch(mid, br);
  const host = new Set(SWING.map((w) => w.branch).filter((b) => b > 0));
  const play = new PixelBuf(W, H);
  play.brush({ z: ZB.needle, occ: 0 });
  for (const br of BRANCHES) if (br.layer !== 'mid' && !host.has(br.seed)) paintBranch(play, br);
  // 볼이 걸린 가지 3개: 따로 (긴 버퍼)
  /** @type {Elem[]} */ const elems = [];
  OY = PAD.top;
  SWING.forEach((w, i) => {
    if (!w.branch) return;
    const pb = tallBuf(); pb.brush({ z: ZB.needle, occ: 0 });
    paintBranch(pb, /** @type {Branch} */ (BRANCHES.find((b) => b.seed === w.branch)));
    elems.push(toElem(pb, i, 'bend', 1, []));
  });
  OY = 0;
  const hostMask = new Uint8Array(W * H);
  for (const e of elems) for (let k = 0; k < e.n; k++) if (e.y[k] >= 0 && e.y[k] < H) hostMask[e.y[k] * W + e.x[k]] = 1;
  const fill = fillBranches(mid, play, hostMask);
  const bulbs = paintWires(play);
  // 볼(+ 볼 반사)과 그 가지의 눈송이: 따로. 나머지 눈송이 2개는 play에
  const glints = [];
  OY = PAD.top;
  SWING.forEach((w, i) => {
    const pb = tallBuf(), ball = BALLS[i];
    paintBall(pb, w.branch ? ball : { ...ball, hook: ball.hook + PAD.top });   // 가지가 화면 밖인 볼: 걸이를 위 여백 끝까지 (내려가도 걸이 끝이 안 보이게)
    const gl = paintGlints(pb, bulbs, [ball]);
    for (const g of gl) glints.push({ ...g, kind: 'ball', moving: true });
    elems.push(toElem(pb, i, 'rigid', 1, gl));
    for (const fi of w.flakes ?? []) {
      const fb = tallBuf(), fg = /** @type {any[]} */ ([]);
      paintFlake(fb, FLAKES[fi], bulbs, fg);
      for (const g of fg) glints.push({ ...g, moving: true });
      elems.push(toElem(fb, i, 'rigid', bend(w, FLAKES[fi].x), fg));
    }
  });
  OY = 0;
  const still = /** @type {any[]} */ ([]);
  const moved = new Set(SWING.flatMap((w) => w.flakes ?? []));
  FLAKES.forEach((f, fi) => { if (!moved.has(fi)) paintFlake(play, f, bulbs, still); });
  for (const g of still) glints.push(g);
  // 바탕 ao를 남겨 두고(그늘을 뺀 값), 볼이 제자리일 때 그늘을 얹는다
  const aoBase = { mid: new Uint8Array(W * H), play: new Uint8Array(W * H) };
  for (const [pb, base] of /** @type {[PixelBuf, Uint8Array][]} */ ([[mid, aoBase.mid], [play, aoBase.play]])) { const m = pb.needMat(); for (let i = 0; i < W * H; i++) base[i] = m[i * 2 + 1]; }
  const D0 = new Array(BALLS.length).fill(0);
  for (let j = 0; j < BALLS.length; j++) { const r = shadeRect(j, 0, 0); applyShade(mid, aoBase.mid, r, D0); applyShade(play, aoBase.play, r, D0); }
  // 움직이는 장식의 제자리 그림 (orn 층의 처음 모습)
  const orn = new PixelBuf(W, H); orn.needMat();
  stampOrn(orn, elems, D0, new Array(TIERS).fill(6), { x0: 0, y0: 0, x1: W, y1: H });
  let open = 0; for (let i = 0; i < W * H; i++) if (!play.aux[i * 4] && !mid.aux[i * 4] && !orn.aux[i * 4]) open++;
  return { back, mid, play, orn, elems, aoBase, bulbs, glints, glintsStill: still, stats: { branchCover: fill.cover, fillBranches: fill.added, backOpen: open / (W * H) } };
}
