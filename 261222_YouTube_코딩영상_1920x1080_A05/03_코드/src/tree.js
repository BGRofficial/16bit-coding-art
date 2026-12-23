// @ts-check
// 크리스마스 트리 가까이: 어두운 트리 속 · 뒤 가지 · 앞 가지(솔잎) · 장식 볼 4개(끌어서 튕기는 것은 orn.js) · 눈송이 3개 · 전선 5줄과 노란 전구.
// 색은 빛을 받기 전의 재질 색(albedo)이고, 도트마다 면 방향(normal)과 깊이(z)를 적어 둔다. 밝고 어두움은 엔진이 계산한다.
// 사진은 붙이지 않는다(배치·색 분위기만 잰 값): 모든 도트는 아래 식으로 그린다.
import { PixelBuf, OCC_CAST } from './engine/pixelcore.js';
import { zToByte } from './engine/gfx/depth.js';
import { W, H, PORT, TAU, clamp, hash, rng, mix } from './period.js';

// ---- 세로 그림 (카드판 v-1.7) ----
// 세로 배치는 폭 360 × 높이 760(아이폰 세로 비율)에서 손으로 짰다. 실제 높이 H가 다르면 세로 자리만 H/760배로 늘이고 줄인다
// (크기·반지름은 그대로). 볼 걸이 길이는 걸린 가지 높이가 같은 비율로 옮겨 가도록 다시 잰다(hookFit)
const PH = 760;
const PY = (/** @type {number} */ y) => Math.round((y * H) / PH);
/** @param {{y:number,r:number,hook:number}} b 세로 설계 자리 */
const hookFit = (b) => { const ch = Math.max(5, Math.round(b.r * 0.13)), f = H / PH; return Math.max(6, Math.round(f * (b.hook + b.r + ch) - b.r - ch)); };

// ---- 깊이 (작을수록 앞) ----
// v1.3: 볼이 맨 앞(볼·뚜껑·걸이 > 눈송이 > 앞 솔잎 > 전구 > 전선 > 솔잎 > 뒤 가지)
export const ZB = { back: 0.93, mid: 0.565, needleBack: 0.52, twig: 0.51, needle: 0.50, wire: 0.47, bulb: 0.465, needleFront: 0.46, flake: 0.44, ball: 0.43, cap: 0.405 };

// ---- 색 ----
export const NEEDLE = [0x142414, 0x1b2f1a, 0x223b20, 0x2c4828, 0x385632, 0x48663c, 0x5c7a4c];   // 솔잎 (어두움 → 밝음)
export const FROST = [0x8f9c7c, 0xb3bc9e, 0xd0d4bc];                                              // 끝이 하얀 솔잎
export const TWIG = [0x3a2c1a, 0x55401f, 0x7a5326];                                               // 가지 (속 주황 갈색)
export const MIDN = [0x111a11, 0x162216, 0x1c2a1b, 0x22321f, 0x293a24];                           // 뒤 가지 (흐림, 대비 작게. v1.3: 화면 대부분을 덮으므로 어둡게 = 트리 속 그늘, 앞 가지가 떠 보이게)
const BACK = [0x0c0f0a, 0x11150d, 0x171c10, 0x1e2313, 0x272a17, 0x33321b, 0x423d21, 0x554a28, 0x6c5a31];   // 뒤 어둠 → 따뜻한 빛
export const SWATCH = { needle: NEEDLE[4], back: BACK[3] };

/** 전구 자리(굽기 전에 미리 잰다): 여기서는 앞 솔잎(needleFront)을 전구 뒤로 보내 깜빡임이 가려지지 않게 한다 @type {Uint8Array|null} */
let KEEP = null;
/** 버퍼 위 여백(도트). 움직이는 장식(v1.4)은 화면 위·아래로 여백이 있는 긴 버퍼에 그린다: 끌어 내리거나 튀어 오르면 화면 밖에 잘렸던 곳이 보인다 */
let OY = 0;
/** 아래 장면에서 경계 가지를 몇 줄까지 그릴지 (그 위 SEAM.fade줄은 점점 성기게). 기본 화면은 끝 없음 */
const SEAM = { clip: Infinity, fade: 1 };
/** 깊이 덧셈 (v-1.17: 아래 장면에 이어 그리는 볼을 맨 위 솔잎 층 뒤로). 기본 화면은 늘 0 */
let ZSH = 0;
export const PAD = { top: 64, bottom: 48 };
/** 도트 하나 (면 방향·깊이 함께). x·y는 화면 도트, 버퍼에는 y + OY 줄에 쓴다 @param {PixelBuf} pb */
function dot(pb, x, y, c, nx = 0, ny = 0, z = /** @type {number|undefined} */ (undefined)) {
  x = Math.round(x); y = Math.round(y);
  const by = y + OY;
  if (x < 0 || by < 0 || x >= W || by >= pb.h) return;
  if (by >= SEAM.clip - SEAM.fade && (by >= SEAM.clip || hash(x, by) < (by - SEAM.clip + SEAM.fade) / SEAM.fade)) return;
  const b = /** @type {any} */ ({ nx: clamp(nx, -1, 1), ny: clamp(ny, -1, 1) });
  if (z !== undefined) b.z = (z === ZB.needleFront && KEEP && y >= 0 && y < H && KEEP[y * W + x] ? ZB.needle : z) + ZSH;
  pb.brush(b); pb.put(x, by, c);
}

