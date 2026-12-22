// @ts-check
// 크리스마스 트리 가까이: 흐린 뒤 불빛(보케) · 뒤 가지 · 앞 가지(솔잎) · 장식 볼 4개 · 전선 5줄과 노란 전구.
// 색은 빛을 받기 전의 재질 색(albedo)이고, 도트마다 면 방향(normal)과 깊이(z)를 적어 둔다. 밝고 어두움은 엔진이 계산한다.
// 사진은 붙이지 않는다(배치·색 분위기만 잰 값): 모든 도트는 아래 식으로 그린다.
import { PixelBuf, OCC_CAST } from './engine/pixelcore.js';
import { W, H, TAU, clamp, hash, rng, mix } from './period.js';

// ---- 깊이 (작을수록 앞) ----
export const ZB = { back: 0.93, mid: 0.565, needleBack: 0.52, twig: 0.51, needle: 0.50, wire: 0.47, bulb: 0.465, needleFront: 0.46, ball: 0.43, cap: 0.405 };

// ---- 색 ----
const NEEDLE = [0x142414, 0x1b2f1a, 0x223b20, 0x2c4828, 0x385632, 0x48663c, 0x5c7a4c];   // 솔잎 (어두움 → 밝음)
const FROST = [0x8f9c7c, 0xb3bc9e, 0xd0d4bc];                                              // 끝이 하얀 솔잎
const TWIG = [0x3a2c1a, 0x55401f, 0x7a5326];                                               // 가지 (속 주황 갈색)
const MIDN = [0x172317, 0x1d2c1b, 0x243620, 0x2d4126, 0x37492b];                           // 뒤 가지 (흐림, 대비 작게. v1.2: 한 단계 밝게)
const BACK = [0x0c0f0a, 0x11150d, 0x171c10, 0x1e2313, 0x272a17, 0x33321b, 0x423d21, 0x554a28, 0x6c5a31];   // 뒤 어둠 → 따뜻한 빛
export const SWATCH = { needle: NEEDLE[4], back: BACK[3] };

/** 전구 자리(굽기 전에 미리 잰다): 여기서는 앞 솔잎(needleFront)을 전구 뒤로 보내 깜빡임이 가려지지 않게 한다 @type {Uint8Array|null} */
let KEEP = null;
/** 도트 하나 (면 방향·깊이 함께) @param {PixelBuf} pb */
function dot(pb, x, y, c, nx = 0, ny = 0, z = /** @type {number|undefined} */ (undefined)) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const b = /** @type {any} */ ({ nx: clamp(nx, -1, 1), ny: clamp(ny, -1, 1) });
  if (z !== undefined) b.z = z === ZB.needleFront && KEEP && KEEP[y * W + x] ? ZB.needle : z;
  pb.brush(b); pb.put(x, y, c);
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
  { pts: [[652, 182], [614, 170], [572, 166]], seed: 12, len: 0.85 },                                           // 오른쪽 가운데 짧은 끝 (보케 창은 비워 둔다)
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
// 뒤: 어두운 방과 흐린 트리 안쪽, 그 위에 흐린 불빛 원(보케)
/** @type {{x:number,y:number,r:number,c:number,ch:number}[]} */
export const BOKEH = [];
{
  const R = rng(4242);
  const warm = [0xfff0c4, 0xffe2a0, 0xf8cf80, 0xf3b868, 0xe89850, 0xf6d6b0];
  for (let n = 0; n < 70; n++) {
    // 오른쪽과 위쪽에 더 많이 (사진 오른쪽이 밝다)
    let x = R() * W, y = R() * H;
    if (R() < 0.45) x = W * (0.55 + 0.45 * R());
    const r = Math.round(3 + Math.pow(R(), 1.6) * 11);
    BOKEH.push({ x, y, r, c: warm[Math.floor(R() * warm.length)], ch: n % 2 });
  }
}
/** 뒤 밝기 바탕 (0~1): 오른쪽 가운데가 밝은 방, 왼쪽은 짙은 트리 속 */
function backField(x, y) {
  const a = Math.exp(-(((x - 640) / 260) ** 2 + ((y - 170) / 200) ** 2));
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
      if (backField(cx, cy) > 0.42) { R(); R(); continue; }                 // 밝은 방(보케 창)은 비워 둔다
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
  // 보케: 고른 원판 + 1도트 밝은 테 + 바깥 반 단계 (흐린 렌즈의 불빛)
  for (const k of BOKEH) {
    for (let y = Math.floor(k.y - k.r - 1); y <= k.y + k.r + 1; y++) for (let x = Math.floor(k.x - k.r - 1); x <= k.x + k.r + 1; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const d = Math.hypot(x + 0.5 - k.x, y + 0.5 - k.y);
      if (d > k.r + 0.9) continue;
      const under = pb.colorAt(x, y);
      const ring = d > k.r - 1 && d <= k.r + 0.2, outer = d > k.r + 0.2;
      const c = outer ? mix(under, k.c, 0.28) : ring ? mix(under, k.c, 0.78) : mix(under, k.c, 0.6);
      pb.brush({ emis: outer ? 0 : ring ? 44 : 34 });
      pb.put(x, y, c);
    }
  }
  pb.brush({ emis: 0 });
  return pb;
}

// 유광 볼에 비친 전구: 볼 가까이(150도트 안) 전구마다 볼 겉에 작은 빛 점 하나. 그 전구와 같은 줄이라 같이 깜빡인다.
// 반사 점 자리 = 볼 가운데에서 전구 쪽으로 반지름의 0.62배(둥근 거울에 비친 상은 가장자리 쪽으로 눌린다)
export const GLINT = { emisNear: 150, emisFar: 90 };
/** @param {PixelBuf} pb @param {{x:number,y:number,w:number,h:number,tier:number,cx:number,cy:number}[]} bulbs */
function paintGlints(pb, bulbs) {
  /** @type {{x:number,y:number,w:number,h:number,tier:number}[]} */ const out = [];
  const taken = new Set();
  for (const b of bulbs) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) taken.add(y * W + x);
  for (const ball of BALLS) {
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

/** 모든 층을 굽는다 */
export function bakeTree() {
  // 전구 자리를 먼저 잰다(빈 버퍼에 전선만 그려 본다): 전구 알 둘레 1도트까지
  KEEP = new Uint8Array(W * H);
  for (const u of paintWires(new PixelBuf(W, H))) for (let y = u.y - 1; y <= u.y + u.h; y++) for (let x = u.x - 1; x <= u.x + u.w; x++) if (x >= 0 && y >= 0 && x < W && y < H) KEEP[y * W + x] = 1;
  const back = paintBack();
  const mid = new PixelBuf(W, H);
  mid.brush({ z: ZB.mid, occ: 0 });
  for (const br of BRANCHES) if (br.layer === 'mid') paintBranch(mid, br);
  const play = new PixelBuf(W, H);
  play.brush({ z: ZB.needle, occ: 0 });
  for (const br of BRANCHES) if (br.layer !== 'mid') paintBranch(play, br);
  for (const b of BALLS) paintBall(play, b);
  const bulbs = paintWires(play);
  const glints = paintGlints(play, bulbs);
  return { back, mid, play, bulbs, glints };
}