// =====================================================================================================
// 장식 볼: [가운데 x, y, 반지름, 재질, 고리 길이]
export const BALL_C = {
  gold: { kind: 'glossy', base: 0xae8c48, hi: 0xc4a462, lo: 0x6e5226 },
  copper: { kind: 'glossy', base: 0x8c4a22, hi: 0xa86430, lo: 0x4a2412 },
  champagne: { kind: 'matte', base: 0xb4a088, hi: 0xb9a58d, lo: 0xae9a82 },
  orange: { kind: 'matte', base: 0x9c5424, hi: 0xa25827, lo: 0x965021 },
};
const BALLS_LAND = [
  { id: 'gold', x: 128, y: 120, r: 54, ...BALL_C.gold, hook: 30 },
  { id: 'copper', x: 550, y: 72, r: 50, ...BALL_C.copper, hook: 40 },
  { id: 'champagne', x: 336, y: 228, r: 64, ...BALL_C.champagne, hook: 26 },
  { id: 'orange', x: 590, y: 336, r: 56, ...BALL_C.orange, hook: 18 },
];
// 세로: 위 오른쪽 구리(가지는 화면 위 밖) · 위 왼쪽 금 · 가운데 샴페인 · 아래 오른쪽 주황. 좁은 폭이라 반지름을 조금(4도트씩) 줄임
const BALLS_PORT = [
  { id: 'gold', x: 92, y: 196, r: 50, ...BALL_C.gold, hook: 30 },
  { id: 'copper', x: 282, y: 96, r: 46, ...BALL_C.copper, hook: 58 },
  { id: 'champagne', x: 178, y: 430, r: 60, ...BALL_C.champagne, hook: 26 },
  { id: 'orange', x: 268, y: 650, r: 52, ...BALL_C.orange, hook: 18 },
].map((b) => ({ ...b, y: PY(b.y), hook: b.id === 'copper' ? b.hook : hookFit(b) }));
export const BALLS = PORT ? BALLS_PORT : BALLS_LAND;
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
const BRANCHES_LAND = [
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
// 세로 (360 × 760 설계): 가지는 화면 왼쪽·오른쪽 끝에서 들어와 가로지르거나 짧게 끝난다. 씨앗(seed)과 쓰임은 가로와 같다
// (1 샴페인 볼 · 2 금 볼과 눈송이 · 5 주황 볼 · 6 끝이 하얀 다발). 남는 빈 곳은 가로처럼 fillBranches가 87 %까지 메운다
/** @type {Branch[]} */
const BRANCHES_PORT = /** @type {Branch[]} */ ([
  { pts: [[-12, 384], [70, 364], [150, 344], [230, 328], [300, 316], [372, 310]], seed: 1, len: 1.1, front: 0.35 },   // 가운데를 가로지르는 큰 가지 (샴페인 볼)
  { pts: [[-12, 124], [60, 114], [140, 104], [232, 94]], seed: 2, len: 1.0 },                                    // 위 왼쪽 (금 볼, 끝에 눈송이)
  { pts: [[372, 226], [330, 216], [290, 210], [244, 208]], seed: 3, len: 1.0, front: 0.25 },                     // 오른쪽 위 (눈송이)
  { pts: [[-12, 690], [50, 676], [110, 664], [168, 656]], seed: 4, len: 1.05, front: 0.3 },                      // 왼쪽 아래
  { pts: [[372, 556], [330, 562], [284, 570], [226, 584]], seed: 5, len: 0.95 },                                 // 오른쪽 아래 (주황 볼)
  { pts: [[118, 772], [168, 750], [218, 738], [262, 734]], seed: 6, len: 0.9, frost: 1 },                        // 아래 가운데 (끝이 하얀 다발)
  { pts: [[112, -10], [120, 16], [138, 34], [162, 44]], seed: 7, len: 0.8 },                                     // 위 왼쪽 가운데 (아래로 늘어짐)
  { pts: [[372, 386], [336, 380], [300, 372]], seed: 8, len: 0.85, frost: 0.6 },                                 // 오른쪽 가운데 짧은 끝
  { pts: [[-12, 296], [28, 290], [66, 280]], seed: 9, len: 0.8 },                                                // 왼쪽 가운데 짧은 끝
  { pts: [[-12, 548], [40, 538], [96, 528], [150, 522], [204, 526]], seed: 10, len: 0.95, front: 0.2 },          // 왼쪽 아래 가운데 (눈송이, 샴페인 볼 아래까지)
  { pts: [[262, -10], [252, 14], [228, 32], [198, 40]], seed: 11, len: 0.85 },                                   // 위 가운데 (아래로 늘어짐)
  { pts: [[372, 482], [338, 476], [304, 480]], seed: 12, len: 0.85 },                                            // 오른쪽 가운데 아래 짧은 끝
  { pts: [[372, 772], [342, 742], [304, 728]], seed: 13, len: 0.9 },                                             // 아래 오른쪽 (주황 볼 아래)
  // 뒤 가지 (흐린 층)
  { pts: [[-12, 180], [70, 160], [150, 150], [220, 158]], seed: 21, len: 1.2, layer: 'mid' },
  { pts: [[372, 40], [310, 50], [250, 30]], seed: 22, len: 1.1, layer: 'mid' },
  { pts: [[-12, 460], [70, 440], [130, 420], [160, 400]], seed: 23, len: 1.2, layer: 'mid' },
  { pts: [[372, 600], [320, 580], [280, 530], [260, 490]], seed: 24, len: 1.2, layer: 'mid' },
  { pts: [[230, 772], [250, 730], [256, 680]], seed: 25, len: 1.0, layer: 'mid' },
  { pts: [[40, 772], [60, 730], [100, 700]], seed: 26, len: 1.0, layer: 'mid' },
  { pts: [[372, 140], [330, 170], [280, 186]], seed: 27, len: 1.0, layer: 'mid' },
  { pts: [[100, -10], [90, 30], [70, 56]], seed: 28, len: 0.9, layer: 'mid' },
  { pts: [[-12, 250], [60, 236], [120, 228]], seed: 29, len: 1.1, layer: 'mid' },
  { pts: [[170, 772], [190, 720], [220, 690], [250, 670]], seed: 30, len: 1.1, layer: 'mid' },
  { pts: [[372, 330], [320, 326], [270, 316]], seed: 31, len: 1.0, layer: 'mid' },
  { pts: [[-12, 620], [50, 610], [90, 592]], seed: 32, len: 1.0, layer: 'mid' },
  { pts: [[180, -10], [196, 30], [226, 60], [262, 72]], seed: 33, len: 1.0, layer: 'mid' },
  { pts: [[150, 260], [120, 290], [100, 330]], seed: 34, len: 0.9, layer: 'mid' },
  { pts: [[-12, 20], [40, 14], [90, 2]], seed: 35, len: 1.0, layer: 'mid' },
  { pts: [[372, 690], [330, 670], [300, 640]], seed: 36, len: 1.0, layer: 'mid' },
  { pts: [[200, 520], [240, 500], [290, 490]], seed: 37, len: 0.9, layer: 'mid' },
  { pts: [[-12, 380], [30, 396], [70, 410]], seed: 38, len: 0.9, layer: 'mid' },
]).map((b) => ({ ...b, pts: b.pts.map(([x, y]) => [x, PY(y)]) }));
export const BRANCHES = PORT ? BRANCHES_PORT : BRANCHES_LAND;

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
export function paintBranch(pb, br) {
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
// 세로: 같은 줄 간격(약 80도트)이 되게 줄 수를 늘린다(높이 760 → 8줄). 점 조명이 줄마다 2개라 8줄이 엔진 한도(16)
export const TIERS = PORT ? clamp(Math.round((H - 60) / 84) + 1, 6, 8) : 5;
/** 줄 i 의 받침점: 가지에 걸쳐 처지는 곳 */
function tierAnchors(i) {
  const R = rng(500 + i), y0 = PORT ? 30 + (i * (H - 64)) / (TIERS - 1) : 30 + i * 74, pts = [];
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
/** fillBranches가 더 놓은 가지들 (카드판 v-1.14: 그림 아래로 이어 그릴 때 같은 가지를 다시 씀) @type {Branch[]} */
const FILLED = [];
/** @param {PixelBuf} mid @param {PixelBuf} play @param {Uint8Array} more 따로 그린 앞 가지(볼이 걸린 가지)가 덮는 도트 @returns {{ cover: number, added: number }} */
function fillBranches(mid, play, more) {
  const C = FILL.cell, cw = Math.ceil(W / C), ch = Math.ceil(H / C), R = rng(8700);
  FILLED.length = 0;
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
    const front = added % 5 === 4, br = /** @type {Branch} */ ({ pts, seed: 100 + added, len: 0.8 + 0.35 * R(), layer: front ? 'play' : 'mid' });
    paintBranch(front ? play : mid, br);
    FILLED.push(br);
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
const FLAKES_LAND = [
  { x: 236, y: 52, r: 16, rot: 0.17, hook: 14 },
  { x: 474, y: 214, r: 21, rot: 0.45, hook: 20 },
  { x: 90, y: 288, r: 15, rot: -0.28, hook: 12 },
];
// 세로: 금 볼 가지 끝(위 가운데) · 오른쪽 위 가지 · 왼쪽 아래 가지
const FLAKES_PORT = [
  { x: 206, y: 128, r: 16, rot: 0.17, hook: 14 },
  { x: 300, y: 252, r: 20, rot: 0.45, hook: 18 },
  { x: 74, y: 560, r: 15, rot: -0.28, hook: 12 },
].map((f) => ({ ...f, y: PY(f.y), hook: Math.max(6, Math.round(((f.hook + f.r) * H) / PH - f.r)) }));
export const FLAKES = PORT ? FLAKES_PORT : FLAKES_LAND;
const FLAKE_C = { body: 0xd6dce2, edge: 0xaab4be, tip: 0xf0f3f5, thread: 0xa2aab2 };
const MAT_FLAKE = { receive: 0.95, gloss: 0.3 };
/** @param {PixelBuf} pb @param {{x:number,y:number,r:number,rot:number,hook:number}} f @param {{cx:number,cy:number,tier:number}[]} bulbs @param {any[]} out
 * @param {Uint8Array|null} [keep] 비워 둘 전구 자리 (기본 = 기본 화면 KEEP, 아래 장면은 null) */
export function paintFlake(pb, f, bulbs, out, keep = KEEP) {
  const done = new Set();
  const put = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ c, /** @type {number} */ nx, /** @type {number} */ ny) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H || (keep && keep[y * W + x])) return;    // 전구 자리는 비운다(전구가 보이게)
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
  // 세로: 밝은 방은 오른쪽 가운데 위, 위 가운데가 조금 밝고, 왼쪽 아래에 옅은 빛
  const [ax, ay, bx, by, cx, cy] = PORT ? [W, H * 0.42, 170, 20, 70, H * 0.86] : [640, 170, 300, 20, 120, 330];
  const a = 0.6 * Math.exp(-(((x - ax) / 260) ** 2 + ((y - ay) / 200) ** 2));   // v1.4: 오른쪽 밝은 방을 낮춤(가지 틈이 밝은 점으로 튀지 않게)
  const b = 0.55 * Math.exp(-(((x - bx) / 200) ** 2 + ((y - by) / 120) ** 2));
  const c = 0.35 * Math.exp(-(((x - cx) / 140) ** 2 + ((y - cy) / 90) ** 2));
  return clamp(0.06 + 0.8 * a + b * 0.6 + c * 0.5 + 0.05 * Math.sin(x * 0.02 + y * 0.013));
}
/** 뒤 층. oy = 버퍼 0줄이 화면의 몇 줄인지 (기본 0 = 화면 그대로. 카드판 v-1.14는 화면 아래 H줄부터 이어 그림) @param {PixelBuf} [pb] @param {number} [oy] */
function paintBack(pb = new PixelBuf(W, H), oy = 0) {
  pb.brush({ z: ZB.back, occ: 0, ztest: false, emis: 0 });
  for (let by = 0; by < pb.h; by++) for (let x = 0; x < W; x++) {
    const y = by + oy;
    // 밝기 띠 (경계는 물결): 색과 색 사이에 반 단계 하나, 바둑 무늬 없음
    const v = backField(x, y) * (BACK.length - 1) + 0.18 * Math.sin(x * 0.035 + y * 0.025) + 0.12 * Math.sin(y * 0.05 - x * 0.02);
    const q = clamp(Math.floor(v * 2) / 2, 0, BACK.length - 1), i = Math.floor(q);
    let c = q > i ? mix(BACK[i], BACK[i + 1], 0.5) : BACK[i];
    // 흐린 트리 안쪽 덩어리: 짙은 초록 얼룩
    const g = Math.sin(x * 0.031 + 1.3 * Math.sin(y * 0.02)) + Math.sin(y * 0.027 + 0.9 * Math.sin(x * 0.017));
    if (g > 1.1) c = mix(c, 0x16211a, 0.5);
    pb.put(x, by, c);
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
          const x = Math.round(cx + dx * s), y = Math.round(cy + dy * s) - oy;
          if (x < 0 || y < 0 || x >= W || y >= pb.h) continue;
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
// 솔방울 4개 · 캔디케인 5개 (v1.5, 사용자 "장식을 추가하고 싶어. 파인콘이라는 솔방울 장식 4개와 캔디케인 5개를 랜덤으로 배치해줘").
// 자리는 씨앗(DECO.seed)으로 정한 무작위: 앞 가지(손으로 놓은 13개) 줄기 위의 한 점을 골라 거기에 걸고, 볼·눈송이·전구 알을 가리지 않으며
// 서로 떨어지게(중심 사이 ≥ 72도트) 될 때까지 다시 뽑고, 그런 후보 12개 중 다른 장식과 가장 먼 곳을 고른다(한쪽에 몰리지 않게).
// 씨앗이 같으면 늘 같은 자리(루프·캡처가 매번 같게).
// 볼이 걸린 가지(SWING)에 걸리면 그 볼을 끌 때 가지와 같이 내려간다(orn 층), 아니면 play에 굽는다.
// 깊이: 눈송이와 같은 줄(볼보다 뒤, 솔잎·전구보다 앞), 볼 그늘은 받지 않는다
// 세로 그림(카드판 v-1.7)은 씨앗 184: 세로 높이 600·650·700·769·800 모두에서 간격을 줄이지 않고 다 놓이고, 같은 종류끼리
// 가장 가까운 거리가 가장 먼 것(같은 종류가 한 줄로 서지 않게). 씨앗 400개 중에서 고름
export const DECO = { seed: PORT ? 184 : 99, cones: 4, canes: 5, gap: 72, tries: 12 };
const CONE_C = [0x1e1009, 0x3a2111, 0x55321a, 0x6e4323, 0x8c5a2e, 0xa8743e];   // 솔방울: 틈 → 비늘 몸 → 비늘 끝(밝음)
const CONE_FROST = 0xd8dccf;                                                    // 비늘 끝에 앉은 서리(하얀 끝)
export const CANE_C = { white: 0xeee6da, red: 0xc0242b, edge: 0x8e1a20 };
const MAT_CONE = { receive: 1, gloss: 0 }, MAT_CANE = { receive: 0.9, gloss: 0.35 };
const ZB_DECO = ZB.flake;

/** 솔방울 하나 (꼭지가 위, 끝이 아래로 매달림). 비늘은 줄마다 반 칸씩 엇갈려 겹친다: 비늘마다 둥근 아래 끝이 밝고,
 * 그 밑과 옆 비늘 사이는 어두운 틈. 위쪽은 윗줄 비늘 그늘이라 조금 어둡다
 * @param {PixelBuf} pb @param {{x:number,y:number,len:number,wid:number,frost:boolean,thread:number}} c (x, y) = 몸 맨 위 가운데 */
export function paintCone(pb, c) {
  const L = c.len, R = c.wid / 2, rh = 5 * L / 38, per = 4;                     // rh: 비늘 줄 높이, per: 보이는 반 둘레의 비늘 수
  // 반폭: 꼭지 둘레는 둥글고, 위에서 30 %쯤이 가장 넓고, 끝으로 갈수록 가늘어진다
  const wAt = (/** @type {number} */ v) => Math.pow(Math.sin(Math.PI * clamp(v * 0.9 + 0.06, 0, 1)), 0.62) * (1.1 - 0.55 * v);
  let wmax = 0; for (let v = 0; v <= 1; v += 0.01) wmax = Math.max(wmax, wAt(v));
  pb.brush({ occ: OCC_CAST, mat: MAT_CONE, emis: 0, ao: 0 });
  for (let y = Math.floor(c.y); y <= c.y + L; y++) {
    const v = (y + 0.5 - c.y) / L, w = wAt(v) * R / wmax;
    if (w < 0.6) continue;
    const slope = v < 0.3 ? -0.5 * (0.3 - v) / 0.3 : 0.55 * (v - 0.3) / 0.7;     // 몸 윤곽: 위는 위를, 아래는 아래를 봄
    for (let x = Math.floor(c.x - w); x <= c.x + w; x++) {
      const dx = x + 0.5 - c.x; if (Math.abs(dx) > w) continue;
      const u = dx / w, th = Math.asin(clamp(u, -1, 1));
      const rf = (y + 0.5 - c.y) / rh, r = Math.floor(rf), f = rf - r;          // 줄 번호, 줄 안 위치(0 위 → 1 아래)
      const kk = (th + (r % 2 ? Math.PI / per / 2 : 0)) / (Math.PI / per), g = kk - Math.floor(kk), a = Math.abs(g - 0.5) * 2;   // a: 비늘 가운데 0 → 옆 1
      const fb = 0.92 - 0.5 * a * a;                                            // 비늘 둥근 아래 끝선
      let col, ny;
      if (f > fb || (a > 0.82 && f > 0.25)) { col = CONE_C[0]; ny = 0.2; }      // 아래·옆 틈
      else if (f > fb - 0.34) {                                                 // 비늘 끝 (밝음, 아래·바깥을 봄)
        col = a < 0.45 ? CONE_C[5] : CONE_C[4]; ny = 0.45;
        if (c.frost && a < 0.4 && f > fb - 0.2 && hash(r * 13 + Math.floor(kk), 77) > 0.45) col = CONE_FROST;
      } else { col = f < 0.3 ? CONE_C[2] : CONE_C[3]; ny = -0.3; }              // 비늘 몸 (윗줄 그늘 → 아래로 밝아짐)
      if (Math.abs(u) > 0.88 && col !== CONE_C[0]) col = mix(col, CONE_C[1], 0.55);   // 옆 가장자리 어둡게(둥근 몸)
      const nz = Math.sqrt(Math.max(0, 1 - u * u));
      dot(pb, x, y, col, u * 0.9, clamp(ny * 0.6 + slope, -1, 1), ZB_DECO - 0.004 * nz);
    }
  }
  // 꼭지 (짧은 줄기) + 금실
  pb.brush({ occ: 0, mat: MAT_CAP });
  const sx = Math.round(c.x);
  dot(pb, sx, Math.round(c.y) - 1, CONE_C[2], 0, -0.6, ZB_DECO - 0.002); dot(pb, sx, Math.round(c.y) - 2, CONE_C[3], 0, -0.6, ZB_DECO - 0.002);
  for (let s = 3; s < c.thread + 2; s++) dot(pb, sx + Math.round(Math.sin(s * 0.2) * 0.6), Math.round(c.y) - s, 0xb89a52, 0.5, 0, ZB_DECO + 0.002);
  pb.brush({ mat: null, occ: 0 });
}

/** @typedef {{x:number,y:number,len:number,rc:number,hw:number,dir:number,tilt:number}} Cane (x, y) = 갈고리 맨 위 안쪽(가지에 닿는 곳), len 막대, rc 갈고리 반지름, hw 반굵기, dir 갈고리 쪽(±1), tilt 기울기 */
/** 캔디케인 가운데 선(0.25도트 간격): 갈고리 끝(짧은 꼬리) → 반원 → 긴 막대 @param {Cane} c @returns {number[][]} */
function canePath(c) {
  // 갈고리 위가 (x, y)에 오게, 그 점을 축으로 tilt만큼 기운다
  const pts = [], cx = c.x, cy = c.y + c.rc - c.hw + 0.5, d = c.dir, tail = c.rc * 0.9;
  for (let s = tail; s > 0; s -= 0.25) pts.push([cx + d * c.rc, cy + s]);                       // 꼬리 (아래 → 위)
  for (let t = Math.PI; t >= 0; t -= 0.25 / c.rc) pts.push([cx - d * c.rc * Math.cos(t), cy - c.rc * Math.sin(t)]);   // 반원
  for (let s = 0; s <= c.len; s += 0.25) pts.push([cx - d * c.rc, cy + s]);                    // 막대 (위 → 아래)
  const ca = Math.cos(c.tilt), sa = Math.sin(c.tilt);
  return pts.map(([x, y]) => [c.x + (x - c.x) * ca - (y - c.y) * sa, c.y + (x - c.x) * sa + (y - c.y) * ca]);
}
/** 캔디케인 하나: J자(갈고리가 가지 줄기에 걸림), 빨강·흰 줄이 비스듬히 감김. 단면은 둥근 막대(면 방향이 가로로 돌아감)
 * @param {PixelBuf} pb @param {Cane} c */
export function paintCane(pb, c) {
  const P = canePath(c);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  pb.brush({ occ: OCC_CAST, mat: MAT_CANE, emis: 0, ao: 0 });
  for (let y = Math.floor(y0 - c.hw - 1); y <= y1 + c.hw + 1; y++) for (let x = Math.floor(x0 - c.hw - 1); x <= x1 + c.hw + 1; x++) {
    const px = x + 0.5, py = y + 0.5;
    let best = 1e9, bi = 0;
    for (let i = 0; i < P.length; i++) { const e = (P[i][0] - px) ** 2 + (P[i][1] - py) ** 2; if (e < best) { best = e; bi = i; } }
    const dist = Math.sqrt(best);
    if (dist > c.hw) continue;
    const a = P[Math.max(0, bi - 1)], b = P[Math.min(P.length - 1, bi + 1)], tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const tx = (b[0] - a[0]) / tl, ty = (b[1] - a[1]) / tl, ax = -ty, ay = tx;  // 막대 단면 방향
    const across = (px - P[bi][0]) * ax + (py - P[bi][1]) * ay, q = across / c.hw;   // -1 … 1
    const ph = ((bi * 0.25 + across * 1.3) % 7 + 7) % 7;                         // 줄무늬: 7도트마다 빨강 3 · 흰 4, 단면을 따라 비스듬히
    let col = ph < 3 ? CANE_C.red : CANE_C.white;
    if (Math.abs(q) > 0.85 && col === CANE_C.red) col = CANE_C.edge;
    dot(pb, x, y, col, ax * q * 0.95, ay * q * 0.95, ZB_DECO - 0.004 * Math.sqrt(Math.max(0, 1 - q * q)));
  }
  pb.brush({ mat: null, occ: 0 });
}

/**
 * 자리 뽑기 (씨앗 고정 무작위). 앞 가지 줄기 위 한 점 → 솔방울은 그 아래로 실(5~18도트), 캔디케인은 갈고리를 그 점에 건다
 * @param {{x:number,y:number,w:number,h:number}[]} bulbs
 * @returns {{ kind: 'cone'|'cane', branch: number, hx: number, hy: number, c: any, box: number[], mx: number, my: number, far: number, swing?: string }[]}
 */
export function placeDeco(bulbs) {
  const R = rng(DECO.seed), front = BRANCHES.filter((b) => b.layer !== 'mid');
  const gap = PORT ? DECO.gap * Math.min(1, H / PH) : DECO.gap;                                            // 세로가 낮은 화면(760 아래)은 간격도 그만큼 좁게
  /** @type {('cone'|'cane')[]} */ const kinds = [];
  for (let i = 0; i < DECO.cones; i++) kinds.push('cone');
  for (let i = 0; i < DECO.canes; i++) kinds.push('cane');
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  const out = /** @type {any[]} */ ([]);
  for (const kind of kinds) {
    const cand = /** @type {any[]} */ ([]);
    // 자리가 하나도 없으면(세로가 낮은 화면) 서로 떨어진 거리를 15 %씩 줄여 다시(3번까지). 가로 그림은 첫 번에 늘 찾는다
    for (let g = gap, round = 0; !cand.length && round < 4; round++, g *= 0.85) for (let tries = 0; tries < 4000; tries++) {
      const br = front[Math.floor(R() * front.length)], P = walk(br.pts, 1), p = P[Math.floor((0.08 + 0.84 * R()) * (P.length - 1))];
      const hx = Math.round(p.x), hy = Math.round(p.y);
      let c, box;
      if (kind === 'cone') {
        const len = 34 + 8 * R(), wid = len * (0.58 + 0.08 * R()), thread = 5 + Math.round(13 * R());
        c = { x: hx, y: hy + thread, len, wid, frost: R() < 0.5, thread };
        box = [hx - wid / 2 - 1, hy, hx + wid / 2 + 1, hy + thread + len + 1];
      } else {
        c = { x: hx, y: hy, len: 40 + 12 * R(), rc: 6.5 + 1.5 * R(), hw: 3, dir: R() < 0.5 ? -1 : 1, tilt: (R() - 0.5) * 0.3 };
        const P2 = canePath(c); box = [1e9, 1e9, -1e9, -1e9];
        for (const [x, y] of P2) { box[0] = Math.min(box[0], x - 3); box[1] = Math.min(box[1], y - 3); box[2] = Math.max(box[2], x + 3); box[3] = Math.max(box[3], y + 3); }
      }
      const mx = (box[0] + box[2]) / 2, my = (box[1] + box[3]) / 2, rad = Math.hypot(box[2] - box[0], box[3] - box[1]) / 2;
      if (box[0] < 6 || box[1] < 4 || box[2] > W - 6 || box[3] > H - 4) continue;                         // 화면 안에 다 보이게
      if (PORT && box[0] < 96 && box[3] > H - 48) continue;                                              // 세로(카드판)는 왼쪽 아래 화살표·음표 자리를 비운다
      if (bulbs.some((u) => u.x - 1 <= box[2] && u.x + u.w + 1 >= box[0] && u.y - 1 <= box[3] && u.y + u.h + 1 >= box[1])) continue;   // 전구 알을 가리지 않게
      if (BALLS.some((b) => Math.abs(b.x - mx) < (box[2] - box[0]) / 2 + 5 && box[1] < b.y - b.r * 0.8 && box[3] > b.y - b.r - b.hook - 8)) continue;   // 볼 걸이 철사도
      if (BALLS.some((b) => Math.hypot(mx - b.x, my - b.y) < b.r + rad * 0.8 + 6)) continue;            // 볼과 겹치지 않게
      if (FLAKES.some((f) => Math.hypot(mx - f.x, my - f.y) < f.r + rad * 0.8 + 6)) continue;           // 눈송이와도
      if (out.some((o) => Math.hypot(mx - o.mx, my - o.my) < g)) continue;                              // 서로 떨어지게
      // 되는 자리 후보 DECO.tries개 중에서 이미 놓인 장식(볼·눈송이·앞서 놓은 것)과 가장 먼 곳 → 한쪽에 몰리지 않게
      // (화면 가장자리도 밀어내는 쪽으로 친다: 안 그러면 '가장 먼 곳'이 늘 왼쪽·오른쪽 끝이 된다)
      const far = Math.min(...out.map((o) => Math.hypot(mx - o.mx, my - o.my)), ...BALLS.map((b) => Math.hypot(mx - b.x, my - b.y) - b.r), ...FLAKES.map((f) => Math.hypot(mx - f.x, my - f.y) - f.r),
        2 * mx, 2 * (W - mx), 2 * my, 2 * (H - my));
      cand.push({ kind, branch: br.seed, hx, hy, c, box, mx, my, far });
      if (cand.length >= DECO.tries) break;
    }
    if (cand.length) out.push(cand.reduce((a, b) => (b.far > a.far ? b : a)));
  }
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
  { ball: 'orange', branch: 5, pin: W + 72 },                // 오른쪽 아래 가지(밑동은 화면 오른쪽 밖). 세로도 같은 짝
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
  // 솔방울·캔디케인 (v1.5): 볼이 걸린 가지에 걸린 것은 그 볼과 함께 움직이게(긴 버퍼 → rigid), 나머지는 play에
  const deco = placeDeco(bulbs);
  for (const d of deco) {
    const sw = SWING.findIndex((w) => w.branch === d.branch);
    const paint = d.kind === 'cone' ? paintCone : paintCane;
    if (sw < 0) { paint(play, d.c); continue; }
    OY = PAD.top; const pb = tallBuf(); paint(pb, d.c); OY = 0;
    elems.push(toElem(pb, sw, 'rigid', bend(SWING[sw], d.hx), []));
    d.swing = SWING[sw].ball;
  }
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
  return { back, mid, play, orn, elems, aoBase, bulbs, glints, glintsStill: still, deco, stats: { branchCover: fill.cover, fillBranches: fill.added, backOpen: open / (W * H) } };
}

// =====================================================================================================
// 카드판 v-1.14: 그림 아래로 이어지는 곳. 가운데 볼을 튕기면 화면이 아래로 내려가는데(card_below.js), 기본 화면 아래 끝에서 잘려 있던
// 가지·볼·뒤 바탕을 같은 씨앗·같은 셈으로 다시 그려 경계에서 그대로 이어지게 한다. 버퍼 0줄 = 화면 H줄. 볼·걸린 가지는 제자리(D 0) 모습
/** @param {PixelBuf} back @param {PixelBuf} mid @param {PixelBuf} play (모두 너비 W)
 * @param {number} [clip] 가지를 이 줄까지만 (v-1.16: 그 아래는 card_below.js의 위에서 본 가지 층) @param {number} [fade] 끝 몇 줄을 성기게
 * @param {boolean | number} [balls] 경계에 걸친 볼(아랫부분)·볼 그늘도 이어 그릴지. 수를 주면 그만큼 깊이를 더해 뒤로 (v-1.17: 아래 장면 맨 위 솔잎 층 뒤에 숨김) */
export function paintTreeBelow(back, mid, play, clip = Infinity, fade = 1, balls = true) {
  paintBack(back, H);
  SEAM.clip = clip; SEAM.fade = fade;
  // 아래 끝 가까이 오는 가지만 (솔잎·끝 다발이 줄기에서 70도트 안쪽까지 뻗는다)
  const near = (/** @type {Branch} */ br) => Math.max(...br.pts.map((p) => p[1])) + 70 * (br.len ?? 1) >= H;
  OY = -H;
  mid.brush({ z: ZB.mid, occ: 0 }); play.brush({ z: ZB.needle, occ: 0 });
  for (const br of [...BRANCHES, ...FILLED]) if (near(br)) paintBranch(br.layer === 'mid' ? mid : play, br);
  SEAM.clip = Infinity;
  OY = 0;
  if (balls === false) return;
  OY = -H; ZSH = typeof balls === 'number' ? balls : 0;
  BALLS.forEach((b) => { if (b.y + b.r >= H) paintBall(play, b); });
  OY = 0; ZSH = 0;
  // 볼 그늘 (applyShade와 같은 셈, 볼은 제자리)
  const D0 = new Array(BALLS.length).fill(0);
  for (const pb of [mid, play]) {
    const m = pb.needMat();
    for (let by = 0; by < pb.h; by++) for (let x = 0; x < W; x++) {
      const i = by * W + x, z = pb.aux[i * 4];
      if (!(z > ZB_FLAKE && z !== ZB_BULB)) continue;
      const v = shadeAt(x, by + H, D0);
      if (v > m[i * 2 + 1]) m[i * 2 + 1] = v;
    }
  }
}
/** 아래 장면에만 있는 가지를 그림 (pts는 아래 장면 좌표: 0줄 = 화면 H줄). 화면 안 전구 자리 표시(KEEP)에 걸리지 않게 화면 아래 좌표로 그림
 * @param {PixelBuf} pb @param {Branch[]} list */
export function paintBranchesBelow(pb, list) {
  OY = -H;
  for (const br of list) paintBranch(pb, { ...br, pts: br.pts.map(([x, y]) => [x, y + H]) });
  OY = 0;
}
